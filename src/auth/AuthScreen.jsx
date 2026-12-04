import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Icon from '../components/ui/Icon';
import { Loading } from '../components/ui/States';
import { useAuth } from '../services/AuthContext';
import { answerChallenge, cancelChallenge, getChallenge, signIn, signUp } from '../services/auth';
import { brew } from '../services/coffee';
import { navigate, usePathname } from '../utils/route';
import VerificationChat from '../verification/VerificationChat';
import VerificationResult from '../verification/VerificationResult';
import { TRANSLATIONS, pickLang } from '../verification/translations';
import '../styles/auth.css';

const STORE_KEY = 'oceanwatch:challenge'; // resume the human check after a reload (this tab only)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ease = [0.2, 0.8, 0.2, 1];

/** Same rules as the server (server/auth.js), checked here for instant feedback. */
function validate(mode, f) {
  const e = {};
  if (mode === 'signup') {
    const name = f.name.trim();
    if (name.length < 2) e.name = 'Enter your name (at least 2 characters).';
    else if (name.length > 60) e.name = 'Use at most 60 characters.';
  }
  const email = f.email.trim();
  if (!email) e.email = 'Enter your email address.';
  else if (!EMAIL_RE.test(email)) e.email = 'Enter a valid email address.';
  if (!f.password) e.password = 'Enter your password.';
  else if (mode === 'signup') {
    if (f.password.length < 8) e.password = 'Use at least 8 characters.';
    else if (!/[a-z]/i.test(f.password) || !/\d/.test(f.password)) e.password = 'Use at least one letter and one number.';
    else if (f.password.toLowerCase() === email.toLowerCase()) e.password = 'Your password must differ from your email.';
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match.';
  }
  return e;
}

function passwordChecks(pwd) {
  return [
    { ok: pwd.length >= 8, label: '8+ characters' },
    { ok: /[a-z]/i.test(pwd), label: 'a letter' },
    { ok: /\d/.test(pwd), label: 'a number' },
  ];
}

const FEATURES = [
  { icon: 'swell', text: 'Live swell, wind, tide and water temperature for your spots' },
  { icon: 'clock', text: 'Log your sessions and keep your surf history' },
  { icon: 'flag', text: 'Report pollution and help Surfrider protect the ocean' },
];

export default function AuthScreen({ serverError, onRetryServer }) {
  const { completeSignIn } = useAuth();
  const path = usePathname();
  const mode = path === '/signup' ? 'signup' : 'signin';

  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [showPwd, setShowPwd] = useState(false);
  const [language, setLanguage] = useState('en');
  const [starting, setStarting] = useState(false);

  const [step, setStep] = useState('form'); // form | resuming | verify | result
  const [challenge, setChallenge] = useState(null);
  const [session, setSession] = useState(null);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [chatError, setChatError] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const firstField = useRef(null);

  // resume an interrogation in progress (page reloaded)
  useEffect(() => {
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || 'null'); } catch { /* ignore */ }
    if (!saved?.id) return;
    setStep('resuming');
    getChallenge(saved.id)
      .then((data) => {
        setChallenge(data.challenge);
        setSession(data.session);
        setLanguage(saved.language || 'en');
        setStep('verify');
      })
      .catch(() => { sessionStorage.removeItem(STORE_KEY); setStep('form'); });
  }, []);

  useEffect(() => { setErrors({}); setFormError(null); }, [mode]);

  // passed: open the app after a short pause (or immediately on click)
  useEffect(() => {
    if (!result?.passed) return undefined;
    setCountdown(5);
    const timer = setInterval(() => setCountdown((c) => (c > 1 ? c - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [result]);
  useEffect(() => {
    if (countdown === 0 && result?.passed) completeSignIn(result.user);
  }, [countdown, result, completeSignIn]);

  const set = (key) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const errs = validate(mode, form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setStarting(true);
    try {
      const payload = { name: form.name.trim(), email: form.email.trim(), password: form.password, language };
      const data = await brew(mode === 'signup' ? signUp(payload) : signIn(payload), {
        quiet: true,
        message: language === 'fr' ? 'Le Détective BYTE ouvre votre dossier…' : 'Detective BYTE is opening your case file…',
      });
      sessionStorage.setItem(STORE_KEY, JSON.stringify({ id: data.challenge.id, language }));
      setChallenge(data.challenge);
      setSession(data.session);
      setResult(null);
      setChatError(null);
      setForm((f) => ({ ...f, password: '', confirm: '' })); // never keep the password around
      setStep('verify');
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setStarting(false);
    }
  };

  const onAnswer = async (answer) => {
    if (!challenge) return;
    setChatError(null);
    setSubmitting(true);
    try {
      const data = await answerChallenge(challenge.id, answer);
      setSession(data.session);
      if (data.result) {
        sessionStorage.removeItem(STORE_KEY);
        setResult(data.result);
        setStep('result');
      }
    } catch (err) {
      if (err.status === 410 || err.status === 404) {
        sessionStorage.removeItem(STORE_KEY);
        backToForm(err.message);
      } else {
        setChatError(err.message || TRANSLATIONS[pickLang(language)].submitError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  function backToForm(message = null) {
    setStep('form');
    setChallenge(null);
    setSession(null);
    setResult(null);
    setCountdown(null);
    setFormError(message);
    setTimeout(() => firstField.current?.focus(), 50);
  }

  const onCancel = () => {
    if (challenge) cancelChallenge(challenge.id).catch(() => {});
    sessionStorage.removeItem(STORE_KEY);
    backToForm();
  };

  const switchMode = (next) => navigate(next === 'signup' ? '/signup' : '/signin');
  const wide = step === 'verify' || step === 'result';
  const checks = passwordChecks(form.password);

  return (
    <div className={`auth ${wide ? 'auth--wide' : ''}`}>
      <div className="auth__bg" aria-hidden="true">
        <div className="ocean-fallback">
          <div className="ocean-fallback__sun" />
          <div className="ocean-fallback__sea"><div /><div /><div /></div>
        </div>
        <div className="auth__veil" />
      </div>

      <div className="container auth__layout">
        {!wide && (
          <motion.aside className="auth__intro" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, ease }}>
            <a href="/" className="nav__brand auth__brand" onClick={(e) => e.preventDefault()}>
              <svg viewBox="0 0 64 64" width="38" height="38" aria-hidden="true"><rect width="64" height="64" rx="16" fill="var(--sky)" /><path d="M10 40c7-9 15-9 22 0s15 9 22 0" fill="none" stroke="var(--navy)" strokeWidth="5" strokeLinecap="round" /><path d="M10 28c7-9 15-9 22 0s15 9 22 0" fill="none" stroke="var(--navy)" strokeWidth="3" strokeLinecap="round" opacity=".55" /></svg>
              <span>Ocean<b>Watch</b></span>
            </a>
            <span className="section__eyebrow auth__eyebrow"><Icon name="shield" size={14} /> Surfrider Foundation challenge</span>
            <h1 className="auth__title">Ride the waves.<br /><span>Protect the ocean.</span></h1>
            <p className="section__lead">Sign in to check live conditions, log your sessions and report pollution, so every paddle-out helps protect surfers' health.</p>
            <ul className="auth__features">
              {FEATURES.map((f) => <li key={f.icon}><span className="icon-chip"><Icon name={f.icon} size={18} /></span>{f.text}</li>)}
            </ul>
            <div className="auth__human-note">
              <Icon name="shield" size={18} />
              <span>To keep bots out of the community data, every sign-in ends with a short chat with <strong>Detective BYTE</strong>, our AI human check.</span>
            </div>
          </motion.aside>
        )}

        <motion.main className="auth__card card" layout transition={{ layout: { duration: 0.5, ease } }}>
          <AnimatePresence mode="wait">
            {step === 'resuming' && (
              <motion.div key="resuming" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Loading label="Resuming your human check…" />
              </motion.div>
            )}

            {step === 'form' && (
              <motion.div key={`form-${mode}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease }}>
                <div className="tabs auth__tabs" role="tablist" aria-label="Account">
                  <button type="button" role="tab" className="tab" aria-selected={mode === 'signin'} onClick={() => switchMode('signin')}>Sign in</button>
                  <button type="button" role="tab" className="tab" aria-selected={mode === 'signup'} onClick={() => switchMode('signup')}>Sign up</button>
                </div>

                <h2 className="auth__card-title">{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>
                <p className="small muted">{mode === 'signup' ? 'Join the surfers monitoring the ocean.' : 'Sign in to continue to Ocean Watch.'}</p>

                {serverError && (
                  <div className="auth__alert" role="alert">
                    <Icon name="alert" size={18} />
                    <span>{serverError.message}</span>
                    {onRetryServer && <button type="button" className="btn btn--sm btn--ghost" onClick={onRetryServer}>Retry</button>}
                  </div>
                )}
                {formError && <div className="auth__alert" role="alert"><Icon name="alert" size={18} /><span>{formError}</span></div>}

                <form className="stack auth__form" onSubmit={onSubmit} noValidate>
                  {mode === 'signup' && (
                    <div className="field">
                      <label className="field__label" htmlFor="auth-name">Name</label>
                      <input ref={firstField} id="auth-name" className="input" autoComplete="name" value={form.name} onChange={set('name')} aria-invalid={Boolean(errors.name)} maxLength={60} />
                      {errors.name && <span className="field__error">{errors.name}</span>}
                    </div>
                  )}
                  <div className="field">
                    <label className="field__label" htmlFor="auth-email">Email</label>
                    <input ref={mode === 'signin' ? firstField : undefined} id="auth-email" className="input" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={set('email')} aria-invalid={Boolean(errors.email)} maxLength={254} />
                    {errors.email && <span className="field__error">{errors.email}</span>}
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor="auth-password">Password</label>
                    <div className="auth__pwd">
                      <input id="auth-password" className="input" type={showPwd ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} aria-invalid={Boolean(errors.password)} maxLength={128} />
                      <button type="button" className="auth__pwd-toggle" onClick={() => setShowPwd((s) => !s)} aria-label={showPwd ? 'Hide password' : 'Show password'} aria-pressed={showPwd}>
                        {showPwd ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    {mode === 'signup' && (
                      <div className="auth__checks" aria-live="polite">
                        {checks.map((c) => <span key={c.label} className={c.ok ? 'is-ok' : ''}><Icon name={c.ok ? 'check' : 'x'} size={13} /> {c.label}</span>)}
                      </div>
                    )}
                    {errors.password && <span className="field__error">{errors.password}</span>}
                  </div>
                  {mode === 'signup' && (
                    <div className="field">
                      <label className="field__label" htmlFor="auth-confirm">Confirm password</label>
                      <input id="auth-confirm" className="input" type={showPwd ? 'text' : 'password'} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} aria-invalid={Boolean(errors.confirm)} maxLength={128} />
                      {errors.confirm && <span className="field__error">{errors.confirm}</span>}
                    </div>
                  )}

                  <div className="auth__lang">
                    <span className="small muted">Human-check language</span>
                    <div className="tabs" role="group" aria-label="Human-check language">
                      <button type="button" className="tab" aria-selected={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
                      <button type="button" className="tab" aria-selected={language === 'fr'} onClick={() => setLanguage('fr')}>FR</button>
                    </div>
                  </div>

                  <button type="submit" className="btn btn--lg auth__submit" disabled={starting}>
                    {starting ? 'Opening your case file…' : mode === 'signup' ? 'Create account' : 'Sign in'}
                    {!starting && <Icon name="arrowRight" size={18} className="btn__arrow" />}
                  </button>
                </form>

                <p className="small muted auth__switch">
                  {mode === 'signup' ? 'Already have an account? ' : 'New to Ocean Watch? '}
                  <a href={mode === 'signup' ? '/signin' : '/signup'} onClick={(e) => { e.preventDefault(); switchMode(mode === 'signup' ? 'signin' : 'signup'); }}>
                    {mode === 'signup' ? 'Sign in' : 'Create an account'}
                  </a>
                </p>
              </motion.div>
            )}

            {step === 'verify' && session && (
              <motion.div key="verify" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4, ease }}>
                <p className="small muted auth__verify-intro">{TRANSLATIONS[pickLang(language)].subtitle}</p>
                <VerificationChat language={session.language || language} session={session} onSubmitAnswer={onAnswer} onCancel={onCancel} isSubmitting={submitting} error={chatError} />
              </motion.div>
            )}

            {step === 'result' && session && result && (
              <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <VerificationResult
                  language={session.language || language}
                  session={session}
                  result={result}
                  kind={challenge?.kind || mode}
                  onContinue={() => completeSignIn(result.user)}
                  onRetry={() => backToForm()}
                  onBack={() => { backToForm(); switchMode('signin'); }}
                />
                {result.passed && countdown > 0 && <p className="small muted auth__countdown">Opening Ocean Watch in {countdown} s…</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.main>
      </div>
    </div>
  );
}
