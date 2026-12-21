import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Pause, Play, RotateCcw, Users, Cpu, X, BookOpen, Gamepad2, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Move } from 'lucide-react';
import { sound } from './game/audio';
import { FightingEngine } from './game/engine';
import { ArenaRenderer } from './game/renderer';
import { FIGHTER_LIST, ROSTER, STAGE_LIST } from './game/roster';
import { Difficulty, FighterId, GameMode, HudSnapshot, InputState, StageId } from './game/types';

function makeEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    light: false,
    heavy: false,
    special: false,
    super: false,
    lightJust: false,
    heavyJust: false,
    specialJust: false,
    superJust: false,
    upJust: false,
    dashFwdJust: false,
    dashBackJust: false,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FightingEngine | null>(null);
  const rendererRef = useRef<ArenaRenderer | null>(null);

  const [mode, setMode] = useState<GameMode>('cpu');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [p1Id, setP1Id] = useState<FighterId>('kenji');
  const [p2Id, setP2Id] = useState<FighterId>('vera');
  const [stageId, setStageId] = useState<StageId>('overpass');
  const [selectTarget, setSelectTarget] = useState<0 | 1>(0);
  const [showMoves, setShowMoves] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerHeight <= 540 ||
      window.innerWidth <= 900
    );
  });
  const [padKnobs, setPadKnobs] = useState([
    { x: 0, y: 0, left: false, right: false, up: false, down: false, active: false },
    { x: 0, y: 0, left: false, right: false, up: false, down: false, active: false },
  ]);
  const padRefs = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null]);
  const padPointerIdsRef = useRef<[number | null, number | null]>([null, null]);
  const padPrevUpsRef = useRef<[boolean, boolean]>([false, false]);
  const padPrevDirsRef = useRef<[{ dir: -1 | 0 | 1; t: number }, { dir: -1 | 0 | 1; t: number }]>([
    { dir: 0, t: 0 },
    { dir: 0, t: 0 },
  ]);
  const [pressedBtns, setPressedBtns] = useState<Record<string, boolean>>({});
  type BtnSizePreset = 'sm' | 'md' | 'lg';
  const BTN_SIZE_KEY = 'iron_alley_btn_size_v1';
  const [btnSize, setBtnSize] = useState<BtnSizePreset>(() => {
    if (typeof window === 'undefined') return 'md';
    try {
      const saved = window.localStorage.getItem(BTN_SIZE_KEY);
      if (saved === 'sm' || saved === 'md' || saved === 'lg') return saved;
    } catch {
      // ignore storage errors
    }
    return 'md';
  });
  const [isPortraitPhone, setIsPortraitPhone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isTouchLike = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 900;
    return isTouchLike && window.innerHeight > window.innerWidth && window.innerWidth <= 900;
  });
  const [stageDims, setStageDims] = useState<{ w: number; h: number }>(() => {
    if (typeof window === 'undefined') return { w: 1280, h: 720 };
    const isTouchLike = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 900;
    const rotated = isTouchLike && window.innerHeight > window.innerWidth && window.innerWidth <= 900;
    return rotated ? { w: window.innerHeight, h: window.innerWidth } : { w: window.innerWidth, h: window.innerHeight };
  });
  const isRotatedRef = useRef<boolean>(isPortraitPhone);

  type CtrlKey = 'p1Pad' | 'p1Btns' | 'p2Pad' | 'p2Btns';
  type Offset = { dx: number; dy: number };
  type ModeOffsets = Record<GameMode, Record<CtrlKey, Offset>>;
  const makeDefaultCtrlMap = (): Record<CtrlKey, Offset> => ({
    p1Pad: { dx: 0, dy: 0 },
    p1Btns: { dx: 0, dy: 0 },
    p2Pad: { dx: 0, dy: 0 },
    p2Btns: { dx: 0, dy: 0 },
  });
  const DEFAULT_MODE_OFFSETS: ModeOffsets = {
    cpu: makeDefaultCtrlMap(),
    local: makeDefaultCtrlMap(),
  };
  const CTRL_STORAGE_KEY = 'iron_alley_ctrl_offsets_v2';
  const [modeOffsets, setModeOffsets] = useState<ModeOffsets>(() => {
    if (typeof window === 'undefined') return DEFAULT_MODE_OFFSETS;
    try {
      const raw = window.localStorage.getItem(CTRL_STORAGE_KEY);
      if (!raw) return DEFAULT_MODE_OFFSETS;
      const parsed = JSON.parse(raw) as Partial<ModeOffsets>;
      return {
        cpu: { ...makeDefaultCtrlMap(), ...(parsed.cpu ?? {}) },
        local: { ...makeDefaultCtrlMap(), ...(parsed.local ?? {}) },
      };
    } catch {
      return DEFAULT_MODE_OFFSETS;
    }
  });
  const ctrlOffsets = modeOffsets[mode];
  const [draggingCtrl, setDraggingCtrl] = useState<CtrlKey | null>(null);
  const [dragZoneRect, setDragZoneRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    label: string;
    color: 'amber' | 'cyan';
  } | null>(null);
  const ctrlDragRef = useRef<{
    key: CtrlKey;
    pointerId: number;
    startX: number;
    startY: number;
    baseDx: number;
    baseDy: number;
    elRect: { left: number; top: number; width: number; height: number };
    zone: { left: number; top: number; right: number; bottom: number; label: string; color: 'amber' | 'cyan' };
  } | null>(null);
  const ctrlLastTapRef = useRef<Record<CtrlKey, number>>({ p1Pad: 0, p1Btns: 0, p2Pad: 0, p2Btns: 0 });
  const ctrlBoxRefs = useRef<Partial<Record<CtrlKey, HTMLDivElement | null>>>({});

  // Live keyboard state refs for zero-latency polling
  const keysRef = useRef<Set<string>>(new Set());
  const p1JustRef = useRef<Partial<InputState>>({});
  const p2JustRef = useRef<Partial<InputState>>({});
  const lastTapRef = useRef<{ p1: { code: string; t: number }; p2: { code: string; t: number } }>({
    p1: { code: '', t: 0 },
    p2: { code: '', t: 0 },
  });

  useEffect(() => {
    const engine = new FightingEngine((snapshot) => {
      setHud(snapshot);
    });
    const renderer = new ArenaRenderer();
    engineRef.current = engine;
    rendererRef.current = renderer;

    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      sound.unlock();

      if (code === 'Escape' || code === 'KeyP') {
        if (engineRef.current?.phase === 'PLAYING' || engineRef.current?.phase === 'PAUSED') {
          engineRef.current.togglePause();
        }
        return;
      }
      if (code === 'KeyM') {
        const next = !sound.muted;
        sound.setMuted(next);
        setMuted(next);
        return;
      }

      keysRef.current.add(code);
      const now = performance.now();

      // P1 double-tap dash
      if (code === 'KeyA' || code === 'KeyD') {
        const last = lastTapRef.current.p1;
        if (last.code === code && now - last.t < 240) {
          const f1 = engineRef.current?.fighters[0];
          const isFwd = f1 ? (code === 'KeyD' ? f1.facing === 1 : f1.facing === -1) : code === 'KeyD';
          if (isFwd) p1JustRef.current.dashFwdJust = true;
          else p1JustRef.current.dashBackJust = true;
          last.code = '';
        } else {
          lastTapRef.current.p1 = { code, t: now };
        }
      }

      // P2 double-tap dash
      if (code === 'ArrowLeft' || code === 'ArrowRight') {
        const last = lastTapRef.current.p2;
        if (last.code === code && now - last.t < 240) {
          const f2 = engineRef.current?.fighters[1];
          const isFwd = f2 ? (code === 'ArrowRight' ? f2.facing === 1 : f2.facing === -1) : code === 'ArrowLeft';
          if (isFwd) p2JustRef.current.dashFwdJust = true;
          else p2JustRef.current.dashBackJust = true;
          last.code = '';
        } else {
          lastTapRef.current.p2 = { code, t: now };
        }
      }

      // P1 action triggers
      if (code === 'KeyW') p1JustRef.current.upJust = true;
      if (code === 'KeyF') p1JustRef.current.lightJust = true;
      if (code === 'KeyG') p1JustRef.current.heavyJust = true;
      if (code === 'KeyH') p1JustRef.current.specialJust = true;
      if (code === 'KeyR') p1JustRef.current.superJust = true;
      if (code === 'ShiftLeft') {
        const f1 = engineRef.current?.fighters[0];
        if (f1 && keysRef.current.has('KeyA')) p1JustRef.current.dashBackJust = true;
        else p1JustRef.current.dashFwdJust = true;
      }

      // P2 action triggers
      if (code === 'ArrowUp') p2JustRef.current.upJust = true;
      if (code === 'KeyJ' || code === 'Numpad1') p2JustRef.current.lightJust = true;
      if (code === 'KeyK' || code === 'Numpad2') p2JustRef.current.heavyJust = true;
      if (code === 'KeyL' || code === 'Numpad3') p2JustRef.current.specialJust = true;
      if (code === 'KeyU' || code === 'Numpad4') p2JustRef.current.superJust = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const handleBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    // Resize canvas cleanly to crisp DPR using visualViewport so mobile bars never clip controls
    const readViewport = () => {
      const vv = window.visualViewport;
      return {
        vw: Math.round(vv?.width ?? window.innerWidth),
        vh: Math.round(vv?.height ?? window.innerHeight),
      };
    };

    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { vw, vh } = readViewport();
      const isTouchLike =
        window.matchMedia('(pointer: coarse)').matches ||
        vh <= 540 ||
        vw <= 900;
      if (isTouchLike) {
        setTouchEnabled(true);
      }
      const portrait =
        (window.matchMedia('(pointer: coarse)').matches || vw <= 900) &&
        vh > vw &&
        vw <= 900;
      isRotatedRef.current = portrait;
      setIsPortraitPhone(portrait);
      const sw = portrait ? vh : vw;
      const sh = portrait ? vw : vh;
      setStageDims({ w: sw, h: sh });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(sw * dpr);
      canvas.height = Math.floor(sh * dpr);
      canvas.style.width = `${sw}px`;
      canvas.style.height = `${sh}px`;
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    window.visualViewport?.addEventListener('resize', resize);

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const k = keysRef.current;
      const p1: InputState = {
        ...makeEmptyInput(),
        left: k.has('KeyA'),
        right: k.has('KeyD'),
        up: k.has('KeyW'),
        down: k.has('KeyS'),
        light: k.has('KeyF'),
        heavy: k.has('KeyG'),
        special: k.has('KeyH'),
        super: k.has('KeyR'),
        ...p1JustRef.current,
      };
      const p2: InputState = {
        ...makeEmptyInput(),
        left: k.has('ArrowLeft'),
        right: k.has('ArrowRight'),
        up: k.has('ArrowUp'),
        down: k.has('ArrowDown'),
        light: k.has('KeyJ') || k.has('Numpad1'),
        heavy: k.has('KeyK') || k.has('Numpad2'),
        special: k.has('KeyL') || k.has('Numpad3'),
        super: k.has('KeyU') || k.has('Numpad4'),
        ...p2JustRef.current,
      };

      p1JustRef.current = {};
      p2JustRef.current = {};

      engine.step(dt, p1, p2);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const { vw, vh } = readViewport();
          const sw = isRotatedRef.current ? vh : vw;
          const sh = isRotatedRef.current ? vw : vh;
          renderer.render(ctx, engine, sw, sh);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, []);

  // Keep engine selections in sync
  useEffect(() => {
    engineRef.current?.setSelections(p1Id, p2Id, stageId, mode, difficulty);
  }, [p1Id, p2Id, stageId, mode, difficulty]);

  const toggleMute = () => {
    const next = !muted;
    sound.setMuted(next);
    setMuted(next);
  };

  const handleSelectFighter = (id: FighterId) => {
    sound.unlock();
    sound.playUiSelect();
    if (mode === 'cpu' || selectTarget === 0) {
      setP1Id(id);
      if (mode === 'local') setSelectTarget(1);
    } else {
      setP2Id(id);
      setSelectTarget(0);
    }
  };

  const PLAYER_KEYS = [
    { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH', super: 'KeyR' },
    { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', light: 'KeyJ', heavy: 'KeyK', special: 'KeyL', super: 'KeyU' },
  ] as const;

  const getStageSize = () => {
    const vv = window.visualViewport;
    const vw = Math.round(vv?.width ?? window.innerWidth);
    const vh = Math.round(vv?.height ?? window.innerHeight);
    return isRotatedRef.current ? { w: vh, h: vw } : { w: vw, h: vh };
  };

  const toLocalPoint = (clientX: number, clientY: number) => {
    if (!isRotatedRef.current) return { x: clientX, y: clientY };
    const vw = window.visualViewport?.width ?? window.innerWidth;
    return { x: clientY, y: vw - clientX };
  };

  const getLocalRect = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    if (!isRotatedRef.current) {
      return { left: r.left, top: r.top, width: r.width, height: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    }
    const c = toLocalPoint(r.left + r.width / 2, r.top + r.height / 2);
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    return { left: c.x - width / 2, top: c.y - height / 2, width, height, cx: c.x, cy: c.y };
  };

  const updatePadFromPoint = (slot: 0 | 1, clientX: number, clientY: number, isStart: boolean) => {
    const el = padRefs.current[slot];
    if (!el) return;
    const map = PLAYER_KEYS[slot];
    const justRef = slot === 0 ? p1JustRef : p2JustRef;
    const rect = getLocalRect(el);
    const pt = toLocalPoint(clientX, clientY);
    const maxR = rect.width * 0.36;
    let dx = pt.x - rect.cx;
    let dy = pt.y - rect.cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    const nx = dx / maxR;
    const ny = dy / maxR;
    const left = nx < -0.22;
    const right = nx > 0.22;
    const up = ny < -0.34;
    const down = ny > 0.34;

    if (left) keysRef.current.add(map.left);
    else keysRef.current.delete(map.left);

    if (right) keysRef.current.add(map.right);
    else keysRef.current.delete(map.right);

    if (up) {
      keysRef.current.add(map.up);
      if (!padPrevUpsRef.current[slot]) justRef.current.upJust = true;
    } else {
      keysRef.current.delete(map.up);
    }
    padPrevUpsRef.current[slot] = up;

    if (down) keysRef.current.add(map.down);
    else keysRef.current.delete(map.down);

    // Quick double-tap left/right on round pad triggers dash
    if (isStart && (left || right)) {
      const dir: -1 | 1 = left ? -1 : 1;
      const now = performance.now();
      const prev = padPrevDirsRef.current[slot];
      if (prev.dir === dir && now - prev.t < 260) {
        const fighter = engineRef.current?.fighters[slot];
        const isFwd = fighter ? fighter.facing === dir : slot === 0 ? dir === 1 : dir === -1;
        if (isFwd) justRef.current.dashFwdJust = true;
        else justRef.current.dashBackJust = true;
        padPrevDirsRef.current[slot] = { dir: 0, t: 0 };
      } else {
        padPrevDirsRef.current[slot] = { dir, t: now };
      }
    }

    setPadKnobs((prev) => {
      const next = [...prev];
      next[slot] = { x: dx, y: dy, left, right, up, down, active: true };
      return next;
    });
  };

  const resetPad = (slot: 0 | 1) => {
    const map = PLAYER_KEYS[slot];
    padPointerIdsRef.current[slot] = null;
    padPrevUpsRef.current[slot] = false;
    keysRef.current.delete(map.left);
    keysRef.current.delete(map.right);
    keysRef.current.delete(map.up);
    keysRef.current.delete(map.down);
    setPadKnobs((prev) => {
      const next = [...prev];
      next[slot] = { x: 0, y: 0, left: false, right: false, up: false, down: false, active: false };
      return next;
    });
  };

  const handlePadPointerDown = (slot: 0 | 1, e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    sound.unlock();
    padPointerIdsRef.current[slot] = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePadFromPoint(slot, e.clientX, e.clientY, true);
  };

  const handlePadPointerMove = (slot: 0 | 1, e: React.PointerEvent<HTMLDivElement>) => {
    if (padPointerIdsRef.current[slot] !== e.pointerId) return;
    e.preventDefault();
    updatePadFromPoint(slot, e.clientX, e.clientY, false);
  };

  const handlePadPointerUp = (slot: 0 | 1, e: React.PointerEvent<HTMLDivElement>) => {
    if (padPointerIdsRef.current[slot] !== e.pointerId) return;
    e.preventDefault();
    resetPad(slot);
  };

  const handleFightBtnDown = (slot: 0 | 1, action: 'light' | 'heavy' | 'special' | 'super', e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    sound.unlock();
    const code = PLAYER_KEYS[slot][action];
    const justRef = slot === 0 ? p1JustRef : p2JustRef;
    e.currentTarget.setPointerCapture(e.pointerId);
    keysRef.current.add(code);
    setPressedBtns((prev) => ({ ...prev, [code]: true }));
    if (action === 'light') justRef.current.lightJust = true;
    if (action === 'heavy') justRef.current.heavyJust = true;
    if (action === 'special') justRef.current.specialJust = true;
    if (action === 'super') justRef.current.superJust = true;
  };

  const handleFightBtnUp = (slot: 0 | 1, action: 'light' | 'heavy' | 'special' | 'super', e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const code = PLAYER_KEYS[slot][action];
    keysRef.current.delete(code);
    setPressedBtns((prev) => {
      if (!prev[code]) return prev;
      const next = { ...prev };
      delete next[code];
      return next;
    });
  };

  const getAllowedZone = (key: CtrlKey, activeMode: GameMode, vw: number, vh: number) => {
    const pad = 10;
    const top = Math.round(vh * (vh <= 500 ? 0.44 : 0.54));
    const bottom = vh - pad;
    if (activeMode === 'cpu') {
      if (key === 'p1Pad') {
        return { left: pad, top, right: Math.round(vw * 0.42), bottom, label: 'Move Zone', color: 'amber' as const };
      }
      return { left: Math.round(vw * 0.58), top, right: vw - pad, bottom, label: 'Attack Zone', color: 'amber' as const };
    }
    if (key === 'p1Pad' || key === 'p1Btns') {
      return { left: pad, top, right: Math.round(vw * 0.48), bottom, label: 'P1 Zone', color: 'amber' as const };
    }
    return { left: Math.round(vw * 0.52), top, right: vw - pad, bottom, label: 'P2 Zone', color: 'cyan' as const };
  };

  const persistOffsets = (next: ModeOffsets) => {
    try {
      window.localStorage.setItem(CTRL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota / privacy errors
    }
  };

  const resetAllCtrlOffsets = () => {
    setModeOffsets((prev) => {
      const next: ModeOffsets = { ...prev, [mode]: makeDefaultCtrlMap() };
      persistOffsets(next);
      return next;
    });
  };

  // Clamp saved positions back inside their allowed zones on viewport resize/rotation
  useEffect(() => {
    const handleZoneClamp = () => {
      const { w: vw, h: vh } = getStageSize();
      setModeOffsets((prev) => {
        let changed = false;
        const curMap = { ...prev[mode] };
        (Object.keys(curMap) as CtrlKey[]).forEach((key) => {
          const box = ctrlBoxRefs.current[key];
          if (!box) return;
          const cur = curMap[key];
          const rect = getLocalRect(box);
          const restLeft = rect.left - cur.dx;
          const restTop = rect.top - cur.dy;
          const zone = getAllowedZone(key, mode, vw, vh);
          const minDx = zone.left - restLeft;
          const maxDx = Math.max(minDx, zone.right - (restLeft + rect.width));
          const minDy = zone.top - restTop;
          const maxDy = Math.max(minDy, zone.bottom - (restTop + rect.height));
          const clampedDx = Math.max(minDx, Math.min(maxDx, cur.dx));
          const clampedDy = Math.max(minDy, Math.min(maxDy, cur.dy));
          if (clampedDx !== cur.dx || clampedDy !== cur.dy) {
            curMap[key] = { dx: clampedDx, dy: clampedDy };
            changed = true;
          }
        });
        if (!changed) return prev;
        const next: ModeOffsets = { ...prev, [mode]: curMap };
        persistOffsets(next);
        return next;
      });
    };
    window.addEventListener('resize', handleZoneClamp);
    window.addEventListener('orientationchange', handleZoneClamp);
    return () => {
      window.removeEventListener('resize', handleZoneClamp);
      window.removeEventListener('orientationchange', handleZoneClamp);
    };
  }, [mode]);

  const handleCtrlDragDown = (key: CtrlKey, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const now = performance.now();
    if (now - ctrlLastTapRef.current[key] < 280) {
      ctrlLastTapRef.current[key] = 0;
      setModeOffsets((prev) => {
        const next: ModeOffsets = {
          ...prev,
          [mode]: { ...prev[mode], [key]: { dx: 0, dy: 0 } },
        };
        persistOffsets(next);
        return next;
      });
      return;
    }
    ctrlLastTapRef.current[key] = now;
    const box = ctrlBoxRefs.current[key];
    if (!box) return;
    const cur = modeOffsets[mode][key];
    const { w: sw, h: sh } = getStageSize();
    const zone = getAllowedZone(key, mode, sw, sh);
    const pt = toLocalPoint(e.clientX, e.clientY);
    const rect = getLocalRect(box);
    ctrlDragRef.current = {
      key,
      pointerId: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      baseDx: cur.dx,
      baseDy: cur.dy,
      elRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      zone,
    };
    setDraggingCtrl(key);
    setDragZoneRect({
      left: zone.left,
      top: zone.top,
      width: Math.max(0, zone.right - zone.left),
      height: Math.max(0, zone.bottom - zone.top),
      label: zone.label,
      color: zone.color,
    });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCtrlDragMove = (key: CtrlKey, e: React.PointerEvent<HTMLButtonElement>) => {
    const d = ctrlDragRef.current;
    if (!d || d.key !== key || d.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const pt = toLocalPoint(e.clientX, e.clientY);
    const rawDx = d.baseDx + (pt.x - d.startX);
    const rawDy = d.baseDy + (pt.y - d.startY);
    const restLeft = d.elRect.left - d.baseDx;
    const restTop = d.elRect.top - d.baseDy;
    const minDx = d.zone.left - restLeft;
    const maxDx = Math.max(minDx, d.zone.right - (restLeft + d.elRect.width));
    const minDy = d.zone.top - restTop;
    const maxDy = Math.max(minDy, d.zone.bottom - (restTop + d.elRect.height));
    const dx = Math.max(minDx, Math.min(maxDx, rawDx));
    const dy = Math.max(minDy, Math.min(maxDy, rawDy));
    setModeOffsets((prev) => ({
      ...prev,
      [mode]: { ...prev[mode], [key]: { dx, dy } },
    }));
  };

  const handleCtrlDragUp = (key: CtrlKey, e: React.PointerEvent<HTMLButtonElement>) => {
    const d = ctrlDragRef.current;
    if (!d || d.key !== key || d.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    ctrlDragRef.current = null;
    setDraggingCtrl(null);
    setDragZoneRect(null);
    setModeOffsets((prev) => {
      persistOffsets(prev);
      return prev;
    });
  };

  const cycleBtnSize = () => {
    const next: BtnSizePreset = btnSize === 'sm' ? 'md' : btnSize === 'md' ? 'lg' : 'sm';
    setBtnSize(next);
    try {
      window.localStorage.setItem(BTN_SIZE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const startFightWithOrientation = () => {
    sound.unlock();
    const { w: sw, h: sh } = getStageSize();
    const isPhone =
      window.matchMedia('(pointer: coarse)').matches ||
      Math.min(sw, sh) <= 600 ||
      sw <= 900;
    if (isPhone) {
      setTouchEnabled(true);
    }
    engineRef.current?.startMatch();
  };

  const sizeScale = btnSize === 'sm' ? 0.86 : btnSize === 'lg' ? 1.15 : 1;
  const localScale = btnSize === 'sm' ? 0.86 : btnSize === 'lg' ? 1.12 : 1;
  const s1 = (px: number) => Math.round(px * sizeScale);
  const s2 = (px: number) => Math.round(px * localScale);

  const hasMovedCtrls = Object.values(ctrlOffsets).some((o) => Math.abs(o.dx) > 1 || Math.abs(o.dy) > 1);

  const phase = hud?.phase ?? 'TITLE_MENU';
  const f1 = hud?.fighters[0];
  const f2 = hud?.fighters[1];
  const isFightHudVisible = phase === 'ROUND_INTRO' || phase === 'PLAYING' || phase === 'PAUSED' || phase === 'ROUND_OVER' || phase === 'MATCH_OVER';
  const compactHorizontal = isPortraitPhone || stageDims.h <= 500;

  // Ensure touch controls stay clamped inside the visible limits view whenever entering a fight, changing mode, or resizing buttons
  useEffect(() => {
    if (phase !== 'ROUND_INTRO' && phase !== 'PLAYING') return;
    if (!touchEnabled) return;
    const raf = requestAnimationFrame(() => {
      const { w: vw, h: vh } = getStageSize();
      setModeOffsets((prev) => {
        let changed = false;
        const curMap = { ...prev[mode] };
        (Object.keys(curMap) as CtrlKey[]).forEach((key) => {
          const box = ctrlBoxRefs.current[key];
          if (!box) return;
          const cur = curMap[key];
          const rect = getLocalRect(box);
          const restLeft = rect.left - cur.dx;
          const restTop = rect.top - cur.dy;
          const zone = getAllowedZone(key, mode, vw, vh);
          const minDx = zone.left - restLeft;
          const maxDx = Math.max(minDx, zone.right - (restLeft + rect.width));
          const minDy = zone.top - restTop;
          const maxDy = Math.max(minDy, zone.bottom - (restTop + rect.height));
          const clampedDx = Math.max(minDx, Math.min(maxDx, cur.dx));
          const clampedDy = Math.max(minDy, Math.min(maxDy, cur.dy));
          if (clampedDx !== cur.dx || clampedDy !== cur.dy) {
            curMap[key] = { dx: clampedDx, dy: clampedDy };
            changed = true;
          }
        });
        if (!changed) return prev;
        const next: ModeOffsets = { ...prev, [mode]: curMap };
        persistOffsets(next);
        return next;
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [phase, mode, btnSize, touchEnabled, stageDims.w, stageDims.h]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0B0D11] text-[#F4F1EA]">
      {/* Auto-rotated horizontal stage on portrait phones; normal full-viewport stage otherwise */}
      <div
        className={isPortraitPhone ? 'absolute left-1/2 top-1/2 overflow-hidden bg-[#0B0D11]' : 'relative h-full w-full overflow-hidden bg-[#0B0D11]'}
        style={
          isPortraitPhone
            ? {
                width: stageDims.w,
                height: stageDims.h,
                transform: 'translate(-50%, -50%) rotate(90deg)',
                transformOrigin: 'center center',
              }
            : undefined
        }
      >
      {/* Full-stage 2D Fighting Canvas */}
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Super Move radial screen flash */}
      {hud?.superFlashActive && (
        <div
          className="pointer-events-none absolute inset-0 z-20 animate-super-flash"
          style={{
            background: `radial-gradient(circle at center, ${hud.superFlashColor}66 0%, transparent 65%)`,
          }}
        />
      )}

      {/* Top Arcade HUD during fight */}
      {isFightHudVisible && f1 && f2 && (
        <header className={`pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between animate-hud-in ${
          compactHorizontal
            ? 'gap-2.5 px-3.5 pt-1.5'
            : 'gap-2.5 px-3 pt-2.5 sm:gap-5 sm:px-7 sm:pt-4'
        }`}>
          {/* Player 1 HUD */}
          <div className="flex min-w-0 flex-1 items-start gap-2 sm:gap-3.5">
            <div className={`relative shrink-0 overflow-hidden rounded-lg border-2 border-[#F4F1EA]/80 bg-[#181C22] ${compactHorizontal ? 'h-10 w-10' : 'h-11 w-11 sm:h-16 sm:w-16'}`}>
              <img
                src={f1.portraitUrl}
                alt={f1.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-display text-xl font-extrabold italic tracking-wide text-[#F4F1EA] sm:text-2xl leading-none truncate">
                    {f1.name}
                  </span>
                  <span className="text-[11px] font-medium text-[#A1A7B3] whitespace-nowrap">P1</span>
                  <div className="flex items-center gap-1 ml-1">
                    {[0, 1].map((idx) => (
                      <span
                        key={idx}
                        className={`h-2.5 w-2.5 rounded-sm border transition-colors ${
                          f1.roundsWon > idx
                            ? 'border-[#F59E0B] bg-[#F59E0B]'
                            : 'border-[#F4F1EA]/40 bg-transparent'
                        }`}
                        aria-label={f1.roundsWon > idx ? 'Round won' : 'Round open'}
                      />
                    ))}
                  </div>
                </div>
                <span className="font-mono-num text-xs font-bold text-[#F4F1EA]/90 sm:text-sm">
                  {f1.hp}
                </span>
              </div>

              {/* Health Bar */}
              <div className="relative h-4 w-full overflow-hidden rounded-sm border border-[#F4F1EA]/30 bg-[#0B0D11]/85 sm:h-5">
                <div
                  className="absolute inset-y-0 left-0 bg-[#F4F1EA]/70 transition-[width] duration-150"
                  style={{ width: `${Math.max(0, (f1.displayHp / f1.maxHp) * 100)}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 transition-[width] duration-75"
                  style={{
                    width: `${Math.max(0, (f1.hp / f1.maxHp) * 100)}%`,
                    background:
                      f1.hp / f1.maxHp < 0.25
                        ? 'linear-gradient(90deg, #DC2626, #F97316)'
                        : `linear-gradient(90deg, ${f1.accent}, #F59E0B)`,
                  }}
                />
              </div>

              {/* Fury & Guard row */}
              <div className="mt-1.5 flex items-center gap-2">
                <div className="relative h-2 flex-1 overflow-hidden rounded-sm bg-[#0B0D11]/85 border border-[#F4F1EA]/20">
                  <div
                    className="h-full transition-[width] duration-100"
                    style={{
                      width: `${f1.fury}%`,
                      background:
                        f1.fury >= 100
                          ? 'linear-gradient(90deg, #FDE047, #F97316)'
                          : f1.fxColor,
                    }}
                  />
                </div>
                <span className="font-mono-num text-[11px] font-bold whitespace-nowrap text-[#F4F1EA]/85">
                  {f1.fury >= 100 ? 'SUPER READY [R]' : `FURY ${f1.fury}%`}
                </span>
              </div>

              {f1.combo >= 2 && (
                <div className="mt-2 font-display text-2xl font-extrabold italic tracking-wide text-[#FCD34D] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {f1.combo} HIT COMBO
                </div>
              )}
            </div>
          </div>

          {/* Center Timer & Utility Buttons */}
          <div className="flex shrink-0 flex-col items-center gap-1.5 pt-0.5">
            <div className="flex h-12 min-w-[68px] items-center justify-center rounded-md border border-[#F4F1EA]/25 bg-[#0D1016]/90 px-3 sm:h-14 sm:min-w-[82px]">
              <span
                className={`font-mono-num text-3xl font-bold leading-none sm:text-4xl ${
                  hud.timer <= 15 ? 'text-[#F87171]' : 'text-[#F4F1EA]'
                }`}
              >
                {String(hud.timer).padStart(2, '0')}
              </span>
            </div>
            <div className="pointer-events-auto flex items-center gap-1">
              <button
                onClick={toggleMute}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className="flex h-6 w-6 items-center justify-center rounded bg-black/25 text-[#F4F1EA]/70 border border-white/15 hover:bg-black/45 hover:text-white transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
              </button>
              <button
                onClick={() => setTouchEnabled((v) => !v)}
                aria-label={touchEnabled ? 'Hide touch controls' : 'Show touch controls'}
                className={`flex h-6 w-6 items-center justify-center rounded border transition-colors cursor-pointer ${
                  touchEnabled
                    ? 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FDE68A]/90'
                    : 'border-white/15 bg-black/25 text-[#F4F1EA]/70 hover:bg-black/45 hover:text-white'
                }`}
              >
                <Gamepad2 className="h-3 w-3" />
              </button>
              {touchEnabled && (
                <button
                  onClick={cycleBtnSize}
                  aria-label={`Change button size (current: ${btnSize})`}
                  title={`Button size: ${btnSize.toUpperCase()}`}
                  className="flex h-6 min-w-6 items-center justify-center rounded border border-white/15 bg-black/20 px-1 font-display text-[10px] font-bold uppercase text-[#F4F1EA]/75 hover:bg-black/40 hover:text-white transition-colors cursor-pointer"
                >
                  {btnSize}
                </button>
              )}
              {touchEnabled && hasMovedCtrls && (
                <button
                  onClick={resetAllCtrlOffsets}
                  aria-label="Reset control positions"
                  title="Reset control positions"
                  className="flex h-6 w-6 items-center justify-center rounded bg-black/20 text-[#F4F1EA]/65 border border-white/15 hover:bg-black/40 hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
              {(phase === 'PLAYING' || phase === 'PAUSED') && (
                <button
                  onClick={() => engineRef.current?.togglePause()}
                  aria-label="Pause game"
                  className="flex h-6 w-6 items-center justify-center rounded bg-black/25 text-[#F4F1EA]/70 border border-white/15 hover:bg-black/45 hover:text-white transition-colors cursor-pointer"
                >
                  {phase === 'PAUSED' ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                </button>
              )}
            </div>
          </div>

          {/* Player 2 / CPU HUD */}
          <div className="flex min-w-0 flex-1 items-start gap-2 sm:gap-3.5 flex-row-reverse">
            <div className={`relative shrink-0 overflow-hidden rounded-lg border-2 border-[#F4F1EA]/80 bg-[#181C22] ${compactHorizontal ? 'h-10 w-10' : 'h-11 w-11 sm:h-16 sm:w-16'}`}>
              <img
                src={f2.portraitUrl}
                alt={f2.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover -scale-x-100"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-2 flex-row-reverse">
                <div className="flex items-center gap-2 min-w-0 flex-row-reverse">
                  <span className="font-display text-xl font-extrabold italic tracking-wide text-[#F4F1EA] sm:text-2xl leading-none truncate">
                    {f2.name}
                  </span>
                  <span className="text-[11px] font-medium text-[#A1A7B3] whitespace-nowrap">
                    {mode === 'cpu' ? 'CPU' : 'P2'}
                  </span>
                  <div className="flex items-center gap-1 mr-1">
                    {[0, 1].map((idx) => (
                      <span
                        key={idx}
                        className={`h-2.5 w-2.5 rounded-sm border transition-colors ${
                          f2.roundsWon > idx
                            ? 'border-[#F59E0B] bg-[#F59E0B]'
                            : 'border-[#F4F1EA]/40 bg-transparent'
                        }`}
                        aria-label={f2.roundsWon > idx ? 'Round won' : 'Round open'}
                      />
                    ))}
                  </div>
                </div>
                <span className="font-mono-num text-xs font-bold text-[#F4F1EA]/90 sm:text-sm">
                  {f2.hp}
                </span>
              </div>

              {/* Health Bar (drains inward from left toward center) */}
              <div className="relative h-4 w-full overflow-hidden rounded-sm border border-[#F4F1EA]/30 bg-[#0B0D11]/85 sm:h-5">
                <div
                  className="absolute inset-y-0 right-0 bg-[#F4F1EA]/70 transition-[width] duration-150"
                  style={{ width: `${Math.max(0, (f2.displayHp / f2.maxHp) * 100)}%` }}
                />
                <div
                  className="absolute inset-y-0 right-0 transition-[width] duration-75"
                  style={{
                    width: `${Math.max(0, (f2.hp / f2.maxHp) * 100)}%`,
                    background:
                      f2.hp / f2.maxHp < 0.25
                        ? 'linear-gradient(270deg, #DC2626, #F97316)'
                        : `linear-gradient(270deg, ${f2.accent}, #38BDF8)`,
                  }}
                />
              </div>

              {/* Fury & Guard row */}
              <div className="mt-1.5 flex items-center gap-2 flex-row-reverse">
                <div className="relative h-2 flex-1 overflow-hidden rounded-sm bg-[#0B0D11]/85 border border-[#F4F1EA]/20">
                  <div
                    className="ml-auto h-full transition-[width] duration-100"
                    style={{
                      width: `${f2.fury}%`,
                      background:
                        f2.fury >= 100
                          ? 'linear-gradient(270deg, #FDE047, #F97316)'
                          : f2.fxColor,
                    }}
                  />
                </div>
                <span className="font-mono-num text-[11px] font-bold whitespace-nowrap text-[#F4F1EA]/85">
                  {f2.fury >= 100 ? (mode === 'local' ? 'SUPER READY [U]' : 'SUPER READY') : `FURY ${f2.fury}%`}
                </span>
              </div>

              {f2.combo >= 2 && (
                <div className="mt-2 text-right font-display text-2xl font-extrabold italic tracking-wide text-[#FCD34D] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {f2.combo} HIT COMBO
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Center Kinetic Round / KO Banner */}
      {(phase === 'ROUND_INTRO' || phase === 'ROUND_OVER') && hud?.bannerText && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-4">
          <div key={hud.bannerText} className="animate-banner-pop text-center">
            <h2
              className={`font-display text-7xl font-extrabold italic tracking-tight sm:text-8xl leading-none drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)] ${
                hud.bannerTone === 'crimson'
                  ? 'text-[#FB7185]'
                  : hud.bannerTone === 'emerald'
                  ? 'text-[#34D399]'
                  : 'text-[#FCD34D]'
              }`}
            >
              {hud.bannerText}
            </h2>
            {hud.bannerSubtext && (
              <p className="mt-2 font-display text-2xl font-bold tracking-widest text-[#F4F1EA] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                {hud.bannerSubtext}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Quiet bottom control legend during active play (desktop when touch controls hidden) */}
      {(phase === 'PLAYING' || phase === 'ROUND_INTRO') && !touchEnabled && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 hidden items-center justify-between px-7 text-xs text-[#D6D2C7]/85 md:flex">
          <div className="flex items-center gap-2 font-medium drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            <span>Move A/D</span>
            <span aria-hidden="true">·</span>
            <span>Jump W</span>
            <span aria-hidden="true">·</span>
            <span>Crouch S</span>
            <span aria-hidden="true">·</span>
            <span>Light F</span>
            <span aria-hidden="true">·</span>
            <span>Heavy G</span>
            <span aria-hidden="true">·</span>
            <span>Special H</span>
            <span aria-hidden="true">·</span>
            <span>Super R</span>
          </div>
          <div className="flex items-center gap-2 font-medium drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            {mode === 'local' ? (
              <>
                <span>P2 Move Arrows</span>
                <span aria-hidden="true">·</span>
                <span>Light J</span>
                <span aria-hidden="true">·</span>
                <span>Heavy K</span>
                <span aria-hidden="true">·</span>
                <span>Special L</span>
                <span aria-hidden="true">·</span>
                <span>Super U</span>
              </>
            ) : (
              <>
                <span>Hold back to block</span>
                <span aria-hidden="true">·</span>
                <span>Double-tap to dash</span>
                <span aria-hidden="true">·</span>
                <span>Pause P</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Allowed Hand-Placement Boundary Guide (shown only while dragging a control) */}
      {(phase === 'PLAYING' || phase === 'ROUND_INTRO') && touchEnabled && dragZoneRect && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute z-20 rounded-xl border border-dashed transition-opacity ${
            dragZoneRect.color === 'cyan'
              ? 'border-[#38BDF8]/65 bg-[#38BDF8]/[0.08]'
              : 'border-[#F59E0B]/65 bg-[#F59E0B]/[0.08]'
          }`}
          style={{
            left: dragZoneRect.left,
            top: dragZoneRect.top,
            width: dragZoneRect.width,
            height: dragZoneRect.height,
          }}
        >
          <span
            className={`absolute left-2 top-1 font-display text-[10px] font-bold uppercase tracking-wider ${
              dragZoneRect.color === 'cyan' ? 'text-[#7DD3FC]/85' : 'text-[#FCD34D]/85'
            }`}
          >
            {dragZoneRect.label}
          </span>
        </div>
      )}

      {/* Visible Transparent Movable Round Touch Controls (1P vs CPU — shown in intro & active fight) */}
      {(phase === 'PLAYING' || phase === 'ROUND_INTRO') && touchEnabled && mode === 'cpu' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-40 flex items-end justify-between px-4 sm:bottom-3.5 sm:px-5">
          {/* Left Thumb: Movable Transparent Round Movement Pad */}
          <div
            ref={(el) => { ctrlBoxRefs.current.p1Pad = el; }}
            style={{ transform: `translate(${ctrlOffsets.p1Pad.dx}px, ${ctrlOffsets.p1Pad.dy}px)` }}
            className="pointer-events-auto relative"
          >
            <button
              type="button"
              onPointerDown={(e) => handleCtrlDragDown('p1Pad', e)}
              onPointerMove={(e) => handleCtrlDragMove('p1Pad', e)}
              onPointerUp={(e) => handleCtrlDragUp('p1Pad', e)}
              onPointerCancel={(e) => handleCtrlDragUp('p1Pad', e)}
              aria-label="Drag to move joystick, double-tap to reset"
              title="Drag to move · double-tap to reset"
              className={`absolute -top-4 left-1/2 z-10 flex h-5 w-5 -translate-x-1/2 touch-none items-center justify-center rounded-full border transition-colors ${
                draggingCtrl === 'p1Pad'
                  ? 'border-[#F59E0B] bg-[#F59E0B]/45 text-white'
                  : 'border-white/35 bg-black/30 text-white/70 hover:text-white'
              }`}
            >
              <Move className="h-2.5 w-2.5" />
            </button>
            <div
              ref={(el) => { padRefs.current[0] = el; }}
              onPointerDown={(e) => handlePadPointerDown(0, e)}
              onPointerMove={(e) => handlePadPointerMove(0, e)}
              onPointerUp={(e) => handlePadPointerUp(0, e)}
              onPointerCancel={(e) => handlePadPointerUp(0, e)}
              role="application"
              aria-label="Player 1 movement joystick"
              className="relative flex h-[84px] w-[84px] touch-none select-none items-center justify-center rounded-full border border-white/45 bg-black/22 sm:h-[94px] sm:w-[94px]"
            >
              <div className="pointer-events-none absolute h-12 w-12 rounded-full border border-white/20 sm:h-14 sm:w-14" />
              <ChevronUp className={`pointer-events-none absolute top-1 h-3 w-3 transition-colors ${padKnobs[0].up ? 'text-[#F59E0B]' : 'text-white/55'}`} />
              <ChevronDown className={`pointer-events-none absolute bottom-1 h-3 w-3 transition-colors ${padKnobs[0].down ? 'text-[#F59E0B]' : 'text-white/55'}`} />
              <ChevronLeft className={`pointer-events-none absolute left-1 h-3 w-3 transition-colors ${padKnobs[0].left ? 'text-[#F59E0B]' : 'text-white/55'}`} />
              <ChevronRight className={`pointer-events-none absolute right-1 h-3 w-3 transition-colors ${padKnobs[0].right ? 'text-[#F59E0B]' : 'text-white/55'}`} />
              <div
                className={`pointer-events-none flex h-8 w-8 items-center justify-center rounded-full border transition-colors sm:h-9 sm:w-9 ${
                  padKnobs[0].active ? 'border-[#F59E0B]/90 bg-[#F59E0B]/35' : 'border-white/55 bg-white/18'
                }`}
                style={{ transform: `translate(${padKnobs[0].x}px, ${padKnobs[0].y}px)` }}
              >
                <div className="h-2 w-2 rounded-full bg-white/75" />
              </div>
            </div>
          </div>

          {/* Right Thumb: Movable Transparent Varied-Size Elongated Fight Buttons */}
          <div
            ref={(el) => { ctrlBoxRefs.current.p1Btns = el; }}
            style={{
              transform: `translate(${ctrlOffsets.p1Btns.dx}px, ${ctrlOffsets.p1Btns.dy}px)`,
              width: s1(148),
              height: s1(100),
            }}
            className="pointer-events-auto relative touch-none select-none"
          >
            <button
              type="button"
              onPointerDown={(e) => handleCtrlDragDown('p1Btns', e)}
              onPointerMove={(e) => handleCtrlDragMove('p1Btns', e)}
              onPointerUp={(e) => handleCtrlDragUp('p1Btns', e)}
              onPointerCancel={(e) => handleCtrlDragUp('p1Btns', e)}
              aria-label="Drag to move fight buttons, double-tap to reset"
              title="Drag to move · double-tap to reset"
              className={`absolute -top-4 left-1/2 z-10 flex h-5 w-5 -translate-x-1/2 touch-none items-center justify-center rounded-full border transition-colors ${
                draggingCtrl === 'p1Btns'
                  ? 'border-[#F59E0B] bg-[#F59E0B]/45 text-white'
                  : 'border-white/35 bg-black/30 text-white/70 hover:text-white'
              }`}
            >
              <Move className="h-2.5 w-2.5" />
            </button>
            <button
              onPointerDown={(e) => handleFightBtnDown(0, 'special', e)}
              onPointerUp={(e) => handleFightBtnUp(0, 'special', e)}
              onPointerCancel={(e) => handleFightBtnUp(0, 'special', e)}
              aria-label="Special attack"
              style={{ width: s1(60), height: s1(36), left: s1(8), top: s1(6) }}
              className={`absolute flex touch-none items-center justify-center rounded-full border font-display text-[10px] font-bold uppercase tracking-wide transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                pressedBtns.KeyH ? 'scale-90 border-[#FBBF24] bg-[#F59E0B]/55 text-white' : 'border-[#F59E0B]/60 bg-[#F59E0B]/18 text-[#FDE68A]'
              }`}
            >
              Spec
            </button>
            <button
              onPointerDown={(e) => handleFightBtnDown(0, 'super', e)}
              onPointerUp={(e) => handleFightBtnUp(0, 'super', e)}
              onPointerCancel={(e) => handleFightBtnUp(0, 'super', e)}
              aria-label="Super move"
              style={{ width: s1(68), height: s1(46), right: 0, top: 0 }}
              className={`absolute flex touch-none items-center justify-center rounded-full border font-display text-[11px] font-bold uppercase tracking-wide transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                f1 && f1.fury >= 100
                  ? pressedBtns.KeyR
                    ? 'scale-90 border-[#FEF08A] bg-[#FB7185]/65 text-white'
                    : 'border-[#FDE047] bg-[#E11D48]/40 text-white shadow-[0_0_12px_rgba(244,63,94,0.5)]'
                  : 'border-white/35 bg-black/22 text-white/65'
              }`}
            >
              Sup
            </button>
            <button
              onPointerDown={(e) => handleFightBtnDown(0, 'light', e)}
              onPointerUp={(e) => handleFightBtnUp(0, 'light', e)}
              onPointerCancel={(e) => handleFightBtnUp(0, 'light', e)}
              aria-label="Punch attack"
              style={{ width: s1(66), height: s1(42), left: 0, bottom: s1(4) }}
              className={`absolute flex touch-none items-center justify-center rounded-full border font-display text-[11px] font-bold uppercase tracking-wide transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                pressedBtns.KeyF ? 'scale-90 border-white bg-white/40 text-white' : 'border-white/50 bg-black/25 text-white/95'
              }`}
            >
              Hit
            </button>
            <button
              onPointerDown={(e) => handleFightBtnDown(0, 'heavy', e)}
              onPointerUp={(e) => handleFightBtnUp(0, 'heavy', e)}
              onPointerCancel={(e) => handleFightBtnUp(0, 'heavy', e)}
              aria-label="Kick attack"
              style={{ width: s1(74), height: s1(46), right: s1(2), bottom: 0 }}
              className={`absolute flex touch-none items-center justify-center rounded-full border font-display text-[11px] font-bold uppercase tracking-wide transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                pressedBtns.KeyG ? 'scale-90 border-[#FDE68A] bg-[#F59E0B]/50 text-white' : 'border-white/50 bg-black/25 text-[#FDE68A]'
              }`}
            >
              Kick
            </button>
          </div>
        </div>
      )}

      {/* Visible Transparent Movable Dual 2P Local Touch Controls (shown in intro & active fight) */}
      {(phase === 'PLAYING' || phase === 'ROUND_INTRO') && touchEnabled && mode === 'local' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-40 flex items-end justify-between gap-2 px-3 sm:bottom-3.5 sm:px-4">
          {/* Player 1 Zone (Left — Amber accent) */}
          <div className="pointer-events-none flex items-end gap-1.5 sm:gap-2">
            <div
              ref={(el) => { ctrlBoxRefs.current.p1Pad = el; }}
              style={{ transform: `translate(${ctrlOffsets.p1Pad.dx}px, ${ctrlOffsets.p1Pad.dy}px)` }}
              className="pointer-events-auto relative flex flex-col items-center gap-0.5"
            >
              <div className="flex items-center gap-1">
                <span className="font-display text-[10px] font-bold tracking-wider text-[#FCD34D]/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  P1
                </span>
                <button
                  type="button"
                  onPointerDown={(e) => handleCtrlDragDown('p1Pad', e)}
                  onPointerMove={(e) => handleCtrlDragMove('p1Pad', e)}
                  onPointerUp={(e) => handleCtrlDragUp('p1Pad', e)}
                  onPointerCancel={(e) => handleCtrlDragUp('p1Pad', e)}
                  aria-label="Drag to move P1 joystick, double-tap to reset"
                  title="Drag to move · double-tap to reset"
                  className={`flex h-4 w-4 touch-none items-center justify-center rounded-full border transition-colors ${
                    draggingCtrl === 'p1Pad'
                      ? 'border-[#F59E0B] bg-[#F59E0B]/45 text-white'
                      : 'border-white/35 bg-black/30 text-white/70'
                  }`}
                >
                  <Move className="h-2.5 w-2.5" />
                </button>
              </div>
              <div
                ref={(el) => { padRefs.current[0] = el; }}
                onPointerDown={(e) => handlePadPointerDown(0, e)}
                onPointerMove={(e) => handlePadPointerMove(0, e)}
                onPointerUp={(e) => handlePadPointerUp(0, e)}
                onPointerCancel={(e) => handlePadPointerUp(0, e)}
                role="application"
                aria-label="Player 1 movement joystick"
                className="relative flex h-[74px] w-[74px] touch-none select-none items-center justify-center rounded-full border border-[#F59E0B]/55 bg-black/22 sm:h-[82px] sm:w-[82px]"
              >
                <ChevronUp className={`pointer-events-none absolute top-0.5 h-3 w-3 ${padKnobs[0].up ? 'text-[#F59E0B]' : 'text-white/55'}`} />
                <ChevronDown className={`pointer-events-none absolute bottom-0.5 h-3 w-3 ${padKnobs[0].down ? 'text-[#F59E0B]' : 'text-white/55'}`} />
                <ChevronLeft className={`pointer-events-none absolute left-0.5 h-3 w-3 ${padKnobs[0].left ? 'text-[#F59E0B]' : 'text-white/55'}`} />
                <ChevronRight className={`pointer-events-none absolute right-0.5 h-3 w-3 ${padKnobs[0].right ? 'text-[#F59E0B]' : 'text-white/55'}`} />
                <div
                  className={`pointer-events-none flex h-6 w-6 items-center justify-center rounded-full border sm:h-7 sm:w-7 ${
                    padKnobs[0].active ? 'border-[#F59E0B] bg-[#F59E0B]/40' : 'border-white/55 bg-white/18'
                  }`}
                  style={{ transform: `translate(${padKnobs[0].x}px, ${padKnobs[0].y}px)` }}
                >
                  <div className="h-1.5 w-1.5 rounded-full bg-white/75" />
                </div>
              </div>
            </div>

            <div
              ref={(el) => { ctrlBoxRefs.current.p1Btns = el; }}
              style={{ transform: `translate(${ctrlOffsets.p1Btns.dx}px, ${ctrlOffsets.p1Btns.dy}px)` }}
              className="pointer-events-auto relative grid grid-cols-2 items-end gap-1"
            >
              <button
                type="button"
                onPointerDown={(e) => handleCtrlDragDown('p1Btns', e)}
                onPointerMove={(e) => handleCtrlDragMove('p1Btns', e)}
                onPointerUp={(e) => handleCtrlDragUp('p1Btns', e)}
                onPointerCancel={(e) => handleCtrlDragUp('p1Btns', e)}
                aria-label="Drag to move P1 fight buttons, double-tap to reset"
                title="Drag to move · double-tap to reset"
                className={`absolute -top-5 left-1/2 z-10 flex h-4 w-4 -translate-x-1/2 touch-none items-center justify-center rounded-full border transition-colors ${
                  draggingCtrl === 'p1Btns'
                    ? 'border-[#F59E0B] bg-[#F59E0B]/45 text-white'
                    : 'border-white/35 bg-black/30 text-white/70'
                }`}
              >
                <Move className="h-2.5 w-2.5" />
              </button>
              <button
                onPointerDown={(e) => handleFightBtnDown(0, 'special', e)}
                onPointerUp={(e) => handleFightBtnUp(0, 'special', e)}
                onPointerCancel={(e) => handleFightBtnUp(0, 'special', e)}
                aria-label="Player 1 special attack"
                style={{ width: s2(46), height: s2(30) }}
                className={`justify-self-center flex touch-none select-none items-center justify-center rounded-full border font-display text-[9px] font-bold uppercase transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                  pressedBtns.KeyH ? 'scale-90 border-[#FBBF24] bg-[#F59E0B]/55 text-white' : 'border-[#F59E0B]/60 bg-[#F59E0B]/18 text-[#FDE68A]'
                }`}
              >
                Spec
              </button>
              <button
                onPointerDown={(e) => handleFightBtnDown(0, 'super', e)}
                onPointerUp={(e) => handleFightBtnUp(0, 'super', e)}
                onPointerCancel={(e) => handleFightBtnUp(0, 'super', e)}
                aria-label="Player 1 super move"
                style={{ width: s2(54), height: s2(36) }}
                className={`flex touch-none select-none items-center justify-center rounded-full border font-display text-[9px] font-bold uppercase transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                  f1 && f1.fury >= 100
                    ? pressedBtns.KeyR
                      ? 'scale-90 border-[#FEF08A] bg-[#FB7185]/65 text-white'
                      : 'border-[#FDE047] bg-[#E11D48]/40 text-white shadow-[0_0_10px_rgba(244,63,94,0.5)]'
                    : 'border-white/35 bg-black/22 text-white/65'
                }`}
              >
                Sup
              </button>
              <button
                onPointerDown={(e) => handleFightBtnDown(0, 'light', e)}
                onPointerUp={(e) => handleFightBtnUp(0, 'light', e)}
                onPointerCancel={(e) => handleFightBtnUp(0, 'light', e)}
                aria-label="Player 1 punch attack"
                style={{ width: s2(52), height: s2(33) }}
                className={`flex touch-none select-none items-center justify-center rounded-full border font-display text-[10px] font-bold uppercase transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                  pressedBtns.KeyF ? 'scale-90 border-white bg-white/40 text-white' : 'border-white/50 bg-black/25 text-white/95'
                }`}
              >
                Hit
              </button>
              <button
                onPointerDown={(e) => handleFightBtnDown(0, 'heavy', e)}
                onPointerUp={(e) => handleFightBtnUp(0, 'heavy', e)}
                onPointerCancel={(e) => handleFightBtnUp(0, 'heavy', e)}
                aria-label="Player 1 kick attack"
                style={{ width: s2(58), height: s2(37) }}
                className={`flex touch-none select-none items-center justify-center rounded-full border font-display text-[10px] font-bold uppercase transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                  pressedBtns.KeyG ? 'scale-90 border-[#FDE68A] bg-[#F59E0B]/50 text-white' : 'border-white/50 bg-black/25 text-[#FDE68A]'
                }`}
              >
                Kick
              </button>
            </div>
          </div>

          {/* Player 2 Zone (Right — Mirrored Cyan accent) */}
          <div className="pointer-events-none flex items-end gap-1.5 sm:gap-2">
            <div
              ref={(el) => { ctrlBoxRefs.current.p2Btns = el; }}
              style={{ transform: `translate(${ctrlOffsets.p2Btns.dx}px, ${ctrlOffsets.p2Btns.dy}px)` }}
              className="pointer-events-auto relative grid grid-cols-2 items-end gap-1"
            >
              <button
                type="button"
                onPointerDown={(e) => handleCtrlDragDown('p2Btns', e)}
                onPointerMove={(e) => handleCtrlDragMove('p2Btns', e)}
                onPointerUp={(e) => handleCtrlDragUp('p2Btns', e)}
                onPointerCancel={(e) => handleCtrlDragUp('p2Btns', e)}
                aria-label="Drag to move P2 fight buttons, double-tap to reset"
                title="Drag to move · double-tap to reset"
                className={`absolute -top-5 left-1/2 z-10 flex h-4 w-4 -translate-x-1/2 touch-none items-center justify-center rounded-full border transition-colors ${
                  draggingCtrl === 'p2Btns'
                    ? 'border-[#38BDF8] bg-[#38BDF8]/45 text-white'
                    : 'border-white/35 bg-black/30 text-white/70'
                }`}
              >
                <Move className="h-2.5 w-2.5" />
              </button>
              <button
                onPointerDown={(e) => handleFightBtnDown(1, 'super', e)}
                onPointerUp={(e) => handleFightBtnUp(1, 'super', e)}
                onPointerCancel={(e) => handleFightBtnUp(1, 'super', e)}
                aria-label="Player 2 super move"
                style={{ width: s2(54), height: s2(36) }}
                className={`flex touch-none select-none items-center justify-center rounded-full border font-display text-[9px] font-bold uppercase transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                  f2 && f2.fury >= 100
                    ? pressedBtns.KeyU
                      ? 'scale-90 border-[#FEF08A] bg-[#FB7185]/65 text-white'
                      : 'border-[#FDE047] bg-[#E11D48]/40 text-white shadow-[0_0_10px_rgba(244,63,94,0.5)]'
                    : 'border-white/35 bg-black/22 text-white/65'
                }`}
              >
                Sup
              </button>
              <button
                onPointerDown={(e) => handleFightBtnDown(1, 'special', e)}
                onPointerUp={(e) => handleFightBtnUp(1, 'special', e)}
                onPointerCancel={(e) => handleFightBtnUp(1, 'special', e)}
                aria-label="Player 2 special attack"
                style={{ width: s2(46), height: s2(30) }}
                className={`justify-self-center flex touch-none select-none items-center justify-center rounded-full border font-display text-[9px] font-bold uppercase transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                  pressedBtns.KeyL ? 'scale-90 border-[#7DD3FC] bg-[#38BDF8]/55 text-white' : 'border-[#38BDF8]/60 bg-[#38BDF8]/18 text-[#BAE6FD]'
                }`}
              >
                Spec
              </button>
              <button
                onPointerDown={(e) => handleFightBtnDown(1, 'heavy', e)}
                onPointerUp={(e) => handleFightBtnUp(1, 'heavy', e)}
                onPointerCancel={(e) => handleFightBtnUp(1, 'heavy', e)}
                aria-label="Player 2 kick attack"
                style={{ width: s2(58), height: s2(37) }}
                className={`flex touch-none select-none items-center justify-center rounded-full border font-display text-[10px] font-bold uppercase transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                  pressedBtns.KeyK ? 'scale-90 border-[#BAE6FD] bg-[#38BDF8]/50 text-white' : 'border-white/50 bg-black/25 text-[#BAE6FD]'
                }`}
              >
                Kick
              </button>
              <button
                onPointerDown={(e) => handleFightBtnDown(1, 'light', e)}
                onPointerUp={(e) => handleFightBtnUp(1, 'light', e)}
                onPointerCancel={(e) => handleFightBtnUp(1, 'light', e)}
                aria-label="Player 2 punch attack"
                style={{ width: s2(52), height: s2(33) }}
                className={`flex touch-none select-none items-center justify-center rounded-full border font-display text-[10px] font-bold uppercase transition-transform drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                  pressedBtns.KeyJ ? 'scale-90 border-white bg-white/40 text-white' : 'border-white/50 bg-black/25 text-white/95'
                }`}
              >
                Hit
              </button>
            </div>

            <div
              ref={(el) => { ctrlBoxRefs.current.p2Pad = el; }}
              style={{ transform: `translate(${ctrlOffsets.p2Pad.dx}px, ${ctrlOffsets.p2Pad.dy}px)` }}
              className="pointer-events-auto relative flex flex-col items-center gap-0.5"
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onPointerDown={(e) => handleCtrlDragDown('p2Pad', e)}
                  onPointerMove={(e) => handleCtrlDragMove('p2Pad', e)}
                  onPointerUp={(e) => handleCtrlDragUp('p2Pad', e)}
                  onPointerCancel={(e) => handleCtrlDragUp('p2Pad', e)}
                  aria-label="Drag to move P2 joystick, double-tap to reset"
                  title="Drag to move · double-tap to reset"
                  className={`flex h-4 w-4 touch-none items-center justify-center rounded-full border transition-colors ${
                    draggingCtrl === 'p2Pad'
                      ? 'border-[#38BDF8] bg-[#38BDF8]/45 text-white'
                      : 'border-white/35 bg-black/30 text-white/70'
                  }`}
                >
                  <Move className="h-2.5 w-2.5" />
                </button>
                <span className="font-display text-[10px] font-bold tracking-wider text-[#7DD3FC]/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  P2
                </span>
              </div>
              <div
                ref={(el) => { padRefs.current[1] = el; }}
                onPointerDown={(e) => handlePadPointerDown(1, e)}
                onPointerMove={(e) => handlePadPointerMove(1, e)}
                onPointerUp={(e) => handlePadPointerUp(1, e)}
                onPointerCancel={(e) => handlePadPointerUp(1, e)}
                role="application"
                aria-label="Player 2 movement joystick"
                className="relative flex h-[74px] w-[74px] touch-none select-none items-center justify-center rounded-full border border-[#38BDF8]/55 bg-black/22 sm:h-[82px] sm:w-[82px]"
              >
                <ChevronUp className={`pointer-events-none absolute top-0.5 h-3 w-3 ${padKnobs[1].up ? 'text-[#38BDF8]' : 'text-white/55'}`} />
                <ChevronDown className={`pointer-events-none absolute bottom-0.5 h-3 w-3 ${padKnobs[1].down ? 'text-[#38BDF8]' : 'text-white/55'}`} />
                <ChevronLeft className={`pointer-events-none absolute left-0.5 h-3 w-3 ${padKnobs[1].left ? 'text-[#38BDF8]' : 'text-white/55'}`} />
                <ChevronRight className={`pointer-events-none absolute right-0.5 h-3 w-3 ${padKnobs[1].right ? 'text-[#38BDF8]' : 'text-white/55'}`} />
                <div
                  className={`pointer-events-none flex h-6 w-6 items-center justify-center rounded-full border sm:h-7 sm:w-7 ${
                    padKnobs[1].active ? 'border-[#38BDF8] bg-[#38BDF8]/40' : 'border-white/55 bg-white/18'
                  }`}
                  style={{ transform: `translate(${padKnobs[1].x}px, ${padKnobs[1].y}px)` }}
                >
                  <div className="h-1.5 w-1.5 rounded-full bg-white/75" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TITLE & CHARACTER SELECT OVERLAY (full-bleed live arena behind) */}
      {phase === 'TITLE_MENU' && (
        <div className={`absolute inset-0 z-30 flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#090B0F]/72 via-[#090B0F]/42 to-[#090B0F]/88 ${
          compactHorizontal ? 'px-3.5 py-2' : 'px-5 py-5 sm:px-10 sm:py-7'
        }`}>
          {/* Top bar */}
          <div className="flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="./favicon.png"
                alt=""
                className={`shrink-0 rounded-xl border border-[#F4F1EA]/25 object-cover shadow-[0_4px_16px_rgba(0,0,0,0.65)] ${
                  compactHorizontal ? 'h-9 w-9' : 'h-12 w-12 sm:h-16 sm:w-16'
                }`}
              />
              <div className="min-w-0">
                <h1 className={`font-display font-extrabold italic tracking-tight text-[#F4F1EA] leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)] ${
                  compactHorizontal ? 'text-3xl' : 'text-5xl sm:text-7xl'
                }`}>
                  IRON ALLEY
                </h1>
                {!compactHorizontal && (
                  <p className="mt-1 text-xs font-medium text-[#D6D2C7]/85 sm:text-sm">
                    2D Street Fighter · Best of three rounds · Four fighters
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setShowMoves(true)}
                className={`flex items-center gap-1.5 rounded-md border border-[#F4F1EA]/25 bg-[#12161D]/85 font-semibold text-[#F4F1EA] hover:bg-[#1E2430] transition-colors cursor-pointer whitespace-nowrap ${
                  compactHorizontal ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Move List
              </button>
              <button
                onClick={toggleMute}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className={`flex items-center justify-center rounded-md border border-[#F4F1EA]/25 bg-[#12161D]/85 text-[#F4F1EA] hover:bg-[#1E2430] transition-colors cursor-pointer ${
                  compactHorizontal ? 'h-7 w-7' : 'h-9 w-9'
                }`}
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Center-bottom selection deck keeping middle arena clear to watch attract-mode sparring */}
          <div className={`mx-auto w-full max-w-5xl shrink-0 ${compactHorizontal ? 'space-y-1.5' : 'space-y-3'}`}>
            {/* Mode + Difficulty + Stage Strip */}
            <div className={`flex items-center justify-between ${compactHorizontal ? 'flex-nowrap gap-1.5 overflow-x-auto' : 'flex-wrap gap-3'}`}>
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="flex items-center gap-0.5 rounded-md border border-[#F4F1EA]/20 bg-[#11151C]/90 p-0.5">
                  <button
                    onClick={() => {
                      sound.unlock();
                      sound.playUiSelect();
                      setMode('cpu');
                      setSelectTarget(0);
                    }}
                    className={`flex items-center gap-1 rounded font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      compactHorizontal ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
                    } ${
                      mode === 'cpu' ? 'bg-[#F59E0B] text-[#0B0D11]' : 'text-[#C8CDD6] hover:text-white'
                    }`}
                  >
                    <Cpu className="h-3 w-3" />
                    1P vs CPU
                  </button>
                  <button
                    onClick={() => {
                      sound.unlock();
                      sound.playUiSelect();
                      setMode('local');
                    }}
                    className={`flex items-center gap-1 rounded font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      compactHorizontal ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
                    } ${
                      mode === 'local' ? 'bg-[#F59E0B] text-[#0B0D11]' : 'text-[#C8CDD6] hover:text-white'
                    }`}
                  >
                    <Users className="h-3 w-3" />
                    2P Local
                  </button>
                </div>

                {mode === 'cpu' && (
                  <div className="flex items-center gap-0.5 rounded-md border border-[#F4F1EA]/20 bg-[#11151C]/90 p-0.5">
                    {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                      <button
                        key={d}
                        onClick={() => {
                          sound.unlock();
                          sound.playUiSelect();
                          setDifficulty(d);
                        }}
                        className={`rounded font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                          compactHorizontal ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
                        } ${
                          difficulty === d ? 'bg-[#F4F1EA] text-[#0B0D11]' : 'text-[#C8CDD6] hover:text-white'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Stage Switch */}
              <div className="flex items-center gap-1.5 shrink-0">
                {STAGE_LIST.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      sound.unlock();
                      sound.playUiSelect();
                      setStageId(st.id);
                    }}
                    className={`flex items-center overflow-hidden rounded-md border transition-colors cursor-pointer ${
                      compactHorizontal ? 'gap-1.5 pr-2' : 'gap-2.5 pr-3'
                    } ${
                      stageId === st.id
                        ? 'border-[#F59E0B] bg-[#181C24]/95 text-[#F4F1EA]'
                        : 'border-[#F4F1EA]/20 bg-[#11151C]/80 text-[#AEB4C0] hover:border-[#F4F1EA]/45'
                    }`}
                  >
                    <img
                      src={st.backgroundUrl}
                      alt={st.name}
                      referrerPolicy="no-referrer"
                      className={compactHorizontal ? 'h-7 w-11 object-cover' : 'h-10 w-16 object-cover'}
                    />
                    <div className="text-left leading-tight">
                      <div className={`${compactHorizontal ? 'text-[10px]' : 'text-xs'} font-semibold whitespace-nowrap`}>{st.name}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Fighter Roster Strip — always 4 columns in horizontal phone view */}
            <div className={`grid ${compactHorizontal ? 'grid-cols-4 gap-1.5' : 'grid-cols-2 gap-3 sm:grid-cols-4'}`}>
              {FIGHTER_LIST.map((fighter) => {
                const isP1 = p1Id === fighter.id;
                const isP2 = p2Id === fighter.id;
                return (
                  <button
                    key={fighter.id}
                    onClick={() => handleSelectFighter(fighter.id)}
                    className={`group relative flex items-center overflow-hidden rounded-lg border text-left transition-all cursor-pointer ${
                      compactHorizontal ? 'gap-2 p-1.5' : 'gap-3 p-2'
                    } ${
                      isP1
                        ? 'border-[#F59E0B] bg-[#1A1F28]/95'
                        : isP2
                        ? 'border-[#38BDF8] bg-[#161C26]/95'
                        : 'border-[#F4F1EA]/20 bg-[#11151C]/88 hover:border-[#F4F1EA]/50'
                    }`}
                  >
                    <img
                      src={fighter.portraitUrl}
                      alt={fighter.name}
                      referrerPolicy="no-referrer"
                      className={`shrink-0 rounded-md object-cover transition-transform duration-200 group-hover:scale-105 ${
                        compactHorizontal ? 'h-10 w-10' : 'h-16 w-16'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`font-display font-extrabold italic tracking-wide text-[#F4F1EA] leading-none truncate ${
                          compactHorizontal ? 'text-lg' : 'text-2xl'
                        }`}>
                          {fighter.name}
                        </span>
                        <span className={`${compactHorizontal ? 'text-[9px]' : 'text-[11px]'} font-bold text-[#F59E0B] whitespace-nowrap`}>
                          {isP1 && isP2 ? 'P1/P2' : isP1 ? 'P1' : isP2 ? (mode === 'cpu' ? 'CPU' : 'P2') : ''}
                        </span>
                      </div>
                      <div className={`truncate text-[#B5BAC5] ${compactHorizontal ? 'text-[10px] leading-tight mt-0.5' : 'mt-1 text-xs'}`}>
                        {fighter.archetype}
                      </div>
                      {!compactHorizontal && (
                        <div className="mt-1 text-[11px] text-[#8E95A3] truncate">
                          {fighter.specialName}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Action Launch Row — PLAY FIGHT always prominently visible */}
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <div className={`min-w-0 truncate text-[#D6D2C7]/90 ${compactHorizontal ? 'text-[11px]' : 'text-xs'}`}>
                {mode === 'local' ? (
                  <span>
                    Selecting: <strong className="text-[#F4F1EA]">{selectTarget === 0 ? 'P1' : 'P2'}</strong>
                    {compactHorizontal ? ` · ${ROSTER[p1Id].name} vs ${ROSTER[p2Id].name}` : ' · P1: A/D/W/S + F/G/H/R · P2: Arrows + J/K/L/U'}
                  </span>
                ) : (
                  <span>
                    <strong className="text-[#F4F1EA]">{ROSTER[p1Id].name}</strong> vs{' '}
                    <strong className="text-[#F4F1EA]">{ROSTER[p2Id].name}</strong>
                    {!compactHorizontal && ' · A/D Move · W Jump · S Crouch · F Light · G Heavy · H Special · R Super'}
                  </span>
                )}
              </div>
              <button
                onClick={startFightWithOrientation}
                className={`shrink-0 rounded-md bg-[#F59E0B] font-display font-extrabold italic tracking-wider text-[#0B0D11] shadow-[0_4px_18px_rgba(245,158,11,0.45)] transition-transform hover:scale-[1.03] hover:bg-[#FBBF24] active:scale-[0.97] cursor-pointer whitespace-nowrap ${
                  compactHorizontal ? 'px-7 py-2 text-xl' : 'px-9 py-3.5 text-2xl'
                }`}
              >
                PLAY FIGHT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {phase === 'PAUSED' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#090B0F]/72 backdrop-blur-xs px-4 overflow-y-auto">
          <div className="w-full max-w-sm rounded-lg border border-[#F4F1EA]/25 bg-[#12161E] p-5 text-center">
            <h2 className="font-display text-4xl font-extrabold italic tracking-wide text-[#F4F1EA]">
              PAUSED
            </h2>
            <p className="mt-1 text-xs text-[#9DA4B2]">
              Round {hud?.roundNumber} · {ROSTER[p1Id].name} vs {ROSTER[p2Id].name}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.togglePause()}
                className="rounded-md bg-[#F59E0B] py-2.5 font-display text-xl font-bold tracking-wide text-[#0B0D11] hover:bg-[#FBBF24] transition-colors cursor-pointer"
              >
                Resume Fight
              </button>
              <button
                onClick={() => setShowMoves(true)}
                className="rounded-md border border-[#F4F1EA]/20 bg-[#1B202A] py-2.5 text-sm font-semibold text-[#F4F1EA] hover:bg-[#242B38] transition-colors cursor-pointer"
              >
                Move List
              </button>
              <button
                onClick={() => engineRef.current?.rematch()}
                className="rounded-md border border-[#F4F1EA]/20 bg-[#1B202A] py-2.5 text-sm font-semibold text-[#F4F1EA] hover:bg-[#242B38] transition-colors cursor-pointer"
              >
                Restart Match
              </button>
              <button
                onClick={() => engineRef.current?.returnToTitle()}
                className="rounded-md border border-[#F4F1EA]/15 py-2.5 text-sm font-medium text-[#B0B7C4] hover:text-white transition-colors cursor-pointer"
              >
                Select Fighter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MATCH OVER SUMMARY */}
      {phase === 'MATCH_OVER' && f1 && f2 && hud && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#090B0F]/76 backdrop-blur-xs px-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-lg border border-[#F4F1EA]/25 bg-[#12161E] p-6">
            <div className="flex items-center gap-4">
              <img
                src={hud.winnerSlot === 1 ? f2.portraitUrl : f1.portraitUrl}
                alt="Winner"
                referrerPolicy="no-referrer"
                className="h-20 w-20 rounded-lg border-2 border-[#F59E0B] object-cover"
              />
              <div>
                <div className="text-xs font-medium text-[#F59E0B]">
                  {hud.bannerSubtext}
                </div>
                <h2 className="font-display text-5xl font-extrabold italic tracking-tight text-[#F4F1EA] leading-none">
                  {hud.bannerText}
                </h2>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-b border-[#F4F1EA]/12 py-4 text-sm">
              <div>
                <div className="font-display text-xl font-bold text-[#F4F1EA]">{f1.name} · P1</div>
                <div className="mt-1 space-y-1 font-mono-num text-xs text-[#C6CBD4]">
                  <div>Rounds Won: {f1.roundsWon}</div>
                  <div>Max Combo: {f1.maxCombo} hits</div>
                  <div>Damage Dealt: {f1.damageDealt}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-xl font-bold text-[#F4F1EA]">
                  {f2.name} · {mode === 'cpu' ? 'CPU' : 'P2'}
                </div>
                <div className="mt-1 space-y-1 font-mono-num text-xs text-[#C6CBD4]">
                  <div>Rounds Won: {f2.roundsWon}</div>
                  <div>Max Combo: {f2.maxCombo} hits</div>
                  <div>Damage Dealt: {f2.damageDealt}</div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                onClick={() => engineRef.current?.rematch()}
                className="flex flex-1 items-center justify-center gap-2 rounded-md bg-[#F59E0B] py-3 font-display text-xl font-extrabold italic tracking-wide text-[#0B0D11] hover:bg-[#FBBF24] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Rematch
              </button>
              <button
                onClick={() => engineRef.current?.returnToTitle()}
                className="flex-1 rounded-md border border-[#F4F1EA]/25 bg-[#1B202A] py-3 font-display text-xl font-bold tracking-wide text-[#F4F1EA] hover:bg-[#252C3A] transition-colors cursor-pointer"
              >
                Select Fighter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MOVE LIST MODAL */}
      {showMoves && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#090B0F]/82 px-4 py-3 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-lg border border-[#F4F1EA]/25 bg-[#12161E] p-5 max-h-full overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#F4F1EA]/12 pb-3">
              <h3 className="font-display text-3xl font-extrabold italic tracking-wide text-[#F4F1EA]">
                Controls & Special Moves
              </h3>
              <button
                onClick={() => setShowMoves(false)}
                aria-label="Close move list"
                className="flex h-8 w-8 items-center justify-center rounded border border-[#F4F1EA]/20 text-[#C8CDD6] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs text-[#D4D8DF]">
              <div className="space-y-1.5">
                <div className="font-display text-lg font-bold text-[#F59E0B]">Player 1 Keys</div>
                <div>Move: A / D · Jump: W · Crouch: S</div>
                <div>Dash: Double-tap A/D or Left Shift</div>
                <div>Block: Hold back (down+back for low)</div>
                <div>Light: F · Heavy: G · Special: H · Super: R</div>
              </div>
              <div className="space-y-1.5">
                <div className="font-display text-lg font-bold text-[#38BDF8]">Player 2 Keys (Local 2P)</div>
                <div>Move: ← / → · Jump: ↑ · Crouch: ↓</div>
                <div>Dash: Double-tap ← or →</div>
                <div>Block: Hold back (down+back for low)</div>
                <div>Light: J · Heavy: K · Special: L · Super: U</div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-[#F4F1EA]/12 pt-4 sm:grid-cols-4">
              {FIGHTER_LIST.map((f) => (
                <div key={f.id} className="rounded-md border border-[#F4F1EA]/15 bg-[#181D26] p-2.5">
                  <div className="font-display text-lg font-bold text-[#F4F1EA]">{f.name}</div>
                  <div className="mt-1 text-[11px] text-[#AEB4C0]">Special: {f.specialName}</div>
                  <div className="text-[11px] text-[#FCD34D]">Super: {f.superName}</div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-[#9BA2B0]">
              Tip: Chain Light → Heavy → Special to build combos and charge Fury to 100% for your Super Move.
            </p>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
