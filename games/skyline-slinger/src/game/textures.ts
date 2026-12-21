import * as THREE from 'three';

export interface ProceduralTextureSet {
  glassFacade: THREE.CanvasTexture;
  limestoneFacade: THREE.CanvasTexture;
  brickFacade: THREE.CanvasTexture;
  steelFacade: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  spiderSuitRed: THREE.CanvasTexture;
  spiderSuitBlue: THREE.CanvasTexture;
  spiderMask: THREE.CanvasTexture;
  spiderSuitBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function createFacadeCanvas(
  baseColor: string,
  mullionColor: string,
  windowLight: string,
  windowDark: string,
  cols: number,
  rows: number,
  warmLitChance: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  const cellW = 512 / cols;
  const cellH = 512 / rows;
  const padX = cellW * 0.14;
  const padY = cellH * 0.16;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + padX;
      const y = r * cellH + padY;
      const w = cellW - padX * 2;
      const h = cellH - padY * 2;

      const grad = ctx.createLinearGradient(x, y, x, y + h);
      const roll = Math.sin(r * 13.7 + c * 7.3) * 0.5 + 0.5;
      if (roll < warmLitChance) {
        grad.addColorStop(0, '#c8e9ff');
        grad.addColorStop(0.55, windowLight);
        grad.addColorStop(1, '#fde68a');
      } else {
        grad.addColorStop(0, windowLight);
        grad.addColorStop(1, windowDark);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Window highlight reflection bar
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + 2, y + 2, w * 0.3, h - 4);
    }

    // Horizontal floor slab band
    ctx.fillStyle = mullionColor;
    ctx.fillRect(0, r * cellH, 512, Math.max(2, cellH * 0.12));
  }

  // Vertical mullions
  ctx.fillStyle = mullionColor;
  for (let c = 0; c < cols; c++) {
    ctx.fillRect(c * cellW, 0, Math.max(2, cellW * 0.08), 512);
  }

  return canvas;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // 1. Glass curtain-wall skyscraper
  const glassCanvas = createFacadeCanvas('#1e3a5f', '#0f2540', '#7dd3fc', '#1e40af', 8, 12, 0.28);
  const glassFacade = finalizeColorTexture(glassCanvas, maxAniso, 1, 2);
  glassFacade.wrapS = THREE.RepeatWrapping;
  glassFacade.wrapT = THREE.RepeatWrapping;

  // 2. Modern limestone / granite office tower
  const limeCanvas = createFacadeCanvas('#cbd5e1', '#94a3b8', '#93c5fd', '#334155', 6, 10, 0.2);
  const limestoneFacade = finalizeColorTexture(limeCanvas, maxAniso, 1, 2);
  limestoneFacade.wrapS = THREE.RepeatWrapping;
  limestoneFacade.wrapT = THREE.RepeatWrapping;

  // 3. Warm terracotta / brick mid-rise
  const brickCanvas = createFacadeCanvas('#9a4a3a', '#7c3629', '#bae6fd', '#2d3748', 5, 8, 0.25);
  const brickFacade = finalizeColorTexture(brickCanvas, maxAniso, 1, 2);
  brickFacade.wrapS = THREE.RepeatWrapping;
  brickFacade.wrapT = THREE.RepeatWrapping;

  // 4. Sleek dark steel & silver skyscraper
  const steelCanvas = createFacadeCanvas('#334155', '#1e293b', '#67e8f9', '#1e293b', 10, 14, 0.35);
  const steelFacade = finalizeColorTexture(steelCanvas, maxAniso, 1, 3);
  steelFacade.wrapS = THREE.RepeatWrapping;
  steelFacade.wrapT = THREE.RepeatWrapping;

  // 5. Asphalt road tile with subtle aggregate noise
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#262b33';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const rx = Math.random() * 256;
    const ry = Math.random() * 256;
    const shade = 30 + Math.floor(Math.random() * 28);
    rCtx.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
    rCtx.fillRect(rx, ry, 2, 2);
  }
  const asphaltRoad = finalizeColorTexture(roadCanvas, maxAniso, 24, 24);

  // 6. Sidewalk concrete paver grid
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 256;
  sideCanvas.height = 256;
  const sCtx = sideCanvas.getContext('2d')!;
  sCtx.fillStyle = '#b9c0c9';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = '#9aa3af';
  sCtx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    sCtx.beginPath();
    sCtx.moveTo(i, 0);
    sCtx.lineTo(i, 256);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, i);
    sCtx.lineTo(256, i);
    sCtx.stroke();
  }
  const sidewalkTile = finalizeColorTexture(sideCanvas, maxAniso, 4, 4);

  // 7. Realistic Spider-Hero crimson micro-weave suit texture + raised web bump map
  const redSuitCanvas = document.createElement('canvas');
  redSuitCanvas.width = 512;
  redSuitCanvas.height = 512;
  const rsCtx = redSuitCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bmpCtx = bumpCanvas.getContext('2d')!;

  const redGrad = rsCtx.createLinearGradient(0, 0, 512, 512);
  redGrad.addColorStop(0, '#b91c1c');
  redGrad.addColorStop(0.5, '#dc2626');
  redGrad.addColorStop(1, '#991b1b');
  rsCtx.fillStyle = redGrad;
  rsCtx.fillRect(0, 0, 512, 512);

  bmpCtx.fillStyle = '#707070';
  bmpCtx.fillRect(0, 0, 512, 512);

  // Subtle athletic honeycomb micro-mesh
  rsCtx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  bmpCtx.fillStyle = '#8a8a8a';
  for (let y = 0; y < 512; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < 512; x += 8) {
      rsCtx.fillRect(x, y, 2, 2);
      bmpCtx.fillRect(x, y, 3, 3);
    }
  }

  // Raised dark gunmetal web lines + specular highlight edge
  const drawWebPattern = (ctx: CanvasRenderingContext2D, stroke: string, width: number) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    for (let x = 0; x <= 512; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 38) {
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 42) {
        const sag = Math.sin((x / 42) * Math.PI) * 5.5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.quadraticCurveTo(x - 21, y + sag, x, y);
      }
      ctx.stroke();
    }
  };
  drawWebPattern(rsCtx, '#18181b', 3.2);
  drawWebPattern(rsCtx, 'rgba(255,255,255,0.14)', 1.0);
  drawWebPattern(bmpCtx, '#ffffff', 4.0);

  const spiderSuitRed = finalizeColorTexture(redSuitCanvas, maxAniso, 1.5, 1.5);
  const spiderSuitBump = new THREE.CanvasTexture(bumpCanvas);
  spiderSuitBump.wrapS = THREE.RepeatWrapping;
  spiderSuitBump.wrapT = THREE.RepeatWrapping;
  spiderSuitBump.repeat.set(1.5, 1.5);
  spiderSuitBump.anisotropy = maxAniso;
  spiderSuitBump.needsUpdate = true;

  // 8. Spider-Hero deep tactical midnight-cobalt fabric weave
  const blueSuitCanvas = document.createElement('canvas');
  blueSuitCanvas.width = 256;
  blueSuitCanvas.height = 256;
  const bsCtx = blueSuitCanvas.getContext('2d')!;
  bsCtx.fillStyle = '#173780';
  bsCtx.fillRect(0, 0, 256, 256);
  bsCtx.fillStyle = 'rgba(10, 18, 42, 0.35)';
  for (let y = 0; y < 256; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < 256; x += 8) {
      bsCtx.fillRect(x, y, 3, 3);
    }
  }
  bsCtx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  bsCtx.lineWidth = 1.5;
  bsCtx.strokeRect(4, 4, 248, 248);
  const spiderSuitBlue = finalizeColorTexture(blueSuitCanvas, maxAniso, 2, 2);

  // 9. Radial Spider-Mask Web Texture (centered on front face)
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = 512;
  maskCanvas.height = 512;
  const mCtx = maskCanvas.getContext('2d')!;
  const maskGrad = mCtx.createRadialGradient(256, 256, 20, 256, 256, 260);
  maskGrad.addColorStop(0, '#ef4444');
  maskGrad.addColorStop(0.55, '#dc2626');
  maskGrad.addColorStop(1, '#991b1b');
  mCtx.fillStyle = maskGrad;
  mCtx.fillRect(0, 0, 512, 512);

  // Micro mesh
  mCtx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 512; y += 6) {
    for (let x = (y % 12 === 0 ? 0 : 3); x < 512; x += 6) {
      mCtx.fillRect(x, y, 2, 2);
    }
  }

  // Radial spokes + concentric scalloped web rings around nose bridge (x=128 or 384 depending on UV; SphereGeometry front -Z is u=0.75)
  const noseU = 384; // u = 0.75 maps to -Z front of SphereGeometry
  const noseV = 262;
  mCtx.strokeStyle = '#18181b';
  mCtx.lineWidth = 3.2;
  const spokeCount = 16;
  for (let i = 0; i < spokeCount; i++) {
    const ang = (i / spokeCount) * Math.PI * 2;
    mCtx.beginPath();
    mCtx.moveTo(noseU, noseV);
    mCtx.lineTo(noseU + Math.cos(ang) * 320, noseV + Math.sin(ang) * 320);
    mCtx.stroke();
  }
  for (let r = 34; r <= 260; r += 36) {
    mCtx.beginPath();
    for (let i = 0; i < spokeCount; i++) {
      const a0 = (i / spokeCount) * Math.PI * 2;
      const a1 = ((i + 1) / spokeCount) * Math.PI * 2;
      const aMid = (a0 + a1) / 2;
      const x0 = noseU + Math.cos(a0) * r;
      const y0 = noseV + Math.sin(a0) * r;
      const x1 = noseU + Math.cos(a1) * r;
      const y1 = noseV + Math.sin(a1) * r;
      const cx = noseU + Math.cos(aMid) * (r * 0.86);
      const cy = noseV + Math.sin(aMid) * (r * 0.86);
      if (i === 0) mCtx.moveTo(x0, y0);
      mCtx.quadraticCurveTo(cx, cy, x1, y1);
    }
    mCtx.closePath();
    mCtx.stroke();
  }
  const spiderMask = finalizeColorTexture(maskCanvas, maxAniso, 1, 1);

  // 10. Soft radial contact shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.65)');
  shGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.needsUpdate = true;

  // 11. Sunny daytime sky dome gradient
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d')!;
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0, '#0284c7');
  skyGrad.addColorStop(0.45, '#38bdf8');
  skyGrad.addColorStop(0.82, '#bae6fd');
  skyGrad.addColorStop(1, '#e0f2fe');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 512, 256);

  // Soft sunlit clouds
  skyCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (let i = 0; i < 22; i++) {
    const cx = ((i * 73) % 480) + 16;
    const cy = 50 + ((i * 37) % 95);
    const rw = 28 + (i % 4) * 14;
    const rh = 10 + (i % 3) * 5;
    skyCtx.beginPath();
    skyCtx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    skyCtx.fill();
  }
  const skyDome = finalizeColorTexture(skyCanvas, maxAniso, 1, 1);

  return {
    glassFacade,
    limestoneFacade,
    brickFacade,
    steelFacade,
    asphaltRoad,
    sidewalkTile,
    spiderSuitRed,
    spiderSuitBlue,
    spiderMask,
    spiderSuitBump,
    contactShadow,
    skyDome,
    dispose: () => {
      glassFacade.dispose();
      limestoneFacade.dispose();
      brickFacade.dispose();
      steelFacade.dispose();
      asphaltRoad.dispose();
      sidewalkTile.dispose();
      spiderSuitRed.dispose();
      spiderSuitBlue.dispose();
      spiderMask.dispose();
      spiderSuitBump.dispose();
      contactShadow.dispose();
      skyDome.dispose();
    },
  };
}
