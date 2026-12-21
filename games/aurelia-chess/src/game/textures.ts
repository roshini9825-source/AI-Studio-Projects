import * as THREE from 'three';
import type { PieceColor, PieceType } from '../types/chess';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export interface SurfaceTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createWoodTextures(
  variant: 'maple' | 'walnut' | 'mahogany',
  maxAnisotropy: number,
  repeat = 1,
): SurfaceTexturePair {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bctx] = makeCanvas(size, size);

  const palettes = {
    maple: { base: '#e5cb9d', mid: '#d8b780', dark: '#c2995f', seed: 101 },
    walnut: { base: '#623c24', mid: '#4e2d18', dark: '#381e0f', seed: 202 },
    mahogany: { base: '#3d2217', mid: '#2f180f', dark: '#210f09', seed: 303 },
  };
  const pal = palettes[variant];
  const rand = seededRandom(pal.seed);

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Subtle tonal warmth bands
  const grad = ctx.createLinearGradient(0, 0, size, size * 0.4);
  grad.addColorStop(0, 'rgba(255,244,220,0.06)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.05)');
  grad.addColorStop(1, 'rgba(255,235,200,0.04)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Organic wood grain fibers
  const fiberCount = variant === 'maple' ? 190 : 240;
  for (let i = 0; i < fiberCount; i++) {
    const baseY = (i / fiberCount) * size + (rand() - 0.5) * 3;
    const amp = 2 + rand() * (variant === 'walnut' ? 9 : 5);
    const freq = 0.008 + rand() * 0.015;
    const phase = rand() * Math.PI * 2;
    const alpha = 0.07 + rand() * 0.16;
    const useDark = rand() > 0.45;

    ctx.beginPath();
    bctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const y = baseY + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3) * (amp * 0.25);
      if (x === 0) {
        ctx.moveTo(x, y);
        bctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
        bctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = useDark ? pal.dark : pal.mid;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 0.8 + rand() * 2.1;
    ctx.stroke();

    bctx.strokeStyle = useDark ? '#666666' : '#969696';
    bctx.globalAlpha = alpha * 0.7;
    bctx.lineWidth = 1.1;
    bctx.stroke();
  }

  // Soft cathedral burl swirl for walnut/mahogany
  if (variant !== 'maple') {
    for (let k = 0; k < 2; k++) {
      const cx = rand() * size;
      const cy = rand() * size;
      for (let r = 12; r < 110; r += 8 + rand() * 6) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 2.4, r * 0.55, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
        ctx.strokeStyle = pal.dark;
        ctx.globalAlpha = 0.06;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  // Fine lacquer micro-speckle
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,245,220,0.035)';
    ctx.fillRect(x, y, w, 1);
  }

  return {
    map: configureTexture(cColor, true, maxAnisotropy, repeat, repeat),
    bumpMap: configureTexture(cBump, false, maxAnisotropy, repeat, repeat),
  };
}

export function createMarbleTextures(
  variant: 'travertine' | 'verdigris',
  maxAnisotropy: number,
): SurfaceTexturePair {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bctx] = makeCanvas(size, size);

  const isLight = variant === 'travertine';
  const rand = seededRandom(isLight ? 404 : 505);

  ctx.fillStyle = isLight ? '#e7e1d3' : '#2c4d43';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Soft cloudy mineral patches
  for (let i = 0; i < 28; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 45 + rand() * 130;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    if (isLight) {
      g.addColorStop(0, rand() > 0.5 ? 'rgba(205,192,168,0.22)' : 'rgba(255,252,246,0.24)');
      g.addColorStop(1, 'rgba(231,225,211,0)');
    } else {
      g.addColorStop(0, rand() > 0.5 ? 'rgba(24,48,41,0.32)' : 'rgba(72,118,103,0.2)');
      g.addColorStop(1, 'rgba(44,77,67,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Diagonal mineral veins
  for (let v = 0; v < 18; v++) {
    let x = rand() * size * 0.4 - 40;
    let y = rand() * size;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(x, y);
    bctx.moveTo(x, y);
    for (let s = 0; s < 32; s++) {
      x += 14 + rand() * 12;
      y += (rand() - 0.42) * 18;
      ctx.lineTo(x, y);
      bctx.lineTo(x, y);
    }
    ctx.strokeStyle = isLight ? 'rgba(155,140,115,0.28)' : 'rgba(205,218,200,0.18)';
    ctx.lineWidth = 0.7 + rand() * 2.2;
    ctx.stroke();

    bctx.strokeStyle = '#6f6f6f';
    bctx.lineWidth = 1.0;
    bctx.stroke();
  }

  return {
    map: configureTexture(cColor, true, maxAnisotropy),
    bumpMap: configureTexture(cBump, false, maxAnisotropy),
  };
}

export function createFeltTexture(colorHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = seededRandom(707);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  return configureTexture(canvas, true, maxAnisotropy, 3, 3);
}

export function createReededEdgeBump(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 64);
  const ridges = 128;
  const step = 512 / ridges;
  for (let i = 0; i < ridges; i++) {
    const x = i * step;
    const g = ctx.createLinearGradient(x, 0, x + step, 0);
    g.addColorStop(0, '#3a3a3a');
    g.addColorStop(0.5, '#e8e8e8');
    g.addColorStop(1, '#3a3a3a');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, step, 64);
  }
  return configureTexture(canvas, false, maxAnisotropy);
}

export function createCoordinateStripTexture(
  labels: string[],
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 1024;
  const height = 112;
  const [canvas, ctx] = makeCanvas(width, height);

  ctx.fillStyle = '#2d1a11';
  ctx.fillRect(0, 0, width, height);

  // Subtle brass inlaid hairline rules
  ctx.strokeStyle = 'rgba(212, 170, 88, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(width, 12);
  ctx.moveTo(0, height - 12);
  ctx.lineTo(width, height - 12);
  ctx.stroke();

  ctx.fillStyle = '#e1be74';
  ctx.font = '600 44px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cell = width / labels.length;
  labels.forEach((lbl, idx) => {
    ctx.fillText(lbl, cell * (idx + 0.5), height / 2 + 2);
  });

  return configureTexture(canvas, true, maxAnisotropy);
}

function drawPieceEmblemPath(ctx: CanvasRenderingContext2D, type: PieceType): void {
  ctx.beginPath();
  switch (type) {
    case 'p': {
      // Classic antique pawn silhouette
      ctx.arc(0, -58, 34, 0, Math.PI * 2);
      ctx.moveTo(-26, -18);
      ctx.quadraticCurveTo(0, -30, 26, -18);
      ctx.lineTo(22, -4);
      ctx.quadraticCurveTo(42, 46, 56, 78);
      ctx.lineTo(66, 98);
      ctx.lineTo(-66, 98);
      ctx.lineTo(-56, 78);
      ctx.quadraticCurveTo(-42, 46, -22, -4);
      ctx.closePath();
      break;
    }
    case 'r': {
      // Battlement tower
      ctx.moveTo(-64, -92);
      ctx.lineTo(-34, -92);
      ctx.lineTo(-34, -64);
      ctx.lineTo(-14, -64);
      ctx.lineTo(-14, -92);
      ctx.lineTo(14, -92);
      ctx.lineTo(14, -64);
      ctx.lineTo(34, -64);
      ctx.lineTo(34, -92);
      ctx.lineTo(64, -92);
      ctx.lineTo(64, -36);
      ctx.lineTo(44, -20);
      ctx.lineTo(50, 66);
      ctx.lineTo(72, 82);
      ctx.lineTo(72, 102);
      ctx.lineTo(-72, 102);
      ctx.lineTo(-72, 82);
      ctx.lineTo(-50, 66);
      ctx.lineTo(-44, -20);
      ctx.lineTo(-64, -36);
      ctx.closePath();
      break;
    }
    case 'n': {
      // Noble Staunton horse-head profile
      ctx.moveTo(-58, 102);
      ctx.lineTo(68, 102);
      ctx.lineTo(64, 78);
      ctx.quadraticCurveTo(46, 58, 48, 12);
      ctx.quadraticCurveTo(50, -52, 16, -82);
      ctx.lineTo(6, -108);
      ctx.lineTo(-14, -84);
      ctx.quadraticCurveTo(-46, -70, -76, -26);
      ctx.quadraticCurveTo(-86, -8, -68, 8);
      ctx.quadraticCurveTo(-48, 14, -30, -2);
      ctx.quadraticCurveTo(-22, 16, -42, 48);
      ctx.lineTo(-58, 78);
      ctx.closePath();
      break;
    }
    case 'b': {
      // Antique mitre
      ctx.arc(0, -102, 14, 0, Math.PI * 2);
      ctx.moveTo(0, -86);
      ctx.quadraticCurveTo(54, -46, 42, 18);
      ctx.lineTo(30, 38);
      ctx.lineTo(42, 52);
      ctx.lineTo(32, 66);
      ctx.lineTo(68, 88);
      ctx.lineTo(68, 104);
      ctx.lineTo(-68, 104);
      ctx.lineTo(-68, 88);
      ctx.lineTo(-32, 66);
      ctx.lineTo(-42, 52);
      ctx.lineTo(-30, 38);
      ctx.lineTo(-42, 18);
      ctx.quadraticCurveTo(-54, -46, 0, -86);
      ctx.closePath();
      break;
    }
    case 'q': {
      // Five-point sovereign coronet
      const tips: [number, number][] = [
        [-84, -42],
        [-44, -76],
        [0, -92],
        [44, -76],
        [84, -42],
      ];
      tips.forEach(([tx, ty]) => {
        ctx.moveTo(tx + 12, ty);
        ctx.arc(tx, ty, 12, 0, Math.PI * 2);
      });
      ctx.moveTo(-62, 66);
      ctx.lineTo(-80, -30);
      ctx.lineTo(-38, 18);
      ctx.lineTo(-40, -64);
      ctx.lineTo(-8, 8);
      ctx.lineTo(0, -80);
      ctx.lineTo(8, 8);
      ctx.lineTo(40, -64);
      ctx.lineTo(38, 18);
      ctx.lineTo(80, -30);
      ctx.lineTo(62, 66);
      ctx.lineTo(74, 84);
      ctx.lineTo(74, 104);
      ctx.lineTo(-74, 104);
      ctx.lineTo(-74, 84);
      ctx.closePath();
      break;
    }
    case 'k': {
      // Imperial cross-crowned crest
      ctx.rect(-10, -116, 20, 48);
      ctx.rect(-28, -98, 56, 18);
      ctx.moveTo(-58, 68);
      ctx.quadraticCurveTo(-88, 10, -70, -28);
      ctx.quadraticCurveTo(-50, -60, -14, -34);
      ctx.lineTo(0, -62);
      ctx.lineTo(14, -34);
      ctx.quadraticCurveTo(50, -60, 70, -28);
      ctx.quadraticCurveTo(88, 10, 58, 68);
      ctx.lineTo(74, 86);
      ctx.lineTo(74, 104);
      ctx.lineTo(-74, 104);
      ctx.lineTo(-74, 86);
      ctx.closePath();
      break;
    }
  }
}

export function createCoinFaceTextures(
  pieceType: PieceType,
  color: PieceColor,
  maxAnisotropy: number,
): SurfaceTexturePair {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bctx] = makeCanvas(size, size);
  const isWhite = color === 'w';
  const rand = seededRandom(pieceType.charCodeAt(0) * 31 + (isWhite ? 1 : 99));

  // Recessed patina field
  const bg = ctx.createRadialGradient(cx - 28, cy - 28, 18, cx, cy, 248);
  if (isWhite) {
    bg.addColorStop(0, '#c89e4b');
    bg.addColorStop(0.75, '#9d742b');
    bg.addColorStop(1, '#7a561a');
  } else {
    bg.addColorStop(0, '#494e56');
    bg.addColorStop(0.75, '#30343b');
    bg.addColorStop(1, '#1e2127');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#4a4a4a';
  bctx.fillRect(0, 0, size, size);

  // Subtle hammered mint patina speckles
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 225;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,235,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, y, 2, 2);
  }

  const reliefBright = isWhite ? '#f2d388' : '#c6ccd4';
  const reliefDark = isWhite ? '#6c4b14' : '#14171c';

  // Double concentric antique ring
  const drawRing = (radius: number, lineW: number, col: string, bCol: string) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = col;
    ctx.lineWidth = lineW;
    ctx.stroke();

    bctx.beginPath();
    bctx.arc(cx, cy, radius, 0, Math.PI * 2);
    bctx.strokeStyle = bCol;
    bctx.lineWidth = lineW;
    bctx.stroke();
  };

  drawRing(226, 14, reliefBright, '#dcdcdc');
  drawRing(212, 4, reliefDark, '#222222');
  drawRing(178, 5, reliefBright, '#c8c8c8');

  // Pearled denticle beads around the coin border
  const beads = 40;
  for (let i = 0; i < beads; i++) {
    const angle = (i / beads) * Math.PI * 2;
    const bx = cx + Math.cos(angle) * 196;
    const by = cy + Math.sin(angle) * 196;
    ctx.beginPath();
    ctx.arc(bx, by, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = reliefBright;
    ctx.fill();

    bctx.beginPath();
    bctx.arc(bx, by, 5.2, 0, Math.PI * 2);
    bctx.fillStyle = '#e5e5e5';
    bctx.fill();
  }

  // Embossed shadow & raised emblem
  ctx.save();
  ctx.translate(cx + 5, cy + 7);
  drawPieceEmblemPath(ctx, pieceType);
  ctx.fillStyle = reliefDark;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  drawPieceEmblemPath(ctx, pieceType);
  const embGrad = ctx.createLinearGradient(-70, -110, 70, 110);
  if (isWhite) {
    embGrad.addColorStop(0, '#fae2a3');
    embGrad.addColorStop(0.55, '#e2b862');
    embGrad.addColorStop(1, '#ba8c38');
  } else {
    embGrad.addColorStop(0, '#dfe5ec');
    embGrad.addColorStop(0.55, '#aeb6c2');
    embGrad.addColorStop(1, '#7c8490');
  }
  ctx.fillStyle = embGrad;
  ctx.fill();
  ctx.strokeStyle = reliefDark;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Diagonal bishop mitre slit highlight
  if (pieceType === 'b') {
    ctx.beginPath();
    ctx.moveTo(-16, -42);
    ctx.lineTo(24, -10);
    ctx.strokeStyle = reliefDark;
    ctx.lineWidth = 10;
    ctx.stroke();
  }
  // Knight eye detail
  if (pieceType === 'n') {
    ctx.beginPath();
    ctx.arc(-22, -48, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = reliefDark;
    ctx.fill();
  }
  ctx.restore();

  bctx.save();
  bctx.translate(cx, cy);
  drawPieceEmblemPath(bctx, pieceType);
  bctx.fillStyle = '#f0f0f0';
  bctx.fill();
  bctx.restore();

  return {
    map: configureTexture(cColor, true, maxAnisotropy),
    bumpMap: configureTexture(cBump, false, maxAnisotropy),
  };
}

export function createClockFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const cx = size / 2;
  const cy = size / 2;
  const [canvas, ctx] = makeCanvas(size, size);

  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 120);
  g.addColorStop(0, '#f5ecd8');
  g.addColorStop(0.88, '#e3d2b0');
  g.addColorStop(1, '#c5ad80');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3b2818';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r0 = isHour ? 92 : 102;
    const r1 = 110;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = '#2c1e12';
    ctx.lineWidth = isHour ? 3.5 : 1.5;
    ctx.stroke();
  }

  // Classic antique red chess clock flag just before XII
  ctx.fillStyle = '#b9382c';
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy - 92);
  ctx.lineTo(cx - 8, cy - 104);
  ctx.lineTo(cx - 6, cy - 82);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2c1e12';
  ctx.font = '700 22px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('XII', cx, cy - 68);
  ctx.fillText('III', cx + 70, cy + 2);
  ctx.fillText('VI', cx, cy + 72);
  ctx.fillText('IX', cx - 70, cy + 2);

  return configureTexture(canvas, true, maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const [canvas, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 240, 200, 1)');
  g.addColorStop(0.45, 'rgba(225, 182, 102, 0.55)');
  g.addColorStop(1, 'rgba(225, 182, 102, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
