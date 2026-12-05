// Раздел «Урожай семян»: масса семян по участкам и эффект с неопределённостью.
const YieldPage = (() => {
  const METRIC = 'seedsGramsPerM2';
  // 1 г/м² = 10 кг/га (10 000 м² в гектаре, 1000 г в килограмме).
  const KG_PER_HA_IN_G_PER_M2 = 10;
  const PLOT_ORDER = Object.keys(Domain.PLOT_TYPES);
  let apiaryEffect = null;

  function renderYieldTable(observations) {
    const rows = PLOT_ORDER.map((plotType) => {
      const values = EffectAnalysis.getPlotValues(observations, plotType, METRIC);
      const mean = Statistics.getMean(values);
      const perHectare = mean === null ? null : mean * KG_PER_HA_IN_G_PER_M2;
      return `<tr><td>${Domain.PLOT_TYPES[plotType].title}</td>
        <td class="number">${values.length}</td>
        <td class="number">${Format.formatNumber(mean)}</td>
        <td class="number">${Format.formatNumber(perHectare)}</td></tr>`;
    }).join('');
    document.getElementById('yield-table').innerHTML = `<table class="records-table">
      <thead><tr><th>Участок</th><th>Записей</th><th>Семян, г/м²</th><th>Пересчёт, кг/га</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <p class="small-note">${Ui.sourceBadge(observations)} Пересчёт на гектар — простое умножение
        (1 г/м² = 10 кг/га) и не учитывает потери при уборке и очистке.</p>`;
  }

  function renderEffect(containerId, result, observations) {
    const treatment = Domain.PLOT_TYPES[result.treatment].shortTitle;
    const baseline = Domain.PLOT_TYPES[result.baseline].shortTitle;
    const isReady = result.confidence !== 'insufficient';
    document.getElementById(containerId).innerHTML = `
      <div class="insight-head">${Ui.estimateBadges(observations)}</div>
      <h3>${treatment} против «${baseline}»</h3>
      <p class="small-note">${result.question}</p>
      ${isReady ? `<p class="effect-number">${Format.formatSignedPercent(result.percent)}
        <span>${Format.formatNumber(result.difference * KG_PER_HA_IN_G_PER_M2)} кг/га;
        95 % интервал ${Format.formatSignedPercent(result.percentLow)} …
        ${Format.formatSignedPercent(result.percentHigh)}</span></p>` : ''}
      ${Ui.confidenceMeter(result.confidence)}
      ${Ui.effectScale(result)}
      <ul class="insight-warnings">${result.warnings.map((text) => `<li>${text}</li>`).join('')}</ul>`;
  }

  function render(observations) {
    renderYieldTable(observations);
    apiaryEffect = EffectAnalysis.analyze(observations, { metric: METRIC, comparisonKey: 'apiaryVsOpen' });
    renderEffect('yield-effect-apiary', apiaryEffect, observations);
    renderEffect('yield-effect-pollinators',
      EffectAnalysis.analyze(observations, { metric: METRIC, comparisonKey: 'openVsIsolated' }),
      observations);
    document.getElementById('yield-to-economics').disabled = apiaryEffect.confidence === 'insufficient';
  }

  function sendToEconomics() {
    if (apiaryEffect && apiaryEffect.confidence !== 'insufficient') {
      Economics.applyMeasuredEffect(apiaryEffect);
      AppRouter.go('economics');
    }
  }

  function init() {
    document.addEventListener(FieldComparison.CHANGE_EVENT,
      (event) => render(event.detail.observations));
    document.getElementById('yield-to-economics').addEventListener('click', sendToEconomics);
  }

  return { init };
})();
