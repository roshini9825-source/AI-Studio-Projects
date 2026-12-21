import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { BuildingCollider } from './types';

export interface MovingVehicle {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  axis: 'x' | 'z';
  dir: number;
  speed: number;
  limit: number;
  halfW: number;
  halfD: number;
}

export interface CityWorldData {
  buildings: BuildingCollider[];
  vehicles: MovingVehicle[];
  cityBounds: number;
  sunLight: THREE.DirectionalLight;
  dispose: () => void;
}

function createSeededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function buildModernCity(
  scene: THREE.Scene,
  textures: ProceduralTextureSet
): CityWorldData {
  const rand = createSeededRandom(4219);
  const buildings: BuildingCollider[] = [];
  const vehicles: MovingVehicle[] = [];
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);

  // Sunny daytime sky dome + atmosphere
  const skyGeo = new THREE.SphereGeometry(720, 32, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    map: textures.skyDome,
    side: THREE.BackSide,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  cityGroup.add(skyMesh);

  scene.background = new THREE.Color(0xc7e6fb);
  scene.fog = new THREE.FogExp2(0xc7e6fb, 0.0021);

  // Lighting: Warm sunlit directional key + cool sky/ground hemisphere
  const hemi = new THREE.HemisphereLight(0x87ceeb, 0x64748b, 0.88);
  hemi.position.set(0, 140, 0);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xfff3d6, 1.9);
  sunLight.position.set(95, 165, 85);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 380;
  const d = 110;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Rim fill light for silhouette pop
  const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
  rimLight.position.set(-90, 60, -110);
  scene.add(rimLight);

  // 1. Extended coastal bay & parkland ground beyond playable streets
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: 0x3b82a6,
    roughness: 0.25,
    metalness: 0.35,
  });
  const outerWater = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), outerGroundMat);
  outerWater.rotation.x = -Math.PI / 2;
  outerWater.position.y = -0.4;
  cityGroup.add(outerWater);

  // Island city asphalt base
  const islandSize = 440;
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltRoad,
    roughness: 0.85,
    metalness: 0.05,
  });
  const islandRoad = new THREE.Mesh(new THREE.PlaneGeometry(islandSize, islandSize), roadMat);
  islandRoad.rotation.x = -Math.PI / 2;
  islandRoad.receiveShadow = true;
  cityGroup.add(islandRoad);

  // Seawall rim around the city island
  const seawallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
  const seawall = new THREE.Mesh(new THREE.BoxGeometry(islandSize + 8, 1.8, islandSize + 8), seawallMat);
  seawall.position.y = -0.92;
  seawall.receiveShadow = true;
  cityGroup.add(seawall);

  // City grid layout: 6x6 blocks spaced 62m apart
  const gridCount = 6;
  const pitch = 62;
  const blockSize = 44;
  const startCoord = -((gridCount - 1) * pitch) / 2;

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkTile,
    roughness: 0.82,
    metalness: 0.04,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4d7c3f,
    roughness: 0.9,
    metalness: 0.0,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.78,
    metalness: 0.15,
  });
  const metalDetailMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.75,
  });

  const facadeMaterials = [
    new THREE.MeshStandardMaterial({
      map: textures.glassFacade,
      roughness: 0.18,
      metalness: 0.68,
      envMapIntensity: 1.2,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.limestoneFacade,
      roughness: 0.68,
      metalness: 0.12,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.brickFacade,
      roughness: 0.82,
      metalness: 0.05,
    }),
    new THREE.MeshStandardMaterial({
      map: textures.steelFacade,
      roughness: 0.3,
      metalness: 0.55,
      envMapIntensity: 1.0,
    }),
  ];

  // Crosswalk stripes & road dashes (instanced)
  const stripePositions: { x: number; z: number; rotY: number }[] = [];
  for (let gx = 0; gx < gridCount; gx++) {
    const cx = startCoord + gx * pitch;
    for (let gz = 0; gz < gridCount; gz++) {
      const cz = startCoord + gz * pitch;
      // Road centerlines along avenues
      if (gx < gridCount - 1) {
        const roadX = cx + pitch / 2;
        for (let k = -20; k <= 20; k += 8) {
          stripePositions.push({ x: roadX, z: cz + k, rotY: 0 });
        }
      }
      if (gz < gridCount - 1) {
        const roadZ = cz + pitch / 2;
        for (let k = -20; k <= 20; k += 8) {
          stripePositions.push({ x: cx + k, z: roadZ, rotY: Math.PI / 2 });
        }
      }
    }
  }

  const dashGeo = new THREE.PlaneGeometry(0.45, 3.2);
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, stripePositions.length);
  const dummy = new THREE.Object3D();
  stripePositions.forEach((sp, i) => {
    dummy.position.set(sp.x, 0.025, sp.z);
    dummy.rotation.set(-Math.PI / 2, 0, sp.rotY);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashInst.setMatrixAt(i, dummy.matrix);
  });
  dashInst.instanceMatrix.needsUpdate = true;
  dashInst.computeBoundingSphere();
  cityGroup.add(dashInst);

  // Build each city block
  let buildingId = 1;
  const streetlightCoords: { x: number; z: number; rotY: number }[] = [];
  const treeCoords: { x: number; z: number; scale: number }[] = [];

  for (let gx = 0; gx < gridCount; gx++) {
    for (let gz = 0; gz < gridCount; gz++) {
      const bx = startCoord + gx * pitch;
      const bz = startCoord + gz * pitch;

      // Raised sidewalk slab
      const sidewalk = new THREE.Mesh(
        new THREE.BoxGeometry(blockSize, 0.16, blockSize),
        sidewalkMat
      );
      sidewalk.position.set(bx, 0.08, bz);
      sidewalk.receiveShadow = true;
      cityGroup.add(sidewalk);

      // Streetlights at corners of each block
      const cornerOff = blockSize / 2 - 1.2;
      streetlightCoords.push(
        { x: bx - cornerOff, z: bz - cornerOff, rotY: Math.PI / 4 },
        { x: bx + cornerOff, z: bz + cornerOff, rotY: (-3 * Math.PI) / 4 }
      );

      // Central Grand Plaza (at grid 2,3 and 3,3 -> x around ±31, z around +31)
      const isCentralPlaza = (gx === 2 || gx === 3) && gz === 3;
      if (isCentralPlaza) {
        const lawn = new THREE.Mesh(
          new THREE.BoxGeometry(blockSize - 6, 0.05, blockSize - 6),
          grassMat
        );
        lawn.position.set(bx, 0.18, bz);
        lawn.receiveShadow = true;
        cityGroup.add(lawn);

        // Plaza fountain / monument
        const fountainBase = new THREE.Mesh(
          new THREE.CylinderGeometry(5.5, 6.2, 0.8, 20),
          facadeMaterials[1]
        );
        fountainBase.position.set(bx, 0.56, bz);
        fountainBase.castShadow = true;
        fountainBase.receiveShadow = true;
        cityGroup.add(fountainBase);

        const waterDisk = new THREE.Mesh(
          new THREE.CylinderGeometry(4.8, 4.8, 0.2, 20),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            roughness: 0.1,
            metalness: 0.3,
          })
        );
        waterDisk.position.set(bx, 0.9, bz);
        cityGroup.add(waterDisk);

        for (let t = 0; t < 4; t++) {
          const ang = (t * Math.PI) / 2 + Math.PI / 4;
          treeCoords.push({
            x: bx + Math.cos(ang) * 14,
            z: bz + Math.sin(ang) * 14,
            scale: 0.9 + rand() * 0.35,
          });
        }
        continue;
      }

      // 2 sub-buildings or 1 iconic supertall tower per block
      const isSupertall =
        (gx === 2 && gz === 2) ||
        (gx === 3 && gz === 2) ||
        (gx === 1 && gz === 1) ||
        (gx === 4 && gz === 4);

      const slots = isSupertall
        ? [{ dx: 0, dz: 0, w: 30, d: 30, minH: 68, maxH: 96 }]
        : [
            { dx: -9.5, dz: -9.5, w: 16.5, d: 16.5, minH: 24, maxH: 58 },
            { dx: 9.5, dz: -9.5, w: 16.5, d: 16.5, minH: 20, maxH: 48 },
            { dx: -9.5, dz: 9.5, w: 16.5, d: 16.5, minH: 22, maxH: 52 },
            { dx: 9.5, dz: 9.5, w: 16.5, d: 16.5, minH: 18, maxH: 44 },
          ];

      for (const slot of slots) {
        const w = slot.w - rand() * 2.2;
        const dLen = slot.d - rand() * 2.2;
        const h = slot.minH + rand() * (slot.maxH - slot.minH);
        const cx = bx + slot.dx;
        const cz = bz + slot.dz;
        const styleIdx = Math.floor(rand() * facadeMaterials.length);
        const mat = facadeMaterials[styleIdx];

        const bGroup = new THREE.Group();
        bGroup.position.set(cx, 0.16, cz);

        // 1. Podium ground-floor base
        const podiumH = 4.5;
        const podium = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.6, podiumH, dLen + 0.6),
          facadeMaterials[1]
        );
        podium.position.y = podiumH / 2;
        podium.castShadow = true;
        podium.receiveShadow = true;
        bGroup.add(podium);

        // 2. Main tower shaft
        const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, dLen), mat);
        tower.position.y = h / 2;
        tower.castShadow = true;
        tower.receiveShadow = true;
        bGroup.add(tower);

        // 3. Roof parapet / cornice
        const cornice = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.8, 0.9, dLen + 0.8),
          roofMat
        );
        cornice.position.y = h - 0.3;
        cornice.castShadow = true;
        cornice.receiveShadow = true;
        bGroup.add(cornice);

        // 4. Rooftop mechanical penthouse / water tower / spire
        if (isSupertall) {
          const upperSetback = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.65, 14, dLen * 0.65),
            mat
          );
          upperSetback.position.y = h + 7;
          upperSetback.castShadow = true;
          upperSetback.receiveShadow = true;
          bGroup.add(upperSetback);

          const spire = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.55, 18, 8),
            metalDetailMat
          );
          spire.position.y = h + 23;
          bGroup.add(spire);
        } else if (rand() > 0.35) {
          const hvac = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.34, 2.2, dLen * 0.34),
            metalDetailMat
          );
          hvac.position.set(w * 0.15, h + 1.1, -dLen * 0.12);
          hvac.castShadow = true;
          bGroup.add(hvac);
        }

        cityGroup.add(bGroup);

        const totalHeight = h + 0.16;
        buildings.push({
          id: buildingId++,
          name: isSupertall ? `Metro Tower ${buildingId}` : `Block ${gx + 1}-${gz + 1}`,
          centerX: cx,
          centerZ: cz,
          width: w,
          depth: dLen,
          height: totalHeight,
          minX: cx - w / 2,
          maxX: cx + w / 2,
          minZ: cz - dLen / 2,
          maxZ: cz + dLen / 2,
          mesh: tower,
        });
      }
    }
  }

  // Instanced Streetlights (Pole + Arm + Lamp)
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.8,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.18, 6.2, 8);
  const armGeo = new THREE.BoxGeometry(1.5, 0.12, 0.14);
  const headGeo = new THREE.BoxGeometry(0.65, 0.16, 0.35);

  const polesInst = new THREE.InstancedMesh(poleGeo, poleMat, streetlightCoords.length);
  const armsInst = new THREE.InstancedMesh(armGeo, poleMat, streetlightCoords.length);
  const headsInst = new THREE.InstancedMesh(headGeo, lampMat, streetlightCoords.length);
  polesInst.castShadow = true;

  streetlightCoords.forEach((sc, i) => {
    dummy.position.set(sc.x, 3.26, sc.z);
    dummy.rotation.set(0, sc.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    polesInst.setMatrixAt(i, dummy.matrix);

    const dx = Math.cos(sc.rotY) * 0.65;
    const dz = -Math.sin(sc.rotY) * 0.65;
    dummy.position.set(sc.x + dx, 6.28, sc.z + dz);
    dummy.updateMatrix();
    armsInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sc.x + dx * 1.85, 6.18, sc.z + dz * 1.85);
    dummy.updateMatrix();
    headsInst.setMatrixAt(i, dummy.matrix);
  });
  polesInst.instanceMatrix.needsUpdate = true;
  armsInst.instanceMatrix.needsUpdate = true;
  headsInst.instanceMatrix.needsUpdate = true;
  polesInst.computeBoundingSphere();
  armsInst.computeBoundingSphere();
  headsInst.computeBoundingSphere();
  cityGroup.add(polesInst, armsInst, headsInst);

  // Instanced Park Trees (trunks + leafy canopies)
  if (treeCoords.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
    const canopyGeo = new THREE.DodecahedronGeometry(2.3, 1);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.85 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);
    trunks.castShadow = true;
    canopies.castShadow = true;
    canopies.receiveShadow = true;

    treeCoords.forEach((tc, i) => {
      dummy.position.set(tc.x, 1.75 * tc.scale, tc.z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.setScalar(tc.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tc.x, 4.3 * tc.scale, tc.z);
      dummy.updateMatrix();
      canopies.setMatrixAt(i, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    cityGroup.add(trunks, canopies);
  }

  // Moving City Vehicles (Taxis, Sedans, Vans) along avenues
  const carColors = [0xfacc15, 0xef4444, 0x2563eb, 0xf8fafc, 0x10b981, 0xf97316];
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const cabinGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.85,
  });

  const roadLanes: number[] = [];
  for (let g = 0; g < gridCount - 1; g++) {
    roadLanes.push(startCoord + g * pitch + pitch / 2);
  }

  for (let i = 0; i < 22; i++) {
    const isX = i % 2 === 0;
    const laneCoord = roadLanes[i % roadLanes.length];
    const dir = i % 4 < 2 ? 1 : -1;
    const laneOffset = dir * 3.4;

    const carGroup = new THREE.Group();
    const color = carColors[i % carColors.length];
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.25,
      metalness: 0.65,
      clearcoat: 0.8,
      clearcoatRoughness: 0.15,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 4.3), bodyMat);
    chassis.position.y = 0.62;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    carGroup.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 2.2), cabinGlassMat);
    cabin.position.set(0, 1.24, -0.15);
    cabin.castShadow = true;
    carGroup.add(cabin);

    const wheels: THREE.Mesh[] = [];
    const wheelOffsets: [number, number][] = [
      [-0.98, 1.35],
      [0.98, 1.35],
      [-0.98, -1.35],
      [0.98, -1.35],
    ];
    for (const [wx, wz] of wheelOffsets) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.38, wz);
      carGroup.add(w);
      wheels.push(w);
    }

    const startPos = -180 + ((i * 37) % 360);
    if (isX) {
      carGroup.position.set(startPos, 0, laneCoord + laneOffset);
      carGroup.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      carGroup.position.set(laneCoord - laneOffset, 0, startPos);
      carGroup.rotation.y = dir > 0 ? 0 : Math.PI;
    }

    cityGroup.add(carGroup);
    vehicles.push({
      group: carGroup,
      wheels,
      axis: isX ? 'x' : 'z',
      dir,
      speed: 11 + (i % 5) * 2.5,
      limit: 205,
      halfW: 1.15,
      halfD: 2.25,
    });
  }

  return {
    buildings,
    vehicles,
    cityBounds: 210,
    sunLight,
    dispose: () => {
      scene.remove(cityGroup);
      cityGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}
