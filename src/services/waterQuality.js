/**
 * Official water-quality integration (bathing-water monitoring).
 *
 * NOT CONFIGURED BY DEFAULT. Set VITE_WATER_QUALITY_API_URL and
 * VITE_WATER_QUALITY_API_KEY in `.env.local` to enable it.
 *
 * Expected contract (adapt `normalize` to your provider):
 *   GET {URL}/sites/nearest?lat=..&lng=..&radius_km=5
 *   Header: Authorization: Bearer {KEY}
 *   200 -> {
 *     site: { id, name, lat, lng },
 *     sampledAt: ISO date,
 *     classification: 'excellent' | 'good' | 'sufficient' | 'poor',
 *     ecoli_cfu_100ml?: number, enterococci_cfu_100ml?: number,
 *     source: string
 *   }
 */
import { config, isWaterQualityConfigured } from '../config/env';
import { ApiError, fetchJson } from './http';

export const WATER_QUALITY_STATUS = isWaterQualityConfigured ? 'connected' : 'missing-credentials';

function normalize(raw) {
  if (!raw) return null;
  return {
    siteName: raw.site?.name ?? 'Unknown site',
    sampledAt: raw.sampledAt ?? null,
    classification: raw.classification ?? null,
    ecoli: raw.ecoli_cfu_100ml ?? null,
    enterococci: raw.enterococci_cfu_100ml ?? null,
    source: raw.source ?? 'Configured provider',
  };
}

export async function getWaterQuality({ lat, lng }, { signal } = {}) {
  if (!isWaterQualityConfigured) {
    throw new ApiError('Water-quality API is not configured (VITE_WATER_QUALITY_API_URL).', {
      code: 'missing-credentials',
    });
  }
  const url = `${config.waterQuality.url}/sites/nearest?lat=${lat}&lng=${lng}&radius_km=5`;
  const headers = config.waterQuality.key ? { Authorization: `Bearer ${config.waterQuality.key}` } : {};
  const raw = await fetchJson(url, { signal, headers });
  return normalize(raw);
}
