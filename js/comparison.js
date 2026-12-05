// Вкладка «Полевое сравнение»: карточки участков, форма, диаграмма и журнал.
const FieldComparison = (() => {
  // Ниже этого числа записей на участок сравнение не имеет смысла даже как предварительное.
  const MIN_RECORDS_PER_PLOT = 5;
  const MEASUREMENT_FIELDS = ['visitsPer10Min', 'podsPerRaceme', 'seedsGramsPerM2',
    'floweringPercent'];
  const MEASUREMENT_LIMITS = {
    visitsPer10Min: { min: 0, max: 500 },
    podsPerRaceme: { min: 0, max: 100 },
    seedsGramsPerM2: { min: 0, max: 2000 },
    floweringPercent: { min: 0, max: 100 },
  };
  // Другие разделы приложения перерисовываются по этому событию.
  const CHANGE_EVENT = 'observations-changed';

  function getMean(values) {
    if (values.length === 0) {
      return null;
    }
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  function getMetricValues(observations, plotType, metric) {
    return observations
      .filter((observation) => observation.plotType === plotType)
      .map((observation) => observation[metric])
      .filter((value) => Number.isFinite(value));
  }

  function isDemoIncluded() {
    return document.getElementById('include-demo').checked;
  }

  // ---------- Карточки участков ----------

  function createPlotStat(value, label) {
    const stat = document.createElement('div');
    stat.className = 'plot-stat';
    const valueElement = document.createElement('span');
    valueElement.className = 'plot-stat-value';
    valueElement.textContent = Format.formatNumber(value);
    const labelElement = document.createElement('span');
    labelElement.className = 'plot-stat-label';
    labelElement.textContent = label;
    stat.append(valueElement, labelElement);
    return stat;
  }

  function renderPlotCards(observations) {
    const container = document.getElementById('plot-cards');
    container.replaceChildren();

    Object.entries(Domain.PLOT_TYPES).forEach(([plotType, plot]) => {
      const card = document.createElement('article');
      card.className = 'card plot-card';
      card.style.setProperty('--plot-accent', plot.accent);

      const title = document.createElement('h3');
      title.textContent = plot.title;
      const description = document.createElement('p');
      description.textContent = plot.description;

      const stats = document.createElement('div');
      stats.className = 'plot-stats';
      MEASUREMENT_FIELDS.forEach((metric) => {
        const mean = getMean(getMetricValues(observations, plotType, metric));
        stats.append(createPlotStat(mean, Domain.METRICS[metric].shortLabel));
      });

      const recordCount = observations.filter((item) => item.plotType === plotType).length;
      const count = document.createElement('p');
      count.className = 'plot-count';
      count.textContent = `Средние по данным наблюдения · записей: ${recordCount}`;

      card.append(title, description, stats, count);
      container.append(card);
    });
  }

  // ---------- Диаграмма ----------

  function renderComparisonStatus(groups) {
    const status = document.getElementById('comparison-status');
    const smallestGroup = Math.min(...groups.map((group) => group.values.length));
    const hasEnoughData = smallestGroup >= MIN_RECORDS_PER_PLOT;
    const demoWarning = isDemoIncluded()
      ? ' В расчёт входят демонстрационные записи — это не измерения.'
      : '';

    status.classList.toggle('is-warning', !hasEnoughData);
    status.textContent = hasEnoughData
      ? 'Данных достаточно для предварительного сравнения. Вывод о влиянии пасеки — только ' +
        `после статистической проверки и повторов в разные сезоны.${demoWarning}`
      : `Пока недостаточно данных: нужно не меньше ${MIN_RECORDS_PER_PLOT} записей по ` +
        `каждому участку, сейчас минимум ${smallestGroup}. Разницу между столбцами нельзя ` +
        `считать результатом.${demoWarning}`;
  }

  function renderChart(observations) {
    const metric = document.getElementById('chart-metric').value;
    const groups = Object.entries(Domain.PLOT_TYPES).map(([plotType, plot]) => {
      const values = getMetricValues(observations, plotType, metric);
      return { label: plot.shortTitle, values, mean: getMean(values) };
    });
    ComparisonChart.render(document.getElementById('comparison-chart'), {
      groups,
      unitLabel: Domain.METRICS[metric].shortLabel,
    });
    renderComparisonStatus(groups);
  }

  // ---------- Журнал ----------

  function createCell(text, className) {
    const cell = document.createElement('td');
    cell.textContent = text;
    if (className) {
      cell.className = className;
    }
    return cell;
  }

  function createSourceCell(isDemo) {
    const cell = document.createElement('td');
    const tag = document.createElement('span');
    tag.className = isDemo ? 'tag tag-demo' : 'tag tag-user';
    tag.textContent = isDemo ? 'демо' : 'моё';
    cell.append(tag);
    return cell;
  }

  function createDeleteCell(observation) {
    const cell = document.createElement('td');
    if (observation.isDemo) {
      return cell;
    }
    const button = document.createElement('button');
    button.className = 'delete-button';
    button.type = 'button';
    button.textContent = 'Удалить';
    button.addEventListener('click', () => {
      ObservationStore.deleteObservation(observation.id);
      refresh();
    });
    cell.append(button);
    return cell;
  }

  function renderRecordsTable(observations) {
    const body = document.getElementById('records-body');
    body.replaceChildren();

    if (observations.length === 0) {
      const row = document.createElement('tr');
      const cell = createCell('Записей пока нет. Добавьте первое наблюдение.');
      cell.colSpan = 9;
      row.append(cell);
      body.append(row);
      return;
    }

    observations.forEach((observation) => {
      const row = document.createElement('tr');
      row.append(
        createCell(Format.formatDate(observation.date)),
        createCell(Domain.PLOT_TYPES[observation.plotType].shortTitle),
        createCell(Domain.WEATHER_LABELS[observation.weather]),
        ...MEASUREMENT_FIELDS.map((metric) =>
          createCell(Format.formatNumber(observation[metric]), 'number')),
        createSourceCell(observation.isDemo),
        createDeleteCell(observation),
      );
      if (observation.note) {
        row.title = observation.note;
      }
      body.append(row);
    });
  }

  // ---------- Форма ----------

  // Пустое поле — «не измеряли» (null), а не ноль.
  function readMeasurement(formData, field) {
    const rawValue = String(formData.get(field)).trim();
    if (rawValue === '') {
      return null;
    }
    return Number(rawValue.replace(',', '.'));
  }

  function validateObservation(observation) {
    if (!observation.date) {
      return 'Укажите дату наблюдения.';
    }
    const measured = MEASUREMENT_FIELDS.filter((field) => observation[field] !== null);
    if (measured.length === 0) {
      return 'Заполните хотя бы одно измерение.';
    }
    for (const field of measured) {
      const { min, max } = MEASUREMENT_LIMITS[field];
      const value = observation[field];
      const isInRange = Number.isFinite(value) && value >= min && value <= max;
      if (!isInRange) {
        return `${Domain.METRICS[field].label}: недопустимое значение ${value} ` +
          `(ожидается от ${min} до ${max}).`;
      }
    }
    return '';
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const observation = {
      plotType: formData.get('plotType'),
      date: formData.get('date'),
      weather: formData.get('weather'),
      note: String(formData.get('note')).trim(),
    };
    MEASUREMENT_FIELDS.forEach((field) => {
      observation[field] = readMeasurement(formData, field);
    });

    const errorMessage = validateObservation(observation);
    document.getElementById('observation-error').textContent = errorMessage;
    if (errorMessage) {
      return;
    }

    ObservationStore.addObservation(observation);
    MEASUREMENT_FIELDS.forEach((field) => { form.elements[field].value = ''; });
    form.elements.note.value = '';
    refresh();
  }

  function setTodayAsDefaultDate() {
    const dateInput = document.querySelector('#observation-form [name="date"]');
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  function handleClearUserRecords() {
    const isConfirmed = window.confirm('Удалить все ваши записи? Демо-записи останутся.');
    if (isConfirmed) {
      ObservationStore.deleteAllUserObservations();
      refresh();
    }
  }

  function refresh() {
    const observations = ObservationStore.getObservations({ includeDemo: isDemoIncluded() });
    renderPlotCards(observations);
    renderChart(observations);
    renderRecordsTable(observations);
    document.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { observations } }));
  }

  function getCurrentObservations() {
    return ObservationStore.getObservations({ includeDemo: isDemoIncluded() });
  }

  function init() {
    setTodayAsDefaultDate();
    document.getElementById('observation-form').addEventListener('submit', handleFormSubmit);
    document.getElementById('chart-metric').addEventListener('change', refresh);
    document.getElementById('include-demo').addEventListener('change', refresh);
    document.getElementById('clear-user-records')
      .addEventListener('click', handleClearUserRecords);
    refresh();
  }

  return { init, refresh, getCurrentObservations, isDemoIncluded, CHANGE_EVENT };
})();
