// Раздел «Обзор»: состояние сезона и следующее действие на одном экране.
const Dashboard = (() => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const RECENT_LIMIT = 5;
  const PLOT_ORDER = Object.keys(Domain.PLOT_TYPES);

  function getLatest(observations) {
    return observations.length > 0 ? observations[0] : null;
  }

  function getPlotMean(observations, plotType, metric) {
    return Statistics.getMean(EffectAnalysis.getPlotValues(observations, plotType, metric));
  }

  // ---------- KPI ----------

  function renderKpi({ label, value, context, badges, route }) {
    const tag = route ? 'a' : 'div';
    const href = route ? ` href="#${route}"` : '';
    return `<${tag} class="kpi"${href}>
      <span class="kpi-label">${label}</span>
      <b class="kpi-value">${value}</b>
      <span class="kpi-context">${context}</span>
      <span class="kpi-badges">${badges}</span>
    </${tag}>`;
  }

  function getDataReadiness(observations) {
    const target = EffectAnalysis.MIN_RECORDS_PER_PLOT * PLOT_ORDER.length;
    const ready = PLOT_ORDER.reduce((sum, plotType) => sum + Math.min(
      EffectAnalysis.MIN_RECORDS_PER_PLOT,
      EffectAnalysis.getPlotValues(observations, plotType, 'seedsGramsPerM2').length), 0);
    return { ready, target, percent: (ready / target) * 100 };
  }

  function renderKpis(observations) {
    const ownCount = observations.filter(({ isDemo }) => !isDemo).length;
    const readiness = getDataReadiness(observations);
    const seedEffect = EffectAnalysis.analyze(observations,
      { metric: 'seedsGramsPerM2', comparisonKey: 'apiaryVsOpen' });
    const latest = getLatest(observations);
    const daysSinceLatest = latest
      ? Math.floor((Date.now() - new Date(latest.date)) / DAY_MS) : null;
    const isEffectReady = seedEffect.confidence !== 'insufficient';

    document.getElementById('overview-kpis').innerHTML = [
      renderKpi({ label: 'Записей наблюдений', value: observations.length,
        context: `своих: ${ownCount}, демо: ${observations.length - ownCount}`,
        badges: Ui.sourceBadge(observations), route: 'monitoring' }),
      renderKpi({ label: 'Готовность данных', value: Format.formatPercent(readiness.percent),
        context: `${readiness.ready} из ${readiness.target} записей с массой семян`,
        badges: Ui.sourceBadge(observations), route: 'comparison' }),
      renderKpi({ label: 'Эффект пасеки на семена',
        value: isEffectReady ? Format.formatSignedPercent(seedEffect.percent) : '—',
        context: isEffectReady
          ? EffectAnalysis.CONFIDENCE_LEVELS[seedEffect.confidence].label + ' уверенность'
          : 'недостаточно данных',
        badges: Ui.estimateBadges(observations), route: 'yield' }),
      renderKpi({ label: 'Последняя запись',
        value: latest ? Format.formatDate(latest.date) : '—',
        context: latest ? `${daysSinceLatest} дн. назад` : 'записей нет',
        badges: latest ? Ui.sourceBadge([latest]) : '', route: 'monitoring' }),
    ].join('');
  }

  // ---------- Вывод и шаги ----------

  function renderMainInsight(observations) {
    const container = document.getElementById('overview-insight');
    const result = EffectAnalysis.analyze(observations,
      { metric: 'seedsGramsPerM2', comparisonKey: 'apiaryVsOpen' });
    if (observations.length === 0) {
      container.innerHTML = Ui.emptyState({ title: 'Нет данных',
        text: 'Внесите наблюдения или включите демо-данные сверху.',
        route: 'monitoring', actionLabel: 'Добавить наблюдение' });
      return;
    }
    const headline = result.confidence === 'insufficient'
      ? 'Вывод о влиянии пасеки пока нельзя сделать'
      : `У пасеки семян в среднем ${Format.formatSignedPercent(result.percent)} к обычному участку`;
    container.innerHTML = `
      <div class="insight-head">${Ui.estimateBadges(observations)} ${Ui.badge('hypothesis')}</div>
      <h3 class="insight-title">${headline}</h3>
      ${Ui.confidenceMeter(result.confidence)}
      ${Ui.effectScale(result)}
      <ul class="insight-warnings">${result.warnings.map((text) => `<li>${text}</li>`).join('')}</ul>
      <a class="tile-link" href="#yield">Подробнее в «Урожай семян»</a>`;
  }

  function renderSteps(observations) {
    const steps = SeasonAdvisor.buildSteps(observations);
    document.getElementById('overview-steps').innerHTML = `<ol class="step-list">${steps.map(
      ({ title, reason, action }) => `<li>
        <div><b>${title}</b><p>${reason}</p></div>
        <button class="button button-ghost button-small" type="button"
          data-step-route="${action.route}" data-step-plot="${action.plotType || ''}">
          ${action.label}</button></li>`).join('')}</ol>`;
  }

  // ---------- Поля и графики ----------

  function renderPlots(observations) {
    document.getElementById('overview-plots').innerHTML = PLOT_ORDER.map((plotType) => {
      const plot = Domain.PLOT_TYPES[plotType];
      const plotRecords = observations.filter((item) => item.plotType === plotType);
      const latest = getLatest(plotRecords);
      const flowering = latest && Number.isFinite(latest.floweringPercent)
        ? Format.formatPercent(latest.floweringPercent) : '—';
      return `<div class="plot-row" style="--plot-accent:${plot.accent}">
        <span class="plot-dot"></span>
        <div><b>${plot.shortTitle}</b><span>${plotRecords.length} записей</span></div>
        <div><span>Цветение</span><b>${flowering}</b></div>
        <div><span>Посещ./10 мин</span>
          <b>${Format.formatNumber(getPlotMean(observations, plotType, 'visitsPer10Min'))}</b></div>
        <div><span>Бобов/соцв.</span>
          <b>${Format.formatNumber(getPlotMean(observations, plotType, 'podsPerRaceme'))}</b></div>
      </div>`;
    }).join('');
  }

  function renderBars(containerId, observations, metric) {
    const means = PLOT_ORDER.map((plotType) => getPlotMean(observations, plotType, metric));
    const largest = Math.max(...means.filter(Number.isFinite), 0);
    document.getElementById(containerId).innerHTML = PLOT_ORDER.map((plotType, index) => {
      const plot = Domain.PLOT_TYPES[plotType];
      const widthPercent = largest > 0 && Number.isFinite(means[index])
        ? (means[index] / largest) * 100 : 0;
      return `<div class="bar-row">
        <span>${plot.shortTitle}</span>
        <span class="bar-track"><span style="width:${widthPercent}%;background:${plot.accent}"></span></span>
        <b>${Format.formatNumber(means[index])}</b></div>`;
    }).join('') + `<p class="small-note">${Domain.METRICS[metric].label}, среднее.
      ${Ui.sourceBadge(observations)}</p>`;
  }

  function renderProgress(observations) {
    const readiness = getDataReadiness(observations);
    const rows = PLOT_ORDER.map((plotType) => {
      const count = EffectAnalysis.getPlotValues(observations, plotType, 'seedsGramsPerM2').length;
      const shown = Math.min(count, EffectAnalysis.MIN_RECORDS_PER_PLOT);
      return `<div class="bar-row"><span>${Domain.PLOT_TYPES[plotType].shortTitle}</span>
        <span class="bar-track"><span style="width:${(shown / EffectAnalysis.MIN_RECORDS_PER_PLOT) * 100}%"></span></span>
        <b>${count} / ${EffectAnalysis.MIN_RECORDS_PER_PLOT}</b></div>`;
    }).join('');
    document.getElementById('overview-progress').innerHTML = `${rows}
      <ol class="milestones">
        <li class="is-done">Протокол и прототип — декабрь 2026</li>
        <li>Интервью с фермерами — январь–февраль 2027</li>
        <li>Пилот на 3 хозяйствах — цветение 2027</li>
        <li>Отчёт с измеренным эффектом — осень 2027</li>
      </ol>
      <p class="small-note">Готовность к сравнению: ${Format.formatPercent(readiness.percent)}.</p>`;
  }

  function renderRecent(observations) {
    const container = document.getElementById('overview-recent');
    if (observations.length === 0) {
      container.innerHTML = '<p class="small-note">Записей пока нет.</p>';
      return;
    }
    container.innerHTML = `<ul class="recent-list">${observations.slice(0, RECENT_LIMIT).map(
      (observation) => `<li>
        <span>${Format.formatDate(observation.date)}</span>
        <b>${Domain.PLOT_TYPES[observation.plotType].shortTitle}</b>
        <span>${Domain.WEATHER_LABELS[observation.weather]}</span>
        <span>${Format.formatNumber(observation.podsPerRaceme)} боб./соцв.</span>
        ${Ui.sourceBadge([observation])}</li>`).join('')}</ul>`;
  }

  // ---------- Сборка ----------

  function handleStepClick(event) {
    const button = event.target.closest('[data-step-route]');
    if (!button) {
      return;
    }
    const plotType = button.dataset.stepPlot;
    if (plotType) {
      document.querySelector('#observation-form [name="plotType"]').value = plotType;
    }
    const scrollTarget = button.dataset.stepRoute === 'monitoring' ? 'observation-form-card' : null;
    AppRouter.go(button.dataset.stepRoute, scrollTarget);
  }

  function render(observations) {
    renderKpis(observations);
    renderMainInsight(observations);
    renderSteps(observations);
    renderPlots(observations);
    renderBars('overview-activity', observations, 'visitsPer10Min');
    renderBars('overview-comparison', observations, 'seedsGramsPerM2');
    renderProgress(observations);
    renderRecent(observations);
    document.getElementById('overview-farm').textContent = SettingsStore.load().farmName;
  }

  function init() {
    document.addEventListener(FieldComparison.CHANGE_EVENT,
      (event) => render(event.detail.observations));
    document.getElementById('panel-overview').addEventListener('click', handleStepClick);
    Weather.render(document.getElementById('overview-weather'));
  }

  return { init, handleStepClick };
})();
