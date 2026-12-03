import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { kvGet, kvSet } from './db';
import { pushRecord } from './backend';
import { uid } from '../utils/format';

/**
 * App-wide store for community-collected data: surf sessions and
 * pollution reports. Persisted in IndexedDB; synced to the backend
 * when one is configured.
 */
const DataContext = createContext(null);

const KEYS = { sessions: 'sessions', reports: 'reports', active: 'activeSession' };

export function DataProvider({ children }) {
  const [sessions, setSessions] = useState([]);
  const [reports, setReports] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.all([kvGet(KEYS.sessions, []), kvGet(KEYS.reports, []), kvGet(KEYS.active, null)])
      .then(([s, r, a]) => {
        if (!alive) return;
        setSessions(Array.isArray(s) ? s : []);
        setReports(Array.isArray(r) ? r : []);
        setActiveSession(a);
        setStatus('ready');
      })
      .catch((e) => { if (alive) { setError(e); setStatus('error'); } });
    return () => { alive = false; };
  }, []);

  const persist = useCallback(async (key, value) => {
    try { await kvSet(key, value); setError(null); }
    catch (e) { setError(e); throw e; }
  }, []);

  const trySync = useCallback(async (collection, record, setter, key) => {
    try {
      const { synced } = await pushRecord(collection, record);
      if (!synced) return;
      setter((list) => {
        const next = list.map((x) => (x.id === record.id ? { ...x, synced: true } : x));
        persist(key, next).catch(() => {});
        return next;
      });
    } catch (e) {
      console.warn(`[sync] ${collection} upload failed, kept locally`, e);
    }
  }, [persist]);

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
  }, [persist]);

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
    trySync('sessions', done, setSessions, KEYS.sessions);
    return done;
  }, [activeSession, sessions, persist, trySync]);

  const cancelSession = useCallback(async () => {
    setActiveSession(null);
    await persist(KEYS.active, null);
  }, [persist]);

  const deleteSession = useCallback(async (id) => {
    const next = sessions.filter((s) => s.id !== id);
    setSessions(next);
    await persist(KEYS.sessions, next);
  }, [sessions, persist]);

  // --- reports ------------------------------------------------------
  const addReport = useCallback(async (input) => {
    const r = { id: uid(), createdAt: new Date().toISOString(), synced: false, ...input };
    const next = [r, ...reports];
    setReports(next);
    await persist(KEYS.reports, next);
    trySync('reports', r, setReports, KEYS.reports);
    return r;
  }, [reports, persist, trySync]);

  const deleteReport = useCallback(async (id) => {
    const next = reports.filter((r) => r.id !== id);
    setReports(next);
    await persist(KEYS.reports, next);
  }, [reports, persist]);

  const value = useMemo(() => ({
    status, error, sessions, reports, activeSession,
    startSession, finishSession, cancelSession, deleteSession, addReport, deleteReport,
  }), [status, error, sessions, reports, activeSession, startSession, finishSession, cancelSession, deleteSession, addReport, deleteReport]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>');
  return ctx;
}
