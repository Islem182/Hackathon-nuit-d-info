export default function WaveDivider({ position = 'bottom', color = 'var(--navy)' }) {
  return (
    <div className={`wave-divider wave-divider--${position}`} style={{ [position]: -1 }} aria-hidden="true">
      <svg viewBox="0 0 1440 80" preserveAspectRatio="none">
        <path fill={color} d="M0,40 C240,80 480,0 720,30 C960,60 1200,10 1440,40 L1440,80 L0,80 Z" />
      </svg>
    </div>
  );
}
