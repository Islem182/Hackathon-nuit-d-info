/**
 * Optional Surfrider data-collection backend.
 * When VITE_SURFRIDER_API_URL is empty, records stay on-device and are
 * marked `synced: false` so they can be uploaded once a backend exists.
 */
import { config, isBackendConfigured } from '../config/env';
import { fetchJson } from './http';

export const BACKEND_STATUS = isBackendConfigured ? 'connected' : 'local-only';

export async function pushRecord(collection, record) {
  if (!isBackendConfigured) return { synced: false };
  const headers = { 'Content-Type': 'application/json' };
  if (config.backend.key) headers.Authorization = `Bearer ${config.backend.key}`;
  await fetchJson(`${config.backend.url}/${collection}`, { method: 'POST', headers, body: JSON.stringify(record), timeout: 20000 });
  return { synced: true };
}
