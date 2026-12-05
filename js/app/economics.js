// Раздел «Экономика хозяйства»: два сценария (без пасеки / с пасекой), безубыточность и
// диапазон по измеренному эффекту. Все деньги — детерминированные формулы; текстовое
// пояснение строится правилами и только называет главные факторы.
const Economics = (() => {
  // Пример для демонстрации интерфейса. Не реальные цены и не прогноз.
  const EXAMPLE_VALUES = {
    areaHa: 5,
    baseSeedYieldKgPerHa: 300,
    seedPricePerKg: 150,
    seedUpliftPercent: 10,
    growingCostPerHa: 25000,
    honeyKg: 80,
    honeyPricePerKg: 500,
    hiveCost: 15000,
    transportCost: 8000,
    laborCost: 12000,
  };
  const FIELD_NAMES = Object.keys(EXAMPLE_VALUES);
  // Изменение цены семян для оценки чувствительности прибыли.
  const SENSITIVITY_STEP_PERCENT = 10;

  // Интервал измеренного эффекта, если пользователь передал его из «Урожай семян».
  let measuredRange = null;

  function readNumber(form, fieldName) {
    const rawValue = form.elements[fieldName].value.trim();
    if (rawValue === '') {
      return 0;
    }
    const value = Number(rawValue.replace(',', '.'));
    return Number.isFinite(value) ? value : 0;
  }

  function readInputs(form) {
    return Object.fromEntries(FIELD_NAMES.map((name) => [name, readNumber(form, name)]));
  }

  function calculateScenario(inputs, { withApiary, upliftPercent }) {
    const yieldKgPerHa = inputs.baseSeedYieldKgPerHa * (withApiary ? 1 + upliftPercent / 100 : 1);
    const seedRevenue = yieldKgPerHa * inputs.areaHa * inputs.seedPricePerKg;
    const honeyRevenue = withApiary ? inputs.honeyKg * inputs.honeyPricePerKg : 0;
    const operatingCost = inputs.growingCostPerHa * inputs.areaHa;
    const apiaryCost = withApiary ? inputs.hiveCost + inputs.transportCost + inputs.laborCost : 0;
    const totalRevenue = seedRevenue + honeyRevenue;
    const totalCost = operatingCost + apiaryCost;
    const profit = totalRevenue - totalCost;
    return { yieldKgPerHa, seedRevenue, honeyRevenue, totalRevenue, operatingCost, apiaryCost,
      totalCost, profit, marginPercent: totalRevenue > 0 ? (profit / totalRevenue) * 100 : null };
  }

  /** Обе модели хозяйства и точки безубыточности. */
  function calculate(inputs) {
    const base = calculateScenario(inputs, { withApiary: false, upliftPercent: 0 });
    const apiary = calculateScenario(inputs, { withApiary: true,
      upliftPercent: inputs.seedUpliftPercent });
    const baseSeedRevenue = base.seedRevenue;
    const apiaryNetCost = apiary.apiaryCost - apiary.honeyRevenue;
    const seedSales = inputs.areaHa * inputs.seedPricePerKg;
    return {
      base, apiary,
      breakEvenYieldKgPerHa: seedSales > 0 ? base.operatingCost / seedSales : null,
      // Какая прибавка семян нужна, чтобы пасека окупилась (с учётом мёда).
      breakEvenUpliftPercent: baseSeedRevenue > 0 ? (apiaryNetCost / baseSeedRevenue) * 100 : null,
      apiaryNetCost,
    };
  }

  // ---------- Отрисовка ----------

  function renderRow(label, baseValue, apiaryValue, { isTotal = false, format = Format.formatSom } = {}) {
    const difference = Number.isFinite(baseValue) && Number.isFinite(apiaryValue)
      ? apiaryValue - baseValue : null;
    const rowClass = isTotal ? ' class="result-row-total"' : '';
    const negativeClass = (value) => (value < 0 ? ' is-negative' : '');
    return `<tr${rowClass}><td>${label}</td>
      <td class="number${negativeClass(baseValue)}">${format(baseValue)}</td>
      <td class="number${negativeClass(apiaryValue)}">${format(apiaryValue)}</td>
      <td class="number${negativeClass(difference)}">${format(difference)}</td></tr>`;
  }

  function renderScenarioTable({ base, apiary }) {
    const formatKg = (value) => `${Format.formatNumber(value)} кг/га`;
    document.getElementById('economics-table').innerHTML = `<table class="records-table economics-table">
      <thead><tr><th>Статья</th><th>Без пасеки</th><th>С пасекой</th><th>Разница</th></tr></thead>
      <tbody>
        ${renderRow('Урожай семян', base.yieldKgPerHa, apiary.yieldKgPerHa, { format: formatKg })}
        ${renderRow('Выручка от семян', base.seedRevenue, apiary.seedRevenue)}
        ${renderRow('Выручка от мёда', base.honeyRevenue, apiary.honeyRevenue)}
        ${renderRow('Выручка всего', base.totalRevenue, apiary.totalRevenue, { isTotal: true })}
        ${renderRow('Операционные расходы', base.operatingCost, apiary.operatingCost)}
        ${renderRow('Расходы на пасеку', base.apiaryCost, apiary.apiaryCost)}
        ${renderRow('Расходы всего', base.totalCost, apiary.totalCost, { isTotal: true })}
        ${renderRow('Прибыль', base.profit, apiary.profit, { isTotal: true })}
        ${renderRow('Рентабельность', base.marginPercent, apiary.marginPercent,
          { format: Format.formatPercent })}
      </tbody></table>`;
  }

  function formatUpliftNeeded(upliftPercent) {
    if (upliftPercent === null) {
      return '—';
    }
    return upliftPercent <= 0 ? 'не нужна' : Format.formatPercent(upliftPercent);
  }

  function renderBreakEven(result, inputs) {
    const upliftText = formatUpliftNeeded(result.breakEvenUpliftPercent);
    document.getElementById('economics-break-even').innerHTML = `
      <div class="kpi"><span class="kpi-label">Безубыточный урожай без пасеки</span>
        <b class="kpi-value">${Format.formatNumber(result.breakEvenYieldKgPerHa)} кг/га</b>
        <span class="kpi-context">при цене ${Format.formatSom(inputs.seedPricePerKg)} за кг</span></div>
      <div class="kpi"><span class="kpi-label">Прибавка семян, чтобы окупить пасеку</span>
        <b class="kpi-value">${upliftText}</b>
        <span class="kpi-context">расходы на пасеку минус выручка от мёда:
          ${Format.formatSom(result.apiaryNetCost)}</span></div>`;
  }

  function renderMeasuredRange(inputs) {
    const container = document.getElementById('economics-range');
    if (!measuredRange) {
      container.innerHTML = `<p class="small-note">Прибавка семян в форме — ваше допущение.
        Когда в «Урожай семян» хватит данных, передайте сюда измеренный интервал.</p>`;
      return;
    }
    const profitAt = (upliftPercent) => calculateScenario(inputs,
      { withApiary: true, upliftPercent }).profit;
    container.innerHTML = `<div class="notice notice-info">
      <p>${Ui.badge('estimate')}${measuredRange.hasDemo ? ` ${Ui.badge('demo')}` : ''}
        Прибыль с пасекой по интервалу эффекта
        ${Format.formatSignedPercent(measuredRange.percentLow)} …
        ${Format.formatSignedPercent(measuredRange.percentHigh)}:
        <b>${Format.formatSom(profitAt(measuredRange.percentLow))} …
        ${Format.formatSom(profitAt(measuredRange.percentHigh))}</b>.</p>
      <p>Уверенность оценки: ${EffectAnalysis.CONFIDENCE_LEVELS[measuredRange.confidence].label.toLowerCase()}.</p>
    </div>`;
  }

  // Пояснение по правилам: называет главные факторы, сами числа — из формул выше.
  function buildExplanation(result, inputs) {
    const lines = [];
    const honeyRevenue = result.apiary.honeyRevenue;
    if (result.apiaryNetCost <= 0) {
      lines.push('Выручка от мёда сама покрывает расходы на пасеку: даже без прибавки семян ' +
        'пасека не уменьшает прибыль при этих допущениях.');
    } else {
      lines.push(`Мёд покрывает ${Format.formatPercent((honeyRevenue / result.apiary.apiaryCost) * 100)} ` +
        'расходов на пасеку. Остальное должна окупить прибавка семян — именно её проект ' +
        'и измеряет.');
    }
    const priceStepProfit = inputs.areaHa * result.apiary.yieldKgPerHa * inputs.seedPricePerKg *
      (SENSITIVITY_STEP_PERCENT / 100);
    lines.push(`Цена семян +${SENSITIVITY_STEP_PERCENT} % меняет прибыль на ` +
      `${Format.formatSom(priceStepProfit)}: цена — сильный фактор, уточняйте её перед решением.`);
    if (result.base.profit < 0) {
      lines.push('Без пасеки участок убыточен при этих числах: проверьте урожай и расходы ' +
        'на выращивание.');
    }
    return lines;
  }

  function render(form) {
    const inputs = readInputs(form);
    const result = calculate(inputs);
    renderScenarioTable(result);
    renderBreakEven(result, inputs);
    renderMeasuredRange(inputs);
    document.getElementById('economics-explanation').innerHTML =
      buildExplanation(result, inputs).map((line) => `<li>${line}</li>`).join('');
    const isExample = FIELD_NAMES.every((name) => form.elements[name].value === String(EXAMPLE_VALUES[name]));
    document.getElementById('economics-example-badge').hidden = !isExample;
  }

  function fillForm(form, values) {
    FIELD_NAMES.forEach((name) => {
      form.elements[name].value = values[name] === undefined ? '' : String(values[name]);
    });
    render(form);
  }

  /** Подставляет измеренный эффект из «Урожай семян» вместо допущения. */
  function applyMeasuredEffect(effectResult) {
    const form = document.getElementById('economics-form');
    measuredRange = effectResult;
    form.elements.seedUpliftPercent.value = effectResult.percent.toFixed(1);
    render(form);
  }

  function init() {
    const form = document.getElementById('economics-form');
    form.addEventListener('input', () => render(form));
    document.getElementById('economics-clear').addEventListener('click', () => {
      measuredRange = null;
      fillForm(form, {});
    });
    document.getElementById('economics-example').addEventListener('click', () => {
      measuredRange = null;
      fillForm(form, EXAMPLE_VALUES);
    });
    fillForm(form, EXAMPLE_VALUES);
  }

  return { init, calculate, applyMeasuredEffect };
})();
