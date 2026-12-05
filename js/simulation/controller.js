// Вкладка «Симуляция»: игровой цикл, кнопки событий и объяснение их последствий.
const SimulationController = (() => {
  const DAY_DURATION_MS = 2500;
  // Ограничение шага кадра: после возврата на вкладку сезон не «перепрыгивает» дни,
  // но на медленном компьютере (низкий FPS) время всё ещё идёт почти с нужной скоростью.
  const MAX_FRAME_DELTA_MS = 250;
  const DEFAULT_HIVE_COUNT = 3;
  const MIN_SEEDS_TO_REPORT = 0.5;
  const WEATHER_NAMES = {
    normal: 'ясно, пчёлы летают',
    rain: 'дождь',
    wind: 'сильный ветер',
    heat: 'жара',
    frost: 'заморозок',
    pesticide: 'опрыскивание рядом',
  };

  const elements = {};
  // Состояние вкладки меняется каждый кадр, поэтому хранится в одном объекте.
  const state = {};

  // ---------- Сезон ----------

  function resetSeason() {
    state.simulation = SimulationModel.createSimulation({
      hiveCount: Number(elements.hiveRange.value),
      seed: Date.now(),
    });
    state.tracker = SimulationEvents.createTracker();
    state.swarm = SimulationRenderer.createBeeSwarm();
    state.lostSeedsByPlot = {};
    state.hasLoggedFirstBloom = false;
    state.hasLoggedBloomEnd = false;
    state.dayProgressMs = 0;
    state.selection = null;
    setRunning(false);
    elements.log.replaceChildren();
    elements.harvestCard.hidden = true;
    addLog({ icon: '🌱', title: 'Новый сезон', lines: [
      'Три участка с одинаковым эспарцетом. Отличается только доступ опылителей.',
    ] });
    refreshPanels();
  }

  function getWeatherKey() {
    const isWeatherActive = SimulationEvents.isWeatherActive(state.tracker);
    return isWeatherActive ? state.tracker.activeEvent.typeId : 'normal';
  }

  function addLog(entry) {
    SimulationPanels.addLogEntry(elements.log, { day: state.simulation.day, ...entry });
    // Пишем в консоль, чтобы ход сезона можно было проверить без экрана.
    console.info(`[симуляция] день ${entry.day ?? state.simulation.day}: ${entry.title}`);
  }

  function logMilestones() {
    const bloomingCount = state.simulation.plots
      .reduce((sum, plot) => sum + SimulationModel.countBloomingRacemes(plot), 0);
    if (bloomingCount > 0 && !state.hasLoggedFirstBloom) {
      state.hasLoggedFirstBloom = true;
      addLog({ icon: '🌸', title: 'Зацвели первые соцветия', lines: [
        'Цветки раскрываются снизу вверх. Каждый живёт около двух дней: за это время его ' +
        'должна посетить пчела, иначе он завянет без боба.',
      ] });
    }
    if (bloomingCount === 0 && state.hasLoggedFirstBloom && !state.hasLoggedBloomEnd) {
      state.hasLoggedBloomEnd = true;
      addLog({ icon: '🍂', title: 'Цветение закончилось', lines: [
        'Новых цветков нет, пчёлам больше нечего собирать на участках.',
      ] });
    }
  }

  function describeEventImpact(event) {
    return state.simulation.plots.flatMap((plot) => {
      const lostSeeds = event.lostSeedsByPlot[plot.id] || 0;
      const lostVisits = event.lostVisitsByPlot[plot.id] || 0;
      state.lostSeedsByPlot[plot.id] = (state.lostSeedsByPlot[plot.id] || 0) + lostSeeds;
      if (lostSeeds < MIN_SEEDS_TO_REPORT) {
        return [];
      }
      const frozenCount = event.frozenByPlot[plot.id] || 0;
      const visitsText = lostVisits >= 1
        ? `посещений меньше на ${Format.formatNumber(Math.round(lostVisits))}, `
        : '';
      const frozenText = frozenCount > 0 ? `заморожено цветков: ${frozenCount}, ` : '';
      const seedsText = SimulationPanels.formatSeeds(lostSeeds);
      return [`${plot.title}: ${visitsText}${frozenText}не дало семян ≈ ${seedsText}.`];
    });
  }

  function logFinishedEvent(event) {
    const { type, firstDay, lastDay } = event;
    const period = lastDay > firstDay ? `дни ${firstDay}–${lastDay}` : `день ${firstDay}`;
    const impactLines = describeEventImpact(event);
    const lines = impactLines.length > 0
      ? [`Почему: ${type.cause}`, ...impactLines]
      : ['Раскрытых цветков в это время почти не было, поэтому заметных потерь нет.'];
    addLog({ icon: type.icon, title: `Итог: ${type.title.toLowerCase()} (${period})`,
      tone: 'impact', lines });
  }

  function applyBeeLoss(type) {
    const lines = [];
    state.simulation.plots.filter((plot) => !plot.isNetted).forEach((plot) => {
      const before = SimulationModel.getForagers(plot, state.simulation.hiveCount);
      plot.beeHealth *= type.beeSurvival;
      const after = SimulationModel.getForagers(plot, state.simulation.hiveCount);
      lines.push(`${plot.title}: пчёл-сборщиц ${Math.round(before)} → ${Math.round(after)}.`);
    });
    SimulationRenderer.dropBees(state.swarm, type.beeSurvival, Math.random);
    lines.push('Меньше пчёл — меньше посещений до конца сезона, и потери растут каждый день.');
    return lines;
  }

  function beginEvent(typeId) {
    const isSeasonOver = SimulationModel.isSeasonOver(state.simulation);
    if (state.tracker.activeEvent || isSeasonOver) {
      return;
    }
    const firstDay = state.simulation.day + 1;
    const event = SimulationEvents.startEvent(state.tracker, typeId, firstDay);
    const lines = [event.type.cause];
    if (event.type.beeSurvival) {
      lines.push(...applyBeeLoss(event.type));
    }
    const durationText = `${event.type.durationDays} дн.`;
    addLog({ day: firstDay, icon: event.type.icon,
      title: `${event.type.title}, ${durationText}`, tone: 'warning', lines });
    SimulationRenderer.balanceSwarm(state.swarm, state.simulation,
      event.type.flightFactor, Math.random);
    refreshPanels();
  }

  function finishSeason() {
    setRunning(false);
    addLog({ icon: '🧺', title: 'Уборка семян', lines: [
      'Сезон закончен. Сравните урожай участков в итоговой таблице ниже.',
    ] });
    SimulationPanels.renderHarvest(elements.harvest, state.simulation, state.lostSeedsByPlot);
    elements.harvestCard.hidden = false;
  }

  function advanceDay() {
    const { simulation, tracker } = state;
    if (SimulationModel.isSeasonOver(simulation)) {
      return;
    }
    const shouldStartRandom = elements.randomEvents.checked &&
      SimulationEvents.shouldStartRandomEvent(tracker, simulation.day + 1, Math.random);
    if (shouldStartRandom) {
      beginEvent(SimulationEvents.pickRandomEventType(Math.random));
    }

    const dayReport = SimulationModel.stepDay(simulation, SimulationEvents.getConditions(tracker));
    logMilestones();
    const finishedEvent = SimulationEvents.recordDay(tracker, dayReport);
    if (finishedEvent) {
      logFinishedEvent(finishedEvent);
    }
    SimulationRenderer.balanceSwarm(state.swarm, simulation,
      SimulationEvents.getConditions(tracker).flightFactor, Math.random);
    refreshPanels();
    if (SimulationModel.isSeasonOver(simulation)) {
      finishSeason();
    }
  }

  // ---------- Интерфейс ----------

  function refreshPanels() {
    const { simulation, tracker } = state;
    elements.status.textContent =
      `День ${simulation.day} из ${SimulationModel.SEASON_DAYS} · ${WEATHER_NAMES[getWeatherKey()]}`;
    SimulationPanels.renderPlotStats(elements.plotStats, simulation);
    SimulationPanels.renderInspector(elements.inspector, state.selection);
    const canStartEvent = !tracker.activeEvent && !SimulationModel.isSeasonOver(simulation);
    elements.eventButtons.querySelectorAll('button').forEach((button) => {
      button.disabled = !canStartEvent;
    });
  }

  function setRunning(isRunning) {
    state.isRunning = isRunning;
    elements.runButton.textContent = isRunning ? '⏸ Пауза' : '▶ Запустить';
  }

  function handleRunClick() {
    if (SimulationModel.isSeasonOver(state.simulation)) {
      resetSeason();
    }
    setRunning(!state.isRunning);
  }

  function handleCanvasClick(event) {
    const bounds = elements.canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * SimulationRenderer.CANVAS_WIDTH;
    const y = ((event.clientY - bounds.top) / bounds.height) * SimulationRenderer.CANVAS_HEIGHT;
    state.selection = SimulationRenderer.findRacemeAt(state.simulation, x, y);
    refreshPanels();
  }

  function handleHiveChange() {
    const hiveCount = Number(elements.hiveRange.value);
    state.simulation.hiveCount = hiveCount;
    elements.hiveOutput.textContent = String(hiveCount);
    addLog({ icon: '🐝', title: `Ульев у участка: ${hiveCount}`, lines: [
      'Каждый улей в модели даёт участку около 8 пчёл-сборщиц.',
    ] });
    SimulationRenderer.balanceSwarm(state.swarm, state.simulation,
      SimulationEvents.getConditions(state.tracker).flightFactor, Math.random);
    refreshPanels();
  }

  function createEventButtons() {
    Object.entries(SimulationEvents.EVENT_TYPES).forEach(([typeId, type]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-ghost';
      button.textContent = `${type.icon} ${type.title}`;
      button.addEventListener('click', () => beginEvent(typeId));
      elements.eventButtons.append(button);
    });
  }

  function setupCanvas() {
    const pixelRatio = window.devicePixelRatio || 1;
    elements.canvas.width = SimulationRenderer.CANVAS_WIDTH * pixelRatio;
    elements.canvas.height = SimulationRenderer.CANVAS_HEIGHT * pixelRatio;
    state.context = elements.canvas.getContext('2d');
    state.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  function renderFrame(nowMs) {
    const deltaMs = Math.min(MAX_FRAME_DELTA_MS, nowMs - (state.lastFrameMs || nowMs));
    state.lastFrameMs = nowMs;
    if (state.isRunning) {
      const scaledMs = deltaMs * Number(elements.speed.value);
      state.timeS += scaledMs / 1000;
      state.dayProgressMs += scaledMs;
      SimulationRenderer.updateSwarm(state.swarm, state.simulation, scaledMs / 1000, Math.random);
      while (state.dayProgressMs >= DAY_DURATION_MS && state.isRunning) {
        state.dayProgressMs -= DAY_DURATION_MS;
        advanceDay();
      }
    }
    // Вкладка скрыта — не тратим процессор на рисование.
    if (elements.canvas.offsetParent !== null) {
      SimulationRenderer.drawFrame(state.context, {
        simulation: state.simulation,
        swarm: state.swarm,
        weatherKey: getWeatherKey(),
        selectedRaceme: state.selection ? state.selection.raceme : null,
        timeS: state.timeS,
      });
    }
    requestAnimationFrame(renderFrame);
  }

  function init() {
    ['canvas', 'runButton', 'resetButton', 'speed', 'hiveRange', 'hiveOutput', 'randomEvents',
      'eventButtons', 'status', 'plotStats', 'inspector', 'log', 'harvest', 'harvestCard']
      .forEach((name) => {
        const elementId = `sim-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
        elements[name] = document.getElementById(elementId);
      });
    elements.hiveRange.value = String(DEFAULT_HIVE_COUNT);
    elements.hiveOutput.textContent = String(DEFAULT_HIVE_COUNT);
    state.timeS = 0;

    setupCanvas();
    createEventButtons();
    resetSeason();
    elements.runButton.addEventListener('click', handleRunClick);
    elements.resetButton.addEventListener('click', resetSeason);
    elements.hiveRange.addEventListener('input', () => {
      elements.hiveOutput.textContent = elements.hiveRange.value;
    });
    elements.hiveRange.addEventListener('change', handleHiveChange);
    elements.canvas.addEventListener('click', handleCanvasClick);
    requestAnimationFrame(renderFrame);
  }

  return { init };
})();
