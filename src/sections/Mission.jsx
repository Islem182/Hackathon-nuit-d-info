import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';
import SectionHeader from '../components/ui/SectionHeader';
import Reveal from '../components/ui/Reveal';
import Icon from '../components/ui/Icon';
import { useScrollTo } from '../components/layout/SmoothScroll';

const PILLARS = [
  { icon: 'droplet', title: 'Clean water', text: 'Water-quality testing and pollution tracking so that surfers, swimmers and coastal communities can use the ocean safely.' },
  { icon: 'bottle', title: 'Plastic pollution', text: 'Reducing single-use plastics at the source and organising beach and ocean clean-ups that also generate data.' },
  { icon: 'sun', title: 'Coast & climate', text: 'Defending beaches, waves and coastal ecosystems against erosion, harmful development and the effects of climate change.' },
  { icon: 'microscope', title: 'Citizen science', text: 'Turning the people who spend the most time in the water into a monitoring network for ocean health.' },
];

const HEALTH = [
  { title: 'Runoff after rain', text: 'Stormwater and sewer overflows can carry bacteria and viruses to the line-up, linked to stomach, ear, eye and skin infections.' },
  { title: 'Know before you go', text: 'Combining forecasts, recent rainfall and community reports helps surfers choose safer spots and times.' },
  { title: 'Data drives action', text: 'Geolocated, time-stamped reports with photos give environmental groups and authorities evidence to act on.' },
];

export default function Mission() {
  const scrollTo = useScrollTo();
  const ref = useRef();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const rotate = useTransform(scrollYProgress, [0, 1], [-25, 25]);
  const y = useTransform(scrollYProgress, [0, 1], [60, -60]);

  return (
    <section id="mission" className="section mission" ref={ref}>
      <motion.div className="mission__orb" style={{ rotate, y }} aria-hidden="true" />
      <div className="container">
        <SectionHeader
          eyebrow="About / Mission"
          title="Surfers are the ocean's first sentinels"
          lead="The Surfrider Foundation is a grassroots non-profit network dedicated to protecting the ocean, waves and beaches. Founded by surfers in Malibu in 1984 — with Surfrider Foundation Europe following in 1990 — it mobilises volunteers, scientists and citizens to keep coastal waters clean and accessible."
        />
        <div className="grid grid--4">
          {PILLARS.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.08} className="card card--interactive pillar">
              <span className="pillar__icon" aria-hidden="true"><Icon name={p.icon} size={24} /></span>
              <h3>{p.title}</h3>
              <p className="small muted">{p.text}</p>
            </Reveal>
          ))}
        </div>

        <div className="mission__health">
          <Reveal>
            <span className="section__eyebrow">Surfers' health</span>
            <h3 className="mission__h3">Why monitoring pollution protects you</h3>
            <p className="muted">Surfers spend hours immersed in coastal water, often in winter when rain events are frequent, and swallow more water than most beach users. That makes them both the most exposed and the best placed to observe pollution.</p>
            <div className="row" style={{ marginTop: '1.5rem' }}>
              <button className="btn" onClick={() => scrollTo('report')}>Become a sentinel</button>
              <a className="btn btn--ghost" href="https://www.surfrider.org/" target="_blank" rel="noreferrer">Visit Surfrider ↗</a>
            </div>
          </Reveal>
          <div className="stack">
            {HEALTH.map((h, i) => (
              <Reveal key={h.title} delay={0.1 + i * 0.1} className="card health-item">
                <span className="health-item__n mono">0{i + 1}</span>
                <div><strong>{h.title}</strong><p className="small muted" style={{ margin: 0 }}>{h.text}</p></div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
