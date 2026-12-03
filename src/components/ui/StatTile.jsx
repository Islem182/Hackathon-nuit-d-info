import { useCountUp } from '../../hooks/useCountUp';
import Icon from './Icon';

export default function StatTile({ label, value, digits = 0, unit = '', icon, sub }) {
  const v = useCountUp(typeof value === 'number' ? value : 0);
  return (
    <div className="card stat">
      <div className="row between">
        <span className="card__label">{label}</span>
        {icon && <span className="icon-chip"><Icon name={icon} size={17} /></span>}
      </div>
      <div className="stat__value mono">
        {typeof value === 'number' ? v.toFixed(digits) : value ?? '—'}
        {unit && <span className="stat__unit">{unit}</span>}
      </div>
      {sub && <div className="small muted">{sub}</div>}
    </div>
  );
}
