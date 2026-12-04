import { useMemo, useState } from 'react';
import { Marker, Tooltip as LTooltip } from 'react-leaflet';
import { AnimatePresence, motion } from 'framer-motion';
import SectionHeader from '../components/ui/SectionHeader';
import Reveal from '../components/ui/Reveal';
import ErrorBoundary from '../components/ui/ErrorBoundary';
import Icon from '../components/ui/Icon';
import { Notice, Loading } from '../components/ui/States';
import MapBase, { spotIcon, reportIcon, FlyTo } from '../components/map/MapBase';
import { SURF_SPOTS } from '../data/spots';
import { REPORT_RADIUS_KM, typeLabel } from '../data/pollution';
import { useData } from '../services/DataContext';
import { useSelectedSpot } from '../services/SpotContext';
import { useScrollTo } from '../components/layout/SmoothScroll';
import { useAsync } from '../hooks/useAsync';
import { getWaterQuality, WATER_QUALITY_STATUS } from '../services/waterQuality';
import { brew } from '../services/coffee';
import { distanceKm } from '../utils/geo';
import { formatDate } from '../utils/format';

const NINETY_DAYS = 90 * 24 * 3600e3;

/** Summarise community reports near each spot (last 90 days). */
function usePollutionBySpot(reports) {
  return useMemo(() => {
    const now = Date.now();
    const map = {};
    for (const s of SURF_SPOTS) {
      const near = reports.filter((r) => r.location && distanceKm(r.location, s) <= REPORT_RADIUS_KM && now - new Date(r.observedAt) <= NINETY_DAYS);
      const types = {};
      near.forEach((r) => r.types.forEach((t) => { types[t] = (types[t] || 0) + 1; }));
      const avgSeverity = near.length ? near.reduce((a, r) => a + (r.severity || 1), 0) / near.length : 0;
      const level = near.length === 0 ? 0 : avgSeverity >= 2.5 || near.length >= 5 ? 3 : avgSeverity >= 1.5 || near.length >= 2 ? 2 : 1;
      map[s.id] = { count: near.length, types, avgSeverity, level, latest: near[0]?.observedAt ?? null };
    }
    return map;
  }, [reports]);
}

const LEVEL_TEXT = ['No recent community reports', 'Low — isolated reports', 'Moderate — repeated reports', 'High — frequent or severe reports'];

function WaterQualityPanel({ spot }) {
  const res = useAsync(
    (signal) => brew(getWaterQuality(spot, { signal }), { compact: true, quiet: true, message: 'Fetching official water quality…' }),
    [spot.id],
    { enabled: WATER_QUALITY_STATUS === 'connected' }
  );
  if (WATER_QUALITY_STATUS !== 'connected') {
    return (
      <Notice icon="plug">
        <strong>Official water quality is turned off</strong> for this build.
      </Notice>
    );
  }
  if (res.status === 'loading') return <Loading label="Fetching water quality…" />;
  if (res.status === 'error') return <Notice icon="alert">Water quality unavailable: {res.error.message}</Notice>;
  const q = res.data;
  if (!q) return <p className="small muted">No monitored bathing site near this spot.</p>;
  return (
    <div className="stack" style={{ gap: '.4rem' }}>
      <div className="row between"><span className="small">{q.siteName}</span><span className="badge badge--accent">{q.classification ?? 'n/a'}</span></div>
      {(q.ecoli != null || q.enterococci != null) && (
        <div className="small muted">E. coli: {q.ecoli ?? '—'} cfu/100 ml · Enterococci: {q.enterococci ?? '—'} cfu/100 ml</div>
      )}
      <div className="small muted">{q.sampledAt ? `Sampled ${formatDate(q.sampledAt)} · ` : ''}{q.source}</div>
      <div className="small muted">Official checks only cover the summer bathing season.</div>
    </div>
  );
}

export default function Spots() {
  const { allReports: reports } = useData();
  const { spotId, setSpotId } = useSelectedSpot();
  const scrollTo = useScrollTo();
  const pollution = usePollutionBySpot(reports);
  const [selected, setSelected] = useState(spotId);
  const spot = SURF_SPOTS.find((s) => s.id === selected) || SURF_SPOTS[0];
  const p = pollution[spot.id];

  const select = (id) => { setSelected(id); setSpotId(id); };
  const reportHere = () => {
    window.dispatchEvent(new CustomEvent('ow:report-at', { detail: { spotId: spot.id } }));
    scrollTo('report');
  };

  return (
    <section id="spots" className="section">
      <div className="container">
        <SectionHeader
          eyebrow="Surf Spots"
          title="Explore the line-up, see what's in the water"
          lead="Tap a spot for break details and pollution indicators. Ring intensity reflects community pollution reports within 5 km over the last 90 days."
        />
        <div className="spots">
          <Reveal className="spots__map card">
            <ErrorBoundary>
              <MapBase center={[spot.lat, spot.lng]} zoom={6}>
                <FlyTo center={[spot.lat, spot.lng]} zoom={selected ? 9 : 6} />
                {SURF_SPOTS.map((s) => (
                  <Marker
                    key={s.id}
                    position={[s.lat, s.lng]}
                    icon={spotIcon({ active: s.id === selected, level: pollution[s.id].level, count: pollution[s.id].count })}
                    eventHandlers={{ click: () => select(s.id) }}
                    keyboard
                    title={s.name}
                  >
                    <LTooltip direction="top" offset={[0, -16]}>{s.name}</LTooltip>
                  </Marker>
                ))}
                {reports.filter((r) => r.location).map((r) => (
                  <Marker key={r.id} position={[r.location.lat, r.location.lng]} icon={reportIcon}>
                    <LTooltip>{r.types.map(typeLabel).join(', ')} · {formatDate(r.observedAt)}</LTooltip>
                  </Marker>
                ))}
              </MapBase>
            </ErrorBoundary>
            <div className="map-legend small">
              <span><i className="lg lg-0" /> None</span><span><i className="lg lg-1" /> Low</span><span><i className="lg lg-2" /> Moderate</span><span><i className="lg lg-3" /> High</span><span><i className="map-report" /> Report</span>
            </div>
          </Reveal>

          <div className="spots__panel">
            <AnimatePresence mode="wait">
              <motion.div key={spot.id} className="card" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.35 }}>
                <span className="card__label">{spot.region}</span>
                <h3 style={{ fontSize: '1.6rem', marginTop: '.3rem' }}>{spot.name}</h3>
                <p className="muted small">{spot.description}</p>
                <dl className="spec">
                  <div><dt>Break</dt><dd>{spot.breakType}</dd></div>
                  <div><dt>Level</dt><dd>{spot.level}</dd></div>
                  <div><dt>Best swell</dt><dd>{spot.bestSwell}</dd></div>
                  <div><dt>Best wind</dt><dd>{spot.bestWind}</dd></div>
                </dl>
                <hr className="divider" />
                <div className="card__title" style={{ marginBottom: '.5rem' }}><span className="icon-chip"><Icon name="microscope" size={18} /></span> Pollution indicators</div>
                <div className="pollution-meter" aria-label={`Community pollution level: ${LEVEL_TEXT[p.level]}`}>
                  {[1, 2, 3].map((l) => <span key={l} className={p.level >= l ? 'is-on' : ''} />)}
                </div>
                <p className="small" style={{ margin: '.5rem 0' }}><strong>{LEVEL_TEXT[p.level]}</strong></p>
                {p.count > 0 ? (
                  <p className="small muted">
                    {p.count} report{p.count > 1 ? 's' : ''} · avg severity {p.avgSeverity.toFixed(1)}/3 · latest {formatDate(p.latest)}<br />
                    {Object.entries(p.types).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${typeLabel(t)} (${n})`).join(', ')}
                  </p>
                ) : (
                  <p className="small muted">Indicators are built from reports submitted by surfers. Seen something? Be the first to report it.</p>
                )}
                <div className="card__label" style={{ margin: '1rem 0 .5rem' }}>Official water quality</div>
                <WaterQualityPanel spot={spot} />
                <div className="row" style={{ marginTop: '1.2rem' }}>
                  <button className="btn btn--sm" onClick={() => { setSpotId(spot.id); scrollTo('conditions'); }}>Live conditions</button>
                  <button className="btn btn--sm btn--ghost" onClick={reportHere}>Report pollution here</button>
                </div>
              </motion.div>
            </AnimatePresence>
            <div className="spot-list">
              {SURF_SPOTS.map((s) => (
                <button key={s.id} className={`spot-chip ${s.id === selected ? 'is-active' : ''}`} onClick={() => select(s.id)}>
                  <span className={`lg lg-${pollution[s.id].level}`} />{s.name.split(' — ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
