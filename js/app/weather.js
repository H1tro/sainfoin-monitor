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
  const CHART_HOURS = 24;
  const CHART_WIDTH = 320;
  const CHART_HEIGHT = 90;
  const CHART_LABEL_STEP_HOURS = 6;
  const CHART_PADDING_Y = 14;
  const TIME_LABEL_LENGTH = 5;
  // Open-Meteo отдаёт время как «YYYY-MM-DDTHH:MM»; первые 13 символов — дата и час.
  const HOUR_PREFIX_LENGTH = 13;

  function buildUrl({ latitude, longitude }) {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,precipitation,wind_speed_10m',
      hourly: 'temperature_2m',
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

  // Ближайшие сутки почасовой температуры, начиная с текущего часа.
  function getNextHours(hourly, currentTime) {
    const currentHour = currentTime.slice(0, HOUR_PREFIX_LENGTH);
    const startIndex = Math.max(hourly.time.findIndex((time) => time >= currentHour), 0);
    return hourly.time.slice(startIndex, startIndex + CHART_HOURS).map((time, offset) => ({
      time, temperatureC: hourly.temperature_2m[startIndex + offset],
    }));
  }

  /** Площадной график температуры на сутки: линия, заливка и подписи каждые 6 часов. */
  function renderHourlyChart(hours) {
    if (hours.length < 2) {
      return '';
    }
    const temperatures = hours.map(({ temperatureC }) => temperatureC);
    const low = Math.min(...temperatures);
    const span = Math.max(Math.max(...temperatures) - low, 1);
    const toX = (index) => (index / (hours.length - 1)) * CHART_WIDTH;
    const toY = (value) => CHART_PADDING_Y +
      (1 - (value - low) / span) * (CHART_HEIGHT - CHART_PADDING_Y * 2);
    const line = hours.map(({ temperatureC }, index) =>
      `${index === 0 ? 'M' : 'L'}${toX(index)},${toY(temperatureC)}`).join(' ');
    const area = `${line} L${CHART_WIDTH},${CHART_HEIGHT} L0,${CHART_HEIGHT} Z`;
    const labels = hours
      .map(({ time }, index) => ({ time, index }))
      .filter(({ index }) => index % CHART_LABEL_STEP_HOURS === 0)
      .map(({ time }) => `<span>${time.slice(-TIME_LABEL_LENGTH)}</span>`).join('');
    return `<svg class="weather-chart" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}"
        preserveAspectRatio="none" role="img" aria-label="Температура на ближайшие сутки">
        <defs><linearGradient id="weather-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#7d9d69" stop-opacity="0.35"/>
          <stop offset="1" stop-color="#7d9d69" stop-opacity="0"/></linearGradient></defs>
        <path d="${area}" fill="url(#weather-fill)"/>
        <path d="${line}" fill="none" stroke="#244c35" stroke-width="2"
          vector-effect="non-scaling-stroke"/></svg>
      <div class="weather-chart-labels">${labels}</div>`;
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
        <b>${Math.round(now.temperatureC)}<sup>°C</sup></b>
        <span>ветер ${Math.round(now.windKmh)} км/ч<br>
          осадки ${Format.formatNumber(now.precipitationMm)} мм</span>
      </div>
      ${renderHourlyChart(getNextHours(forecast.hourly, current.time))}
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
