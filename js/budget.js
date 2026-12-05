// Смета запуска пилота: одно хозяйство, три участка, один сезон цветения.
// Цены — ориентиры рынка Кыргызстана (lalafo.kg, госзакупки, Нацстатком), а то, чего
// нет на местном рынке, — из Китая (AliExpress / Alibaba). Это не коммерческое предложение.
const Budget = (() => {
  // Официальный курс НБ КР на 01.12.2026 (24.kg).
  const SOM_PER_USD = 87.45;
  // Доставка из Китая и таможня: своя оценка, точной ставки в источниках нет.
  const CHINA_DELIVERY_SHARE = 0.3;
  const RESERVE_SHARE = 0.1;
  // Средняя зарплата по стране за январь–сентябрь 2026 (Нацстатком через 24.kg).
  const AVERAGE_SALARY_SOM = 55525;
  const HALF_TIME_SHARE = 0.5;

  const SCENARIOS = {
    minimal: {
      title: 'Минимальный пилот',
      description: 'Ульи привозит пасечник-партнёр, наблюдения ведёт команда, анализ фото ' +
        'на ноутбуке.',
    },
    full: {
      title: 'Полный пилот',
      description: 'Свои ульи с пчёлами, помощник в поле на время цветения, мини-компьютер ' +
        'для анализа фото прямо на участке.',
    },
  };
  const BOTH = ['minimal', 'full'];
  const FULL_ONLY = ['full'];

  const SOURCES = {
    beeHive: {
      label: 'lalafo.kg: семья пчёл с ульем',
      url: 'https://lalafo.kg/kyrgyzstan/skh-zhivotnye/prodam-s-h-zhyvotnyh/drugie-s-h-zhyvotnie/q-%D0%BF%D1%80%D0%BE%D0%B4%D0%B0%D0%BC-%D1%83%D0%BB%D0%B5%D0%B9-%D1%81-%D0%BF%D1%87%D0%B5%D0%BB%D0%B0%D0%BC%D0%B8',
    },
    insectNet: {
      label: 'Alibaba: сетка от насекомых 50 mesh',
      url: 'https://www.alibaba.com/product-introduction/50-Mesh-Anti-Insect-Netting-for_62426417500.html',
    },
    organzaBags: {
      label: 'eBay (продавец из Китая): 1000 мешочков из органзы',
      url: 'https://www.ebay.com/itm/144071756038',
    },
    esp32Cam: {
      label: 'Hackster: ESP32-CAM',
      url: 'https://hackster.io/products/buy/106198',
    },
    solarKit: {
      label: 'VEVOR: солнечный комплект 20 Вт',
      url: 'https://www.vevor.com/s/solar-panel-package-with-battery',
    },
    raspberryPi: {
      label: 'Liliputing: цена Raspberry Pi 5',
      url: 'https://liliputing.com/?p=198888',
    },
    loadCell: {
      label: 'lalafo.kg (vesovaya.kg): тензодатчик Zemic 300 кг',
      url: 'https://lalafo.kg/user/2038497',
    },
    salary: {
      label: '24.kg: средняя зарплата 55 525 сом',
      url: 'https://24.kg/en/article/average-wages-rise-to-55500-soms-but-per-capita-income-remains-far-lower',
    },
    transport: {
      label: 'lalafo.kg: грузоперевозки, Бишкек',
      url: 'https://lalafo.kg/bishkek/transport/q-отвезти-груз',
    },
    seeds: {
      label: 'Economist.kg: Минсельхоз купил 94,4 т эспарцета за 12 млн сом',
      url: 'https://economist.kg/agriculture/2025/03/28/minsielkhoz-obiavil-tiendier-na-zakupku-siemian-dlia-vosstanovlieniia-pastbishch/',
    },
  };

  // unitPriceSom или unitPriceUsd — цена за единицу. isFromChina — добавляем доставку.
  // isEstimate — цены в источниках не нашлось, это оценка команды.
  const ITEMS = [
    {
      title: 'Пчелосемья с ульем',
      unit: 'шт.',
      quantity: 4,
      unitPriceSom: 12000,
      source: SOURCES.beeHive,
      scenarios: FULL_ONLY,
    },
    {
      title: 'Сетка от насекомых для контроля (участок ~10 × 10 м)',
      unit: 'м²',
      quantity: 200,
      unitPriceUsd: 0.15,
      isFromChina: true,
      source: SOURCES.insectNet,
      scenarios: BOTH,
    },
    {
      title: 'Каркас для сетки: жерди, проволока',
      unit: 'компл.',
      quantity: 1,
      unitPriceSom: 5000,
      isEstimate: true,
      scenarios: BOTH,
    },
    {
      title: 'Мешочки-изоляторы для соцветий (органза)',
      unit: 'уп. 1000 шт.',
      quantity: 1,
      unitPriceUsd: 68,
      isFromChina: true,
      source: SOURCES.organzaBags,
      scenarios: BOTH,
    },
    {
      title: 'Камера ESP32-CAM, по одной на участок',
      unit: 'шт.',
      quantity: 3,
      unitPriceUsd: 12,
      isFromChina: true,
      source: SOURCES.esp32Cam,
      scenarios: BOTH,
    },
    {
      title: 'Солнечная панель 20 Вт с контроллером',
      unit: 'шт.',
      quantity: 3,
      unitPriceUsd: 32,
      isFromChina: true,
      source: SOURCES.solarKit,
      scenarios: BOTH,
    },
    {
      title: 'Raspberry Pi 5 (4 ГБ) для анализа фото на участке',
      unit: 'шт.',
      quantity: 1,
      unitPriceUsd: 110,
      isFromChina: true,
      source: SOURCES.raspberryPi,
      scenarios: FULL_ONLY,
    },
    {
      title: 'Весы под улей: тензодатчик 300 кг',
      unit: 'шт.',
      quantity: 1,
      unitPriceSom: 7950,
      source: SOURCES.loadCell,
      scenarios: BOTH,
    },
    {
      title: 'Весы для семян, точность 0,01 г',
      unit: 'шт.',
      quantity: 1,
      unitPriceUsd: 15,
      isFromChina: true,
      isEstimate: true,
      scenarios: BOTH,
    },
    {
      title: 'Семена эспарцета для подсева контрольных рядов',
      unit: 'кг',
      quantity: 25,
      unitPriceSom: 127,
      source: SOURCES.seeds,
      scenarios: BOTH,
    },
    {
      title: 'Перевозка ульев и поездки на поле',
      unit: 'рейсов',
      quantity: 10,
      unitPriceSom: 1000,
      source: SOURCES.transport,
      scenarios: BOTH,
    },
    {
      title: 'Помощник в поле на полставки (от средней зарплаты)',
      unit: 'мес.',
      quantity: 2,
      unitPriceSom: AVERAGE_SALARY_SOM * HALF_TIME_SHARE,
      source: SOURCES.salary,
      scenarios: FULL_ONLY,
    },
  ];

  function getUnitPriceSom(item) {
    if (item.unitPriceSom !== undefined) {
      return item.unitPriceSom;
    }
    return item.unitPriceUsd * SOM_PER_USD;
  }

  function getItemTotalSom(item) {
    return item.quantity * getUnitPriceSom(item);
  }

  function sumSom(items) {
    return items.reduce((total, item) => total + getItemTotalSom(item), 0);
  }

  /** Считает смету сценария: позиции, доставку из Китая, резерв и итог. */
  function calculateScenario(scenarioId) {
    const items = ITEMS.filter((item) => item.scenarios.includes(scenarioId));
    const itemsTotalSom = sumSom(items);
    const chinaDeliverySom = sumSom(items.filter((item) => item.isFromChina)) *
      CHINA_DELIVERY_SHARE;
    const reserveSom = (itemsTotalSom + chinaDeliverySom) * RESERVE_SHARE;
    const grandTotalSom = itemsTotalSom + chinaDeliverySom + reserveSom;
    return { items, itemsTotalSom, chinaDeliverySom, reserveSom, grandTotalSom };
  }

  function formatUsd(valueSom) {
    return `≈ $${Format.formatNumber(Math.round(valueSom / SOM_PER_USD))}`;
  }

  function formatUnitPrice(item) {
    if (item.unitPriceSom !== undefined) {
      return Format.formatSom(item.unitPriceSom);
    }
    const usdText = item.unitPriceUsd.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
    return `$${usdText}`;
  }

  function createSourceCell(item) {
    const cell = document.createElement('td');
    if (item.isEstimate) {
      cell.innerHTML = '<span class="tag tag-demo">оценка команды</span>';
      return cell;
    }
    const link = document.createElement('a');
    link.href = item.source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = item.source.label;
    cell.append(link);
    if (item.isFromChina) {
      cell.insertAdjacentHTML('beforeend', ' <span class="tag tag-user">Китай</span>');
    }
    return cell;
  }

  function createItemRow(item) {
    const row = document.createElement('tr');
    const cells = [
      item.title,
      `${Format.formatNumber(item.quantity)} ${item.unit}`,
      formatUnitPrice(item),
      Format.formatSom(getItemTotalSom(item)),
    ];
    cells.forEach((text, index) => {
      const cell = document.createElement('td');
      cell.textContent = text;
      cell.classList.toggle('number', index > 0);
      row.append(cell);
    });
    row.append(createSourceCell(item));
    return row;
  }

  function createSummaryRow(title, valueSom, isTotal) {
    const row = document.createElement('tr');
    row.className = isTotal ? 'budget-total' : 'budget-subtotal';
    row.innerHTML = '<td colspan="3"></td><td class="number"></td><td></td>';
    row.cells[0].textContent = title;
    row.cells[1].textContent = Format.formatSom(valueSom);
    row.cells[2].textContent = formatUsd(valueSom);
    return row;
  }

  function renderTable(result) {
    const body = document.getElementById('budget-rows');
    body.replaceChildren(...result.items.map(createItemRow));
    const deliveryTitle =
      `Доставка из Китая и таможня (+${CHINA_DELIVERY_SHARE * 100}% к китайским позициям)`;
    body.append(
      createSummaryRow(deliveryTitle, result.chinaDeliverySom, false),
      createSummaryRow(`Резерв на непредвиденное (${RESERVE_SHARE * 100}%)`,
        result.reserveSom, false),
      createSummaryRow('Итого на старт', result.grandTotalSom, true),
    );
  }

  function renderTotals() {
    Object.keys(SCENARIOS).forEach((scenarioId) => {
      const { grandTotalSom } = calculateScenario(scenarioId);
      document.getElementById(`budget-total-${scenarioId}`).textContent =
        Format.formatSom(grandTotalSom);
      document.getElementById(`budget-usd-${scenarioId}`).textContent =
        formatUsd(grandTotalSom);
    });
  }

  function selectScenario(scenarioId) {
    document.querySelectorAll('[data-scenario]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.scenario === scenarioId));
    });
    document.getElementById('budget-scenario-note').textContent =
      SCENARIOS[scenarioId].description;
    renderTable(calculateScenario(scenarioId));
  }

  function init() {
    document.getElementById('budget-rate').textContent = SOM_PER_USD.toLocaleString('ru-RU');
    document.querySelectorAll('[data-scenario]').forEach((button) => {
      button.addEventListener('click', () => selectScenario(button.dataset.scenario));
    });
    renderTotals();
    selectScenario('minimal');
  }

  return { init, calculateScenario };
})();
