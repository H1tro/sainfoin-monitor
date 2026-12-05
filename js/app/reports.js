// Раздел «Отчёты»: отчёт сезона для печати (PDF через печать браузера), экспорт журнала
// в CSV и резервная копия своих записей в JSON.
const Reports = (() => {
  const CSV_COLUMNS = ['date', 'plotType', 'weather', 'visitsPer10Min', 'podsPerRaceme',
    'seedsGramsPerM2', 'floweringPercent', 'note', 'isDemo'];
  const BACKUP_FORMAT = 'sainfoin-ai.observations';
  const BACKUP_VERSION = 1;
  const KNOWN_PLOTS = Object.keys(Domain.PLOT_TYPES);
  const KNOWN_WEATHER = Object.keys(Domain.WEATHER_LABELS);

  function downloadFile(fileName, content, mimeType) {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  function toCsvCell(value) {
    if (value === null || value === undefined) {
      return '';
    }
    const text = String(value);
    return /[";\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }

  // Разделитель «;» — так CSV открывается в русском Excel без мастера импорта.
  function exportCsv() {
    const observations = FieldComparison.getCurrentObservations();
    const lines = [CSV_COLUMNS.join(';'),
      ...observations.map((observation) => CSV_COLUMNS.map((column) =>
        toCsvCell(observation[column])).join(';'))];
    downloadFile('sainfoin-observations.csv', `﻿${lines.join('\n')}`, 'text/csv');
  }

  function exportJson() {
    const backup = { format: BACKUP_FORMAT, version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      observations: ObservationStore.loadUserObservations() };
    downloadFile('sainfoin-backup.json', JSON.stringify(backup, null, 2), 'application/json');
  }

  function validateBackup(backup) {
    if (backup.format !== BACKUP_FORMAT || !Array.isArray(backup.observations)) {
      return 'Это не резервная копия Sainfoin AI.';
    }
    const invalid = backup.observations.find((observation) =>
      !KNOWN_PLOTS.includes(observation.plotType) || !KNOWN_WEATHER.includes(observation.weather) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(observation.date));
    if (invalid) {
      return `Неверная запись в копии: участок «${invalid.plotType}», дата «${invalid.date}».`;
    }
    return '';
  }

  async function importJson(file) {
    const status = document.getElementById('import-status');
    try {
      const backup = JSON.parse(await file.text());
      const errorMessage = validateBackup(backup);
      if (errorMessage) {
        status.textContent = errorMessage;
        return;
      }
      const isConfirmed = window.confirm(`Заменить свои записи на ${backup.observations.length} ` +
        'записей из файла? Текущие свои записи будут удалены.');
      if (!isConfirmed) {
        return;
      }
      ObservationStore.replaceUserObservations(backup.observations);
      FieldComparison.refresh();
      status.textContent = `Загружено записей: ${backup.observations.length}.`;
    } catch (error) {
      console.error(`Не удалось прочитать файл ${file.name}`, error);
      status.textContent = `Не удалось прочитать файл «${file.name}»: ${error.message}`;
    }
  }

  function renderEffectRow(observations, metric, comparisonKey) {
    const result = EffectAnalysis.analyze(observations, { metric, comparisonKey });
    const treatment = Domain.PLOT_TYPES[result.treatment].shortTitle;
    const baseline = Domain.PLOT_TYPES[result.baseline].shortTitle;
    const isReady = result.confidence !== 'insufficient';
    return `<tr><td>${Domain.METRICS[metric].label}</td><td>${treatment} / ${baseline}</td>
      <td class="number">${isReady ? Format.formatSignedPercent(result.percent) : '—'}</td>
      <td class="number">${isReady ? `${Format.formatSignedPercent(result.percentLow)} … ${Format.formatSignedPercent(result.percentHigh)}` : '—'}</td>
      <td>${EffectAnalysis.CONFIDENCE_LEVELS[result.confidence].label}</td></tr>`;
  }

  function render(observations) {
    const settings = SettingsStore.load();
    const demoCount = observations.filter(({ isDemo }) => isDemo).length;
    const effectRows = ['seedsGramsPerM2', 'podsPerRaceme', 'visitsPer10Min'].flatMap((metric) =>
      Object.keys(EffectAnalysis.COMPARISONS).map((key) => renderEffectRow(observations, metric, key)));
    document.getElementById('report-preview').innerHTML = `
      <header class="report-head">
        <div><h2>Отчёт сезона: ${Ui.escapeHtml(settings.farmName)}</h2>
          <p>${Ui.escapeHtml(settings.region)} · сформирован ${new Date().toLocaleDateString('ru-RU')}</p></div>
        <img src="img/logo.svg" alt="" width="40" height="40">
      </header>
      ${demoCount > 0 ? `<p class="notice notice-warning">В отчёт входят ${demoCount} демо-записей.
        Это не измерения: отчёт показывает формат, а не результат.</p>` : ''}
      <h3>Гипотеза ${Ui.badge('hypothesis')}</h3>
      <p>Пасека рядом с цветущим эспарцетом повышает урожай семян. Проверяется сравнением трёх
        участков: обычный, рядом с пасекой и под сеткой.</p>
      <h3>Данные</h3>
      <p>Записей: ${observations.length} (своих: ${observations.length - demoCount}, демо: ${demoCount}).</p>
      <h3>Оценки эффекта ${Ui.badge('estimate')}</h3>
      <table class="records-table"><thead><tr><th>Показатель</th><th>Сравнение</th><th>Эффект</th>
        <th>95 % интервал</th><th>Уверенность</th></tr></thead><tbody>${effectRows.join('')}</tbody></table>
      <h3>Ограничения</h3>
      <ul><li>Сравнение средних по Уэлчу не учитывает различия почвы и микроклимата участков.</li>
        <li>Один сезон и одно хозяйство не дают окончательного вывода.</li>
        <li>Больше посещений не означает автоматически больше семян — главный показатель
          гипотезы — масса семян.</li></ul>`;
  }

  function init() {
    document.addEventListener(FieldComparison.CHANGE_EVENT,
      (event) => render(event.detail.observations));
    document.getElementById('report-print').addEventListener('click', () => window.print());
    document.getElementById('export-csv').addEventListener('click', exportCsv);
    document.getElementById('export-json').addEventListener('click', exportJson);
    document.getElementById('import-json').addEventListener('change', (event) => {
      const [file] = event.target.files;
      if (file) {
        importJson(file);
      }
      event.target.value = '';
    });
  }

  return { init };
})();
