// Панели вокруг поля: показатели участков, осмотр соцветия, журнал событий, итог сезона.
const SimulationPanels = (() => {
  const FLORET_GRID_COLUMNS = 5;
  const STATE_LABELS = {
    bud: 'бутон',
    open: 'раскрыт, ждёт пчелу',
    pod: 'боб с семенем',
    emptyPod: 'пустой боб',
    withered: 'завял без опыления',
    frozen: 'повреждён заморозком',
  };

  function createElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) {
      element.className = className;
    }
    if (text !== undefined) {
      element.textContent = text;
    }
    return element;
  }

  function formatSeeds(seedCount) {
    const grams = seedCount * SimulationModel.SEED_MASS_G;
    return `${Format.formatNumber(Math.round(seedCount))} шт. (${Format.formatNumber(grams)} г)`;
  }

  // ---------- Показатели участков ----------

  function createStatRow(label, value) {
    const row = createElement('div', 'sim-stat-row');
    row.append(createElement('span', '', label), createElement('strong', '', value));
    return row;
  }

  function renderPlotStats(container, simulation) {
    container.replaceChildren();
    simulation.plots.forEach((plot) => {
      const card = createElement('div', `sim-plot-card sim-plot-${plot.id}`);
      card.append(
        createElement('h3', '', plot.title),
        createStatRow('Пчёл-сборщиц', Format.formatNumber(Math.round(plot.today.foragers))),
        createStatRow('Посещений за день', Format.formatNumber(Math.round(plot.today.visits))),
        createStatRow('Цветущих соцветий', String(SimulationModel.countBloomingRacemes(plot))),
        createStatRow('Бобов всего', Format.formatNumber(plot.totals.pods)),
        createStatRow('Семян', formatSeeds(plot.totals.seeds)),
      );
      container.append(card);
    });
  }

  // ---------- Осмотр соцветия ----------

  function createFloretGrid(raceme) {
    const grid = createElement('div', 'floret-grid');
    const rowCount = raceme.florets.length / FLORET_GRID_COLUMNS;
    // Цветки эспарцета раскрываются снизу вверх, поэтому первый цветок — в нижнем ряду.
    for (let row = rowCount - 1; row >= 0; row--) {
      for (let column = 0; column < FLORET_GRID_COLUMNS; column++) {
        const floret = raceme.florets[row * FLORET_GRID_COLUMNS + column];
        const cell = createElement('span', 'floret-cell');
        cell.style.background = SimulationRenderer.STATE_COLORS[floret.state];
        cell.title = STATE_LABELS[floret.state];
        grid.append(cell);
      }
    }
    return grid;
  }

  function createLegend() {
    const legend = createElement('ul', 'floret-legend');
    Object.entries(STATE_LABELS).forEach(([state, label]) => {
      const item = createElement('li');
      const swatch = createElement('span', 'floret-cell');
      swatch.style.background = SimulationRenderer.STATE_COLORS[state];
      item.append(swatch, document.createTextNode(label));
      legend.append(item);
    });
    return legend;
  }

  function describeRaceme(plot, raceme) {
    const counts = SimulationModel.summarizeRaceme(raceme);
    const visits = Format.formatNumber(Math.round(raceme.visits));
    return `${plot.title}. Посещений пчёлами: ${visits}. Бобов с семенем: ${counts.pod}, ` +
      `пустых: ${counts.emptyPod}, завяло: ${counts.withered}, ` +
      `заморожено: ${counts.frozen}, раскрыто сейчас: ${counts.open}, бутонов: ${counts.bud}.`;
  }

  function renderInspector(container, selection) {
    container.replaceChildren();
    if (!selection) {
      container.append(createElement('p', 'small-note',
        'Нажмите на любое соцветие на поле, чтобы увидеть каждый его цветок.'));
      container.append(createLegend());
      return;
    }
    const layout = createElement('div', 'inspector-layout');
    layout.append(createFloretGrid(selection.raceme), createLegend());
    container.append(
      layout,
      createElement('p', 'inspector-text', describeRaceme(selection.plot, selection.raceme)),
    );
  }

  // ---------- Журнал ----------

  /** Добавляет запись в начало журнала. entry: { day, icon, title, lines, tone }. */
  function addLogEntry(list, entry) {
    const item = createElement('li', `sim-log-item tone-${entry.tone || 'info'}`);
    const header = createElement('p', 'sim-log-title', `${entry.icon} День ${entry.day}. ${entry.title}`);
    item.append(header);
    entry.lines.forEach((line) => item.append(createElement('p', 'sim-log-line', line)));
    list.prepend(item);
  }

  // ---------- Итог сезона ----------

  function renderHarvest(container, simulation, lostSeedsByPlot) {
    container.replaceChildren();
    const maximumSeeds = Math.max(1, ...simulation.plots.map((plot) => plot.totals.seeds));
    simulation.plots.forEach((plot) => {
      const row = createElement('div', 'harvest-row');
      const bar = createElement('div', `harvest-bar sim-plot-${plot.id}`);
      bar.style.width = `${(plot.totals.seeds / maximumSeeds) * 100}%`;
      const barTrack = createElement('div', 'harvest-track');
      barTrack.append(bar);
      const lost = lostSeedsByPlot[plot.id] || 0;
      row.append(
        createElement('span', 'harvest-label', plot.title),
        barTrack,
        createElement('span', 'harvest-value', formatSeeds(plot.totals.seeds)),
        createElement('span', 'harvest-lost',
          lost >= 1 ? `из-за событий потеряно ≈ ${formatSeeds(lost)}` : 'потерь от событий нет'),
      );
      container.append(row);
    });
    container.append(createElement('p', 'small-note',
      'Числа — следствие условных коэффициентов модели, а не измерение. ' +
      'Настоящий ответ даст только полевое сравнение участков.'));
  }

  return { renderPlotStats, renderInspector, addLogEntry, renderHarvest, formatSeeds };
})();
