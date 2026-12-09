export function AwardIcon({ id }) {
  if (id === "oscars") return <OscarIcon />;
  if (id === "golden-globes") return <GlobeIcon />;
  return <CriticsIcon />;
}

function OscarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="5" r="2.15" fill="currentColor" />
      <path
        fill="currentColor"
        d="M9.15 8.05h5.7l.72 6.15c.1.86-.22 1.5-.78 1.9l-1.15 2.05h2.2V20H8.16v-1.85h2.2l-1.15-2.05c-.56-.4-.88-1.04-.78-1.9z"
      />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <ellipse cx="12" cy="12" rx="3.4" ry="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4.2 12h15.6M6 8.2h12M6 15.8h12" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function CriticsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path
        fill="currentColor"
        d="M12 6.3 13.45 9.4l3.4.4-2.52 2.28.68 3.32L12 13.85 9 15.4l.68-3.32L7.15 9.8l3.4-.4z"
      />
    </svg>
  );
}
