// Линейный график «значение по датам» для нескольких участков. Общий для разделов
// «Развитие растений» и «Сравнение участков», чтобы оси и подписи выглядели одинаково.
const TrendChart = (() => {
  const CHART_WIDTH = 720;
  const CHART_HEIGHT = 280;
  const PADDING = { top: 16, right: 16, bottom: 36, left: 48 };
  const TICK_COUNT = 4;
  // Запас сверху, чтобы самая высокая точка не прилипала к краю графика.
  const HEADROOM = 1.1;
  const NICE_STEPS = [1, 2, 2.5, 5, 10];
  const GRID_COLOR = '#e4e8df';
  const LABEL_COLOR = '#5f675c';
  const REFERENCE_COLOR = '#e2ad3b';
  const DAY_MONTH_LENGTH = 5;

  // Округляет шаг сетки до «красивого» числа: 1, 2, 2.5, 5 × 10^n.
  function getNiceStep(rawStep) {
    const magnitude = 10 ** Math.floor(Math.log10(rawStep));
    const niceStep = NICE_STEPS.find((step) => step * magnitude >= rawStep);
    return niceStep * magnitude;
  }

  function getAxisMax(series, fixedMax) {
    if (Number.isFinite(fixedMax)) {
      return fixedMax;
    }
    const values = series.flatMap(({ points }) => points.map(({ value }) => value));
    const maxValue = Math.max(...values, 0);
    if (maxValue === 0) {
      return TICK_COUNT;
    }
    return getNiceStep((maxValue * HEADROOM) / TICK_COUNT) * TICK_COUNT;
  }

  function createScales(series, axisMax) {
    const allTimes = series.flatMap(({ points }) => points.map(({ date }) => Date.parse(date)));
    const minTime = Math.min(...allTimes);
    const timeSpan = Math.max(Math.max(...allTimes) - minTime, 1);
    const plotWidth = CHART_WIDTH - PADDING.left - PADDING.right;
    const plotHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;
    return {
      toX: (date) => PADDING.left + ((Date.parse(date) - minTime) / timeSpan) * plotWidth,
      toY: (value) => PADDING.top + (1 - value / axisMax) * plotHeight,
    };
  }

  function renderGrid(axisMax, toY, formatTick) {
    const ticks = Array.from({ length: TICK_COUNT + 1 }, (_, index) =>
      (axisMax / TICK_COUNT) * index);
    return ticks.map((tick) => `
      <line x1="${PADDING.left}" x2="${CHART_WIDTH - PADDING.right}" y1="${toY(tick)}"
        y2="${toY(tick)}" stroke="${GRID_COLOR}"/>
      <text x="${PADDING.left - 8}" y="${toY(tick) + 4}" text-anchor="end" font-size="11"
        fill="${LABEL_COLOR}">${formatTick(tick)}</text>`).join('');
  }

  function renderDateLabels(series, toX) {
    const dates = [...new Set(series.flatMap(({ points }) => points.map(({ date }) => date)))];
    return dates.map((date) => `<text x="${toX(date)}" y="${CHART_HEIGHT - 12}"
      text-anchor="middle" font-size="11" fill="${LABEL_COLOR}">
      ${Format.formatDate(date).slice(0, DAY_MONTH_LENGTH)}</text>`).join('');
  }

  function renderLines(series, { toX, toY }) {
    return series.map(({ color, points }) => {
      const path = points.map(({ date, value }, index) =>
        `${index === 0 ? 'M' : 'L'}${toX(date)},${toY(value)}`).join(' ');
      const dots = points.map(({ date, value }) =>
        `<circle cx="${toX(date)}" cy="${toY(value)}" r="3.5" fill="${color}"/>`).join('');
      return `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.5"/>${dots}`;
    }).join('');
  }

  function renderReferenceLine(referenceValue, toY) {
    if (!Number.isFinite(referenceValue)) {
      return '';
    }
    const y = toY(referenceValue);
    return `<line x1="${PADDING.left}" x2="${CHART_WIDTH - PADDING.right}" y1="${y}" y2="${y}"
      stroke="${REFERENCE_COLOR}" stroke-dasharray="4 4"/>`;
  }

  /**
   * Рисует SVG. series: [{ color, points: [{ date, value }] }], точки отсортированы по дате.
   * options: { ariaLabel, axisMax?, referenceValue?, formatTick? }.
   */
  function render(series, options) {
    const formatTick = options.formatTick || Format.formatNumber;
    const axisMax = getAxisMax(series, options.axisMax);
    const scales = createScales(series, axisMax);
    return `<svg viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}" role="img"
      aria-label="${options.ariaLabel}">${renderGrid(axisMax, scales.toY, formatTick)}
      ${renderReferenceLine(options.referenceValue, scales.toY)}
      ${renderDateLabels(series, scales.toX)}${renderLines(series, scales)}</svg>`;
  }

  // Несколько записей одного участка за один день сводим к среднему, иначе линия «скачет»
  // вертикально внутри дня.
  function getDailyMeans(records, metric) {
    const valuesByDate = new Map();
    records.forEach((item) => {
      const values = valuesByDate.get(item.date) || [];
      valuesByDate.set(item.date, [...values, item[metric]]);
    });
    return [...valuesByDate.entries()]
      .map(([date, values]) => ({ date, value: Statistics.getMean(values) }))
      .sort((first, second) => Date.parse(first.date) - Date.parse(second.date));
  }

  /** Ряды по участкам: для каждого участка среднее выбранного показателя по датам. */
  function getPlotSeries(observations, metric) {
    return Object.entries(Domain.PLOT_TYPES).map(([plotType, plot]) => ({
      plotType,
      plot,
      color: plot.accent,
      points: getDailyMeans(observations.filter((item) =>
        item.plotType === plotType && Number.isFinite(item[metric])), metric),
    }));
  }

  return { render, getPlotSeries };
})();
