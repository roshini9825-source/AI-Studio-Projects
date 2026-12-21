import * as THREE from 'three';
import { BuildingCollider, CityChallengeInfo, MissionProgress } from './types';

export interface CoinItem {
  id: number;
  mesh: THREE.Group;
  position: THREE.Vector3;
  collected: boolean;
  phase: number;
}

export interface CivilianItem {
  id: number;
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  ring: THREE.Mesh;
  position: THREE.Vector3;
  rescued: boolean;
}

export interface RobberItem {
  id: number;
  group: THREE.Group;
  webWrap: THREE.Mesh;
  ring: THREE.Mesh;
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  patrolAngle: number;
  hp: number;
  defeated: boolean;
  attackCooldown: number;
}

export interface DroneItem {
  id: number;
  group: THREE.Group;
  rotors: THREE.Mesh[];
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  phase: number;
  disabled: boolean;
}

export interface SkyRingItem {
  id: number;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  position: THREE.Vector3;
  cleared: boolean;
}

export interface RooftopBeaconItem {
  id: number;
  group: THREE.Group;
  beam: THREE.Mesh;
  ring: THREE.Mesh;
  position: THREE.Vector3;
  reached: boolean;
  label: string;
}

export class MissionManager {
  public coins: CoinItem[] = [];
  public civilians: CivilianItem[] = [];
  public robbers: RobberItem[] = [];
  public drones: DroneItem[] = [];
  public skyRings: SkyRingItem[] = [];
  public rooftops: RooftopBeaconItem[] = [];
  public challenges: CityChallengeInfo[] = [];

  private rootGroup = new THREE.Group();
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene, buildings: BuildingCollider[]) {
    this.scene = scene;
    scene.add(this.rootGroup);
    this.populate(buildings);
  }

  private populate(buildings: BuildingCollider[]): void {
    // 1. 20 Spider Coins (mix of avenues, swing corridors, and rooftops)
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.85,
    });
    const coinCoreMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.3,
      metalness: 0.5,
    });
    const coinRimGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.2, 20);
    coinRimGeo.rotateX(Math.PI / 2);
    const coinCoreGeo = new THREE.OctahedronGeometry(0.45, 0);

    const sortedByHeight = [...buildings].sort((a, b) => b.height - a.height);

    const coinCoords: THREE.Vector3[] = [
      // Street & Plaza coins near spawn
      new THREE.Vector3(0, 2.2, 31),
      new THREE.Vector3(31, 2.2, 31),
      new THREE.Vector3(-31, 2.2, 31),
      new THREE.Vector3(0, 2.2, 0),
      new THREE.Vector3(0, 2.2, -31),
      new THREE.Vector3(62, 2.2, 0),
      // Mid-air web-swinging corridor coins along avenues
      new THREE.Vector3(0, 16, 15),
      new THREE.Vector3(0, 20, -15),
      new THREE.Vector3(0, 18, -55),
      new THREE.Vector3(31, 17, 0),
      new THREE.Vector3(-31, 19, 0),
      new THREE.Vector3(62, 21, 31),
      new THREE.Vector3(-62, 18, 31),
      new THREE.Vector3(0, 22, 72),
    ];

    // 6 rooftop coins on varied buildings
    for (let i = 0; i < 6; i++) {
      const b = sortedByHeight[(i * 4 + 2) % sortedByHeight.length];
      coinCoords.push(new THREE.Vector3(b.centerX, b.height + 1.8, b.centerZ));
    }

    coinCoords.forEach((pos, idx) => {
      const g = new THREE.Group();
      g.position.copy(pos);
      const disk = new THREE.Mesh(coinRimGeo, coinMat);
      const core = new THREE.Mesh(coinCoreGeo, coinCoreMat);
      core.scale.set(0.8, 1.1, 0.4);
      g.add(disk, core);
      this.rootGroup.add(g);
      this.coins.push({
        id: idx + 1,
        mesh: g,
        position: pos.clone(),
        collected: false,
        phase: idx * 0.65,
      });
    });

    // 2. 4 Civilians to rescue (2 on rooftops, 2 in plazas)
    const civSpots: THREE.Vector3[] = [
      new THREE.Vector3(-42, 0.16, 46),
      new THREE.Vector3(44, 0.16, -24),
      new THREE.Vector3(
        sortedByHeight[5].centerX,
        sortedByHeight[5].height,
        sortedByHeight[5].centerZ
      ),
      new THREE.Vector3(
        sortedByHeight[11].centerX,
        sortedByHeight[11].height,
        sortedByHeight[11].centerZ
      ),
    ];

    const civShirtMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
    const civRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });

    civSpots.forEach((pos, idx) => {
      const g = new THREE.Group();
      g.position.copy(pos);

      const legs = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.75, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
      );
      legs.position.y = 0.375;
      legs.castShadow = true;

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.55, 0.26), civShirtMat);
      torso.position.y = 1.02;
      torso.castShadow = true;

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), skinMat);
      head.position.y = 1.48;
      head.castShadow = true;

      const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), civShirtMat);
      leftArm.position.set(-0.3, 1.38, 0);
      leftArm.rotation.z = 2.6;

      const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), civShirtMat);
      rightArm.position.set(0.3, 1.38, 0);
      rightArm.rotation.z = -2.6;

      const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.85, 24), civRingMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;

      g.add(legs, torso, head, leftArm, rightArm, ring);
      this.rootGroup.add(g);

      this.civilians.push({
        id: idx + 1,
        group: g,
        leftArm,
        rightArm,
        ring,
        position: pos.clone(),
        rescued: false,
      });
    });

    // 3. 5 Enemy Robbers patrolling streets & rooftops
    const robberSpots: THREE.Vector3[] = [
      new THREE.Vector3(-18, 0.16, 12),
      new THREE.Vector3(24, 0.16, 56),
      new THREE.Vector3(-62, 0.16, -24),
      new THREE.Vector3(62, 0.16, -42),
      new THREE.Vector3(
        sortedByHeight[8].centerX,
        sortedByHeight[8].height,
        sortedByHeight[8].centerZ
      ),
    ];

    const robberJacketMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const robberMaskMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
    const robberRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const webWrapMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.45,
      wireframe: true,
    });

    robberSpots.forEach((pos, idx) => {
      const g = new THREE.Group();
      g.position.copy(pos);

      const legs = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.78, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })
      );
      legs.position.y = 0.39;
      legs.castShadow = true;

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.6, 0.3), robberJacketMat);
      torso.position.y = 1.08;
      torso.castShadow = true;

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), robberMaskMat);
      head.position.y = 1.56;
      head.castShadow = true;

      const lootBag = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
      );
      lootBag.position.set(0.32, 1.05, 0.14);

      const webWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.45, 10), webWrapMat);
      webWrap.position.y = 0.95;
      webWrap.visible = false;

      const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.85, 24), robberRingMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;

      g.add(legs, torso, head, lootBag, webWrap, ring);
      this.rootGroup.add(g);

      this.robbers.push({
        id: idx + 1,
        group: g,
        webWrap,
        ring,
        position: pos.clone(),
        homePos: pos.clone(),
        patrolAngle: idx * 1.4,
        hp: 2,
        defeated: false,
        attackCooldown: 0,
      });
    });

    // 4. 4 Rogue Security Drones hovering in city corridors (shoot webs or collide mid-swing)
    const droneSpots: THREE.Vector3[] = [
      new THREE.Vector3(0, 12, 24),
      new THREE.Vector3(-31, 18, 10),
      new THREE.Vector3(31, 22, -20),
      new THREE.Vector3(0, 26, -62),
    ];
    const droneBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.3,
      metalness: 0.8,
    });
    const droneEyeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.4,
      metalness: 0.6,
    });

    droneSpots.forEach((pos, idx) => {
      const g = new THREE.Group();
      g.position.copy(pos);

      const core = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 12), droneBodyMat);
      core.scale.set(1.2, 0.65, 1.2);
      core.castShadow = true;

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), droneEyeMat);
      eye.position.set(0, -0.05, 0.68);

      const rotors: THREE.Mesh[] = [];
      const armOffsets: [number, number][] = [
        [-0.95, -0.95],
        [0.95, -0.95],
        [-0.95, 0.95],
        [0.95, 0.95],
      ];
      for (const [ax, az] of armOffsets) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 1.3), droneBodyMat);
        arm.position.set(ax * 0.5, 0.12, az * 0.5);
        arm.rotation.y = Math.atan2(ax, az);
        g.add(arm);

        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 0.14), rotorMat);
        blade.position.set(ax, 0.26, az);
        g.add(blade);
        rotors.push(blade);
      }

      g.add(core, eye);
      this.rootGroup.add(g);

      this.drones.push({
        id: idx + 1,
        group: g,
        rotors,
        position: pos.clone(),
        homePos: pos.clone(),
        phase: idx * 1.5,
        disabled: false,
      });
    });

    // 5. 5 Aerial Skyline Ring Gates for web-swinging stunts
    const ringSpecs: { pos: THREE.Vector3; rotY: number }[] = [
      { pos: new THREE.Vector3(0, 18, 22), rotY: 0 },
      { pos: new THREE.Vector3(0, 24, -10), rotY: 0 },
      { pos: new THREE.Vector3(24, 22, -31), rotY: Math.PI / 2 },
      { pos: new THREE.Vector3(-31, 20, -28), rotY: 0 },
      { pos: new THREE.Vector3(62, 23, 10), rotY: 0 },
    ];
    const skyGateGeo = new THREE.TorusGeometry(4.2, 0.28, 12, 32);

    ringSpecs.forEach((rs, idx) => {
      const g = new THREE.Group();
      g.position.copy(rs.pos);
      g.rotation.y = rs.rotY;

      const mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.6,
      });
      const ringMesh = new THREE.Mesh(skyGateGeo, mat);
      g.add(ringMesh);
      this.rootGroup.add(g);

      this.skyRings.push({
        id: idx + 1,
        group: g,
        ringMesh,
        position: rs.pos.clone(),
        cleared: false,
      });
    });

    // 6. 3 Landmark Rooftops to reach
    const rooftopTargets = [
      { building: sortedByHeight[0], label: 'Apex Spire Roof' },
      { building: sortedByHeight[3], label: 'Skyline Tower Roof' },
      { building: sortedByHeight[14], label: 'Midtown Overlook' },
    ];

    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const beaconBeamMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    rooftopTargets.forEach((rt, idx) => {
      const pos = new THREE.Vector3(rt.building.centerX, rt.building.height, rt.building.centerZ);
      const g = new THREE.Group();
      g.position.copy(pos);

      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.6, 32), beaconRingMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.14;

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 2.6, 42, 16, 1, true),
        beaconBeamMat.clone()
      );
      beam.position.y = 21;

      g.add(ring, beam);
      this.rootGroup.add(g);

      this.rooftops.push({
        id: idx + 1,
        group: g,
        beam,
        ring,
        position: pos,
        reached: false,
        label: rt.label,
      });
    });

    // 7. 6 City Tasks & Challenges
    this.challenges = [
      {
        id: 'swing_chain',
        label: 'Chain 3 Continuous Web Swings',
        completed: false,
        progressText: '0/3',
      },
      {
        id: 'super_land',
        label: 'Superhero Landing from 20m+',
        completed: false,
        progressText: '0/1',
      },
      {
        id: 'speed_rush',
        label: 'Reach 75 km/h Swing Speed',
        completed: false,
        progressText: '0/75',
      },
      {
        id: 'high_climb',
        label: 'Scale a Skyscraper to 70m+',
        completed: false,
        progressText: '0/70m',
      },
      {
        id: 'drone_hunt',
        label: 'Web-Disable All 4 Rogue Drones',
        completed: false,
        progressText: '0/4',
      },
      {
        id: 'ring_master',
        label: 'Swing Through All 5 Skyline Gates',
        completed: false,
        progressText: '0/5',
      },
    ];
  }

  public getProgress(): MissionProgress {
    return {
      coinsCollected: this.coins.filter((c) => c.collected).length,
      coinsTotal: this.coins.length,
      civiliansRescued: this.civilians.filter((c) => c.rescued).length,
      civiliansTotal: this.civilians.length,
      robbersStopped: this.robbers.filter((r) => r.defeated).length,
      robbersTotal: this.robbers.length,
      rooftopsReached: this.rooftops.filter((b) => b.reached).length,
      rooftopsTotal: this.rooftops.length,
      dronesDisabled: this.drones.filter((d) => d.disabled).length,
      dronesTotal: this.drones.length,
      ringsCleared: this.skyRings.filter((r) => r.cleared).length,
      ringsTotal: this.skyRings.length,
      challengesCompleted: this.challenges.filter((c) => c.completed).length,
      challengesTotal: this.challenges.length,
    };
  }

  public isAllMainMissionsDone(): boolean {
    const p = this.getProgress();
    return (
      p.coinsCollected >= p.coinsTotal &&
      p.civiliansRescued >= p.civiliansTotal &&
      p.robbersStopped >= p.robbersTotal &&
      p.rooftopsReached >= p.rooftopsTotal &&
      p.dronesDisabled >= p.dronesTotal &&
      p.ringsCleared >= p.ringsTotal
    );
  }

  public getActiveObjectiveText(): string {
    const p = this.getProgress();
    if (p.robbersStopped < p.robbersTotal) {
      return `Stop enemy robbers (${p.robbersStopped}/${p.robbersTotal}) — LMB to shoot webs`;
    }
    if (p.dronesDisabled < p.dronesTotal) {
      return `Disable rogue drones (${p.dronesDisabled}/${p.dronesTotal}) — Shoot webs or swing through`;
    }
    if (p.civiliansRescued < p.civiliansTotal) {
      return `Rescue stranded civilians (${p.civiliansRescued}/${p.civiliansTotal}) — Follow cyan rings`;
    }
    if (p.ringsCleared < p.ringsTotal) {
      return `Swing through skyline gates (${p.ringsCleared}/${p.ringsTotal}) — Blue aerial rings`;
    }
    if (p.rooftopsReached < p.rooftopsTotal) {
      return `Reach skyline rooftops (${p.rooftopsReached}/${p.rooftopsTotal}) — Climb or swing to green beacons`;
    }
    if (p.coinsCollected < p.coinsTotal) {
      return `Collect spider coins (${p.coinsCollected}/${p.coinsTotal}) across the city`;
    }
    return 'All city tasks complete! Free-roam the skyline.';
  }

  public dispose(): void {
    this.scene.remove(this.rootGroup);
    this.rootGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
  }
}
