import { useEffect, useRef } from 'react';
import { CANDY_PALETTE, type BurstEvent } from '../game/types';

export interface ActiveEffectPayload {
  id: number;
  event: BurstEvent;
  originRow: number;
  originCol: number;
  customText?: string;
}

interface EffectsOverlayProps {
  rows: number;
  cols: number;
  latestEffect: ActiveEffectPayload | null;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  vRot: number;
  shape: 'shard' | 'dot';
}

interface Ring {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Beam {
  orientation: 'h' | 'v';
  index: number;
  color: string;
  thickness: number;
  life: number;
  maxLife: number;
}

interface Arc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingLabel {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export function EffectsOverlay({ rows, cols, latestEffect }: EffectsOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ringsRef = useRef<Ring[]>([]);
  const beamsRef = useRef<Beam[]>([]);
  const arcsRef = useRef<Arc[]>([]);
  const labelsRef = useRef<FloatingLabel[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !latestEffect) return;

    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    if (width === 0 || height === 0) return;

    const cellW = width / cols;
    const cellH = height / rows;
    const { event, originRow, originCol, customText } = latestEffect;

    // Sugar shard particles for cleared cells
    for (const item of event.clearedCells) {
      const cx = (item.col + 0.5) * cellW;
      const cy = (item.row + 0.5) * cellH;
      const colHex = CANDY_PALETTE[item.color].particle;
      const count = event.clearedCells.length > 18 ? 4 : 7;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 75 + Math.random() * 190;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 65,
          size: 3.5 + Math.random() * 5,
          color: i % 3 === 0 ? '#FEF3C7' : colHex,
          alpha: 1,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.24,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 12,
          shape: i % 2 === 0 ? 'shard' : 'dot',
        });
      }
    }

    // Crumb bursts for damaged crates
    for (const cr of event.damagedCrates) {
      const cx = (cr.col + 0.5) * cellW;
      const cy = (cr.row + 0.5) * cellH;
      for (let i = 0; i < 8; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 80 + Math.random() * 170;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 75,
          size: 4 + Math.random() * 5.5,
          color: i % 2 === 0 ? '#D97706' : '#92400E',
          alpha: 1,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.2,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 14,
          shape: 'shard',
        });
      }
    }

    // Frost shards for sugar glass
    for (const sg of event.damagedGlass) {
      const cx = (sg.col + 0.5) * cellW;
      const cy = (sg.row + 0.5) * cellH;
      for (let i = 0; i < 5; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 130;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 50,
          size: 3 + Math.random() * 4.5,
          color: '#E0F2FE',
          alpha: 0.95,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.18,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 12,
          shape: 'shard',
        });
      }
    }

    // Golden ribbon sparkles for unlocked cages
    for (const lk of event.unlockedCells) {
      const cx = (lk.col + 0.5) * cellW;
      const cy = (lk.row + 0.5) * cellH;
      for (let i = 0; i < 7; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 150;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 75,
          size: 3.5 + Math.random() * 4.5,
          color: i % 2 === 0 ? '#FDE68A' : '#FB7185',
          alpha: 1,
          life: 0,
          maxLife: 0.4 + Math.random() * 0.18,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 14,
          shape: 'shard',
        });
      }
    }

    // Glossy berry droplets for cleared jam
    for (const jm of event.clearedJam) {
      const cx = (jm.col + 0.5) * cellW;
      const cy = (jm.row + 0.5) * cellH;
      for (let i = 0; i < 7; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 145;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          size: 4 + Math.random() * 4.5,
          color: i % 2 === 0 ? '#C026D3' : '#F472B6',
          alpha: 0.95,
          life: 0,
          maxLife: 0.38 + Math.random() * 0.18,
          rotation: 0,
          vRot: 0,
          shape: 'dot',
        });
      }
    }

    // Shockwave rings
    for (const exp of event.explosions) {
      ringsRef.current.push({
        x: (exp.col + 0.5) * cellW,
        y: (exp.row + 0.5) * cellH,
        r: cellW * 0.3,
        maxR: cellW * exp.radius * 1.15,
        color: exp.color,
        life: 0,
        maxLife: 0.36,
      });
    }

    // Rocket beams
    for (const b of event.beams) {
      beamsRef.current.push({
        ...b,
        life: 0,
        maxLife: 0.28,
      });
    }

    // Prismatic star arcs
    for (const arc of event.lightningArcs) {
      arcsRef.current.push({
        x1: (arc.fromCol + 0.5) * cellW,
        y1: (arc.fromRow + 0.5) * cellH,
        x2: (arc.toCol + 0.5) * cellW,
        y2: (arc.toRow + 0.5) * cellH,
        color: arc.color,
        life: 0,
        maxLife: 0.32,
      });
    }

    // Floating score or callout label
    if (customText || event.scoreGained > 0) {
      const fx = Math.max(48, Math.min(width - 48, (originCol + 0.5) * cellW));
      const fy = Math.max(36, Math.min(height - 32, (originRow + 0.5) * cellH));
      labelsRef.current.push({
        x: fx,
        y: fy,
        vy: -56,
        text: customText ?? `+${event.scoreGained}`,
        subtext: customText ? undefined : event.comboLabel ?? undefined,
        color: event.comboLabel ? '#FDE68A' : '#FFFFFF',
        life: 0,
        maxLife: event.comboLabel ? 0.95 : 0.72,
        scale: event.comboLabel ? 1.16 : 1,
      });
    }

    const startLoop = () => {
      if (rafRef.current !== null) return;
      lastTimeRef.current = 0;

      const tick = (now: number) => {
        const dt =
          lastTimeRef.current === 0
            ? 1 / 60
            : Math.max(0, Math.min(0.05, (now - lastTimeRef.current) / 1000));
        lastTimeRef.current = now;

        const c = canvasRef.current;
        if (!c) {
          rafRef.current = null;
          return;
        }
        const dpr = window.devicePixelRatio || 1;
        const r = c.getBoundingClientRect();
        if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) {
          c.width = Math.round(r.width * dpr);
          c.height = Math.round(r.height * dpr);
        }
        const ctx = c.getContext('2d');
        if (!ctx) {
          rafRef.current = null;
          return;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, r.width, r.height);

        const cw = r.width / cols;
        const ch = r.height / rows;

        // Draw beams
        beamsRef.current = beamsRef.current.filter((b) => {
          b.life += dt;
          if (b.life >= b.maxLife) return false;
          const t = Math.max(0, Math.min(1, 1 - b.life / b.maxLife));
          ctx.save();
          ctx.globalAlpha = t * 0.88;
          ctx.fillStyle = b.color;
          if (b.orientation === 'h') {
            const beamH = ch * b.thickness * (0.55 + t * 0.35);
            const y = (b.index + 0.5) * ch - beamH / 2;
            ctx.fillRect(0, y, r.width, beamH);
            ctx.fillStyle = '#FFFFFF';
            ctx.globalAlpha = t * 0.7;
            ctx.fillRect(0, (b.index + 0.5) * ch - beamH * 0.2, r.width, beamH * 0.4);
          } else {
            const beamW = cw * b.thickness * (0.55 + t * 0.35);
            const x = (b.index + 0.5) * cw - beamW / 2;
            ctx.fillRect(x, 0, beamW, r.height);
            ctx.fillStyle = '#FFFFFF';
            ctx.globalAlpha = t * 0.7;
            ctx.fillRect((b.index + 0.5) * cw - beamW * 0.2, 0, beamW * 0.4, r.height);
          }
          ctx.restore();
          return true;
        });

        // Draw arcs
        arcsRef.current = arcsRef.current.filter((a) => {
          a.life += dt;
          if (a.life >= a.maxLife) return false;
          const t = Math.max(0, Math.min(1, 1 - a.life / a.maxLife));
          ctx.save();
          ctx.strokeStyle = a.color;
          ctx.lineWidth = 3 * t + 1;
          ctx.globalAlpha = t;
          ctx.beginPath();
          ctx.moveTo(a.x1, a.y1);
          const midX = (a.x1 + a.x2) / 2 + (Math.random() - 0.5) * 20;
          const midY = (a.y1 + a.y2) / 2 + (Math.random() - 0.5) * 20;
          ctx.quadraticCurveTo(midX, midY, a.x2, a.y2);
          ctx.stroke();
          ctx.restore();
          return true;
        });

        // Draw explosion rings
        ringsRef.current = ringsRef.current.filter((ring) => {
          ring.life += dt;
          if (ring.life >= ring.maxLife) return false;
          const p = Math.max(0, Math.min(1, ring.life / ring.maxLife));
          const radius = Math.max(
            0.01,
            ring.r + (ring.maxR - ring.r) * (1 - Math.pow(1 - p, 2))
          );
          ctx.save();
          ctx.globalAlpha = (1 - p) * 0.9;
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = Math.max(1.5, 9 * (1 - p));
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          return true;
        });

        // Draw particles
        particlesRef.current = particlesRef.current.filter((pt) => {
          pt.life += dt;
          if (pt.life >= pt.maxLife) return false;
          pt.vy += 420 * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.rotation += pt.vRot * dt;
          const t = 1 - pt.life / pt.maxLife;
          ctx.save();
          ctx.globalAlpha = t * pt.alpha;
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rotation);
          ctx.fillStyle = pt.color;
          if (pt.shape === 'shard') {
            ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.85);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, pt.size * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return true;
        });

        // Draw floating labels
        labelsRef.current = labelsRef.current.filter((lb) => {
          lb.life += dt;
          if (lb.life >= lb.maxLife) return false;
          lb.y += lb.vy * dt;
          lb.vy *= 0.94;
          const p = lb.life / lb.maxLife;
          const alpha = p < 0.7 ? 1 : (1 - p) / 0.3;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `700 ${Math.round(18 * lb.scale)}px "Fraunces", Georgia, serif`;
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(26, 17, 14, 0.9)';
          ctx.strokeText(lb.text, lb.x, lb.y);
          ctx.fillStyle = lb.color;
          ctx.fillText(lb.text, lb.x, lb.y);
          if (lb.subtext) {
            ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
            ctx.strokeText(lb.subtext, lb.x, lb.y - 19);
            ctx.fillStyle = '#FCD34D';
            ctx.fillText(lb.subtext, lb.x, lb.y - 19);
          }
          ctx.restore();
          return true;
        });

        if (
          particlesRef.current.length > 0 ||
          ringsRef.current.length > 0 ||
          beamsRef.current.length > 0 ||
          arcsRef.current.length > 0 ||
          labelsRef.current.length > 0
        ) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    };

    startLoop();
  }, [latestEffect, rows, cols]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-30 h-full w-full rounded-xl"
      aria-hidden="true"
    />
  );
}
