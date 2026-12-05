// Настройки хозяйства в localStorage: название, регион и координаты поля для погоды.
const SettingsStore = (() => {
  const STORAGE_KEY = 'sainfoin-ai.settings.v1';
  // По умолчанию — долина Суусамыр, где описан опыт с эспарцетом (см. Источники).
  const DEFAULT_SETTINGS = {
    farmName: 'Демо-хозяйство',
    region: 'Суусамыр, Чуйская область',
    latitude: 42.18,
    longitude: 73.9,
  };
  const LATITUDE_LIMIT = 90;
  const LONGITUDE_LIMIT = 180;

  function load() {
    const rawValue = localStorage.getItem(STORAGE_KEY);
    if (!rawValue) {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(rawValue) };
    } catch (error) {
      console.error(`Не удалось прочитать настройки (${STORAGE_KEY})`, error);
      return { ...DEFAULT_SETTINGS };
    }
  }

  function validate(settings) {
    if (settings.farmName.trim().length < 2) {
      return 'Название хозяйства — не короче 2 символов.';
    }
    const isLatitudeValid = Number.isFinite(settings.latitude) &&
      Math.abs(settings.latitude) <= LATITUDE_LIMIT;
    if (!isLatitudeValid) {
      return `Широта: недопустимое значение ${settings.latitude} (ожидается от −90 до 90).`;
    }
    const isLongitudeValid = Number.isFinite(settings.longitude) &&
      Math.abs(settings.longitude) <= LONGITUDE_LIMIT;
    if (!isLongitudeValid) {
      return `Долгота: недопустимое значение ${settings.longitude} (ожидается от −180 до 180).`;
    }
    return '';
  }

  function save(settings) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }

  function reset() {
    localStorage.removeItem(STORAGE_KEY);
  }

  return { load, validate, save, reset, DEFAULT_SETTINGS };
})();
