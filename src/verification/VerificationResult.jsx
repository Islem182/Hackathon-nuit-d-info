import { motion } from 'framer-motion';
import Icon from '../components/ui/Icon';
import { TRANSLATIONS, pickLang } from './translations';
import { DetectiveEmblem } from './DetectiveBadge';
import { suspicionTone } from './SuspicionMeter';

/**
 * Detective BYTE's verdict (port of the module's VerdictPage) plus the access decision
 * returned by the server: passed → session opened, failed → access refused.
 */
export default function VerificationResult({ language = 'en', session, result, kind, onContinue, onRetry, onBack }) {
  const t = TRANSLATIONS[pickLang(language)];
  const verdict = session.verdict;
  const tone = suspicionTone(verdict.score);
  const badge = t.verdictBadges[verdict.verdictCode] || t.verdictBadges.mixed;

  return (
    <motion.div className="vresult" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}>
      <div className={`vresult__banner ${result.passed ? 'is-pass' : 'is-fail'}`} role={result.passed ? 'status' : 'alert'}>
        <span className="vresult__banner-icon"><Icon name={result.passed ? 'check' : 'lock'} size={22} /></span>
        <div>
          <strong>{result.passed ? t.passedTitle : t.failedTitle}</strong>
          <p>{result.passed ? (kind === 'signup' ? t.passedSignup : t.passedSignin) : t.failedText}</p>
        </div>
      </div>

      <div className="vresult__head">
        <div className="stack" style={{ gap: '.6rem' }}>
          <span className={`vresult__badge vresult__badge--${tone}`}>{badge}</span>
          <h2 className="vresult__headline">{verdict.headline}</h2>
        </div>
        <div className="vresult__score">
          <strong className="mono">{verdict.score}%</strong>
          <small>{t.suspicionLabel}</small>
        </div>
      </div>

      <p className="vresult__summary">{verdict.summary}</p>

      {verdict.observations?.length > 0 && (
        <div className="stack" style={{ gap: '.6rem' }}>
          <h3 className="vresult__subhead">{t.keyObservations}</h3>
          <ul className="vresult__list">
            {verdict.observations.slice(0, 4).map((obs, i) => <li key={i}>{obs}</li>)}
          </ul>
        </div>
      )}

      <p className="vresult__disclaimer">
        {verdict.disclaimer} {t.thresholdNote(result.maxScore)}
        {result.engine && <> · {t.engineLabel}: {result.engine}</>}
      </p>

      <div className="row vresult__actions">
        <span className="vresult__emblem"><DetectiveEmblem size={30} /></span>
        {result.passed ? (
          <button type="button" className="btn" onClick={onContinue}>{t.continueButton} <Icon name="arrowRight" size={18} /></button>
        ) : (
          <>
            <button type="button" className="btn" onClick={onRetry}><Icon name="refresh" size={18} /> {t.tryAgainButton}</button>
            <button type="button" className="btn btn--ghost" onClick={onBack}>{t.backButton}</button>
          </>
        )}
      </div>
    </motion.div>
  );
}
