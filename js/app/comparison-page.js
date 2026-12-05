// Раздел «Сравнение участков»: таблица описательной статистики, оценки эффекта
// для выбранного показателя и история сохранённых анализов.
const ComparisonPage = (() => {
  const PLOT_ORDER = Object.keys(Domain.PLOT_TYPES);
  let lastResults = [];

  function getSelectedMetric() {
    return document.getElementById('chart-metric').value;
  }

  function renderStatsTable(observations, metric) {
    const rows = PLOT_ORDER.map((plotType) => {
      const values = EffectAnalysis.getPlotValues(observations, plotType, metric);
      const cells = [
        values.length,
        Statistics.getMean(values),
        Statistics.getStandardDeviation(values),
        values.length > 0 ? Math.min(...values) : null,
        values.length > 0 ? Math.max(...values) : null,
      ].map((value) => `<td class="number">${Format.formatNumber(value)}</td>`).join('');
      return `<tr><td>${Domain.PLOT_TYPES[plotType].title}</td>${cells}</tr>`;
    }).join('');
    document.getElementById('comparison-stats').innerHTML = `
      <table class="records-table">
        <thead><tr><th>Участок</th><th>n</th><th>Среднее</th><th>Ст. откл.</th><th>Мин.</th>
          <th>Макс.</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="small-note">${Domain.METRICS[metric].label}. ${Ui.sourceBadge(observations)}</p>`;
  }

  function renderEffectCard(result, observations) {
    const treatment = Domain.PLOT_TYPES[result.treatment].shortTitle;
    const baseline = Domain.PLOT_TYPES[result.baseline].shortTitle;
    const isReady = result.confidence !== 'insufficient';
    const numbers = isReady
      ? `<p class="effect-number">${Format.formatSignedPercent(result.percent)}
          <span>95 % интервал: ${Format.formatSignedPercent(result.percentLow)} …
          ${Format.formatSignedPercent(result.percentHigh)}</span></p>`
      : '';
    return `<article class="card effect-card">
      <div class="insight-head">${Ui.estimateBadges(observations)}</div>
      <h3>${treatment} против «${baseline}»</h3>
      <p class="small-note">${result.question}</p>
      ${numbers}
      ${Ui.confidenceMeter(result.confidence)}
      ${Ui.effectScale(result)}
      <ul class="insight-warnings">${result.warnings.map((text) => `<li>${text}</li>`).join('')}</ul>
    </article>`;
  }

  function renderEffects(observations, metric) {
    lastResults = Object.keys(EffectAnalysis.COMPARISONS).map((comparisonKey) =>
      EffectAnalysis.analyze(observations, { metric, comparisonKey }));
    document.getElementById('comparison-effects').innerHTML =
      lastResults.map((result) => renderEffectCard(result, observations)).join('');
  }

  function renderHistory() {
    const entries = AnalysisHistory.list();
    const container = document.getElementById('analysis-history');
    if (entries.length === 0) {
      container.innerHTML = '<p class="small-note">Сохранённых анализов пока нет. Нажмите ' +
        '«Сохранить в историю», чтобы следить, как меняется оценка с новыми записями.</p>';
      return;
    }
    container.innerHTML = `<div class="table-wrap"><table class="records-table">
      <thead><tr><th>Сохранено</th><th>Показатель</th><th>Сравнение</th><th>Эффект</th>
        <th>Интервал</th><th>Уверенность</th><th>Записей</th><th></th></tr></thead>
      <tbody>${entries.map((entry) => `<tr>
        <td>${new Date(entry.savedAt).toLocaleString('ru-RU')}</td>
        <td>${Domain.METRICS[entry.metric].shortLabel}</td>
        <td>${Domain.PLOT_TYPES[entry.treatment].shortTitle} / ${Domain.PLOT_TYPES[entry.baseline].shortTitle}</td>
        <td class="number">${Format.formatSignedPercent(entry.percent)}</td>
        <td class="number">${Format.formatSignedPercent(entry.percentLow)} … ${Format.formatSignedPercent(entry.percentHigh)}</td>
        <td>${EffectAnalysis.CONFIDENCE_LEVELS[entry.confidence].label}${entry.hasDemo ? ' · демо' : ''}</td>
        <td class="number">${entry.recordCount}</td>
        <td><button class="delete-button" type="button" data-history-delete="${entry.id}">Удалить</button></td>
      </tr>`).join('')}</tbody></table></div>`;
  }

  function saveCurrentResults() {
    lastResults.forEach((result) => AnalysisHistory.save(result));
    renderHistory();
    document.getElementById('analysis-save-status').textContent =
      `Сохранено анализов: ${lastResults.length}.`;
  }

  function render(observations) {
    const metric = getSelectedMetric();
    renderStatsTable(observations, metric);
    renderEffects(observations, metric);
  }

  function init() {
    document.addEventListener(FieldComparison.CHANGE_EVENT,
      (event) => render(event.detail.observations));
    document.getElementById('analysis-save').addEventListener('click', saveCurrentResults);
    document.getElementById('analysis-history').addEventListener('click', (event) => {
      const button = event.target.closest('[data-history-delete]');
      if (button) {
        AnalysisHistory.remove(button.dataset.historyDelete);
        renderHistory();
      }
    });
    renderHistory();
  }

  return { init, renderHistory };
})();
