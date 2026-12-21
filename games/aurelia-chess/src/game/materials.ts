import * as THREE from 'three';
import type { BoardTheme, PieceColor, PieceType } from '../types/chess';
import {
  createClockFaceTexture,
  createCoinFaceTextures,
  createContactShadowTexture,
  createFeltTexture,
  createMarbleTextures,
  createParticleTexture,
  createReededEdgeBump,
  createWoodTextures,
} from './textures';

export interface ChessMaterialLibrary {
  ivoryBody: THREE.MeshPhysicalMaterial;
  ebonyBody: THREE.MeshPhysicalMaterial;
  antiqueBrass: THREE.MeshPhysicalMaterial;
  burnishedBronze: THREE.MeshPhysicalMaterial;
  coinGoldRim: THREE.MeshPhysicalMaterial;
  coinSilverRim: THREE.MeshPhysicalMaterial;
  feltGreen: THREE.MeshStandardMaterial;
  feltCrimson: THREE.MeshStandardMaterial;
  enamelIvory: THREE.MeshStandardMaterial;
  enamelCrimson: THREE.MeshStandardMaterial;
  frameMahogany: THREE.MeshStandardMaterial;
  tableMahogany: THREE.MeshStandardMaterial;
  clockFace: THREE.MeshStandardMaterial;
  clockHand: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  particleTex: THREE.CanvasTexture;
  boardLight: Record<BoardTheme, THREE.MeshPhysicalMaterial>;
  boardDark: Record<BoardTheme, THREE.MeshPhysicalMaterial>;
  highlightSelected: THREE.MeshBasicMaterial;
  highlightLastMove: THREE.MeshBasicMaterial;
  highlightLegalDot: THREE.MeshBasicMaterial;
  highlightCaptureRing: THREE.MeshBasicMaterial;
  highlightCheck: THREE.MeshBasicMaterial;
  highlightHover: THREE.MeshBasicMaterial;
  coinFaces: Record<`${PieceColor}_${PieceType}`, THREE.MeshStandardMaterial>;
  coinRimBump: THREE.CanvasTexture;
  dispose: () => void;
}

export function createChessMaterials(maxAnisotropy: number): ChessMaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const maple = createWoodTextures('maple', maxAnisotropy);
  const walnut = createWoodTextures('walnut', maxAnisotropy);
  const mahoganyFrame = createWoodTextures('mahogany', maxAnisotropy, 2);
  const mahoganyTable = createWoodTextures('mahogany', maxAnisotropy, 6);
  const travertine = createMarbleTextures('travertine', maxAnisotropy);
  const verdigris = createMarbleTextures('verdigris', maxAnisotropy);
  const feltGreenTex = trackTex(createFeltTexture('#1c4234', maxAnisotropy));
  const feltCrimsonTex = trackTex(createFeltTexture('#522023', maxAnisotropy));
  const reededBump = trackTex(createReededEdgeBump(maxAnisotropy));
  const clockTex = trackTex(createClockFaceTexture(maxAnisotropy));
  const shadowTex = trackTex(createContactShadowTexture());
  const particleTex = trackTex(createParticleTexture());

  [maple, walnut, mahoganyFrame, mahoganyTable, travertine, verdigris].forEach((pair) => {
    trackTex(pair.map);
    trackTex(pair.bumpMap);
  });

  const ivoryBody = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeee0c4,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
      bumpMap: maple.bumpMap,
      bumpScale: 0.004,
    }),
  );

  const ebonyBody = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x332b26,
      roughness: 0.26,
      metalness: 0.08,
      clearcoat: 0.52,
      clearcoatRoughness: 0.19,
      bumpMap: walnut.bumpMap,
      bumpScale: 0.004,
    }),
  );

  const antiqueBrass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8ae5d,
      metalness: 0.9,
      roughness: 0.26,
      anisotropy: 0.65,
      anisotropyRotation: 0.4,
    }),
  );

  const burnishedBronze = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xa67c49,
      metalness: 0.88,
      roughness: 0.3,
      anisotropy: 0.55,
      anisotropyRotation: 0.4,
    }),
  );

  const coinGoldRim = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdcb25e,
      metalness: 0.93,
      roughness: 0.24,
      bumpMap: reededBump,
      bumpScale: 0.022,
    }),
  );

  const coinSilverRim = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x808792,
      metalness: 0.89,
      roughness: 0.3,
      bumpMap: reededBump,
      bumpScale: 0.022,
    }),
  );

  const feltGreen = trackMat(
    new THREE.MeshStandardMaterial({
      map: feltGreenTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const feltCrimson = trackMat(
    new THREE.MeshStandardMaterial({
      map: feltCrimsonTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const enamelIvory = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4ead6,
      roughness: 0.18,
      metalness: 0.05,
    }),
  );

  const enamelCrimson = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d2b24,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  const frameMahogany = trackMat(
    new THREE.MeshStandardMaterial({
      map: mahoganyFrame.map,
      bumpMap: mahoganyFrame.bumpMap,
      bumpScale: 0.012,
      roughness: 0.42,
      metalness: 0.05,
    }),
  );

  const tableMahogany = trackMat(
    new THREE.MeshStandardMaterial({
      map: mahoganyTable.map,
      bumpMap: mahoganyTable.bumpMap,
      bumpScale: 0.015,
      color: 0xbda898,
      roughness: 0.62,
      metalness: 0.04,
    }),
  );

  const clockFace = trackMat(
    new THREE.MeshStandardMaterial({
      map: clockTex,
      roughness: 0.32,
      metalness: 0.02,
    }),
  );

  const clockHand = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1410,
      roughness: 0.25,
      metalness: 0.7,
    }),
  );

  const contactShadow = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );

  const boardLight: Record<BoardTheme, THREE.MeshPhysicalMaterial> = {
    walnut: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: maple.map,
        bumpMap: maple.bumpMap,
        bumpScale: 0.008,
        roughness: 0.34,
        metalness: 0.02,
        clearcoat: 0.32,
        clearcoatRoughness: 0.24,
      }),
    ),
    marble: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: travertine.map,
        bumpMap: travertine.bumpMap,
        bumpScale: 0.006,
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.45,
        clearcoatRoughness: 0.16,
      }),
    ),
  };

  const boardDark: Record<BoardTheme, THREE.MeshPhysicalMaterial> = {
    walnut: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: walnut.map,
        bumpMap: walnut.bumpMap,
        bumpScale: 0.008,
        roughness: 0.36,
        metalness: 0.03,
        clearcoat: 0.32,
        clearcoatRoughness: 0.24,
      }),
    ),
    marble: trackMat(
      new THREE.MeshPhysicalMaterial({
        map: verdigris.map,
        bumpMap: verdigris.bumpMap,
        bumpScale: 0.006,
        roughness: 0.24,
        metalness: 0.05,
        clearcoat: 0.45,
        clearcoatRoughness: 0.16,
      }),
    ),
  };

  const makeOverlayMat = (color: number, opacity: number) =>
    trackMat(
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );

  const highlightSelected = makeOverlayMat(0xe5b95c, 0.56);
  const highlightLastMove = makeOverlayMat(0xd4a448, 0.3);
  const highlightLegalDot = makeOverlayMat(0x2d6b52, 0.72);
  const highlightCaptureRing = makeOverlayMat(0xc84337, 0.82);
  const highlightCheck = makeOverlayMat(0xd4382c, 0.65);
  const highlightHover = makeOverlayMat(0xf4d998, 0.22);

  const coinFaces = {} as Record<`${PieceColor}_${PieceType}`, THREE.MeshStandardMaterial>;
  const colors: PieceColor[] = ['w', 'b'];
  const types: PieceType[] = ['p', 'n', 'b', 'r', 'q', 'k'];
  for (const c of colors) {
    for (const t of types) {
      const pair = createCoinFaceTextures(t, c, maxAnisotropy);
      trackTex(pair.map);
      trackTex(pair.bumpMap);
      coinFaces[`${c}_${t}`] = trackMat(
        new THREE.MeshStandardMaterial({
          map: pair.map,
          bumpMap: pair.bumpMap,
          bumpScale: 0.036,
          metalness: c === 'w' ? 0.84 : 0.8,
          roughness: c === 'w' ? 0.3 : 0.34,
        }),
      );
    }
  }

  return {
    ivoryBody,
    ebonyBody,
    antiqueBrass,
    burnishedBronze,
    coinGoldRim,
    coinSilverRim,
    feltGreen,
    feltCrimson,
    enamelIvory,
    enamelCrimson,
    frameMahogany,
    tableMahogany,
    clockFace,
    clockHand,
    contactShadow,
    particleTex,
    boardLight,
    boardDark,
    highlightSelected,
    highlightLastMove,
    highlightLegalDot,
    highlightCaptureRing,
    highlightCheck,
    highlightHover,
    coinFaces,
    coinRimBump: reededBump,
    dispose: () => {
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
