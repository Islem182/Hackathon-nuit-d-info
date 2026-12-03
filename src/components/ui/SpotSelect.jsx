import { SURF_SPOTS } from '../../data/spots';

export default function SpotSelect({ value, onChange, id = 'spot-select', label = 'Surf spot', allowNone = false }) {
  return (
    <label className="field" htmlFor={id}>
      <span className="field__label">{label}</span>
      <select id={id} className="select" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        {allowNone && <option value="">— Choose on map / my location —</option>}
        {SURF_SPOTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </label>
  );
}
