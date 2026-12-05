// Модель-иллюстрация сезона цветения эспарцета: пчёлы → посещения цветков → бобы → семена.
// Все коэффициенты УСЛОВНЫЕ: они подобраны, чтобы показать механизм, а не предсказать урожай.
const SimulationModel = (() => {
  const SEASON_DAYS = 30;
  const RACEME_COLUMNS = 6;
  const RACEME_ROWS = 5;
  const FLORETS_PER_RACEME = 40;
  const RACEME_FLOWERING_DAYS = 10;
  const FLORETS_OPENING_PER_DAY = Math.ceil(FLORETS_PER_RACEME / RACEME_FLOWERING_DAYS);
  const LAST_BLOOM_START_DAY = 14;
  // Цветок, который не опылили за это время, вянет.
  const FLORET_OPEN_DAYS = 2;
  // Эспарцет плохо самоопыляется, поэтому шанс без насекомых маленький.
  const SELF_POLLINATION_CHANCE = 0.05;
  const POLLINATION_CHANCE_PER_VISIT = 0.3;
  const VISITS_PER_FORAGER_PER_DAY = 30;
  const FORAGERS_PER_HIVE = 8;
  const WILD_FORAGERS = 5;
  // Боб эспарцета односемянный; не каждый боб наливается.
  const POD_FILL_CHANCE = 0.85;
  const POD_FILL_CHANCE_IN_HEAT = 0.6;
  const SEED_MASS_G = 0.02;
  const FROST_KILL_CHANCE = 0.6;

  const FLORET_STATE = {
    BUD: 'bud',
    OPEN: 'open',
    POD: 'pod',
    EMPTY_POD: 'emptyPod',
    WITHERED: 'withered',
    FROZEN: 'frozen',
  };

  const PLOT_TYPES = [
    { id: 'open', title: 'Обычный участок', hasHives: false, isNetted: false },
    { id: 'apiary', title: 'Участок с пасекой', hasHives: true, isNetted: false },
    { id: 'isolated', title: 'Контроль под сеткой', hasHives: false, isNetted: true },
  ];

  // Повторяемый генератор случайных чисел (mulberry32), чтобы сезон можно было воспроизвести.
  function createRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let mixed = state;
      mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createRaceme(row, column, random) {
    return {
      row,
      column,
      startDay: 1 + Math.floor(random() * LAST_BLOOM_START_DAY),
      visits: 0,
      florets: Array.from({ length: FLORETS_PER_RACEME }, () => ({
        state: FLORET_STATE.BUD,
        openedDay: null,
        expected: { aliveActual: 1, aliveBaseline: 1, podsActual: 0, podsBaseline: 0 },
      })),
    };
  }

  function createPlot(plotType, random) {
    const racemes = [];
    for (let row = 0; row < RACEME_ROWS; row++) {
      for (let column = 0; column < RACEME_COLUMNS; column++) {
        racemes.push(createRaceme(row, column, random));
      }
    }
    return {
      ...plotType,
      racemes,
      beeHealth: 1,
      today: { foragers: 0, visits: 0 },
      totals: { visits: 0, pods: 0, seeds: 0, withered: 0, frozen: 0 },
    };
  }

  function createSimulation({ hiveCount, seed }) {
    const random = createRandom(seed);
    return {
      day: 0,
      hiveCount,
      random,
      plots: PLOT_TYPES.map((plotType) => createPlot(plotType, random)),
    };
  }

  /** Сколько пчёл-сборщиц работает на участке при нормальной погоде. */
  function getForagers(plot, hiveCount) {
    if (plot.isNetted) {
      return 0;
    }
    const hiveForagers = plot.hasHives ? hiveCount * FORAGERS_PER_HIVE : 0;
    return (hiveForagers + WILD_FORAGERS) * plot.beeHealth;
  }

  function openNewFlorets(plot, day) {
    plot.racemes.forEach((raceme) => {
      const isBlooming = day >= raceme.startDay && day < raceme.startDay + RACEME_FLOWERING_DAYS;
      if (!isBlooming) {
        return;
      }
      raceme.florets
        .filter((floret) => floret.state === FLORET_STATE.BUD)
        .slice(0, FLORETS_OPENING_PER_DAY)
        .forEach((floret) => {
          floret.state = FLORET_STATE.OPEN;
          floret.openedDay = day;
        });
    });
  }

  function collectOpenFlorets(plot) {
    return plot.racemes.flatMap((raceme) => raceme.florets
      .filter((floret) => floret.state === FLORET_STATE.OPEN)
      .map((floret) => ({ raceme, floret })));
  }

  function freezeOpenFlorets(openFlorets, random) {
    const frozen = openFlorets.filter(() => random() < FROST_KILL_CHANCE);
    frozen.forEach(({ floret }) => { floret.state = FLORET_STATE.FROZEN; });
    return frozen.length;
  }

  function getPollinationChance(visitsPerFloret) {
    const missChance = (1 - SELF_POLLINATION_CHANCE) *
      Math.exp(-visitsPerFloret * POLLINATION_CHANCE_PER_VISIT);
    return 1 - missChance;
  }

  function witherOldFlorets(plot, day) {
    let witheredCount = 0;
    plot.racemes.forEach((raceme) => raceme.florets.forEach((floret) => {
      const isTooOld = floret.state === FLORET_STATE.OPEN &&
        day - floret.openedDay + 1 >= FLORET_OPEN_DAYS;
      if (isTooOld) {
        floret.state = FLORET_STATE.WITHERED;
        witheredCount += 1;
      }
    }));
    return witheredCount;
  }

  // Учёт потерь в ожидаемых значениях, отдельно от случайного исхода:
  // для каждого цветка за всё время, пока он раскрыт, считаем шанс дать боб
  // в реальной погоде и при обычной погоде. Разница, когда цветок отцвёл, — потеря.
  function updateExpectedPods(plot, day, chances) {
    let lostFlorets = 0;
    plot.racemes.forEach((raceme) => raceme.florets.forEach((floret) => {
      const lastOpenDay = floret.openedDay + FLORET_OPEN_DAYS - 1;
      const isInOpenWindow = floret.openedDay !== null && day <= lastOpenDay;
      if (!isInOpenWindow) {
        return;
      }
      const expected = floret.expected;
      if (chances.isFrost) {
        expected.aliveActual *= 1 - FROST_KILL_CHANCE;
      }
      expected.podsActual += expected.aliveActual * chances.actual;
      expected.aliveActual *= 1 - chances.actual;
      expected.podsBaseline += expected.aliveBaseline * chances.baseline;
      expected.aliveBaseline *= 1 - chances.baseline;
      if (day === lastOpenDay) {
        lostFlorets += Math.max(0, expected.podsBaseline - expected.podsActual);
      }
    }));
    return lostFlorets;
  }

  // Один день на участке: раскрытие цветков, погода, посещения, опыление, увядание.
  function stepPlot(simulation, plot, conditions) {
    const { random, day } = simulation;
    openNewFlorets(plot, day);

    let openFlorets = collectOpenFlorets(plot);
    const frozenCount = conditions.isFrost ? freezeOpenFlorets(openFlorets, random) : 0;
    const floretsBeforeFrost = openFlorets.length;
    openFlorets = openFlorets.filter(({ floret }) => floret.state === FLORET_STATE.OPEN);

    const foragers = getForagers(plot, simulation.hiveCount);
    const baselineVisits = foragers * VISITS_PER_FORAGER_PER_DAY;
    const visits = baselineVisits * conditions.flightFactor;
    const pollinationChance = getPollinationChance(visits / Math.max(openFlorets.length, 1));
    const baselineChance = getPollinationChance(
      baselineVisits / Math.max(floretsBeforeFrost, 1));
    const podFillChance = conditions.isHeat ? POD_FILL_CHANCE_IN_HEAT : POD_FILL_CHANCE;

    let newPods = 0;
    let newSeeds = 0;
    openFlorets.forEach(({ raceme, floret }) => {
      raceme.visits += visits / openFlorets.length;
      if (random() >= pollinationChance) {
        return;
      }
      newPods += 1;
      const isFilled = random() < podFillChance;
      floret.state = isFilled ? FLORET_STATE.POD : FLORET_STATE.EMPTY_POD;
      newSeeds += isFilled ? 1 : 0;
    });

    const lostFlorets = updateExpectedPods(plot, day, {
      actual: pollinationChance,
      baseline: baselineChance,
      isFrost: conditions.isFrost,
    });
    const lostSeedsToHeat = conditions.isHeat
      ? newPods * (POD_FILL_CHANCE - POD_FILL_CHANCE_IN_HEAT)
      : 0;
    const witheredCount = witherOldFlorets(plot, day);

    plot.today = { foragers, visits };
    plot.totals.visits += visits;
    plot.totals.pods += newPods;
    plot.totals.seeds += newSeeds;
    plot.totals.withered += witheredCount;
    plot.totals.frozen += frozenCount;

    return {
      foragers,
      visits,
      baselineVisits,
      lostFlorets,
      lostSeeds: lostFlorets * POD_FILL_CHANCE + lostSeedsToHeat,
      frozenCount,
      newPods,
      newSeeds,
    };
  }

  /**
   * Продвигает сезон на день. conditions: { flightFactor, isFrost, isHeat }.
   * Возвращает отчёт дня по каждому участку.
   */
  function stepDay(simulation, conditions) {
    simulation.day += 1;
    const plotReports = {};
    simulation.plots.forEach((plot) => {
      plotReports[plot.id] = stepPlot(simulation, plot, conditions);
    });
    return { day: simulation.day, plots: plotReports };
  }

  function isSeasonOver(simulation) {
    return simulation.day >= SEASON_DAYS;
  }

  function countBloomingRacemes(plot) {
    return plot.racemes.filter((raceme) =>
      raceme.florets.some((floret) => floret.state === FLORET_STATE.OPEN)).length;
  }

  function summarizeRaceme(raceme) {
    const counts = Object.fromEntries(Object.values(FLORET_STATE).map((state) => [state, 0]));
    raceme.florets.forEach((floret) => { counts[floret.state] += 1; });
    return counts;
  }

  return {
    SEASON_DAYS,
    RACEME_COLUMNS,
    RACEME_ROWS,
    FLORETS_PER_RACEME,
    SEED_MASS_G,
    FLORET_STATE,
    createSimulation,
    stepDay,
    isSeasonOver,
    getForagers,
    countBloomingRacemes,
    summarizeRaceme,
  };
})();
