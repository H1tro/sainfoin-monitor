// Форматирование чисел для русского интерфейса.
// Скрипты подключаются без модулей, чтобы сайт открывался двойным кликом (file://),
// поэтому каждый файл отдаёт наружу ровно один объект-пространство имён.
const Format = (() => {
  const numberFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
  const moneyFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

  function formatNumber(value) {
    return Number.isFinite(value) ? numberFormatter.format(value) : '—';
  }

  function formatSom(value) {
    return Number.isFinite(value) ? `${moneyFormatter.format(value)} сом` : '—';
  }

  function formatDate(isoDate) {
    const [year, month, day] = isoDate.split('-');
    return `${day}.${month}.${year}`;
  }

  return { formatNumber, formatSom, formatDate };
})();

// Справочники предметной области: типы участков, погода, измеряемые показатели.
const Domain = (() => {
  const PLOT_TYPES = {
    open: {
      title: 'Обычный участок',
      shortTitle: 'Обычный',
      description: 'Эспарцет без дополнительной пасеки. Опыляют местные насекомые.',
      accent: '#3f7d58',
    },
    apiary: {
      title: 'Участок рядом с пасекой',
      shortTitle: 'С пасекой',
      description: 'Ульи стоят у края участка на время цветения эспарцета.',
      accent: '#e2ad3b',
    },
    isolated: {
      title: 'Контроль: доступ насекомых ограничен',
      shortTitle: 'Контроль (сетка)',
      description: 'Небольшая часть под сеткой. Показывает, сколько семян без опылителей.',
      accent: '#8a8f86',
    },
  };

  const WEATHER_LABELS = {
    sunny: 'Солнечно',
    cloudy: 'Облачно',
    windy: 'Ветрено',
    rainy: 'Дождь',
  };

  const METRICS = {
    visitsPer10Min: { label: 'Посещения цветов за 10 мин', shortLabel: 'посещ./10 мин' },
    podsPerRaceme: { label: 'Бобов на соцветие', shortLabel: 'бобов/соцв.' },
    seedsGramsPerM2: { label: 'Семян, г с 1 м²', shortLabel: 'г/м²' },
  };

  return { PLOT_TYPES, WEATHER_LABELS, METRICS };
})();
