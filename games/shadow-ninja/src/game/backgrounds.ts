import { BIOMES } from './constants';
import type { BiomeId } from './types';

interface LoadedBackdrop {
  img: HTMLImageElement;
  loaded: boolean;
  failed: boolean;
}

const cache: Partial<Record<BiomeId, LoadedBackdrop>> = {};

export function preloadBackdrops(): void {
  (Object.keys(BIOMES) as BiomeId[]).forEach((id) => {
    if (cache[id]) return;
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    const entry: LoadedBackdrop = { img, loaded: false, failed: false };
    img.onload = () => {
      entry.loaded = true;
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = BIOMES[id].backdropUrl;
    cache[id] = entry;
  });
}

export function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  biomeId: BiomeId,
  viewW: number,
  viewH: number,
  camX: number,
  levelWidth: number,
  time: number,
  lightningAlpha: number
): void {
  const palette = BIOMES[biomeId];
  const entry = cache[biomeId];

  // 1. Procedural gradient base (always present as zero-broken-image fallback)
  const sky = ctx.createLinearGradient(0, 0, 0, viewH);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(0.55, palette.skyMid);
  sky.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  // 2. High-craft generated backdrop image with smooth panoramic pan (no mirrored seams)
  if (entry && entry.loaded && !entry.failed && entry.img.naturalWidth > 0) {
    const img = entry.img;
    const imgAspect = img.naturalWidth / img.naturalHeight;
    // Scale to cover + 22% extra horizontal headroom for gentle parallax panning
    const targetH = Math.max(viewH * 1.06, (viewW * 1.22) / imgAspect);
    const targetW = targetH * imgAspect;
    const maxPanX = Math.max(0, targetW - viewW);
    const progress = levelWidth > viewW ? Math.max(0, Math.min(1, camX / (levelWidth - viewW))) : 0.5;
    const drawX = -maxPanX * progress;
    const drawY = (viewH - targetH) * 0.45;
    ctx.drawImage(img, drawX, drawY, targetW, targetH);

    // Subtle atmospheric dim veil so gameplay silhouettes pop cleanly
    ctx.fillStyle = palette.dimColor;
    ctx.fillRect(0, 0, viewW, viewH);
  } else {
    // Rich fallback moon & mountains if image hasn't loaded yet
    drawFallbackSky(ctx, palette, viewW, viewH, camX);
  }

  // 3. Layered drifting midground parallax silhouettes for tactile depth
  drawMidgroundParallax(ctx, biomeId, palette.hillFar, palette.hillNear, viewW, viewH, camX, time);

  // 4. Rolling atmospheric ground mist bands
  const mist = ctx.createLinearGradient(0, viewH * 0.58, 0, viewH);
  mist.addColorStop(0, 'rgba(0,0,0,0)');
  mist.addColorStop(1, palette.fogColor);
  ctx.fillStyle = mist;
  ctx.fillRect(0, viewH * 0.58, viewW, viewH * 0.42);

  // 5. Distant lightning flash for stormy biomes
  if (lightningAlpha > 0.01) {
    ctx.fillStyle = `rgba(226, 238, 255, ${lightningAlpha * 0.32})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

function drawFallbackSky(
  ctx: CanvasRenderingContext2D,
  palette: (typeof BIOMES)[BiomeId],
  viewW: number,
  viewH: number,
  camX: number
): void {
  const moonX = viewW * 0.68 - camX * 0.02;
  const moonY = viewH * 0.26;
  const glow = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 190);
  glow.addColorStop(0, palette.moonGlow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 190, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.moonColor;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 54, 0, Math.PI * 2);
  ctx.fill();
}

function drawMidgroundParallax(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId,
  farColor: string,
  nearColor: string,
  viewW: number,
  viewH: number,
  camX: number,
  time: number
): void {
  ctx.save();

  if (biome === 'bamboo_forest') {
    // Swaying distant bamboo stalks
    ctx.fillStyle = farColor;
    ctx.globalAlpha = 0.42;
    const spacing = 110;
    const offset = -((camX * 0.22) % spacing);
    for (let x = offset - spacing; x < viewW + spacing; x += spacing) {
      const idx = Math.round((x + camX * 0.22) / spacing);
      const w = 10 + (Math.abs(idx * 17) % 14);
      const sway = Math.sin(time * 0.8 + idx) * 6;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, viewH);
      ctx.lineTo(x - w / 2 + sway, 0);
      ctx.lineTo(x + w / 2 + sway, 0);
      ctx.lineTo(x + w / 2, viewH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = nearColor;
    const spacing2 = 220;
    const offset2 = -((camX * 0.36) % spacing2);
    for (let x = offset2 - spacing2; x < viewW + spacing2; x += spacing2) {
      const idx = Math.round((x + camX * 0.36) / spacing2);
      const w = 16 + (Math.abs(idx * 23) % 16);
      const sway = Math.sin(time * 0.95 + idx * 1.4) * 9;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, viewH);
      ctx.lineTo(x - w / 2 + sway, 0);
      ctx.lineTo(x + w / 2 + sway, 0);
      ctx.lineTo(x + w / 2, viewH);
      ctx.closePath();
      ctx.fill();
    }
  } else if (biome === 'japanese_village' || biome === 'ninja_temple' || biome === 'samurai_castle') {
    // Rolling silhouette pagoda / shrine ridge
    ctx.fillStyle = nearColor;
    ctx.globalAlpha = 0.38;
    const step = 320;
    const offset = -((camX * 0.24) % step);
    for (let x = offset - step; x < viewW + step; x += step) {
      const baseY = viewH * 0.78;
      const rw = 160;
      // Curved eaves roof
      ctx.beginPath();
      ctx.moveTo(x - rw * 0.55, baseY);
      ctx.quadraticCurveTo(x, baseY - 42, x + rw * 0.55, baseY);
      ctx.lineTo(x + rw * 0.42, baseY + 12);
      ctx.lineTo(x + rw * 0.42, viewH);
      ctx.lineTo(x - rw * 0.42, viewH);
      ctx.lineTo(x - rw * 0.42, baseY + 12);
      ctx.closePath();
      ctx.fill();

      // Tiny glowing lantern dot under eaves
      if (biome !== 'samurai_castle') {
        ctx.fillStyle = 'rgba(255, 200, 110, 0.45)';
        ctx.beginPath();
        ctx.arc(x - 42, baseY + 20, 3.2, 0, Math.PI * 2);
        ctx.arc(x + 42, baseY + 20, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = nearColor;
      }
    }
  } else if (biome === 'dark_mountain') {
    // Jagged crag ridge
    ctx.fillStyle = nearColor;
    ctx.globalAlpha = 0.42;
    const step = 240;
    const offset = -((camX * 0.22) % step);
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    for (let x = offset - step; x <= viewW + step; x += step) {
      const idx = Math.round((x + camX * 0.22) / step);
      const peak = viewH * (0.56 + (Math.abs(idx * 19) % 18) * 0.012);
      ctx.lineTo(x, viewH * 0.84);
      ctx.lineTo(x + step * 0.48, peak);
    }
    ctx.lineTo(viewW + step, viewH);
    ctx.closePath();
    ctx.fill();
  } else if (biome === 'underground_cave') {
    // Subtle background stone pillars
    ctx.fillStyle = farColor;
    ctx.globalAlpha = 0.4;
    const step = 280;
    const offset = -((camX * 0.25) % step);
    for (let x = offset - step; x < viewW + step; x += step) {
      ctx.fillRect(x, 0, 34, viewH);
    }
  }

  ctx.restore();
}
