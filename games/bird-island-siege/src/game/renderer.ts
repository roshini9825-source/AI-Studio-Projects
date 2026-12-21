import {
  BIRD_CATALOG,
  BirdType,
  FloatingScore,
  LevelTheme,
  MaterialType,
  Particle,
  PigType,
  Shockwave,
} from './types';
import { SLING_X, SLING_Y, WORLD_GROUND_Y, WORLD_WIDTH } from './levels';

export interface RenderBird {
  x: number;
  y: number;
  angle: number;
  radius: number;
  type: BirdType;
  abilityUsed: boolean;
  isFlying: boolean;
  inSling: boolean;
}

export interface RenderPig {
  x: number;
  y: number;
  angle: number;
  radius: number;
  type: PigType;
  hp: number;
  maxHp: number;
  panicking: boolean;
}

export interface RenderBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  material: MaterialType;
  shape: 'rect' | 'circle';
  hp: number;
  maxHp: number;
}

export interface RenderEggBomb {
  x: number;
  y: number;
  angle: number;
}

export function drawEnvironment(
  ctx: CanvasRenderingContext2D,
  theme: LevelTheme,
  backdropImg: HTMLImageElement | null,
  cameraX: number,
  timeSec: number
): void {
  // Base sky gradient fallback (tall bounds for portrait mobile viewports)
  const skyGrad = ctx.createLinearGradient(0, -600, 0, WORLD_GROUND_Y);
  if (theme === 'beach') {
    skyGrad.addColorStop(0, '#0284C7');
    skyGrad.addColorStop(0.5, '#0EA5E9');
    skyGrad.addColorStop(0.78, '#7DD3FC');
    skyGrad.addColorStop(1, '#FEF08A');
  } else if (theme === 'jungle') {
    skyGrad.addColorStop(0, '#064E3B');
    skyGrad.addColorStop(0.45, '#0F766E');
    skyGrad.addColorStop(0.78, '#34D399');
    skyGrad.addColorStop(1, '#D9F99D');
  } else {
    skyGrad.addColorStop(0, '#0F0D2E');
    skyGrad.addColorStop(0.45, '#1E1B4B');
    skyGrad.addColorStop(0.78, '#7C2D12');
    skyGrad.addColorStop(1, '#FDBA74');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-400, -1000, WORLD_WIDTH + 800, WORLD_GROUND_Y + 1050);

  // Generated matte-painting backdrop with parallax
  if (backdropImg && backdropImg.complete && backdropImg.naturalWidth > 0) {
    ctx.save();
    const parallaxX = cameraX * 0.72 - 120;
    const drawW = 1920;
    const drawH = 740;
    ctx.globalAlpha = theme === 'castle' ? 0.45 : theme === 'jungle' ? 0.65 : 0.88;
    ctx.drawImage(backdropImg, parallaxX, -80, drawW, drawH);
    ctx.restore();

    if (theme !== 'beach') {
      ctx.save();
      ctx.fillStyle =
        theme === 'jungle' ? 'rgba(6, 78, 59, 0.24)' : 'rgba(30, 27, 75, 0.42)';
      ctx.fillRect(-400, -1000, WORLD_WIDTH + 800, WORLD_GROUND_Y + 1020);
      ctx.restore();
    }
  }

  // Drifting animated clouds
  ctx.save();
  ctx.fillStyle =
    theme === 'castle' ? 'rgba(253, 186, 116, 0.28)' : 'rgba(255, 255, 255, 0.65)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 390 + timeSec * (8 + i * 2)) % (WORLD_WIDTH + 300)) - 150;
    const cy = 75 + (i % 3) * 58;
    drawCloud(ctx, cx + cameraX * 0.45, cy, 0.85 + (i % 2) * 0.35);
  }
  ctx.restore();

  // Midground silhouettes (palm trees / jungle hills / piggy castle battlements)
  drawMidgroundProps(ctx, theme, cameraX);

  // Ground terrain (deep fill for tall mobile screens)
  const groundHeight = 1100;
  const gGrad = ctx.createLinearGradient(0, WORLD_GROUND_Y, 0, WORLD_GROUND_Y + 320);
  if (theme === 'beach') {
    gGrad.addColorStop(0, '#4ADE80');
    gGrad.addColorStop(0.08, '#22C55E');
    gGrad.addColorStop(0.13, '#EAB308');
    gGrad.addColorStop(0.45, '#A16207');
    gGrad.addColorStop(1, '#451A03');
  } else if (theme === 'jungle') {
    gGrad.addColorStop(0, '#10B981');
    gGrad.addColorStop(0.09, '#047857');
    gGrad.addColorStop(0.18, '#57534E');
    gGrad.addColorStop(1, '#1C1917');
  } else {
    gGrad.addColorStop(0, '#64748B');
    gGrad.addColorStop(0.09, '#475569');
    gGrad.addColorStop(0.2, '#334155');
    gGrad.addColorStop(1, '#0F172A');
  }
  ctx.fillStyle = gGrad;
  ctx.fillRect(-400, WORLD_GROUND_Y, WORLD_WIDTH + 800, groundHeight);

  // Crisp top grass/stone trim
  ctx.fillStyle =
    theme === 'beach' ? '#86EFAC' : theme === 'jungle' ? '#34D399' : '#94A3B8';
  ctx.fillRect(-400, WORLD_GROUND_Y, WORLD_WIDTH + 800, 5);

  // Grass tufts or stone joints
  ctx.save();
  for (let gx = -100; gx < WORLD_WIDTH + 100; gx += 46) {
    if (theme === 'castle') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(gx, WORLD_GROUND_Y + 6, 3, 22);
    } else {
      ctx.fillStyle = theme === 'beach' ? '#22C55E' : '#059669';
      ctx.beginPath();
      ctx.moveTo(gx, WORLD_GROUND_Y + 2);
      ctx.lineTo(gx + 6, WORLD_GROUND_Y - 10);
      ctx.lineTo(gx + 12, WORLD_GROUND_Y + 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.arc(28, -8, 32, 0, Math.PI * 2);
  ctx.arc(58, 0, 24, 0, Math.PI * 2);
  ctx.arc(28, 8, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMidgroundProps(
  ctx: CanvasRenderingContext2D,
  theme: LevelTheme,
  cameraX: number
): void {
  ctx.save();
  const px = cameraX * 0.25;
  if (theme === 'beach') {
    drawPalmTree(ctx, 110 + px, WORLD_GROUND_Y, 0.9);
    drawPalmTree(ctx, 1790 + px, WORLD_GROUND_Y, 1.05);
  } else if (theme === 'jungle') {
    drawPalmTree(ctx, 90 + px, WORLD_GROUND_Y, 1.15);
    drawPalmTree(ctx, 590 + px, WORLD_GROUND_Y, 0.8);
    drawPalmTree(ctx, 1820 + px, WORLD_GROUND_Y, 1.1);
  } else {
    // Distant castle silhouette battlements
    ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
    const bx = 920 + px;
    ctx.fillRect(bx, WORLD_GROUND_Y - 180, 90, 180);
    ctx.fillRect(bx + 760, WORLD_GROUND_Y - 210, 100, 210);
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(bx + i * 24, WORLD_GROUND_Y - 196, 14, 16);
      ctx.fillRect(bx + 760 + i * 26, WORLD_GROUND_Y - 228, 16, 18);
    }
  }
  ctx.restore();
}

function drawPalmTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(scale, scale);

  // Curved trunk
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-18, -85, -8, -165);
  ctx.stroke();

  // Fronds
  ctx.fillStyle = '#15803D';
  const angles = [-2.4, -1.7, -0.9, -0.2, 0.5];
  for (const a of angles) {
    ctx.save();
    ctx.translate(-8, -165);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(36, 0, 40, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawSlingshotBack(
  ctx: CanvasRenderingContext2D,
  pouchX: number,
  pouchY: number,
  hasBirdInSling: boolean
): void {
  // Base pedestal shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(SLING_X, WORLD_GROUND_Y + 4, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back wooden fork
  ctx.strokeStyle = '#5C3A21';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(SLING_X, WORLD_GROUND_Y);
  ctx.lineTo(SLING_X, SLING_Y + 38);
  ctx.lineTo(SLING_X + 20, SLING_Y - 12);
  ctx.stroke();

  // Back rubber band
  const bandX = hasBirdInSling ? pouchX : SLING_X;
  const bandY = hasBirdInSling ? pouchY : SLING_Y;
  const stretch = Math.hypot(bandX - SLING_X, bandY - SLING_Y);
  ctx.strokeStyle = stretch > 105 ? '#7F1D1D' : '#3F2312';
  ctx.lineWidth = Math.max(4, 8 - stretch * 0.025);
  ctx.beginPath();
  ctx.moveTo(SLING_X + 20, SLING_Y - 10);
  ctx.lineTo(bandX, bandY);
  ctx.stroke();
  ctx.restore();
}

export function drawSlingshotFront(
  ctx: CanvasRenderingContext2D,
  pouchX: number,
  pouchY: number,
  hasBirdInSling: boolean
): void {
  ctx.save();
  const bandX = hasBirdInSling ? pouchX : SLING_X;
  const bandY = hasBirdInSling ? pouchY : SLING_Y;
  const stretch = Math.hypot(bandX - SLING_X, bandY - SLING_Y);

  // Leather pouch behind/around bird pull point
  if (hasBirdInSling) {
    const angle = Math.atan2(SLING_Y - bandY, SLING_X - bandX);
    ctx.save();
    ctx.translate(bandX - Math.cos(angle) * 14, bandY - Math.sin(angle) * 14);
    ctx.rotate(angle);
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.roundRect(-8, -14, 14, 28, 6);
    ctx.fill();
    ctx.restore();
  }

  // Front rubber band
  ctx.strokeStyle = stretch > 105 ? '#991B1B' : '#582F18';
  ctx.lineWidth = Math.max(4, 8.5 - stretch * 0.025);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SLING_X - 18, SLING_Y - 8);
  ctx.lineTo(bandX, bandY);
  ctx.stroke();

  // Front wooden fork
  ctx.strokeStyle = '#7C4D2B';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(SLING_X, WORLD_GROUND_Y);
  ctx.lineTo(SLING_X, SLING_Y + 38);
  ctx.lineTo(SLING_X - 18, SLING_Y - 10);
  ctx.stroke();

  // Highlight grain on front fork
  ctx.strokeStyle = '#A1623B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(SLING_X - 3, WORLD_GROUND_Y - 16);
  ctx.lineTo(SLING_X - 3, SLING_Y + 38);
  ctx.lineTo(SLING_X - 20, SLING_Y - 6);
  ctx.stroke();

  // Decorative carved band wrap
  ctx.fillStyle = '#D97706';
  ctx.fillRect(SLING_X - 10, SLING_Y + 38, 20, 9);
  ctx.restore();
}

export function drawTrajectoryPreview(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  vx: number,
  vy: number
): void {
  ctx.save();
  // Match Matter.js gravity integration approximation
  const g = 0.001 * 1.0 * (1000 / 60) * (1000 / 60); // ~0.277 px/frame^2
  for (let step = 3; step <= 42; step += 3) {
    const px = startX + vx * step;
    const py = startY + vy * step + 0.5 * g * step * step;
    if (py > WORLD_GROUND_Y) break;
    const alpha = Math.max(0.12, 0.9 - step / 46);
    const radius = Math.max(2.5, 6 - step * 0.08);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.strokeStyle = `rgba(15, 23, 42, ${alpha * 0.5})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBird(ctx: CanvasRenderingContext2D, bird: RenderBird, timeSec: number): void {
  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(bird.angle);

  const r = bird.radius;

  if (bird.type === 'chuck') {
    // Speed lines when turbo dashed
    if (bird.abilityUsed && bird.isFlying) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 1.2, i * 10);
        ctx.lineTo(-r * 2.8, i * 10);
        ctx.stroke();
      }
    }

    // Yellow rounded triangle body
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.15, 0, 0, r * 1.2);
    grad.addColorStop(0, '#FEF08A');
    grad.addColorStop(0.6, '#FACC15');
    grad.addColorStop(1, '#CA8A04');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.quadraticCurveTo(r * 1.25, r * 0.35, r * 0.95, r * 0.85);
    ctx.quadraticCurveTo(0, r * 1.05, -r * 0.95, r * 0.85);
    ctx.quadraticCurveTo(-r * 1.25, r * 0.35, 0, -r * 1.15);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#854D0E';
    ctx.stroke();

    // Belly patch
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.56, r * 0.58, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tail feathers
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-r * 1.15, 0, r * 0.3, 4);
    ctx.fillRect(-r * 1.2, -5, r * 0.35, 4);

    // Eyes & signature bushy eyebrows
    drawEyes(ctx, r, 0.22, -0.05, '#78350F', true);
    drawBeak(ctx, r * 0.35, r * 0.22, r * 0.42, '#EA580C');
  } else if (bird.type === 'bomb') {
    // Fuse + sparks on top
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.95);
    ctx.quadraticCurveTo(r * 0.2, -r * 1.4, r * 0.05, -r * 1.5);
    ctx.stroke();

    const pulse = 0.7 + 0.3 * Math.sin(timeSec * 18);
    ctx.fillStyle = bird.abilityUsed ? '#EF4444' : `rgba(251, 146, 60, ${pulse})`;
    ctx.beginPath();
    ctx.arc(r * 0.05, -r * 1.52, r * 0.22 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(r * 0.05, -r * 1.52, r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Charcoal round body
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.55, '#1E293B');
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#020617';
    ctx.stroke();

    // Grey belly
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.45, r * 0.56, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Forehead mark
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.ellipse(r * 0.12, -r * 0.46, r * 0.22, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    drawEyes(ctx, r, 0.2, -0.1, '#B91C1C', true);
    drawBeak(ctx, r * 0.34, r * 0.18, r * 0.42, '#F59E0B');
  } else if (bird.type === 'matilda') {
    // Plump oval white hen
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.15, 0, 0, r * 1.15);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.75, '#F1F5F9');
    grad.addColorStop(1, '#CBD5E1');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.94, r * 1.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#64748B';
    ctx.stroke();

    // Crown tuft
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.ellipse(-r * 0.15, -r * 1.1, r * 0.25, r * 0.12, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks
    ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
    ctx.beginPath();
    ctx.arc(-r * 0.2, r * 0.18, r * 0.22, 0, Math.PI * 2);
    ctx.arc(r * 0.52, r * 0.18, r * 0.18, 0, Math.PI * 2);
    ctx.fill();

    drawEyes(ctx, r, 0.2, -0.12, '#334155', false);
    drawBeak(ctx, r * 0.35, r * 0.15, r * 0.38, '#FB923C');
  } else if (bird.type === 'blues') {
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#7DD3FC');
    grad.addColorStop(0.7, '#0284C7');
    grad.addColorStop(1, '#0369A1');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#0C4A6E';
    ctx.stroke();

    // Crest feather
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, -r * 1.05, r * 0.3, r * 0.14, -0.3, 0, Math.PI * 2);
    ctx.fill();

    drawEyes(ctx, r, 0.24, -0.05, '#0F172A', false);
    drawBeak(ctx, r * 0.36, r * 0.16, r * 0.36, '#F97316');
  } else if (bird.type === 'terence') {
    // Massive crimson tank bird
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.15, 0, 0, r);
    grad.addColorStop(0, '#DC2626');
    grad.addColorStop(0.65, '#991B1B');
    grad.addColorStop(1, '#450A0A');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#450A0A';
    ctx.stroke();

    // Cream chest
    ctx.fillStyle = '#E7D3B8';
    ctx.beginPath();
    ctx.ellipse(r * 0.05, r * 0.54, r * 0.58, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Heavy crest & tail
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, -r * 1.05, r * 0.3, r * 0.14, -0.25, 0, Math.PI * 2);
    ctx.fill();

    drawEyes(ctx, r, 0.18, -0.1, '#09090B', true);
    drawBeak(ctx, r * 0.32, r * 0.16, r * 0.36, '#D97706');
  } else if (bird.type === 'hal') {
    // Boomerang emerald toucan with huge curved beak
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#4ADE80');
    grad.addColorStop(0.65, '#16A34A');
    grad.addColorStop(1, '#14532D');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#14532D';
    ctx.stroke();

    // Belly cream patch
    ctx.fillStyle = '#ECFCCB';
    ctx.beginPath();
    ctx.ellipse(-r * 0.05, r * 0.48, r * 0.52, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Giant curved toucan beak
    ctx.fillStyle = '#FB923C';
    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(r * 0.25, -r * 0.28);
    ctx.quadraticCurveTo(r * 1.95, -r * 0.15, r * 1.65, r * 0.48);
    ctx.quadraticCurveTo(r * 0.9, r * 0.35, r * 0.25, r * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark beak tip
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(r * 1.56, r * 0.34, r * 0.16, 0, Math.PI * 2);
    ctx.fill();

    drawEyes(ctx, r, 0.06, -0.14, '#052E16', true);
  } else if (bird.type === 'bubbles') {
    // Bright orange orioles bird (expands dramatically on ability!)
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#FDBA74');
    grad.addColorStop(0.6, '#F97316');
    grad.addColorStop(1, '#C2410C');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#7C2D12';
    ctx.stroke();

    // Black belly / mask patch
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.ellipse(r * 0.12, -r * 0.05, r * 0.56, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crest tuft
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.ellipse(-r * 0.12, -r * 1.05, r * 0.26, r * 0.12, -0.45, 0, Math.PI * 2);
    ctx.fill();

    drawEyes(ctx, r, 0.2, -0.05, '#09090B', false);
    drawBeak(ctx, r * 0.32, r * 0.18, r * 0.34, '#FACC15');
  } else if (bird.type === 'stella') {
    // Vibrant pink galah cockatoo with triple crest
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#F9A8D4');
    grad.addColorStop(0.6, '#EC4899');
    grad.addColorStop(1, '#9D174D');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#831843';
    ctx.stroke();

    // Soft pink belly
    ctx.fillStyle = '#FCE7F3';
    ctx.beginPath();
    ctx.ellipse(r * 0.04, r * 0.52, r * 0.54, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Triple head crest
    ctx.fillStyle = '#F472B6';
    for (const a of [-0.65, -0.35, -0.05]) {
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, -r * 1.04, r * 0.32, r * 0.11, a, 0, Math.PI * 2);
      ctx.fill();
    }

    drawEyes(ctx, r, 0.22, -0.06, '#500724', false);
    drawBeak(ctx, r * 0.34, r * 0.16, r * 0.36, '#FBBF24');
  } else if (bird.type === 'silver') {
    // Sleek slate-silver loop falcon
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#E2E8F0');
    grad.addColorStop(0.6, '#94A3B8');
    grad.addColorStop(1, '#475569');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1E293B';
    ctx.stroke();

    // Swept back braids / feathers
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.ellipse(-r * 0.72, -r * 0.52, r * 0.45, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.ellipse(-r * 0.78, -r * 0.2, r * 0.4, r * 0.14, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Cream chest
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(r * 0.08, r * 0.52, r * 0.52, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    drawEyes(ctx, r, 0.22, -0.06, '#0F172A', true);
    drawBeak(ctx, r * 0.34, r * 0.16, r * 0.38, '#F59E0B');
  } else if (bird.type === 'mighty') {
    // Majestic Mighty Eagle: brown body + white head + golden hooked beak
    ctx.fillStyle = '#78350F';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sweeping wing accent
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, r * 0.15, r * 0.65, r * 0.42, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // White eagle head cap
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(r * 0.05, -r * 0.2, r * 0.78, Math.PI * 0.95, Math.PI * 2.05);
    ctx.closePath();
    ctx.fill();

    drawEyes(ctx, r, 0.2, -0.18, '#451A03', true);
    drawBeak(ctx, r * 0.36, r * 0.04, r * 0.48, '#FACC15');
  } else {
    // Red (movie star cardinal)
    const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.12, 0, 0, r);
    grad.addColorStop(0, '#F87171');
    grad.addColorStop(0.55, '#DC2626');
    grad.addColorStop(1, '#991B1B');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#7F1D1D';
    ctx.stroke();

    // Belly cream patch
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.ellipse(r * 0.05, r * 0.54, r * 0.54, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head tuft feathers
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.ellipse(-r * 0.15, -r * 1.05, r * 0.34, r * 0.15, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.92, r * 0.25, r * 0.12, -0.75, 0, Math.PI * 2);
    ctx.fill();

    // Black tail feathers
    ctx.fillStyle = '#18181B';
    ctx.fillRect(-r * 1.2, -3, r * 0.3, 4);
    ctx.fillRect(-r * 1.15, 2, r * 0.26, 4);

    drawEyes(ctx, r, 0.22, -0.06, '#09090B', true);
    drawBeak(ctx, r * 0.35, r * 0.18, r * 0.42, '#FBBF24');
  }

  // Fallback label color check for catalog consistency
  void BIRD_CATALOG;
  ctx.restore();
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  r: number,
  offsetX: number,
  offsetY: number,
  browColor: string,
  angryBrows: boolean
): void {
  const ex1 = r * (offsetX - 0.14);
  const ex2 = r * (offsetX + 0.28);
  const ey = r * offsetY;
  const er = r * 0.22;

  // Eye whites
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ex1, ey, er, 0, Math.PI * 2);
  ctx.arc(ex2, ey, er * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#1E293B';
  ctx.stroke();

  // Pupils
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(ex1 + er * 0.24, ey, er * 0.42, 0, Math.PI * 2);
  ctx.arc(ex2 + er * 0.22, ey, er * 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Specular dot
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ex1 + er * 0.36, ey - er * 0.18, er * 0.15, 0, Math.PI * 2);
  ctx.arc(ex2 + er * 0.34, ey - er * 0.18, er * 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Iconic movie thick eyebrows
  if (angryBrows) {
    ctx.strokeStyle = browColor;
    ctx.lineWidth = Math.max(3, r * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex1 - er * 1.1, ey - er * 1.15);
    ctx.lineTo(ex1 + er * 0.95, ey - er * 0.45);
    ctx.lineTo(ex2 + er * 1.05, ey - er * 1.1);
    ctx.stroke();
  }
}

function drawBeak(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - size * 0.15, y - size * 0.36);
  ctx.lineTo(x + size * 0.95, y + size * 0.04);
  ctx.lineTo(x - size * 0.15, y + size * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mouth line
  ctx.beginPath();
  ctx.moveTo(x - size * 0.1, y + size * 0.05);
  ctx.lineTo(x + size * 0.8, y + size * 0.04);
  ctx.stroke();
}

export function drawEggBomb(ctx: CanvasRenderingContext2D, egg: RenderEggBomb): void {
  ctx.save();
  ctx.translate(egg.x, egg.y);
  ctx.rotate(egg.angle);
  ctx.fillStyle = '#FFFBEB';
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Danger stripe
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-9, -2, 18, 4);
  ctx.restore();
}

export function drawPig(ctx: CanvasRenderingContext2D, pig: RenderPig): void {
  ctx.save();
  ctx.translate(pig.x, pig.y);
  ctx.rotate(pig.angle);
  const r = pig.radius;
  const dmgRatio = 1 - pig.hp / pig.maxHp;

  // Ears
  ctx.fillStyle = '#65A30D';
  ctx.strokeStyle = '#365314';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-r * 0.68, -r * 0.68, r * 0.26, 0, Math.PI * 2);
  ctx.arc(r * 0.68, -r * 0.68, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Body
  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#BEF264');
  grad.addColorStop(0.65, '#84CC16');
  grad.addColorStop(1, '#4D7C0F');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#365314';
  ctx.stroke();

  // King Leonard Mudbeard's beard!
  if (pig.type === 'king') {
    ctx.fillStyle = '#5C3A21';
    ctx.beginPath();
    ctx.arc(0, r * 0.15, r * 0.96, 0.2, Math.PI - 0.2);
    ctx.fill();
    ctx.strokeStyle = '#3B2313';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Eyes (wide when panicking or injured)
  const eyeScale = pig.panicking ? 1.25 : 1;
  const eyeY = -r * 0.14;
  const eyeX = r * 0.42;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-eyeX, eyeY, r * 0.24 * eyeScale, 0, Math.PI * 2);
  ctx.arc(eyeX, eyeY, r * 0.24 * eyeScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (dmgRatio > 0.45) {
    // Dizzy bruise / squint
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-eyeX - 4, eyeY - 4);
    ctx.lineTo(-eyeX + 4, eyeY + 4);
    ctx.moveTo(-eyeX + 4, eyeY - 4);
    ctx.lineTo(-eyeX - 4, eyeY + 4);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, r * 0.09, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }

  // Snout
  ctx.fillStyle = '#A3E635';
  ctx.strokeStyle = '#365314';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.08, r * 0.34, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Nostrils
  ctx.fillStyle = '#1A2E05';
  ctx.beginPath();
  ctx.ellipse(-r * 0.13, r * 0.08, r * 0.07, r * 0.1, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.13, r * 0.08, r * 0.07, r * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mouth (worried O when panicking, smug grin otherwise)
  if (pig.panicking || dmgRatio > 0.35) {
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.arc(0, r * 0.48, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#1A2E05';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, r * 0.36, r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Headgear per pig rank
  if (pig.type === 'helmet') {
    ctx.fillStyle = '#64748B';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -r * 0.18, r * 1.04, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pig.type === 'corporal') {
    ctx.fillStyle = '#3F6212';
    ctx.strokeStyle = '#1A2E05';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -r * 0.16, r * 1.06, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold badge
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, -r * 0.65, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (pig.type === 'king') {
    // Golden Crown
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.72);
    ctx.lineTo(-r * 0.72, -r * 1.38);
    ctx.lineTo(-r * 0.28, -r * 1.05);
    ctx.lineTo(0, -r * 1.5);
    ctx.lineTo(r * 0.28, -r * 1.05);
    ctx.lineTo(r * 0.72, -r * 1.38);
    ctx.lineTo(r * 0.62, -r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown Jewels
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(0, -r * 0.94, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawBlock(ctx: CanvasRenderingContext2D, block: RenderBlock): void {
  ctx.save();
  ctx.translate(block.x, block.y);
  ctx.rotate(block.angle);

  const dmg = 1 - block.hp / block.maxHp;

  if (block.material === 'egg') {
    // Nest straw base
    ctx.fillStyle = '#CA8A04';
    ctx.beginPath();
    ctx.ellipse(0, block.h * 0.34, block.w * 0.62, block.h * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cream stolen egg
    const grad = ctx.createRadialGradient(-4, -6, 3, 0, 0, block.h * 0.6);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.7, '#FEF3C7');
    grad.addColorStop(1, '#FDE68A');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, block.w * 0.48, block.h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (block.shape === 'circle' && block.material === 'boulder') {
    const r = block.w / 2;
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#94A3B8');
    grad.addColorStop(0.65, '#64748B');
    grad.addColorStop(1, '#334155');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Boulder surface facets
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, -r * 0.2);
    ctx.lineTo(0, r * 0.1);
    ctx.lineTo(r * 0.45, -r * 0.15);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const hw = block.w / 2;
  const hh = block.h / 2;

  if (block.material === 'wood') {
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, block.w, block.h, 3);
    ctx.fill();
    ctx.stroke();

    // Inner bevel & grain lines
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-hw + 3, -hh + 3, Math.max(0, block.w - 6), Math.min(6, block.h - 6));
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
    ctx.lineWidth = 1.2;
    if (block.w > block.h) {
      ctx.beginPath();
      ctx.moveTo(-hw + 6, 0);
      ctx.lineTo(hw - 6, 0);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -hh + 6);
      ctx.lineTo(0, hh - 6);
      ctx.stroke();
    }
  } else if (block.material === 'ice') {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.72)';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, block.w, block.h, 4);
    ctx.fill();
    ctx.stroke();

    // Diagonal shine
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-hw + 5, -hh + 5);
    ctx.lineTo(Math.min(hw - 5, -hw + 22), Math.min(hh - 5, -hh + 22));
    ctx.stroke();
  } else if (block.material === 'stone') {
    ctx.fillStyle = '#64748B';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, block.w, block.h, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-hw + 3, -hh + 3, Math.max(0, block.w - 6), 4);
  } else if (block.material === 'steel') {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, block.w, block.h, 3);
    ctx.fill();
    ctx.stroke();

    // Metallic bevel highlight
    ctx.fillStyle = '#475569';
    ctx.fillRect(-hw + 3, -hh + 3, Math.max(0, block.w - 6), Math.min(6, block.h - 6));

    // Steel rivets along the beam
    ctx.fillStyle = '#CBD5E1';
    if (block.w >= block.h) {
      const count = Math.max(2, Math.floor(block.w / 38));
      for (let i = 0; i < count; i++) {
        const rx = -hw + 12 + (i * (block.w - 24)) / Math.max(1, count - 1);
        ctx.beginPath();
        ctx.arc(rx, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const count = Math.max(2, Math.floor(block.h / 38));
      for (let i = 0; i < count; i++) {
        const ry = -hh + 12 + (i * (block.h - 24)) / Math.max(1, count - 1);
        ctx.beginPath();
        ctx.arc(0, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (block.material === 'bumper') {
    if (block.shape === 'circle') {
      const r = block.w / 2;
      ctx.fillStyle = '#EA580C';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#EA580C';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, block.w, block.h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-hw + 4, -hh + 3, Math.max(0, block.w - 8), Math.min(6, block.h - 6));
    }
  } else if (block.material === 'tnt') {
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, block.w, block.h, 4);
    ctx.fill();
    ctx.stroke();

    // Red TNT band
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-hw + 2, -hh * 0.45, block.w - 4, block.h * 0.45);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, 1);
  } else if (block.material === 'balloon') {
    const r = block.w / 2;
    // Tether string below
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.lineTo(0, r + 24);
    ctx.stroke();

    // Glossy coral-magenta balloon
    const bGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.12, 0, 0, r);
    bGrad.addColorStop(0, '#F9A8D4');
    bGrad.addColorStop(0.45, '#EC4899');
    bGrad.addColorStop(1, '#9D174D');
    ctx.fillStyle = bGrad;
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Balloon tie knot
    ctx.fillStyle = '#BE185D';
    ctx.beginPath();
    ctx.moveTo(-4, r);
    ctx.lineTo(4, r);
    ctx.lineTo(0, r + 6);
    ctx.closePath();
    ctx.fill();

    // Specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.34, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (block.material === 'spike') {
    // Reinforced dark timber core
    ctx.fillStyle = '#451A03';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, block.w, block.h, 3);
    ctx.fill();
    ctx.stroke();

    // Steel barricade spikes pointing left toward slingshot
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    const spikeCount = Math.max(3, Math.floor(block.h / 22));
    for (let i = 0; i < spikeCount; i++) {
      const sy = -hh + 11 + (i * (block.h - 22)) / Math.max(1, spikeCount - 1);
      ctx.beginPath();
      ctx.moveTo(-hw, sy - 7);
      ctx.lineTo(-hw - 12, sy);
      ctx.lineTo(-hw, sy + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Iron bands
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-hw + 3, -hh + 6, Math.max(0, block.w - 6), 5);
    ctx.fillRect(-hw + 3, hh - 11, Math.max(0, block.w - 6), 5);
  } else if (block.material === 'windmill') {
    // Rotating hazard paddle blade
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, block.w, block.h, 5);
    ctx.fill();
    ctx.stroke();

    // Amber hazard tips on both ends
    ctx.fillStyle = '#F59E0B';
    if (block.h >= block.w) {
      ctx.fillRect(-hw + 2, -hh + 3, block.w - 4, 22);
      ctx.fillRect(-hw + 2, hh - 25, block.w - 4, 22);
    } else {
      ctx.fillRect(-hw + 3, -hh + 2, 22, block.h - 4);
      ctx.fillRect(hw - 25, -hh + 2, 22, block.h - 4);
    }

    // Center brass axle hub
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(13, Math.max(8, Math.min(block.w, block.h) * 0.62)), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (block.material === 'magma') {
    // Cracked obsidian block with glowing molten veins
    ctx.fillStyle = '#1C1917';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, block.w, block.h, 4);
    ctx.fill();
    ctx.stroke();

    // Glowing lava veins
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.65, -hh * 0.55);
    ctx.lineTo(0, 0);
    ctx.lineTo(hw * 0.65, hh * 0.5);
    ctx.moveTo(hw * 0.55, -hh * 0.6);
    ctx.lineTo(-hw * 0.1, hh * 0.15);
    ctx.lineTo(-hw * 0.55, hh * 0.65);
    ctx.stroke();

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(hw, hh) * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Damage cracks overlay (only on destructible blocks)
  if (
    dmg > 0.25 &&
    block.material !== 'steel' &&
    block.material !== 'bumper' &&
    block.material !== 'windmill' &&
    block.material !== 'balloon'
  ) {
    ctx.strokeStyle = block.material === 'ice' ? '#FFFFFF' : '#1E293B';
    ctx.lineWidth = dmg > 0.6 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.4, -hh * 0.4);
    ctx.lineTo(0, 0);
    ctx.lineTo(hw * 0.35, -hh * 0.25);
    if (dmg > 0.55) {
      ctx.moveTo(0, 0);
      ctx.lineTo(-hw * 0.2, hh * 0.55);
      ctx.moveTo(0, 0);
      ctx.lineTo(hw * 0.45, hh * 0.45);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function drawParticlesAndFX(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  shockwaves: Shockwave[],
  floatingScores: FloatingScore[]
): void {
  // Shockwaves
  for (const sw of shockwaves) {
    const progress = 1 - sw.life / sw.maxLife;
    const curRadius = sw.radius + (sw.maxRadius - sw.radius) * progress;
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, (1 - progress) * 0.85);
    ctx.lineWidth = Math.max(2, 12 * (1 - progress));
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, curRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Debris & Feathers
  for (const p of particles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = Math.max(0, (p.life / p.maxLife) * p.alpha);
    ctx.fillStyle = p.color;

    if (p.kind === 'feather') {
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'wood' || p.kind === 'ice' || p.kind === 'stone') {
      ctx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Floating Score Popups
  for (const fs of floatingScores) {
    const alpha = Math.min(1, (fs.life / fs.maxLife) * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 20px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeText(fs.text, fs.x, fs.y);
    ctx.fillStyle = fs.color;
    ctx.fillText(fs.text, fs.x, fs.y);
    ctx.restore();
  }
}

export function drawLiftBubbles(
  ctx: CanvasRenderingContext2D,
  bubbles: Array<{ x: number; y: number; radius: number }>
): void {
  for (const b of bubbles) {
    ctx.save();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
    ctx.strokeStyle = 'rgba(249, 168, 212, 0.88)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular bubble highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(
      b.x - b.radius * 0.36,
      b.y - b.radius * 0.36,
      b.radius * 0.2,
      b.radius * 0.1,
      -0.6,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }
}
