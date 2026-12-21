import * as THREE from 'three';
import type { BoardTheme } from '../types/chess';
import type { ChessMaterialLibrary } from './materials';
import { createCoordinateStripTexture } from './textures';

export interface ClockRig {
  group: THREE.Group;
  whiteMinuteHand: THREE.Mesh;
  blackMinuteHand: THREE.Mesh;
  whitePlunger: THREE.Mesh;
  blackPlunger: THREE.Mesh;
}

export interface BoardAssembly {
  root: THREE.Group;
  lightSquareMesh: THREE.InstancedMesh;
  darkSquareMesh: THREE.InstancedMesh;
  pickPlanes: THREE.Mesh[];
  squareHighlights: Map<string, {
    base: THREE.Mesh;
    dot: THREE.Mesh;
    ring: THREE.Mesh;
  }>;
  clockRig: ClockRig;
  applyTheme: (theme: BoardTheme) => void;
  dispose: () => void;
}

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function squareToWorld(square: string): [number, number] {
  const fileIdx = square.charCodeAt(0) - 97; // 0..7
  const rankIdx = parseInt(square[1], 10) - 1; // 0..7
  const x = fileIdx - 3.5;
  const z = 3.5 - rankIdx;
  return [x, z];
}

export function capturedSlotWorld(colorCaptured: 'w' | 'b', index: number): [number, number, number] {
  // Captured Black pieces sit neatly in the right tray (+X, White's trophy side)
  // Captured White pieces sit neatly in the left tray (-X, Black's trophy side)
  const col = index % 2;
  const row = Math.floor(index / 2);
  const sideSign = colorCaptured === 'b' ? 1 : -1;
  const x = sideSign * (5.05 + col * 0.66);
  const z = sideSign * (3.15 - row * 0.88);
  const y = -0.14;
  return [x, y, z];
}

function buildClockRig(mats: ChessMaterialLibrary, trackGeo: <T extends THREE.BufferGeometry>(g: T) => T): ClockRig {
  const group = new THREE.Group();

  // Base walnut casing
  const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.78, 2.05)), mats.frameMahogany);
  body.position.y = 0.39;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Brass plinth trim
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.08, 2.16)), mats.antiqueBrass);
  plinth.position.y = 0.04;
  group.add(plinth);

  const topCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.07, 2.1)), mats.frameMahogany);
  topCap.position.y = 0.80;
  group.add(topCap);

  const dialGeo = trackGeo(new THREE.CircleGeometry(0.32, 32));
  const bezelGeo = trackGeo(new THREE.TorusGeometry(0.325, 0.028, 10, 32));
  const handGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.24, 0.012));
  handGeo.translate(0, 0.1, 0);
  const plungerGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.125, 0.14, 20));

  const makeSide = (zPos: number) => {
    const dial = new THREE.Mesh(dialGeo, mats.clockFace);
    dial.position.set(0.48, 0.41, zPos);
    dial.rotation.y = Math.PI / 2;
    group.add(dial);

    const bezel = new THREE.Mesh(bezelGeo, mats.antiqueBrass);
    bezel.position.set(0.485, 0.41, zPos);
    bezel.rotation.y = Math.PI / 2;
    group.add(bezel);

    const hand = new THREE.Mesh(handGeo, mats.clockHand);
    hand.position.set(0.494, 0.41, zPos);
    hand.rotation.y = Math.PI / 2;
    group.add(hand);

    const plunger = new THREE.Mesh(plungerGeo, mats.antiqueBrass);
    plunger.position.set(0, 0.90, zPos);
    plunger.castShadow = true;
    group.add(plunger);

    return { hand, plunger };
  };

  // White clock sits toward +Z, Black toward -Z
  const white = makeSide(0.50);
  const black = makeSide(-0.50);

  return {
    group,
    whiteMinuteHand: white.hand,
    blackMinuteHand: black.hand,
    whitePlunger: white.plunger,
    blackPlunger: black.plunger,
  };
}

export function buildBoardAssembly(
  mats: ChessMaterialLibrary,
  maxAnisotropy: number,
  initialTheme: BoardTheme,
): BoardAssembly {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const extraTex: THREE.Texture[] = [];
  const extraMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  // 1. Grand mahogany parlor table surface extending into horizon fog
  const table = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(34, 0.6, 34)), mats.tableMahogany);
  table.position.y = -0.62;
  table.receiveShadow = true;
  root.add(table);

  // 2. Soft green baize parlor runner mat under the chess board
  const runner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.025, 10.8)), mats.feltGreen);
  runner.position.y = -0.308;
  runner.receiveShadow = true;
  root.add(runner);

  // 3. Stepped heirloom board case (top surface of playing squares sits strictly at y = 0)
  const lowerCase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 0.22, 9.6)), mats.frameMahogany);
  lowerCase.position.y = -0.20;
  lowerCase.castShadow = true;
  lowerCase.receiveShadow = true;
  root.add(lowerCase);

  const brassStep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.35, 0.04, 9.35)), mats.antiqueBrass);
  brassStep.position.y = -0.075;
  root.add(brassStep);

  const upperFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.18, 0.08, 9.18)), mats.frameMahogany);
  upperFrame.position.y = -0.045;
  upperFrame.receiveShadow = true;
  root.add(upperFrame);

  // Thin inlaid brass border fillet directly around the 8x8 field
  const borderBarLong = trackGeo(new THREE.BoxGeometry(8.14, 0.02, 0.065));
  const borderBarSide = trackGeo(new THREE.BoxGeometry(0.065, 0.02, 8.0));
  [
    [0, -0.004, 4.035, borderBarLong],
    [0, -0.004, -4.035, borderBarLong],
    [4.035, -0.004, 0, borderBarSide],
    [-4.035, -0.004, 0, borderBarSide],
  ].forEach(([x, y, z, geo]) => {
    const bar = new THREE.Mesh(geo as THREE.BufferGeometry, mats.antiqueBrass);
    bar.position.set(x as number, y as number, z as number);
    root.add(bar);
  });

  // 4. Four mitered brass corner clasps with tiny rivets
  const claspGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.09, 0.14));
  const rivetGeo = trackGeo(new THREE.SphereGeometry(0.032, 10, 8));
  [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ].forEach(([sx, sz]) => {
    const c1 = new THREE.Mesh(claspGeo, mats.antiqueBrass);
    c1.position.set(sx * 4.30, -0.035, sz * 4.56);
    root.add(c1);
    const c2 = new THREE.Mesh(claspGeo, mats.antiqueBrass);
    c2.rotation.y = Math.PI / 2;
    c2.position.set(sx * 4.56, -0.035, sz * 4.30);
    root.add(c2);
    const r = new THREE.Mesh(rivetGeo, mats.antiqueBrass);
    r.position.set(sx * 4.44, 0.015, sz * 4.44);
    root.add(r);
  });

  // 5. Engraved brass coordinate strips on all 4 frame borders
  const stripGeo = trackGeo(new THREE.PlaneGeometry(8.0, 0.42));
  const makeCoordStrip = (labels: string[], x: number, z: number, rotZ: number) => {
    const tex = createCoordinateStripTexture(labels, maxAnisotropy);
    extraTex.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.38,
      metalness: 0.35,
    });
    extraMats.push(mat);
    const m = new THREE.Mesh(stripGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotZ;
    m.position.set(x, -0.001, z);
    root.add(m);
  };
  makeCoordStrip(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 0, 4.30, 0);
  makeCoordStrip(['H', 'G', 'F', 'E', 'D', 'C', 'B', 'A'], 0, -4.30, Math.PI);
  makeCoordStrip(['1', '2', '3', '4', '5', '6', '7', '8'], -4.30, 0, Math.PI / 2);
  makeCoordStrip(['8', '7', '6', '5', '4', '3', '2', '1'], 4.30, 0, -Math.PI / 2);

  // 6. 64 Playing Squares (2 InstancedMeshes for crisp draw-call efficiency)
  const sqGeo = trackGeo(new THREE.BoxGeometry(0.994, 0.06, 0.994));
  const lightSquareMesh = new THREE.InstancedMesh(sqGeo, mats.boardLight[initialTheme], 32);
  const darkSquareMesh = new THREE.InstancedMesh(sqGeo, mats.boardDark[initialTheme], 32);
  lightSquareMesh.receiveShadow = true;
  darkSquareMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let li = 0;
  let di = 0;
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const isLight = (file + rank) % 2 === 1;
      dummy.position.set(file - 3.5, -0.03, 3.5 - rank);
      // Slight subtle 90-deg wood grain rotation variety for natural inlay feel
      dummy.rotation.set(0, ((file * 3 + rank) % 4) * (Math.PI / 2), 0);
      dummy.updateMatrix();
      if (isLight) {
        lightSquareMesh.setMatrixAt(li++, dummy.matrix);
      } else {
        darkSquareMesh.setMatrixAt(di++, dummy.matrix);
      }
    }
  }
  lightSquareMesh.instanceMatrix.needsUpdate = true;
  darkSquareMesh.instanceMatrix.needsUpdate = true;
  lightSquareMesh.computeBoundingSphere();
  darkSquareMesh.computeBoundingSphere();
  root.add(lightSquareMesh, darkSquareMesh);

  // 7. Raycast pick planes & per-square highlight overlays
  const pickGeo = trackGeo(new THREE.PlaneGeometry(1.0, 1.0));
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  extraMats.push(pickMat);

  const hlBaseGeo = trackGeo(new THREE.PlaneGeometry(0.94, 0.94));
  const hlDotGeo = trackGeo(new THREE.CircleGeometry(0.16, 24));
  const hlRingGeo = trackGeo(new THREE.RingGeometry(0.36, 0.455, 32));

  const pickPlanes: THREE.Mesh[] = [];
  const squareHighlights = new Map<string, { base: THREE.Mesh; dot: THREE.Mesh; ring: THREE.Mesh }>();

  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const sq = `${FILES[file]}${rank + 1}`;
      const [wx, wz] = squareToWorld(sq);

      const pick = new THREE.Mesh(pickGeo, pickMat);
      pick.rotation.x = -Math.PI / 2;
      pick.position.set(wx, 0.008, wz);
      pick.userData = { square: sq };
      root.add(pick);
      pickPlanes.push(pick);

      const base = new THREE.Mesh(hlBaseGeo, mats.highlightSelected);
      base.rotation.x = -Math.PI / 2;
      base.position.set(wx, 0.003, wz);
      base.visible = false;
      root.add(base);

      const dot = new THREE.Mesh(hlDotGeo, mats.highlightLegalDot);
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(wx, 0.006, wz);
      dot.visible = false;
      root.add(dot);

      const ring = new THREE.Mesh(hlRingGeo, mats.highlightCaptureRing);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(wx, 0.006, wz);
      ring.visible = false;
      root.add(ring);

      squareHighlights.set(sq, { base, dot, ring });
    }
  }

  // 8. Two flanking recessed velvet capture trays
  const buildTray = (xCenter: number, feltMat: THREE.Material) => {
    const tray = new THREE.Group();
    tray.position.set(xCenter, -0.32, 0);

    const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.18, 7.65)), mats.frameMahogany);
    floor.position.y = 0.09;
    floor.castShadow = true;
    floor.receiveShadow = true;
    tray.add(floor);

    const felt = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.32, 7.36)), feltMat);
    felt.rotation.x = -Math.PI / 2;
    felt.position.y = 0.182;
    felt.receiveShadow = true;
    tray.add(felt);

    const wallLong = trackGeo(new THREE.BoxGeometry(0.11, 0.09, 7.65));
    const wallShort = trackGeo(new THREE.BoxGeometry(1.56, 0.09, 0.11));
    const w1 = new THREE.Mesh(wallLong, mats.frameMahogany);
    w1.position.set(-0.725, 0.22, 0);
    const w2 = new THREE.Mesh(wallLong, mats.frameMahogany);
    w2.position.set(0.725, 0.22, 0);
    const w3 = new THREE.Mesh(wallShort, mats.frameMahogany);
    w3.position.set(0, 0.22, 3.77);
    const w4 = new THREE.Mesh(wallShort, mats.frameMahogany);
    w4.position.set(0, 0.22, -3.77);
    tray.add(w1, w2, w3, w4);

    // Subtle brass end rails
    const rail = trackGeo(new THREE.BoxGeometry(1.42, 0.02, 0.04));
    const r1 = new THREE.Mesh(rail, mats.antiqueBrass);
    r1.position.set(0, 0.27, 3.77);
    const r2 = new THREE.Mesh(rail, mats.antiqueBrass);
    r2.position.set(0, 0.27, -3.77);
    tray.add(r1, r2);

    root.add(tray);
  };
  buildTray(-5.38, mats.feltCrimson);
  buildTray(5.38, mats.feltGreen);

  // 9. Antique dual mechanical brass chess clock resting beside the left tray
  const clockRig = buildClockRig(mats, trackGeo);
  clockRig.group.position.set(-6.95, -0.32, 0);
  clockRig.group.rotation.y = 0.08;
  root.add(clockRig.group);

  // 10. Small decorative stack of antique sovereign tokens near right flank
  const tokenGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.075, 28));
  const tokenTopGeo = trackGeo(new THREE.CircleGeometry(0.30, 28));
  const stackOffsets: [number, number, number][] = [
    [6.75, -0.28, 2.55],
    [6.77, -0.205, 2.52],
    [6.73, -0.13, 2.57],
    [7.48, -0.28, 2.88],
  ];
  stackOffsets.forEach(([tx, ty, tz], idx) => {
    const coin = new THREE.Mesh(tokenGeo, idx === 3 ? mats.coinSilverRim : mats.coinGoldRim);
    coin.position.set(tx, ty, tz);
    coin.castShadow = true;
    coin.receiveShadow = true;
    root.add(coin);
    if (idx >= 2) {
      const top = new THREE.Mesh(tokenTopGeo, idx === 3 ? mats.coinFaces.b_q : mats.coinFaces.w_k);
      top.rotation.x = -Math.PI / 2;
      top.position.set(tx, ty + 0.039, tz);
      root.add(top);
    }
  });

  return {
    root,
    lightSquareMesh,
    darkSquareMesh,
    pickPlanes,
    squareHighlights,
    clockRig,
    applyTheme: (theme: BoardTheme) => {
      lightSquareMesh.material = mats.boardLight[theme];
      darkSquareMesh.material = mats.boardDark[theme];
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      extraTex.forEach((t) => t.dispose());
      extraMats.forEach((m) => m.dispose());
    },
  };
}
