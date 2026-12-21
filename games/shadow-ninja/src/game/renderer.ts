import { drawBackdrop } from './backgrounds';
import { BIOMES, TILE } from './constants';
import type {
  Afterimage,
  BiomePalette,
  Checkpoint,
  Collectible,
  Enemy,
  FallingRock,
  FloatingText,
  LevelData,
  MovingPlatform,
  NinjaSkin,
  Particle,
  Platform,
  Player,
  Projectile,
  SecretWall,
  SlashArc,
  SmokeCloud,
  Spike,
  StealthZone,
  TreasureChest,
  WaterZone,
  WorldProp,
} from './types';

export interface RenderState {
  level: LevelData;
  player: Player;
  skin: NinjaSkin;
  projectiles: Projectile[];
  smokeClouds: SmokeCloud[];
  slashArcs: SlashArc[];
  afterimages: Afterimage[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  camX: number;
  camY: number;
  viewScale: number;
  worldViewW: number;
  worldViewH: number;
  shakeX: number;
  shakeY: number;
  time: number;
  lightningAlpha: number;
  bossLocked: boolean;
  specialFlash: number;
  damageFlash: number;
  mouseX: number;
  mouseY: number;
  mouseAlpha: number;
  weatherDrops: { x: number; y: number; vx: number; vy: number; size: number; phase: number }[];
  isTitleDemo: boolean;
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: RenderState
): void {
  const { level, player, skin, time } = state;
  const palette = BIOMES[level.meta.biome];
  const isStealthed = player.stealthActive || player.inStealthZone || player.inSmoke;

  // 1. Sky + panoramic painted backdrop + midground parallax + per-stage mood tint
  drawBackdrop(ctx, level.meta.biome, viewW, viewH, state.camX, level.width, time, state.lightningAlpha);
  if (!state.isTitleDemo && level.meta.atmosphereTint) {
    ctx.fillStyle = level.meta.atmosphereTint;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // 2. World-space camera transform with responsive viewport scaling
  ctx.save();
  ctx.scale(state.viewScale, state.viewScale);
  const ox = Math.round(-state.camX + state.shakeX);
  const oy = Math.round(-state.camY + state.shakeY);
  ctx.translate(ox, oy);

  const cullLeft = state.camX - 180;
  const cullRight = state.camX + state.worldViewW + 180;

  // 3. Background world props
  for (const prop of level.props) {
    if (prop.x < cullLeft || prop.x > cullRight) continue;
    drawProp(ctx, prop, palette, time);
  }

  // 4. Diegetic sign hints (subtle, clean typography in world)
  if (level.hints && !state.isTitleDemo) {
    for (const hint of level.hints) {
      if (hint.x < cullLeft || hint.x > cullRight) continue;
      const dist = Math.abs(player.x - hint.x);
      const alpha = Math.max(0, Math.min(0.86, 1 - Math.max(0, dist - 220) / 280));
      if (alpha <= 0.02) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      const w = ctx.measureText(hint.text).width + 24;
      ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
      roundRect(ctx, hint.x - w / 2, hint.y - 16, w, 30, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#e5e7eb';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hint.text, hint.x, hint.y - 1);
      ctx.restore();
    }
  }

  // 5. Water (back layer)
  for (const w of level.water) {
    if (w.x + w.w < cullLeft || w.x > cullRight) continue;
    drawWater(ctx, w, palette, time);
  }

  // 6. Platforms & Bridges
  for (const p of level.platforms) {
    if (p.x + p.w < cullLeft || p.x > cullRight) continue;
    drawPlatform(ctx, p, palette);
  }

  // 7. Moving platforms
  for (const mp of level.movingPlatforms) {
    if (mp.x + mp.w < cullLeft || mp.x > cullRight) continue;
    drawMovingPlatform(ctx, mp, palette);
  }

  // 8. Spikes
  for (const s of level.spikes) {
    if (s.x + s.w < cullLeft || s.x > cullRight) continue;
    drawSpikes(ctx, s);
  }

  // 9. Falling rocks
  for (const r of level.fallingRocks) {
    if (r.state === 'broken') continue;
    if (r.x + r.w < cullLeft || r.x > cullRight) continue;
    drawFallingRock(ctx, r, time);
  }

  // 10. Checkpoints
  for (const cp of level.checkpoints) {
    if (cp.x < cullLeft || cp.x > cullRight) continue;
    drawCheckpoint(ctx, cp, time);
  }

  // 11. Exit Torii portal
  drawExitPortal(ctx, level.exit, state.bossLocked, time);

  // 12. Boss arena crimson barrier walls when locked
  if (state.bossLocked && level.bossArena) {
    drawBossBarrier(ctx, level.bossArena.leftWallX, time);
    drawBossBarrier(ctx, level.bossArena.rightWallX, time);
  }

  // 13. Treasure chests
  for (const ch of level.chests) {
    if (ch.x < cullLeft || ch.x > cullRight) continue;
    drawChest(ctx, ch, time);
  }

  // 14. Collectibles (coins, diamonds, orbs)
  for (const c of level.collectibles) {
    if (c.collected || c.x < cullLeft || c.x > cullRight) continue;
    drawCollectible(ctx, c, time);
  }

  // 15. Dash afterimages
  for (const img of state.afterimages) {
    drawAfterimage(ctx, img);
  }

  // 16. Enemies & Bosses
  const pCenterX = player.x + player.w / 2;
  const pCenterY = player.y + player.h / 2;
  for (const e of level.enemies) {
    if (e.state === 'dead' && e.deathTimer <= 0) continue;
    if (e.x + e.w < cullLeft || e.x > cullRight) continue;
    const canStealthStrike =
      !state.isTitleDemo &&
      isStealthed &&
      !e.isBoss &&
      !e.alerted &&
      e.state !== 'dead' &&
      Math.hypot(e.x + e.w / 2 - pCenterX, e.y + e.h / 2 - pCenterY) <= 105;
    drawEnemy(ctx, e, time, canStealthStrike);
  }

  // 17. Player Ninja
  drawPlayer(ctx, player, skin, time);

  // 18. Stealth foliage (drawn slightly over ninja for genuine hiding feel)
  for (const sz of level.stealthZones) {
    if (sz.x + sz.w < cullLeft || sz.x > cullRight) continue;
    drawStealthZone(ctx, sz, time);
  }

  // 19. Secret illusion walls (fade out when revealed)
  for (const sw of level.secretWalls) {
    if (sw.opacity <= 0.02 || sw.x + sw.w < cullLeft || sw.x > cullRight) continue;
    drawSecretWall(ctx, sw, palette, time);
  }

  // 20. Smoke clouds
  for (const sc of state.smokeClouds) {
    drawSmokeCloud(ctx, sc, time);
  }

  // 21. Slash arcs
  for (const arc of state.slashArcs) {
    drawSlashArc(ctx, arc);
  }

  // 22. Projectiles
  for (const proj of state.projectiles) {
    if (proj.x < cullLeft || proj.x > cullRight) continue;
    drawProjectile(ctx, proj);
  }

  // 23. Particles
  for (const pt of state.particles) {
    drawParticle(ctx, pt);
  }

  // 24. Floating combat/pickup text
  for (const ft of state.floatingTexts) {
    drawFloatingText(ctx, ft);
  }

  ctx.restore();

  // 25. Screen-space weather (leaves, petals, rain, embers, cave motes)
  drawWeather(ctx, palette.weather, state.weatherDrops, time);

  // 26. Special attack flash & subtle stealth vignette
  if (state.specialFlash > 0.01) {
    ctx.fillStyle = `rgba(255, 240, 230, ${state.specialFlash * 0.28})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  if (isStealthed && !state.isTitleDemo) {
    const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.26, viewW / 2, viewH / 2, viewW * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 10, 18, 0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
  } else {
    // Subtle cinematic edge vignette
    const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewW * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4, 6, 10, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Damage flash & subtle low-health border warning
  const lowHpRatio = !state.isTitleDemo && !player.dead ? Math.max(0, 1 - player.hp / Math.max(25, player.maxHp * 0.25)) : 0;
  const redAlpha = Math.max(state.damageFlash * 0.46, lowHpRatio * 0.24);
  if (redAlpha > 0.01) {
    const dv = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.3, viewW / 2, viewH / 2, viewW * 0.72);
    dv.addColorStop(0, 'rgba(185, 28, 28, 0)');
    dv.addColorStop(1, `rgba(185, 28, 28, ${redAlpha.toFixed(3)})`);
    ctx.fillStyle = dv;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // 27. Crisp diegetic mouse aim reticle during active gameplay
  if (!state.isTitleDemo && state.mouseAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.88, state.mouseAlpha);
    ctx.translate(state.mouseX, state.mouseY);
    const isKunai = player.weapon === 'kunai';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.lineWidth = 3;
    drawReticleShape(ctx, isKunai);
    ctx.strokeStyle = isKunai ? '#7dd3fc' : '#f8fafc';
    ctx.lineWidth = 1.4;
    drawReticleShape(ctx, isKunai);
    ctx.fillStyle = skin.scarfColor;
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawReticleShape(ctx: CanvasRenderingContext2D, isKunai: boolean): void {
  const inner = isKunai ? 4.5 : 5;
  const outer = isKunai ? 11 : 10;
  ctx.beginPath();
  ctx.moveTo(-outer, 0);
  ctx.lineTo(-inner, 0);
  ctx.moveTo(inner, 0);
  ctx.lineTo(outer, 0);
  ctx.moveTo(0, -outer);
  ctx.lineTo(0, -inner);
  ctx.moveTo(0, inner);
  ctx.lineTo(0, outer);
  ctx.stroke();
}

// ============================================================================
// PLATFORMS & ENVIRONMENT
// ============================================================================
function drawPlatform(ctx: CanvasRenderingContext2D, p: Platform, palette: BiomePalette): void {
  if (p.kind === 'bridge') {
    // Wooden slat bridge with rope rail posts
    ctx.fillStyle = '#4e3426';
    ctx.fillRect(p.x, p.y, p.w, p.h - 2);
    ctx.fillStyle = '#6f4c37';
    ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.strokeStyle = '#1b110c';
    ctx.lineWidth = 1.5;
    for (let x = p.x; x < p.x + p.w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, p.y);
      ctx.lineTo(x, p.y + p.h - 2);
      ctx.stroke();
    }
    ctx.strokeRect(p.x, p.y, p.w, p.h - 2);
    // Subtle thin rope line above bridge
    ctx.strokeStyle = 'rgba(180, 148, 112, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x + 6, p.y - 14);
    ctx.quadraticCurveTo(p.x + p.w / 2, p.y - 6, p.x + p.w - 6, p.y - 14);
    ctx.stroke();
    return;
  }

  // Body fill
  const style = p.style ?? 'earth';
  ctx.fillStyle = style === 'roof' ? '#1e2430' : style === 'wood' ? '#2c1e18' : palette.groundBody;
  ctx.fillRect(p.x, p.y, p.w, p.h);

  // Subtle internal masonry / brick / wood grain texture
  ctx.save();
  ctx.beginPath();
  ctx.rect(p.x, p.y, p.w, p.h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  if (style === 'stone' || style === 'castle' || style === 'moss') {
    for (let y = p.y + 18; y < p.y + p.h; y += 22) {
      ctx.beginPath();
      ctx.moveTo(p.x, y);
      ctx.lineTo(p.x + p.w, y);
      ctx.stroke();
      const rowOffset = (Math.floor((y - p.y) / 22) % 2) * 20;
      for (let x = p.x + rowOffset; x < p.x + p.w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 22);
        ctx.stroke();
      }
    }
  } else if (style === 'bamboo') {
    ctx.fillStyle = '#1f4233';
    ctx.fillRect(p.x + 3, p.y, p.w - 6, p.h);
    ctx.fillStyle = '#2d5c47';
    ctx.fillRect(p.x + 8, p.y, 10, p.h);
    ctx.strokeStyle = '#0e2018';
    ctx.lineWidth = 2;
    for (let y = p.y + 24; y < p.y + p.h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(p.x, y);
      ctx.lineTo(p.x + p.w, y);
      ctx.stroke();
    }
  } else if (style === 'earth') {
    ctx.fillStyle = palette.groundAccent;
    for (let y = p.y + 22; y < p.y + p.h; y += 34) {
      for (let x = p.x + ((y * 7) % 30); x < p.x + p.w; x += 56) {
        ctx.fillRect(x, y, 18, 8);
      }
    }
  }
  ctx.restore();

  // Top cap / ledge rim (strong readability!)
  const capH = style === 'roof' ? 12 : 10;
  ctx.fillStyle =
    style === 'roof'
      ? '#39465a'
      : style === 'wood'
      ? '#6b4735'
      : style === 'bamboo'
      ? '#437c60'
      : palette.groundTop;
  ctx.fillRect(p.x - (style === 'roof' ? 6 : 0), p.y, p.w + (style === 'roof' ? 12 : 0), capH);

  // Highlight crisp top edge
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(p.x - (style === 'roof' ? 6 : 0), p.y, p.w + (style === 'roof' ? 12 : 0), 2);

  // Upturned Japanese eaves for roof platforms
  if (style === 'roof') {
    ctx.fillStyle = '#4f6078';
    ctx.beginPath();
    ctx.moveTo(p.x - 6, p.y);
    ctx.lineTo(p.x - 16, p.y - 7);
    ctx.lineTo(p.x - 6, p.y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x + p.w + 6, p.y);
    ctx.lineTo(p.x + p.w + 16, p.y - 7);
    ctx.lineTo(p.x + p.w + 6, p.y + 6);
    ctx.closePath();
    ctx.fill();
    // Ridge scallops
    ctx.strokeStyle = '#151922';
    ctx.lineWidth = 1.2;
    for (let x = p.x; x < p.x + p.w; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, p.y);
      ctx.lineTo(x, p.y + capH);
      ctx.stroke();
    }
  }

  // Subtle grass / moss tufts for earth/moss tops
  if (style === 'earth' || style === 'moss') {
    ctx.fillStyle = palette.groundTop;
    for (let x = p.x + 8; x < p.x + p.w - 8; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, p.y);
      ctx.lineTo(x + 3, p.y - 6);
      ctx.lineTo(x + 6, p.y);
      ctx.fill();
    }
  }

  // Wall-grip notch marks on vertical climbable walls
  if (p.kind === 'wall' || p.h >= TILE * 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    for (let y = p.y + 18; y < p.y + p.h - 10; y += 22) {
      ctx.fillRect(p.x + 1, y, 3, 6);
      ctx.fillRect(p.x + p.w - 4, y, 3, 6);
    }
  }

  // Clean ink outline
  ctx.strokeStyle = palette.groundStroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x, p.y, p.w, p.h);
}

function drawMovingPlatform(ctx: CanvasRenderingContext2D, mp: MovingPlatform, palette: BiomePalette): void {
  // Subtle rail line showing track
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.setLineDash([5, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mp.startX + mp.w / 2, mp.startY + mp.h / 2);
  ctx.lineTo(mp.endX + mp.w / 2, mp.endY + mp.h / 2);
  ctx.stroke();
  ctx.restore();

  // Iron-trimmed timber/stone platform
  ctx.fillStyle = '#332924';
  roundRect(ctx, mp.x, mp.y, mp.w, mp.h, 3);
  ctx.fill();
  ctx.fillStyle = '#926239';
  ctx.fillRect(mp.x + 2, mp.y + 2, mp.w - 4, 5);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(mp.x + 8, mp.y + 9, 6, 4);
  ctx.fillRect(mp.x + mp.w - 14, mp.y + 9, 6, 4);
  ctx.strokeStyle = palette.groundStroke;
  ctx.lineWidth = 2;
  roundRect(ctx, mp.x, mp.y, mp.w, mp.h, 3);
  ctx.stroke();
}

function drawSpikes(ctx: CanvasRenderingContext2D, s: Spike): void {
  const count = Math.max(1, Math.round(s.w / 14));
  const sw = s.w / count;
  for (let i = 0; i < count; i++) {
    const x = s.x + i * sw;
    ctx.beginPath();
    ctx.moveTo(x, s.y + s.h);
    ctx.lineTo(x + sw * 0.5, s.y);
    ctx.lineTo(x + sw, s.y + s.h);
    ctx.closePath();
    const grad = ctx.createLinearGradient(x, s.y, x, s.y + s.h);
    grad.addColorStop(0, '#f1f5f9');
    grad.addColorStop(0.35, '#94a3b8');
    grad.addColorStop(1, '#334155');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function drawWater(ctx: CanvasRenderingContext2D, w: WaterZone, palette: BiomePalette, time: number): void {
  const grad = ctx.createLinearGradient(0, w.y, 0, w.y + w.h);
  grad.addColorStop(0, palette.waterSurface);
  grad.addColorStop(0.35, palette.waterDeep);
  grad.addColorStop(1, '#04090d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(w.x, w.y + w.h);
  for (let x = w.x; x <= w.x + w.w; x += 16) {
    const wave = Math.sin(x * 0.06 + time * 3.4) * 3.5;
    ctx.lineTo(x, w.y + wave);
  }
  ctx.lineTo(w.x + w.w, w.y + w.h);
  ctx.closePath();
  ctx.fill();

  // Animated bright foam crest
  ctx.strokeStyle = 'rgba(235, 250, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = w.x; x <= w.x + w.w; x += 16) {
    const wave = Math.sin(x * 0.06 + time * 3.4) * 3.5;
    if (x === w.x) ctx.moveTo(x, w.y + wave);
    else ctx.lineTo(x, w.y + wave);
  }
  ctx.stroke();
}

function drawFallingRock(ctx: CanvasRenderingContext2D, r: FallingRock, time: number): void {
  const jitterX = r.state === 'shaking' ? Math.sin(time * 58) * 3.5 : 0;
  const x = r.x + jitterX;
  const y = r.y;

  // Warning shadow line below when shaking
  if (r.state === 'shaking') {
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.x + r.w / 2, r.y + r.h);
    ctx.lineTo(r.x + r.w / 2, r.y + r.h + 260);
    ctx.stroke();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + r.w - 6, y + 2);
  ctx.lineTo(x + r.w, y + 14);
  ctx.lineTo(x + r.w - 10, y + r.h);
  ctx.lineTo(x + 12, y + r.h - 2);
  ctx.lineTo(x, y + 16);
  ctx.closePath();
  ctx.fillStyle = r.state === 'shaking' ? '#64748b' : '#475569';
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Crack lines
  ctx.strokeStyle = r.state === 'shaking' ? '#fca5a5' : '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 10);
  ctx.lineTo(x + 22, y + 20);
  ctx.lineTo(x + 18, y + 32);
  ctx.stroke();
}

function drawStealthZone(ctx: CanvasRenderingContext2D, sz: StealthZone, time: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 14, 18, 0.36)';
  ctx.fillRect(sz.x, sz.y + 8, sz.w, sz.h - 8);
  const stalks = Math.max(4, Math.floor(sz.w / 14));
  for (let i = 0; i < stalks; i++) {
    const bx = sz.x + 7 + (i / (stalks - 1)) * (sz.w - 14);
    const sway = Math.sin(time * 2.1 + i * 0.9) * 5;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(30, 74, 58, 0.78)' : 'rgba(18, 48, 38, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(bx, sz.y + sz.h);
    ctx.quadraticCurveTo(bx + sway * 0.5, sz.y + sz.h * 0.5, bx + sway, sz.y + 4);
    ctx.stroke();
    // Leaf blade
    ctx.fillStyle = 'rgba(52, 118, 92, 0.75)';
    ctx.beginPath();
    ctx.ellipse(bx + sway + 7, sz.y + 22 + (i % 3) * 14, 11, 3.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSecretWall(ctx: CanvasRenderingContext2D, sw: SecretWall, palette: BiomePalette, time: number): void {
  ctx.save();
  ctx.globalAlpha = sw.opacity;
  ctx.fillStyle = palette.groundBody;
  ctx.fillRect(sw.x, sw.y, sw.w, sw.h);
  ctx.strokeStyle = palette.groundStroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(sw.x, sw.y, sw.w, sw.h);

  // Subtle shimmering crack hinting that this wall hides a passage
  const pulse = 0.25 + Math.sin(time * 2.8 + sw.id) * 0.18;
  ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(sw.x + sw.w * 0.35, sw.y + 10);
  ctx.lineTo(sw.x + sw.w * 0.55, sw.y + sw.h * 0.42);
  ctx.lineTo(sw.x + sw.w * 0.38, sw.y + sw.h * 0.72);
  ctx.lineTo(sw.x + sw.w * 0.62, sw.y + sw.h - 10);
  ctx.stroke();
  ctx.restore();
}

function drawCheckpoint(ctx: CanvasRenderingContext2D, cp: Checkpoint, time: number): void {
  const cx = cp.x + 20;
  const baseY = cp.y + 64;

  // Stone lantern shrine (toro)
  ctx.fillStyle = '#475569';
  ctx.fillRect(cx - 14, baseY - 10, 28, 10);
  ctx.fillRect(cx - 6, baseY - 38, 12, 28);
  ctx.fillRect(cx - 12, baseY - 52, 24, 14);
  // Roof
  ctx.beginPath();
  ctx.moveTo(cx - 20, baseY - 50);
  ctx.quadraticCurveTo(cx, baseY - 68, cx + 20, baseY - 50);
  ctx.closePath();
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = '#090d12';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Flame window
  if (cp.activated) {
    const glow = ctx.createRadialGradient(cx, baseY - 45, 2, cx, baseY - 45, 38);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.7)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, baseY - 45, 38, 0, Math.PI * 2);
    ctx.fill();

    const flick = Math.sin(time * 14) * 2;
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(cx - 5, baseY - 50 + flick * 0.3, 10, 10);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 5, baseY - 50, 10, 10);
  }
}

function drawExitPortal(ctx: CanvasRenderingContext2D, exit: LevelData['exit'], locked: boolean, time: number): void {
  const cx = exit.x + exit.w / 2;
  const baseY = exit.y + exit.h;

  // Glowing portal inner energy
  const pulse = 0.75 + Math.sin(time * 4) * 0.2;
  const grad = ctx.createRadialGradient(cx, baseY - 46, 6, cx, baseY - 46, 56);
  if (locked) {
    grad.addColorStop(0, 'rgba(220, 38, 38, 0.35)');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
  } else {
    grad.addColorStop(0, `rgba(250, 204, 21, ${0.65 * pulse})`);
    grad.addColorStop(0.55, `rgba(56, 189, 248, ${0.32 * pulse})`);
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(exit.x - 16, exit.y - 16, exit.w + 32, exit.h + 24);

  // Inner shimmering doorway
  ctx.fillStyle = locked ? 'rgba(60, 12, 18, 0.75)' : `rgba(254, 249, 195, ${0.35 + pulse * 0.2})`;
  ctx.fillRect(cx - 22, baseY - 80, 44, 80);

  // Grand crimson Torii gate
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#180607';
  ctx.lineWidth = 2;
  // Pillars
  ctx.fillRect(cx - 32, baseY - 88, 10, 88);
  ctx.strokeRect(cx - 32, baseY - 88, 10, 88);
  ctx.fillRect(cx + 22, baseY - 88, 10, 88);
  ctx.strokeRect(cx + 22, baseY - 88, 10, 88);
  // Lower crossbeam
  ctx.fillRect(cx - 42, baseY - 76, 84, 8);
  ctx.strokeRect(cx - 42, baseY - 76, 84, 8);
  // Upper curved kasagi lintel
  ctx.beginPath();
  ctx.moveTo(cx - 52, baseY - 98);
  ctx.quadraticCurveTo(cx, baseY - 86, cx + 52, baseY - 98);
  ctx.lineTo(cx + 46, baseY - 86);
  ctx.quadraticCurveTo(cx, baseY - 78, cx - 46, baseY - 86);
  ctx.closePath();
  ctx.fillStyle = '#1c1917';
  ctx.fill();
  ctx.stroke();

  if (locked) {
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 20, baseY - 72);
    ctx.lineTo(cx + 20, baseY - 10);
    ctx.moveTo(cx + 20, baseY - 72);
    ctx.lineTo(cx - 20, baseY - 10);
    ctx.stroke();
  }
}

function drawBossBarrier(ctx: CanvasRenderingContext2D, x: number, time: number): void {
  const pulse = 0.45 + Math.sin(time * 8) * 0.2;
  const grad = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
  grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
  grad.addColorStop(0.5, `rgba(239, 68, 68, ${pulse})`);
  grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 10, 0, 20, TILE * 16);
}

function drawChest(ctx: CanvasRenderingContext2D, ch: TreasureChest, time: number): void {
  const w = 36;
  const h = 28;
  const x = ch.x;
  const y = ch.y + 4;

  if (!ch.opened) {
    const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, 30);
    glow.addColorStop(0, `rgba(250, 204, 21, ${0.22 + Math.sin(time * 4) * 0.1})`);
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 30, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = ch.opened ? '#3b2416' : '#6e3f20';
  roundRect(ctx, x, y + (ch.opened ? 8 : 0), w, ch.opened ? h - 8 : h, 4);
  ctx.fill();
  ctx.strokeStyle = '#140b06';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Gold straps & clasp
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x + 5, y + (ch.opened ? 8 : 2), 4, ch.opened ? h - 10 : h - 4);
  ctx.fillRect(x + w - 9, y + (ch.opened ? 8 : 2), 4, ch.opened ? h - 10 : h - 4);
  if (!ch.opened) {
    ctx.fillRect(x + w / 2 - 4, y + 10, 8, 7);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 11);
    ctx.lineTo(x + w - 2, y + 11);
    ctx.stroke();
  }
}

function drawCollectible(ctx: CanvasRenderingContext2D, c: Collectible, time: number): void {
  const bob = c.dynamic ? 0 : Math.sin(time * 4.2 + c.phase) * 4.5;
  const x = c.x;
  const y = c.y + bob;

  if (c.kind === 'coin') {
    const spinW = Math.max(2.5, Math.abs(Math.cos(time * 5 + c.phase)) * 10);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(x, y, spinW, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (spinW > 5) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
  } else if (c.kind === 'diamond') {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 24);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.65)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x + 11, y);
    ctx.lineTo(x, y + 14);
    ctx.lineTo(x - 11, y);
    ctx.closePath();
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(x, y - 11);
    ctx.lineTo(x + 5, y);
    ctx.lineTo(x, y + 3);
    ctx.lineTo(x - 5, y);
    ctx.closePath();
    ctx.fill();
  } else if (c.kind === 'health') {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1.5, y - 4.5, 3, 9);
    ctx.fillRect(x - 4.5, y - 1.5, 9, 3);
  } else if (c.kind === 'energy') {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProp(ctx: CanvasRenderingContext2D, prop: WorldProp, _palette: BiomePalette, time: number): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  const sc = prop.scale ?? 1;
  ctx.scale(prop.flip ? -sc : sc, sc);

  switch (prop.kind) {
    case 'lantern': {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-3, -52, 6, 52);
      ctx.fillRect(-3, -52, 18, 4);
      const sway = Math.sin(time * 2.2 + prop.x * 0.01) * 2;
      const lx = 12 + sway;
      const ly = -38;
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 36);
      glow.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 7, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 3.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'brazier': {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(-10, -24, 20, 12);
      ctx.fillRect(-4, -12, 8, 12);
      ctx.fillRect(-12, -3, 24, 3);
      const flick = Math.sin(time * 16 + prop.x) * 4;
      const glow = ctx.createRadialGradient(0, -32, 3, 0, -32, 52);
      glow.addColorStop(0, 'rgba(249, 115, 22, 0.6)');
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -32, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-9, -24);
      ctx.quadraticCurveTo(flick * 0.4, -46 - Math.abs(flick), 0, -48 - flick * 0.4);
      ctx.quadraticCurveTo(6, -38, 9, -24);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -29, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'banner': {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(-2, -96, 4, 96);
      ctx.fillRect(-2, -94, 26, 3);
      const wave = Math.sin(time * 3.8 + prop.x * 0.02) * 5;
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.moveTo(4, -91);
      ctx.lineTo(22, -91);
      ctx.quadraticCurveTo(22 + wave, -60, 20 + wave, -34);
      ctx.lineTo(13 + wave * 0.6, -44);
      ctx.lineTo(6 + wave * 0.3, -34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(13 + wave * 0.3, -72, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'torii': {
      ctx.fillStyle = 'rgba(153, 27, 27, 0.85)';
      ctx.fillRect(-44, -120, 11, 120);
      ctx.fillRect(33, -120, 11, 120);
      ctx.fillRect(-58, -104, 116, 9);
      ctx.beginPath();
      ctx.moveTo(-70, -132);
      ctx.quadraticCurveTo(0, -118, 70, -132);
      ctx.lineTo(62, -118);
      ctx.quadraticCurveTo(0, -108, -62, -118);
      ctx.closePath();
      ctx.fillStyle = '#1c1917';
      ctx.fill();
      break;
    }
    case 'pillar': {
      ctx.fillStyle = 'rgba(30, 34, 42, 0.85)';
      ctx.fillRect(-10, -150, 20, 150);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.fillRect(-10, -150, 4, 150);
      ctx.fillStyle = '#52525b';
      ctx.fillRect(-14, -150, 28, 8);
      ctx.fillRect(-14, -8, 28, 8);
      break;
    }
    case 'sakura': {
      ctx.strokeStyle = '#2b1d1a';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-8, -50, 10, -100);
      ctx.stroke();
      ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
      const blobs = [
        [-20, -102, 28],
        [14, -116, 34],
        [40, -96, 26],
        [-2, -92, 24],
      ];
      for (const [bx, by, br] of blobs) {
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'pine': {
      ctx.fillStyle = '#1f1815';
      ctx.fillRect(-5, -110, 10, 110);
      ctx.fillStyle = 'rgba(18, 42, 34, 0.88)';
      for (let i = 0; i < 3; i++) {
        const y = -55 - i * 28;
        const w = 44 - i * 10;
        ctx.beginPath();
        ctx.moveTo(0, y - 34);
        ctx.lineTo(w, y);
        ctx.lineTo(-w, y);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'bamboo_cluster': {
      for (let i = -1; i <= 1; i++) {
        const bx = i * 12;
        const sway = Math.sin(time * 1.4 + i) * 4;
        ctx.strokeStyle = i === 0 ? 'rgba(34, 78, 58, 0.8)' : 'rgba(22, 54, 40, 0.72)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + sway, -135 - Math.abs(i) * -18);
        ctx.stroke();
      }
      break;
    }
    case 'crystal': {
      const glow = ctx.createRadialGradient(0, -18, 2, 0, -18, 40);
      glow.addColorStop(0, 'rgba(52, 211, 153, 0.42)');
      glow.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -18, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-2, -36);
      ctx.lineTo(8, 0);
      ctx.fill();
      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(14, -22);
      ctx.lineTo(18, 0);
      ctx.fill();
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#27303f';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-10, -20);
      ctx.lineTo(8, -16);
      ctx.lineTo(20, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'sign_arrow': {
      ctx.fillStyle = '#4a3222';
      ctx.fillRect(-3, -36, 6, 36);
      ctx.beginPath();
      ctx.moveTo(-14, -34);
      ctx.lineTo(14, -34);
      ctx.lineTo(24, -26);
      ctx.lineTo(14, -18);
      ctx.lineTo(-14, -18);
      ctx.closePath();
      ctx.fillStyle = '#6f4b34';
      ctx.fill();
      ctx.strokeStyle = '#1a1009';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

// ============================================================================
// PLAYER NINJA (Realistic Articulated Shinobi + Flowing Ribbon Scarf + Skin Support)
// ============================================================================
function drawPlayer(ctx: CanvasRenderingContext2D, p: Player, skin: NinjaSkin, time: number): void {
  if (p.dead && p.deathTimer > 0.9) return;

  ctx.save();
  const flicker = p.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0 ? 0.45 : 1;
  ctx.globalAlpha = p.stealthAlpha * flicker * (p.dead ? Math.max(0, 1 - p.deathTimer) : 1);

  // 1. Flowing forked ribbon scarf rendered in world coordinates behind ninja
  if (p.scarf.length > 2) {
    ctx.save();
    const n = p.scarf.length;
    const normals: { nx: number; ny: number; w: number }[] = [];
    for (let i = 0; i < n; i++) {
      const prev = p.scarf[Math.max(0, i - 1)];
      const next = p.scarf[Math.min(n - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const t = i / (n - 1);
      // Taper with slight dramatic swell mid-tail
      const w = Math.max(1.1, (1 - t * 0.78) * 5.2 + Math.sin(t * Math.PI) * 1.4);
      normals.push({ nx: -dy / len, ny: dx / len, w });
    }

    // Shadow layer (slightly lower)
    ctx.fillStyle = skin.scarfShadow;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const s = p.scarf[i];
      const { nx, ny, w } = normals[i];
      const px = s.x + nx * w * 0.65;
      const py = s.y + ny * w * 0.65 + 1.8;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = n - 1; i >= 0; i--) {
      const s = p.scarf[i];
      const { nx, ny, w } = normals[i];
      ctx.lineTo(s.x - nx * w * 0.75, s.y - ny * w * 0.75 + 2.2);
    }
    ctx.closePath();
    ctx.fill();

    // Primary silk ribbon layer
    ctx.fillStyle = skin.scarfColor;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const s = p.scarf[i];
      const { nx, ny, w } = normals[i];
      const px = s.x + nx * w * 0.85;
      const py = s.y + ny * w * 0.85;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = n - 1; i >= 0; i--) {
      const s = p.scarf[i];
      const { nx, ny, w } = normals[i];
      ctx.lineTo(s.x - nx * w * 0.55, s.y - ny * w * 0.55);
    }
    ctx.closePath();
    ctx.fill();

    // Forked trailing ribbon tip
    const last = p.scarf[n - 1];
    const prev = p.scarf[n - 2];
    const fdx = last.x - prev.x;
    const fdy = last.y - prev.y;
    const flen = Math.hypot(fdx, fdy) || 1;
    const fx = fdx / flen;
    const fy = fdy / flen;
    ctx.strokeStyle = skin.scarfColor;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(last.x + fx * 6 - fy * 2.5, last.y + fy * 6 + fx * 2.5);
    ctx.stroke();
    ctx.strokeStyle = skin.scarfShadow;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y + 1);
    ctx.lineTo(last.x + fx * 4.5 + fy * 3, last.y + fy * 4.5 - fx * 3 + 1);
    ctx.stroke();
    ctx.restore();
  }

  const cx = p.x + p.w / 2;
  const bottomY = p.y + p.h;
  ctx.translate(cx, bottomY);

  // Soft ground contact shadow
  if (p.grounded && !p.dead) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, p.sliding ? 22 : 16, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Active Wind Guard barrier ring (world-aligned around shinobi)
  if (p.guardTimer > 0 && !p.dead) {
    ctx.save();
    const fade = Math.min(1, p.guardTimer / 0.45);
    ctx.translate(0, -p.h * 0.5);
    const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, 38);
    aura.addColorStop(0, `rgba(125, 211, 252, ${0.06 * fade})`);
    aura.addColorStop(0.75, `rgba(56, 189, 248, ${0.18 * fade})`);
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const baseA = time * 6.8 + (i * Math.PI * 2) / 3;
      ctx.strokeStyle = i === 0 ? `rgba(224, 242, 254, ${0.85 * fade})` : `rgba(56, 189, 248, ${0.72 * fade})`;
      ctx.lineWidth = i === 0 ? 2.6 : 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, 31 + (i % 2) * 3, baseA, baseA + 1.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.scale(p.facing, 1);

  // Articulated pose angles (radians)
  let bodyLean = 0.08;
  let bobY = 0;
  let bThigh = -0.18;
  let bKnee = 0.22;
  let fThigh = 0.2;
  let fKnee = 0.14;
  let bArm = 0.22;
  let bElbow = -0.35;
  let fArm = 0.12;
  let fElbow = -0.4;
  let spin = 0;

  const blinkWave = Math.sin(time * 0.92 + 0.4);
  const isBlinking = p.animState === 'idle' && blinkWave > 0.985;
  let swordAngleOffset = 0;

  if (p.animState === 'idle') {
    const breath = Math.sin(time * 3.1);
    const sway = Math.sin(time * 1.55);
    bobY = breath * 1.45;
    bodyLean = 0.09 + breath * 0.025 + sway * 0.015;
    bThigh = -0.24 - sway * 0.03;
    bKnee = 0.24 + breath * 0.03;
    fThigh = 0.24 + sway * 0.03;
    fKnee = 0.16 + breath * 0.03;
    bArm = 0.38 + breath * 0.08;
    bElbow = -0.58 - breath * 0.06;
    fArm = 0.08 + breath * 0.06;
    fElbow = -0.82 - breath * 0.08;
  } else if (p.animState === 'run') {
    const cycle = p.animTime * 16.2;
    const s = Math.sin(cycle);
    const c = Math.cos(cycle);
    const dbl = Math.sin(cycle * 2);
    bodyLean = 0.44 + dbl * 0.04;
    bobY = -Math.abs(s) * 4.2 + 0.8;
    // Authentic low shinobi-bashiri sprint: deep lean, high knee pump, swept-back arms
    bThigh = -s * 0.86;
    bKnee = Math.max(0.14, -c * 1.05 + 0.38);
    fThigh = s * 0.86;
    fKnee = Math.max(0.14, c * 1.05 + 0.38);
    bArm = 0.92 + s * 0.22;
    bElbow = -0.14 - Math.abs(c) * 0.08;
    fArm = 0.78 - s * 0.22;
    fElbow = -0.2 - Math.abs(s) * 0.08;
  } else if (p.animState === 'jump') {
    bodyLean = 0.22;
    bThigh = -0.66;
    bKnee = 1.12;
    fThigh = 0.44;
    fKnee = 0.78;
    bArm = 0.62;
    bElbow = -0.45;
    fArm = -0.78;
    fElbow = -0.42;
  } else if (p.animState === 'double_jump') {
    spin = p.animTime * 21;
    bodyLean = 0.34;
    bThigh = -0.88;
    bKnee = 1.32;
    fThigh = 0.56;
    fKnee = 1.18;
    bArm = 0.88;
    bElbow = -0.6;
    fArm = -0.96;
    fElbow = -0.5;
  } else if (p.animState === 'fall') {
    const flutter = Math.sin(time * 18) * 0.08;
    bodyLean = 0.06;
    bThigh = -0.18 + flutter;
    bKnee = 0.58;
    fThigh = 0.38 - flutter;
    fKnee = 0.32;
    bArm = -0.92 + flutter * 1.4;
    bElbow = -0.32;
    fArm = -1.12 - flutter * 1.4;
    fElbow = -0.42;
  } else if (p.animState === 'wall_slide' || p.animState === 'wall_climb') {
    const k = p.animState === 'wall_climb' ? Math.sin(p.animTime * 17) * 0.5 : 0;
    bodyLean = -0.08;
    bThigh = -0.48 + k;
    bKnee = 0.78;
    fThigh = 0.26 - k;
    fKnee = 0.46;
    bArm = -1.18 - k;
    bElbow = -0.42;
    fArm = -1.38 + k;
    fElbow = -0.5;
  } else if (p.animState === 'crouch') {
    const breath = Math.sin(time * 3.6) * 0.5;
    bodyLean = 0.48;
    bobY = 1.2 + breath * 0.6;
    bThigh = -0.64;
    bKnee = 1.24;
    fThigh = 0.54;
    fKnee = 0.98;
    bArm = 0.62;
    bElbow = -0.5;
    fArm = -0.14;
    fElbow = -0.78;
  } else if (p.animState === 'slide') {
    bodyLean = -0.92;
    bThigh = 0.95;
    bKnee = 0.78;
    fThigh = 1.28;
    fKnee = 0.08;
    bArm = -0.48;
    bElbow = -0.25;
    fArm = 0.62;
    fElbow = -0.36;
  } else if (p.animState === 'dash') {
    bodyLean = 0.78;
    bThigh = -1.04;
    bKnee = 0.34;
    fThigh = 0.5;
    fKnee = 0.74;
    bArm = 1.12;
    bElbow = -0.08;
    fArm = 0.96;
    fElbow = -0.14;
  } else if (p.animState === 'attack') {
    const step = p.activeComboStep;
    const rawT = Math.max(0, Math.min(1, 1 - p.attackTimer / 0.19));
    // Fast snap ease-out for martial arts blade speed
    const t = 1 - Math.pow(1 - rawT, 3);
    if (step === 1) {
      // Horizontal nukitsuke draw-slash
      bodyLean = 0.24 + t * 0.28;
      bobY = 1.5;
      bThigh = -0.54 - t * 0.08;
      bKnee = 0.36;
      fThigh = 0.56 + t * 0.14;
      fKnee = 0.28;
      bArm = 0.55 + t * 0.4;
      bElbow = -0.45;
      fArm = -1.1 + t * 1.15;
      fElbow = -0.2 + t * 0.22;
      swordAngleOffset = -0.6 + t * 0.75;
    } else if (step === 2) {
      // Rising diagonal kesa-giri uppercut
      bodyLean = 0.44 - t * 0.24;
      bobY = 1.2 - t * 2.5;
      bThigh = -0.48;
      bKnee = 0.42 - t * 0.12;
      fThigh = 0.62;
      fKnee = 0.22;
      bArm = 0.85 - t * 0.3;
      bElbow = -0.35;
      fArm = 0.45 - t * 2.05;
      fElbow = -0.25;
      swordAngleOffset = 0.45 - t * 1.05;
    } else {
      // Overhead kabutowari finisher cleave
      bodyLean = -0.05 + t * 0.68;
      bobY = -2.2 + t * 3.8;
      bThigh = -0.68;
      bKnee = 0.32;
      fThigh = 0.68 + t * 0.14;
      fKnee = 0.38;
      bArm = -0.4 + t * 1.1;
      bElbow = -0.35;
      fArm = -2.15 + t * 2.35;
      fElbow = -0.18 + t * 0.2;
      swordAngleOffset = -0.7 + t * 1.05;
    }
  } else if (p.animState === 'throw') {
    const rawT = Math.max(0, Math.min(1, 1 - p.throwTimer / 0.16));
    const snap = Math.sin(rawT * Math.PI);
    bodyLean = 0.26 + rawT * 0.16;
    bThigh = -0.38;
    bKnee = 0.28;
    fThigh = 0.48;
    fKnee = 0.24;
    bArm = 0.8 + snap * 0.25;
    bElbow = -0.3;
    fArm = -1.65 + rawT * 1.35;
    fElbow = -0.4 + rawT * 0.38;
  } else if (p.animState === 'hurt') {
    const recoil = Math.sin(time * 36) * 0.06;
    bodyLean = -0.46 + recoil;
    bThigh = -0.28;
    bKnee = 0.3;
    fThigh = 0.32;
    fKnee = 0.4;
    bArm = -0.68;
    bElbow = -0.45;
    fArm = -0.82;
    fElbow = -0.5;
  }

  const isLow = p.crouching || p.sliding;
  const hipY = isLow ? -10 : -19 + bobY;

  if (spin !== 0) {
    // Motion ribbon ring behind double-jump somersault
    ctx.save();
    ctx.translate(0, -24);
    ctx.strokeStyle = skin.scarfColor;
    ctx.globalAlpha *= 0.48;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 22, spin - 1.7, spin + 0.2);
    ctx.stroke();
    ctx.restore();

    ctx.translate(0, -24);
    ctx.rotate(spin);
    ctx.translate(0, 24);
  }
  if (p.dead) {
    const fall = Math.min(1, p.deathTimer / 0.38);
    ctx.translate(0, -6 * fall);
    ctx.rotate(-Math.PI * 0.48 * fall);
  }

  const hit = p.hitFlash > 0;
  const suit = hit ? '#ffffff' : skin.suitColor;
  const suitHi = hit ? '#ffffff' : skin.suitHighlight;
  const suitDark = hit ? '#ffffff' : '#080a0f';
  const wrap = hit ? '#ffffff' : skin.wrapColor;
  const trim = hit ? '#ffffff' : skin.trimColor;
  const scarf = hit ? '#ffffff' : skin.scarfColor;
  const scarfSh = hit ? '#ffffff' : skin.scarfShadow;
  const ink = '#040508';

  const drawLimbLeg = (thighAngle: number, kneeAngle: number, fill: string, hi: boolean) => {
    const thighLen = isLow ? 6.5 : 10.5;
    const shinLen = isLow ? 6 : 9.5;
    ctx.save();
    ctx.translate(hi ? 1.5 : -2, hipY);
    ctx.rotate(thighAngle);

    // Tapered hakama thigh
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-4.4, -1);
    ctx.lineTo(4.4, -1);
    ctx.lineTo(3.6, thighLen);
    ctx.lineTo(-3.2, thighLen);
    ctx.closePath();
    ctx.fill();
    if (hi && !hit) {
      ctx.fillStyle = suitHi;
      ctx.fillRect(0.6, 0, 2.2, thighLen - 1);
    }

    // Shin + kyahan wrap + tabi boot
    ctx.translate(0, thighLen);
    ctx.rotate(kneeAngle);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-3, -1);
    ctx.lineTo(3, -1);
    ctx.lineTo(2.4, shinLen);
    ctx.lineTo(-2.4, shinLen);
    ctx.closePath();
    ctx.fill();

    // Crossed kyahan shin wraps
    ctx.strokeStyle = wrap;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2.7, 2);
    ctx.lineTo(2.7, 3.6);
    ctx.moveTo(2.7, 4.4);
    ctx.lineTo(-2.5, 6);
    ctx.stroke();

    // Tabi boot silhouette (pointing forward)
    ctx.fillStyle = '#06070a';
    ctx.beginPath();
    ctx.moveTo(-2.5, shinLen - 1.5);
    ctx.lineTo(2.5, shinLen - 1.5);
    ctx.lineTo(5.6, shinLen + 1.4);
    ctx.lineTo(5.0, shinLen + 2.8);
    ctx.lineTo(-2.8, shinLen + 2.8);
    ctx.closePath();
    ctx.fill();
    // Subtle split-toe accent
    ctx.strokeStyle = wrap;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(2.8, shinLen + 1.6);
    ctx.lineTo(5.2, shinLen + 1.8);
    ctx.stroke();
    ctx.restore();
  };

  const drawLimbArm = (shoulderAngle: number, elbowAngle: number, isFront: boolean, withSword: boolean) => {
    const upper = 8;
    const fore = 8.2;
    ctx.save();
    ctx.translate(isFront ? 2.8 : -2.2, -16.5);
    ctx.rotate(shoulderAngle);

    // Shoulder arm sleeve
    ctx.fillStyle = isFront ? suit : suitDark;
    ctx.beginPath();
    ctx.moveTo(-2.8, -1);
    ctx.lineTo(2.8, -1);
    ctx.lineTo(2.4, upper);
    ctx.lineTo(-2.4, upper);
    ctx.closePath();
    ctx.fill();

    // Forearm kote bracer
    ctx.translate(0, upper);
    ctx.rotate(elbowAngle);
    ctx.fillStyle = isFront ? suitHi : suitDark;
    ctx.beginPath();
    ctx.moveTo(-2.3, -1);
    ctx.lineTo(2.3, -1);
    ctx.lineTo(1.9, fore);
    ctx.lineTo(-1.9, fore);
    ctx.closePath();
    ctx.fill();

    // Armored bracer plate + cord wrap
    ctx.fillStyle = isFront ? trim : wrap;
    ctx.fillRect(0.2, 1.5, 2.0, fore - 3);
    ctx.strokeStyle = wrap;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2.1, 2.8);
    ctx.lineTo(2.1, 2.8);
    ctx.moveTo(-2.0, 5.5);
    ctx.lineTo(2.0, 5.5);
    ctx.stroke();

    // Wrapped fist / hand
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.arc(0, fore + 0.8, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Drawn curved katana during melee attack
    if (withSword) {
      ctx.save();
      ctx.translate(0.5, fore + 0.6);
      ctx.rotate(swordAngleOffset);
      // Tsuka (wrapped hilt)
      ctx.fillStyle = wrap;
      ctx.fillRect(-9, -1.6, 10, 3.2);
      ctx.fillStyle = trim;
      ctx.fillRect(-9.5, -1.8, 1.8, 3.6);
      // Tsuba (handguard)
      ctx.fillStyle = trim;
      ctx.fillRect(0.5, -4.4, 2.6, 8.8);
      // Curved tapered blade
      ctx.fillStyle = hit ? '#ffffff' : skin.bladeColor;
      ctx.beginPath();
      ctx.moveTo(3, -1.9);
      ctx.quadraticCurveTo(22, -4.2, 39, -7.2);
      ctx.lineTo(35.5, -3.4);
      ctx.quadraticCurveTo(20, -0.6, 3, 1.7);
      ctx.closePath();
      ctx.fill();
      // Gleaming edge highlight (hamon)
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4, -1.3);
      ctx.quadraticCurveTo(21, -3.6, 37.5, -6.5);
      ctx.stroke();
      ctx.restore();
    } else if (isFront && p.animState === 'throw') {
      // Shuriken glint in throwing hand
      ctx.fillStyle = skin.bladeColor;
      ctx.beginPath();
      ctx.moveTo(0, fore - 2);
      ctx.lineTo(4, fore + 1);
      ctx.lineTo(0, fore + 4);
      ctx.lineTo(-4, fore + 1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  // Back leg first
  drawLimbLeg(bThigh, bKnee, suitDark, false);

  // Back katana scabbard (saya) angled across shoulders
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(bodyLean);

  if (!isLow) {
    ctx.save();
    ctx.translate(-2.5, -14.5);
    ctx.rotate(-0.72);
    // Scabbard body
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.moveTo(-22, -2.1);
    ctx.quadraticCurveTo(0, -1.1, 14, -2.2);
    ctx.lineTo(14, 2.0);
    ctx.quadraticCurveTo(0, 2.9, -22, 1.7);
    ctx.closePath();
    ctx.fill();
    // Kojiri end cap & kurikata band
    ctx.fillStyle = trim;
    ctx.fillRect(-22, -2, 3, 3.8);
    ctx.fillRect(10.5, -2.4, 2.6, 4.6);
    if (p.animState !== 'attack') {
      // Hilt protruding over shoulder
      ctx.fillStyle = wrap;
      ctx.fillRect(13.5, -2.0, 10, 4.0);
      // Diamond tsuka-ito pattern
      ctx.strokeStyle = '#0a0c12';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(15, -2);
      ctx.lineTo(17, 2);
      ctx.lineTo(19, -2);
      ctx.lineTo(21, 2);
      ctx.stroke();
      // Tsuba guard
      ctx.fillStyle = trim;
      ctx.fillRect(12.2, -4.6, 2.4, 9.2);
    }
    ctx.restore();
  }

  // Trailing back arm behind torso
  drawLimbArm(bArm, bElbow, false, false);

  // Front leg overlaps rear hip smoothly
  ctx.restore();
  drawLimbLeg(fThigh, fKnee, suit, true);

  // Re-enter torso transform for upper body
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(bodyLean);

  // Hanging obi sash tails behind waist
  const tailWave = Math.sin(time * 8 + p.animTime * 4) * 2.5;
  ctx.fillStyle = scarfSh;
  ctx.beginPath();
  ctx.moveTo(-6, -2);
  ctx.quadraticCurveTo(-12, 3 + tailWave * 0.4, -15, 9 + tailWave);
  ctx.lineTo(-11.5, 9 + tailWave);
  ctx.quadraticCurveTo(-9, 3, -4, -1);
  ctx.closePath();
  ctx.fill();

  // Fitted Uwagi tunic torso (tapered V-silhouette)
  ctx.fillStyle = suit;
  ctx.beginPath();
  ctx.moveTo(-8.8, -19);
  ctx.lineTo(8.8, -19);
  ctx.lineTo(6.6, -1);
  ctx.lineTo(-6.6, -1);
  ctx.closePath();
  ctx.fill();

  // Tunic chest highlight & crossed lapel (eri)
  if (!hit) {
    ctx.fillStyle = suitHi;
    ctx.beginPath();
    ctx.moveTo(1.2, -18.5);
    ctx.lineTo(8.2, -18.5);
    ctx.lineTo(6.2, -3.5);
    ctx.lineTo(0.8, -3.5);
    ctx.closePath();
    ctx.fill();

    // Diagonal kimono fold line
    ctx.strokeStyle = wrap;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3.5, -18.5);
    ctx.lineTo(4.2, -4.5);
    ctx.moveTo(4.6, -18.5);
    ctx.lineTo(0.2, -11.5);
    ctx.stroke();
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-8.8, -19);
  ctx.lineTo(8.8, -19);
  ctx.lineTo(6.6, -1);
  ctx.lineTo(-6.6, -1);
  ctx.closePath();
  ctx.stroke();

  // Layered shoulder armor trim (sode)
  ctx.fillStyle = suitHi;
  roundRect(ctx, -9.8, -20.2, 6.2, 4.6, 1.8);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-9.5, -17.2, 5.6, 1.3);
  ctx.fillStyle = suitHi;
  roundRect(ctx, 3.6, -20.2, 6.4, 4.6, 1.8);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(3.8, -17.2, 6.0, 1.3);

  // Tied Obi sash + smoke-bomb utility pouch
  ctx.fillStyle = scarf;
  ctx.fillRect(-7.2, -5.2, 14.4, 3.8);
  ctx.fillStyle = scarfSh;
  ctx.fillRect(-7.2, -2.5, 14.4, 1.2);
  ctx.fillStyle = '#242934';
  roundRect(ctx, -8.5, -5.8, 4.2, 5.0, 1.2);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-7.6, -4.2, 2.4, 1.0);

  // Neck cowl & layered crimson scarf collar
  ctx.fillStyle = scarfSh;
  roundRect(ctx, -8.6, -23.5, 17.2, 6.2, 2.8);
  ctx.fill();
  ctx.fillStyle = scarf;
  ctx.beginPath();
  ctx.moveTo(-8.4, -22.8);
  ctx.quadraticCurveTo(0, -19.8, 8.6, -22.8);
  ctx.lineTo(8.0, -18.2);
  ctx.quadraticCurveTo(0, -16.4, -8.0, -18.2);
  ctx.closePath();
  ctx.fill();

  // Sculpted Zukin hood silhouette (not a plain circle!)
  ctx.fillStyle = suit;
  ctx.beginPath();
  ctx.moveTo(-8.8, -22.5);
  ctx.quadraticCurveTo(-10.8, -28.5, -7.8, -34.2);
  ctx.quadraticCurveTo(-3.2, -38.8, 3.8, -37.2);
  ctx.quadraticCurveTo(9.2, -35.6, 9.6, -29.8);
  ctx.quadraticCurveTo(9.8, -24.5, 7.6, -21.8);
  ctx.closePath();
  ctx.fill();

  if (!hit) {
    // Crown rim light following moon/sky direction
    ctx.fillStyle = suitHi;
    ctx.beginPath();
    ctx.moveTo(-4, -36.8);
    ctx.quadraticCurveTo(4.2, -37.2, 8.8, -31.8);
    ctx.quadraticCurveTo(6.4, -33.2, 1.2, -33.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Authentic Hachigane metal forehead protector with rivets
  ctx.fillStyle = hit ? '#ffffff' : '#334155';
  ctx.beginPath();
  ctx.moveTo(-7.2, -33.2);
  ctx.quadraticCurveTo(1.2, -34.8, 9.0, -32.6);
  ctx.lineTo(8.8, -29.6);
  ctx.quadraticCurveTo(1.2, -31.4, -7.0, -30.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-7.2, -30.4, 16.0, 1.2);
  if (!hit) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-1.8, -33.1, 6.2, 1.0); // metallic sheen
    ctx.fillRect(6.2, -31.9, 1.2, 1.2);
    ctx.fillRect(-4.6, -32.1, 1.2, 1.2);
  }

  // Skin-tone eye slit beneath brow plate
  if (!hit) {
    ctx.fillStyle = '#d4a373';
    ctx.beginPath();
    ctx.moveTo(0.2, -29.5);
    ctx.lineTo(8.4, -29.4);
    ctx.lineTo(8.0, -25.4);
    ctx.lineTo(0.8, -25.8);
    ctx.closePath();
    ctx.fill();
  }

  // Focused furrowed brow & glowing shinobi eye
  if (!hit && !p.dead) {
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.moveTo(0.8, -29.2);
    ctx.lineTo(8.4, -29.4);
    ctx.lineTo(8.2, -28.0);
    ctx.lineTo(1.4, -27.2);
    ctx.closePath();
    ctx.fill();

    if (!isBlinking) {
      ctx.save();
      ctx.shadowColor = skin.eyeGlow;
      ctx.shadowBlur = 10;
      ctx.fillStyle = skin.eyeColor;
      ctx.beginPath();
      ctx.moveTo(2.0, -27.4);
      ctx.lineTo(7.8, -28.2);
      ctx.lineTo(7.0, -26.1);
      ctx.lineTo(2.4, -26.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2.2, -26.8);
      ctx.lineTo(7.4, -27.2);
      ctx.stroke();
    }
  }

  // Menpo cloth lower face mask with crisp nose bridge ridge
  ctx.fillStyle = suitDark;
  ctx.beginPath();
  ctx.moveTo(-7.8, -26.2);
  ctx.lineTo(1.4, -26.4);
  ctx.lineTo(8.6, -26.0);
  ctx.quadraticCurveTo(8.8, -22.2, 5.2, -20.8);
  ctx.lineTo(-7.2, -21.2);
  ctx.closePath();
  ctx.fill();
  if (!hit) {
    ctx.strokeStyle = suitHi;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(5.2, -25.8);
    ctx.quadraticCurveTo(3.8, -23.4, -0.5, -22.2);
    ctx.stroke();
  }

  // Front arm + drawn curved katana / throwing star
  drawLimbArm(fArm, fElbow, true, p.animState === 'attack');

  ctx.restore();
  ctx.restore();
}

function drawAfterimage(ctx: CanvasRenderingContext2D, img: Afterimage): void {
  const t = img.life / img.maxLife;
  ctx.save();
  ctx.globalAlpha = t * 0.44;
  ctx.translate(img.x + img.w / 2, img.y + img.h);
  ctx.scale(img.facing, 1);
  ctx.fillStyle = img.color;
  // Crisp leaning shinobi silhouette instead of plain rounded rectangle
  const h = img.crouching ? 28 : 48;
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(-3, -h * 0.45);
  ctx.lineTo(-8, -h * 0.72);
  ctx.quadraticCurveTo(-5, -h, 4, -h * 0.94);
  ctx.quadraticCurveTo(10, -h * 0.75, 7, -h * 0.48);
  ctx.lineTo(11, 0);
  ctx.lineTo(3, 0);
  ctx.lineTo(0, -h * 0.34);
  ctx.lineTo(-4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// ENEMIES & BOSSES
// ============================================================================
function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number, canStealthStrike = false): void {
  ctx.save();
  const deadFade = e.state === 'dead' ? Math.max(0, e.deathTimer / 0.45) : 1;
  ctx.globalAlpha = e.alpha * deadFade;

  const cx = e.x + e.w / 2;
  const bottomY = e.y + e.h;
  ctx.translate(cx, bottomY);

  if (e.kind !== 'bat' && e.grounded && e.state !== 'dead') {
    ctx.save();
    ctx.fillStyle = e.isElite ? 'rgba(217, 119, 6, 0.36)' : 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, e.isBoss ? Math.max(26, e.w * 0.55) : Math.max(13, e.w * (e.isElite ? 0.56 : 0.46)), e.isBoss ? 5.5 : 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (e.isElite && !e.isBoss && e.state !== 'dead') {
    ctx.save();
    const aura = ctx.createRadialGradient(0, -e.h * 0.5, 4, 0, -e.h * 0.5, Math.max(e.w, e.h) * 0.72);
    aura.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
    aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -e.h * 0.5, Math.max(e.w, e.h) * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.scale(e.facing, 1);

  const hit = e.hitFlash > 0;
  const windup = e.state === 'windup';

  if (e.kind === 'bat') {
    const flap = Math.sin(time * 20 + e.id) * 10;
    ctx.translate(0, -e.h / 2);
    ctx.fillStyle = hit ? '#ffffff' : windup ? '#991b1b' : '#2e1f36';
    // Wings
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-12, -12 + flap, -22, flap);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(12, -12 + flap, 22, flap);
    ctx.lineTo(10, 6);
    ctx.closePath();
    ctx.fill();
    // Body
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    // Glowing red eyes
    if (!hit) {
      ctx.fillStyle = '#f87171';
      ctx.fillRect(2, -2, 3, 2);
    }
  } else if (e.kind === 'samurai') {
    const walk = Math.abs(e.vx) > 10 ? Math.sin(time * 10 + e.id) * 0.45 : 0;
    // Legs
    ctx.strokeStyle = hit ? '#fff' : '#1f191a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-4 + walk * 10, 0);
    ctx.moveTo(4, -18);
    ctx.lineTo(4 - walk * 10, 0);
    ctx.stroke();
    // Armored torso (do)
    ctx.fillStyle = hit ? '#fff' : '#4a1d1f';
    roundRect(ctx, -12, -40, 24, 24, 4);
    ctx.fill();
    ctx.strokeStyle = '#090607';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Gold armor plates
    if (!hit) {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-10, -34, 20, 3);
      ctx.fillRect(-10, -26, 20, 3);
    }
    // Kabuto helmet
    ctx.fillStyle = hit ? '#fff' : '#261719';
    ctx.beginPath();
    ctx.arc(0, -46, 10, 0, Math.PI * 2);
    ctx.fill();
    // Helmet crest horns
    ctx.strokeStyle = hit ? '#fff' : '#d97706';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.lineTo(-8, -62);
    ctx.moveTo(0, -52);
    ctx.lineTo(8, -62);
    ctx.stroke();
    // Glowing eye visor
    if (!hit) {
      ctx.fillStyle = windup ? '#fef08a' : '#ef4444';
      ctx.fillRect(2, -47, 6, 2.5);
    }
    // Katana (raised on windup!)
    ctx.save();
    ctx.translate(8, -32);
    ctx.rotate(windup ? -2.0 : e.state === 'attack' ? 0.5 : -0.3);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(30, -4);
    ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'archer') {
    ctx.strokeStyle = hit ? '#fff' : '#1e242b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-3, -16);
    ctx.lineTo(-4, 0);
    ctx.moveTo(3, -16);
    ctx.lineTo(5, 0);
    ctx.stroke();
    // Tunic
    ctx.fillStyle = hit ? '#fff' : '#334155';
    roundRect(ctx, -9, -36, 18, 22, 4);
    ctx.fill();
    // Conical straw kasa hat
    ctx.fillStyle = hit ? '#fff' : '#926239';
    ctx.beginPath();
    ctx.moveTo(-17, -40);
    ctx.lineTo(0, -54);
    ctx.lineTo(17, -40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#140c06';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Longbow
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(8, -28, 16, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    if (windup) {
      // Glowing arrow tip telegraph
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(22, -28, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.kind === 'ninja') {
    const running = Math.abs(e.vx) > 22;
    const crouching = e.state === 'stealth';
    const cyc = time * (running ? 16.5 : 3.2) + e.id * 1.7;
    const s = Math.sin(cyc);
    const c = Math.cos(cyc);
    const lean = windup ? 0.12 : e.state === 'attack' ? 0.56 : running ? 0.44 : crouching ? 0.5 : 0.1;
    const bob = running ? -Math.abs(s) * 3.5 : crouching ? 2 : Math.sin(cyc) * 1.2;
    const suit = hit ? '#ffffff' : e.isElite ? '#221c2e' : '#1b1628';
    const suitHi = hit ? '#ffffff' : e.isElite ? '#423359' : '#312749';
    const wrapCol = hit ? '#ffffff' : e.isElite ? '#d97706' : '#581c87';
    const scarfCol = hit ? '#ffffff' : e.isElite ? '#f59e0b' : '#a855f7';
    const scarfSh = hit ? '#ffffff' : e.isElite ? '#92400e' : '#6b21a8';
    const hipY = -18 + bob;

    // Flowing forked scarf ribbon
    if (!hit) {
      const wave = Math.sin(time * 11 + e.id) * 4.5;
      ctx.fillStyle = scarfCol;
      ctx.beginPath();
      ctx.moveTo(-4, hipY - 19);
      ctx.quadraticCurveTo(-18, hipY - 22 + wave * 0.6, -32, hipY - 12 + wave);
      ctx.lineTo(-26, hipY - 8 + wave);
      ctx.quadraticCurveTo(-14, hipY - 15, -4, hipY - 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = scarfSh;
      ctx.beginPath();
      ctx.moveTo(-6, hipY - 16);
      ctx.quadraticCurveTo(-16, hipY - 13 + wave * 0.8, -24, hipY - 5 + wave * 1.1);
      ctx.lineTo(-18, hipY - 4 + wave);
      ctx.quadraticCurveTo(-12, hipY - 11, -5, hipY - 13);
      ctx.closePath();
      ctx.fill();
    }

    const drawELeg = (thA: number, knA: number, fill: string) => {
      ctx.save();
      ctx.translate(0, hipY);
      ctx.rotate(thA);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(-4, -1);
      ctx.lineTo(4, -1);
      ctx.lineTo(3.2, 10);
      ctx.lineTo(-2.8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.translate(0, 10);
      ctx.rotate(knA);
      ctx.fillRect(-2.4, -1, 4.8, 9);
      ctx.strokeStyle = wrapCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-2.5, 2.2);
      ctx.lineTo(2.5, 4);
      ctx.moveTo(2.5, 4.8);
      ctx.lineTo(-2.4, 6.6);
      ctx.stroke();
      ctx.fillStyle = '#07060a';
      ctx.beginPath();
      ctx.moveTo(-2.4, 7.5);
      ctx.lineTo(5, 9.5);
      ctx.lineTo(-2.6, 10.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const bTh = running ? -s * 0.8 : crouching ? -0.5 : -0.22;
    const bKn = running ? Math.max(0.14, -c * 0.95 + 0.35) : crouching ? 1.0 : 0.24;
    const fTh = running ? s * 0.8 : crouching ? 0.45 : 0.22;
    const fKn = running ? Math.max(0.14, c * 0.95 + 0.35) : crouching ? 0.85 : 0.16;

    drawELeg(bTh, bKn, hit ? '#ffffff' : '#0f0c18');
    drawELeg(fTh, fKn, suit);

    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(lean);

    // Tapered shinobi tunic
    ctx.fillStyle = suit;
    ctx.beginPath();
    ctx.moveTo(-8, -18);
    ctx.lineTo(8, -18);
    ctx.lineTo(6, -1);
    ctx.lineTo(-6, -1);
    ctx.closePath();
    ctx.fill();
    if (!hit) {
      ctx.fillStyle = suitHi;
      ctx.beginPath();
      ctx.moveTo(1, -17);
      ctx.lineTo(7.4, -17);
      ctx.lineTo(5.6, -3);
      ctx.lineTo(0.8, -3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = wrapCol;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-3, -17);
      ctx.lineTo(4, -4);
      ctx.stroke();
    }
    // Obi sash
    ctx.fillStyle = scarfCol;
    ctx.fillRect(-6.8, -5, 13.6, 3.6);
    // Scarf neck cowl
    ctx.fillStyle = scarfSh;
    roundRect(ctx, -8.2, -22, 16.4, 5.5, 2.4);
    ctx.fill();
    ctx.fillStyle = scarfCol;
    roundRect(ctx, -7.8, -21.2, 15.6, 4.2, 2);
    ctx.fill();

    // Sculpted Zukin hood + hachigane plate + menpo mask
    ctx.fillStyle = suit;
    ctx.beginPath();
    ctx.moveTo(-8.2, -21);
    ctx.quadraticCurveTo(-9.5, -28, -6.5, -32.8);
    ctx.quadraticCurveTo(0, -36.8, 7.6, -32.2);
    ctx.quadraticCurveTo(9.2, -26.5, 7.2, -20.6);
    ctx.closePath();
    ctx.fill();
    if (!hit) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-6.5, -31.5, 14.5, 3);
      ctx.fillStyle = scarfCol;
      ctx.fillRect(-6.5, -28.8, 14.5, 1.1);
      ctx.fillStyle = windup ? '#fde047' : e.isElite ? '#fde68a' : '#c084fc';
      ctx.beginPath();
      ctx.moveTo(1.5, -26.4);
      ctx.lineTo(7.4, -27.2);
      ctx.lineTo(6.6, -24.8);
      ctx.lineTo(2, -25.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#09070f';
      ctx.fillRect(-7, -24.5, 15, 4);
    }

    // Front arm with curved tantō / ninja blade
    ctx.save();
    ctx.translate(2.4, -15);
    const armA = windup ? -1.85 : e.state === 'attack' ? -0.15 : running ? 0.72 : -0.2;
    ctx.rotate(armA);
    ctx.fillStyle = suitHi;
    ctx.fillRect(-2.4, 0, 4.8, 14);
    ctx.fillStyle = hit ? '#ffffff' : '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(14, 10, 26, 7);
    ctx.lineTo(23, 11);
    ctx.quadraticCurveTo(12, 13.5, 0, 14.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  } else if (e.kind === 'boss_samurai') {
    const enraged = e.phase === 2;
    const walk = Math.abs(e.vx) > 15 ? Math.sin(time * 8) * 10 : 0;
    if (enraged && !hit) {
      const aura = ctx.createRadialGradient(0, -54, 10, 0, -54, 78);
      aura.addColorStop(0, 'rgba(239, 68, 68, 0.35)');
      aura.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -54, 78, 0, Math.PI * 2);
      ctx.fill();
    }
    // Massive legs
    ctx.strokeStyle = hit ? '#fff' : '#1c1214';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-12, -34);
    ctx.lineTo(-14 + walk, 0);
    ctx.moveTo(12, -34);
    ctx.lineTo(14 - walk, 0);
    ctx.stroke();
    // Armored hulk torso
    ctx.fillStyle = hit ? '#fff' : enraged ? '#5c1418' : '#3a171c';
    roundRect(ctx, -28, -80, 56, 48, 8);
    ctx.fill();
    ctx.strokeStyle = '#090405';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Shoulder pauldrons (sode)
    ctx.fillStyle = hit ? '#fff' : '#7f1d1d';
    roundRect(ctx, -38, -82, 16, 26, 4);
    ctx.fill();
    roundRect(ctx, 22, -82, 16, 26, 4);
    ctx.fill();
    if (!hit) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-24, -68, 48, 5);
      ctx.fillRect(-24, -52, 48, 5);
    }
    // Giant horned kabuto
    ctx.fillStyle = hit ? '#fff' : '#180d10';
    ctx.beginPath();
    ctx.arc(0, -92, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hit ? '#fff' : '#fbbf24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -104);
    ctx.quadraticCurveTo(-18, -118, -24, -132);
    ctx.moveTo(0, -104);
    ctx.quadraticCurveTo(18, -118, 24, -132);
    ctx.stroke();
    if (!hit) {
      ctx.fillStyle = windup ? '#fef08a' : '#ef4444';
      ctx.fillRect(4, -95, 12, 4.5);
    }
    // Giant Odachi blade
    ctx.save();
    ctx.translate(18, -62);
    ctx.rotate(windup ? -2.25 : e.state === 'attack' ? 0.55 : e.state === 'charge' ? 0.1 : -0.45);
    ctx.strokeStyle = enraged ? '#fca5a5' : '#e2e8f0';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(74, -10);
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(4, -8);
    ctx.lineTo(4, 8);
    ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'boss_ninja') {
    const enraged = e.phase === 2;
    const running = Math.abs(e.vx) > 24;
    const cyc = time * (running ? 14 : 3.2);
    const s = Math.sin(cyc);
    const c = Math.cos(cyc);
    const lean = windup ? -0.18 : e.state === 'attack' || e.state === 'charge' ? 0.56 : e.state === 'leap' ? 0.34 : running ? 0.38 : 0.1;
    const bob = running ? -Math.abs(s) * 4.5 : Math.sin(cyc) * 2;
    const primary = hit ? '#ffffff' : enraged ? '#ef4444' : '#a855f7';
    const primaryDark = hit ? '#ffffff' : enraged ? '#991b1b' : '#581c87';
    const suit = hit ? '#ffffff' : '#110b17';
    const suitHi = hit ? '#ffffff' : enraged ? '#2e1620' : '#261a36';

    const aura = ctx.createRadialGradient(0, -38, 8, 0, -38, 68);
    aura.addColorStop(0, enraged ? 'rgba(220, 38, 38, 0.44)' : 'rgba(139, 92, 246, 0.32)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -38, 68, 0, Math.PI * 2);
    ctx.fill();

    // Flowing double-tailed royal shadow scarf
    const flutter = Math.sin(time * 11) * 9;
    ctx.fillStyle = primaryDark;
    ctx.beginPath();
    ctx.moveTo(-6, -54 + bob);
    ctx.quadraticCurveTo(-28, -50 + flutter * 0.6, -52, -26 + flutter);
    ctx.lineTo(-42, -20 + flutter);
    ctx.quadraticCurveTo(-24, -40, -6, -44 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-8, -52 + bob);
    ctx.quadraticCurveTo(-26, -58 + flutter * 0.4, -48, -42 + flutter * 0.8);
    ctx.lineTo(-36, -34 + flutter * 0.7);
    ctx.quadraticCurveTo(-22, -46, -8, -46 + bob);
    ctx.closePath();
    ctx.fill();

    // Tattered flowing shadow hakama cloak
    ctx.fillStyle = hit ? '#fff' : '#180c1e';
    ctx.beginPath();
    ctx.moveTo(-12, -52 + bob);
    ctx.quadraticCurveTo(-30 - flutter * 0.4, -26, -36 - flutter * 0.5, -8);
    ctx.lineTo(-18, -2);
    ctx.lineTo(-6, -14);
    ctx.lineTo(10, -2);
    ctx.lineTo(14, -52 + bob);
    ctx.closePath();
    ctx.fill();

    const hipY = -24 + bob;
    const drawBLeg = (thA: number, knA: number, fill: string) => {
      ctx.save();
      ctx.translate(0, hipY);
      ctx.rotate(thA);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(6, -2);
      ctx.lineTo(4.8, 13);
      ctx.lineTo(-4.2, 13);
      ctx.closePath();
      ctx.fill();
      ctx.translate(0, 13);
      ctx.rotate(knA);
      ctx.fillRect(-3.6, -1, 7.2, 12);
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-3.6, 3);
      ctx.lineTo(3.6, 5.2);
      ctx.moveTo(3.6, 6.2);
      ctx.lineTo(-3.4, 8.6);
      ctx.stroke();
      ctx.fillStyle = '#07040a';
      ctx.beginPath();
      ctx.moveTo(-3.5, 10.5);
      ctx.lineTo(7, 13);
      ctx.lineTo(-4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const bTh = running ? -s * 0.72 : -0.26;
    const bKn = running ? Math.max(0.18, -c * 0.8 + 0.35) : 0.28;
    const fTh = running ? s * 0.72 : 0.26;
    const fKn = running ? Math.max(0.18, c * 0.8 + 0.35) : 0.2;
    drawBLeg(bTh, bKn, hit ? '#fff' : '#09050c');
    drawBLeg(fTh, fKn, suit);

    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(lean);

    // Grandmaster torso armor + crossed lapel
    ctx.fillStyle = suit;
    ctx.beginPath();
    ctx.moveTo(-14, -29);
    ctx.lineTo(14, -29);
    ctx.lineTo(10.5, -1);
    ctx.lineTo(-10.5, -1);
    ctx.closePath();
    ctx.fill();
    if (!hit) {
      ctx.fillStyle = suitHi;
      ctx.beginPath();
      ctx.moveTo(2, -28);
      ctx.lineTo(13, -28);
      ctx.lineTo(9.5, -3);
      ctx.lineTo(1.5, -3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-5, -28);
      ctx.lineTo(6, -5);
      ctx.stroke();
    }
    // Ornate layered sode pauldrons
    ctx.fillStyle = suitHi;
    roundRect(ctx, -18, -31, 9, 10, 2.5);
    ctx.fill();
    roundRect(ctx, 9, -31, 9, 10, 2.5);
    ctx.fill();
    ctx.fillStyle = primary;
    ctx.fillRect(-17.5, -25, 8, 2.4);
    ctx.fillRect(9.5, -25, 8, 2.4);

    // Obi sash & neck cowl
    ctx.fillStyle = primary;
    ctx.fillRect(-11.5, -7, 23, 5.2);
    ctx.fillStyle = primaryDark;
    roundRect(ctx, -13, -34, 26, 7.5, 3);
    ctx.fill();
    ctx.fillStyle = primary;
    roundRect(ctx, -12, -33, 24, 5.5, 2.5);
    ctx.fill();

    // Sculpted horned oni-shinobi head & mask
    ctx.fillStyle = suit;
    ctx.beginPath();
    ctx.moveTo(-12, -33);
    ctx.quadraticCurveTo(-14.5, -43, -10.5, -49.5);
    ctx.quadraticCurveTo(0, -54, 11.5, -49);
    ctx.quadraticCurveTo(14, -42, 11, -33);
    ctx.closePath();
    ctx.fill();
    // Crescent horns
    ctx.fillStyle = hit ? '#fff' : '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(-5, -49);
    ctx.lineTo(-14, -64);
    ctx.lineTo(-1, -52);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, -49);
    ctx.lineTo(14, -64);
    ctx.lineTo(1, -52);
    ctx.fill();
    // Forehead crest plate & glowing eyes
    if (!hit) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-10, -47.5, 21.5, 4.2);
      ctx.fillStyle = primary;
      ctx.fillRect(-10, -43.5, 21.5, 1.5);
      ctx.save();
      ctx.shadowColor = enraged ? '#ef4444' : '#c084fc';
      ctx.shadowBlur = 14;
      ctx.fillStyle = enraged ? '#fecaca' : '#f3e8ff';
      ctx.beginPath();
      ctx.moveTo(2, -40.5);
      ctx.lineTo(11, -42);
      ctx.lineTo(9.8, -38.2);
      ctx.lineTo(3, -38.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Twin curved shadow katana blades with animated swing
    ctx.save();
    ctx.translate(6, -24);
    ctx.rotate(windup ? -2.1 : e.state === 'attack' ? 0.35 : -0.25);
    ctx.fillStyle = hit ? '#fff' : enraged ? '#fca5a5' : '#e9d5ff';
    ctx.beginPath();
    ctx.moveTo(0, -2.5);
    ctx.quadraticCurveTo(26, -6.5, 52, -12);
    ctx.lineTo(47, -5);
    ctx.quadraticCurveTo(24, 0, 0, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = primary;
    ctx.fillRect(-2, -6.5, 3.5, 13);
    ctx.restore();

    ctx.restore();
  }

  // Telegraph flash exclamation
  if (windup && e.state !== 'dead') {
    ctx.save();
    ctx.scale(e.facing, 1);
    ctx.fillStyle = '#fde047';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -e.h - 14);
    ctx.restore();
  }

  // Confused / blinded marker inside smoke
  if (e.confusedTimer > 0 && e.state !== 'dead') {
    ctx.save();
    ctx.scale(e.facing, 1);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('?', 0, -e.h - 14);
    ctx.restore();
  } else if (canStealthStrike && !windup) {
    // Crisp stealth strike readiness marker (2x damage)
    const bob = Math.sin(time * 6 + e.id) * 2.5;
    ctx.save();
    ctx.scale(e.facing, 1);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#090c11';
    ctx.lineWidth = 2.5;
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.strokeText('◆', 0, -e.h - 14 + bob);
    ctx.fillText('◆', 0, -e.h - 14 + bob);
    ctx.restore();
  }

  ctx.restore();

  // Small crisp health bar above non-boss damaged (or elite) enemies
  if (!e.isBoss && e.state !== 'dead' && (e.hp < e.maxHp || e.isElite)) {
    const bw = Math.max(e.isElite ? 38 : 30, e.w + (e.isElite ? 12 : 8));
    const bx = e.x + (e.w - bw) / 2;
    const by = e.y - 10;
    ctx.fillStyle = e.isElite ? 'rgba(245, 158, 11, 0.85)' : 'rgba(0, 0, 0, 0.72)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = 'rgba(10, 12, 18, 0.85)';
    ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = e.isElite ? '#f59e0b' : '#ef4444';
    ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
  }
  // Elite chevron crest when not showing another overhead status symbol
  if (e.isElite && !e.isBoss && e.state !== 'dead' && !windup && e.confusedTimer <= 0 && !canStealthStrike) {
    ctx.save();
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#090c11';
    ctx.lineWidth = 2;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.strokeText('▲', e.x + e.w / 2, e.y - 14);
    ctx.fillText('▲', e.x + e.w / 2, e.y - 14);
    ctx.restore();
  }
}

// ============================================================================
// COMBAT EFFECTS & PROJECTILES
// ============================================================================
function drawSlashArc(ctx: CanvasRenderingContext2D, arc: SlashArc): void {
  const t = arc.life / arc.maxLife;
  ctx.save();
  ctx.translate(arc.x, arc.y);
  ctx.scale(arc.facing, 1);
  ctx.globalAlpha = Math.min(1, t * 1.4);

  if (arc.isSpecial) {
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 14 * t;
    ctx.beginPath();
    ctx.arc(0, 0, arc.radius * (1.15 - t * 0.25), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = arc.coreColor;
    ctx.lineWidth = 5 * t;
    ctx.beginPath();
    ctx.arc(0, 0, arc.radius * (1.1 - t * 0.2), -1.2, 1.8);
    ctx.stroke();
  } else {
    const startAngle = arc.comboStep === 2 ? -0.9 : -1.35;
    const endAngle = arc.comboStep === 2 ? 1.25 : 0.95;
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = (arc.comboStep === 3 ? 16 : 11) * t;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, arc.radius, startAngle, endAngle);
    ctx.stroke();
    ctx.strokeStyle = arc.coreColor;
    ctx.lineWidth = (arc.comboStep === 3 ? 6 : 4) * t;
    ctx.beginPath();
    ctx.arc(0, 0, arc.radius + 1, startAngle + 0.15, endAngle - 0.15);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile): void {
  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.rotate(proj.rotation);

  if (proj.kind === 'shuriken' || proj.kind === 'enemy_shuriken') {
    ctx.fillStyle = proj.kind === 'shuriken' ? '#e2e8f0' : '#c084fc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
      ctx.lineTo(Math.cos(a + 0.55) * 3.5, Math.sin(a + 0.55) * 3.5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'kunai') {
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(0, -4.5);
    ctx.lineTo(-6, 0);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-14, 0);
    ctx.stroke();
  } else if (proj.kind === 'arrow') {
    ctx.strokeStyle = '#d6b48c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(8, -4);
    ctx.lineTo(8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-15, -2.5, 5, 5);
  } else if (proj.kind === 'smoke_bomb') {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(4, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'shockwave' || proj.kind === 'shadow_wave') {
    ctx.fillStyle = proj.color ?? '#f97316';
    ctx.beginPath();
    ctx.moveTo(12, 12);
    ctx.quadraticCurveTo(4, -22, -12, -6);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(8, 12);
    ctx.quadraticCurveTo(2, -12, -6, 0);
    ctx.lineTo(-6, 12);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawSmokeCloud(ctx: CanvasRenderingContext2D, sc: SmokeCloud, time: number): void {
  const t = sc.life / sc.maxLife;
  const fade = t < 0.25 ? t / 0.25 : t > 0.9 ? (1 - t) / 0.1 + 0.4 : 1;
  ctx.save();
  ctx.globalAlpha = Math.min(0.62, fade * 0.56);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + time * 0.4;
    const dist = sc.radius * 0.32;
    const px = sc.x + Math.cos(a) * dist;
    const py = sc.y + Math.sin(a) * dist * 0.6;
    const r = sc.radius * (0.48 + Math.sin(time * 2 + i) * 0.05);
    const g = ctx.createRadialGradient(px, py, 4, px, py, r);
    g.addColorStop(0, '#cbd5e1');
    g.addColorStop(0.6, '#64748b');
    g.addColorStop(1, 'rgba(51, 65, 85, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, pt: Particle): void {
  const t = Math.max(0, pt.life / pt.maxLife);
  ctx.save();
  ctx.globalAlpha = pt.alpha * t;
  ctx.translate(pt.x, pt.y);
  ctx.rotate(pt.rotation);
  if (pt.shape === 'ring') {
    ctx.strokeStyle = pt.color;
    ctx.lineWidth = Math.max(1, 3 * t);
    ctx.beginPath();
    ctx.arc(0, 0, pt.size * (1.8 - t), 0, Math.PI * 2);
    ctx.stroke();
  } else if (pt.shape === 'spark') {
    ctx.fillStyle = pt.color;
    ctx.fillRect(-pt.size * 1.6, -pt.size * 0.35, pt.size * 3.2, pt.size * 0.7);
  } else if (pt.shape === 'leaf' || pt.shape === 'petal') {
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, pt.size, pt.size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pt.shape === 'square') {
    ctx.fillStyle = pt.color;
    ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
  } else {
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(0, 0, pt.size * t + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloatingText(ctx: CanvasRenderingContext2D, ft: FloatingText): void {
  const t = Math.max(0, ft.life / ft.maxLife);
  ctx.save();
  ctx.globalAlpha = Math.min(1, t * 1.6);
  ctx.font = `700 ${Math.round(14 * ft.scale)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#05070a';
  ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
  ctx.fillStyle = ft.color;
  ctx.fillText(ft.text, ft.x, ft.y);
  ctx.restore();
}

function drawWeather(
  ctx: CanvasRenderingContext2D,
  weather: BiomePalette['weather'],
  drops: RenderState['weatherDrops'],
  time: number
): void {
  ctx.save();
  if (weather === 'rain' || weather === 'blood_rain') {
    ctx.strokeStyle = weather === 'blood_rain' ? 'rgba(248, 113, 113, 0.36)' : 'rgba(203, 224, 248, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const d of drops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.vx * 0.025, d.y + d.vy * 0.025);
    }
    ctx.stroke();
  } else if (weather === 'leaves' || weather === 'petals') {
    ctx.fillStyle = weather === 'petals' ? 'rgba(251, 182, 206, 0.72)' : 'rgba(74, 158, 124, 0.62)';
    for (const d of drops) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(time * 2 + d.phase);
      ctx.beginPath();
      ctx.ellipse(0, 0, d.size, d.size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (weather === 'embers') {
    for (const d of drops) {
      ctx.fillStyle = `rgba(251, 146, 60, ${0.4 + Math.sin(time * 5 + d.phase) * 0.3})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Cave drifting motes
    for (const d of drops) {
      ctx.fillStyle = `rgba(110, 231, 183, ${0.22 + Math.sin(time * 3 + d.phase) * 0.14})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}
