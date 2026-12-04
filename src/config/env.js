/**
 * Centralised access to environment configuration.
 * Values come from Vite env variables (see .env.example).
 */
const env = import.meta.env;
const clean = (v) => (typeof v === 'string' ? v.trim().replace(/\/$/, '') : '');

export const config = {
  openMeteo: {
    forecastUrl: clean(env.VITE_OPEN_METEO_FORECAST_URL) || 'https://api.open-meteo.com/v1/forecast',
    marineUrl: clean(env.VITE_OPEN_METEO_MARINE_URL) || 'https://marine-api.open-meteo.com/v1/marine',
  },
  // Both default to the backend shipped in /server, reached on the same origin under /api
  // (Vite proxies /api in development; `npm start` serves site + API together).
  // Set VITE_SURFRIDER_API_URL="off" to keep data on the device only.
  waterQuality: {
    url: clean(env.VITE_WATER_QUALITY_API_URL) || '/api',
    key: clean(env.VITE_WATER_QUALITY_API_KEY),
  },
  // Accounts + AI human check live on the Ocean Watch server (session cookie, same origin).
  auth: {
    url: clean(env.VITE_AUTH_API_URL) || '/api',
  },
  backend: {
    url: clean(env.VITE_SURFRIDER_API_URL) === 'off' ? '' : clean(env.VITE_SURFRIDER_API_URL) || '/api',
    key: clean(env.VITE_SURFRIDER_API_KEY),
  },
};

export const isWaterQualityConfigured = Boolean(config.waterQuality.url);
export const isBackendConfigured = Boolean(config.backend.url);
