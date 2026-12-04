import { TRANSLATIONS, pickLang } from './translations';

/** Same bands as the module's suspicionTheme.js: ≤36 human, ≤62 mixed, above = AI-like. */
export const suspicionTone = (score) => (score <= 36 ? 'human' : score <= 62 ? 'mixed' : 'ai');

/** AI-suspicion gauge (port of the BYTE_DETECTIVE SuspicionMeter). */
export default function SuspicionMeter({ score, label, lastDelta = null, compact = false, language = 'en' }) {
  const t = TRANSLATIONS[pickLang(language)];
  const tone = suspicionTone(score);
  return (
    <div className={`smeter smeter--${tone} ${compact ? 'smeter--compact' : ''}`}>
      <div className="smeter__head">
        <span className="smeter__title">{t.suspicionLabel}</span>
        {label && <span className="smeter__label">{label}</span>}
        <span className="smeter__value mono">
          {typeof lastDelta === 'number' && lastDelta !== 0 && (
            <small className={lastDelta > 0 ? 'is-up' : 'is-down'}>{lastDelta > 0 ? `+${lastDelta}%` : `${lastDelta}%`}</small>
          )}
          {score}%
        </span>
      </div>
      <div className="smeter__track" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-label={t.suspicionLabel}>
        <span style={{ width: `${Math.max(4, Math.min(100, score))}%` }} />
      </div>
      {!compact && (
        <div className="smeter__scale"><span>{t.organicLabel}</span><span>{t.neutralLabel}</span><span>{t.syntheticLabel}</span></div>
      )}
    </div>
  );
}
