import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import SectionHeader from '../components/ui/SectionHeader';
import Reveal from '../components/ui/Reveal';
import SpotSelect from '../components/ui/SpotSelect';
import Icon from '../components/ui/Icon';
import { EmptyState, Loading, Notice } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { useData } from '../services/DataContext';
import { useSelectedSpot } from '../services/SpotContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { getMarine, getWeather } from '../services/openMeteo';
import { SURF_SPOTS, getSpotById } from '../data/spots';
import { nearestSpot, formatCoords } from '../utils/geo';
import { formatDate, formatDuration, fmt } from '../utils/format';
import { brew } from '../services/coffee';

/** Snapshot of live conditions at session start (best effort). */
async function snapshotConditions(loc) {
  const [w, m] = await Promise.allSettled([getWeather(loc), getMarine(loc)]);
  const wc = w.status === 'fulfilled' ? w.value.current : {};
  const mc = m.status === 'fulfilled' ? m.value.current : {};
  if (!wc && !mc) return null;
  return {
    waveHeight: mc?.wave_height ?? null, swellPeriod: mc?.swell_wave_period ?? null,
    windSpeed: wc?.wind_speed_10m ?? null, airTemp: wc?.temperature_2m ?? null, waterTemp: mc?.sea_surface_temperature ?? null,
    source: 'Open-Meteo',
  };
}

function LiveTimer({ since }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return <span className="timer mono">{formatDuration(now - new Date(since).getTime())}</span>;
}

function Stars({ value, onChange }) {
  return (
    <div className="stars" role="radiogroup" aria-label="Session rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} role="radio" aria-checked={value === n} className={n <= (value || 0) ? 'is-on' : ''} onClick={() => onChange(value === n ? null : n)} aria-label={`${n} star${n > 1 ? 's' : ''}`}>★</button>
      ))}
    </div>
  );
}

export default function Sessions() {
  const toast = useToast();
  const { status, sessions, activeSession, startSession, finishSession, cancelSession, deleteSession } = useData();
  const { spotId: globalSpot } = useSelectedSpot();
  const [spotId, setSpotId] = useState(globalSpot);
  const [mode, setMode] = useState('spot');
  const geo = useGeolocation();
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => { setSpotId(globalSpot); }, [globalSpot]);

  const geoNearest = geo.coords ? nearestSpot(geo.coords, SURF_SPOTS) : null;

  const onStart = async () => {
    setBusy(true);
    try {
      let spot = null, location = null;
      if (mode === 'spot') { spot = getSpotById(spotId); location = { lat: spot.lat, lng: spot.lng }; }
      else {
        if (!geo.coords) throw new Error('Get your location first.');
        location = { lat: geo.coords.lat, lng: geo.coords.lng };
        if (geoNearest && geoNearest.distance <= 3) spot = geoNearest.spot;
      }
      await brew(async () => {
        const conditions = await Promise.race([snapshotConditions(location), new Promise((r) => setTimeout(() => r(null), 6000))]);
        await startSession({ spot, location, conditions });
      }, { message: 'Reading the ocean before you paddle out…', success: 'Session started, enjoy the waves 🏄' });
      toast('Session started — enjoy the waves!');
    } catch (e) { toast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const onFinish = async () => {
    setBusy(true);
    try {
      const s = await brew(finishSession({ notes, rating }), { message: 'Saving your session…', success: 'Session saved ☕' });
      setNotes(''); setRating(null);
      toast(`Session saved: ${formatDuration(s.durationMs)} at ${s.spotName}`);
    } catch (e) { toast(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const spotsInHistory = useMemo(() => [...new Set(sessions.map((s) => s.spotName))], [sessions]);
  const list = filter === 'all' ? sessions : sessions.filter((s) => s.spotName === filter);
  const totalMs = sessions.reduce((a, s) => a + (s.durationMs || 0), 0);

  return (
    <section id="sessions" className="section section--alt">
      <div className="container">
        <SectionHeader
          eyebrow="Session Tracking"
          title="Log every session, build your surf diary"
          lead="Start the timer when you paddle out and stop it when you're back on the sand. Duration, date, location and the live conditions at start are recorded automatically."
        />
        {status === 'loading' ? <Loading label="Loading your sessions…" /> : (
          <div className="sessions">
            <Reveal className="card session-control">
              <AnimatePresence mode="wait">
                {activeSession ? (
                  <motion.div key="active" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="stack">
                    <div className="row between">
                      <span className="badge badge--accent"><span className="dot pulse" /> In the water</span>
                      <span className="small muted">Started {formatDate(activeSession.startedAt)}</span>
                    </div>
                    <div className="session-orb"><div className="session-orb__wave" /><LiveTimer since={activeSession.startedAt} /></div>
                    <div className="small muted" style={{ textAlign: 'center' }}>
                      <Icon name="pin" size={14} /> {activeSession.spotName}{activeSession.location && ` · ${formatCoords(activeSession.location.lat, activeSession.location.lng)}`}
                    </div>
                    {activeSession.conditionsAtStart && (
                      <div className="row small muted" style={{ justifyContent: 'center' }}>
                        <span className="row" style={{ gap: '.3rem' }}><Icon name="swell" size={15} /> {fmt(activeSession.conditionsAtStart.waveHeight, 1, ' m')}</span>
                        <span className="row" style={{ gap: '.3rem' }}><Icon name="wind" size={15} /> {fmt(activeSession.conditionsAtStart.windSpeed, 0, ' km/h')}</span>
                        <span className="row" style={{ gap: '.3rem' }}><Icon name="thermometer" size={15} /> water {fmt(activeSession.conditionsAtStart.waterTemp, 1, '°C')}</span>
                      </div>
                    )}
                    <label className="field"><span className="field__label">How was it?</span><Stars value={rating} onChange={setRating} /></label>
                    <label className="field">
                      <span className="field__label">Notes (optional)</span>
                      <textarea className="textarea" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Board, crowd, water clarity, anything you noticed…" />
                    </label>
                    <div className="row">
                      <button className="btn" onClick={onFinish} disabled={busy}>{busy ? 'Saving…' : <><Icon name="stop" size={16} /> Finish session</>}</button>
                      <button className="btn btn--danger btn--sm" onClick={() => { if (confirm('Discard this session without saving?')) cancelSession(); }} disabled={busy}>Discard</button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="idle" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="stack">
                    <div className="card__title"><span className="icon-chip"><Icon name="board" size={18} /></span> Start a new session</div>
                    <div className="tabs" role="tablist">
                      <button role="tab" className="tab" aria-selected={mode === 'spot'} onClick={() => setMode('spot')}>Choose a spot</button>
                      <button role="tab" className="tab" aria-selected={mode === 'gps'} onClick={() => setMode('gps')}>Use my location</button>
                    </div>
                    {mode === 'spot' ? (
                      <SpotSelect value={spotId} onChange={(id) => id && setSpotId(id)} id="session-spot" />
                    ) : (
                      <div className="stack" style={{ gap: '.5rem' }}>
                        <button className="btn btn--ghost btn--sm" onClick={geo.locate} disabled={geo.status === 'loading'}>
                          {geo.status === 'loading' ? 'Locating…' : geo.coords ? <><Icon name="refresh" size={16} /> Update location</> : <><Icon name="pin" size={16} /> Get my location</>}
                        </button>
                        {geo.error && <span className="field__error">{geo.error}</span>}
                        {geo.coords && (
                          <span className="small muted">
                            {formatCoords(geo.coords.lat, geo.coords.lng)} (±{Math.round(geo.coords.accuracy)} m)
                            {geoNearest && ` · nearest listed spot: ${geoNearest.spot.name} (${geoNearest.distance.toFixed(1)} km)`}
                          </span>
                        )}
                      </div>
                    )}
                    <button className="btn btn--lg" onClick={onStart} disabled={busy || (mode === 'gps' && !geo.coords)}>
                      {busy ? 'Starting…' : <><Icon name="play" size={18} /> Start session</>}
                    </button>
                    <p className="small muted">Your session keeps running even if you close the page.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </Reveal>

            <Reveal className="card session-history" delay={0.1}>
              <div className="row between" style={{ marginBottom: '1rem' }}>
                <div>
                  <div className="card__title" style={{ margin: 0 }}><span className="icon-chip"><Icon name="clock" size={18} /></span> Session history</div>
                  <span className="small muted">{sessions.length} sessions · {formatDuration(totalMs)} in the water</span>
                </div>
                {spotsInHistory.length > 1 && (
                  <select className="select" style={{ width: 'auto' }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by spot">
                    <option value="all">All spots</option>
                    {spotsInHistory.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                )}
              </div>
              {list.length === 0 ? (
                <EmptyState icon="board" title="No sessions yet">Start your first session to begin building your history.</EmptyState>
              ) : (
                <ul className="history">
                  <AnimatePresence initial={false}>
                    {list.map((s) => (
                      <motion.li key={s.id} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} className="history__item">
                        <div className="history__dur mono">{formatDuration(s.durationMs)}</div>
                        <div className="history__body">
                          <strong>{s.spotName}</strong>
                          <span className="small muted">{formatDate(s.startedAt)}{s.rating ? ` · ${'★'.repeat(s.rating)}` : ''}</span>
                          {s.conditionsAtStart && <span className="small muted">Waves {fmt(s.conditionsAtStart.waveHeight, 1, ' m')} · wind {fmt(s.conditionsAtStart.windSpeed, 0, ' km/h')}</span>}
                          {s.notes && <span className="small">{s.notes}</span>}
                        </div>
                        <button className="icon-btn" aria-label="Delete session" onClick={() => { if (confirm('Delete this session permanently?')) deleteSession(s.id); }}><Icon name="trash" size={17} /></button>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </Reveal>
          </div>
        )}
        <div style={{ marginTop: '1rem' }}>
          <Notice icon="lock">Sessions are saved on this device first, then sent to the Ocean Watch server. No network at the beach? They are sent automatically later.</Notice>
        </div>
      </div>
    </section>
  );
}
