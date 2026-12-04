import { useEffect, useRef, useState } from 'react';
import { Marker } from 'react-leaflet';
import { AnimatePresence, motion } from 'framer-motion';
import SectionHeader from '../components/ui/SectionHeader';
import Reveal from '../components/ui/Reveal';
import SpotSelect from '../components/ui/SpotSelect';
import ErrorBoundary from '../components/ui/ErrorBoundary';
import Icon from '../components/ui/Icon';
import { EmptyState, Notice } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import MapBase, { ClickHandler, FlyTo, pickIcon } from '../components/map/MapBase';
import { POLLUTION_TYPES, SEVERITY, typeLabel } from '../data/pollution';
import { SURF_SPOTS, getSpotById } from '../data/spots';
import { useData } from '../services/DataContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { compressImage } from '../services/image';
import { brew } from '../services/coffee';
import { nearestSpot, formatCoords } from '../utils/geo';
import { formatDate, toLocalInput } from '../utils/format';

const MAX_PHOTOS = 4;
const emptyForm = () => ({ types: [], severity: 2, description: '', observedAt: toLocalInput(), photos: [], locMode: 'spot', spotId: SURF_SPOTS[0].id, picked: null });

function validate(f, location) {
  const e = {};
  if (!f.types.length) e.types = 'Select at least one pollution type.';
  if (!location) e.location = 'Set where you observed the pollution.';
  if (!f.observedAt) e.observedAt = 'Date and time are required.';
  else if (new Date(f.observedAt) > new Date(Date.now() + 5 * 60e3)) e.observedAt = 'The observation date cannot be in the future.';
  if (f.description.length > 1000) e.description = 'Keep the description under 1000 characters.';
  return e;
}

export default function Report() {
  const toast = useToast();
  const { reports, addReport, deleteReport } = useData();
  const geo = useGeolocation();
  const [f, setF] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();
  const set = (patch) => setF((x) => ({ ...x, ...patch }));

  // "Report pollution here" from the spots map
  useEffect(() => {
    const h = (e) => set({ locMode: 'spot', spotId: e.detail.spotId });
    window.addEventListener('ow:report-at', h);
    return () => window.removeEventListener('ow:report-at', h);
  }, []);

  const location =
    f.locMode === 'spot' ? (() => { const s = getSpotById(f.spotId); return s ? { lat: s.lat, lng: s.lng } : null; })()
    : f.locMode === 'gps' ? (geo.coords ? { lat: geo.coords.lat, lng: geo.coords.lng } : null)
    : f.picked;

  const near = location ? nearestSpot(location, SURF_SPOTS) : null;

  const toggleType = (id) =>
    setF((x) => ({ ...x, types: x.types.includes(id) ? x.types.filter((t) => t !== id) : [...x.types, id] }));

  const addFiles = async (files) => {
    const list = Array.from(files || []).slice(0, MAX_PHOTOS - f.photos.length);
    if (!list.length) { if (f.photos.length >= MAX_PHOTOS) toast(`Maximum ${MAX_PHOTOS} photos per report.`, 'error'); return; }
    setPhotoBusy(true);
    const results = await brew(Promise.allSettled(list.map((file) => compressImage(file))), { compact: true, quiet: true, message: 'Compressing your photos…' });
    const ok = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    results.filter((r) => r.status === 'rejected').forEach((r) => toast(r.reason.message, 'error'));
    setF((x) => ({ ...x, photos: [...x.photos, ...ok].slice(0, MAX_PHOTOS) }));
    setPhotoBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(f, location);
    setErrors(errs);
    if (Object.keys(errs).length) { toast('Please fix the highlighted fields.', 'error'); return; }
    setBusy(true);
    try {
      await brew(addReport({
        types: f.types, severity: f.severity, description: f.description.trim(),
        observedAt: new Date(f.observedAt).toISOString(),
        location: { ...location, source: f.locMode, accuracy: f.locMode === 'gps' ? geo.coords?.accuracy ?? null : null },
        spotId: near && near.distance <= 5 ? near.spot.id : null,
        spotName: near && near.distance <= 5 ? near.spot.name : 'Unlisted location',
        photos: f.photos,
      }), { message: 'Sending your report…', success: 'Report recorded, thank you ☕', error: 'Oops! The coffee spilled: report not saved.' });
      toast('Thank you! Your report has been recorded.');
      setF(emptyForm()); setErrors({});
    } catch (err) {
      toast(err.message || 'Could not save the report.', 'error');
    } finally { setBusy(false); }
  };

  return (
    <section id="report" className="section">
      <div className="container">
        <SectionHeader
          eyebrow="Ocean Pollution Reporting"
          title="Seen pollution? Report it in 30 seconds"
          lead="Every report adds a data point to the map and dashboard. Photos, pollution type, location and time help identify recurring problems and alert the right authorities."
        />
        <div className="report">
          <Reveal as="form" className="card report__form" onSubmit={onSubmit} noValidate>
            <fieldset className="field">
              <legend className="field__label">Type of pollution *</legend>
              <div className="chip-group">
                {POLLUTION_TYPES.map((t) => (
                  <button type="button" key={t.id} className="chip" aria-pressed={f.types.includes(t.id)} onClick={() => toggleType(t.id)}>
                    <span aria-hidden="true">{t.icon}</span>{t.label}
                  </button>
                ))}
              </div>
              {errors.types && <span className="field__error">{errors.types}</span>}
            </fieldset>

            <fieldset className="field">
              <legend className="field__label">Severity</legend>
              <div className="severity">
                {SEVERITY.map((s) => (
                  <label key={s.value} className={`severity__opt ${f.severity === s.value ? 'is-on' : ''}`}>
                    <input type="radio" name="severity" value={s.value} checked={f.severity === s.value} onChange={() => set({ severity: s.value })} className="sr-only" />
                    <span className="severity__bars">{[1, 2, 3].map((b) => <i key={b} className={b <= s.value ? 'on' : ''} />)}</span>
                    <strong>{s.label}</strong>
                    <span className="small muted">{s.hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="field">
              <span className="field__label">Location *</span>
              <div className="tabs" role="tablist">
                <button type="button" role="tab" className="tab" aria-selected={f.locMode === 'spot'} onClick={() => set({ locMode: 'spot' })}>Surf spot</button>
                <button type="button" role="tab" className="tab" aria-selected={f.locMode === 'map'} onClick={() => set({ locMode: 'map' })}>Pick on map</button>
                <button type="button" role="tab" className="tab" aria-selected={f.locMode === 'gps'} onClick={() => { set({ locMode: 'gps' }); if (!geo.coords) geo.locate(); }}>My location</button>
              </div>
              {f.locMode === 'spot' && <SpotSelect value={f.spotId} onChange={(id) => id && set({ spotId: id })} id="report-spot" label="Nearest surf spot" />}
              {f.locMode === 'map' && (
                <div className="report__picker">
                  <ErrorBoundary>
                    <MapBase center={f.picked ? [f.picked.lat, f.picked.lng] : [43.48, -1.56]} zoom={f.picked ? 12 : 8}>
                      <ClickHandler onClick={(ll) => set({ picked: { lat: ll.lat, lng: ll.lng } })} />
                      {f.picked && <Marker position={[f.picked.lat, f.picked.lng]} icon={pickIcon} />}
                    </MapBase>
                  </ErrorBoundary>
                  <span className="field__hint">Click on the map to drop a pin where you saw the pollution.</span>
                </div>
              )}
              {f.locMode === 'gps' && (
                <div className="row">
                  <button type="button" className="btn btn--ghost btn--sm" onClick={geo.locate} disabled={geo.status === 'loading'}>{geo.status === 'loading' ? 'Locating…' : <><Icon name="refresh" size={16} /> Refresh location</>}</button>
                  {geo.error && <span className="field__error">{geo.error}</span>}
                </div>
              )}
              {location && (
                <span className="field__hint">
                  <Icon name="pin" size={14} /> {formatCoords(location.lat, location.lng)}{near && ` · ${near.distance < 0.1 ? 'at' : `${near.distance.toFixed(1)} km from`} ${near.spot.name}`}
                </span>
              )}
              {errors.location && <span className="field__error">{errors.location}</span>}
            </div>

            <div className="grid grid--2">
              <label className="field">
                <span className="field__label">Date &amp; time observed *</span>
                <input type="datetime-local" className="input" value={f.observedAt} max={toLocalInput()} onChange={(e) => set({ observedAt: e.target.value })} />
                {errors.observedAt && <span className="field__error">{errors.observedAt}</span>}
              </label>
              <div className="field">
                <span className="field__label">Photos ({f.photos.length}/{MAX_PHOTOS})</span>
                <label
                  className={`dropzone ${dragOver ? 'is-over' : ''}`}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
                >
                  <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} disabled={f.photos.length >= MAX_PHOTOS} />
                  <Icon name="camera" size={20} /> {photoBusy ? 'Processing…' : 'Drop photos or tap to upload'}
                </label>
              </div>
            </div>

            {f.photos.length > 0 && (
              <div className="thumbs">
                {f.photos.map((p, i) => (
                  <div key={i} className="thumb">
                    <img src={p.dataUrl} alt={`Upload ${i + 1}: ${p.name}`} />
                    <button type="button" className="thumb__x" aria-label="Remove photo" onClick={() => set({ photos: f.photos.filter((_, j) => j !== i) })}>×</button>
                  </div>
                ))}
              </div>
            )}

            <label className="field">
              <span className="field__label">Description</span>
              <textarea className="textarea" rows={3} maxLength={1000} value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder="What did you see? Smell, colour, extent, possible source…" />
              <span className="field__hint">{f.description.length}/1000</span>
              {errors.description && <span className="field__error">{errors.description}</span>}
            </label>

            <button type="submit" className="btn btn--lg" disabled={busy || photoBusy}>{busy ? 'Submitting…' : 'Submit report'}</button>
          </Reveal>

          <Reveal className="card report__recent" delay={0.1}>
            <div className="card__title"><span className="icon-chip"><Icon name="flag" size={18} /></span> Your recent reports</div>
            {reports.length === 0 ? (
              <EmptyState icon="flag" title="No reports yet">Your submitted observations will appear here, on the map and in the dashboard.</EmptyState>
            ) : (
              <ul className="history">
                <AnimatePresence initial={false}>
                  {reports.slice(0, 8).map((r) => (
                    <motion.li key={r.id} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} className="history__item">
                      {r.photos?.[0] ? <img className="history__thumb" src={r.photos[0].dataUrl} alt="" /> : <div className="history__thumb history__thumb--empty"><Icon name="wave" size={22} /></div>}
                      <div className="history__body">
                        <strong>{r.types.map(typeLabel).join(', ')}</strong>
                        <span className="small muted">{r.spotName} · {formatDate(r.observedAt)}</span>
                        <span className="small">Severity: {SEVERITY.find((s) => s.value === r.severity)?.label} {r.photos?.length ? `· ${r.photos.length} photo(s)` : ''} {r.synced ? '· synced' : '· stored locally'}</span>
                        {r.description && <span className="small muted">{r.description}</span>}
                      </div>
                      <button className="icon-btn" aria-label="Delete report" onClick={() => { if (confirm('Delete this report permanently?')) deleteReport(r.id); }}><Icon name="trash" size={17} /></button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
            <div style={{ marginTop: '1rem' }}>
              <Notice icon="alert">If pollution poses an immediate danger (oil spill, chemical leak), leave the water and contact local emergency services first.</Notice>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
