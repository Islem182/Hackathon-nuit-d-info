import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { kvGet, kvSet } from './db';
import { fetchCommunity, pushRecord, isBackendConfigured } from './backend';
import { uid } from '../utils/format';

/**
 * App-wide store for community-collected data: surf sessions and
 * pollution reports. Persisted in IndexedDB; synced to the backend
 * when one is configured.
 */
const DataContext = createContext(null);

const LEGACY_KEYS = { sessions: 'sessions', reports: 'reports', active: 'activeSession' };
const LEGACY_OWNER = 'legacyDataOwner';
// each account keeps its own on-device data
const keysFor = (userId) => (userId
  ? { sessions: `u:${userId}:sessions`, reports: `u:${userId}:reports`, active: `u:${userId}:activeSession` }
  : LEGACY_KEYS);

/** Loads this account's data; data saved before accounts existed goes to the first account that signs in. */
async function loadData(userId, KEYS) {
  const [s, r, a] = await Promise.all([kvGet(KEYS.sessions, null), kvGet(KEYS.reports, null), kvGet(KEYS.active, null)]);
  if (!userId || s !== null || r !== null || (await kvGet(LEGACY_OWNER, null))) return [s || [], r || [], a];
  const [ls, lr, la] = await Promise.all([kvGet(LEGACY_KEYS.sessions, []), kvGet(LEGACY_KEYS.reports, []), kvGet(LEGACY_KEYS.active, null)]);
  await kvSet(LEGACY_OWNER, userId);
  if (!ls.length && !lr.length && !la) return [[], [], null];
  await Promise.all([kvSet(KEYS.sessions, ls), kvSet(KEYS.reports, lr), kvSet(KEYS.active, la)]);
  return [ls, lr, la];
}

export function DataProvider({ children, userId = null }) {
  const KEYS = useMemo(() => keysFor(userId), [userId]);
  const [sessions, setSessions] = useState([]);
  const [reports, setReports] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    loadData(userId, KEYS)
      .then(([s, r, a]) => {
        if (!alive) return;
        setSessions(Array.isArray(s) ? s : []);
        setReports(Array.isArray(r) ? r : []);
        setActiveSession(a);
        setStatus('ready');
      })
      .catch((e) => { if (alive) { setError(e); setStatus('error'); } });
    return () => { alive = false; };
  }, [userId, KEYS]);

  const persist = useCallback(async (key, value) => {
    try { await kvSet(key, value); setError(null); }
    catch (e) { setError(e); throw e; }
  }, []);

  // --- backend sync ---------------------------------------------------
  // Records are saved on the device first, then uploaded. Anything that could
  // not be sent (offline at the beach, server down) is retried later.
  const inFlight = useRef(new Set());
  const [syncTick, setSyncTick] = useState(0);
  const latest = useRef({ sessions, reports });
  latest.current = { sessions, reports };

  const trySync = useCallback(async (collection, record, setter) => {
    if (!isBackendConfigured || inFlight.current.has(record.id)) return false;
    inFlight.current.add(record.id);
    try {
      const { synced } = await pushRecord(collection, record);
      if (!synced) return false;
      setter((list) => list.map((x) => (x.id === record.id ? { ...x, synced: true } : x)));
      setSyncTick((t) => t + 1); // persisted by the effect below
      return true;
    } catch (e) {
      console.warn(`[sync] ${collection} upload failed, kept locally and will retry`, e);
      return false;
    } finally {
      inFlight.current.delete(record.id);
    }
  }, []);

  // write the "synced" flags to storage once React has applied them
  useEffect(() => {
    if (!syncTick) return;
    Promise.all([kvSet(KEYS.sessions, latest.current.sessions), kvSet(KEYS.reports, latest.current.reports)]).catch(() => {});
  }, [syncTick, KEYS]);

  const syncPending = useCallback(async () => {
    if (!isBackendConfigured || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    const { sessions: s, reports: r } = latest.current;
    for (const rec of s.filter((x) => x.synced === false)) await trySync('sessions', rec, setSessions);
    for (const rec of r.filter((x) => x.synced === false)) await trySync('reports', rec, setReports);
  }, [trySync]);

  const pendingCount = sessions.filter((x) => x.synced === false).length + reports.filter((x) => x.synced === false).length;

  // --- data from every surfer (for the dashboard and the spot indicators) ---
  const [community, setCommunity] = useState({ sessions: [], reports: [] });
  const [serverOnline, setServerOnline] = useState(null); // null = not checked yet
  const refreshCommunity = useCallback(async () => {
    if (!isBackendConfigured) return;
    try {
      const data = await fetchCommunity();
      if (data) setCommunity(data);
      setServerOnline(true);
    } catch {
      setServerOnline(false);
    }
  }, []);

  useEffect(() => {
    if (status !== 'ready' || !isBackendConfigured) return;
    refreshCommunity();
    const t = setInterval(refreshCommunity, 120000);
    return () => clearInterval(t);
  }, [status, refreshCommunity]);

  // refresh once uploads have gone through
  useEffect(() => { if (syncTick) refreshCommunity(); }, [syncTick, refreshCommunity]);

  // local records first (they hold the photos), then everything else from the server
  const merge = (local, remote) => {
    const ids = new Set(local.map((x) => x.id));
    return [...local, ...remote.filter((x) => !ids.has(x.id))];
  };
  const allSessions = useMemo(() => merge(sessions, community.sessions), [sessions, community.sessions]);
  const allReports = useMemo(() => merge(reports, community.reports), [reports, community.reports]);

  // retry: when data is loaded, when the network comes back, and every minute while something is pending
  useEffect(() => {
    if (status !== 'ready' || !isBackendConfigured) return;
    syncPending();
    const onOnline = () => syncPending();
    window.addEventListener('online', onOnline);
    const timer = pendingCount ? setInterval(syncPending, 60000) : null;
    return () => { window.removeEventListener('online', onOnline); if (timer) clearInterval(timer); };
  }, [status, pendingCount > 0, syncPending]);

  // --- sessions -----------------------------------------------------
  const startSession = useCallback(async ({ spot, location, conditions }) => {
    const s = {
      id: uid(), startedAt: new Date().toISOString(),
      spotId: spot?.id ?? null, spotName: spot?.name ?? 'Custom location',
      location: location || (spot ? { lat: spot.lat, lng: spot.lng } : null),
      conditionsAtStart: conditions || null,
    };
    setActiveSession(s);
    await persist(KEYS.active, s);
    return s;
  }, [persist, KEYS]);

  const finishSession = useCallback(async ({ notes = '', rating = null } = {}) => {
    if (!activeSession) return null;
    const endedAt = new Date().toISOString();
    const done = {
      ...activeSession, endedAt, notes: notes.trim(), rating,
      durationMs: new Date(endedAt) - new Date(activeSession.startedAt), synced: false,
    };
    const next = [done, ...sessions];
    setSessions(next);
    setActiveSession(null);
    await Promise.all([persist(KEYS.sessions, next), persist(KEYS.active, null)]);
    trySync('sessions', done, setSessions);
    return done;
  }, [activeSession, sessions, persist, trySync, KEYS]);

  const cancelSession = useCallback(async () => {
    setActiveSession(null);
    await persist(KEYS.active, null);
  }, [persist, KEYS]);

  const deleteSession = useCallback(async (id) => {
    const next = sessions.filter((s) => s.id !== id);
    setSessions(next);
    await persist(KEYS.sessions, next);
  }, [sessions, persist, KEYS]);

  // --- reports ------------------------------------------------------
  const addReport = useCallback(async (input) => {
    const r = { id: uid(), createdAt: new Date().toISOString(), synced: false, ...input };
    const next = [r, ...reports];
    setReports(next);
    await persist(KEYS.reports, next);
    trySync('reports', r, setReports);
    return r;
  }, [reports, persist, trySync, KEYS]);

  const deleteReport = useCallback(async (id) => {
    const next = reports.filter((r) => r.id !== id);
    setReports(next);
    await persist(KEYS.reports, next);
  }, [reports, persist, KEYS]);

  const value = useMemo(() => ({
    status, error, sessions, reports, activeSession, pendingCount, syncPending,
    allSessions, allReports, serverOnline,
    startSession, finishSession, cancelSession, deleteSession, addReport, deleteReport,
  }), [status, error, sessions, reports, activeSession, pendingCount, syncPending, allSessions, allReports, serverOnline, startSession, finishSession, cancelSession, deleteSession, addReport, deleteReport]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>');
  return ctx;
}
