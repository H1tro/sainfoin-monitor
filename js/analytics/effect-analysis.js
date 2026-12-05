// Оценка эффекта: насколько показатель на одном участке отличается от другого и
// насколько можно доверять этой разнице. Правила уверенности — в docs/PRODUCT_SPEC.md §5.
const EffectAnalysis = (() => {
  const MIN_RECORDS_PER_PLOT = 5;
  // Доля записей в ветер или дождь, выше которой погода может исказить сравнение.
  const BAD_WEATHER_SHARE_LIMIT = 0.3;
  const BAD_WEATHER = ['windy', 'rainy'];

  const CONFIDENCE_LEVELS = {
    insufficient: { label: 'Недостаточно данных', score: 0 },
    low: { label: 'Низкая', score: 1 },
    medium: { label: 'Средняя', score: 2 },
    elevated: { label: 'Выше средней', score: 3 },
  };

  // Сравнения, которые имеют смысл в дизайне опыта из трёх участков.
  const COMPARISONS = {
    apiaryVsOpen: { treatment: 'apiary', baseline: 'open',
      question: 'Даёт ли пасека прибавку к обычному участку?' },
    openVsIsolated: { treatment: 'open', baseline: 'isolated',
      question: 'Сколько дают опылители по сравнению с участком под сеткой?' },
  };

  function getPlotValues(observations, plotType, metric) {
    return observations
      .filter((observation) => observation.plotType === plotType)
      .map((observation) => observation[metric])
      .filter((value) => Number.isFinite(value));
  }

  function getBadWeatherShare(records) {
    if (records.length === 0) {
      return 0;
    }
    return records.filter(({ weather }) => BAD_WEATHER.includes(weather)).length / records.length;
  }

  function chooseConfidence({ interval, hasDemo, badWeatherShare }) {
    const crossesZero = interval.low <= 0 && interval.high >= 0;
    if (crossesZero) {
      return 'low';
    }
    if (hasDemo || badWeatherShare > BAD_WEATHER_SHARE_LIMIT) {
      return 'medium';
    }
    return 'elevated';
  }

  function collectWarnings({ hasDemo, badWeatherShare, baselineMean }) {
    const warnings = [];
    if (hasDemo) {
      warnings.push('В расчёте есть демо-записи — это не измерения.');
    }
    if (badWeatherShare > BAD_WEATHER_SHARE_LIMIT) {
      const sharePercent = Math.round(badWeatherShare * 100);
      warnings.push(`${sharePercent} % записей сделаны в ветер или дождь: погода может ` +
        'исказить разницу между участками.');
    }
    if (baselineMean === 0) {
      warnings.push('Среднее на участке сравнения равно нулю — прирост в процентах не считается.');
    }
    warnings.push('Это сравнение средних, а не доказательство причины. Нужны повторы в ' +
      'разные сезоны и в разных хозяйствах.');
    return warnings;
  }

  function toPercent(value, baselineMean) {
    return baselineMean > 0 ? (value / baselineMean) * 100 : null;
  }

  /**
   * Сравнивает показатель metric между участками comparisonKey (см. COMPARISONS).
   * Возвращает средние, разницу, 95 % интервал, уровень уверенности и предупреждения.
   */
  function analyze(observations, { metric, comparisonKey }) {
    const { treatment, baseline, question } = COMPARISONS[comparisonKey];
    const treatmentValues = getPlotValues(observations, treatment, metric);
    const baselineValues = getPlotValues(observations, baseline, metric);
    const usedRecords = observations.filter((observation) =>
      [treatment, baseline].includes(observation.plotType) && Number.isFinite(observation[metric]));
    const base = {
      metric, comparisonKey, treatment, baseline, question,
      treatmentCount: treatmentValues.length,
      baselineCount: baselineValues.length,
      treatmentMean: Statistics.getMean(treatmentValues),
      baselineMean: Statistics.getMean(baselineValues),
      hasDemo: usedRecords.some(({ isDemo }) => isDemo),
      recordCount: usedRecords.length,
    };

    const missingRecords = Math.max(0, MIN_RECORDS_PER_PLOT - treatmentValues.length) +
      Math.max(0, MIN_RECORDS_PER_PLOT - baselineValues.length);
    if (missingRecords > 0) {
      return { ...base, confidence: 'insufficient', missingRecords,
        warnings: [`Нужно не меньше ${MIN_RECORDS_PER_PLOT} записей с этим показателем на ` +
          `каждом участке. Не хватает: ${missingRecords}.`] };
    }

    const interval = Statistics.getWelchInterval(treatmentValues, baselineValues);
    const badWeatherShare = getBadWeatherShare(usedRecords);
    const confidence = chooseConfidence({ interval, hasDemo: base.hasDemo, badWeatherShare });
    return {
      ...base,
      missingRecords: 0,
      difference: interval.difference,
      low: interval.low,
      high: interval.high,
      percent: toPercent(interval.difference, base.baselineMean),
      percentLow: toPercent(interval.low, base.baselineMean),
      percentHigh: toPercent(interval.high, base.baselineMean),
      badWeatherShare,
      confidence,
      warnings: collectWarnings({ hasDemo: base.hasDemo, badWeatherShare,
        baselineMean: base.baselineMean }),
    };
  }

  return { analyze, COMPARISONS, CONFIDENCE_LEVELS, MIN_RECORDS_PER_PLOT, getPlotValues };
})();
