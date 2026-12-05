// AI-выводы: правила и статистика над журналом наблюдений. Не нейросеть.
// Каждый вывод говорит, на скольких записях он основан и почему это связь, а не причина.
const InsightsEngine = (() => {
  // Ниже этого числа пар корреляцию не показываем: на 3–4 точках она почти случайна.
  const MIN_PAIRS_FOR_CORRELATION = 8;
  const STRONG_CORRELATION = 0.6;
  const MODERATE_CORRELATION = 0.3;
  const POLLINATED_PLOTS = ['open', 'apiary'];
  // Порог модифицированного z-score, рекомендованный Iglewicz и Hoaglin для поиска выбросов.
  const UNUSUAL_Z_SCORE = 3.5;
  const MIN_RECORDS_FOR_UNUSUAL = 5;
  const MAX_UNUSUAL_SHOWN = 3;
  const UNUSUAL_METRICS = ['visitsPer10Min', 'podsPerRaceme', 'seedsGramsPerM2'];

  function describeCorrelationStrength(coefficient) {
    const absolute = Math.abs(coefficient);
    if (absolute >= STRONG_CORRELATION) {
      return 'сильная';
    }
    if (absolute >= MODERATE_CORRELATION) {
      return 'умеренная';
    }
    return 'слабая или отсутствует';
  }

  // Посещения и бобы — на участках, где опылители есть. Участок под сеткой исключаем:
  // там ноль посещений из-за сетки, и он искусственно «создал» бы сильную связь.
  function buildVisitsPodsInsight(observations) {
    const pairs = observations
      .filter((observation) => POLLINATED_PLOTS.includes(observation.plotType))
      .filter((observation) => Number.isFinite(observation.visitsPer10Min) &&
        Number.isFinite(observation.podsPerRaceme))
      .map((observation) => [observation.visitsPer10Min, observation.podsPerRaceme]);

    if (pairs.length < MIN_PAIRS_FOR_CORRELATION) {
      return { id: 'visits-pods', kind: 'relationship', tone: 'neutral',
        title: 'Связь посещений и бобов пока не оценить',
        text: `Нужно не меньше ${MIN_PAIRS_FOR_CORRELATION} записей, где измерены и ` +
          `посещения, и бобы. Сейчас: ${pairs.length}.`,
        basis: `${pairs.length} пар` };
    }
    const coefficient = Statistics.getPearsonCorrelation(pairs);
    if (coefficient === null) {
      return null;
    }
    const direction = coefficient > 0 ? 'больше посещений — больше бобов' :
      'больше посещений — меньше бобов';
    return { id: 'visits-pods', kind: 'relationship', tone: 'info',
      title: `Посещения и бобы: связь ${describeCorrelationStrength(coefficient)} ` +
        `(r = ${coefficient.toFixed(2)})`,
      text: `В записях с обычного участка и участка с пасекой ${direction}. Это корреляция, ` +
        'а не причина: в солнечные дни и пчёл больше, и цветы сами развиваются лучше. ' +
        'Причинный вклад опылителей показывает только сравнение с участком под сеткой.',
      basis: `${pairs.length} пар, участок под сеткой исключён` };
  }

  function buildWeatherInsight(observations) {
    const visitsByWeather = {};
    observations
      .filter((observation) => POLLINATED_PLOTS.includes(observation.plotType) &&
        Number.isFinite(observation.visitsPer10Min))
      .forEach(({ weather, visitsPer10Min }) => {
        visitsByWeather[weather] = [...(visitsByWeather[weather] || []), visitsPer10Min];
      });
    const weatherMeans = Object.entries(visitsByWeather)
      .map(([weather, values]) => ({ weather, mean: Statistics.getMean(values), count: values.length }))
      .sort((first, second) => second.mean - first.mean);

    if (weatherMeans.length < 2) {
      return { id: 'weather', kind: 'weather', tone: 'neutral',
        title: 'Влияние погоды пока не видно',
        text: 'Нужны записи хотя бы в двух разных типах погоды.',
        basis: `${weatherMeans.length} тип погоды` };
    }
    const best = weatherMeans[0];
    const worst = weatherMeans[weatherMeans.length - 1];
    const summary = weatherMeans.map(({ weather, mean, count }) =>
      `${Domain.WEATHER_LABELS[weather]}: ${Format.formatNumber(mean)} (${count})`).join(' · ');
    return { id: 'weather', kind: 'weather', tone: 'info',
      title: `Больше всего посещений — «${Domain.WEATHER_LABELS[best.weather].toLowerCase()}», ` +
        `меньше всего — «${Domain.WEATHER_LABELS[worst.weather].toLowerCase()}»`,
      text: `Среднее посещений за 10 минут: ${summary}. Сравнивайте участки по записям ` +
        'одного дня: так погода влияет на оба участка одинаково.',
      basis: 'обычный участок и участок с пасекой' };
  }

  function buildEffectInsight(observations, metric) {
    const result = EffectAnalysis.analyze(observations, { metric, comparisonKey: 'apiaryVsOpen' });
    const metricLabel = Domain.METRICS[metric].label.toLowerCase();
    if (result.confidence === 'insufficient') {
      return { id: `effect-${metric}`, kind: 'effect', tone: 'neutral',
        title: `Эффект пасеки (${metricLabel}): данных мало`, text: result.warnings[0],
        basis: `${result.recordCount} записей`, result };
    }
    const confidenceLabel = EffectAnalysis.CONFIDENCE_LEVELS[result.confidence].label.toLowerCase();
    return { id: `effect-${metric}`, kind: 'effect',
      tone: result.confidence === 'low' ? 'warning' : 'info',
      title: `Пасека против обычного участка (${metricLabel}): ` +
        `${Format.formatSignedPercent(result.percent)}, уверенность ${confidenceLabel}`,
      text: `95 % интервал: от ${Format.formatSignedPercent(result.percentLow)} до ` +
        `${Format.formatSignedPercent(result.percentHigh)}. ${result.warnings.join(' ')}`,
      basis: `${result.recordCount} записей`, result };
  }

  function buildDataQualityInsight(observations) {
    const missingSeeds = observations.filter(({ seedsGramsPerM2 }) => !Number.isFinite(seedsGramsPerM2));
    const demoCount = observations.filter(({ isDemo }) => isDemo).length;
    const problems = [];
    if (demoCount > 0) {
      problems.push(`${demoCount} из ${observations.length} записей — демо`);
    }
    if (missingSeeds.length > 0) {
      problems.push(`в ${missingSeeds.length} записях нет массы семян`);
    }
    if (problems.length === 0) {
      return { id: 'quality', kind: 'quality', tone: 'success', title: 'Данные без явных пропусков',
        text: 'Все записи свои и содержат массу семян.', basis: `${observations.length} записей` };
    }
    return { id: 'quality', kind: 'quality', tone: 'warning', title: 'Качество данных',
      text: `${problems.join('; ')}. Масса семян — главный показатель гипотезы: посещения ` +
        'и бобы сами по себе не доказывают прибавку урожая.',
      basis: `${observations.length} записей` };
  }

  function findUnusualInPlot(observations, plotType, metric) {
    const records = observations.filter((item) =>
      item.plotType === plotType && Number.isFinite(item[metric]));
    if (records.length < MIN_RECORDS_FOR_UNUSUAL) {
      return [];
    }
    const values = records.map((item) => item[metric]);
    const scores = Statistics.getModifiedZScores(values);
    if (!scores) {
      return [];
    }
    const median = Statistics.getMedian(values);
    return records
      .map((record, index) => ({ record, metric, median, score: scores[index] }))
      .filter(({ score }) => Math.abs(score) > UNUSUAL_Z_SCORE);
  }

  function describeUnusual({ record, metric, median }) {
    const plotTitle = Domain.PLOT_TYPES[record.plotType].shortTitle;
    const metricLabel = Domain.METRICS[metric].shortLabel;
    return `${Format.formatDate(record.date)}, ${plotTitle}: ` +
      `${Format.formatNumber(record[metric])} ${metricLabel} ` +
      `(обычно около ${Format.formatNumber(median)})`;
  }

  // Ищем записи, которые резко выбиваются из остальных записей того же участка.
  // Это повод перепроверить запись (опечатка, другой метод, ветер), а не открытие.
  function buildUnusualChangesInsight(observations) {
    const unusual = Object.keys(Domain.PLOT_TYPES).flatMap((plotType) =>
      UNUSUAL_METRICS.flatMap((metric) => findUnusualInPlot(observations, plotType, metric)))
      .sort((first, second) => Math.abs(second.score) - Math.abs(first.score));
    const basis = `участки с ${MIN_RECORDS_FOR_UNUSUAL}+ записями, медиана и MAD`;
    if (unusual.length === 0) {
      return { id: 'unusual', kind: 'unusual', tone: 'success',
        title: 'Резко выбивающихся записей нет',
        text: 'Ни одна запись не отличается от остальных записей своего участка настолько, ' +
          'чтобы её стоило перепроверить. На малом числе записей проверка грубая.',
        basis };
    }
    const shown = unusual.slice(0, MAX_UNUSUAL_SHOWN).map(describeUnusual).join('; ');
    const hiddenCount = unusual.length - MAX_UNUSUAL_SHOWN;
    const more = hiddenCount > 0 ? ` И ещё ${hiddenCount}.` : '';
    return { id: 'unusual', kind: 'unusual', tone: 'warning',
      title: `Необычные значения: ${unusual.length} — проверьте записи`,
      text: `${shown}.${more} Сверьте с полевым журналом: это может быть опечатка, ` +
        'другой способ учёта или особый день. Не удаляйте запись, если она верна.',
      basis };
  }

  /** Все выводы по журналу, от главного к второстепенному. */
  function buildInsights(observations) {
    if (observations.length === 0) {
      return [];
    }
    return [
      buildEffectInsight(observations, 'seedsGramsPerM2'),
      buildEffectInsight(observations, 'podsPerRaceme'),
      buildVisitsPodsInsight(observations),
      buildWeatherInsight(observations),
      buildUnusualChangesInsight(observations),
      buildDataQualityInsight(observations),
    ].filter(Boolean);
  }

  return { buildInsights };
})();
