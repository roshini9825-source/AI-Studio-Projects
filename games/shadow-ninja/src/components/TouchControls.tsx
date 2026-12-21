import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Cloud,
  Crosshair,
  EyeOff,
  Flame,
  Heart,
  Send,
  Shield,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import type { PointerEvent } from 'react';
import type { ThrowWeapon } from '../game/types';

type TouchAction =
  | 'attack'
  | 'throw'
  | 'dash'
  | 'special'
  | 'smoke'
  | 'stealth'
  | 'switchWeapon'
  | 'fan'
  | 'blink'
  | 'guard'
  | 'heal';

interface TouchControlsProps {
  weapon: ThrowWeapon;
  stealth: boolean;
  onHold: (control: 'left' | 'right' | 'up' | 'down' | 'jump', active: boolean) => void;
  onAction: (action: TouchAction) => void;
}

export function TouchControls({ weapon, stealth, onHold, onAction }: TouchControlsProps) {
  const bindHold = (control: 'left' | 'right' | 'up' | 'down' | 'jump') => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onHold(control, true);
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onHold(control, false);
    },
    onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onHold(control, false);
    },
  });

  const bindTap = (action: TouchAction) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onAction(action);
    },
  });

  const baseBtn =
    'touch-btn flex items-center justify-center rounded-full border border-white/20 bg-[#0b0f16]/65 text-white active:bg-white/25 active:scale-95 transition-transform backdrop-blur-xs';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between p-4 sm:p-6">
      {/* Left: Directional Pad */}
      <div className="pointer-events-auto grid grid-cols-3 gap-2 w-40">
        <div />
        <button type="button" aria-label="Climb up" className={`${baseBtn} w-12 h-12`} {...bindHold('up')}>
          <ArrowUp className="w-5 h-5" />
        </button>
        <div />
        <button type="button" aria-label="Move left" className={`${baseBtn} w-12 h-12`} {...bindHold('left')}>
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Crouch or slide" className={`${baseBtn} w-12 h-12`} {...bindHold('down')}>
          <ArrowDown className="w-5 h-5" />
        </button>
        <button type="button" aria-label="Move right" className={`${baseBtn} w-12 h-12`} {...bindHold('right')}>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      {/* Right: Combat & Mobility Cluster */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Shuriken Fan"
            title="Shuriken Fan (F)"
            className={`${baseBtn} w-10 h-10`}
            {...bindTap('fan')}
          >
            <Send className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Shadow Blink"
            title="Shadow Blink (G)"
            className={`${baseBtn} w-10 h-10 border-violet-400/50 text-violet-200`}
            {...bindTap('blink')}
          >
            <Zap className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Wind Guard"
            title="Wind Guard (V)"
            className={`${baseBtn} w-10 h-10 border-sky-400/50 text-sky-200`}
            {...bindTap('guard')}
          >
            <Shield className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Lotus Mend"
            title="Lotus Mend (H)"
            className={`${baseBtn} w-10 h-10 border-emerald-400/50 text-emerald-200`}
            {...bindTap('heal')}
          >
            <Heart className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Toggle stealth"
            className={`${baseBtn} w-11 h-11 ${stealth ? 'border-emerald-400/70 bg-emerald-950/70 text-emerald-200' : ''}`}
            {...bindTap('stealth')}
          >
            <EyeOff className="w-4 h-4" />
          </button>
          <button type="button" aria-label="Smoke bomb" className={`${baseBtn} w-11 h-11`} {...bindTap('smoke')}>
            <Cloud className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Special attack"
            className={`${baseBtn} w-11 h-11 border-amber-400/50 text-amber-200`}
            {...bindTap('special')}
          >
            <Flame className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Dash"
            className={`${baseBtn} w-11 h-11`}
            {...bindTap('dash')}
          >
            <Wind className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label={`Throw ${weapon}`}
            className={`${baseBtn} w-14 h-14 text-xs font-medium`}
            {...bindTap('throw')}
          >
            <Crosshair className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Sword attack"
            className={`${baseBtn} w-16 h-16 border-red-500/70 bg-red-950/70 text-red-100`}
            {...bindTap('attack')}
          >
            <Swords className="w-6 h-6" />
          </button>
          <button
            type="button"
            aria-label="Jump"
            className={`${baseBtn} w-16 h-16 text-xs font-semibold`}
            {...bindHold('jump')}
          >
            Jump
          </button>
        </div>
      </div>
    </div>
  );
}
