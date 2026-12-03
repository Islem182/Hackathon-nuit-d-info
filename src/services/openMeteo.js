/**
 * Live surf conditions from Open-Meteo (https://open-meteo.com) —
 * free, no API key, CC BY 4.0. Marine values are numerical model
 * forecasts, not in-situ measurements, and must not be used for navigation.
 */
import { config } from '../config/env';
import { fetchJson } from './http';

const cache = new Map();
const TTL = 10 * 60 * 1000;

async function cached(key, loader) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const data = await loader();
  cache.set(key, { at: Date.now(), data });
  return data;
}

const qs = (o) => new URLSearchParams(o).toString();

export async function getWeather({ lat, lng }, { signal } = {}) {
  const params = {
    latitude: lat, longitude: lng, timezone: 'auto', forecast_days: 3, wind_speed_unit: 'kmh',
    current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,cloud_cover',
    hourly: 'temperature_2m,precipitation,wind_speed_10m,wind_direction_10m',
    daily: 'precipitation_sum,sunrise,sunset,uv_index_max',
    past_days: 2,
  };
  const url = `${config.openMeteo.forecastUrl}?${qs(params)}`;
  return cached(url, () => fetchJson(url, { signal }));
}

export async function getMarine({ lat, lng }, { signal } = {}) {
  const params = {
    latitude: lat, longitude: lng, timezone: 'auto', forecast_days: 3, cell_selection: 'sea',
    current: 'wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period,sea_surface_temperature,sea_level_height_msl',
    hourly: 'wave_height,swell_wave_height,swell_wave_period,sea_level_height_msl',
  };
  const url = `${config.openMeteo.marineUrl}?${qs(params)}`;
  return cached(url, () => fetchJson(url, { signal }));
}

/** Hourly arrays -> [{ time, ...fields }] */
export function zipHourly(hourly, fields) {
  if (!hourly?.time) return [];
  return hourly.time.map((time, i) => {
    const row = { time };
    fields.forEach((f) => { row[f] = hourly[f]?.[i] ?? null; });
    return row;
  });
}

/**
 * Detect tide turning points (local extrema) in the modelled sea-level series.
 * Returns upcoming highs/lows from `now`.
 */
export function findTideExtremes(rows, now = Date.now()) {
  const out = [];
  for (let i = 1; i < rows.length - 1; i++) {
    const a = rows[i - 1].sea_level_height_msl, b = rows[i].sea_level_height_msl, c = rows[i + 1].sea_level_height_msl;
    if (a == null || b == null || c == null) continue;
    if (b > a && b >= c) out.push({ type: 'High', time: rows[i].time, height: b });
    else if (b < a && b <= c) out.push({ type: 'Low', time: rows[i].time, height: b });
  }
  return out.filter((e) => new Date(e.time).getTime() >= now - 30 * 60 * 1000);
}

/**
 * Transparent, rule-based session rating computed from live values.
 * Not an official forecast — the factors are shown in the UI.
 */
export function rateConditions({ waveHeight, swellPeriod, windSpeed, windDir, offshoreDir }) {
  if (waveHeight == null) return null;
  let score = 0;
  const factors = [];
  if (waveHeight < 0.3) factors.push('Flat or nearly flat');
  else if (waveHeight < 0.8) { score += 1; factors.push('Small waves'); }
  else if (waveHeight <= 2.5) { score += 2; factors.push('Good wave size'); }
  else { score += 1; factors.push('Large surf — experienced surfers'); }
  if (swellPeriod != null) {
    if (swellPeriod >= 10) { score += 2; factors.push(`Long-period swell (${swellPeriod.toFixed(0)} s)`); }
    else if (swellPeriod >= 7) { score += 1; factors.push(`Medium-period swell (${swellPeriod.toFixed(0)} s)`); }
    else factors.push(`Short-period wind swell (${swellPeriod.toFixed(0)} s)`);
  }
  if (windSpeed != null) {
    const offshore = offshoreDir != null && windDir != null && angleDiff(windDir, offshoreDir) <= 50;
    if (windSpeed < 12) { score += 2; factors.push('Light wind'); }
    else if (offshore && windSpeed < 30) { score += 2; factors.push('Offshore wind'); }
    else if (windSpeed < 25) { score += 1; factors.push('Moderate onshore/cross wind'); }
    else factors.push('Strong wind');
  }
  const label = score >= 6 ? 'Epic' : score >= 4 ? 'Good' : score >= 2 ? 'Fair' : 'Poor';
  return { score, max: 6, label, factors };
}

const angleDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

const COMPASS_DEG = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
/** Parse the first direction in strings like "E–SE (offshore)". */
export const parseOffshore = (txt) => {
  const m = /\b(N|NE|E|SE|S|SW|W|NW)\b/.exec(txt || '');
  return m ? COMPASS_DEG[m[1]] : null;
};
