// Хранилище наблюдений: демонстрационные записи + записи пользователя в localStorage.
const ObservationStore = (() => {
  const STORAGE_KEY = 'sainfoin-monitor.observations.v1';

  // Придуманные значения только для показа интерфейса. Это НЕ полевые измерения.
  const DEMO_OBSERVATIONS = [
    { plotType: 'open', date: '2026-06-10', weather: 'sunny',
      visitsPer10Min: 14, podsPerRaceme: 9.5, seedsGramsPerM2: 38 },
    { plotType: 'open', date: '2026-06-14', weather: 'cloudy',
      visitsPer10Min: 8, podsPerRaceme: 8.1, seedsGramsPerM2: 33 },
    { plotType: 'open', date: '2026-06-19', weather: 'windy',
      visitsPer10Min: 6, podsPerRaceme: 7.4, seedsGramsPerM2: null },
    { plotType: 'apiary', date: '2026-06-10', weather: 'sunny',
      visitsPer10Min: 27, podsPerRaceme: 11.2, seedsGramsPerM2: 44 },
    { plotType: 'apiary', date: '2026-06-14', weather: 'cloudy',
      visitsPer10Min: 15, podsPerRaceme: 9.8, seedsGramsPerM2: 36 },
    { plotType: 'apiary', date: '2026-06-19', weather: 'windy',
      visitsPer10Min: 11, podsPerRaceme: 10.1, seedsGramsPerM2: null },
    { plotType: 'isolated', date: '2026-06-10', weather: 'sunny',
      visitsPer10Min: 0, podsPerRaceme: 2.3, seedsGramsPerM2: 9 },
    { plotType: 'isolated', date: '2026-06-19', weather: 'windy',
      visitsPer10Min: 0, podsPerRaceme: 1.8, seedsGramsPerM2: null },
  ].map((observation, index) => ({ ...observation, id: `demo-${index}`, isDemo: true }));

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

  return { getObservations, addObservation, deleteObservation, deleteAllUserObservations };
})();
