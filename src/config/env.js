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
  waterQuality: {
    url: clean(env.VITE_WATER_QUALITY_API_URL),
    key: clean(env.VITE_WATER_QUALITY_API_KEY),
  },
  backend: {
    url: clean(env.VITE_SURFRIDER_API_URL),
    key: clean(env.VITE_SURFRIDER_API_KEY),
  },
};

export const isWaterQualityConfigured = Boolean(config.waterQuality.url && config.waterQuality.key);
export const isBackendConfigured = Boolean(config.backend.url);
