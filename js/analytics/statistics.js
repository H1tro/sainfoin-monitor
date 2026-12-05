// Базовая статистика для малых выборок полевого опыта. Без библиотек: формулы короткие,
// а сайт должен работать без сети и сборки.
const Statistics = (() => {
  // Критическое значение t для двустороннего 95 % интервала по числу степеней свободы.
  // Значения из стандартной таблицы распределения Стьюдента; между строками берём
  // ближайшую меньшую степень свободы — интервал выходит чуть шире, то есть осторожнее.
  const T_CRITICAL_95 = [
    [1, 12.71], [2, 4.3], [3, 3.18], [4, 2.78], [5, 2.57], [6, 2.45], [7, 2.36], [8, 2.31],
    [9, 2.26], [10, 2.23], [12, 2.18], [15, 2.13], [20, 2.09], [30, 2.04], [60, 2.0],
    [120, 1.98],
  ];
  const T_CRITICAL_LARGE_SAMPLE = 1.96;
  // Модифицированный z-score (Iglewicz и Hoaglin, 1993): считается от медианы и медианного
  // абсолютного отклонения, поэтому сам выброс почти не сдвигает «норму» — в отличие от
  // обычного z-score, который на 5–6 точках почти никогда не превышает 2.
  const MAD_SCALE = 0.6745;

  function getMean(values) {
    if (values.length === 0) {
      return null;
    }
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  // Выборочное стандартное отклонение (делитель n − 1).
  function getStandardDeviation(values) {
    if (values.length < 2) {
      return null;
    }
    const mean = getMean(values);
    const squaredDeviations = values.reduce((sum, value) => sum + (value - mean) ** 2, 0);
    return Math.sqrt(squaredDeviations / (values.length - 1));
  }

  function getTCritical95(degreesOfFreedom) {
    const suitableRows = T_CRITICAL_95.filter(([rowDf]) => rowDf <= degreesOfFreedom);
    if (suitableRows.length === 0) {
      return T_CRITICAL_95[0][1];
    }
    const [lastDf, lastValue] = suitableRows[suitableRows.length - 1];
    const isBeyondTable = lastDf === T_CRITICAL_95[T_CRITICAL_95.length - 1][0] &&
      degreesOfFreedom > lastDf;
    return isBeyondTable ? T_CRITICAL_LARGE_SAMPLE : lastValue;
  }

  // 95 % интервал для разницы средних (treatment − baseline) по Уэлчу:
  // не предполагает равных дисперсий, что честнее для участков с разной погодой.
  function getWelchInterval(treatmentValues, baselineValues) {
    const treatmentSd = getStandardDeviation(treatmentValues);
    const baselineSd = getStandardDeviation(baselineValues);
    if (treatmentSd === null || baselineSd === null) {
      return null;
    }
    const treatmentVariance = treatmentSd ** 2 / treatmentValues.length;
    const baselineVariance = baselineSd ** 2 / baselineValues.length;
    const standardError = Math.sqrt(treatmentVariance + baselineVariance);
    const difference = getMean(treatmentValues) - getMean(baselineValues);

    if (standardError === 0) {
      return { difference, low: difference, high: difference, degreesOfFreedom: Infinity };
    }
    const degreesOfFreedom = (treatmentVariance + baselineVariance) ** 2 / (
      treatmentVariance ** 2 / (treatmentValues.length - 1) +
      baselineVariance ** 2 / (baselineValues.length - 1));
    const margin = getTCritical95(degreesOfFreedom) * standardError;
    return { difference, low: difference - margin, high: difference + margin, degreesOfFreedom };
  }

  // Коэффициент корреляции Пирсона для пар (x, y). null, если связь посчитать нельзя.
  function getPearsonCorrelation(pairs) {
    if (pairs.length < 3) {
      return null;
    }
    const meanX = getMean(pairs.map(([x]) => x));
    const meanY = getMean(pairs.map(([, y]) => y));
    let covariance = 0;
    let varianceX = 0;
    let varianceY = 0;
    pairs.forEach(([x, y]) => {
      covariance += (x - meanX) * (y - meanY);
      varianceX += (x - meanX) ** 2;
      varianceY += (y - meanY) ** 2;
    });
    if (varianceX === 0 || varianceY === 0) {
      return null;
    }
    return covariance / Math.sqrt(varianceX * varianceY);
  }

  function getMedian(values) {
    if (values.length === 0) {
      return null;
    }
    const sorted = [...values].sort((first, second) => first - second);
    const middle = Math.floor(sorted.length / 2);
    const isEvenCount = sorted.length % 2 === 0;
    return isEvenCount ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
  }

  /** Модифицированные z-оценки по порядку values; null, если разброса нет совсем. */
  function getModifiedZScores(values) {
    const median = getMedian(values);
    const deviations = values.map((value) => Math.abs(value - median));
    const medianDeviation = getMedian(deviations);
    if (!medianDeviation) {
      return null;
    }
    return values.map((value) => (MAD_SCALE * (value - median)) / medianDeviation);
  }

  return {
    getMean, getStandardDeviation, getWelchInterval, getPearsonCorrelation, getMedian,
    getModifiedZScores,
  };
})();
