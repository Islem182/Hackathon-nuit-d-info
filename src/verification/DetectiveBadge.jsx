/** Detective BYTE emblem and chat avatar (from the BYTE_DETECTIVE module), drawn in the Ocean Watch palette. */
export function DetectiveEmblem({ size = 40 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} fill="none" aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="14" fill="var(--abyss)" stroke="rgba(var(--sky-rgb), .55)" strokeWidth="2" />
      <path d="M19 26C19 19.9249 23.9249 15 30 15H34C40.0751 15 45 19.9249 45 26V28H19V26Z" fill="rgba(var(--sky-rgb), .2)" stroke="var(--sky)" strokeWidth="2" />
      <path d="M13 28H51" stroke="var(--sky)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="29" cy="39" r="8" fill="rgba(var(--mist-rgb), .12)" stroke="var(--mist)" strokeWidth="2.2" />
      <path d="M35 45L44 52" stroke="var(--sky)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="29" cy="39" r="2.5" fill="var(--mist)" />
    </svg>
  );
}

export function DetectiveAvatar() {
  return (
    <div className="vchat__avatar" title="Detective BYTE" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10h18M6 10l1.5-5h9L18 10" />
        <circle cx="9.5" cy="15.5" r="2.5" />
        <path d="M12 15.5h.01M14.5 15.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z" />
      </svg>
    </div>
  );
}
