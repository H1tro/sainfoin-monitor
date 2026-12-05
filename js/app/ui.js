// Общие элементы интерфейса приложения: плашки происхождения данных, шкала эффекта,
// экранирование текста пользователя.
const Ui = (() => {
  const BADGES = {
    measured: { label: 'Измерено', title: 'Записи, внесённые человеком с поля' },
    demo: { label: 'Демо', title: 'Придумано для показа интерфейса, не измерение' },
    estimate: { label: 'Оценка', title: 'Вычислено статистикой из данных, есть неопределённость' },
    model: { label: 'Модель', title: 'Результат симуляции с условными коэффициентами' },
    hypothesis: { label: 'Гипотеза', title: 'Утверждение, которое проект проверяет' },
    external: { label: 'Внешний источник', title: 'Данные сторонней службы' },
    planned: { label: 'В разработке', title: 'Функция запланирована, ещё не работает' },
  };

  const CONFIDENCE_CLASS = {
    insufficient: 'confidence-none',
    low: 'confidence-low',
    medium: 'confidence-medium',
    elevated: 'confidence-elevated',
  };

  // Шкала эффекта всегда симметрична вокруг нуля, чтобы ноль был виден.
  const MIN_SCALE_PERCENT = 20;

  function escapeHtml(text) {
    return String(text)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  function badge(kind) {
    const { label, title } = BADGES[kind];
    return `<span class="badge badge-${kind}" title="${title}">${label}</span>`;
  }

  // Плашка для чисел из журнала: «демо», если в расчёт попала хоть одна демо-запись.
  function sourceBadge(observations) {
    return observations.some(({ isDemo }) => isDemo) ? badge('demo') : badge('measured');
  }

  // Плашки для вычисленных значений: всегда «оценка», плюс «демо», если в данных есть демо.
  function estimateBadges(observations) {
    const hasDemo = observations.some(({ isDemo }) => isDemo);
    return badge('estimate') + (hasDemo ? ` ${badge('demo')}` : '');
  }

  function confidenceMeter(confidenceKey) {
    const { label, score } = EffectAnalysis.CONFIDENCE_LEVELS[confidenceKey];
    const maxScore = 3;
    const segments = Array.from({ length: maxScore }, (_, index) =>
      `<span class="${index < score ? 'is-on' : ''}"></span>`).join('');
    return `<span class="confidence ${CONFIDENCE_CLASS[confidenceKey]}">
      <span class="confidence-bars" aria-hidden="true">${segments}</span>
      Уверенность: ${label.toLowerCase()}</span>`;
  }

  /** Горизонтальная шкала: точка — оценка, полоса — 95 % интервал, вертикаль — ноль. */
  function effectScale(result) {
    if (result.confidence === 'insufficient' || !Number.isFinite(result.percent)) {
      return '<p class="small-note">Шкала появится, когда данных хватит для интервала.</p>';
    }
    const extent = Math.max(MIN_SCALE_PERCENT, Math.abs(result.percentLow),
      Math.abs(result.percentHigh)) * 1.1;
    const toPosition = (value) => ((value + extent) / (2 * extent)) * 100;
    const low = toPosition(result.percentLow);
    const high = toPosition(result.percentHigh);
    return `<div class="effect-scale" role="img" aria-label="Оценка
        ${Format.formatSignedPercent(result.percent)}, 95 % интервал от
        ${Format.formatSignedPercent(result.percentLow)} до
        ${Format.formatSignedPercent(result.percentHigh)}">
      <div class="effect-track">
        <span class="effect-zero" style="left:50%"></span>
        <span class="effect-interval" style="left:${low}%;width:${high - low}%"></span>
        <span class="effect-point" style="left:${toPosition(result.percent)}%"></span>
      </div>
      <div class="effect-labels">
        <span>${Format.formatSignedPercent(-extent)}</span><span>0</span>
        <span>${Format.formatSignedPercent(extent)}</span>
      </div>
    </div>`;
  }

  function emptyState({ title, text, route, actionLabel }) {
    const action = route ? `<a class="button button-primary button-small" href="#${route}">
      ${actionLabel}</a>` : '';
    return `<div class="empty-state"><h3>${title}</h3><p>${text}</p>${action}</div>`;
  }

  return { escapeHtml, badge, sourceBadge, estimateBadges, confidenceMeter, effectScale,
    emptyState };
})();
