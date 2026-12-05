// Раздел «Настройки»: хозяйство, координаты для погоды, сброс данных.
const SettingsPage = (() => {
  function fillForm(form) {
    const settings = SettingsStore.load();
    Object.entries(settings).forEach(([name, value]) => {
      form.elements[name].value = String(value);
    });
  }

  function readForm(form) {
    const readCoordinate = (name) => Number(form.elements[name].value.trim().replace(',', '.'));
    return {
      farmName: form.elements.farmName.value.trim(),
      region: form.elements.region.value.trim(),
      latitude: readCoordinate('latitude'),
      longitude: readCoordinate('longitude'),
    };
  }

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const settings = readForm(form);
    const errorMessage = SettingsStore.validate(settings);
    const status = document.getElementById('settings-status');
    status.textContent = errorMessage || 'Настройки сохранены.';
    status.classList.toggle('is-warning', Boolean(errorMessage));
    if (errorMessage) {
      return;
    }
    SettingsStore.save(settings);
    FieldComparison.refresh();
    Weather.render(document.getElementById('overview-weather'));
  }

  function handleDeleteRecords() {
    const isConfirmed = window.confirm('Удалить все свои наблюдения? Это нельзя отменить. ' +
      'Сначала можно сохранить резервную копию в разделе «Отчёты».');
    if (isConfirmed) {
      ObservationStore.deleteAllUserObservations();
      FieldComparison.refresh();
    }
  }

  function handleDeleteHistory() {
    if (window.confirm('Удалить историю сохранённых анализов?')) {
      AnalysisHistory.clear();
      ComparisonPage.renderHistory();
    }
  }

  function init() {
    const form = document.getElementById('settings-form');
    fillForm(form);
    form.addEventListener('submit', handleSubmit);
    document.getElementById('settings-reset').addEventListener('click', () => {
      SettingsStore.reset();
      fillForm(form);
      FieldComparison.refresh();
    });
    document.getElementById('settings-delete-records').addEventListener('click', handleDeleteRecords);
    document.getElementById('settings-delete-history').addEventListener('click', handleDeleteHistory);
  }

  return { init };
})();
