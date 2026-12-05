// Раздел «Развитие растений»: ход цветения по датам на каждом участке.
const DevelopmentPage = (() => {
  const CHART_WIDTH = 720;
  const CHART_HEIGHT = 280;
  const PADDING = { top: 16, right: 16, bottom: 36, left: 44 };
  const PEAK_FLOWERING_PERCENT = 50;
  const Y_TICKS = [0, 25, 50, 75, 100];

  function getSeries(observations) {
    return Object.entries(Domain.PLOT_TYPES).map(([plotType, plot]) => ({
      plotType, plot,
      points: observations
        .filter((item) => item.plotType === plotType && Number.isFinite(item.floweringPercent))
        .map(({ date, floweringPercent }) => ({ time: new Date(date).getTime(), date, floweringPercent }))
        .sort((first, second) => first.time - second.time),
    }));
  }

  function renderChart(series) {
    const allTimes = series.flatMap(({ points }) => points.map(({ time }) => time));
    const minTime = Math.min(...allTimes);
    const timeSpan = Math.max(Math.max(...allTimes) - minTime, 1);
    const plotWidth = CHART_WIDTH - PADDING.left - PADDING.right;
    const plotHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;
    const toX = (time) => PADDING.left + ((time - minTime) / timeSpan) * plotWidth;
    const toY = (percent) => PADDING.top + (1 - percent / 100) * plotHeight;

    const grid = Y_TICKS.map((tick) => `
      <line x1="${PADDING.left}" x2="${CHART_WIDTH - PADDING.right}" y1="${toY(tick)}"
        y2="${toY(tick)}" stroke="#dfe3da"/>
      <text x="${PADDING.left - 8}" y="${toY(tick) + 4}" text-anchor="end" font-size="11"
        fill="#56625b">${tick}%</text>`).join('');
    const peakLine = `<line x1="${PADDING.left}" x2="${CHART_WIDTH - PADDING.right}"
      y1="${toY(PEAK_FLOWERING_PERCENT)}" y2="${toY(PEAK_FLOWERING_PERCENT)}" stroke="#e2ad3b"
      stroke-dasharray="4 4"/>`;
    const dates = [...new Set(series.flatMap(({ points }) => points.map(({ date }) => date)))];
    const xLabels = dates.map((date) => `<text x="${toX(new Date(date).getTime())}"
      y="${CHART_HEIGHT - 12}" text-anchor="middle" font-size="11" fill="#56625b">
      ${Format.formatDate(date).slice(0, 5)}</text>`).join('');
    const lines = series.map(({ plot, points }) => {
      const path = points.map(({ time, floweringPercent }, index) =>
        `${index === 0 ? 'M' : 'L'}${toX(time)},${toY(floweringPercent)}`).join(' ');
      const dots = points.map(({ time, floweringPercent }) =>
        `<circle cx="${toX(time)}" cy="${toY(floweringPercent)}" r="3.5" fill="${plot.accent}"/>`).join('');
      return `<path d="${path}" fill="none" stroke="${plot.accent}" stroke-width="2.5"/>${dots}`;
    }).join('');
    return `<svg viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}" role="img"
      aria-label="Доля раскрытых соцветий по датам на трёх участках">${grid}${peakLine}${xLabels}${lines}</svg>`;
  }

  function renderLegend(series) {
    return `<ul class="legend">${series.map(({ plot }) =>
      `<li><span style="background:${plot.accent}"></span>${plot.shortTitle}</li>`).join('')}
      <li><span class="legend-dashed"></span>Массовое цветение (${PEAK_FLOWERING_PERCENT} %)</li></ul>`;
  }

  function renderPeakTable(series) {
    const rows = series.map(({ plot, points }) => {
      if (points.length === 0) {
        return `<tr><td>${plot.shortTitle}</td><td colspan="3">нет записей о цветении</td></tr>`;
      }
      const peak = points.reduce((best, point) =>
        (point.floweringPercent > best.floweringPercent ? point : best));
      const massDates = points.filter(({ floweringPercent }) => floweringPercent >= PEAK_FLOWERING_PERCENT);
      const massWindow = massDates.length > 0
        ? `${Format.formatDate(massDates[0].date)} – ${Format.formatDate(massDates[massDates.length - 1].date)}`
        : 'не достигнуто';
      return `<tr><td>${plot.shortTitle}</td><td>${Format.formatDate(peak.date)}</td>
        <td class="number">${Format.formatPercent(peak.floweringPercent)}</td><td>${massWindow}</td></tr>`;
    }).join('');
    return `<table class="records-table"><thead><tr><th>Участок</th><th>Пик</th><th>Цветение</th>
      <th>Окно массового цветения</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function render(observations) {
    const records = observations.filter(({ floweringPercent }) => Number.isFinite(floweringPercent));
    const chartContainer = document.getElementById('development-chart');
    if (records.length === 0) {
      chartContainer.innerHTML = Ui.emptyState({ title: 'Нет записей о цветении',
        text: 'Указывайте «Цветение, %» в форме наблюдения — здесь появится ход цветения.',
        route: 'monitoring', actionLabel: 'Добавить наблюдение' });
      document.getElementById('development-peaks').innerHTML = '';
      return;
    }
    const series = getSeries(records);
    chartContainer.innerHTML = `${renderChart(series)}${renderLegend(series)}
      <p class="small-note">${Ui.sourceBadge(records)} Записей о цветении: ${records.length}.</p>`;
    document.getElementById('development-peaks').innerHTML = renderPeakTable(series);
  }

  function init() {
    document.addEventListener(FieldComparison.CHANGE_EVENT,
      (event) => render(event.detail.observations));
  }

  return { init };
})();
