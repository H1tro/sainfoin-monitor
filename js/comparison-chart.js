// Столбчатая диаграмма: среднее по каждому участку + отдельные наблюдения точками.
// Один показатель — один цвет; участки различаются подписями на оси, а не цветом.
const ComparisonChart = (() => {
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
  const CHART_WIDTH = 480;
  const CHART_HEIGHT = 300;
  const MARGIN = { top: 28, right: 16, bottom: 58, left: 48 };
  const BAR_WIDTH = 72;
  const BAR_CORNER_RADIUS = 4;
  const POINT_RADIUS = 4;
  const POINT_SPREAD = 26;
  const GRID_LINES = 4;
  const BAR_COLOR = '#3f7d58';
  const POINT_COLOR = '#173d2e';
  const GRID_COLOR = '#e6e1d2';
  const TEXT_COLOR = '#55625a';
  const STRONG_TEXT_COLOR = '#1f2a24';

  function createSvgElement(tagName, attributes, textContent) {
    const element = document.createElementNS(SVG_NAMESPACE, tagName);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    if (textContent !== undefined) {
      element.textContent = textContent;
    }
    return element;
  }

  // Округляет верх шкалы до «красивого» числа: 10, 20, 50, 100...
  function getNiceMaximum(value) {
    if (value <= 0) {
      return 10;
    }
    const magnitude = 10 ** Math.floor(Math.log10(value));
    const niceSteps = [1, 2, 2.5, 5, 10];
    const step = niceSteps.find((candidate) => candidate * magnitude >= value);
    return step * magnitude;
  }

  // Прямоугольник со скруглением только сверху: столбец «стоит» на оси.
  function getBarPath(x, y, width, height) {
    const radius = Math.min(BAR_CORNER_RADIUS, height);
    const bottom = y + height;
    return [
      `M${x},${bottom}`,
      `V${y + radius}`,
      `Q${x},${y} ${x + radius},${y}`,
      `H${x + width - radius}`,
      `Q${x + width},${y} ${x + width},${y + radius}`,
      `V${bottom}`,
      'Z',
    ].join(' ');
  }

  // Детерминированный разброс точек по горизонтали, чтобы они не сливались.
  function getPointOffset(index, count) {
    if (count === 1) {
      return 0;
    }
    return -POINT_SPREAD / 2 + (POINT_SPREAD * index) / (count - 1);
  }

  function drawGrid(svg, scaleY, maximum) {
    for (let line = 0; line <= GRID_LINES; line++) {
      const value = (maximum * line) / GRID_LINES;
      const y = scaleY(value);
      svg.append(createSvgElement('line', {
        x1: MARGIN.left, x2: CHART_WIDTH - MARGIN.right, y1: y, y2: y,
        stroke: GRID_COLOR, 'stroke-width': 1,
      }));
      svg.append(createSvgElement('text', {
        x: MARGIN.left - 8, y: y + 4, 'text-anchor': 'end', 'font-size': 14, fill: TEXT_COLOR,
      }, Format.formatNumber(value)));
    }
  }

  function drawGroup(svg, group, layout, showTooltip) {
    const { centerX, scaleY, baselineY } = layout;
    const hasValues = group.values.length > 0;

    if (hasValues) {
      const barTop = scaleY(group.mean);
      const bar = createSvgElement('path', {
        d: getBarPath(centerX - BAR_WIDTH / 2, barTop, BAR_WIDTH, baselineY - barTop),
        fill: BAR_COLOR, opacity: 0.85,
      });
      svg.append(bar);
      // Подпись среднего ставим над самой высокой точкой, чтобы точки её не перекрывали.
      const labelY = scaleY(Math.max(...group.values)) - 10;
      svg.append(createSvgElement('text', {
        x: centerX, y: labelY, 'text-anchor': 'middle', 'font-size': 15,
        'font-weight': 700, fill: STRONG_TEXT_COLOR,
      }, `ср. ${Format.formatNumber(group.mean)}`));
      group.values.forEach((value, index) => {
        svg.append(createSvgElement('circle', {
          cx: centerX + getPointOffset(index, group.values.length), cy: scaleY(value),
          r: POINT_RADIUS, fill: POINT_COLOR, stroke: '#ffffff', 'stroke-width': 2,
        }));
      });
    } else {
      svg.append(createSvgElement('text', {
        x: centerX, y: baselineY - 12, 'text-anchor': 'middle', 'font-size': 14,
        fill: TEXT_COLOR,
      }, 'нет данных'));
    }

    svg.append(createSvgElement('text', {
      x: centerX, y: baselineY + 22, 'text-anchor': 'middle', 'font-size': 15,
      'font-weight': 600, fill: STRONG_TEXT_COLOR,
    }, group.label));
    svg.append(createSvgElement('text', {
      x: centerX, y: baselineY + 40, 'text-anchor': 'middle', 'font-size': 14, fill: TEXT_COLOR,
    }, `n = ${group.values.length}`));

    // Невидимая зона наведения шире столбца — по ней показывается подсказка.
    const hitArea = createSvgElement('rect', {
      x: centerX - BAR_WIDTH / 2 - 12, y: MARGIN.top, width: BAR_WIDTH + 24,
      height: baselineY - MARGIN.top, fill: 'transparent',
    });
    hitArea.addEventListener('mousemove', (event) => showTooltip(event, group));
    svg.append(hitArea);
  }

  function createTooltip(container) {
    const tooltip = document.createElement('div');
    tooltip.className = 'chart-tooltip';
    tooltip.hidden = true;
    container.append(tooltip);
    return tooltip;
  }

  /**
   * Рисует диаграмму в container.
   * groups: [{ label, values: number[], mean: number|null }], unitLabel — подпись единиц.
   */
  function render(container, { groups, unitLabel }) {
    container.replaceChildren();
    const allValues = groups.flatMap((group) => group.values);
    const maximum = getNiceMaximum(Math.max(0, ...allValues));
    const baselineY = CHART_HEIGHT - MARGIN.bottom;
    const plotHeight = baselineY - MARGIN.top;
    const scaleY = (value) => baselineY - (value / maximum) * plotHeight;
    const groupWidth = (CHART_WIDTH - MARGIN.left - MARGIN.right) / groups.length;

    const svg = createSvgElement('svg', {
      viewBox: `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`, role: 'img',
      'aria-label': `Сравнение участков: ${unitLabel}`,
    });
    drawGrid(svg, scaleY, maximum);

    const tooltip = createTooltip(container);
    const showTooltip = (event, group) => {
      const bounds = container.getBoundingClientRect();
      const meanText = group.values.length > 0 ? Format.formatNumber(group.mean) : '—';
      tooltip.textContent =
        `${group.label}: среднее ${meanText} ${unitLabel}, наблюдений: ${group.values.length}`;
      tooltip.style.left = `${event.clientX - bounds.left}px`;
      tooltip.style.top = `${event.clientY - bounds.top}px`;
      tooltip.hidden = false;
    };
    svg.addEventListener('mouseleave', () => { tooltip.hidden = true; });

    groups.forEach((group, index) => {
      const centerX = MARGIN.left + groupWidth * index + groupWidth / 2;
      drawGroup(svg, group, { centerX, scaleY, baselineY }, showTooltip);
    });
    container.prepend(svg);
  }

  return { render };
})();
