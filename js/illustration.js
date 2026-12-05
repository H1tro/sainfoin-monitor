// Рисует цветущий эспарцет на участке главной иллюстрации.
// Соцветия генерируются, чтобы не повторять в HTML десятки одинаковых фигур.
const Illustration = (() => {
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
  const FIELD_LEFT = 315;
  const FIELD_TOP = 340;
  const COLUMN_STEP = 34;
  const ROW_STEP = 30;
  const COLUMNS = 13;
  const ROWS = 3;
  const FLOWER_COLORS = ['#c4477a', '#d8649a', '#b23b6b'];

  function createSvgElement(tagName, attributes) {
    const element = document.createElementNS(SVG_NAMESPACE, tagName);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
  }

  // Соцветие эспарцета — вытянутая розовая кисть на стебле.
  function createRaceme(x, baseY, colorIndex) {
    const group = createSvgElement('g', {});
    const stemHeight = 34;
    group.append(createSvgElement('line', {
      x1: x, y1: baseY, x2: x, y2: baseY - stemHeight,
      stroke: '#3f6b2a', 'stroke-width': 2,
    }));
    group.append(createSvgElement('path', {
      d: `M${x - 6},${baseY - 24} Q${x},${baseY - 52} ${x + 6},${baseY - 24} Z`,
      fill: FLOWER_COLORS[colorIndex % FLOWER_COLORS.length],
    }));
    return group;
  }

  function drawSainfoinField() {
    const field = document.getElementById('sainfoin-field');
    if (!field) {
      return;
    }
    for (let row = 0; row < ROWS; row++) {
      const rowOffsetX = (row % 2) * (COLUMN_STEP / 2);
      for (let column = 0; column < COLUMNS; column++) {
        const x = FIELD_LEFT + column * COLUMN_STEP + rowOffsetX;
        const baseY = FIELD_TOP + row * ROW_STEP + 30;
        field.append(createRaceme(x, baseY, row + column));
      }
    }
  }

  return { drawSainfoinField };
})();
