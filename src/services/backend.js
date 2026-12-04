/**
 * Optional Surfrider data-collection backend.
 * When VITE_SURFRIDER_API_URL is empty, records stay on-device and are
 * marked `synced: false` so they can be uploaded once a backend exists.
 */
import { config, isBackendConfigured } from '../config/env';

export { isBackendConfigured };
import { fetchJson } from './http';
import { notifyUnauthorized } from './auth';

// the collected data needs a signed-in account: a 401 means the session expired
const signedIn = (p) => p.catch((err) => { if (err?.status === 401) notifyUnauthorized(); throw err; });

export const BACKEND_STATUS = isBackendConfigured ? 'connected' : 'local-only';

function headers() {
  const h = { 'Content-Type': 'application/json' };
  if (config.backend.key) h.Authorization = `Bearer ${config.backend.key}`;
  return h;
}

/** Records from every surfer, as stored on the server (report photos are left out). */
export async function fetchCommunity({ signal } = {}) {
  if (!isBackendConfigured) return null;
  const [sessions, reports] = await signedIn(Promise.all([
    fetchJson(`${config.backend.url}/sessions`, { signal, timeout: 15000 }),
    fetchJson(`${config.backend.url}/reports`, { signal, timeout: 15000 }),
  ]));
  return { sessions: Array.isArray(sessions) ? sessions : [], reports: Array.isArray(reports) ? reports : [] };
}

export async function pushRecord(collection, record) {
  if (!isBackendConfigured) return { synced: false };
  await signedIn(fetchJson(`${config.backend.url}/${collection}`, { method: 'POST', headers: headers(), body: JSON.stringify(record), timeout: 20000 }));
  return { synced: true };
}
