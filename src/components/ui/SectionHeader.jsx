import Reveal from './Reveal';

export default function SectionHeader({ eyebrow, title, lead, children }) {
  return (
    <div className={`section__head ${children ? 'section__head--row' : ''}`}>
      <Reveal>
        {eyebrow && <span className="section__eyebrow">{eyebrow}</span>}
        <h2 className="section__title">{title}</h2>
        {lead && <p className="section__lead">{lead}</p>}
      </Reveal>
      {children && <Reveal delay={0.15}>{children}</Reveal>}
    </div>
  );
}
