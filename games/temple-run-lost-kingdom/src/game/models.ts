import * as THREE from 'three';
import {
  CharacterCostume,
  CharacterDefinition,
  HumanPursuerState,
  KingdomDefinition,
} from './types';

// Shared radial ground contact shadow texture (zero external assets)
let cachedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  cachedShadowTex = new THREE.CanvasTexture(c);
  cachedShadowTex.colorSpace = THREE.SRGBColorSpace;
  return cachedShadowTex;
}

function makeContactShadow(radius = 0.48): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  return mesh;
}

// Procedural scrolling waterfall canvas texture for Stage 2 Forbidden Temple
export function createWaterfallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#0f766e');
  grad.addColorStop(0.22, '#2dd4bf');
  grad.addColorStop(0.5, '#99f6e4');
  grad.addColorStop(0.78, '#2dd4bf');
  grad.addColorStop(1, '#0f766e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Vertical foam streaks
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 512;
    const h = 40 + Math.random() * 140;
    const w = 2 + Math.random() * 6;
    ctx.fillStyle =
      Math.random() > 0.35 ? 'rgba(240, 253, 250, 0.52)' : 'rgba(13, 148, 136, 0.38)';
    ctx.fillRect(x, y, w, h);
    if (y + h > 512) {
      ctx.fillRect(x, y - 512, w, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Procedural Stone/Tile CanvasTexture generator with SRGBColorSpace & anisotropy
export function createStoneTrackTexture(
  baseColorHex: number,
  trimColorHex: number,
  accentHex: number,
  maxAnisotropy: number,
  style: 'stone' | 'sand' | 'obsidian' | 'cloud' | 'water' | 'snow'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(baseColorHex);
  const trimColor = new THREE.Color(trimColorHex);
  const accentColor = new THREE.Color(accentHex);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, 512, 512);

  // Richer weathered surface variation & micro-grain
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const size = 1 + Math.random() * 3.5;
    ctx.fillStyle = Math.random() > 0.48 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, size, size);
  }

  // Individual flagstone tint blocks for depth
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    for (let col = 0; col < 3; col++) {
      const offset = (row % 2) * 32;
      const x = col * 170 + (offset % 40) * 0.25;
      const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
      ctx.fillStyle = shade;
      ctx.fillRect(x + 4, y + 4, 160, 56);
    }
  }

  // Three-lane stone causeway dividers
  const laneX = [170, 342];
  ctx.strokeStyle = `#${trimColor.getHexString()}`;
  ctx.lineWidth = 6;
  for (const lx of laneX) {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, 512);
    ctx.stroke();
  }

  // Cross masonry block seams
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.lineWidth = 4;
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();

    for (let col = 0; col < 3; col++) {
      const offset = (row % 2) * 40;
      const x = col * 170 + 85 + (offset % 60);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }

  // Style-specific organic weathering
  if (style === 'stone') {
    // Mossy stone seams and subtle hairline cracks
    for (let i = 0; i < 28; i++) {
      const mx = Math.random() * 512;
      const my = Math.random() * 512;
      ctx.fillStyle =
        mx < 85 || mx > 425 ? 'rgba(22, 101, 52, 0.32)' : 'rgba(22, 101, 52, 0.12)';
      ctx.beginPath();
      ctx.ellipse(mx, my, 8 + Math.random() * 16, 4 + Math.random() * 10, Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'sand') {
    ctx.strokeStyle = 'rgba(255, 237, 179, 0.18)';
    ctx.lineWidth = 2;
    for (let y = 16; y < 512; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y - 8, 342, y + 8, 512, y);
      ctx.stroke();
    }
  } else if (style === 'obsidian') {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.32)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(74, 0);
    ctx.lineTo(122, 230);
    ctx.lineTo(88, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(410, 0);
    ctx.lineTo(382, 290);
    ctx.lineTo(426, 512);
    ctx.stroke();
  } else if (style === 'snow') {
    ctx.strokeStyle = 'rgba(219, 234, 254, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const sx = Math.random() * 512;
      const sy = Math.random() * 512;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 90, sy + Math.random() * 70);
      ctx.stroke();
    }
  } else if (style === 'water') {
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.2)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 512, 16 + Math.random() * 24, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Edge temple borders with carved runes
  ctx.fillStyle = `#${trimColor.getHexString()}`;
  ctx.fillRect(0, 0, 26, 512);
  ctx.fillRect(486, 0, 26, 512);

  ctx.fillStyle = `rgba(${Math.round(accentColor.r * 255)}, ${Math.round(accentColor.g * 255)}, ${Math.round(accentColor.b * 255)}, 0.45)`;
  for (let i = 16; i < 512; i += 64) {
    ctx.fillRect(8, i, 10, 24);
    ctx.fillRect(494, i, 10, 24);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

interface HumanJoints {
  root: THREE.Group;
  bodyGroup: THREE.Group; // pelvis/waist root at ~0.92m
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  contactShadow: THREE.Mesh;
}

export interface ExplorerRig extends HumanJoints {
  cloak: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  magnetRing: THREE.Mesh;
  boostAura: THREE.Mesh;
}

export type ExplorerAnimState =
  | 'idle'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'double_jump'
  | 'fall'
  | 'land'
  | 'slide'
  | 'roll'
  | 'turn_left'
  | 'turn_right'
  | 'wall_run_left'
  | 'wall_run_right'
  | 'rope_swing'
  | 'zipline'
  | 'climb'
  | 'stumble'
  | 'caught';

function buildHumanFacialFeatures(
  headGroup: THREE.Group,
  skinMat: THREE.MeshStandardMaterial,
  hairMat: THREE.MeshStandardMaterial,
  hasStubble = false
) {
  // Sculpted cranium (~0.21m wide, 0.24m tall — realistic adult human head proportion)
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14), skinMat);
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Jaw / chin shape
  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.08, 10), skinMat);
  jaw.position.set(0, -0.08, -0.025);
  jaw.scale.set(1.0, 1.0, 0.95);
  headGroup.add(jaw);

  if (hasStubble) {
    const beardMat = new THREE.MeshStandardMaterial({
      color: hairMat.color.clone().multiplyScalar(0.85),
      roughness: 0.9,
    });
    const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.06, 10), beardMat);
    beard.position.set(0, -0.088, -0.032);
    beard.scale.set(1.02, 0.9, 0.98);
    headGroup.add(beard);
  }

  // Ears
  const earGeo = new THREE.SphereGeometry(0.028, 8, 8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.11, -0.01, 0.01);
  earL.scale.set(0.45, 1.0, 0.75);
  const earR = earL.clone();
  earR.position.x = 0.11;
  headGroup.add(earL, earR);

  // Nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.052, 6), skinMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, -0.012, -0.125);
  headGroup.add(nose);

  // Eyes (sclera + iris)
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15 });
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), scleraMat);
    sclera.scale.set(1.1, 0.75, 0.55);
    sclera.position.set(side * 0.04, 0.02, -0.105);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), irisMat);
    iris.position.set(side * 0.04, 0.02, -0.115);
    headGroup.add(sclera, iris);

    // Eyebrows
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.01, 0.014), hairMat);
    brow.position.set(side * 0.042, 0.046, -0.106);
    brow.rotation.z = side * -0.08;
    headGroup.add(brow);
  }

  // Subtle mouth
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x7c4338, roughness: 0.65 });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.009, 0.012), mouthMat);
  mouth.position.set(0, -0.055, -0.108);
  headGroup.add(mouth);

  // Natural back & side hair cap
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairBack.position.set(0, 0.016, 0.014);
  hairBack.rotation.x = 0.25;
  headGroup.add(hairBack);
}

// Shared helper to construct articulated realistic human limbs (~1.80m total height)
function makeArticulatedArm(
  torsoGroup: THREE.Group,
  side: -1 | 1,
  sleeveMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial,
  cuffMat: THREE.MeshStandardMaterial
): { arm: THREE.Group; elbow: THREE.Group } {
  const arm = new THREE.Group();
  // Shoulder pivot sits at torso top width (~0.23m from center)
  arm.position.set(side * 0.245, 0.44, 0);

  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), sleeveMat);
  shoulderCap.castShadow = true;
  arm.add(shoulderCap);

  const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.28, 10), sleeveMat);
  upperArm.position.y = -0.14;
  upperArm.castShadow = true;
  arm.add(upperArm);

  const elbow = new THREE.Group();
  elbow.position.y = -0.28;
  arm.add(elbow);

  const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), sleeveMat);
  elbow.add(elbowJoint);

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 0.25, 10), skinMat);
  forearm.position.y = -0.125;
  forearm.castShadow = true;
  elbow.add(forearm);

  const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.11, 10), cuffMat);
  bracer.position.y = -0.14;
  elbow.add(bracer);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
  hand.scale.set(0.82, 1.12, 0.68);
  hand.position.y = -0.27;
  elbow.add(hand);

  torsoGroup.add(arm);
  return { arm, elbow };
}

function makeArticulatedLeg(
  bodyGroup: THREE.Group,
  side: -1 | 1,
  pantsMat: THREE.MeshStandardMaterial,
  bootMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial
): { leg: THREE.Group; knee: THREE.Group } {
  const leg = new THREE.Group();
  leg.position.set(side * 0.11, -0.04, 0);

  const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), pantsMat);
  leg.add(hipCap);

  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.068, 0.42, 10), pantsMat);
  thigh.position.y = -0.21;
  thigh.castShadow = true;
  leg.add(thigh);

  const knee = new THREE.Group();
  knee.position.y = -0.42;
  leg.add(knee);

  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), pantsMat);
  knee.add(kneeCap);

  const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.34, 10), pantsMat);
  shin.position.y = -0.17;
  shin.castShadow = true;
  knee.add(shin);

  const bootTop = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.06, 0.05, 10), trimMat);
  bootTop.position.y = -0.22;
  knee.add(bootTop);

  const bootAnkle = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.055, 0.16, 10), bootMat);
  bootAnkle.position.y = -0.32;
  bootAnkle.castShadow = true;
  knee.add(bootAnkle);

  // Foot / boot toe pointing forward (-Z)
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.24), bootMat);
  foot.position.set(0, -0.42, -0.055);
  foot.castShadow = true;
  knee.add(foot);

  bodyGroup.add(leg);
  return { leg, knee };
}

// Upgraded realistic ~1.80m human Explorer rig with articulated elbows, knees, face, and contact shadow
export function buildExplorerMesh(
  character: CharacterDefinition,
  costume: CharacterCostume
): ExplorerRig {
  const root = new THREE.Group();

  const contactShadow = makeContactShadow(0.46);
  root.add(contactShadow);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.92; // exact hip height above ground
  root.add(bodyGroup);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: costume.primaryHex,
    roughness: 0.68,
    metalness: 0.1,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: costume.secondaryHex,
    roughness: 0.82,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: costume.accentHex,
    roughness: 0.32,
    metalness: 0.7,
    emissive: costume.accentHex,
    emissiveIntensity: 0.12,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: costume.skinHex,
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x2a1d14,
    roughness: 0.85,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1f1916,
    roughness: 0.55,
    metalness: 0.12,
  });

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.18, 12), secondaryMat);
  pelvis.scale.set(1.12, 1.0, 0.72);
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  // Utility belt & brass buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.065, 12), bootMat);
  belt.scale.set(1.12, 1.0, 0.74);
  belt.position.y = 0.08;
  bodyGroup.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.058, 0.03), accentMat);
  buckle.position.set(0, 0.08, -0.13);
  bodyGroup.add(buckle);

  // Torso group pivoted at waist
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.09;
  bodyGroup.add(torsoGroup);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.155, 0.48, 12), primaryMat);
  torso.scale.set(1.16, 1.0, 0.68);
  torso.position.y = 0.25;
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Cross-body explorer strap
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.52, 0.29), bootMat);
  strap.position.set(0, 0.26, 0);
  strap.rotation.z = 0.52;
  torsoGroup.add(strap);

  // Leather expedition backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.15), secondaryMat);
  pack.position.set(0, 0.26, 0.18);
  pack.castShadow = true;
  torsoGroup.add(pack);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.32, 10), accentMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.46, 0.17);
  torsoGroup.add(bedroll);

  // Flowing scarf / cloak trailing behind neck
  const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.46, 0.03), accentMat);
  cloak.position.set(0, 0.28, 0.26);
  cloak.rotation.x = 0.22;
  torsoGroup.add(cloak);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.1, 10), skinMat);
  neck.position.set(0, 0.51, 0);
  torsoGroup.add(neck);

  // Realistic Head + Facial Features + Headgear
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.66, 0);
  torsoGroup.add(headGroup);

  buildHumanFacialFeatures(headGroup, skinMat, hairMat, false);

  if (character.headgear === 'fedora') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.022, 18), primaryMat);
    brim.position.y = 0.08;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.12, 14), primaryMat);
    crown.position.y = 0.145;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.136, 0.028, 14), accentMat);
    band.position.y = 0.1;
    headGroup.add(brim, crown, band);
  } else if (character.headgear === 'hood') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.148, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), primaryMat);
    hood.position.set(0, 0.02, 0.02);
    hood.rotation.x = 0.35;
    headGroup.add(hood);
  } else if (character.headgear === 'turban') {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.058, 10, 16), secondaryMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = 0.08;
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), accentMat);
    jewel.position.set(0, 0.1, -0.13);
    headGroup.add(wrap, jewel);
  } else if (character.headgear === 'helm') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), secondaryMat);
    helm.position.y = 0.02;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.09, 0.24), accentMat);
    crest.position.set(0, 0.14, 0.01);
    headGroup.add(helm, crest);
  } else {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.118, 0.065, 8), accentMat);
    crown.position.y = 0.115;
    headGroup.add(crown);
  }

  // Articulated Arms & Legs
  const leftArmSet = makeArticulatedArm(torsoGroup, -1, primaryMat, skinMat, accentMat);
  const rightArmSet = makeArticulatedArm(torsoGroup, 1, primaryMat, skinMat, accentMat);
  const leftLegSet = makeArticulatedLeg(bodyGroup, -1, secondaryMat, bootMat, accentMat);
  const rightLegSet = makeArticulatedLeg(bodyGroup, 1, secondaryMat, bootMat, accentMat);

  // Power-up Auras
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.26,
      wireframe: true,
    })
  );
  shieldMesh.position.y = 0.12;
  shieldMesh.visible = false;
  bodyGroup.add(shieldMesh);

  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.038, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.75,
    })
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.y = -0.05;
  magnetRing.visible = false;
  bodyGroup.add(magnetRing);

  const boostAura = new THREE.Mesh(
    new THREE.ConeGeometry(0.62, 1.7, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    })
  );
  boostAura.rotation.x = Math.PI / 2;
  boostAura.position.set(0, 0.2, 0.6);
  boostAura.visible = false;
  bodyGroup.add(boostAura);

  return {
    root,
    bodyGroup,
    torsoGroup,
    headGroup,
    leftArm: leftArmSet.arm,
    leftElbow: leftArmSet.elbow,
    rightArm: rightArmSet.arm,
    rightElbow: rightArmSet.elbow,
    leftLeg: leftLegSet.leg,
    leftKnee: leftLegSet.knee,
    rightLeg: rightLegSet.leg,
    rightKnee: rightLegSet.knee,
    contactShadow,
    cloak,
    shieldMesh,
    magnetRing,
    boostAura,
  };
}

export function updateExplorerPose(
  rig: ExplorerRig,
  state: ExplorerAnimState,
  animTime: number,
  speedFactor: number,
  heightAboveGround = 0
) {
  const isSprint = state === 'sprint';
  const runFreq = (isSprint ? 15 : 11.5) + speedFactor * 4;
  const swing = Math.sin(animTime * runFreq);
  const swingOpp = -swing;

  // Dynamic contact shadow shrinks & fades with jump height
  const sScale = Math.max(0.45, 1 - heightAboveGround * 0.14);
  rig.contactShadow.scale.set(sScale, sScale, 1);
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
    0.18,
    0.78 - heightAboveGround * 0.16
  );
  rig.contactShadow.position.y = -heightAboveGround + 0.025;

  // Reset base transforms smoothly
  rig.bodyGroup.rotation.set(0, 0, 0);
  rig.bodyGroup.position.set(0, 0.92, 0);
  rig.torsoGroup.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftElbow.rotation.set(-0.2, 0, 0);
  rig.rightElbow.rotation.set(-0.2, 0, 0);
  rig.leftKnee.rotation.set(0.05, 0, 0);
  rig.rightKnee.rotation.set(0.05, 0, 0);

  if (state === 'idle') {
    const breath = Math.sin(animTime * 2.2);
    rig.bodyGroup.position.y = 0.92 + breath * 0.015;
    rig.torsoGroup.rotation.x = 0.03 + breath * 0.02;
    rig.headGroup.rotation.y = Math.sin(animTime * 0.9) * 0.12;
    rig.leftArm.rotation.set(0.08, 0, 0.08);
    rig.rightArm.rotation.set(-0.08, 0, -0.08);
    rig.leftElbow.rotation.x = -0.35;
    rig.rightElbow.rotation.x = -0.35;
    rig.leftLeg.rotation.set(0.02, 0, 0.03);
    rig.rightLeg.rotation.set(-0.02, 0, -0.03);
    rig.cloak.rotation.x = 0.12 + Math.sin(animTime * 2.8) * 0.05;
    return;
  }

  if (state === 'caught') {
    rig.bodyGroup.position.y = 0.84;
    rig.torsoGroup.rotation.x = -0.25;
    rig.headGroup.rotation.x = 0.28;
    rig.leftArm.rotation.set(-0.9, 0, 0.45);
    rig.rightArm.rotation.set(-0.9, 0, -0.45);
    rig.leftLeg.rotation.set(0.25, 0, 0.06);
    rig.rightLeg.rotation.set(-0.22, 0, -0.06);
    rig.leftKnee.rotation.x = 0.35;
    rig.rightKnee.rotation.x = 0.25;
    return;
  }

  if (state === 'roll') {
    rig.bodyGroup.position.y = 0.56;
    rig.bodyGroup.rotation.x = animTime * 16;
    rig.torsoGroup.rotation.x = 0.55;
    rig.leftArm.rotation.set(-1.1, 0, 0.15);
    rig.rightArm.rotation.set(-1.1, 0, -0.15);
    rig.leftElbow.rotation.x = -1.4;
    rig.rightElbow.rotation.x = -1.4;
    rig.leftLeg.rotation.set(-1.25, 0, 0);
    rig.rightLeg.rotation.set(-1.25, 0, 0);
    rig.leftKnee.rotation.x = 1.65;
    rig.rightKnee.rotation.x = 1.65;
    rig.cloak.rotation.x = 0.8;
    return;
  }

  if (state === 'slide') {
    rig.bodyGroup.position.y = 0.38;
    rig.bodyGroup.rotation.x = -1.08;
    rig.headGroup.rotation.x = 0.65;
    rig.leftArm.rotation.set(0.75, 0, 0.35);
    rig.rightArm.rotation.set(0.55, 0, -0.45);
    rig.leftLeg.rotation.set(0.18, 0, 0);
    rig.rightLeg.rotation.set(-0.35, 0, 0);
    rig.leftKnee.rotation.x = 0.08;
    rig.rightKnee.rotation.x = 0.95;
    rig.cloak.rotation.x = 0.72;
    return;
  }

  if (state === 'land') {
    // Athletic impact absorption crouch
    rig.bodyGroup.position.y = 0.76;
    rig.torsoGroup.rotation.x = 0.32;
    rig.leftArm.rotation.set(0.25, 0, 0.38);
    rig.rightArm.rotation.set(0.25, 0, -0.38);
    rig.leftElbow.rotation.x = -0.8;
    rig.rightElbow.rotation.x = -0.8;
    rig.leftLeg.rotation.set(-0.55, 0, 0.05);
    rig.rightLeg.rotation.set(-0.48, 0, -0.05);
    rig.leftKnee.rotation.x = 0.95;
    rig.rightKnee.rotation.x = 0.92;
    return;
  }

  if (state === 'fall') {
    rig.bodyGroup.rotation.x = -0.08;
    rig.torsoGroup.rotation.x = 0.14;
    rig.leftArm.rotation.set(-1.35 + Math.sin(animTime * 9) * 0.25, 0, 0.48);
    rig.rightArm.rotation.set(-1.35 - Math.sin(animTime * 9) * 0.25, 0, -0.48);
    rig.leftElbow.rotation.x = -0.45;
    rig.rightElbow.rotation.x = -0.45;
    rig.leftLeg.rotation.set(0.28, 0, 0.06);
    rig.rightLeg.rotation.set(-0.38, 0, -0.06);
    rig.leftKnee.rotation.x = 0.45;
    rig.rightKnee.rotation.x = 0.65;
    rig.cloak.rotation.x = 0.75;
    return;
  }

  if (state === 'jump' || state === 'double_jump') {
    rig.bodyGroup.rotation.x = state === 'double_jump' ? animTime * 14 : -0.14;
    rig.torsoGroup.rotation.x = state === 'double_jump' ? 0.35 : 0.12;
    rig.leftArm.rotation.set(-1.95, 0, 0.22);
    rig.rightArm.rotation.set(-1.65, 0, -0.22);
    rig.leftElbow.rotation.x = -0.65;
    rig.rightElbow.rotation.x = -0.55;
    rig.leftLeg.rotation.set(0.52, 0, 0);
    rig.rightLeg.rotation.set(-0.62, 0, 0);
    rig.leftKnee.rotation.x = 0.42;
    rig.rightKnee.rotation.x = 1.05;
    rig.cloak.rotation.x = 0.62;
    return;
  }

  if (state === 'turn_left' || state === 'turn_right') {
    const dir = state === 'turn_left' ? 1 : -1;
    rig.bodyGroup.position.y = 0.88 + Math.abs(swing) * 0.06;
    rig.bodyGroup.rotation.z = dir * 0.32;
    rig.torsoGroup.rotation.x = 0.22;
    rig.torsoGroup.rotation.y = dir * 0.22;
    rig.headGroup.rotation.y = dir * 0.28;
    rig.leftArm.rotation.set(swing * 0.9, 0, 0.25);
    rig.rightArm.rotation.set(swingOpp * 0.9, 0, -0.25);
    rig.leftElbow.rotation.x = -1.1;
    rig.rightElbow.rotation.x = -1.1;
    rig.leftLeg.rotation.set(swingOpp * 0.95, 0, 0);
    rig.rightLeg.rotation.set(swing * 0.95, 0, 0);
    rig.leftKnee.rotation.x = Math.max(0.1, swing * 0.95);
    rig.rightKnee.rotation.x = Math.max(0.1, swingOpp * 0.95);
    return;
  }

  if (state === 'wall_run_left' || state === 'wall_run_right') {
    const dir = state === 'wall_run_left' ? 1 : -1;
    rig.bodyGroup.rotation.z = dir * 0.48;
    rig.torsoGroup.rotation.x = 0.16;
    rig.leftArm.rotation.set(swing * 0.9, 0, 0.2);
    rig.rightArm.rotation.set(swingOpp * 0.9, 0, -0.2);
    rig.leftElbow.rotation.x = -1.0;
    rig.rightElbow.rotation.x = -1.0;
    rig.leftLeg.rotation.set(swingOpp * 1.05, 0, 0);
    rig.rightLeg.rotation.set(swing * 1.05, 0, 0);
    rig.leftKnee.rotation.x = Math.max(0.08, swing * 0.95);
    rig.rightKnee.rotation.x = Math.max(0.08, swingOpp * 0.95);
    return;
  }

  if (state === 'rope_swing' || state === 'zipline') {
    rig.bodyGroup.rotation.x = 0.18;
    rig.leftArm.rotation.set(-2.85, 0, 0.14);
    rig.rightArm.rotation.set(-2.85, 0, -0.14);
    rig.leftElbow.rotation.x = -0.35;
    rig.rightElbow.rotation.x = -0.35;
    rig.leftLeg.rotation.set(0.32 + Math.sin(animTime * 4) * 0.14, 0, 0);
    rig.rightLeg.rotation.set(0.1 + Math.sin(animTime * 4) * 0.14, 0, 0);
    rig.leftKnee.rotation.x = 0.5;
    rig.rightKnee.rotation.x = 0.4;
    return;
  }

  if (state === 'climb') {
    rig.torsoGroup.rotation.x = 0.18;
    rig.leftArm.rotation.set(-1.55 + swing * 0.85, 0, 0.15);
    rig.rightArm.rotation.set(-1.55 - swing * 0.85, 0, -0.15);
    rig.leftElbow.rotation.x = -0.7;
    rig.rightElbow.rotation.x = -0.7;
    rig.leftLeg.rotation.set(swingOpp * 0.72, 0, 0);
    rig.rightLeg.rotation.set(swing * 0.72, 0, 0);
    rig.leftKnee.rotation.x = 0.6;
    rig.rightKnee.rotation.x = 0.6;
    return;
  }

  // Smooth Athletic Running / Sprinting / Stumble
  const strideAmp = isSprint ? 1.18 : 0.98;
  const armAmp = isSprint ? 1.15 : 0.9;
  rig.bodyGroup.position.y = 0.92 + Math.abs(swing) * (isSprint ? 0.085 : 0.065);
  rig.torsoGroup.rotation.x = state === 'stumble' ? 0.34 : isSprint ? 0.26 : 0.16;
  rig.torsoGroup.rotation.y = swing * 0.12;
  rig.bodyGroup.rotation.z = state === 'stumble' ? Math.sin(animTime * 20) * 0.22 : -swing * 0.04;
  rig.headGroup.rotation.y = -swing * 0.08;

  rig.leftArm.rotation.set(swing * armAmp, 0, 0.1);
  rig.rightArm.rotation.set(swingOpp * armAmp, 0, -0.1);
  rig.leftElbow.rotation.x = -1.15 - Math.max(0, swing) * 0.35;
  rig.rightElbow.rotation.x = -1.15 - Math.max(0, swingOpp) * 0.35;

  rig.leftLeg.rotation.set(swingOpp * strideAmp, 0, 0);
  rig.rightLeg.rotation.set(swing * strideAmp, 0, 0);
  rig.leftKnee.rotation.x = Math.max(0.08, swing * 1.15);
  rig.rightKnee.rotation.x = Math.max(0.08, swingOpp * 1.15);
  rig.cloak.rotation.x = (isSprint ? 0.56 : 0.34) + Math.sin(animTime * 15) * 0.15;
}

/* ==================== HUMAN PURSUER (REPLACES GIANT MONSTER) ==================== */
export interface PursuerRig extends HumanJoints {
  baton: THREE.Object3D;
}

const OUTFIT_COLORS: Record<
  KingdomDefinition['pursuerOutfit'],
  { tunic: number; trousers: number; accent: number; skin: number; hair: number; helmet: boolean }
> = {
  guard: { tunic: 0x5b3a29, trousers: 0x2f2924, accent: 0xc2934b, skin: 0xc99672, hair: 0x1f1916, helmet: true },
  warden: { tunic: 0x284742, trousers: 0x1f2625, accent: 0xd4a24e, skin: 0xb9825c, hair: 0x181412, helmet: true },
  dune: { tunic: 0xa17642, trousers: 0x3b2c1d, accent: 0xeab308, skin: 0xb27951, hair: 0x1a1511, helmet: false },
  hunter: { tunic: 0x3d2424, trousers: 0x1e1919, accent: 0xd97706, skin: 0xc58d68, hair: 0x291a12, helmet: false },
  sky: { tunic: 0x334155, trousers: 0x1e293b, accent: 0x38bdf8, skin: 0xd8ab8a, hair: 0x3b2b1e, helmet: true },
  ranger: { tunic: 0x2c4257, trousers: 0x1d2733, accent: 0x93c5fd, skin: 0xe0b699, hair: 0x423020, helmet: false },
  reef: { tunic: 0x1e4a56, trousers: 0x132b34, accent: 0x22d3ee, skin: 0xc18a66, hair: 0x181a1f, helmet: true },
};

// Realistic 1.82m adult human Temple Guard / Adventure Pursuer (ZERO monster features)
export function buildPursuerMesh(
  outfit: KingdomDefinition['pursuerOutfit'] = 'guard'
): PursuerRig {
  const palette = OUTFIT_COLORS[outfit] || OUTFIT_COLORS.guard;
  const root = new THREE.Group();

  const contactShadow = makeContactShadow(0.46);
  root.add(contactShadow);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.93; // ~1.82m total human height (slightly taller than 1.80m explorer)
  root.add(bodyGroup);

  const tunicMat = new THREE.MeshStandardMaterial({
    color: palette.tunic,
    roughness: 0.72,
    metalness: 0.08,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: palette.trousers,
    roughness: 0.85,
    metalness: 0.04,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x2a1f18,
    roughness: 0.62,
    metalness: 0.14,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: palette.accent,
    roughness: 0.36,
    metalness: 0.72,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: palette.skin,
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: palette.hair,
    roughness: 0.88,
  });

  // Pelvis & Belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.155, 0.18, 12), trouserMat);
  pelvis.scale.set(1.12, 1.0, 0.74);
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.07, 12), leatherMat);
  belt.scale.set(1.12, 1.0, 0.75);
  belt.position.y = 0.08;
  bodyGroup.add(belt);
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.07), leatherMat);
  pouch.position.set(0.17, 0.04, 0.02);
  bodyGroup.add(pouch);

  // Torso (realistic athletic adult male guard proportions)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.09;
  bodyGroup.add(torsoGroup);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.16, 0.5, 12), tunicMat);
  torso.scale.set(1.16, 1.0, 0.7);
  torso.position.y = 0.26;
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Leather chest vest & bronze shoulder trim
  const chestVest = new THREE.Mesh(new THREE.CylinderGeometry(0.208, 0.168, 0.28, 12), leatherMat);
  chestVest.scale.set(1.16, 1.0, 0.72);
  chestVest.position.y = 0.31;
  torsoGroup.add(chestVest);

  const baldric = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.52, 0.3), bronzeMat);
  baldric.position.set(0, 0.26, 0);
  baldric.rotation.z = -0.5;
  torsoGroup.add(baldric);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.1, 10), skinMat);
  neck.position.set(0, 0.52, 0);
  torsoGroup.add(neck);

  // Realistic human head with facial features & short guard hair/cap
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.67, 0);
  torsoGroup.add(headGroup);

  buildHumanFacialFeatures(headGroup, skinMat, hairMat, true);

  if (palette.helmet) {
    // Grounded historic leather/bronze temple guard cap (human proportions, no horns)
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      bronzeMat
    );
    cap.position.set(0, 0.025, 0.005);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.026, 16), leatherMat);
    rim.position.set(0, 0.062, 0);
    headGroup.add(cap, rim);
  } else {
    // Adventure head wrap / scarf headband
    const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.126, 0.042, 16), bronzeMat);
    headband.position.set(0, 0.055, 0);
    headGroup.add(headband);
  }

  // Articulated Arms & Legs
  const leftArmSet = makeArticulatedArm(torsoGroup, -1, tunicMat, skinMat, leatherMat);
  const rightArmSet = makeArticulatedArm(torsoGroup, 1, tunicMat, skinMat, leatherMat);
  const leftLegSet = makeArticulatedLeg(bodyGroup, -1, trouserMat, leatherMat, bronzeMat);
  const rightLegSet = makeArticulatedLeg(bodyGroup, 1, trouserMat, leatherMat, bronzeMat);

  // Human Temple Guard baton / explorer stick held naturally in right hand
  const batonGroup = new THREE.Group();
  batonGroup.position.set(0, -0.27, -0.05);
  batonGroup.rotation.x = Math.PI / 2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 8), leatherMat);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.1, 8), bronzeMat);
  tip.position.y = -0.25;
  batonGroup.add(shaft, tip);
  rightArmSet.elbow.add(batonGroup);

  return {
    root,
    bodyGroup,
    torsoGroup,
    headGroup,
    leftArm: leftArmSet.arm,
    leftElbow: leftArmSet.elbow,
    rightArm: rightArmSet.arm,
    rightElbow: rightArmSet.elbow,
    leftLeg: leftLegSet.leg,
    leftKnee: leftLegSet.knee,
    rightLeg: rightLegSet.leg,
    rightKnee: rightLegSet.knee,
    contactShadow,
    baton: batonGroup,
  };
}

export function updatePursuerPose(
  rig: PursuerRig,
  state: HumanPursuerState,
  animTime: number,
  speedFactor = 0.2,
  isJumping = false
) {
  const freq =
    state === 'catching_up'
      ? 14.5 + speedFactor * 3
      : state === 'recovering'
      ? 8.5
      : state === 'running'
      ? 12 + speedFactor * 3
      : 10.5 + speedFactor * 2.5;
  const s = Math.sin(animTime * freq);
  const sOpp = -s;

  rig.bodyGroup.rotation.set(0, 0, 0);
  rig.bodyGroup.position.set(0, 0.93, 0);
  rig.torsoGroup.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftElbow.rotation.set(-1.1, 0, 0);
  rig.rightElbow.rotation.set(-1.05, 0, 0);
  rig.leftKnee.rotation.set(0.1, 0, 0);
  rig.rightKnee.rotation.set(0.1, 0, 0);

  if (state === 'game_over') {
    // Realistic human catch / lunge halt animation
    rig.bodyGroup.position.y = 0.88;
    rig.torsoGroup.rotation.x = 0.34;
    rig.headGroup.rotation.x = -0.18;
    rig.leftArm.rotation.set(-1.35, 0.2, 0.25);
    rig.rightArm.rotation.set(-1.45, -0.2, -0.25);
    rig.leftElbow.rotation.x = -0.45;
    rig.rightElbow.rotation.x = -0.35;
    rig.leftLeg.rotation.set(-0.42, 0, 0.05);
    rig.rightLeg.rotation.set(0.38, 0, -0.05);
    rig.leftKnee.rotation.x = 0.6;
    rig.rightKnee.rotation.x = 0.25;
    return;
  }

  if (isJumping) {
    rig.bodyGroup.rotation.x = -0.1;
    rig.torsoGroup.rotation.x = 0.2;
    rig.leftArm.rotation.set(-1.55, 0, 0.2);
    rig.rightArm.rotation.set(-1.25, 0, -0.2);
    rig.leftLeg.rotation.set(0.45, 0, 0);
    rig.rightLeg.rotation.set(-0.55, 0, 0);
    rig.leftKnee.rotation.x = 0.4;
    rig.rightKnee.rotation.x = 0.9;
    return;
  }

  if (state === 'recovering') {
    // Slightly upright recovery jog while catching breath
    rig.bodyGroup.position.y = 0.93 + Math.abs(s) * 0.04;
    rig.torsoGroup.rotation.x = 0.1;
    rig.leftArm.rotation.set(s * 0.65, 0, 0.14);
    rig.rightArm.rotation.set(sOpp * 0.65, 0, -0.14);
    rig.leftLeg.rotation.set(sOpp * 0.72, 0, 0);
    rig.rightLeg.rotation.set(s * 0.72, 0, 0);
    rig.leftKnee.rotation.x = Math.max(0.08, s * 0.75);
    rig.rightKnee.rotation.x = Math.max(0.08, sOpp * 0.75);
    return;
  }

  // Natural human running / catching_up chase stride
  const lean = state === 'catching_up' ? 0.3 : state === 'running' ? 0.22 : 0.18;
  const amp = state === 'catching_up' ? 1.15 : state === 'running' ? 1.02 : 0.9;

  rig.bodyGroup.position.y = 0.93 + Math.abs(s) * (state === 'catching_up' ? 0.08 : 0.06);
  rig.torsoGroup.rotation.x = lean;
  rig.torsoGroup.rotation.y = s * 0.11;
  rig.headGroup.rotation.x = -0.1;
  rig.headGroup.rotation.y = -s * 0.07;

  rig.leftArm.rotation.set(s * amp, 0, 0.1);
  rig.rightArm.rotation.set(sOpp * (amp * 0.92), 0, -0.1);
  rig.leftElbow.rotation.x = -1.18 - Math.max(0, s) * 0.35;
  rig.rightElbow.rotation.x = -1.02 - Math.max(0, sOpp) * 0.25;

  rig.leftLeg.rotation.set(sOpp * amp, 0, 0);
  rig.rightLeg.rotation.set(s * amp, 0, 0);
  rig.leftKnee.rotation.x = Math.max(0.08, s * 1.12);
  rig.rightKnee.rotation.x = Math.max(0.08, sOpp * 1.12);
}
