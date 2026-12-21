/** "Vee" – Gaming Verse's friendly mascot (original artwork, inline SVG, works offline). */
export function Mascot({ className = 'mascot' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" role="img" aria-label="Vee the Gaming Verse mascot">
      <ellipse cx="60" cy="112" rx="30" ry="5" fill="#2a2350" opacity=".18" />
      <path d="M60 12c-5-9-18-8-18 2 0 5 4 8 8 9" fill="none" stroke="#8b5cf6" strokeWidth="6" strokeLinecap="round" />
      <circle cx="60" cy="14" r="7" fill="#ffc233" />
      <rect x="14" y="26" width="92" height="82" rx="38" fill="#8b5cf6" />
      <rect x="14" y="26" width="92" height="82" rx="38" fill="none" stroke="#fff" strokeWidth="5" />
      <ellipse cx="60" cy="68" rx="36" ry="30" fill="#fff" />
      <circle cx="46" cy="62" r="9" fill="#2a2350" /><circle cx="74" cy="62" r="9" fill="#2a2350" />
      <circle cx="49" cy="59" r="3.2" fill="#fff" /><circle cx="77" cy="59" r="3.2" fill="#fff" />
      <path d="M46 80c6 9 22 9 28 0" fill="none" stroke="#ff5ea8" strokeWidth="5" strokeLinecap="round" />
      <circle cx="33" cy="76" r="6" fill="#ffb3d1" /><circle cx="87" cy="76" r="6" fill="#ffb3d1" />
    </svg>
  );
}
