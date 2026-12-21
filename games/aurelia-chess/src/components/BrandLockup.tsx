import { useState } from 'react';
import type { PieceColor, PieceType } from '../types/chess';
import img_aurelia_chess_icon_1797605358034 from '../assets/images/aurelia_chess_icon_1797605358034.jpg';

const APP_ICON_SRC = img_aurelia_chess_icon_1797605358034;

export function BrandLockup({ compact = false }: { compact?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex items-center gap-3.5 select-none">
      {!imgFailed ? (
        <div
          className={`shrink-0 overflow-hidden rounded-xl border border-[#d8ae5d]/55 bg-[#241b14] ${
            compact ? 'h-10 w-10' : 'h-14 w-14'
          }`}
        >
          <img
            src={APP_ICON_SRC}
            alt="Aurelia Chess app icon"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <svg
          width={compact ? 40 : 56}
          height={compact ? 40 : 56}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle cx="32" cy="32" r="29" fill="#241b14" stroke="#d8ae5d" strokeWidth="2.4" />
          <circle
            cx="32"
            cy="32"
            r="24"
            stroke="#d8ae5d"
            strokeWidth="1.1"
            strokeDasharray="2.2 3.2"
          />
          <path
            d="M30 13h4v7h-4v-7Zm-5 4h14v3.5H25V17Zm-4.5 29c-2.6-8.5-1.2-15.5 2.5-18.6 3.1-2.6 6.8-1 9 2.2 2.2-3.2 5.9-4.8 9-2.2 3.7 3.1 5.1 10.1 2.5 18.6h-23Zm-2.5 2.5h28v3.5H18v-3.5Z"
            fill="#e6c47c"
          />
        </svg>
      )}
      <div className="min-w-0">
        <h1
          className={`font-display font-semibold tracking-wide text-[#f6efe2] leading-none ${
            compact ? 'text-xl' : 'text-[clamp(2.1rem,4vw,3.35rem)]'
          }`}
        >
          Aurelia Chess
        </h1>
      </div>
    </div>
  );
}

export function PieceSvg({
  type,
  color,
  size = 28,
}: {
  type: PieceType;
  color: PieceColor;
  size?: number;
}) {
  const fill = color === 'w' ? '#f2e5cb' : '#2c2520';
  const stroke = color === 'w' ? '#8c6929' : '#d0a85c';

  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      {type === 'q' && (
        <path
          d="M8 14l4 15h16l4-15-6 7-6-10-6 10-6-7Zm3 18h18v3H11v-3Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {type === 'r' && (
        <path
          d="M11 9h4v4h3V9h4v4h3V9h4v8l-3 3v9l3 3v3H11v-3l3-3v-9l-3-3V9Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {type === 'b' && (
        <path
          d="M20 7a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Zm0 6c6 4 7.5 11 4.5 16l2.5 3v3H13v-3l2.5-3C12.5 24 14 17 20 13Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {type === 'n' && (
        <path
          d="M12 35v-3l4-5c1.2-3 0-6-2-7-2.5 2-5 1.5-6-1-.8-2 .8-5 4-8l5-4 1-3 3 3c4.8 3 6.5 9.5 5.5 17l2.5 8v3H12Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {type === 'k' && (
        <path
          d="M18.5 6h3v5h-3V6ZM15 8.5h10v2.8H15V8.5ZM12 31c-2.5-7.5-1-13 2.5-15 2.5-1.5 4.8-.2 5.5 1.8.7-2 3-3.3 5.5-1.8 3.5 2 5 7.5 2.5 15H12Zm-1 2.5h18v2.5H11v-2.5Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {type === 'p' && (
        <path
          d="M20 10a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm-4 12h8c1 4 3 7 4 10H12c1-3 3-6 4-10Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
