import Icon, { ICON_NAMES } from './Icon';

const renderIcon = (icon, size = 22) => (ICON_NAMES.includes(icon) ? <Icon name={icon} size={size} /> : icon);

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Something went wrong' }) {
  return (
    <div className="state" role="alert">
      <div className="state__icon"><Icon name="alert" size={26} /></div>
      <h4>{title}</h4>
      <p className="small" style={{ maxWidth: 420 }}>{error?.message || String(error || 'Unknown error')}</p>
      {onRetry && <button className="btn btn--sm" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ icon = 'board', title, children, action }) {
  return (
    <div className="state">
      <div className="state__icon">{renderIcon(icon, 26)}</div>
      <h4>{title}</h4>
      {children && <p className="small" style={{ maxWidth: 440 }}>{children}</p>}
      {action}
    </div>
  );
}

export function Notice({ icon = 'info', children }) {
  return (
    <div className="notice">
      <span aria-hidden="true">{renderIcon(icon, 20)}</span>
      <div>{children}</div>
    </div>
  );
}
