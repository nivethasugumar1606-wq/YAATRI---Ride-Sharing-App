import { env } from '../config/env.js';

const WEATHER_CODE_MAP = {
  0: { label: 'Clear Sky', emoji: '☀️', category: 'clear' },
  1: { label: 'Mainly Clear', emoji: '🌤️', category: 'clear' },
  2: { label: 'Partly Cloudy', emoji: '⛅', category: 'cloudy' },
  3: { label: 'Overcast', emoji: '☁️', category: 'cloudy' },
  45: { label: 'Fog', emoji: '🌫️', category: 'fog' },
  48: { label: 'Rime Fog', emoji: '🌫️', category: 'fog' },
  51: { label: 'Light Drizzle', emoji: '🌦️', category: 'rain' },
  53: { label: 'Drizzle', emoji: '🌦️', category: 'rain' },
  55: { label: 'Dense Drizzle', emoji: '🌧️', category: 'rain' },
  61: { label: 'Light Rain', emoji: '🌧️', category: 'rain' },
  63: { label: 'Rain', emoji: '🌧️', category: 'rain' },
  65: { label: 'Heavy Rain', emoji: '🌧️', category: 'rain' },
  71: { label: 'Light Snow', emoji: '❄️', category: 'snow' },
  73: { label: 'Snow', emoji: '❄️', category: 'snow' },
  75: { label: 'Heavy Snow', emoji: '❄️', category: 'snow' },
  80: { label: 'Light Showers', emoji: '🌦️', category: 'showers' },
  81: { label: 'Showers', emoji: '🌧️', category: 'showers' },
  82: { label: 'Heavy Showers', emoji: '⛈️', category: 'showers' },
  95: { label: 'Thunderstorm', emoji: '⛈️', category: 'thunderstorm' },
  96: { label: 'Thunderstorm with Hail', emoji: '⛈️', category: 'thunderstorm' },
  99: { label: 'Severe Thunderstorm', emoji: '⛈️', category: 'thunderstorm' },
};

export function mapWeatherCode(code) {
  return WEATHER_CODE_MAP[Number(code)] || { label: 'Partly Cloudy', emoji: '⛅', category: 'cloudy' };
}

export function buildWeatherRecommendation(weather) {
  if (!weather) return 'Check vehicle comfort and traffic before departing.';
  const code = Number(weather.weatherCode || 0);
  if ([95, 96, 99, 65, 82].includes(code)) {
    return 'Heavy rain / thunderstorm detected. Choose a covered Car, SUV, or EV and allow extra travel buffer time.';
  }
  if ([51, 53, 55, 61, 63, 80, 81].includes(code)) {
    return 'Rain expected. We recommend booking a Car, Auto, or EV instead of a Bike.';
  }
  if ([45, 48].includes(code)) {
    return 'Foggy visibility reported. Prefer experienced drivers on main arterial routes with extra time.';
  }
  if (weather.temperatureC >= 34) {
    return 'Warm afternoon conditions in Coimbatore. Consider an AC Car, EV, or SUV for comfort.';
  }
  return 'Pleasant travel conditions! Bike and EV rides offer fast, low-emission commutes across Coimbatore.';
}

let cachedWeather = null;
let cachedAt = 0;

export async function getCoimbatoreWeather({ forceRefresh = false, lat = 11.0168, lng = 76.9558 } = {}) {
  const tenMinutesMs = 10 * 60 * 1000;
  if (!forceRefresh && cachedWeather && Date.now() - cachedAt < tenMinutesMs) {
    return cachedWeather;
  }

  try {
    const url = `${env.openMeteoBaseUrl}?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!resp.ok) throw new Error(`Open-Meteo HTTP ${resp.status}`);
    const data = await resp.json();
    const cur = data.current || {};
    const mapped = mapWeatherCode(cur.weather_code);
    const weather = {
      source: 'live',
      city: 'Coimbatore',
      latitude: lat,
      longitude: lng,
      temperatureC: cur.temperature_2m ?? 28,
      humidityPct: cur.relative_humidity_2m ?? 60,
      windSpeedKmh: cur.wind_speed_10m ?? 10,
      weatherCode: cur.weather_code ?? 0,
      condition: mapped.label,
      emoji: mapped.emoji,
      category: mapped.category,
      updatedAt: new Date().toISOString(),
      isFallback: false,
      statusMessage: 'Live data from Open-Meteo',
    };
    weather.recommendation = buildWeatherRecommendation(weather);
    cachedWeather = weather;
    cachedAt = Date.now();
    return weather;
  } catch (err) {
    const fallback = {
      source: 'fallback',
      city: 'Coimbatore',
      latitude: lat,
      longitude: lng,
      temperatureC: 29,
      humidityPct: 62,
      windSpeedKmh: 11,
      weatherCode: 2,
      condition: 'Partly Cloudy',
      emoji: '⛅',
      category: 'cloudy',
      updatedAt: new Date().toISOString(),
      isFallback: true,
      statusMessage: `Fallback data shown (Open-Meteo unavailable: ${err.message})`,
    };
    fallback.recommendation = buildWeatherRecommendation(fallback);
    return fallback;
  }
}
