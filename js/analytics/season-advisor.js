// Советник сезона: до четырёх следующих шагов по журналу. Правила, а не модель:
// после пилота их заменит модель, откалиброванная на настоящих данных.
const SeasonAdvisor = (() => {
  const MAX_STEPS = 4;
  const STALE_DAYS = 3;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const KEY_METRIC = 'seedsGramsPerM2';
  const RECORD_WORDS = ['запись', 'записи', 'записей'];

  function countRecords(observations, plotType, metric) {
    return EffectAnalysis.getPlotValues(observations, plotType, metric).length;
  }

  function buildMissingRecordSteps(observations) {
    return Object.entries(Domain.PLOT_TYPES)
      .map(([plotType, plot]) => ({
        plotType, plot,
        missing: EffectAnalysis.MIN_RECORDS_PER_PLOT - countRecords(observations, plotType, KEY_METRIC),
      }))
      .filter(({ missing }) => missing > 0)
      .sort((first, second) => second.missing - first.missing)
      .map(({ plotType, plot, missing }) => ({
        priority: 1,
        title: `Добавьте ${missing} ${Format.pluralize(missing, RECORD_WORDS)} с массой семян: ` +
          `«${plot.shortTitle}»`,
        reason: `Для сравнения нужно ${EffectAnalysis.MIN_RECORDS_PER_PLOT} записей на каждом участке.`,
        action: { route: 'monitoring', plotType, label: 'Добавить' },
      }));
  }

  function buildStaleStep(observations, today) {
    const ownRecords = observations.filter(({ isDemo }) => !isDemo);
    if (ownRecords.length === 0) {
      return { priority: 0, title: 'Внесите первое своё наблюдение',
        reason: 'Сейчас на экране только демо-данные. Выводы по ним — пример интерфейса.',
        action: { route: 'monitoring', label: 'Внести' } };
    }
    const latestDate = ownRecords.map(({ date }) => date).sort().pop();
    const daysSince = Math.floor((today - new Date(latestDate)) / DAY_MS);
    if (daysSince < STALE_DAYS) {
      return null;
    }
    return { priority: 2, title: `Последняя своя запись — ${daysSince} дн. назад`,
      reason: 'В цветение эспарцета окно наблюдений короткое: записывайте каждые 1–2 дня.',
      action: { route: 'monitoring', label: 'Внести' } };
  }

  function buildSameDayStep(observations) {
    const datesByPlot = Object.keys(Domain.PLOT_TYPES).map((plotType) => new Set(
      observations.filter((item) => item.plotType === plotType).map(({ date }) => date)));
    const sharedDates = [...datesByPlot[0]].filter((date) =>
      datesByPlot.every((dates) => dates.has(date)));
    if (observations.length === 0 || sharedDates.length >= EffectAnalysis.MIN_RECORDS_PER_PLOT) {
      return null;
    }
    return { priority: 3, title: 'Наблюдайте все три участка в один день',
      reason: `Дней, когда записаны все участки: ${sharedDates.length}. Так погода одинаково ` +
        'влияет на сравнение.',
      action: { route: 'comparison', label: 'Сравнение' } };
  }

  function buildVisionStep() {
    return { priority: 4, title: 'Проверьте подсчёт бобов по фото',
      reason: 'Ручная проверка счётчика — основа будущей модели зрения.',
      action: { route: 'vision', label: 'Камера' } };
  }

  /** Следующие шаги для пользователя, отсортированные по важности. */
  function buildSteps(observations, today = new Date()) {
    return [
      buildStaleStep(observations, today),
      ...buildMissingRecordSteps(observations),
      buildSameDayStep(observations),
      buildVisionStep(),
    ]
      .filter(Boolean)
      .sort((first, second) => first.priority - second.priority)
      .slice(0, MAX_STEPS);
  }

  return { buildSteps };
})();
