import * as THREE from 'three';
import type { PieceColor, PieceStyle, PieceType } from '../types/chess';
import type { ChessMaterialLibrary } from './materials';

function lathe(profile: [number, number][], segments = 32): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

function createKnightHeadGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.18, 0.0);
  s.lineTo(0.21, 0.0);
  // Broad muscular chest & arching mane back
  s.bezierCurveTo(0.23, 0.14, 0.24, 0.34, 0.14, 0.50);
  s.bezierCurveTo(0.09, 0.58, 0.04, 0.63, -0.02, 0.65);
  // Back of ear
  s.lineTo(-0.07, 0.72);
  s.lineTo(-0.10, 0.62);
  // Forehead brow & bridge of nose
  s.bezierCurveTo(-0.16, 0.58, -0.22, 0.49, -0.27, 0.36);
  // Muzzle tip
  s.bezierCurveTo(-0.30, 0.29, -0.26, 0.24, -0.20, 0.24);
  // Mouth & jaw undercut
  s.lineTo(-0.14, 0.28);
  s.bezierCurveTo(-0.08, 0.30, -0.06, 0.26, -0.09, 0.20);
  // Curved throat back to base
  s.bezierCurveTo(-0.15, 0.12, -0.19, 0.06, -0.18, 0.0);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.032,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.07);
  // Rotate so muzzle (-X) points toward -Z (White's forward)
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCrossGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const w = 0.028;
  const h = 0.11;
  const armW = 0.078;
  const armY = 0.062;
  const armH = 0.026;
  s.moveTo(-w, 0);
  s.lineTo(w, 0);
  s.lineTo(w, armY);
  s.lineTo(armW, armY - 0.005);
  s.lineTo(armW, armY + armH + 0.005);
  s.lineTo(w, armY + armH);
  s.lineTo(w, h);
  s.lineTo(-w, h);
  s.lineTo(-w, armY + armH);
  s.lineTo(-armW, armY + armH + 0.005);
  s.lineTo(-armW, armY - 0.005);
  s.lineTo(-w, armY);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.016);
  geo.computeVertexNormals();
  return geo;
}

export class PieceGeometryCache {
  private geos: THREE.BufferGeometry[] = [];
  readonly feltPadSmall: THREE.CylinderGeometry;
  readonly feltPadMed: THREE.CylinderGeometry;
  readonly feltPadLarge: THREE.CylinderGeometry;
  readonly brassRingSmall: THREE.LatheGeometry;
  readonly brassRingMed: THREE.LatheGeometry;
  readonly brassRingLarge: THREE.LatheGeometry;
  readonly pawnBody: THREE.LatheGeometry;
  readonly pawnHead: THREE.SphereGeometry;
  readonly rookBody: THREE.LatheGeometry;
  readonly rookMerlon: THREE.BoxGeometry;
  readonly rookCap: THREE.CylinderGeometry;
  readonly knightBase: THREE.LatheGeometry;
  readonly knightHead: THREE.ExtrudeGeometry;
  readonly knightEar: THREE.ConeGeometry;
  readonly knightMane: THREE.BoxGeometry;
  readonly knightEye: THREE.SphereGeometry;
  readonly bishopBody: THREE.LatheGeometry;
  readonly bishopFinial: THREE.SphereGeometry;
  readonly bishopSlit: THREE.BoxGeometry;
  readonly queenBody: THREE.LatheGeometry;
  readonly queenPearl: THREE.SphereGeometry;
  readonly queenSpike: THREE.ConeGeometry;
  readonly kingBody: THREE.LatheGeometry;
  readonly kingCross: THREE.ExtrudeGeometry;
  readonly collarTorusSmall: THREE.TorusGeometry;
  readonly collarTorusMed: THREE.TorusGeometry;
  readonly collarTorusLarge: THREE.TorusGeometry;
  readonly shadowPlane: THREE.PlaneGeometry;
  readonly coinTopDisc: Record<PieceType, THREE.CircleGeometry>;
  readonly coinRimBezel: Record<PieceType, THREE.TorusGeometry>;
  readonly coinBead: THREE.SphereGeometry;
  readonly coinStud: THREE.CylinderGeometry;

  constructor() {
    const t = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geos.push(g);
      return g;
    };

    this.feltPadSmall = t(new THREE.CylinderGeometry(0.285, 0.295, 0.024, 28));
    this.feltPadMed = t(new THREE.CylinderGeometry(0.325, 0.335, 0.024, 30));
    this.feltPadLarge = t(new THREE.CylinderGeometry(0.365, 0.378, 0.024, 32));

    this.brassRingSmall = t(
      lathe([
        [0.29, 0.024],
        [0.31, 0.04],
        [0.31, 0.072],
        [0.28, 0.09],
      ]),
    );
    this.brassRingMed = t(
      lathe([
        [0.33, 0.024],
        [0.352, 0.042],
        [0.352, 0.078],
        [0.318, 0.098],
      ]),
    );
    this.brassRingLarge = t(
      lathe([
        [0.37, 0.024],
        [0.394, 0.044],
        [0.394, 0.084],
        [0.356, 0.106],
      ]),
    );

    this.pawnBody = t(
      lathe([
        [0.28, 0.088],
        [0.29, 0.135],
        [0.22, 0.185],
        [0.145, 0.27],
        [0.105, 0.43],
        [0.16, 0.485],
        [0.155, 0.52],
        [0.095, 0.545],
        [0.001, 0.555],
      ]),
    );
    this.pawnHead = t(new THREE.SphereGeometry(0.148, 26, 20));

    this.rookBody = t(
      lathe([
        [0.318, 0.096],
        [0.326, 0.145],
        [0.245, 0.21],
        [0.195, 0.34],
        [0.17, 0.58],
        [0.215, 0.64],
        [0.248, 0.70],
        [0.248, 0.79],
        [0.175, 0.79],
        [0.175, 0.73],
        [0.001, 0.73],
      ]),
    );
    this.rookMerlon = t(new THREE.BoxGeometry(0.088, 0.115, 0.072));
    this.rookCap = t(new THREE.CylinderGeometry(0.175, 0.175, 0.012, 24));

    this.knightBase = t(
      lathe([
        [0.318, 0.096],
        [0.328, 0.148],
        [0.255, 0.215],
        [0.205, 0.295],
        [0.225, 0.335],
        [0.185, 0.36],
        [0.001, 0.36],
      ]),
    );
    this.knightHead = t(createKnightHeadGeometry());
    this.knightEar = t(new THREE.ConeGeometry(0.032, 0.095, 8));
    this.knightMane = t(new THREE.BoxGeometry(0.036, 0.055, 0.055));
    this.knightEye = t(new THREE.SphereGeometry(0.018, 10, 8));

    this.bishopBody = t(
      lathe([
        [0.318, 0.096],
        [0.328, 0.148],
        [0.24, 0.215],
        [0.155, 0.33],
        [0.118, 0.54],
        [0.19, 0.605],
        [0.18, 0.645],
        [0.12, 0.675],
        [0.178, 0.78],
        [0.168, 0.89],
        [0.088, 0.99],
        [0.025, 1.04],
        [0.001, 1.045],
      ]),
    );
    this.bishopFinial = t(new THREE.SphereGeometry(0.052, 18, 14));
    this.bishopSlit = t(new THREE.BoxGeometry(0.19, 0.032, 0.065));

    this.queenBody = t(
      lathe([
        [0.356, 0.104],
        [0.366, 0.158],
        [0.275, 0.23],
        [0.18, 0.38],
        [0.135, 0.64],
        [0.225, 0.715],
        [0.215, 0.76],
        [0.145, 0.795],
        [0.195, 0.89],
        [0.255, 1.01],
        [0.235, 1.04],
        [0.15, 1.05],
        [0.115, 1.12],
        [0.04, 1.165],
        [0.001, 1.17],
      ]),
    );
    this.queenPearl = t(new THREE.SphereGeometry(0.032, 12, 10));
    this.queenSpike = t(new THREE.ConeGeometry(0.026, 0.085, 8));

    this.kingBody = t(
      lathe([
        [0.356, 0.104],
        [0.37, 0.162],
        [0.28, 0.24],
        [0.19, 0.40],
        [0.145, 0.68],
        [0.245, 0.76],
        [0.235, 0.81],
        [0.16, 0.85],
        [0.195, 0.96],
        [0.248, 1.10],
        [0.22, 1.17],
        [0.14, 1.24],
        [0.055, 1.285],
        [0.001, 1.29],
      ]),
    );
    this.kingCross = t(createCrossGeometry());

    this.collarTorusSmall = t(new THREE.TorusGeometry(0.155, 0.017, 10, 26));
    this.collarTorusMed = t(new THREE.TorusGeometry(0.195, 0.02, 10, 28));
    this.collarTorusLarge = t(new THREE.TorusGeometry(0.235, 0.022, 10, 30));

    this.shadowPlane = t(new THREE.PlaneGeometry(0.92, 0.92));

    const coinRadii: Record<PieceType, number> = {
      p: 0.34,
      r: 0.365,
      n: 0.365,
      b: 0.365,
      q: 0.39,
      k: 0.41,
    };
    this.coinTopDisc = {} as Record<PieceType, THREE.CircleGeometry>;
    this.coinRimBezel = {} as Record<PieceType, THREE.TorusGeometry>;
    (['p', 'n', 'b', 'r', 'q', 'k'] as PieceType[]).forEach((pt) => {
      this.coinTopDisc[pt] = t(new THREE.CircleGeometry(coinRadii[pt] - 0.02, 36));
      this.coinRimBezel[pt] = t(new THREE.TorusGeometry(coinRadii[pt] - 0.014, 0.02, 10, 36));
    });

    this.coinBead = t(new THREE.SphereGeometry(0.024, 10, 8));
    this.coinStud = t(new THREE.CylinderGeometry(0.026, 0.03, 0.032, 10));
  }

  dispose(): void {
    this.geos.forEach((g) => g.dispose());
  }
}

function enableShadows(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

export function buildStauntonPiece(
  type: PieceType,
  color: PieceColor,
  mats: ChessMaterialLibrary,
  cache: PieceGeometryCache,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = color === 'w' ? mats.ivoryBody : mats.ebonyBody;
  const metalMat = color === 'w' ? mats.antiqueBrass : mats.burnishedBronze;
  const feltMat = color === 'w' ? mats.feltGreen : mats.feltCrimson;

  const isSmall = type === 'p';
  const isLarge = type === 'q' || type === 'k';

  const felt = enableShadows(
    new THREE.Mesh(
      isSmall ? cache.feltPadSmall : isLarge ? cache.feltPadLarge : cache.feltPadMed,
      feltMat,
    ),
    false,
    true,
  );
  felt.position.y = 0.012;
  g.add(felt);

  const brassBase = enableShadows(
    new THREE.Mesh(
      isSmall ? cache.brassRingSmall : isLarge ? cache.brassRingLarge : cache.brassRingMed,
      metalMat,
    ),
  );
  g.add(brassBase);

  switch (type) {
    case 'p': {
      g.add(enableShadows(new THREE.Mesh(cache.pawnBody, bodyMat)));
      const collar = enableShadows(new THREE.Mesh(cache.collarTorusSmall, metalMat));
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.50;
      g.add(collar);
      const head = enableShadows(new THREE.Mesh(cache.pawnHead, bodyMat));
      head.position.y = 0.655;
      g.add(head);
      break;
    }
    case 'r': {
      g.add(enableShadows(new THREE.Mesh(cache.rookBody, bodyMat)));
      const collar = enableShadows(new THREE.Mesh(cache.collarTorusMed, metalMat));
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.65;
      g.add(collar);
      const cap = enableShadows(new THREE.Mesh(cache.rookCap, metalMat), false, true);
      cap.position.y = 0.735;
      g.add(cap);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const m = enableShadows(new THREE.Mesh(cache.rookMerlon, bodyMat));
        m.position.set(Math.cos(a) * 0.208, 0.845, Math.sin(a) * 0.208);
        m.rotation.y = -a + Math.PI / 2;
        g.add(m);
      }
      break;
    }
    case 'n': {
      g.add(enableShadows(new THREE.Mesh(cache.knightBase, bodyMat)));
      const collar = enableShadows(new THREE.Mesh(cache.collarTorusMed, metalMat));
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.34;
      collar.scale.setScalar(1.06);
      g.add(collar);
      const head = enableShadows(new THREE.Mesh(cache.knightHead, bodyMat));
      head.position.set(0, 0.345, 0.01);
      g.add(head);

      // Twin sculpted ears
      [-0.048, 0.048].forEach((ex) => {
        const ear = enableShadows(new THREE.Mesh(cache.knightEar, bodyMat));
        ear.position.set(ex, 0.99, 0.065);
        ear.rotation.x = -0.22;
        g.add(ear);
      });

      // Subtle gilded mane crest studs along the arched neck
      const manePositions: [number, number, number][] = [
        [0, 0.86, 0.16],
        [0, 0.74, 0.22],
        [0, 0.61, 0.24],
        [0, 0.48, 0.22],
      ];
      manePositions.forEach(([mx, my, mz], idx) => {
        const seg = enableShadows(new THREE.Mesh(cache.knightMane, metalMat));
        seg.position.set(mx, my, mz);
        seg.rotation.x = 0.35 + idx * 0.14;
        seg.scale.setScalar(0.9 - idx * 0.06);
        g.add(seg);
      });

      // Twin metallic eye studs
      [-0.095, 0.095].forEach((ex) => {
        const eye = new THREE.Mesh(cache.knightEye, metalMat);
        eye.position.set(ex, 0.81, -0.09);
        g.add(eye);
      });
      break;
    }
    case 'b': {
      g.add(enableShadows(new THREE.Mesh(cache.bishopBody, bodyMat)));
      const collar = enableShadows(new THREE.Mesh(cache.collarTorusMed, metalMat));
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.625;
      collar.scale.setScalar(0.94);
      g.add(collar);
      const slit = new THREE.Mesh(cache.bishopSlit, metalMat);
      slit.position.set(0.03, 0.89, 0.105);
      slit.rotation.set(0.18, 0.25, 0.62);
      g.add(slit);
      const finial = enableShadows(new THREE.Mesh(cache.bishopFinial, metalMat));
      finial.position.y = 1.08;
      g.add(finial);
      break;
    }
    case 'q': {
      g.add(enableShadows(new THREE.Mesh(cache.queenBody, bodyMat)));
      const collar = enableShadows(new THREE.Mesh(cache.collarTorusLarge, metalMat));
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.738;
      g.add(collar);
      const band = enableShadows(new THREE.Mesh(cache.collarTorusMed, metalMat));
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.99;
      band.scale.setScalar(1.24);
      g.add(band);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spike = enableShadows(new THREE.Mesh(cache.queenSpike, bodyMat));
        spike.position.set(Math.cos(a) * 0.228, 1.085, Math.sin(a) * 0.228);
        spike.rotation.z = -Math.cos(a) * 0.2;
        spike.rotation.x = Math.sin(a) * 0.2;
        g.add(spike);
        const pearl = enableShadows(new THREE.Mesh(cache.queenPearl, metalMat));
        pearl.position.set(Math.cos(a) * 0.238, 1.132, Math.sin(a) * 0.238);
        g.add(pearl);
      }
      const orb = enableShadows(new THREE.Mesh(cache.bishopFinial, metalMat));
      orb.position.y = 1.21;
      orb.scale.setScalar(0.88);
      g.add(orb);
      break;
    }
    case 'k': {
      g.add(enableShadows(new THREE.Mesh(cache.kingBody, bodyMat)));
      const collar = enableShadows(new THREE.Mesh(cache.collarTorusLarge, metalMat));
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.785;
      collar.scale.setScalar(1.04);
      g.add(collar);
      const enamelBand = new THREE.Mesh(
        cache.collarTorusMed,
        color === 'w' ? mats.enamelCrimson : mats.enamelIvory,
      );
      enamelBand.rotation.x = Math.PI / 2;
      enamelBand.position.y = 1.085;
      enamelBand.scale.setScalar(1.22);
      g.add(enamelBand);
      const crownRing = enableShadows(new THREE.Mesh(cache.collarTorusLarge, metalMat));
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.y = 1.12;
      crownRing.scale.setScalar(1.03);
      g.add(crownRing);
      const cross = enableShadows(new THREE.Mesh(cache.kingCross, metalMat));
      cross.position.y = 1.275;
      g.add(cross);
      break;
    }
  }

  return g;
}

const COIN_SPECS: Record<PieceType, { radius: number; height: number; tiers: number }> = {
  p: { radius: 0.34, height: 0.21, tiers: 1 },
  r: { radius: 0.365, height: 0.28, tiers: 2 },
  n: { radius: 0.365, height: 0.30, tiers: 2 },
  b: { radius: 0.365, height: 0.31, tiers: 2 },
  q: { radius: 0.39, height: 0.37, tiers: 3 },
  k: { radius: 0.41, height: 0.42, tiers: 3 },
};

export function buildCoinPiece(
  type: PieceType,
  color: PieceColor,
  mats: ChessMaterialLibrary,
  cache: PieceGeometryCache,
): THREE.Group {
  const g = new THREE.Group();
  const spec = COIN_SPECS[type];
  const rimMat = color === 'w' ? mats.coinGoldRim : mats.coinSilverRim;
  const accentMat = color === 'w' ? mats.antiqueBrass : mats.burnishedBronze;
  const faceMat = mats.coinFaces[`${color}_${type}`];
  const feltMat = color === 'w' ? mats.feltGreen : mats.feltCrimson;

  // 1. Matte felt base pad
  const padGeo = new THREE.CylinderGeometry(spec.radius * 0.96, spec.radius * 0.99, 0.022, 32);
  padGeo.userData.disposable = true;
  const pad = enableShadows(new THREE.Mesh(padGeo, feltMat), false, true);
  pad.position.y = 0.011;
  g.add(pad);

  // 2. Tiered antique reeded coin body
  const baseY = 0.022;
  const tierH = (spec.height - baseY) / spec.tiers;
  for (let i = 0; i < spec.tiers; i++) {
    const shrink = i * 0.018;
    const r = spec.radius - shrink;
    const cylGeo = new THREE.CylinderGeometry(r, r, tierH - 0.008, 36, 1, false);
    cylGeo.userData.disposable = true;
    const cyl = enableShadows(new THREE.Mesh(cylGeo, rimMat));
    cyl.position.y = baseY + i * tierH + (tierH - 0.008) / 2;
    g.add(cyl);

    if (i < spec.tiers - 1) {
      const grooveGeo = new THREE.CylinderGeometry(r - 0.022, r - 0.022, 0.012, 32);
      grooveGeo.userData.disposable = true;
      const groove = new THREE.Mesh(grooveGeo, accentMat);
      groove.position.y = baseY + (i + 1) * tierH - 0.002;
      g.add(groove);
    }
  }

  const topR = spec.radius - (spec.tiers - 1) * 0.018;
  const topY = spec.height;
  const scaleFactor = topR / spec.radius;

  // 3. Raised protective bezel torus
  const bezel = enableShadows(new THREE.Mesh(cache.coinRimBezel[type], accentMat));
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = topY + 0.002;
  bezel.scale.setScalar(scaleFactor);
  g.add(bezel);

  // 4. Embossed coin emblem face disc
  const disc = enableShadows(new THREE.Mesh(cache.coinTopDisc[type], faceMat), false, true);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = topY + 0.003;
  disc.scale.setScalar(scaleFactor);
  g.add(disc);

  // 5. Rank-specific heirloom rim ornamentation (so silhouette reads cleanly from all angles)
  if (type === 'r') {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const stud = enableShadows(new THREE.Mesh(cache.coinStud, accentMat));
      stud.position.set(Math.cos(a) * (topR - 0.012), topY + 0.024, Math.sin(a) * (topR - 0.012));
      g.add(stud);
    }
  } else if (type === 'q') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bead = enableShadows(new THREE.Mesh(cache.coinBead, accentMat));
      bead.position.set(Math.cos(a) * (topR - 0.012), topY + 0.026, Math.sin(a) * (topR - 0.012));
      g.add(bead);
    }
  } else if (type === 'k') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bead = enableShadows(new THREE.Mesh(cache.coinBead, accentMat));
      bead.position.set(Math.cos(a) * (topR - 0.012), topY + 0.028, Math.sin(a) * (topR - 0.012));
      g.add(bead);
    }
    const cross = enableShadows(new THREE.Mesh(cache.kingCross, accentMat));
    cross.position.set(0, topY + 0.01, -topR + 0.03);
    cross.scale.setScalar(0.82);
    g.add(cross);
  }

  return g;
}

export function createPieceMesh(
  type: PieceType,
  color: PieceColor,
  style: PieceStyle,
  mats: ChessMaterialLibrary,
  cache: PieceGeometryCache,
): THREE.Group {
  const root =
    style === 'staunton'
      ? buildStauntonPiece(type, color, mats, cache)
      : buildCoinPiece(type, color, mats, cache);

  // Face White pieces toward -Z (rank 8), Black pieces toward +Z (rank 1)
  root.rotation.y = color === 'w' ? 0 : Math.PI;
  root.userData = { pieceType: type, pieceColor: color, pieceStyle: style };
  return root;
}

export function disposePieceGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry.userData?.disposable) {
      obj.geometry.dispose();
    }
  });
}

export function createTossCoinMesh(mats: ChessMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const radius = 0.68;
  const thickness = 0.11;

  const rimGeo = new THREE.CylinderGeometry(radius, radius, thickness, 44);
  rimGeo.userData.disposable = true;
  const rim = enableShadows(new THREE.Mesh(rimGeo, mats.coinGoldRim));
  g.add(rim);

  const bezelGeo = new THREE.TorusGeometry(radius - 0.018, 0.024, 12, 44);
  bezelGeo.userData.disposable = true;
  const topBezel = new THREE.Mesh(bezelGeo, mats.antiqueBrass);
  topBezel.rotation.x = Math.PI / 2;
  topBezel.position.y = thickness / 2;
  g.add(topBezel);
  const botBezel = new THREE.Mesh(bezelGeo, mats.antiqueBrass);
  botBezel.rotation.x = Math.PI / 2;
  botBezel.position.y = -thickness / 2;
  g.add(botBezel);

  const discGeo = new THREE.CircleGeometry(radius - 0.025, 44);
  discGeo.userData.disposable = true;

  // Top face (+Y) = White / Gold King
  const topFace = new THREE.Mesh(discGeo, mats.coinFaces.w_k);
  topFace.rotation.x = -Math.PI / 2;
  topFace.position.y = thickness / 2 + 0.004;
  g.add(topFace);

  // Bottom face (-Y) = Black / Silver King
  const botFace = new THREE.Mesh(discGeo, mats.coinFaces.b_k);
  botFace.rotation.x = Math.PI / 2;
  botFace.position.y = -thickness / 2 - 0.004;
  g.add(botFace);

  g.visible = false;
  return g;
}
