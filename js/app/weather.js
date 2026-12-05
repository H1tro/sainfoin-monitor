// Погода у поля: Open-Meteo (бесплатно, без ключа). Ориентир для планирования наблюдений,
// а не измерение на участке.
const Weather = (() => {
  const API_URL = 'https://api.open-meteo.com/v1/forecast';
  const FORECAST_DAYS = 3;
  const REQUEST_TIMEOUT_MS = 8000;
  // Грубый ориентир лётной погоды медоносной пчелы из популярной литературы по пчеловодству.
  // Это правило для подсказки, не модель поведения пчёл.
  const MIN_FLIGHT_TEMPERATURE_C = 15;
  const MAX_FLIGHT_WIND_KMH = 20;
  const MAX_FLIGHT_PRECIPITATION_MM = 1;

  function buildUrl({ latitude, longitude }) {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,precipitation,wind_speed_10m',
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max',
      timezone: 'auto',
      forecast_days: String(FORECAST_DAYS),
    });
    return `${API_URL}?${params}`;
  }

  async function fetchForecast(location) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(buildUrl(location), { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Open-Meteo ответил ${response.status} ${response.statusText}`);
      }
      return await response.json();
    } finally {
      clearTimeout(timeoutId);
    }
  }

  function isGoodFlightWeather({ temperatureC, windKmh, precipitationMm }) {
    return temperatureC >= MIN_FLIGHT_TEMPERATURE_C && windKmh <= MAX_FLIGHT_WIND_KMH &&
      precipitationMm <= MAX_FLIGHT_PRECIPITATION_MM;
  }

  function renderDays(daily) {
    return daily.time.map((date, index) => {
      const day = {
        temperatureC: daily.temperature_2m_max[index],
        windKmh: daily.wind_speed_10m_max[index],
        precipitationMm: daily.precipitation_sum[index],
      };
      const verdict = isGoodFlightWeather(day) ? 'лётная' : 'нелётная';
      return `<li><span>${Format.formatDate(date)}</span>
        <span>${Math.round(daily.temperature_2m_min[index])}…${Math.round(day.temperatureC)} °C</span>
        <span>${Format.formatNumber(day.precipitationMm)} мм</span>
        <span>${Math.round(day.windKmh)} км/ч</span>
        <span class="weather-verdict is-${verdict === 'лётная' ? 'good' : 'bad'}">${verdict}</span></li>`;
    }).join('');
  }

  function renderForecast(container, forecast, settings) {
    const current = forecast.current;
    const now = { temperatureC: current.temperature_2m, windKmh: current.wind_speed_10m,
      precipitationMm: current.precipitation };
    const flightText = isGoodFlightWeather(now)
      ? 'Сейчас подходящая погода для подсчёта посещений.'
      : 'Сейчас пчёлы, вероятно, летают мало: подсчёт посещений будет занижен.';
    container.innerHTML = `
      <div class="weather-now">
        <b>${Math.round(now.temperatureC)} °C</b>
        <span>ветер ${Math.round(now.windKmh)} км/ч · осадки ${Format.formatNumber(now.precipitationMm)} мм</span>
      </div>
      <p class="weather-hint">${flightText}</p>
      <ul class="weather-days">${renderDays(forecast.daily)}</ul>
      <p class="small-note">${Ui.escapeHtml(settings.region)} · Open-Meteo, прогноз модели.
        «Лётная» — ориентир: ≥ ${MIN_FLIGHT_TEMPERATURE_C} °C, ветер ≤ ${MAX_FLIGHT_WIND_KMH} км/ч,
        без дождя.</p>`;
  }

  async function render(container) {
    const settings = SettingsStore.load();
    container.innerHTML = '<p class="loading">Загружаем прогноз Open-Meteo…</p>';
    try {
      const forecast = await fetchForecast(settings);
      renderForecast(container, forecast, settings);
    } catch (error) {
      console.error(`Погода для ${settings.latitude}, ${settings.longitude} не загрузилась`, error);
      container.innerHTML = `<div class="notice notice-danger"><p>Погода не загрузилась:
        ${Ui.escapeHtml(error.message)}. Проверьте интернет или координаты в настройках.</p>
        <button class="button button-ghost button-small" type="button" data-weather-retry>
        Повторить</button></div>`;
      container.querySelector('[data-weather-retry]')
        .addEventListener('click', () => render(container));
    }
  }

  return { render };
})();
