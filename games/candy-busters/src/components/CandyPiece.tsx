import type { BusterType, CandyColor } from '../game/types';

interface CandyIconProps {
  color: CandyColor;
  buster?: BusterType;
  className?: string;
}

export function CandyIcon({ color, buster = 'none', className = 'w-full h-full' }: CandyIconProps) {
  if (buster === 'star') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="cb-star-bg" cx="50%" cy="42%" r="54%">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="45%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#78350F" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="24" fill="#451A03" opacity="0.55" />
        <path
          d="M32 4 L38.5 21.5 L57 17 L43.5 31 L57 46 L38.5 42.5 L32 60 L25.5 42.5 L7 46 L20.5 31 L7 17 L25.5 21.5 Z"
          fill="url(#cb-star-bg)"
          stroke="#FEF9C3"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="32" r="8" fill="#FFFFFF" />
        <circle cx="32" cy="32" r="5" fill="#F43F5E" />
        <circle cx="30" cy="29.5" r="1.8" fill="#FFFFFF" />
      </svg>
    );
  }

  if (buster === 'bomb') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="cb-bomb-body" cx="38%" cy="32%" r="60%">
            <stop offset="0%" stopColor="#57534E" />
            <stop offset="55%" stopColor="#292524" />
            <stop offset="100%" stopColor="#0C0A09" />
          </radialGradient>
        </defs>
        {/* Brass collar */}
        <rect x="26" y="10" width="12" height="8" rx="2.5" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.2" />
        {/* Fuse */}
        <path d="M32 10 Q38 4 45 7" fill="none" stroke="#E7E5E4" strokeWidth="2.5" strokeLinecap="round" />
        {/* Spark */}
        <circle cx="46" cy="7" r="4.5" fill="#FBBF24" />
        <circle cx="46" cy="7" r="2.2" fill="#FFFFFF" />
        {/* Bomb Sphere */}
        <circle cx="32" cy="36" r="22" fill="url(#cb-bomb-body)" stroke="#F59E0B" strokeWidth="2.2" />
        {/* Color band */}
        <circle cx="32" cy="36" r="11" fill="none" stroke="#FBBF24" strokeWidth="2.5" strokeDasharray="6 4" />
        <circle cx="32" cy="36" r="5.5" fill="#F59E0B" />
        {/* Glossy arc */}
        <path d="M19 28 Q23 20 31 19" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
      </svg>
    );
  }

  if (buster === 'rocket-h' || buster === 'rocket-v') {
    const colorMap: Record<CandyColor, [string, string, string]> = {
      berry: ['#FB7185', '#E11D48', '#881337'],
      citrus: ['#FDE68A', '#F59E0B', '#92400E'],
      mint: ['#6EE7B7', '#10B981', '#065F46'],
      blueberry: ['#93C5FD', '#2563EB', '#1E3A8A'],
      plum: ['#C4B5FD', '#8B5CF6', '#4C1D95'],
    };
    const [light, main, dark] = colorMap[color];
    const transform = buster === 'rocket-v' ? 'rotate(90 32 32)' : undefined;

    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <g transform={transform}>
          {/* Brass rocket pill */}
          <rect x="13" y="18" width="38" height="28" rx="14" fill={main} stroke="#FEF3C7" strokeWidth="2" />
          <rect x="17" y="21" width="30" height="8" rx="4" fill={light} opacity="0.6" />
          {/* Left nose arrow */}
          <path d="M4 32 L17 21 L17 43 Z" fill="#FCD34D" stroke="#78350F" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Right nose arrow */}
          <path d="M60 32 L47 21 L47 43 Z" fill="#FCD34D" stroke="#78350F" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Center brass bands */}
          <rect x="27" y="17" width="10" height="30" rx="2" fill={dark} opacity="0.55" />
          <path d="M25 32 L30 27 L30 37 Z" fill="#FFFFFF" />
          <path d="M39 32 L34 27 L34 37 Z" fill="#FFFFFF" />
        </g>
      </svg>
    );
  }

  switch (color) {
    case 'berry':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="cb-berry" cx="38%" cy="28%" r="65%">
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="40%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>
          </defs>
          <path
            d="M32 56 C16 46 8 34 8 23 C8 13.5 15 8 23 8 C27.8 8 30.8 10.6 32 13.8 C33.2 10.6 36.2 8 41 8 C49 8 56 13.5 56 23 C56 34 48 46 32 56 Z"
            fill="url(#cb-berry)"
            stroke="#FFE4E6"
            strokeWidth="1.6"
            strokeOpacity="0.6"
          />
          <ellipse cx="22" cy="18" rx="6" ry="3.2" transform="rotate(-24 22 18)" fill="#FFFFFF" opacity="0.55" />
          <circle cx="24" cy="31" r="1.8" fill="#FFF1F2" opacity="0.65" />
          <circle cx="32" cy="38" r="1.8" fill="#FFF1F2" opacity="0.65" />
          <circle cx="40" cy="30" r="1.8" fill="#FFF1F2" opacity="0.65" />
          <circle cx="32" cy="24" r="1.6" fill="#FFF1F2" opacity="0.6" />
        </svg>
      );

    case 'citrus':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="cb-citrus" cx="40%" cy="32%" r="62%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="52%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </radialGradient>
          </defs>
          {/* Candied orange wheel */}
          <circle cx="32" cy="32" r="24" fill="url(#cb-citrus)" stroke="#FEF3C7" strokeWidth="2.4" />
          <circle cx="32" cy="32" r="19" fill="none" stroke="#FFFBEB" strokeWidth="1.6" opacity="0.65" />
          {/* Citrus wedges */}
          <g stroke="#FFFBEB" strokeWidth="2.2" strokeLinecap="round" opacity="0.82">
            <line x1="32" y1="13" x2="32" y2="51" />
            <line x1="13" y1="32" x2="51" y2="32" />
            <line x1="18.6" y1="18.6" x2="45.4" y2="45.4" />
            <line x1="45.4" y1="18.6" x2="18.6" y2="45.4" />
          </g>
          <circle cx="32" cy="32" r="4.8" fill="#FFFBEB" opacity="0.92" />
          <ellipse cx="22" cy="18" rx="6.5" ry="2.8" transform="rotate(-30 22 18)" fill="#FFFFFF" opacity="0.4" />
        </svg>
      );

    case 'mint':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="cb-mint" cx="35%" cy="28%" r="66%">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="46%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#065F46" />
            </radialGradient>
          </defs>
          {/* Hexagonal emerald mint pastille */}
          <polygon
            points="32,7 53,19 53,45 32,57 11,45 11,19"
            fill="url(#cb-mint)"
            stroke="#D1FAE5"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon
            points="32,14 46,22.5 46,41.5 32,50 18,41.5 18,22.5"
            fill="none"
            stroke="#ECFDF5"
            strokeWidth="1.4"
            opacity="0.55"
          />
          {/* Leaf vein emblem */}
          <path
            d="M32 42 C24 38 23 28 32 21 C41 28 40 38 32 42 Z"
            fill="#D1FAE5"
            opacity="0.32"
          />
          <line x1="32" y1="22" x2="32" y2="43" stroke="#ECFDF5" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
          <path d="M22 19 L30 13" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" opacity="0.55" />
        </svg>
      );

    case 'blueberry':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="cb-blue" cx="38%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#BFDBFE" />
              <stop offset="42%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </radialGradient>
          </defs>
          {/* Faceted sapphire diamond drop */}
          <path
            d="M32 6 L55 32 L32 58 L9 32 Z"
            fill="url(#cb-blue)"
            stroke="#DBEAFE"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M32 16 L45 32 L32 48 L19 32 Z"
            fill="#60A5FA"
            opacity="0.32"
            stroke="#EFF6FF"
            strokeWidth="1.2"
          />
          <path d="M22 28 L31 16" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" opacity="0.58" />
        </svg>
      );

    case 'plum':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="cb-plum" cx="38%" cy="30%" r="62%">
              <stop offset="0%" stopColor="#DDD6FE" />
              <stop offset="48%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#4C1D95" />
            </radialGradient>
          </defs>
          {/* Rounded plum cushion / quatrefoil */}
          <rect
            x="10"
            y="10"
            width="44"
            height="44"
            rx="16"
            fill="url(#cb-plum)"
            stroke="#EDE9FE"
            strokeWidth="1.8"
          />
          {/* Inner floral star embossing */}
          <path
            d="M32 17 L35.8 27.5 L47 32 L35.8 36.5 L32 47 L28.2 36.5 L17 32 L28.2 27.5 Z"
            fill="#F5F3FF"
            opacity="0.34"
          />
          <ellipse cx="22" cy="20" rx="6.5" ry="3.2" transform="rotate(-32 22 20)" fill="#FFFFFF" opacity="0.48" />
        </svg>
      );
  }
}

export function WaferCrateIcon({ hp = 1, className = 'w-full h-full' }: { hp?: number; className?: string }) {
  const isCocoa = hp >= 3;
  const isDouble = hp === 2;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`cb-crate-bg-${hp}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isCocoa ? '#5B3420' : isDouble ? '#B45309' : '#D97706'} />
          <stop offset="100%" stopColor={isCocoa ? '#2B160C' : isDouble ? '#78350F' : '#92400E'} />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="10"
        fill={`url(#cb-crate-bg-${hp})`}
        stroke={isCocoa ? '#FDE68A' : isDouble ? '#FCD34D' : '#FBBF24'}
        strokeWidth={isCocoa ? '3.8' : isDouble ? '3' : '2.2'}
      />
      {/* Waffle crosshatch */}
      <g stroke={isCocoa ? '#140904' : '#451A03'} strokeWidth="2.5" opacity={isCocoa ? '0.6' : '0.4'}>
        <line x1="22" y1="8" x2="22" y2="56" />
        <line x1="42" y1="8" x2="42" y2="56" />
        <line x1="8" y1="22" x2="56" y2="22" />
        <line x1="8" y1="42" x2="56" y2="42" />
      </g>
      {isCocoa ? (
        /* Glossy dark cocoa cap + gold corner studs */
        <>
          <path
            d="M8 16 Q8 8 16 8 L48 8 Q56 8 56 16 L56 26 Q47 32 40 25 Q32 33 24 25 Q16 32 8 26 Z"
            fill="#3B1D10"
            stroke="#FDE68A"
            strokeWidth="1.2"
            opacity="0.95"
          />
          <path d="M16 14 L34 14" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" opacity="0.4" />
          <g fill="#FEF3C7">
            <circle cx="13" cy="51" r="3" />
            <circle cx="51" cy="51" r="3" />
            <circle cx="13" cy="13" r="2.6" />
            <circle cx="51" cy="13" r="2.6" />
          </g>
        </>
      ) : hp === 1 ? (
        <path
          d="M15 16 L28 29 L23 36 L38 49"
          fill="none"
          stroke="#451A03"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.8"
        />
      ) : (
        <g fill="#FEF3C7" opacity="0.9">
          <circle cx="13" cy="13" r="3" />
          <circle cx="51" cy="13" r="3" />
          <circle cx="13" cy="51" r="3" />
          <circle cx="51" cy="51" r="3" />
        </g>
      )}
    </svg>
  );
}

export function RibbonLockIcon({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Subtle criss-cross spun-sugar ribbon cage */}
      <path d="M8 24 L56 24" stroke="#FDE68A" strokeWidth="5" strokeLinecap="round" opacity="0.92" />
      <path d="M8 40 L56 40" stroke="#FDE68A" strokeWidth="5" strokeLinecap="round" opacity="0.92" />
      <path d="M24 8 L24 56" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
      <path d="M40 8 L40 56" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
      {/* Thin highlight thread */}
      <path d="M8 23 L56 23 M8 39 L56 39" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.65" />
      {/* Cute center ribbon bow */}
      <path
        d="M32 32 C22 22 18 28 20 33 C22 38 28 34 32 32 Z"
        fill="#FB7185"
        stroke="#FFF1F2"
        strokeWidth="1.4"
      />
      <path
        d="M32 32 C42 22 46 28 44 33 C42 38 36 34 32 32 Z"
        fill="#FB7185"
        stroke="#FFF1F2"
        strokeWidth="1.4"
      />
      <circle cx="32" cy="32" r="4.5" fill="#E11D48" stroke="#FFF1F2" strokeWidth="1.5" />
    </svg>
  );
}

export function JamPuddleIcon({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="cb-jam-grad" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#9D174D" />
          <stop offset="55%" stopColor="#581C87" />
          <stop offset="100%" stopColor="#2E1065" />
        </radialGradient>
      </defs>
      {/* Organic glossy jam puddle */}
      <path
        d="M14 16 C22 6 38 8 44 13 C54 10 60 22 55 32 C61 42 54 56 42 54 C33 61 19 59 15 50 C5 46 4 31 11 25 C8 20 10 17 14 16 Z"
        fill="url(#cb-jam-grad)"
        stroke="#F472B6"
        strokeWidth="1.8"
        strokeOpacity="0.65"
      />
      {/* Glossy jelly highlights */}
      <ellipse cx="22" cy="20" rx="6" ry="3" transform="rotate(-24 22 20)" fill="#FBCFE8" opacity="0.52" />
      <circle cx="44" cy="46" r="2.8" fill="#FBCFE8" opacity="0.4" />
      <circle cx="16" cy="40" r="2" fill="#FBCFE8" opacity="0.35" />
    </svg>
  );
}

export function SugarGlassIcon({ level = 1, className = 'w-full h-full' }: { level?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect
        x="6"
        y="6"
        width="52"
        height="52"
        rx="10"
        fill={level >= 2 ? '#E0F2FE' : '#BAE6FD'}
        fillOpacity={level >= 2 ? '0.62' : '0.38'}
        stroke="#F0F9FF"
        strokeWidth={level >= 2 ? '3' : '2'}
      />
      <path d="M16 44 L44 16" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.65" />
      <path d="M26 48 L48 26" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
      {level >= 2 && (
        <rect
          x="14"
          y="14"
          width="36"
          height="36"
          rx="6"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeDasharray="6 4"
          opacity="0.7"
        />
      )}
    </svg>
  );
}
