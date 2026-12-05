// Раздел «AI-выводы»: карточки выводов движка правил и статистики.
const InsightsPage = (() => {
  const TONE_CLASS = {
    neutral: 'insight-neutral',
    info: 'insight-info',
    warning: 'insight-warning',
    success: 'insight-success',
  };
  const KIND_LABELS = {
    effect: 'Эффект',
    relationship: 'Связь',
    weather: 'Погода',
    unusual: 'Необычные изменения',
    quality: 'Качество данных',
  };

  function renderInsight(insight, observations) {
    return `<article class="card insight-card ${TONE_CLASS[insight.tone]}">
      <div class="insight-head">
        <span class="insight-kind">${KIND_LABELS[insight.kind]}</span>
        ${Ui.estimateBadges(observations)}
      </div>
      <h3>${insight.title}</h3>
      <p>${insight.text}</p>
      <p class="small-note">Основа: ${insight.basis}</p>
    </article>`;
  }

  function render(observations) {
    const container = document.getElementById('insights-list');
    const insights = InsightsEngine.buildInsights(observations);
    if (insights.length === 0) {
      container.innerHTML = Ui.emptyState({ title: 'Выводов пока нет',
        text: 'Выводы строятся из журнала наблюдений. Внесите записи или включите демо-данные.',
        route: 'monitoring', actionLabel: 'Добавить наблюдение' });
      return;
    }
    container.innerHTML = insights.map((insight) => renderInsight(insight, observations)).join('');
  }

  function init() {
    document.addEventListener(FieldComparison.CHANGE_EVENT,
      (event) => render(event.detail.observations));
  }

  return { init };
})();
