import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { PlayerActionState } from './types';

export interface PlayerRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  rightWristAnchor: THREE.Object3D;
  leftWristAnchor: THREE.Object3D;
  contactShadow: THREE.Mesh;
}

function createSpiderEmblemGeometry(scale = 1): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Sleek tapered spider body (head + abdomen)
  s.moveTo(0, 0.042 * scale);
  s.quadraticCurveTo(0.016 * scale, 0.025 * scale, 0.012 * scale, 0.008 * scale);
  s.lineTo(0.022 * scale, -0.01 * scale);
  s.quadraticCurveTo(0.025 * scale, -0.048 * scale, 0, -0.072 * scale);
  s.quadraticCurveTo(-0.025 * scale, -0.048 * scale, -0.022 * scale, -0.01 * scale);
  s.lineTo(-0.012 * scale, 0.008 * scale);
  s.quadraticCurveTo(-0.016 * scale, 0.025 * scale, 0, 0.042 * scale);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.012 * scale,
    bevelEnabled: true,
    bevelThickness: 0.003 * scale,
    bevelSize: 0.003 * scale,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createSpiderEmblemGroup(mat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(createSpiderEmblemGeometry(scale), mat);
  g.add(body);

  // 8 sharp angular spider legs (4 per side)
  const legSpecs = [
    { y0: 0.014, x1: 0.036, y1: 0.048, x2: 0.048, y2: 0.088 },
    { y0: 0.006, x1: 0.048, y1: 0.022, x2: 0.068, y2: 0.056 },
    { y0: -0.004, x1: 0.048, y1: -0.024, x2: 0.066, y2: -0.064 },
    { y0: -0.014, x1: 0.034, y1: -0.046, x2: 0.044, y2: -0.092 },
  ];

  for (const side of [-1, 1]) {
    for (const ls of legSpecs) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.012 * scale, ls.y0 * scale, 0),
        new THREE.Vector3(side * ls.x1 * scale, ls.y1 * scale, 0.004 * scale),
        new THREE.Vector3(side * ls.x2 * scale, ls.y2 * scale, -0.002 * scale),
      ]);
      const legMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 8, 0.0042 * scale, 5, false),
        mat
      );
      g.add(legMesh);
    }
  }
  return g;
}

function createSpiderEyeGeometry(isInnerCut = false): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const s = isInnerCut ? 0.78 : 1.0;
  // Iconic angular Spider-Man teardrop lens
  shape.moveTo(-0.045 * s, -0.022 * s);
  shape.quadraticCurveTo(0.0, -0.038 * s, 0.056 * s, 0.014 * s);
  shape.quadraticCurveTo(0.048 * s, 0.038 * s, 0.005 * s, 0.028 * s);
  shape.quadraticCurveTo(-0.036 * s, 0.016 * s, -0.045 * s, -0.022 * s);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: isInnerCut ? 0.012 : 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createSculptedFootGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Side profile of an athletic superhero boot/foot (+X is forward toe in 2D shape before rotation)
  shape.moveTo(-0.065, 0.0);
  shape.lineTo(0.145, 0.0);
  shape.quadraticCurveTo(0.175, 0.012, 0.165, 0.042);
  shape.quadraticCurveTo(0.105, 0.068, 0.045, 0.092);
  shape.lineTo(-0.048, 0.095);
  shape.quadraticCurveTo(-0.075, 0.05, -0.065, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.088,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.044);
  geo.rotateY(Math.PI / 2); // Align forward along -Z
  return geo;
}

function createTaperedLimbGeometry(
  topRadius: number,
  midRadius: number,
  botRadius: number,
  length: number
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(topRadius * 0.85, -length * 0.05),
    new THREE.Vector2(topRadius, -length * 0.18),
    new THREE.Vector2(midRadius, -length * 0.48),
    new THREE.Vector2(botRadius * 1.04, -length * 0.82),
    new THREE.Vector2(botRadius * 0.88, -length * 0.96),
    new THREE.Vector2(0.001, -length),
  ];
  return new THREE.LatheGeometry(pts, 16);
}

export function createSpiderHero(textures: ProceduralTextureSet): PlayerRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const redMat = new THREE.MeshPhysicalMaterial({
    map: textures.spiderSuitRed,
    bumpMap: textures.spiderSuitBump,
    bumpScale: 0.016,
    roughness: 0.44,
    metalness: 0.08,
    sheen: 0.4,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xff7b7b),
  });

  const maskMat = new THREE.MeshPhysicalMaterial({
    map: textures.spiderMask,
    roughness: 0.4,
    metalness: 0.08,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xff8080),
  });

  const blueMat = new THREE.MeshPhysicalMaterial({
    map: textures.spiderSuitBlue,
    roughness: 0.68,
    metalness: 0.06,
    sheen: 0.28,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0x60a5fa),
  });

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.28,
    metalness: 0.72,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.22,
    metalness: 0.88,
  });

  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.32,
    roughness: 0.1,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  // --- 1. Sculpted Pelvis & Waist ---
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.92, 0);
  bodyPivot.add(pelvisGroup);

  const pelvisMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), blueMat);
  pelvisMesh.scale.set(1.12, 0.76, 0.76);
  pelvisMesh.castShadow = true;
  pelvisGroup.add(pelvisMesh);

  // V-shaped iconic red waist belt
  const beltShape = new THREE.Shape();
  beltShape.moveTo(-0.18, 0.06);
  beltShape.lineTo(0.18, 0.06);
  beltShape.lineTo(0.16, 0.0);
  beltShape.lineTo(0, -0.055);
  beltShape.lineTo(-0.16, 0.0);
  beltShape.closePath();
  const beltGeo = new THREE.ExtrudeGeometry(beltShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  beltGeo.center();
  const beltMesh = new THREE.Mesh(beltGeo, redMat);
  beltMesh.position.set(0, 0.065, 0);
  beltMesh.castShadow = true;
  pelvisGroup.add(beltMesh);

  // --- 2. Sculpted Muscular Torso (pivoted at waist) ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.98, 0);
  bodyPivot.add(torso);

  // Lathe V-taper torso profile
  const torsoProfile = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.155, 0.02),
    new THREE.Vector2(0.168, 0.14),
    new THREE.Vector2(0.215, 0.32),
    new THREE.Vector2(0.238, 0.48),
    new THREE.Vector2(0.19, 0.57),
    new THREE.Vector2(0.075, 0.61),
    new THREE.Vector2(0.001, 0.62),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 22);
  torsoGeo.scale(1.06, 1.0, 0.68);
  const coreTorso = new THREE.Mesh(torsoGeo, redMat);
  coreTorso.castShadow = true;
  torso.add(coreTorso);

  // Sculpted pectoral muscles
  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), redMat);
    pec.scale.set(1.05, 0.85, 0.62);
    pec.position.set(side * 0.105, 0.41, -0.105);
    pec.rotation.y = side * -0.18;
    pec.castShadow = true;
    torso.add(pec);

    // Blue athletic side oblique / lat panels
    const sidePanel = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), blueMat);
    sidePanel.scale.set(0.55, 1.95, 0.95);
    sidePanel.position.set(side * 0.195, 0.25, 0.01);
    sidePanel.rotation.z = side * -0.16;
    torso.add(sidePanel);

    // Sculpted back shoulder blades (traps/lats)
    const lat = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), redMat);
    lat.scale.set(1.0, 1.15, 0.58);
    lat.position.set(side * 0.095, 0.42, 0.105);
    torso.add(lat);
  }

  // Front & back 3D Spider Emblems
  const frontEmblem = createSpiderEmblemGroup(gunmetalMat, 1.05);
  frontEmblem.position.set(0, 0.37, -0.172);
  frontEmblem.rotation.x = -0.12;
  torso.add(frontEmblem);

  const backEmblem = createSpiderEmblemGroup(gunmetalMat, 1.35);
  backEmblem.position.set(0, 0.38, 0.165);
  backEmblem.rotation.y = Math.PI;
  backEmblem.rotation.x = -0.08;
  torso.add(backEmblem);

  // Anatomical neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.12, 14), redMat);
  neck.position.set(0, 0.62, -0.01);
  neck.castShadow = true;
  torso.add(neck);

  // --- 3. Sculpted Realistic Head & Radial-Webbed Mask ---
  const head = new THREE.Group();
  head.position.set(0, 0.67, 0);
  torso.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 20), maskMat);
  cranium.scale.set(0.88, 1.06, 0.96);
  cranium.position.set(0, 0.145, 0.005);
  cranium.castShadow = true;
  head.add(cranium);

  // Sculpted jawline / chin contour
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 14), maskMat);
  jaw.scale.set(0.82, 0.95, 0.94);
  jaw.position.set(0, 0.075, -0.028);
  jaw.castShadow = true;
  head.add(jaw);

  // Curved angular Spider-Man eye lenses
  const eyeRimGeo = createSpiderEyeGeometry(false);
  const eyeLensGeo = createSpiderEyeGeometry(true);
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    const rim = new THREE.Mesh(eyeRimGeo, gunmetalMat);
    const lens = new THREE.Mesh(eyeLensGeo, eyeWhiteMat);
    lens.position.z = -0.005;
    eyeGroup.add(rim, lens);
    if (side === -1) {
      eyeGroup.scale.x = -1;
    }
    eyeGroup.position.set(side * 0.058, 0.152, -0.132);
    eyeGroup.rotation.z = side * 0.06;
    eyeGroup.rotation.y = side * -0.34;
    eyeGroup.rotation.x = -0.08;
    head.add(eyeGroup);
  }

  // --- 4. Articulated Muscular Arms + Hands + Web-Shooters ---
  const upperArmGeo = createTaperedLimbGeometry(0.068, 0.072, 0.054, 0.31);
  const forearmGeo = createTaperedLimbGeometry(0.056, 0.06, 0.042, 0.28);

  const makeArm = (side: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.275, 0.505, 0);

    // Sculpted deltoid shoulder cap
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.084, 16, 14), redMat);
    deltoid.scale.set(0.95, 1.08, 0.92);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const upperArm = new THREE.Mesh(upperArmGeo, redMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Blue outer sleeve accent stripe
    const armStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.05, 0.18, 12),
      blueMat
    );
    armStripe.position.set(side * 0.014, -0.16, 0);
    shoulder.add(armStripe);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.3, 0);
    shoulder.add(forearm);

    // Elbow joint sphere
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), blueMat);
    forearm.add(elbow);

    const lowerArm = new THREE.Mesh(forearmGeo, blueMat);
    lowerArm.castShadow = true;
    forearm.add(lowerArm);

    // Red gauntlet forearm transition
    const gauntlet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.044, 0.12, 14),
      redMat
    );
    gauntlet.position.set(0, -0.21, 0);
    gauntlet.castShadow = true;
    forearm.add(gauntlet);

    // Detailed mechanical wrist web-shooter cuff
    const webShooterCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.049, 0.049, 0.042, 14),
      gunmetalMat
    );
    webShooterCuff.position.set(0, -0.255, 0);
    forearm.add(webShooterCuff);

    const shooterNozzle = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.032, 0.028),
      chromeMat
    );
    shooterNozzle.position.set(0, -0.255, -0.046);
    forearm.add(shooterNozzle);

    // Sculpted anatomical hand (palm + thumb + curled fingers)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.29, 0);
    forearm.add(handGroup);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), redMat);
    palm.scale.set(0.72, 1.05, 0.96);
    palm.position.set(0, -0.025, 0);
    palm.castShadow = true;
    handGroup.add(palm);

    const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.048, 4, 8), redMat);
    fingers.scale.set(0.75, 1.0, 1.05);
    fingers.position.set(0, -0.068, -0.01);
    fingers.rotation.x = 0.25;
    handGroup.add(fingers);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.032, 4, 6), redMat);
    thumb.position.set(-side * 0.028, -0.03, -0.032);
    thumb.rotation.z = side * 0.45;
    handGroup.add(thumb);

    const wristAnchor = new THREE.Object3D();
    wristAnchor.position.set(0, -0.26, -0.06);
    forearm.add(wristAnchor);

    return { shoulder, forearm, wristAnchor };
  };

  const left = makeArm(-1);
  const right = makeArm(1);
  torso.add(left.shoulder, right.shoulder);

  // --- 5. Articulated Muscular Legs & Athletic Boots ---
  const thighGeo = createTaperedLimbGeometry(0.096, 0.088, 0.064, 0.42);
  const calfGeo = createTaperedLimbGeometry(0.066, 0.072, 0.046, 0.39);
  const bootGeo = createSculptedFootGeometry();

  const makeLeg = (side: number) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 0.87, 0);

    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), blueMat);
    hip.add(hipJoint);

    const thigh = new THREE.Mesh(thighGeo, blueMat);
    thigh.castShadow = true;
    hip.add(thigh);

    // Subtle red outer thigh athletic seam
    const thighRedTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.036, 0.24, 10),
      redMat
    );
    thighRedTrim.position.set(side * 0.048, -0.18, 0);
    hip.add(thighRedTrim);

    const shin = new THREE.Group();
    shin.position.set(0, -0.41, 0);
    hip.add(shin);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), blueMat);
    shin.add(knee);

    const calf = new THREE.Mesh(calfGeo, redMat);
    calf.castShadow = true;
    shin.add(calf);

    // Sculpted athletic boot/foot sitting cleanly at y = 0
    const boot = new THREE.Mesh(bootGeo, redMat);
    boot.position.set(0, -0.46, 0);
    boot.castShadow = true;
    shin.add(boot);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.024, 0.24),
      gunmetalMat
    );
    sole.position.set(0, -0.452, -0.042);
    shin.add(sole);

    return { hip, shin };
  };

  const leftLegObj = makeLeg(-1);
  const rightLegObj = makeLeg(1);
  bodyPivot.add(leftLegObj.hip, rightLegObj.hip);

  // Ground contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.7, 1.7);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.48,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  group.add(contactShadow);

  return {
    group,
    bodyPivot,
    torso,
    head,
    leftArm: left.shoulder,
    leftForearm: left.forearm,
    rightArm: right.shoulder,
    rightForearm: right.forearm,
    leftLeg: leftLegObj.hip,
    leftShin: leftLegObj.shin,
    rightLeg: rightLegObj.hip,
    rightShin: rightLegObj.shin,
    rightWristAnchor: right.wristAnchor,
    leftWristAnchor: left.wristAnchor,
    contactShadow,
  };
}

export function animateSpiderHero(
  rig: PlayerRig,
  action: PlayerActionState,
  animTime: number,
  dt: number,
  speedRatio: number,
  webShootTimer: number,
  flipProgress: number
): void {
  const damp = (cur: number, target: number, lambda = 14) =>
    THREE.MathUtils.damp(cur, target, lambda, dt);

  let targetBodyY = 0;
  let targetBodyRotX = 0;
  let targetBodyRotZ = 0;
  let targetTorsoX = 0;
  let targetHeadX = 0;

  let lArmX = 0;
  let lArmZ = 0.14;
  let lForeX = -0.3;
  let rArmX = 0;
  let rArmZ = -0.14;
  let rForeX = -0.3;

  let lLegX = 0;
  let lShinX = 0;
  let rLegX = 0;
  let rShinX = 0;

  if (action === 'idle') {
    const breathe = Math.sin(animTime * 2.6) * 0.025;
    targetBodyY = -0.04 + breathe * 0.5;
    targetTorsoX = 0.1;
    lArmX = 0.22;
    lArmZ = 0.22;
    lForeX = -0.58;
    rArmX = 0.22;
    rArmZ = -0.22;
    rForeX = -0.58;
    lLegX = -0.14;
    lShinX = 0.22;
    rLegX = 0.1;
    rShinX = 0.14;
  } else if (action === 'walk' || action === 'run') {
    const freq = action === 'run' ? 12.5 : 8.0;
    const amp = action === 'run' ? 0.95 : 0.55;
    const stride = Math.sin(animTime * freq);
    const bounce = Math.abs(Math.cos(animTime * freq)) * (action === 'run' ? 0.11 : 0.05);

    targetBodyY = bounce - (action === 'run' ? 0.08 : 0.02);
    targetTorsoX = action === 'run' ? 0.42 : 0.16;
    targetHeadX = -targetTorsoX * 0.65;

    lLegX = stride * amp;
    rLegX = -stride * amp;
    lShinX = Math.max(0, -stride) * 0.85 + 0.15;
    rShinX = Math.max(0, stride) * 0.85 + 0.15;

    lArmX = -stride * amp * 0.85;
    rArmX = stride * amp * 0.85;
    lArmZ = 0.18;
    rArmZ = -0.18;
    lForeX = -0.75;
    rForeX = -0.75;
  } else if (action === 'jump') {
    targetTorsoX = 0.18;
    lArmX = -0.7;
    lArmZ = 0.45;
    rArmX = -0.7;
    rArmZ = -0.45;
    lLegX = -0.7;
    lShinX = 1.05;
    rLegX = 0.35;
    rShinX = 0.35;
  } else if (action === 'doubleJump') {
    // Tuck into an athletic aerial somersault
    targetBodyRotX = -flipProgress * Math.PI * 2;
    targetTorsoX = 0.7;
    lArmX = -0.6;
    lForeX = -1.2;
    rArmX = -0.6;
    rForeX = -1.2;
    lLegX = -1.25;
    lShinX = 1.65;
    rLegX = -1.25;
    rShinX = 1.65;
  } else if (action === 'fall') {
    const flutter = Math.sin(animTime * 9) * 0.08;
    targetTorsoX = 0.32;
    targetHeadX = -0.2;
    lArmX = -0.45 + flutter;
    lArmZ = 0.85;
    lForeX = -0.35;
    rArmX = -0.45 - flutter;
    rArmZ = -0.85;
    rForeX = -0.35;
    lLegX = -0.45;
    lShinX = 0.75;
    rLegX = 0.25;
    rShinX = 0.45;
  } else if (action === 'swing') {
    // Iconic web-swinging silhouette: right arm extended high forward-up, knees tucked
    targetTorsoX = 0.28 + speedRatio * 0.15;
    targetBodyRotZ = Math.sin(animTime * 2) * 0.06;
    targetHeadX = -0.22;
    rArmX = -2.65;
    rArmZ = -0.18;
    rForeX = -0.15;
    lArmX = 0.55;
    lArmZ = 0.55;
    lForeX = -0.5;
    lLegX = -0.85;
    lShinX = 1.15;
    rLegX = -0.35;
    rShinX = 0.85;
  } else if (action === 'climb') {
    const crawl = Math.sin(animTime * 10);
    targetTorsoX = 0.08;
    lArmX = -1.4 + crawl * 0.65;
    lArmZ = 0.35;
    lForeX = -0.75;
    rArmX = -1.4 - crawl * 0.65;
    rArmZ = -0.35;
    rForeX = -0.75;
    lLegX = -0.6 - crawl * 0.55;
    lShinX = 1.0;
    rLegX = -0.6 + crawl * 0.55;
    rShinX = 1.0;
  } else if (action === 'landing') {
    // Classic 3-point superhero landing!
    targetBodyY = -0.38;
    targetTorsoX = 0.75;
    targetHeadX = -0.55;
    rArmX = -1.15;
    rArmZ = -0.12;
    rForeX = -0.15;
    lArmX = 0.75;
    lArmZ = 0.45;
    lForeX = -0.4;
    lLegX = -1.15;
    lShinX = 1.55;
    rLegX = 0.65;
    rShinX = 1.15;
  }

  // Web-shoot wrist flick override
  if (webShootTimer > 0) {
    rArmX = -1.55;
    rArmZ = -0.05;
    rForeX = -0.1;
  }

  rig.bodyPivot.position.y = damp(rig.bodyPivot.position.y, targetBodyY, 16);
  if (action === 'doubleJump') {
    rig.bodyPivot.rotation.x = targetBodyRotX;
  } else {
    rig.bodyPivot.rotation.x = damp(rig.bodyPivot.rotation.x, targetBodyRotX, 14);
  }
  rig.bodyPivot.rotation.z = damp(rig.bodyPivot.rotation.z, targetBodyRotZ, 10);

  rig.torso.rotation.x = damp(rig.torso.rotation.x, targetTorsoX, 14);
  rig.head.rotation.x = damp(rig.head.rotation.x, targetHeadX, 14);

  rig.leftArm.rotation.x = damp(rig.leftArm.rotation.x, lArmX, 16);
  rig.leftArm.rotation.z = damp(rig.leftArm.rotation.z, lArmZ, 16);
  rig.leftForearm.rotation.x = damp(rig.leftForearm.rotation.x, lForeX, 16);

  rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, rArmX, 18);
  rig.rightArm.rotation.z = damp(rig.rightArm.rotation.z, rArmZ, 18);
  rig.rightForearm.rotation.x = damp(rig.rightForearm.rotation.x, rForeX, 18);

  rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, lLegX, 16);
  rig.leftShin.rotation.x = damp(rig.leftShin.rotation.x, lShinX, 16);
  rig.rightLeg.rotation.x = damp(rig.rightLeg.rotation.x, rLegX, 16);
  rig.rightShin.rotation.x = damp(rig.rightShin.rotation.x, rShinX, 16);
}
