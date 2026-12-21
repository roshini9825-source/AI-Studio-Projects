export function MalletIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cb-mallet-head" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="50%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
        <linearGradient id="cb-mallet-handle" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      {/* Cute wooden handle */}
      <g transform="rotate(-38 32 34)">
        <rect x="28" y="24" width="8" height="32" rx="4" fill="url(#cb-mallet-handle)" stroke="#78350F" strokeWidth="1.8" />
        {/* Striped handle grip */}
        <path d="M29 44 L35 41" stroke="#FFFBEB" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
        <path d="M29 50 L35 47" stroke="#FFFBEB" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
        {/* Chunky candy mallet head */}
        <rect x="13" y="10" width="38" height="22" rx="10" fill="url(#cb-mallet-head)" stroke="#FFE4E6" strokeWidth="1.8" />
        {/* Cream brass caps */}
        <rect x="11" y="12" width="7" height="18" rx="3.5" fill="#FDE68A" stroke="#92400E" strokeWidth="1.4" />
        <rect x="46" y="12" width="7" height="18" rx="3.5" fill="#FDE68A" stroke="#92400E" strokeWidth="1.4" />
        {/* Cute glossy face */}
        <circle cx="26" cy="20" r="2.1" fill="#4C0519" />
        <circle cx="38" cy="20" r="2.1" fill="#4C0519" />
        <circle cx="25.3" cy="19.3" r="0.8" fill="#FFFFFF" />
        <circle cx="37.3" cy="19.3" r="0.8" fill="#FFFFFF" />
        <circle cx="22.8" cy="23.2" r="2" fill="#FECDD3" opacity="0.85" />
        <circle cx="41.2" cy="23.2" r="2" fill="#FECDD3" opacity="0.85" />
        <path d="M29.5 23.5 Q32 26 34.5 23.5" fill="none" stroke="#4C0519" strokeWidth="1.8" strokeLinecap="round" />
        {/* Top shine */}
        <path d="M22 14 L42 14" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.48" />
      </g>
      {/* Twinkle impact star */}
      <path d="M51 9 L52.5 13 L56.5 14.5 L52.5 16 L51 20 L49.5 16 L45.5 14.5 L49.5 13 Z" fill="#FDE68A" stroke="#92400E" strokeWidth="0.8" />
    </svg>
  );
}

export function WhiskIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cb-whisk-handle" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      {/* Sweep wind lines */}
      <path d="M6 21 L19 21" stroke="#FDE68A" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
      <path d="M4 32 L16 32" stroke="#FCD34D" strokeWidth="2.8" strokeLinecap="round" opacity="0.95" />
      <path d="M6 43 L19 43" stroke="#FDE68A" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
      {/* Cute horizontal candy rocket-whisk */}
      <g transform="rotate(90 36 32)">
        {/* Rounded whisk handle */}
        <rect x="31" y="34" width="10" height="22" rx="5" fill="url(#cb-whisk-handle)" stroke="#78350F" strokeWidth="1.8" />
        {/* Strawberry bow collar */}
        <rect x="29" y="32" width="14" height="5" rx="2.5" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.2" />
        {/* Whisk head dome */}
        <path
          d="M36 6 C22 10 21 25 32 33 L40 33 C51 25 50 10 36 6 Z"
          fill="#FFFBEB"
          fillOpacity="0.22"
          stroke="#FEF3C7"
          strokeWidth="2.2"
        />
        <ellipse cx="36" cy="20" rx="7" ry="13" fill="none" stroke="#FDE68A" strokeWidth="2" />
        <line x1="36" y1="7" x2="36" y2="33" stroke="#FFFFFF" strokeWidth="2" />
      </g>
      {/* Cute sparkling bow dots */}
      <circle cx="52" cy="14" r="2.4" fill="#FDE68A" />
      <circle cx="56" cy="22" r="1.6" fill="#FFFFFF" />
      <circle cx="52" cy="50" r="2.4" fill="#FB7185" />
    </svg>
  );
}

export function ColorPopIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="cb-pop-glow" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="45%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </radialGradient>
      </defs>
      {/* Wand stick */}
      <g transform="rotate(-32 32 34)">
        <rect x="29" y="34" width="6" height="24" rx="3" fill="#FFFBEB" stroke="#78350F" strokeWidth="1.6" />
        <path d="M29.5 42 L34.5 40" stroke="#F43F5E" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M29.5 48 L34.5 46" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M29.5 54 L34.5 52" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
        {/* Rainbow swirl lollipop head */}
        <circle cx="32" cy="22" r="16.5" fill="url(#cb-pop-glow)" stroke="#FEF3C7" strokeWidth="2.2" />
        {/* Colorful swirl wedges */}
        <path d="M32 22 L32 6.5 A15.5 15.5 0 0 1 46 15 Z" fill="#FB7185" />
        <path d="M32 22 L46 15 A15.5 15.5 0 0 1 45 31 Z" fill="#FBBF24" />
        <path d="M32 22 L45 31 A15.5 15.5 0 0 1 25 36 Z" fill="#3B82F6" />
        <path d="M32 22 L25 36 A15.5 15.5 0 0 1 18 14 Z" fill="#A78BFA" />
        {/* Inner spiral */}
        <circle cx="32" cy="22" r="6.5" fill="#FEF9C3" stroke="#FFFFFF" strokeWidth="1.5" />
        {/* Cute eyes */}
        <circle cx="29.6" cy="21.5" r="1.3" fill="#451A03" />
        <circle cx="34.4" cy="21.5" r="1.3" fill="#451A03" />
        <path d="M30.4 24.4 Q32 26 33.6 24.4" fill="none" stroke="#451A03" strokeWidth="1.4" strokeLinecap="round" />
        {/* Glossy shine */}
        <path d="M22 14 Q26 10 31 10" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" opacity="0.65" />
      </g>
      {/* Magic sparkles */}
      <path d="M51 10 L52.5 14 L56.5 15.5 L52.5 17 L51 21 L49.5 17 L45.5 15.5 L49.5 14 Z" fill="#FDE68A" />
      <circle cx="11" cy="22" r="2.2" fill="#FDA4AF" />
    </svg>
  );
}

export function ShuffleJarIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cb-jar-glass" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E0E7FF" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#818CF8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.72" />
        </linearGradient>
      </defs>
      {/* Bouncing candies floating out the top */}
      <circle cx="22" cy="11" r="4" fill="#FB7185" stroke="#FFE4E6" strokeWidth="1.2" />
      <circle cx="34" cy="8" r="4.2" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.2" />
      <circle cx="44" cy="13" r="3.6" fill="#34D399" stroke="#D1FAE5" strokeWidth="1.2" />
      {/* Jar glass body */}
      <rect x="13" y="23" width="38" height="33" rx="14" fill="url(#cb-jar-glass)" stroke="#E0E7FF" strokeWidth="2.2" />
      {/* Lid collar */}
      <rect x="19" y="18" width="26" height="8" rx="4" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.6" />
      {/* Colorful candies nestled inside */}
      <circle cx="23" cy="45" r="5.5" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.2" />
      <circle cx="33" cy="47" r="5.5" fill="#3B82F6" stroke="#DBEAFE" strokeWidth="1.2" />
      <circle cx="41" cy="43" r="5.2" fill="#10B981" stroke="#D1FAE5" strokeWidth="1.2" />
      <circle cx="29" cy="37" r="5" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.2" />
      <circle cx="39" cy="35" r="4.6" fill="#A78BFA" stroke="#EDE9FE" strokeWidth="1.2" />
      {/* Curved glass highlight */}
      <path d="M20 29 Q18 35 20 42" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}

export function SugarCoinIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="cb-coin-grad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="26" fill="url(#cb-coin-grad)" stroke="#FEF3C7" strokeWidth="3" />
      <circle cx="32" cy="32" r="19" fill="none" stroke="#92400E" strokeWidth="2.2" opacity="0.5" />
      <path
        d="M32 17 L35.8 27.2 L46.8 27.5 L38 34.2 L41.2 44.8 L32 38.6 L22.8 44.8 L26 34.2 L17.2 27.5 L28.2 27.2 Z"
        fill="#FFFBEB"
      />
    </svg>
  );
}

export function GiftBoxIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="10" y="26" width="44" height="30" rx="6" fill="#E11D48" stroke="#FFE4E6" strokeWidth="2" />
      <rect x="7" y="18" width="50" height="12" rx="4" fill="#FB7185" stroke="#FFE4E6" strokeWidth="2" />
      <rect x="27" y="18" width="10" height="38" fill="#FCD34D" />
      <path d="M32 18 C20 6 12 12 16 18 Z" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.5" />
      <path d="M32 18 C44 6 52 12 48 18 Z" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.5" />
      <circle cx="32" cy="18" r="4" fill="#FEF9C3" />
    </svg>
  );
}

export function GrandChestIcon({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cb-chest-wood" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#92400E" />
          <stop offset="100%" stopColor="#451A03" />
        </linearGradient>
      </defs>
      {/* Lid */}
      <path
        d="M10 30 Q10 14 24 14 L40 14 Q54 14 54 30 Z"
        fill="url(#cb-chest-wood)"
        stroke="#FCD34D"
        strokeWidth="3"
      />
      {/* Body */}
      <rect x="8" y="30" width="48" height="24" rx="5" fill="url(#cb-chest-wood)" stroke="#FCD34D" strokeWidth="3" />
      {/* Gold straps */}
      <rect x="18" y="15" width="6" height="39" fill="#F59E0B" opacity="0.85" />
      <rect x="40" y="15" width="6" height="39" fill="#F59E0B" opacity="0.85" />
      {/* Glowing lock clasp */}
      <rect x="26" y="25" width="12" height="14" rx="3" fill="#FDE68A" stroke="#78350F" strokeWidth="2" />
      <circle cx="32" cy="31" r="2.2" fill="#78350F" />
      {/* Sparkles */}
      <path d="M52 8 L53.5 12 L57.5 13.5 L53.5 15 L52 19 L50.5 15 L46.5 13.5 L50.5 12 Z" fill="#FEF08A" />
      <circle cx="11" cy="12" r="2.5" fill="#FDE68A" />
    </svg>
  );
}
