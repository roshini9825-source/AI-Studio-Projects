import type { NinjaSkin } from '../game/types';

interface SkinPreviewProps {
  skin: NinjaSkin;
}

export function SkinPreview({ skin }: SkinPreviewProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-20 h-20 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      {/* Dynamic shimmering katana slash arc */}
      <g className="ninja-slash-shimmer">
        <path
          d="M 88 20 A 48 48 0 0 1 94 98"
          fill="none"
          stroke={skin.slashColor}
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M 90 28 A 46 46 0 0 1 95 92"
          fill="none"
          stroke={skin.slashCore}
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.92"
        />
      </g>

      {/* Subtle grounded shadow */}
      <ellipse cx="60" cy="109" rx="22" ry="4" fill="rgba(0,0,0,0.42)" />

      {/* Back hakama leg + tabi boot (anchored to floor) */}
      <path d="M 52 78 L 60 78 L 52 94 L 45 106 L 38 106 L 44 92 Z" fill="#090b10" />
      {/* Front hakama leg + kyahan shin wrap + tabi boot */}
      <path d="M 60 78 L 71 78 L 74 93 L 80 104 L 71 106 L 65 93 Z" fill={skin.suitColor} stroke="#050608" strokeWidth="1.4" />
      <path d="M 68 91 L 75 93 M 69 96 L 77 98" stroke={skin.wrapColor} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M 71 102 L 80 101 L 85 106 L 83 109 L 70 109 Z" fill="#06070a" />

      {/* Upper body animated group (subtle martial breathing) */}
      <g className="ninja-breathe">
        {/* Tapered waving forked scarf tail */}
        <g className="ninja-scarf-sway">
          <path
            d="M 54 52 Q 30 48 16 62 L 6 60 L 14 66 L 8 72 L 22 68 Q 38 60 54 58 Z"
            fill={skin.scarfColor}
          />
          <path
            d="M 52 55 Q 32 56 18 68 L 12 72 L 22 68 Q 36 62 52 59 Z"
            fill={skin.scarfShadow}
          />
        </g>

        {/* Curved katana scabbard with diamond-wrapped hilt */}
        <g transform="translate(58, 60) rotate(-38)">
          <path d="M -32 -2.2 Q 0 -0.8 18 -2.4 L 18 2.4 Q 0 3.6 -32 2 Z" fill="#090b10" />
          <rect x="-32" y="-2.2" width="4" height="4.4" fill={skin.trimColor} />
          <rect x="16" y="-5" width="3.5" height="10" rx="1" fill={skin.trimColor} />
          <rect x="19.5" y="-2.4" width="15" height="4.8" rx="1" fill={skin.wrapColor} />
          <path d="M 22 -2.2 L 24.5 2.2 L 27 -2.2 L 29.5 2.2 L 32 -2.2" stroke="#090b10" strokeWidth="1.2" fill="none" />
        </g>

        {/* Hanging swaying obi sash tail */}
        <g className="ninja-obi-sway">
          <path d="M 52 73 Q 44 82 40 94 L 46 93 Q 50 82 56 74 Z" fill={skin.scarfShadow} />
        </g>

        {/* Tapered Uwagi tunic with crossed lapel */}
        <path
          d="M 46 53 L 75 53 L 71 79 L 50 79 Z"
          fill={skin.suitColor}
          stroke="#050608"
          strokeWidth="1.6"
        />
        <path d="M 61 54 L 74 54 L 70 76 L 60 76 Z" fill={skin.suitHighlight} />
        <path d="M 54 54 L 68 74 M 69 54 L 61 65" stroke={skin.wrapColor} strokeWidth="2" strokeLinecap="round" />

        {/* Shoulder sode armor plates */}
        <rect x="44" y="51" width="11" height="7" rx="2.5" fill={skin.suitHighlight} stroke="#050608" strokeWidth="1.2" />
        <rect x="45" y="55" width="9" height="2" fill={skin.trimColor} />
        <rect x="66" y="51" width="11" height="7" rx="2.5" fill={skin.suitHighlight} stroke="#050608" strokeWidth="1.2" />
        <rect x="67" y="55" width="9" height="2" fill={skin.trimColor} />

        {/* Obi waist sash + smoke pouch */}
        <rect x="49" y="71" width="23" height="6" rx="1" fill={skin.scarfColor} />
        <rect x="49" y="75" width="23" height="2" fill={skin.scarfShadow} />
        <rect x="47" y="70" width="7" height="8" rx="1.5" fill="#232833" stroke="#050608" strokeWidth="1" />

        {/* Front forearm guard resting ready */}
        <path d="M 70 57 L 80 65 L 77 73 L 67 66 Z" fill={skin.suitHighlight} stroke="#050608" strokeWidth="1.2" />
        <path d="M 74 62 L 79 66" stroke={skin.trimColor} strokeWidth="2" strokeLinecap="round" />
        <circle cx="79" cy="70" r="3" fill="#090b10" />

        {/* Scarf neck cowl */}
        <path d="M 47 46 Q 60 52 74 46 L 73 55 Q 60 58 48 55 Z" fill={skin.scarfColor} />

        {/* Head poised subtly */}
        <g className="ninja-head-poise">
          {/* Sculpted Zukin hood */}
          <path
            d="M 46 47 Q 43 36 48 28 Q 56 20 68 24 Q 76 28 76 38 Q 76 46 72 48 Z"
            fill={skin.suitColor}
            stroke="#050608"
            strokeWidth="1.8"
          />
          <path d="M 55 24 Q 68 23 74 34 Q 68 31 61 30 Z" fill={skin.suitHighlight} />

          {/* Hachigane metal forehead plate with rivets */}
          <path d="M 49 30 Q 62 27 75 31 L 74 36 Q 62 33 49 35 Z" fill="#334155" />
          <rect x="49" y="34" width="25" height="1.8" fill={skin.trimColor} />
          <circle cx="53" cy="32.5" r="1.1" fill="#e2e8f0" />
          <circle cx="71" cy="33" r="1.1" fill="#e2e8f0" />

          {/* Skin brow slit + furrowed dark eyebrow + blinking glowing eye */}
          <path d="M 60 36 L 74 36 L 73 42 L 61 41.5 Z" fill="#d4a373" />
          <path d="M 61 36 L 74 36 L 73.5 38.2 L 62 39.2 Z" fill="#090b10" />
          <polygon
            className="ninja-eye-blink"
            points="62.5,39.2 72.5,37.8 71.5,41.2 63.5,40.9"
            fill={skin.eyeColor}
          />

          {/* Menpo lower cloth mask */}
          <path d="M 48 41 L 62 41 L 74 42 Q 74 48 68 50 L 49 49 Z" fill="#090b10" />
          <path d="M 68 42 Q 65 46 58 48" stroke={skin.suitHighlight} strokeWidth="1.4" fill="none" />
        </g>
      </g>
    </svg>
  );
}
