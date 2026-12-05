// Раздел «AI-зрение». Настоящей модели нет:
// - для встроенных примеров рамки заданы заранее вручную (честный демо-режим);
// - для фото пользователя автоматического подсчёта нет, рамки рисуются вручную.
// В обоих случаях рамки можно поправить: дорисовать пропущенный объект или убрать лишний.
const VisionDemo = (() => {
  const SCENE_WIDTH = 600;
  const SCENE_HEIGHT = 380;
  const MARKER_SIZE = 34;
  // Рамка меньше этого размера (в % от кадра) считается кликом: ставим рамку по умолчанию.
  const MIN_DRAG_PERCENT = 2;
  const DEFAULT_BOX_PERCENT = 8;
  const BOX_SOURCE = { demo: 'demo', manual: 'manual' };

  // Координаты объектов на нарисованных сценах. hiddenFromDemo — объект есть на картинке,
  // но в демо-разметку намеренно не попал: показывает, зачем нужна ручная проверка.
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
  // Текущее состояние раздела: что показано, какие рамки стоят, можно ли их править.
  const state = {
    mode: 'none',
    sampleKey: null,
    autoCount: null,
    boxes: [],
    initialBoxes: [],
    isEditing: false,
    draft: null,
  };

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

  function createSceneElement(sampleKey) {
    const sample = SAMPLES[sampleKey];
    const scene = sampleKey === 'insects' ? drawInsectScene(sample) : drawPodScene(sample);
    const wrapper = document.createElement('div');
    // Сцены — статичная разметка без пользовательских данных, поэтому innerHTML безопасен.
    wrapper.innerHTML = `<svg viewBox="0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}" role="img"
      aria-label="${sample.title}">${scene}</svg>`;
    return wrapper.firstElementChild;
  }

  // ---------- Кадр и слой рамок ----------

  function showInStage(mediaElement) {
    const frame = document.createElement('div');
    frame.className = 'media-frame';
    const boxLayer = document.createElement('div');
    boxLayer.className = 'box-layer';
    frame.append(mediaElement, boxLayer);
    elements.stage.replaceChildren(frame);
    elements.boxLayer = boxLayer;
    bindBoxDrawing(boxLayer);
  }

  function getDemoBoxes(sample) {
    const widthPercent = (MARKER_SIZE / SCENE_WIDTH) * 100;
    const heightPercent = (MARKER_SIZE / SCENE_HEIGHT) * 100;
    return sample.objects
      .filter((object) => !object.hiddenFromDemo)
      .map(({ x, y }) => ({
        left: (x / SCENE_WIDTH) * 100 - widthPercent / 2,
        top: (y / SCENE_HEIGHT) * 100 - heightPercent / 2,
        width: widthPercent,
        height: heightPercent,
        source: BOX_SOURCE.demo,
      }));
  }

  function getObjectLabel() {
    return state.mode === 'sample' ? SAMPLES[state.sampleKey].objectLabel : 'объект';
  }

  function createBoxElement(box, index) {
    const element = document.createElement('div');
    element.className = `detect-frame is-${box.source}`;
    element.style.left = `${box.left}%`;
    element.style.top = `${box.top}%`;
    element.style.width = `${box.width}%`;
    element.style.height = `${box.height}%`;
    const sourceLabel = box.source === BOX_SOURCE.demo ? 'демо' : 'вручную';
    const label = document.createElement('span');
    label.className = 'detect-frame-label';
    const details = document.createElement('span');
    details.className = 'detect-frame-details';
    details.textContent = ` · ${getObjectLabel()} · ${sourceLabel}`;
    label.append(String(index + 1), details);
    element.append(label);
    if (state.isEditing) {
      element.append(createRemoveButton(index));
    }
    return element;
  }

  function createRemoveButton(index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'detect-frame-remove';
    button.textContent = '×';
    button.setAttribute('aria-label', `Убрать рамку ${index + 1}`);
    // Не даём нажатию начать рисование новой рамки под кнопкой.
    button.addEventListener('pointerdown', (event) => event.stopPropagation());
    button.addEventListener('click', () => removeBox(index));
    return button;
  }

  function renderBoxes() {
    if (!elements.boxLayer) {
      return;
    }
    elements.boxLayer.replaceChildren(...state.boxes.map(createBoxElement));
    elements.boxLayer.classList.toggle('is-editing', state.isEditing);
    if (state.isEditing) {
      setManualCount(state.boxes.length);
    }
  }

  function removeBox(index) {
    state.boxes = state.boxes.filter((box, boxIndex) => boxIndex !== index);
    renderBoxes();
  }

  // ---------- Рисование рамок мышью или пальцем ----------

  function getPointerPercent(event, layer) {
    const bounds = layer.getBoundingClientRect();
    const clamp = (value) => Math.min(100, Math.max(0, value));
    return {
      x: clamp(((event.clientX - bounds.left) / bounds.width) * 100),
      y: clamp(((event.clientY - bounds.top) / bounds.height) * 100),
    };
  }

  function getDraftBox(start, end) {
    return {
      left: Math.min(start.x, end.x),
      top: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x),
      height: Math.abs(end.y - start.y),
      source: BOX_SOURCE.manual,
    };
  }

  // Короткий клик без протягивания ставит рамку стандартного размера с центром в точке.
  function getFinishedBox(start, end) {
    const box = getDraftBox(start, end);
    const isClick = box.width < MIN_DRAG_PERCENT && box.height < MIN_DRAG_PERCENT;
    if (!isClick) {
      return box;
    }
    const half = DEFAULT_BOX_PERCENT / 2;
    return { left: start.x - half, top: start.y - half, width: DEFAULT_BOX_PERCENT,
      height: DEFAULT_BOX_PERCENT, source: BOX_SOURCE.manual };
  }

  function bindBoxDrawing(layer) {
    layer.addEventListener('pointerdown', (event) => {
      if (!state.isEditing) {
        return;
      }
      layer.setPointerCapture(event.pointerId);
      const start = getPointerPercent(event, layer);
      const element = document.createElement('div');
      element.className = 'detect-frame is-draft';
      layer.append(element);
      state.draft = { start, element };
    });
    layer.addEventListener('pointermove', (event) => {
      if (!state.draft) {
        return;
      }
      const box = getDraftBox(state.draft.start, getPointerPercent(event, layer));
      Object.assign(state.draft.element.style, { left: `${box.left}%`, top: `${box.top}%`,
        width: `${box.width}%`, height: `${box.height}%` });
    });
    layer.addEventListener('pointerup', (event) => {
      if (!state.draft) {
        return;
      }
      const box = getFinishedBox(state.draft.start, getPointerPercent(event, layer));
      state.draft = null;
      state.boxes = [...state.boxes, box];
      renderBoxes();
    });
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

  function setEditing(isEditing, { initialBoxes }) {
    state.isEditing = isEditing;
    state.initialBoxes = initialBoxes;
    state.boxes = [...initialBoxes];
    elements.manualTools.hidden = !isEditing;
    elements.stage.classList.toggle('is-marking', isEditing);
    renderBoxes();
  }

  function resetResult() {
    setAutoCount(null);
    setManualCount(null);
    setStatus('', { isWarning: false });
    elements.boxLayer = null;
    setEditing(false, { initialBoxes: [] });
  }

  // ---------- Встроенные примеры ----------

  function selectSample(sampleKey) {
    resetResult();
    state.mode = 'sample';
    state.sampleKey = sampleKey;
    elements.upload.value = '';
    showInStage(createSceneElement(sampleKey));
    elements.analyzeButton.disabled = false;
    elements.sourceNote.textContent =
      `${SAMPLES[sampleKey].title}. Нарисованная сцена с заранее заданной разметкой.`;
  }

  function analyzeSample() {
    const demoBoxes = getDemoBoxes(SAMPLES[state.sampleKey]);
    setAutoCount(demoBoxes.length);
    setEditing(true, { initialBoxes: demoBoxes });
    setStatus(
      'Демо-анализ — это не результат научного измерения. Рамки подготовлены заранее, ' +
      'модель не запускалась, поэтому уверенности у рамок нет. Проверьте разметку: ' +
      'протяните рамку вокруг пропущенного объекта или уберите лишнюю кнопкой ×.',
      { isWarning: true },
    );
  }

  // ---------- Файл пользователя ----------

  function createMediaElement(file) {
    const url = URL.createObjectURL(file);
    const isVideo = file.type.startsWith('video/');
    const media = document.createElement(isVideo ? 'video' : 'img');
    media.src = url;
    if (isVideo) {
      media.controls = true;
    } else {
      media.alt = 'Загруженное фото с поля';
      // Иначе браузер начнёт перетаскивать картинку вместо рисования рамки.
      media.draggable = false;
    }
    return { media, isVideo };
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
    const { media, isVideo } = createMediaElement(file);
    state.mode = isVideo ? 'user-video' : 'user-image';
    showInStage(media);
    elements.analyzeButton.disabled = false;
    elements.sourceNote.textContent = `Ваш файл: ${file.name}`;
  }

  function analyzeUserFile() {
    setAutoCount(null);
    const isImage = state.mode === 'user-image';
    if (isImage) {
      setEditing(true, { initialBoxes: [] });
    } else {
      elements.manualTools.hidden = false;
      setManualCount(0);
    }
    const howToCount = isImage
      ? 'Протяните рамку вокруг каждого насекомого или боба (или просто кликните) — ' +
        'счётчик обновится. Лишнюю рамку уберите кнопкой ×.'
      : 'Считайте объекты кнопками +1 / −1 во время просмотра видео.';
    setStatus(
      'Модель компьютерного зрения не подключена, поэтому автоматического подсчёта и ' +
      `уверенности для вашего файла нет. ${howToCount}`,
      { isWarning: true },
    );
  }

  function changeManualCount(delta) {
    const current = Number.parseInt(elements.manualCount.value, 10) || 0;
    setManualCount(current + delta);
  }

  function resetBoxes() {
    if (state.mode === 'user-video') {
      setManualCount(0);
      return;
    }
    state.boxes = [...state.initialBoxes];
    renderBoxes();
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
    elements.manualCount.addEventListener('input', updateDifference);
    document.getElementById('manual-plus').addEventListener('click', () => changeManualCount(1));
    document.getElementById('manual-minus')
      .addEventListener('click', () => changeManualCount(-1));
    document.getElementById('manual-reset').addEventListener('click', resetBoxes);
  }

  return { init };
})();
