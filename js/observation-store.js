// Хранилище наблюдений: демонстрационные записи + записи пользователя в localStorage.
const ObservationStore = (() => {
  const STORAGE_KEY = 'sainfoin-monitor.observations.v1';

  // Придуманные значения только для показа интерфейса. Это НЕ полевые измерения.
  // По 6 записей на участок, чтобы в демо было видно, как работает анализ с интервалом;
  // если снять галочку «демо», анализ честно скажет, что данных нет.
  const DEMO_DATES = ['2026-06-10', '2026-06-14', '2026-06-19', '2026-06-24', '2026-06-29',
    '2026-07-04'];
  const DEMO_WEATHER = ['sunny', 'cloudy', 'windy', 'sunny', 'cloudy', 'sunny'];
  const DEMO_SERIES = {
    open: {
      visitsPer10Min: [14, 8, 6, 12, 10, 9],
      podsPerRaceme: [9.5, 8.1, 7.4, 8.8, 9.0, 7.9],
      seedsGramsPerM2: [38, 33, null, 36, 31, 35],
      floweringPercent: [20, 45, 70, 85, 60, 30],
    },
    apiary: {
      visitsPer10Min: [27, 15, 11, 22, 19, 17],
      podsPerRaceme: [11.2, 9.8, 10.1, 10.6, 9.2, 10.9],
      seedsGramsPerM2: [44, 36, null, 41, 33, 39],
      floweringPercent: [22, 48, 72, 88, 62, 28],
    },
    isolated: {
      visitsPer10Min: [0, 0, 0, 0, 0, 0],
      podsPerRaceme: [2.3, 1.8, 2.6, 2.0, 2.9, 2.1],
      seedsGramsPerM2: [9, null, 11, 8, 10, 7],
      floweringPercent: [18, 40, 68, 82, 58, 26],
    },
  };

  function buildDemoObservations() {
    return Object.entries(DEMO_SERIES).flatMap(([plotType, series]) =>
      DEMO_DATES.map((date, dateIndex) => ({
        id: `demo-${plotType}-${dateIndex}`,
        isDemo: true,
        plotType,
        date,
        weather: DEMO_WEATHER[dateIndex],
        visitsPer10Min: series.visitsPer10Min[dateIndex],
        podsPerRaceme: series.podsPerRaceme[dateIndex],
        seedsGramsPerM2: series.seedsGramsPerM2[dateIndex],
        floweringPercent: series.floweringPercent[dateIndex],
      })));
  }

  const DEMO_OBSERVATIONS = buildDemoObservations();

  function loadUserObservations() {
    const rawValue = localStorage.getItem(STORAGE_KEY);
    if (!rawValue) {
      return [];
    }
    try {
      const parsed = JSON.parse(rawValue);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error(`Не удалось прочитать наблюдения из localStorage (${STORAGE_KEY})`, error);
      return [];
    }
  }

  function saveUserObservations(observations) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(observations));
  }

  function getObservations({ includeDemo }) {
    const userObservations = loadUserObservations();
    const allObservations = includeDemo
      ? [...DEMO_OBSERVATIONS, ...userObservations]
      : userObservations;
    return allObservations.sort((first, second) => second.date.localeCompare(first.date));
  }

  function addObservation(observation) {
    const newObservation = { ...observation, id: `user-${Date.now()}`, isDemo: false };
    saveUserObservations([...loadUserObservations(), newObservation]);
  }

  function deleteObservation(observationId) {
    const remaining = loadUserObservations().filter(({ id }) => id !== observationId);
    saveUserObservations(remaining);
  }

  function deleteAllUserObservations() {
    localStorage.removeItem(STORAGE_KEY);
  }

  // Импорт резервной копии: заменяет свои записи целиком. Проверка формата — у вызывающего.
  function replaceUserObservations(observations) {
    saveUserObservations(observations.map((observation) => ({ ...observation, isDemo: false })));
  }

  return { getObservations, addObservation, deleteObservation, deleteAllUserObservations,
    loadUserObservations, replaceUserObservations };
})();
