import { useEffect, useRef } from 'react';
import { MinimapBuilding, MinimapState } from '../game/types';

interface MinimapProps {
  buildings: MinimapBuilding[];
  state: MinimapState;
  size?: number;
}

export function Minimap({ buildings, state, size = 168 }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetPx = Math.round(size * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 4;
    const worldRange = 135; // meters visible from center to edge
    const scale = radius / worldRange;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    // Circular radar clip
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#070d19';
    ctx.fill();
    ctx.clip();

    // Subtle radar range rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (const rFrac of [0.35, 0.7]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * rFrac, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rotate world around player by camera yaw so UP = forward camera direction
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.camYaw);

    // Street grid lines (every 62m centered on ±31, ±93, ±155)
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
    ctx.lineWidth = 1;
    const gridCoords = [-124, -62, 0, 62, 124];
    for (const g of gridCoords) {
      const gx = (g - state.playerX) * scale;
      const gz = (g - state.playerZ) * scale;
      ctx.beginPath();
      ctx.moveTo(gx, -radius * 1.5);
      ctx.lineTo(gx, radius * 1.5);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-radius * 1.5, gz);
      ctx.lineTo(radius * 1.5, gz);
      ctx.stroke();
    }

    // Buildings shaded by height
    for (const b of buildings) {
      const bx = (b.x - state.playerX) * scale;
      const bz = (b.z - state.playerZ) * scale;
      if (bx * bx + bz * bz > (radius + 32) * (radius + 32)) continue;
      const bw = b.w * scale;
      const bd = b.d * scale;
      const shade = b.h > 65 ? '#475569' : '#334155';
      ctx.fillStyle = shade;
      ctx.fillRect(bx - bw / 2, bz - bd / 2, bw, bd);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(bx - bw / 2, bz - bd / 2, bw, bd);
    }

    // Active Mission & Task Markers
    for (const m of state.markers) {
      let mx = (m.x - state.playerX) * scale;
      let mz = (m.z - state.playerZ) * scale;
      const dist = Math.hypot(mx, mz);

      // Clamp high-priority markers (robbers, civilians, rooftops, drones) to radar rim
      const clampToRim = m.type !== 'coin';
      const maxDist = radius - 6;
      if (dist > maxDist) {
        if (!clampToRim) continue;
        mx = (mx / dist) * maxDist;
        mz = (mz / dist) * maxDist;
      }

      if (m.type === 'coin') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(mx, mz, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.type === 'civilian') {
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(mx - 2.8, mz - 2.8, 5.6, 5.6);
      } else if (m.type === 'robber') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(mx, mz, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (m.type === 'drone') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(mx, mz - 4);
        ctx.lineTo(mx + 4, mz);
        ctx.lineTo(mx, mz + 4);
        ctx.lineTo(mx - 4, mz);
        ctx.closePath();
        ctx.fill();
      } else if (m.type === 'ring') {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, mz, 3.6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (m.type === 'rooftop') {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(mx, mz, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a7f3d0';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Player facing directional chevron at center
    const fx = -Math.sin(state.playerYaw);
    const fz = -Math.cos(state.playerYaw);
    const rx = -fz;
    const rz = fx;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx * 7.5, fz * 7.5);
    ctx.lineTo(-fx * 4.5 + rx * 4.5, -fz * 4.5 + rz * 4.5);
    ctx.lineTo(-fx * 2.2, -fz * 2.2);
    ctx.lineTo(-fx * 4.5 - rx * 4.5, -fz * 4.5 - rz * 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Outer radar border ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating 'N' compass indicator on radar rim (North = -Z in world)
    const northAngle = state.camYaw - Math.PI / 2;
    const nx = cx + Math.cos(northAngle) * (radius - 9);
    const ny = cy + Math.sin(northAngle) * (radius - 9);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(nx, ny, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f87171';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);

    ctx.restore();
  }, [buildings, state, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="block rounded-full"
    />
  );
}
