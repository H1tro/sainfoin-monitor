// Экономический калькулятор участка с пасекой.
const Calculator = (() => {
  // Пример для демонстрации интерфейса. Не реальные цены и не прогноз.
  const EXAMPLE_VALUES = {
    seedYieldKg: 300,
    seedPricePerKg: 150,
    honeyKg: 80,
    honeyPricePerKg: 500,
    hiveCost: 15000,
    transportCost: 8000,
    laborCost: 12000,
  };
  const FIELD_NAMES = Object.keys(EXAMPLE_VALUES);

  function readNumber(form, fieldName) {
    const rawValue = form.elements[fieldName].value.trim();
    if (rawValue === '') {
      return 0;
    }
    const value = Number(rawValue.replace(',', '.'));
    return Number.isFinite(value) && value >= 0 ? value : 0;
  }

  function isExampleUnchanged(form) {
    return FIELD_NAMES.every(
      (fieldName) => form.elements[fieldName].value === String(EXAMPLE_VALUES[fieldName]),
    );
  }

  function calculate(form) {
    const seedRevenue = readNumber(form, 'seedYieldKg') * readNumber(form, 'seedPricePerKg');
    const honeyRevenue = readNumber(form, 'honeyKg') * readNumber(form, 'honeyPricePerKg');
    const totalRevenue = seedRevenue + honeyRevenue;
    const totalCost = readNumber(form, 'hiveCost') + readNumber(form, 'transportCost') +
      readNumber(form, 'laborCost');
    return { seedRevenue, honeyRevenue, totalRevenue, totalCost,
      netResult: totalRevenue - totalCost };
  }

  function renderBalanceBar({ totalRevenue, totalCost }) {
    const largest = Math.max(totalRevenue, totalCost);
    const toPercent = (value) => (largest > 0 ? (value / largest) * 100 : 0);
    document.getElementById('balance-revenue').style.width = `${toPercent(totalRevenue)}%`;
    document.getElementById('balance-cost').style.width = `${toPercent(totalCost)}%`;
  }

  function renderResult(form) {
    const result = calculate(form);
    document.getElementById('seed-revenue').textContent = Format.formatSom(result.seedRevenue);
    document.getElementById('honey-revenue').textContent = Format.formatSom(result.honeyRevenue);
    document.getElementById('total-revenue').textContent = Format.formatSom(result.totalRevenue);
    document.getElementById('total-cost').textContent = Format.formatSom(result.totalCost);

    const netElement = document.getElementById('net-result');
    netElement.textContent = Format.formatSom(result.netResult);
    netElement.classList.toggle('is-negative', result.netResult < 0);

    renderBalanceBar(result);
    document.getElementById('example-badge').hidden = !isExampleUnchanged(form);
  }

  function fillForm(form, values) {
    FIELD_NAMES.forEach((fieldName) => {
      const value = values[fieldName];
      form.elements[fieldName].value = value === undefined ? '' : String(value);
    });
    renderResult(form);
  }

  function init() {
    const form = document.getElementById('calculator-form');
    form.addEventListener('input', () => renderResult(form));
    document.getElementById('calculator-clear').addEventListener('click', () => fillForm(form, {}));
    document.getElementById('calculator-example')
      .addEventListener('click', () => fillForm(form, EXAMPLE_VALUES));
    fillForm(form, EXAMPLE_VALUES);
  }

  return { init };
})();
