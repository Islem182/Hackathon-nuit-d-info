/**
 * Ocean Watch — data-collection backend (Node.js 18+, zero dependencies).
 *
 * Receives the sessions and pollution reports sent by the web app
 * (src/services/backend.js) and stores them in JSON files.
 *
 *   npm run dev      -> started automatically by Vite (API on http://localhost:8787, proxied as /api)
 *   npm start        -> builds the site and serves site + API on one port (production)
 *
 * Environment variables (all optional):
 *   PORT=8787
 *   API_KEY=...               # if set, POST requests need "Authorization: Bearer <API_KEY>"
 *   CORS_ORIGIN=*             # allowed origin(s), comma-separated
 *   DATA_DIR=server/data      # where the JSON files are written
 *
 * Endpoints (also reachable under /api/...):
 *   GET  /health
 *   GET  /sites/nearest?lat=&lng=&radius_km=5   official bathing-water classification (data.gouv.fr)
 *   POST /sessions            body: a finished session (see DataContext.finishSession)
 *   POST /reports             body: a pollution report (see DataContext.addReport)
 *   GET  /sessions            all sessions
 *   GET  /reports             all reports (photos removed; add ?photos=1 to include them)
 *   GET  /stats               aggregated figures for Surfrider analysts
 *   /auth/* + /verification/health   accounts and the AI human check (see server/auth.js)
 *
 * Sessions, reports and stats need a signed-in user (session cookie) or, when API_KEY is set,
 * "Authorization: Bearer <API_KEY>" (for analysts' scripts).
 *
 * POSTs are idempotent on `id`: the app can safely retry after a network error.
 */
import './env.js';
import { createServer } from 'node:http';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { createAuth } from './auth.js';

const PORT = Number(process.env.PORT) || 8787;
const API_KEY = (process.env.API_KEY || '').trim();
const ORIGINS = (process.env.CORS_ORIGIN || '*').split(',').map((s) => s.trim()).filter(Boolean);
const DATA_DIR = resolve(process.env.DATA_DIR || 'server/data');
const MAX_BODY = 12 * 1024 * 1024; // reports may carry up to 4 compressed photos
const DIST_DIR = resolve(process.env.DIST_DIR || 'dist'); // built website, served when present
// Official dataset: « Qualité des sites de baignade » (Ministère de la Santé, published on data.gouv.fr)
const QSB_DATASET_API = process.env.QSB_DATASET_API || 'https://www.data.gouv.fr/api/1/datasets/qualite-des-sites-de-baignade-1/';
const QSB_CSV_URL = process.env.QSB_CSV_URL || ''; // optional direct CSV link (skips the dataset lookup)
const QSB_MAX_AGE = 30 * 24 * 3600e3; // refresh the local copy every 30 days

/* ---------- storage: one JSON file per collection, atomic writes ---------- */

const cache = new Map();
const queues = new Map();

async function load(name) {
  if (cache.has(name)) return cache.get(name);
  const file = join(DATA_DIR, `${name}.json`);
  let list = [];
  if (existsSync(file)) {
    try { list = JSON.parse(await readFile(file, 'utf8')); } catch { list = []; }
  }
  cache.set(name, Array.isArray(list) ? list : []);
  return cache.get(name);
}

function save(name) {
  // writes are chained so two requests never write the same file at once
  const prev = queues.get(name) || Promise.resolve();
  const next = prev.then(async () => {
    const file = join(DATA_DIR, `${name}.json`);
    const tmp = `${file}.tmp`;
    await writeFile(tmp, JSON.stringify(cache.get(name)));
    await rename(tmp, file);
  });
  queues.set(name, next.catch(() => {}));
  return next;
}

/* ---------- validation ---------- */

const isIso = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const isCoord = (loc) => loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && Math.abs(loc.lat) <= 90 && Math.abs(loc.lng) <= 180;
const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 100;

function validateSession(s) {
  const e = [];
  if (!isId(s.id)) e.push('id');
  if (!isIso(s.startedAt)) e.push('startedAt');
  if (!isIso(s.endedAt)) e.push('endedAt');
  if (!Number.isFinite(s.durationMs) || s.durationMs < 0 || s.durationMs > 24 * 3600e3) e.push('durationMs');
  if (s.location != null && !isCoord(s.location)) e.push('location');
  if (s.rating != null && !(Number.isInteger(s.rating) && s.rating >= 1 && s.rating <= 5)) e.push('rating');
  return e;
}

function validateReport(r) {
  const e = [];
  if (!isId(r.id)) e.push('id');
  if (!Array.isArray(r.types) || !r.types.length || !r.types.every((t) => typeof t === 'string')) e.push('types');
  if (!isIso(r.observedAt)) e.push('observedAt');
  if (!isCoord(r.location)) e.push('location');
  if (r.description != null && (typeof r.description !== 'string' || r.description.length > 1000)) e.push('description');
  if (r.photos != null && (!Array.isArray(r.photos) || r.photos.length > 4)) e.push('photos');
  return e;
}

const COLLECTIONS = { sessions: validateSession, reports: validateReport };

/* ---------- official bathing-water quality (downloaded automatically) ---------- */

const strip = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const firstLine = text.slice(0, text.indexOf('\n') > 0 ? text.indexOf('\n') : text.length);
  const delim = [';', ',', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const header = (rows.shift() || []).map(strip);
  return rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

function classify(raw) {
  const q = strip(raw);
  if (!q) return null;
  if (q.includes('insuff') || q.includes('mauvais') || q.includes('poor')) return 'poor';
  if (q.includes('excel')) return 'excellent';
  if (q.includes('suffis') || q.includes('sufficient')) return 'sufficient';
  if (q.includes('bon') || q.includes('good')) return 'good';
  return raw;
}

const num = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const pick = (row, ...keys) => { for (const k of keys) if (row[k] != null && row[k] !== '') return row[k]; return null; };

function toSites(rows) {
  return rows.map((r, i) => {
    const lat = num(pick(r, 'latitude', 'lat', 'y'));
    const lng = num(pick(r, 'longitude', 'lng', 'lon', 'long', 'x'));
    return {
      id: String(pick(r, 'id_site', 'code_site', 'id') ?? i),
      name: pick(r, 'nom_site', 'site', 'nom') || 'Site de baignade',
      commune: pick(r, 'libelle_geographique', 'commune', 'nom_commune') || '',
      lat, lng,
      waterType: pick(r, 'type_eau_norm', 'type_eau') || '',
      classification: classify(pick(r, 'qualite', 'classement', 'quality')),
      status: pick(r, 'statut_donnees') || '',
    };
  }).filter((x) => x.lat != null && x.lng != null && Math.abs(x.lat) <= 90 && Math.abs(x.lng) <= 180);
}

let sites = null;
let sitesError = null;
let sitesLoading = null;

async function downloadSites() {
  let csvUrl = QSB_CSV_URL;
  if (!csvUrl) {
    const meta = await (await fetch(QSB_DATASET_API, { signal: AbortSignal.timeout(20000) })).json();
    const res = (meta.resources || []).find((r) => strip(r.format) === 'csv' || /\.csv($|\?)/i.test(r.url || ''));
    if (!res) throw new Error('No CSV resource found in the official dataset');
    csvUrl = res.latest || res.url;
  }
  const resp = await fetch(csvUrl, { signal: AbortSignal.timeout(60000) });
  if (!resp.ok) throw new Error(`Dataset download failed (HTTP ${resp.status})`);
  const list = toSites(parseCsv(await resp.text()));
  if (!list.length) throw new Error('The official dataset could not be read');
  return list;
}

function loadSites() {
  if (sitesLoading) return sitesLoading;
  sitesLoading = (async () => {
    const file = join(DATA_DIR, 'official-sites.json');
    let cached = null;
    if (existsSync(file)) {
      try { cached = JSON.parse(await readFile(file, 'utf8')); } catch { cached = null; }
    }
    if (cached?.sites?.length) sites = cached.sites;
    const fresh = cached && Date.now() - new Date(cached.fetchedAt).getTime() < QSB_MAX_AGE;
    if (fresh) return;
    try {
      const list = await downloadSites();
      sites = list;
      sitesError = null;
      await writeFile(file, JSON.stringify({ fetchedAt: new Date().toISOString(), sites: list }));
      console.log(`Official bathing-water data: ${list.length} sites loaded`);
    } catch (err) {
      sitesError = err;
      console.warn(`Official bathing-water data unavailable: ${err.message}${sites ? ' (using the saved copy)' : ''}`);
    }
  })().finally(() => { sitesLoading = null; });
  return sitesLoading;
}

function distanceKm(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

async function nearestSite(url) {
  const lat = num(url.searchParams.get('lat'));
  const lng = num(url.searchParams.get('lng'));
  const radius = Math.min(num(url.searchParams.get('radius_km')) ?? 5, 50);
  if (lat == null || lng == null) return [400, { message: 'lat and lng are required' }];
  if (!sites) await loadSites();
  if (!sites) return [503, { message: 'Official water-quality data is not available yet. Try again in a minute.', reason: sitesError?.message }];
  let best = null;
  for (const s of sites) {
    const d = distanceKm({ lat, lng }, s);
    if (d <= radius && (!best || d < best.d)) best = { s, d };
  }
  if (!best) return [200, null];
  const { s, d } = best;
  return [200, {
    site: { id: s.id, name: s.commune ? `${s.name} (${s.commune})` : s.name, lat: s.lat, lng: s.lng },
    distanceKm: Math.round(d * 10) / 10,
    sampledAt: null,
    classification: s.classification,
    source: 'Official seasonal classification · Ministère de la Santé (data.gouv.fr)',
  }];
}

/* ---------- static website (production) ---------- */

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.txt': 'text/plain', '.md': 'text/markdown',
};

async function serveStatic(req, res, pathname) {
  if (!existsSync(DIST_DIR)) return false;
  let file = normalize(join(DIST_DIR, decodeURIComponent(pathname)));
  if (!file.startsWith(DIST_DIR)) return false;
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
  } catch {
    file = join(DIST_DIR, 'index.html'); // single-page app fallback
  }
  if (!existsSync(file)) return false;
  const headers = { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' };
  if (file.includes(`${join(DIST_DIR, 'assets')}`)) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end(), true;
  createReadStream(file).pipe(res);
  return true;
}

/* ---------- http helpers ---------- */

function cors(req, res) {
  const origin = req.headers.origin;
  const allowed = ORIGINS.includes('*') ? '*' : ORIGINS.includes(origin) ? origin : null;
  if (allowed) res.setHeader('Access-Control-Allow-Origin', allowed);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '600');
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try { resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null')); }
      catch { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

const authorized = (req) => !API_KEY || req.headers.authorization === `Bearer ${API_KEY}`;
const hasApiKey = (req) => Boolean(API_KEY) && req.headers.authorization === `Bearer ${API_KEY}`;

/* ---------- stats ---------- */

async function stats() {
  const sessions = await load('sessions');
  const reports = await load('reports');
  const byType = {};
  for (const r of reports) for (const t of r.types) byType[t] = (byType[t] || 0) + 1;
  const bySpot = {};
  for (const r of reports) {
    const k = r.spotName || 'Unlisted location';
    bySpot[k] = (bySpot[k] || 0) + 1;
  }
  const month = (iso) => iso.slice(0, 7);
  const sessionsByMonth = {};
  for (const s of sessions) {
    const m = month(s.startedAt);
    sessionsByMonth[m] = sessionsByMonth[m] || { sessions: 0, hours: 0 };
    sessionsByMonth[m].sessions++;
    sessionsByMonth[m].hours += s.durationMs / 3600e3;
  }
  // EU bathing-water monitoring is only mandatory during the summer season (~June–September)
  const offSeason = sessions.filter((s) => { const m = new Date(s.startedAt).getUTCMonth() + 1; return m < 6 || m > 9; });
  return {
    generatedAt: new Date().toISOString(),
    sessions: sessions.length,
    hoursInWater: Math.round((sessions.reduce((a, s) => a + s.durationMs, 0) / 3600e3) * 10) / 10,
    offSeasonSessions: offSeason.length,
    reports: reports.length,
    reportsWithPhotos: reports.filter((r) => r.photos?.length).length,
    reportsByType: byType,
    reportsBySpot: bySpot,
    sessionsByMonth,
  };
}

/* ---------- server ---------- */

await mkdir(DATA_DIR, { recursive: true });

const auth = createAuth({ load, save, send, readBody });

const server = createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const isApi = /^\/api(\/|$)/.test(url.pathname);
  const name = url.pathname.replace(/^\/api(?=\/|$)/, '').replace(/^\/+|\/+$/g, '');

  try {
    if (req.method === 'GET' && name === 'health') return send(res, 200, { ok: true, time: new Date().toISOString(), officialSites: sites?.length ?? 0 });
    if (await auth.handle(req, res, name)) return;
    if (req.method === 'GET' && name === 'sites/nearest') {
      const [code, body] = await nearestSite(url);
      return send(res, code, body);
    }

    const validate = COLLECTIONS[name];
    if (!validate && name !== 'stats') {
      if (!isApi && (req.method === 'GET' || req.method === 'HEAD') && (await serveStatic(req, res, url.pathname))) return;
      return send(res, 404, { message: 'Not found' });
    }

    // collected data is only for signed-in surfers (or analysts holding the API key)
    const user = await auth.currentUser(req);
    if (!user && !hasApiKey(req)) return send(res, 401, { message: 'Sign in required' });
    if (req.method === 'GET' && name === 'stats') return send(res, 200, await stats());
    if (!validate) return send(res, 405, { message: 'Method not allowed' });

    if (req.method === 'GET') {
      const list = await load(name);
      const withPhotos = url.searchParams.get('photos') === '1';
      const out = name === 'reports' && !withPhotos ? list.map(({ photos, ...r }) => ({ ...r, photoCount: photos?.length || 0 })) : list;
      return send(res, 200, out);
    }

    if (req.method === 'POST') {
      if (!authorized(req)) return send(res, 401, { message: 'Missing or invalid API key' });
      const body = await readBody(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) return send(res, 400, { message: 'Expected a JSON object' });
      const errors = validate(body);
      if (errors.length) return send(res, 422, { message: `Invalid fields: ${errors.join(', ')}`, fields: errors });

      const list = await load(name);
      const i = list.findIndex((x) => x.id === body.id);
      if (i >= 0 && user && list[i].userId && list[i].userId !== user.id) return send(res, 403, { message: 'This record belongs to another account' });
      // the author comes from the session, never from the request body
      const record = { ...body, userId: user ? user.id : (i >= 0 ? list[i].userId ?? null : null), synced: true, receivedAt: new Date().toISOString() };
      if (i >= 0) {
        list[i] = { ...list[i], ...record }; // retry or update: no duplicate
        await save(name);
        return send(res, 200, { id: body.id, status: 'updated' });
      }
      list.push(record);
      await save(name);
      return send(res, 201, { id: body.id, status: 'created' });
    }

    return send(res, 405, { message: 'Method not allowed' });
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    if (err.retryAfter) res.setHeader('Retry-After', String(err.retryAfter));
    return send(res, status, { message: status === 500 ? 'Server error' : err.message, ...(err.fields ? { fields: err.fields } : {}) });
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`Ocean Watch backend already running on port ${PORT}.`);
    process.exit(0);
  }
  throw err;
});

server.listen(PORT, () => {
  console.log(`Ocean Watch backend on http://localhost:${PORT}${existsSync(DIST_DIR) ? ' (website + API)' : ' (API)'}`);
  console.log(`Data stored in ${DATA_DIR}${API_KEY ? ' · API key required for POST' : ''}`);
  loadSites(); // download the official bathing-water data in the background
});
