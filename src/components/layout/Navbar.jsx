import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { useScrollTo } from './SmoothScroll';
import { useData } from '../../services/DataContext';
import { useAuth } from '../../services/AuthContext';

const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

/** Signed-in user + sign out (desktop). */
function AccountMenu() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  if (!user) return null;
  return (
    <div className="nav__account" ref={ref}>
      <button type="button" className="nav__avatar" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="nav__initials" aria-hidden="true">{initials(user.name)}</span>
        <span className="nav__account-name">{user.name.split(' ')[0]}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="nav__menu" role="menu" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
            <div className="nav__menu-user"><strong>{user.name}</strong><span>{user.email}</span></div>
            <button type="button" role="menuitem" className="btn btn--sm btn--ghost" onClick={signOut}>Sign out</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const NAV_ITEMS = [
  { id: 'conditions', label: 'Conditions' },
  { id: 'spots', label: 'Surf Spots' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'report', label: 'Report' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'mission', label: 'Mission' },
];

export default function Navbar() {
  const scrollTo = useScrollTo();
  const { activeSession } = useData();
  const { user, signOut } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' }
    );
    NAV_ITEMS.forEach(({ id }) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => { window.removeEventListener('scroll', onScroll); io.disconnect(); };
  }, []);

  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; }, [open]);

  const go = (id) => { setOpen(false); scrollTo(id); };

  return (
    <header className={`nav ${scrolled ? 'nav--scrolled' : ''}`}>
      <motion.div className="nav__progress" style={{ scaleX: progress }} />
      <div className="container nav__inner">
        <a href="#home" className="nav__brand" onClick={(e) => { e.preventDefault(); go('home'); }}>
          <svg viewBox="0 0 64 64" width="34" height="34" aria-hidden="true"><rect width="64" height="64" rx="16" fill="var(--sky)" /><path d="M10 40c7-9 15-9 22 0s15 9 22 0" fill="none" stroke="var(--navy)" strokeWidth="5" strokeLinecap="round" /><path d="M10 28c7-9 15-9 22 0s15 9 22 0" fill="none" stroke="var(--navy)" strokeWidth="3" strokeLinecap="round" opacity=".55" /></svg>
          <span>Ocean<b>Watch</b></span>
        </a>
        <nav className="nav__links" aria-label="Main">
          {NAV_ITEMS.map((n) => (
            <a key={n.id} href={`#${n.id}`} className={active === n.id ? 'is-active' : ''} onClick={(e) => { e.preventDefault(); go(n.id); }}>
              {n.label}
              {n.id === 'sessions' && activeSession && <span className="nav__live pulse" title="Session in progress" />}
            </a>
          ))}
        </nav>
        <button className="btn btn--sm nav__cta" onClick={() => go('report')}>Report pollution</button>
        <AccountMenu />
        <button className="nav__burger" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span /><span /><span />
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav className="nav__mobile" aria-label="Mobile" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            {NAV_ITEMS.map((n, i) => (
              <motion.a key={n.id} href={`#${n.id}`} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} onClick={(e) => { e.preventDefault(); go(n.id); }}>
                {n.label}
              </motion.a>
            ))}
            <button className="btn" onClick={() => go('report')}>Report pollution</button>
            {user && (
              <div className="nav__mobile-account">
                <span>Signed in as <strong>{user.name}</strong> · {user.email}</span>
                <button className="btn btn--ghost" onClick={() => { setOpen(false); signOut(); }}>Sign out</button>
              </div>
            )}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
