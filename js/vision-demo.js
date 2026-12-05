// Вкладка «Компьютерное зрение». Настоящей модели нет:
// - для встроенных примеров отметки заданы заранее вручную (честный демо-режим);
// - для фото пользователя автоматического подсчёта нет, объекты отмечаются кликами вручную.
const VisionDemo = (() => {
  const SCENE_WIDTH = 600;
  const SCENE_HEIGHT = 380;
  const MARKER_SIZE = 34;

  // Координаты объектов на нарисованных сценах. hiddenFromDemo — объект есть на картинке,
  // но в демо-отметки намеренно не попал: показывает, зачем нужна ручная проверка.
  const SAMPLES = {
    insects: {
      title: 'Пример: насекомые на цветах',
      objectLabel: 'насекомое',
      objects: [
        { x: 92, y: 120 }, { x: 205, y: 88 }, { x: 318, y: 150 }, { x: 410, y: 96 },
        { x: 520, y: 140 }, { x: 260, y: 230 }, { x: 470, y: 250, hiddenFromDemo: true },
      ],
    },
    pods: {
      title: 'Пример: бобы на соцветии',
      objectLabel: 'боб',
      objects: [
        { x: 270, y: 92 }, { x: 330, y: 118 }, { x: 266, y: 146 }, { x: 334, y: 172 },
        { x: 262, y: 200 }, { x: 338, y: 226 }, { x: 266, y: 254 }, { x: 334, y: 280 },
        { x: 270, y: 308 },
      ],
    },
  };

  const elements = {};
  // Текущее состояние вкладки: что показано и сколько насчитано.
  const state = { mode: 'none', sampleKey: null, autoCount: null, userMarkerCount: 0 };

  // ---------- Рисование сцен ----------

  function drawBee(x, y) {
    return `<g transform="translate(${x} ${y})">
      <ellipse cx="-4" cy="-9" rx="8" ry="6" fill="#fff" opacity="0.85"/>
      <ellipse cx="5" cy="-9" rx="8" ry="6" fill="#fff" opacity="0.85"/>
      <ellipse rx="13" ry="9" fill="#f2b632"/>
      <rect x="-4" y="-9" width="4" height="18" fill="#2b2116"/>
      <rect x="4" y="-8" width="4" height="16" fill="#2b2116"/>
      <circle cx="13" r="5" fill="#2b2116"/></g>`;
  }

  function drawFlower(x, y) {
    return `<line x1="${x}" y1="${y + 40}" x2="${x}" y2="${SCENE_HEIGHT}"
        stroke="#3f6b2a" stroke-width="4"/>
      <path d="M${x - 16},${y + 40} Q${x},${y - 40} ${x + 16},${y + 40} Z" fill="#c4477a"/>`;
  }

  function drawInsectScene(sample) {
    const flowerPositions = [[90, 130], [205, 100], [318, 160], [410, 105], [520, 150],
      [260, 240], [470, 262]];
    const flowers = flowerPositions.map(([x, y]) => drawFlower(x, y)).join('');
    const bees = sample.objects.map(({ x, y }) => drawBee(x, y)).join('');
    // Последнюю пчелу частично закрывает лист — её и «пропускает» демо-разметка.
    const leaf = '<ellipse cx="482" cy="258" rx="26" ry="12" fill="#4d7330"/>';
    return `<rect width="${SCENE_WIDTH}" height="${SCENE_HEIGHT}" fill="#9cc06a"/>
      ${flowers}${bees}${leaf}`;
  }

  function drawPodScene(sample) {
    const pods = sample.objects.map(({ x, y }) =>
      `<ellipse cx="${x}" cy="${y}" rx="22" ry="15" fill="#8a9a3e" stroke="#5d6a24"
        stroke-width="2"/>`).join('');
    return `<rect width="${SCENE_WIDTH}" height="${SCENE_HEIGHT}" fill="#e9e2cc"/>
      <line x1="300" y1="60" x2="300" y2="${SCENE_HEIGHT}" stroke="#5b7a33" stroke-width="6"/>
      ${pods}`;
  }

  function drawDemoMarkers(sample) {
    const detected = sample.objects.filter((object) => !object.hiddenFromDemo);
    return detected.map(({ x, y }, index) => {
      const half = MARKER_SIZE / 2;
      return `<rect x="${x - half}" y="${y - half}" width="${MARKER_SIZE}"
          height="${MARKER_SIZE}" rx="6" fill="none" stroke="#173d2e" stroke-width="3"/>
        <rect x="${x - half}" y="${y - half - 18}" width="26" height="18" rx="4"
          fill="#173d2e"/>
        <text x="${x - half + 13}" y="${y - half - 4}" text-anchor="middle" font-size="12"
          font-weight="700" fill="#fff" font-family="sans-serif">${index + 1}</text>`;
    }).join('');
  }

  function renderSampleScene(sampleKey, { withMarkers }) {
    const sample = SAMPLES[sampleKey];
    const scene = sampleKey === 'insects' ? drawInsectScene(sample) : drawPodScene(sample);
    const markers = withMarkers ? drawDemoMarkers(sample) : '';
    const badge = withMarkers
      ? '<rect x="12" y="12" width="128" height="28" rx="6" fill="#e2ad3b"/>' +
        '<text x="76" y="31" text-anchor="middle" font-size="14" font-weight="700" ' +
        'fill="#173d2e" font-family="sans-serif">ДЕМО-АНАЛИЗ</text>'
      : '';
    // Сцены — статичная разметка без пользовательских данных, поэтому innerHTML безопасен.
    elements.stage.innerHTML =
      `<svg viewBox="0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}" role="img"
        aria-label="${sample.title}">${scene}${markers}${badge}</svg>`;
  }

  // ---------- Счётчики ----------

  function updateDifference() {
    const manualCount = Number.parseInt(elements.manualCount.value, 10);
    const canCompare = Number.isFinite(state.autoCount) && Number.isFinite(manualCount);
    if (!canCompare) {
      elements.difference.textContent = '—';
      return;
    }
    const difference = state.autoCount - manualCount;
    const sign = difference > 0 ? '+' : '';
    elements.difference.textContent = `${sign}${difference}`;
  }

  function setAutoCount(count) {
    state.autoCount = count;
    elements.autoCount.textContent = Number.isFinite(count) ? String(count) : '—';
    updateDifference();
  }

  function setManualCount(count) {
    elements.manualCount.value = Number.isFinite(count) ? String(Math.max(0, count)) : '';
    updateDifference();
  }

  function setStatus(message, { isWarning }) {
    elements.status.textContent = message;
    elements.status.classList.toggle('is-warning', isWarning);
  }

  function resetResult() {
    setAutoCount(null);
    setManualCount(null);
    setStatus('', { isWarning: false });
    elements.manualTools.hidden = true;
    elements.stage.classList.remove('is-marking');
    state.userMarkerCount = 0;
  }

  // ---------- Встроенные примеры ----------

  function selectSample(sampleKey) {
    resetResult();
    state.mode = 'sample';
    state.sampleKey = sampleKey;
    elements.upload.value = '';
    renderSampleScene(sampleKey, { withMarkers: false });
    elements.analyzeButton.disabled = false;
    elements.sourceNote.textContent =
      `${SAMPLES[sampleKey].title}. Нарисованная сцена с заранее заданной разметкой.`;
  }

  function analyzeSample() {
    const sample = SAMPLES[state.sampleKey];
    const detectedCount = sample.objects.filter((object) => !object.hiddenFromDemo).length;
    renderSampleScene(state.sampleKey, { withMarkers: true });
    setAutoCount(detectedCount);
    setStatus(
      'Демо-анализ — это не результат научного измерения. Отметки подготовлены заранее, ' +
      'модель не запускалась. Пересчитайте объекты сами и впишите число в «Ручная проверка».',
      { isWarning: true },
    );
  }

  // ---------- Файл пользователя ----------

  function createMediaFrame(file) {
    const frame = document.createElement('div');
    frame.className = 'media-frame';
    frame.style.position = 'relative';
    const url = URL.createObjectURL(file);
    const isVideo = file.type.startsWith('video/');
    const media = document.createElement(isVideo ? 'video' : 'img');
    media.src = url;
    if (isVideo) {
      media.controls = true;
    } else {
      media.alt = 'Загруженное фото с поля';
    }
    const markerLayer = document.createElement('div');
    markerLayer.className = 'marker-layer';
    frame.append(media, markerLayer);
    return { frame, isVideo };
  }

  function handleUpload() {
    const [file] = elements.upload.files;
    if (!file) {
      return;
    }
    const isSupported = file.type.startsWith('image/') || file.type.startsWith('video/');
    if (!isSupported) {
      setStatus(`Неподдерживаемый файл: ${file.name} (${file.type || 'тип неизвестен'}).`,
        { isWarning: true });
      return;
    }
    resetResult();
    const { frame, isVideo } = createMediaFrame(file);
    state.mode = isVideo ? 'user-video' : 'user-image';
    elements.stage.replaceChildren(frame);
    elements.analyzeButton.disabled = false;
    elements.sourceNote.textContent = `Ваш файл: ${file.name}`;
  }

  function analyzeUserFile() {
    setAutoCount(null);
    setManualCount(0);
    elements.manualTools.hidden = false;
    const isImage = state.mode === 'user-image';
    elements.stage.classList.toggle('is-marking', isImage);
    const howToCount = isImage
      ? 'Кликните по каждому насекомому или бобу на фото — счётчик обновится.'
      : 'Считайте объекты кнопками +1 / −1 во время просмотра видео.';
    setStatus(
      'Модель компьютерного зрения не подключена, поэтому автоматического подсчёта для ' +
      `вашего файла нет. ${howToCount} Позже это число можно будет сравнить с моделью.`,
      { isWarning: true },
    );
  }

  function handleStageClick(event) {
    const isMarkingImage = state.mode === 'user-image' && !elements.manualTools.hidden;
    const frame = elements.stage.querySelector('.media-frame');
    if (!isMarkingImage || !frame) {
      return;
    }
    const bounds = frame.getBoundingClientRect();
    const marker = document.createElement('span');
    marker.className = 'user-marker';
    state.userMarkerCount += 1;
    marker.textContent = String(state.userMarkerCount);
    marker.style.left = `${((event.clientX - bounds.left) / bounds.width) * 100}%`;
    marker.style.top = `${((event.clientY - bounds.top) / bounds.height) * 100}%`;
    frame.querySelector('.marker-layer').append(marker);
    setManualCount(state.userMarkerCount);
  }

  function changeManualCount(delta) {
    const current = Number.parseInt(elements.manualCount.value, 10) || 0;
    setManualCount(current + delta);
  }

  function resetUserMarkers() {
    elements.stage.querySelectorAll('.user-marker').forEach((marker) => marker.remove());
    state.userMarkerCount = 0;
    setManualCount(0);
  }

  function handleAnalyze() {
    if (state.mode === 'sample') {
      analyzeSample();
      return;
    }
    analyzeUserFile();
  }

  function init() {
    elements.stage = document.getElementById('vision-stage');
    elements.upload = document.getElementById('vision-upload');
    elements.analyzeButton = document.getElementById('analyze-button');
    elements.sourceNote = document.getElementById('vision-source-note');
    elements.autoCount = document.getElementById('auto-count');
    elements.manualCount = document.getElementById('manual-count');
    elements.difference = document.getElementById('count-difference');
    elements.manualTools = document.getElementById('manual-tools');
    elements.status = document.getElementById('vision-status');

    document.querySelectorAll('[data-sample]').forEach((button) => {
      button.addEventListener('click', () => selectSample(button.dataset.sample));
    });
    elements.upload.addEventListener('change', handleUpload);
    elements.analyzeButton.addEventListener('click', handleAnalyze);
    elements.stage.addEventListener('click', handleStageClick);
    elements.manualCount.addEventListener('input', updateDifference);
    document.getElementById('manual-plus').addEventListener('click', () => changeManualCount(1));
    document.getElementById('manual-minus')
      .addEventListener('click', () => changeManualCount(-1));
    document.getElementById('manual-reset').addEventListener('click', resetUserMarkers);
  }

  return { init };
})();
