import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import ErrorBoundary from '../components/ui/ErrorBoundary';
import Icon from '../components/ui/Icon';
import { useScrollTo } from '../components/layout/SmoothScroll';
import { useData } from '../services/DataContext';
import { useSelectedSpot } from '../services/SpotContext';
import { useSurfConditions } from '../hooks/useSurfConditions';
import { degToCompass } from '../utils/geo';
import { fmt } from '../utils/format';
import { coffee } from '../services/coffee';

const OceanScene = lazy(() => import('../components/three/OceanScene'));

function canRender3D() {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

/** Lightweight animated fallback for devices without WebGL / reduced motion. */
function StaticOcean({ onShown }) {
  useEffect(() => { onShown?.(); }, []);
  return (
    <div className="ocean-fallback" aria-hidden="true">
      <div className="ocean-fallback__sun" />
      <div className="ocean-fallback__sea"><div /><div /><div /></div>
    </div>
  );
}

/** Real current conditions for the selected spot (Open-Meteo). */
function LiveCard({ onOpen }) {
  const { spot } = useSelectedSpot();
  const { status, derived } = useSurfConditions(spot);
  const c = derived?.current || {};
  return (
    <motion.button
      type="button"
      className="hero-live"
      onClick={onOpen}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.8, duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
      aria-label={`Live conditions at ${spot.name}. Open surf conditions`}
    >
      <div className="hero-live__head">
        <span className="live-dot" /> Live · {spot.name.split(' — ')[0]}
        <Icon name="arrowRight" size={16} className="hero-live__go" />
      </div>
      {status === 'loading' && <div className="hero-live__grid"><span className="skeleton" /><span className="skeleton" /><span className="skeleton" /></div>}
      {status === 'error' && <p className="small muted" style={{ margin: 0 }}>Live data unavailable right now.</p>}
      {status === 'success' && (
        <div className="hero-live__grid">
          <div><Icon name="swell" size={18} /><strong className="mono">{fmt(c.wave_height, 1)}<small>m</small></strong><span>{fmt(c.wave_period, 0, ' s')} · {degToCompass(c.wave_direction)}</span></div>
          <div><Icon name="wind" size={18} /><strong className="mono">{fmt(c.wind_speed_10m, 0)}<small>km/h</small></strong><span>from {degToCompass(c.wind_direction_10m)}</span></div>
          <div><Icon name="thermometer" size={18} /><strong className="mono">{fmt(c.sea_surface_temperature, 0)}<small>°C</small></strong><span>water</span></div>
        </div>
      )}
    </motion.button>
  );
}

const HEADLINE = [['Ride', 'the', 'Waves.'], ['Protect', 'the', 'Ocean.']];

export default function Hero() {
  const scrollTo = useScrollTo();
  const { reports, sessions } = useData();
  const [ready, setReady] = useState(false);
  const [use3D] = useState(canRender3D);
  const { scrollY } = useScroll();
  const contentY = useTransform(scrollY, [0, 700], [0, 160]);
  const contentOpacity = useTransform(scrollY, [0, 520], [1, 0]);
  const canvasScale = useTransform(scrollY, [0, 900], [1, 1.08]);

  // Opening screen = our Litha Coffee Surf loader, shown while the 3D ocean really prepares
  // (code download + shader compilation, until the first rendered frame).
  const opening = useRef(false); // true while the opening loader is held by the hero
  useEffect(() => {
    if (!use3D) return;
    coffee.show('Rendering the ocean…', { immediate: true });
    opening.current = true;
    const safety = setTimeout(() => setReady(true), 20000); // never block the page
    return () => {
      clearTimeout(safety);
      if (opening.current) { opening.current = false; coffee.hide(); }
    };
  }, [use3D]);

  useEffect(() => {
    if (!ready || !opening.current) return;
    opening.current = false;
    coffee.complete('Your coffee is ready ☕ Ride the waves!');
    coffee.hide({ linger: 900 });
  }, [ready]);

  let i = 0;
  return (
    <section id="home" className="hero">
      <motion.div className="hero__stage" style={{ scale: canvasScale }}>
        {use3D ? (
          <ErrorBoundary fallback={<StaticOcean onShown={() => setReady(true)} />}>
            <Suspense fallback={<StaticOcean />}>
              <OceanScene onReady={() => setReady(true)} />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <StaticOcean />
        )}
      </motion.div>
      <div className="hero__shade" aria-hidden="true" />
      <div className="hero__vignette" aria-hidden="true" />

      <motion.div className="container hero__content" style={{ y: contentY, opacity: contentOpacity }}>
        <motion.span className="hero__eyebrow" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Icon name="shield" size={15} /> Surfrider Foundation challenge · Ocean monitoring
        </motion.span>
        <h1 className="hero__title">
          {HEADLINE.map((line, li) => (
            <span key={li} className={`hero__line ${li === 1 ? 'hero__line--accent' : ''}`}>
              {line.map((w) => {
                const d = 0.45 + i++ * 0.08;
                return (
                  <span className="hero__word" key={w + li}>
                    <motion.span initial={{ y: '110%', rotate: 4 }} animate={{ y: 0, rotate: 0 }} transition={{ duration: 1, delay: d, ease: [0.16, 1, 0.3, 1] }}>
                      {w}
                    </motion.span>
                  </span>
                );
              })}
            </span>
          ))}
        </h1>
        <motion.p className="hero__lead" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.8 }}>
          Check live swell, wind and tides, log your sessions, and turn every paddle-out into data that helps
          the Surfrider Foundation track ocean pollution and protect surfers' health.
        </motion.p>
        <motion.div className="hero__ctas" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3, duration: 0.8 }}>
          <button className="btn btn--lg btn--primary" onClick={() => scrollTo('spots')}>
            <Icon name="map" size={18} /> Explore Surf Spots <Icon name="arrowRight" size={18} className="btn__arrow" />
          </button>
          <button className="btn btn--lg btn--ghost" onClick={() => scrollTo('report')}>
            <Icon name="leaf" size={18} /> Protect Our Ocean
          </button>
        </motion.div>
        <motion.div className="hero__meta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }}>
          <span><strong className="mono">{reports.length}</strong> pollution report{reports.length === 1 ? '' : 's'}</span>
          <i />
          <span><strong className="mono">{sessions.length}</strong> session{sessions.length === 1 ? '' : 's'} logged</span>
          <i />
          <span>on this device</span>
        </motion.div>
      </motion.div>

      <div className="container hero__aside">
        <LiveCard onOpen={() => scrollTo('conditions')} />
      </div>

      <button className="hero__scroll" onClick={() => scrollTo('conditions')} aria-label="Scroll to surf conditions">
        <span className="hero__scroll-line" />
        <small>{use3D ? 'Move over the water · click to splash' : 'Scroll to explore'}</small>
      </button>
    </section>
  );
}
