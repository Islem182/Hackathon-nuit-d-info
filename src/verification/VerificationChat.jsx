import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import mascot from './assets/detective-byte.webp';
import { TRANSLATIONS, pickLang } from './translations';
import { DetectiveAvatar, DetectiveEmblem } from './DetectiveBadge';
import SuspicionMeter from './SuspicionMeter';

/**
 * The BYTE / DETECTIVE interrogation (port of the module's InterrogationPage):
 * live progress, AI-suspicion meter, conversation, reactive mascot and answer composer.
 * Every message comes from the server; nothing here is simulated.
 */
export default function VerificationChat({ language = 'en', session, onSubmitAnswer, onCancel, isSubmitting, error }) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef(null);
  const textareaRef = useRef(null);
  const t = TRANSLATIONS[pickLang(language)];

  const lastHistory = session.suspicionHistory?.length > 1 ? session.suspicionHistory[session.suspicionHistory.length - 1] : null;
  const isTyping = !isSubmitting && draft.trim().length > 0;
  const mascotState = isSubmitting ? 'waiting' : isTyping ? 'thinking' : 'idle';
  const progressPercent = Math.min(100, Math.round((session.questionNumber / session.maxQuestions) * 100));

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [session.messages.length, isSubmitting]);

  useEffect(() => {
    if (!isSubmitting) textareaRef.current?.focus({ preventScroll: true });
  }, [isSubmitting, session.questionNumber]);

  const handleSend = (e) => {
    e?.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || isSubmitting) return;
    onSubmitAnswer(cleaned);
    setDraft('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  return (
    <div className="vchat">
      <header className="vchat__head">
        <div className="row between">
          <div className="vchat__brand">
            <DetectiveEmblem size={34} />
            <div>
              <strong>BYTE <span>/</span> DETECTIVE</strong>
              <small>{t.title}</small>
            </div>
          </div>
          <button type="button" className="btn btn--sm btn--ghost" onClick={onCancel}>{t.restartButton}</button>
        </div>

        <div className="vchat__stats">
          <div className="vchat__stat">
            <div className="row between small">
              <span className="vchat__stat-label">{t.progressLabel}</span>
              <span className="mono vchat__stat-value">{t.questionLabel} {session.questionNumber} / {session.minQuestions}–{session.maxQuestions}</span>
            </div>
            <div className="vchat__progress"><span style={{ width: `${progressPercent}%` }} /></div>
          </div>
          <div className="vchat__stat">
            <SuspicionMeter language={language} score={session.suspicionScore} label={session.suspicionLabel} lastDelta={lastHistory?.delta ?? null} compact />
          </div>
        </div>
      </header>

      <div className="vchat__messages" ref={scrollRef} aria-live="polite">
        <AnimatePresence initial={false}>
          {session.messages.map((msg) =>
            msg.role === 'detective' ? (
              <motion.div key={msg.id} className="vchat__msg vchat__msg--byte" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                <DetectiveAvatar />
                <div className="vchat__bubble">
                  {msg.reaction && <p className="vchat__reaction">{msg.reaction}</p>}
                  {msg.question && <p className="vchat__question">{msg.question}</p>}
                </div>
              </motion.div>
            ) : (
              <motion.div key={msg.id} className="vchat__msg vchat__msg--you" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                <div className="vchat__bubble">{msg.content}</div>
              </motion.div>
            )
          )}
        </AnimatePresence>
        {isSubmitting && (
          <div className="vchat__msg vchat__msg--byte">
            <DetectiveAvatar />
            <div className="vchat__bubble vchat__bubble--typing">
              <span className="vchat__dots"><i /><i /><i /></span>
              <span className="small">{t.waitingBubble}</span>
            </div>
          </div>
        )}
      </div>

      <form className="vchat__composer" onSubmit={handleSend}>
        {error && <div className="vchat__error" role="alert">{error}</div>}

        <div className="vchat__mascot-row">
          <div className={`vchat__mascot vchat__mascot--${mascotState}`}>
            <img src={mascot} alt="Detective BYTE" draggable="false" />
          </div>
          <div className={`vchat__speech vchat__speech--${mascotState}`}>
            {mascotState === 'thinking' && (<><span aria-hidden="true">💭</span><span>{t.mascotThinking}</span><span className="vchat__dots"><i /><i /><i /></span></>)}
            {mascotState === 'waiting' && (<><span className="vchat__spin" /><span>{t.mascotWaiting}</span></>)}
            {mascotState === 'idle' && <span>{t.mascotIdle}</span>}
          </div>
          {session.engine && <span className="badge vchat__engine" title={t.engineLabel}>{session.engine}</span>}
        </div>

        <div className="vchat__input-row">
          <textarea
            ref={textareaRef}
            className="textarea vchat__input"
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSubmitting}
            maxLength={2500}
            placeholder={t.inputPlaceholder}
            aria-label={t.inputPlaceholder}
          />
          <button type="submit" className="btn" disabled={isSubmitting || !draft.trim()}>
            {isSubmitting ? t.sendingButton : t.sendButton}
          </button>
        </div>
      </form>
    </div>
  );
}
