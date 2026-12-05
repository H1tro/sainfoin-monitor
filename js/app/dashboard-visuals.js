// Визуальные блоки «Обзора»: сцена поля с метками участков, вертикальные полосы
// «минимум–максимум» по участкам и лента записей массы семян. Только отрисовка:
// все числа считаются из журнала наблюдений, ничего не придумывается.
const DashboardVisuals = (() => {
  const PLOT_ORDER = Object.keys(Domain.PLOT_TYPES);
  // Где на сцене стоят метки участков, в % от ширины и высоты сцены.
  const CHIP_POSITIONS = {
    open: { left: 6, top: 14 },
    apiary: { left: 40, top: 46 },
    isolated: { left: 64, top: 12 },
  };
  // Запас над самым большим значением, чтобы подпись среднего не упиралась в край.
  const RANGE_HEADROOM = 1.2;
  const STRIP_PLOTS = ['open', 'apiary'];
  const MIN_STRIP_HEIGHT_PERCENT = 4;

  function getLatestFlowering(observations, plotType) {
    const latest = observations
      .filter((item) => item.plotType === plotType && Number.isFinite(item.floweringPercent))
      .sort((first, second) => Date.parse(second.date) - Date.parse(first.date))[0];
    return latest ? Format.formatPercent(latest.floweringPercent) : '—';
  }

  function renderFieldChip(observations, plotType) {
    const plot = Domain.PLOT_TYPES[plotType];
    const { left, top } = CHIP_POSITIONS[plotType];
    const visits = Statistics.getMean(
      EffectAnalysis.getPlotValues(observations, plotType, 'visitsPer10Min'));
    return `<div class="field-chip" style="left:${left}%;top:${top}%;--plot-accent:${plot.accent}">
      <span class="field-chip-title"><i></i>${plot.shortTitle}</span>
      <span>${Format.formatNumber(visits)} посещ./10 мин</span>
      <span>цветение ${getLatestFlowering(observations, plotType)}</span>
    </div>`;
  }

  /** Сцена поля: фото (или заглушка) и плавающие метки со средними по участкам. */
  function renderFieldScene(observations) {
    const chips = PLOT_ORDER.map((plotType) => renderFieldChip(observations, plotType)).join('');
    return `<div class="field-scene">${chips}
      <span class="field-scene-note">${Ui.sourceBadge(observations)}
        Метки — средние по журналу. Фото — иллюстрация, не снимок участка.</span>
    </div>`;
  }

  function renderRangeColumn(observations, plotType, metric, axisMax) {
    const plot = Domain.PLOT_TYPES[plotType];
    const values = EffectAnalysis.getPlotValues(observations, plotType, metric);
    const toPercent = (value) => (value / axisMax) * 100;
    let marks = '';
    if (values.length > 0) {
      const low = Math.min(...values);
      const high = Math.max(...values);
      const mean = Statistics.getMean(values);
      marks = `<span class="range-span"
          style="bottom:${toPercent(low)}%;height:${toPercent(high - low)}%"></span>
        <span class="range-mean" style="bottom:${toPercent(mean)}%">
          <b>${Format.formatNumber(mean)}</b></span>`;
    }
    return `<div class="range-col" style="--plot-accent:${plot.accent}">
      <div class="range-track">${marks}</div>
      <span class="range-label">${plot.shortTitle}</span>
      <small>n=${values.length}</small>
    </div>`;
  }

  /** Вертикальные полосы по участкам: от минимума до максимума, метка — среднее. */
  function renderRangeChart(observations, metric) {
    const allValues = PLOT_ORDER.flatMap((plotType) =>
      EffectAnalysis.getPlotValues(observations, plotType, metric));
    const axisMax = Math.max(...allValues, 1) * RANGE_HEADROOM;
    const columns = PLOT_ORDER.map((plotType) =>
      renderRangeColumn(observations, plotType, metric, axisMax)).join('');
    return `<div class="range-chart">${columns}</div>
      <p class="small-note">${Domain.METRICS[metric].label}. Полоса — от минимума до
        максимума, метка — среднее. ${Ui.sourceBadge(observations)}</p>`;
  }

  /** Лента: каждая полоска — одна запись массы семян, по датам, цвет — участок. */
  function renderRecordStrip(observations) {
    const records = observations
      .filter((item) => STRIP_PLOTS.includes(item.plotType) &&
        Number.isFinite(item.seedsGramsPerM2))
      .sort((first, second) => Date.parse(first.date) - Date.parse(second.date));
    if (records.length === 0) {
      return '';
    }
    const largest = Math.max(...records.map(({ seedsGramsPerM2 }) => seedsGramsPerM2), 1);
    const bars = records.map((item) => {
      const heightPercent = Math.max((item.seedsGramsPerM2 / largest) * 100,
        MIN_STRIP_HEIGHT_PERCENT);
      const plot = Domain.PLOT_TYPES[item.plotType];
      const title = `${Format.formatDate(item.date)}, ${plot.shortTitle}: ` +
        `${Format.formatNumber(item.seedsGramsPerM2)} г/м²`;
      return `<span style="height:${heightPercent}%;background:${plot.accent}"
        title="${title}"></span>`;
    }).join('');
    const legend = STRIP_PLOTS.map((plotType) => {
      const plot = Domain.PLOT_TYPES[plotType];
      return `<li><span style="background:${plot.accent}"></span>${plot.shortTitle}</li>`;
    }).join('');
    return `<div class="record-strip" role="img"
        aria-label="Масса семян по записям: обычный участок и участок с пасекой">${bars}</div>
      <ul class="legend">${legend}<li>${records.length} записей массы семян</li></ul>`;
  }

  return { renderFieldScene, renderRangeChart, renderRecordStrip };
})();
