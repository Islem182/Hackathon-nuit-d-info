import { useMemo } from 'react';
import { useAsync } from './useAsync';
import { brew } from '../services/coffee';
import { getMarine, getWeather, zipHourly, findTideExtremes, rateConditions, parseOffshore } from '../services/openMeteo';

/** Live weather + marine data for a spot, merged and derived. */
export function useSurfConditions(spot) {
  const res = useAsync(
    async (signal) => {
      const [weather, marine] = await brew(
        Promise.allSettled([getWeather(spot, { signal }), getMarine(spot, { signal })]),
        { compact: true, quiet: true, message: 'Checking the swell…' }
      );
      if (weather.status === 'rejected' && marine.status === 'rejected') throw weather.reason;
      return {
        weather: weather.status === 'fulfilled' ? weather.value : null,
        marine: marine.status === 'fulfilled' ? marine.value : null,
        weatherError: weather.status === 'rejected' ? weather.reason : null,
        marineError: marine.status === 'rejected' ? marine.reason : null,
      };
    },
    [spot?.id],
    { enabled: Boolean(spot) }
  );

  const derived = useMemo(() => {
    if (!res.data) return null;
    const { weather, marine } = res.data;
    const now = Date.now();
    const marineRows = zipHourly(marine?.hourly, ['wave_height', 'swell_wave_height', 'swell_wave_period', 'sea_level_height_msl']);
    const weatherRows = zipHourly(weather?.hourly, ['temperature_2m', 'precipitation', 'wind_speed_10m', 'wind_direction_10m']);
    const upcoming = (rows) => rows.filter((r) => new Date(r.time).getTime() >= now - 3600e3).slice(0, 48);
    const tides = findTideExtremes(marineRows, now).slice(0, 4);
    const hasTide = marineRows.some((r) => r.sea_level_height_msl != null);
    // rainfall over the last 48 h — runoff risk indicator for surfer health
    const rain48 = weatherRows
      .filter((r) => { const t = new Date(r.time).getTime(); return t <= now && t >= now - 48 * 3600e3; })
      .reduce((s, r) => s + (r.precipitation || 0), 0);
    const c = marine?.current || {};
    const w = weather?.current || {};
    const rating = rateConditions({
      waveHeight: c.wave_height, swellPeriod: c.swell_wave_period,
      windSpeed: w.wind_speed_10m, windDir: w.wind_direction_10m, offshoreDir: parseOffshore(spot?.bestWind),
    });
    return {
      current: { ...w, ...c },
      marineHourly: upcoming(marineRows),
      weatherHourly: upcoming(weatherRows),
      tides,
      hasTide,
      rain48: weather ? rain48 : null,
      rating,
      units: { ...(weather?.current_units || {}), ...(marine?.current_units || {}) },
      daily: weather?.daily || null,
    };
  }, [res.data, spot?.bestWind]);

  return { ...res, derived };
}
