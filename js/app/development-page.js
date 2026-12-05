// Раздел «Развитие растений»: ход цветения по датам на каждом участке.
const DevelopmentPage = (() => {
  const PEAK_FLOWERING_PERCENT = 50;
  const FULL_FLOWERING_PERCENT = 100;

  function renderLegend(series) {
    return `<ul class="legend">${series.map(({ plot }) =>
      `<li><span style="background:${plot.accent}"></span>${plot.shortTitle}</li>`).join('')}
      <li><span class="legend-dashed"></span>Массовое цветение
        (${PEAK_FLOWERING_PERCENT} %)</li></ul>`;
  }

  function getMassWindow(points) {
    const massDates = points.filter(({ value }) => value >= PEAK_FLOWERING_PERCENT);
    if (massDates.length === 0) {
      return 'не достигнуто';
    }
    const firstDate = Format.formatDate(massDates[0].date);
    const lastDate = Format.formatDate(massDates[massDates.length - 1].date);
    return `${firstDate} – ${lastDate}`;
  }

  function renderPeakTable(series) {
    const rows = series.map(({ plot, points }) => {
      if (points.length === 0) {
        return `<tr><td>${plot.shortTitle}</td><td colspan="3">нет записей о цветении</td></tr>`;
      }
      const peak = points.reduce((best, point) => (point.value > best.value ? point : best));
      return `<tr><td>${plot.shortTitle}</td><td>${Format.formatDate(peak.date)}</td>
        <td class="number">${Format.formatPercent(peak.value)}</td>
        <td>${getMassWindow(points)}</td></tr>`;
    }).join('');
    return `<table class="records-table"><thead><tr><th>Участок</th><th>Пик</th>
      <th>Цветение</th><th>Окно массового цветения</th></tr></thead>
      <tbody>${rows}</tbody></table>`;
  }

  function render(observations) {
    const records = observations.filter(({ floweringPercent }) =>
      Number.isFinite(floweringPercent));
    const chartContainer = document.getElementById('development-chart');
    if (records.length === 0) {
      chartContainer.innerHTML = Ui.emptyState({ title: 'Нет записей о цветении',
        text: 'Указывайте «Цветение, %» в форме наблюдения — здесь появится ход цветения.',
        route: 'monitoring', actionLabel: 'Добавить наблюдение' });
      document.getElementById('development-peaks').innerHTML = '';
      return;
    }
    const series = TrendChart.getPlotSeries(records, 'floweringPercent');
    const chart = TrendChart.render(series, {
      ariaLabel: 'Доля раскрытых соцветий по датам на трёх участках',
      axisMax: FULL_FLOWERING_PERCENT,
      referenceValue: PEAK_FLOWERING_PERCENT,
      formatTick: (tick) => `${tick}%`,
    });
    chartContainer.innerHTML = `${chart}${renderLegend(series)}
      <p class="small-note">${Ui.sourceBadge(records)} Записей о цветении: ${records.length}.</p>`;
    document.getElementById('development-peaks').innerHTML = renderPeakTable(series);
  }

  function init() {
    document.addEventListener(FieldComparison.CHANGE_EVENT,
      (event) => render(event.detail.observations));
  }

  return { init };
})();
