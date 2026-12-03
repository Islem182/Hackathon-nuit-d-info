import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { useScrollTo } from './SmoothScroll';
import { useData } from '../../services/DataContext';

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
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
