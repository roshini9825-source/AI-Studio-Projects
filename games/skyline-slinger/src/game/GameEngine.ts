import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { buildModernCity, CityWorldData } from './city';
import { MissionManager } from './missions';
import { animateSpiderHero, createSpiderHero, PlayerRig } from './player';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  BuildingCollider,
  GameScreenState,
  HudSnapshot,
  MinimapBuilding,
  MinimapMarker,
  PlayerActionState,
} from './types';

interface WebProjectile {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _wristWorld = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private city!: CityWorldData;
  private playerRig!: PlayerRig;
  private missions!: MissionManager;
  public sound: SoundEngine;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private screenState: GameScreenState = 'menu';

  // Loop & timing
  private frameId = 0;
  private lastTimestamp = 0;
  private animTime = 0;
  private elapsedMissionTime = 0;
  private hudEmitTimer = 0;
  private disposed = false;

  // Input state
  private keys: Record<string, boolean> = {};
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private isPointerLocked = false;
  private camYaw = 0;
  private camPitch = 0.28;
  private swingHeld = false;

  // Player physics state
  private playerPos = new THREE.Vector3(0, 0.2, 46);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private playerYaw = Math.PI;
  private grounded = true;
  private jumpsUsed = 0;
  private fallStartY = 0;
  private peakAirY = 0;
  private isClimbing = false;
  private climbBuilding: BuildingCollider | null = null;
  private climbNormal = new THREE.Vector3();
  private landingTimer = 0;
  private webShootTimer = 0;
  private flipTimer = 0;
  private actionState: PlayerActionState = 'idle';

  // Web swinging state
  private isSwinging = false;
  private swingAnchor = new THREE.Vector3();
  private swingLength = 20;
  private swingCombo = 0;
  private swingLineMesh!: THREE.Mesh;
  private swingReticleMesh!: THREE.Mesh;
  private candidateAnchor: THREE.Vector3 | null = null;

  // Combat, projectiles & effects
  private projectiles: WebProjectile[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private projectileGeo = new THREE.SphereGeometry(0.18, 8, 8);
  private projectileMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  // Stats
  private health = 100;
  private maxHealth = 100;
  private webEnergy = 100;
  private maxWebEnergy = 100;
  private score = 0;
  private invulnTimer = 0;
  private damageFlash = 0;
  private notification: string | null = null;
  private notificationTimer = 0;
  private maxSpeedRecorded = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.sound = new SoundEngine();

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.25, 950);

    // Procedural studio reflections for metallic glass skyscrapers & hero accents
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer);
    this.initWorld();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
    this.lastTimestamp = performance.now();
    this.tick();
  }

  private initWorld(): void {
    this.city = buildModernCity(this.scene, this.textures);
    this.playerRig = createSpiderHero(this.textures);
    this.scene.add(this.playerRig.group);
    this.missions = new MissionManager(this.scene, this.city.buildings);

    // Dynamic 3D web line (unit cylinder scaled between wrist and anchor)
    const webGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
    const webMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.4,
      roughness: 0.3,
    });
    this.swingLineMesh = new THREE.Mesh(webGeo, webMat);
    this.swingLineMesh.visible = false;
    this.scene.add(this.swingLineMesh);

    // 3D Swing target indicator ring
    this.swingReticleMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.88, 20),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
      })
    );
    this.swingReticleMesh.visible = false;
    this.scene.add(this.swingReticleMesh);

    this.resetPlayerState();
  }

  private resetPlayerState(): void {
    this.playerPos.set(0, 0.2, 46);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.26;
    this.grounded = true;
    this.jumpsUsed = 0;
    this.fallStartY = 0;
    this.peakAirY = 0;
    this.isClimbing = false;
    this.climbBuilding = null;
    this.isSwinging = false;
    this.swingHeld = false;
    this.swingCombo = 0;
    this.landingTimer = 0;
    this.webShootTimer = 0;
    this.flipTimer = 0;
    this.health = this.maxHealth;
    this.webEnergy = this.maxWebEnergy;
    this.score = 0;
    this.elapsedMissionTime = 0;
    this.invulnTimer = 0;
    this.damageFlash = 0;
    this.maxSpeedRecorded = 0;
    this.notification = null;
    this.notificationTimer = 0;
    this.swingLineMesh.visible = false;

    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];
    this.shockwaves.forEach((s) => {
      this.scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      (s.mesh.material as THREE.Material).dispose();
    });
    this.shockwaves = [];

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.updateCamera(1);
  }

  public getBuildingFootprints(): MinimapBuilding[] {
    return this.city.buildings.map((b) => ({
      x: b.centerX,
      z: b.centerZ,
      w: b.width,
      d: b.depth,
      h: b.height,
    }));
  }

  public startGame(): void {
    this.sound.unlock();
    this.sound.startMusic();
    this.screenState = 'playing';
    this.requestLockSafe();
    this.notify('Patrol started! Swing with Right-Click, shoot webs with Left-Click.');
    this.emitHud();
  }

  public resumeGame(): void {
    this.sound.unlock();
    this.sound.startMusic();
    this.screenState = 'playing';
    this.requestLockSafe();
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.screenState !== 'playing') return;
    this.screenState = 'paused';
    this.swingHeld = false;
    this.releaseWebSwing();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public restartGame(): void {
    this.missions.dispose();
    this.missions = new MissionManager(this.scene, this.city.buildings);
    this.resetPlayerState();
    this.screenState = 'playing';
    this.sound.unlock();
    this.sound.startMusic();
    this.requestLockSafe();
    this.notify('City Patrol restarted!');
    this.emitHud();
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    return next;
  }

  public continueFreeRoam(): void {
    if (this.screenState === 'victory') {
      this.screenState = 'playing';
      this.requestLockSafe();
      this.emitHud();
    }
  }

  private requestLockSafe(): void {
    try {
      const p = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Pointer lock can be declined in sandboxed iframes; drag-to-look remains active
        });
      }
    } catch {
      // Fallback drag-to-look handles pointer-lock restriction
    }
  }

  private notify(msg: string): void {
    this.notification = msg;
    this.notificationTimer = 3.2;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.handleMouseDown);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handlePointerLockChange = () => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.screenState === 'playing') {
        this.pauseGame();
        return;
      } else if (this.screenState === 'paused') {
        this.resumeGame();
        return;
      }
    }

    if (this.screenState !== 'playing') return;

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }

    const wasDown = this.keys[e.code];
    this.keys[e.code] = true;

    if (!wasDown && e.code === 'Space') {
      this.triggerJump();
    }
    if (!wasDown && (e.code === 'KeyQ' || e.code === 'KeyF')) {
      this.shootWebProjectile();
    }
    if (!wasDown && e.code === 'KeyE') {
      this.swingHeld = true;
      this.tryStartWebSwing();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
    if (e.code === 'KeyE') {
      this.swingHeld = false;
      this.releaseWebSwing();
    }
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.screenState !== 'playing') return;
    this.sound.unlock();

    if (!this.isPointerLocked) {
      this.requestLockSafe();
    }

    if (e.button === 0) {
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.shootWebProjectile();
    } else if (e.button === 2) {
      this.swingHeld = true;
      this.tryStartWebSwing();
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.isDraggingLook = false;
    } else if (e.button === 2) {
      this.swingHeld = false;
      this.releaseWebSwing();
    }
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.screenState !== 'playing') return;

    let dx = 0;
    let dy = 0;
    if (this.isPointerLocked) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (this.isDraggingLook || e.buttons > 0) {
      dx = e.clientX - this.lastPointerX;
      dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }

    if (dx !== 0 || dy !== 0) {
      this.camYaw -= dx * 0.0032;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0026, -0.45, 1.12);
    }
  };

  private triggerJump(): void {
    if (this.isSwinging) {
      // Jump-boost off web swing!
      this.releaseWebSwing();
      this.playerVel.y = Math.max(this.playerVel.y + 10, 15);
      this.jumpsUsed = 1;
      this.sound.playJump(false);
      return;
    }

    if (this.isClimbing) {
      // Wall leap!
      this.isClimbing = false;
      this.climbBuilding = null;
      this.playerVel.copy(this.climbNormal).multiplyScalar(14);
      this.playerVel.y = 16;
      this.grounded = false;
      this.jumpsUsed = 1;
      this.peakAirY = this.playerPos.y;
      this.sound.playJump(false);
      return;
    }

    if (this.grounded) {
      this.grounded = false;
      this.playerVel.y = 15.5;
      this.jumpsUsed = 1;
      this.peakAirY = this.playerPos.y;
      this.landingTimer = 0;
      this.sound.playJump(false);
    } else if (this.jumpsUsed < 2) {
      this.playerVel.y = 14.5;
      this.jumpsUsed = 2;
      this.flipTimer = 0.55;
      this.sound.playJump(true);
    }
  }

  private shootWebProjectile(): void {
    if (this.webEnergy < 8) return;
    this.webEnergy = Math.max(0, this.webEnergy - 8);
    this.webShootTimer = 0.22;
    this.sound.playWebShoot();

    // Aim forward from camera look direction, with generous assist toward nearby robbers
    this.camera.getWorldDirection(_forward);
    const origin = _v1.copy(this.playerPos).add(new THREE.Vector3(0, 1.35, 0));

    let bestDir = _forward.clone().normalize();
    let bestScore = 0.88; // cosine threshold for aim assist
    for (const r of this.missions.robbers) {
      if (r.defeated) continue;
      _v2.copy(r.position).add(new THREE.Vector3(0, 1.0, 0)).sub(origin);
      const dist = _v2.length();
      if (dist > 55) continue;
      _v2.divideScalar(dist);
      const dot = _v2.dot(_forward);
      if (dot > bestScore) {
        bestScore = dot;
        bestDir.copy(_v2);
      }
    }
    for (const d of this.missions.drones) {
      if (d.disabled) continue;
      _v2.copy(d.position).sub(origin);
      const dist = _v2.length();
      if (dist > 60) continue;
      _v2.divideScalar(dist);
      const dot = _v2.dot(_forward);
      if (dot > bestScore) {
        bestScore = dot;
        bestDir.copy(_v2);
      }
    }

    const mesh = new THREE.Mesh(this.projectileGeo, this.projectileMat);
    mesh.position.copy(origin);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      position: origin.clone(),
      velocity: bestDir.multiplyScalar(78),
      life: 1.1,
    });
  }

  private findBestSwingAnchor(): THREE.Vector3 | null {
    this.camera.getWorldDirection(_forward);
    const eyeY = this.playerPos.y + 1.5;

    let bestPoint: THREE.Vector3 | null = null;
    let bestScore = -Infinity;

    for (const b of this.city.buildings) {
      if (b.height < this.playerPos.y + 4) continue;

      // Closest point on building horizontal footprint
      const cx = THREE.MathUtils.clamp(this.playerPos.x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(this.playerPos.z, b.minZ, b.maxZ);
      const anchorY = Math.min(b.height - 1.0, Math.max(eyeY + 14, this.playerPos.y + 20));

      const dx = cx - this.playerPos.x;
      const dy = anchorY - eyeY;
      const dz = cz - this.playerPos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (dist < 6 || dist > 68) continue;

      // Prefer anchors ahead of camera & higher up
      const dirDot = (dx * _forward.x + dz * _forward.z) / Math.max(1, Math.hypot(dx, dz));
      if (dirDot < -0.25) continue;

      const score = dirDot * 35 - Math.abs(dist - 28) * 0.45 + (anchorY - eyeY) * 0.25;
      if (score > bestScore) {
        bestScore = score;
        bestPoint = new THREE.Vector3(cx, anchorY, cz);
      }
    }

    // Also allow swinging off tall skyline cranes/overhead web-points if in wide central park
    if (!bestPoint && this.playerPos.y < 32) {
      bestPoint = new THREE.Vector3(
        this.playerPos.x + _forward.x * 24,
        this.playerPos.y + 28,
        this.playerPos.z + _forward.z * 24
      );
    }

    return bestPoint;
  }

  private tryStartWebSwing(): void {
    if (this.webEnergy < 6) return;
    const anchor = this.findBestSwingAnchor();
    if (!anchor) return;

    this.isClimbing = false;
    this.climbBuilding = null;
    this.isSwinging = true;
    this.swingAnchor.copy(anchor);
    this.swingLength = THREE.MathUtils.clamp(
      this.playerPos.distanceTo(anchor),
      10,
      46
    );
    if (this.grounded) {
      this.grounded = false;
      this.playerPos.y += 0.9;
      this.playerVel.y = Math.max(this.playerVel.y, 6);
    }
    this.swingCombo += 1;
    this.webEnergy = Math.max(0, this.webEnergy - 6);
    this.sound.playWebSwing();

    // Update Swing Combo Challenge
    const ch = this.missions.challenges.find((c) => c.id === 'swing_chain');
    if (ch && !ch.completed) {
      ch.progressText = `${Math.min(3, this.swingCombo)}/3`;
      if (this.swingCombo >= 3) {
        ch.completed = true;
        this.score += 400;
        this.health = Math.min(this.maxHealth, this.health + 20);
        this.sound.playMissionTick();
        this.notify('Challenge Complete: 3 Continuous Web Swings! (+400)');
      }
    }
  }

  private releaseWebSwing(): void {
    if (!this.isSwinging) return;
    this.isSwinging = false;
    this.swingLineMesh.visible = false;
    this.sound.playWebRelease();
    // Smooth launch arc on release
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (horizSpeed > 10 && this.playerVel.y > -4) {
      this.playerVel.y += 4.5;
    }
    this.jumpsUsed = 1;
    this.peakAirY = Math.max(this.peakAirY, this.playerPos.y);
  }

  private spawnShockwave(pos: THREE.Vector3): void {
    const geo = new THREE.RingGeometry(0.4, 1.2, 28);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.12, pos.z);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, age: 0, maxAge: 0.45 });
  }

  private triggerSuperheroLanding(dropHeight: number): void {
    this.landingTimer = 0.52;
    this.sound.playLanding();
    this.spawnShockwave(this.playerPos);

    // Shockwave knocks out nearby robbers!
    for (const r of this.missions.robbers) {
      if (r.defeated) continue;
      if (r.position.distanceTo(this.playerPos) < 6.8) {
        this.defeatRobber(r);
      }
    }

    if (dropHeight >= 20) {
      const ch = this.missions.challenges.find((c) => c.id === 'super_land');
      if (ch && !ch.completed) {
        ch.completed = true;
        ch.progressText = '1/1';
        this.score += 400;
        this.sound.playMissionTick();
        this.notify('Challenge Complete: Superhero Landing from 20m+! (+400)');
      }
    }
  }

  private defeatRobber(r: (typeof this.missions.robbers)[number]): void {
    if (r.defeated) return;
    r.defeated = true;
    r.webWrap.visible = true;
    r.ring.visible = false;
    r.group.rotation.x = Math.PI / 2.2;
    r.group.position.y += 0.25;
    this.score += 300;
    this.sound.playRobberHit();
    this.sound.playMissionTick();
    this.notify('Robber webbed and stopped! (+300)');
    this.checkVictory();
  }

  private disableDrone(d: (typeof this.missions.drones)[number]): void {
    if (d.disabled) return;
    d.disabled = true;
    d.group.visible = false;
    this.spawnShockwave(d.position);
    this.score += 250;
    this.sound.playRobberHit();

    const ch = this.missions.challenges.find((c) => c.id === 'drone_hunt');
    if (ch && !ch.completed) {
      const done = this.missions.drones.filter((item) => item.disabled).length;
      ch.progressText = `${done}/${this.missions.drones.length}`;
      if (done >= this.missions.drones.length) {
        ch.completed = true;
        this.score += 400;
        this.sound.playMissionTick();
        this.notify('Task Complete: All 4 Rogue Drones Disabled! (+400)');
        this.checkVictory();
        return;
      }
    }
    this.notify(`Rogue Drone disabled! (${this.missions.getProgress().dronesDisabled}/${this.missions.drones.length})`);
    this.checkVictory();
  }

  private checkVictory(): void {
    if (this.screenState === 'playing' && this.missions.isAllMainMissionsDone()) {
      this.screenState = 'victory';
      this.sound.playMissionTick();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.emitHud();
    }
  }

  private stepPhysics(dt: number): void {
    this.elapsedMissionTime += dt;
    this.animTime += dt;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
    if (this.landingTimer > 0) this.landingTimer = Math.max(0, this.landingTimer - dt);
    if (this.webShootTimer > 0) this.webShootTimer = Math.max(0, this.webShootTimer - dt);
    if (this.flipTimer > 0) this.flipTimer = Math.max(0, this.flipTimer - dt);
    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) this.notification = null;
    }

    // Regenerate Web Energy smoothly
    this.webEnergy = Math.min(this.maxWebEnergy, this.webEnergy + (this.isSwinging ? 3 : 14) * dt);

    // Camera-relative movement input
    const moveZ = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const moveX = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
    const isSprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);

    _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    _v1.set(0, 0, 0).addScaledVector(_forward, moveZ).addScaledVector(_right, moveX);
    const hasMoveInput = _v1.lengthSq() > 0.001;
    if (hasMoveInput) _v1.normalize();

    // Update swing candidate reticle when airborne or looking at buildings
    this.candidateAnchor = !this.isSwinging ? this.findBestSwingAnchor() : null;
    if (this.candidateAnchor && !this.grounded) {
      this.swingReticleMesh.visible = true;
      this.swingReticleMesh.position.copy(this.candidateAnchor);
      this.swingReticleMesh.lookAt(this.camera.position);
    } else {
      this.swingReticleMesh.visible = false;
    }

    // Re-trigger continuous swing if holding RMB & not swinging yet
    if (this.swingHeld && !this.isSwinging && !this.grounded && this.playerVel.y < 8) {
      this.tryStartWebSwing();
    }

    // --- MOVEMENT MODES ---
    if (this.isClimbing && this.climbBuilding) {
      const b = this.climbBuilding;
      this.playerVel.set(0, 0, 0);
      const climbSpeed = isSprinting ? 16 : 11;

      // Climb up/down with W/S, strafe along wall tangent with A/D
      this.playerPos.y += moveZ * climbSpeed * dt;
      _v2.crossVectors(_up, this.climbNormal).normalize(); // wall tangent
      this.playerPos.addScaledVector(_v2, moveX * climbSpeed * 0.7 * dt);

      // Keep glued flush to wall surface
      const r = 0.48;
      if (Math.abs(this.climbNormal.x) > 0.5) {
        this.playerPos.x = this.climbNormal.x > 0 ? b.maxX + r : b.minX - r;
        this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, b.minZ - r, b.maxZ + r);
        if (this.playerPos.z <= b.minZ - r + 0.02 || this.playerPos.z >= b.maxZ + r - 0.02) {
          this.isClimbing = false;
        }
      } else {
        this.playerPos.z = this.climbNormal.z > 0 ? b.maxZ + r : b.minZ - r;
        this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, b.minX - r, b.maxX + r);
        if (this.playerPos.x <= b.minX - r + 0.02 || this.playerPos.x >= b.maxX + r - 0.02) {
          this.isClimbing = false;
        }
      }

      // Face into the building wall
      this.playerYaw = Math.atan2(-this.climbNormal.x, -this.climbNormal.z) + Math.PI;

      // Vault onto rooftop at top!
      if (this.playerPos.y >= b.height) {
        this.playerPos.y = b.height + 0.05;
        this.playerPos.addScaledVector(this.climbNormal, -1.6);
        this.isClimbing = false;
        this.climbBuilding = null;
        this.grounded = true;
        this.jumpsUsed = 0;
        this.playerVel.y = 0;
      } else if (this.playerPos.y <= 0.16 && moveZ < 0) {
        this.isClimbing = false;
        this.climbBuilding = null;
      }

      this.actionState = 'climb';
    } else if (this.isSwinging) {
      // Pendulum / rope physics
      this.playerVel.y -= 28 * dt;

      // Forward swing pump boost
      if (hasMoveInput) {
        this.playerVel.addScaledVector(_v1, 24 * dt);
      } else {
        this.playerVel.addScaledVector(_forward, 12 * dt);
      }

      // Gradually reel in slightly if very low so we clear rooftops/traffic
      if (this.playerPos.y < 14 && this.swingLength > 12) {
        this.swingLength -= 5 * dt;
      }

      this.playerPos.addScaledVector(this.playerVel, dt);

      // Enforce rope length constraint
      _v2.copy(this.playerPos).sub(this.swingAnchor);
      const dist = _v2.length();
      if (dist > this.swingLength && dist > 0.001) {
        _v2.divideScalar(dist); // unit vector from anchor -> player
        this.playerPos.copy(this.swingAnchor).addScaledVector(_v2, this.swingLength);
        const radialVel = this.playerVel.dot(_v2);
        if (radialVel > 0) {
          this.playerVel.addScaledVector(_v2, -radialVel);
        }
      }

      // Air drag cap
      const speed = this.playerVel.length();
      if (speed > 44) {
        this.playerVel.multiplyScalar(44 / speed);
      }

      // Prevent clipping into street or building sides during low/tight swings
      if (this.playerPos.y < 0.35) {
        this.playerPos.y = 0.35;
        if (this.playerVel.y < 0) this.playerVel.y = Math.max(2, -this.playerVel.y * 0.25);
      }
      const rSwing = 0.5;
      for (const b of this.city.buildings) {
        if (
          this.playerPos.y < b.height - 0.3 &&
          this.playerPos.x + rSwing > b.minX &&
          this.playerPos.x - rSwing < b.maxX &&
          this.playerPos.z + rSwing > b.minZ &&
          this.playerPos.z - rSwing < b.maxZ
        ) {
          const penLeft = this.playerPos.x + rSwing - b.minX;
          const penRight = b.maxX - (this.playerPos.x - rSwing);
          const penFront = this.playerPos.z + rSwing - b.minZ;
          const penBack = b.maxZ - (this.playerPos.z - rSwing);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) {
            this.playerPos.x = b.minX - rSwing;
            if (this.playerVel.x > 0) this.playerVel.x = 0;
          } else if (minPen === penRight) {
            this.playerPos.x = b.maxX + rSwing;
            if (this.playerVel.x < 0) this.playerVel.x = 0;
          } else if (minPen === penFront) {
            this.playerPos.z = b.minZ - rSwing;
            if (this.playerVel.z > 0) this.playerVel.z = 0;
          } else {
            this.playerPos.z = b.maxZ + rSwing;
            if (this.playerVel.z < 0) this.playerVel.z = 0;
          }
        }
      }

      const horizLen = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (horizLen > 1.2) {
        const targetYaw = Math.atan2(this.playerVel.x, this.playerVel.z) + Math.PI;
        this.playerYaw = this.lerpAngle(this.playerYaw, targetYaw, 10 * dt);
      }

      this.actionState = 'swing';

      // Update 3D web rope visual
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerYaw;
      this.playerRig.group.updateMatrixWorld(true);
      this.playerRig.rightWristAnchor.getWorldPosition(_wristWorld);

      _v3.copy(this.swingAnchor).sub(_wristWorld);
      const ropeVisualLen = _v3.length();
      this.swingLineMesh.visible = true;
      this.swingLineMesh.position.copy(_wristWorld).addScaledVector(_v3, 0.5);
      this.swingLineMesh.scale.set(1, ropeVisualLen, 1);
      _v3.normalize();
      this.swingLineMesh.quaternion.setFromUnitVectors(_up, _v3);
    } else {
      // Standard ground / air movement
      const targetSpeed = hasMoveInput ? (isSprinting ? 17.5 : 8.8) : 0;
      const accel = this.grounded ? 16 : 6.5;

      const targetVx = _v1.x * targetSpeed;
      const targetVz = _v1.z * targetSpeed;

      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, accel, dt);

      if (!this.grounded) {
        this.playerVel.y -= 31 * dt;
        this.peakAirY = Math.max(this.peakAirY, this.playerPos.y);
      }

      this.playerPos.addScaledVector(this.playerVel, dt);

      if (hasMoveInput) {
        const targetYaw = Math.atan2(_v1.x, _v1.z) + Math.PI;
        this.playerYaw = this.lerpAngle(this.playerYaw, targetYaw, 12 * dt);
      }

      // Resolve building collisions (rooftops + climbable walls)
      this.resolveBuildingAndGroundCollisions(hasMoveInput);

      // Determine procedural animation state
      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (this.landingTimer > 0 && this.grounded) {
        this.actionState = 'landing';
      } else if (!this.grounded) {
        if (this.flipTimer > 0) this.actionState = 'doubleJump';
        else if (this.playerVel.y > 1.5) this.actionState = 'jump';
        else this.actionState = 'fall';
      } else if (horizSpeed > 11.5) {
        this.actionState = 'run';
      } else if (horizSpeed > 1.1) {
        this.actionState = 'walk';
      } else {
        this.actionState = 'idle';
      }
    }

    // Clamp to city island bounds
    const bound = this.city.cityBounds;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -bound, bound);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -bound, bound);

    // Check swing speed challenge
    const speedKmh = this.playerVel.length() * 3.6;
    if (speedKmh > this.maxSpeedRecorded) this.maxSpeedRecorded = speedKmh;
    const speedCh = this.missions.challenges.find((c) => c.id === 'speed_rush');
    if (speedCh && !speedCh.completed) {
      speedCh.progressText = `${Math.min(75, Math.round(this.maxSpeedRecorded))}/75`;
      if (this.maxSpeedRecorded >= 75) {
        speedCh.completed = true;
        this.score += 400;
        this.sound.playMissionTick();
        this.notify('Challenge Complete: 75+ km/h Skyline Speed! (+400)');
      }
    }

    // Check high-altitude skyscraper climb task (70m+)
    const climbCh = this.missions.challenges.find((c) => c.id === 'high_climb');
    if (climbCh && !climbCh.completed) {
      const alt = Math.max(0, Math.round(this.playerPos.y));
      const bestShown = Math.max(parseInt(climbCh.progressText, 10) || 0, Math.min(70, alt));
      climbCh.progressText = `${bestShown}/70m`;
      if (this.playerPos.y >= 70) {
        climbCh.completed = true;
        climbCh.progressText = '70/70m';
        this.score += 400;
        this.sound.playMissionTick();
        this.notify('Task Complete: Reached 70m+ Skyscraper Altitude! (+400)');
      }
    }

    // Update hero mesh & contact shadow height
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
    const groundY = this.getGroundHeightAt(this.playerPos.x, this.playerPos.z);
    const heightAboveSurface = Math.max(0, this.playerPos.y - groundY);
    this.playerRig.contactShadow.position.y = -heightAboveSurface + 0.04;
    const shadowScale = THREE.MathUtils.clamp(1 - heightAboveSurface * 0.045, 0.25, 1);
    this.playerRig.contactShadow.scale.setScalar(shadowScale);
    (this.playerRig.contactShadow.material as THREE.MeshBasicMaterial).opacity =
      0.48 * shadowScale;

    const flipProgress = this.flipTimer > 0 ? 1 - this.flipTimer / 0.55 : 0;
    animateSpiderHero(
      this.playerRig,
      this.actionState,
      this.animTime,
      dt,
      THREE.MathUtils.clamp(speedKmh / 90, 0, 1),
      this.webShootTimer,
      flipProgress
    );

    // Update dynamic entities, traffic, projectiles, missions & shadow camera
    this.updateTraffic(dt);
    this.updateProjectiles(dt);
    this.updateMissions(dt);
    this.updateShockwaves(dt);

    // Keep directional sun shadow camera centered near player for crisp shadows everywhere
    this.city.sunLight.position.set(
      this.playerPos.x + 90,
      160,
      this.playerPos.z + 80
    );
    this.city.sunLight.target.position.copy(this.playerPos);
    this.city.sunLight.target.updateMatrixWorld();

    this.updateCamera(dt);
  }

  private getGroundHeightAt(x: number, z: number): number {
    let h = 0.02;
    // Sidewalks sit at y = 0.16 inside blocks
    for (const b of this.city.buildings) {
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        if (this.playerPos.y >= b.height - 1.2) {
          h = Math.max(h, b.height);
        }
      }
    }
    return h;
  }

  private resolveBuildingAndGroundCollisions(hasMoveInput: boolean): void {
    const r = 0.48;
    let supportY = 0.02;
    if (Math.abs(this.playerPos.x) < 185 && Math.abs(this.playerPos.z) < 185) {
      // Check if standing on block sidewalk grid
      const modX = Math.abs(((this.playerPos.x + 155 + 31) % 62) - 31);
      const modZ = Math.abs(((this.playerPos.z + 155 + 31) % 62) - 31);
      if (modX < 22 && modZ < 22) supportY = 0.16;
    }

    for (const b of this.city.buildings) {
      if (
        this.playerPos.x + r > b.minX &&
        this.playerPos.x - r < b.maxX &&
        this.playerPos.z + r > b.minZ &&
        this.playerPos.z - r < b.maxZ
      ) {
        // Check rooftop landing
        if (this.playerPos.y >= b.height - 1.1 && this.playerVel.y <= 1) {
          supportY = Math.max(supportY, b.height);
          continue;
        }

        if (this.playerPos.y < b.height - 0.5) {
          // Push out along shallowest axis
          const penLeft = this.playerPos.x + r - b.minX;
          const penRight = b.maxX - (this.playerPos.x - r);
          const penFront = this.playerPos.z + r - b.minZ;
          const penBack = b.maxZ - (this.playerPos.z - r);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);

          if (minPen === penLeft) {
            this.playerPos.x = b.minX - r;
            this.climbNormal.set(-1, 0, 0);
            if (this.playerVel.x > 0) this.playerVel.x = 0;
          } else if (minPen === penRight) {
            this.playerPos.x = b.maxX + r;
            this.climbNormal.set(1, 0, 0);
            if (this.playerVel.x < 0) this.playerVel.x = 0;
          } else if (minPen === penFront) {
            this.playerPos.z = b.minZ - r;
            this.climbNormal.set(0, 0, -1);
            if (this.playerVel.z > 0) this.playerVel.z = 0;
          } else {
            this.playerPos.z = b.maxZ + r;
            this.climbNormal.set(0, 0, 1);
            if (this.playerVel.z < 0) this.playerVel.z = 0;
          }

          // Engage wall-climbing when pressing forward against any building!
          if (hasMoveInput && (this.keys['KeyW'] || this.keys['ArrowUp'])) {
            this.isClimbing = true;
            this.climbBuilding = b;
            this.grounded = false;
            this.jumpsUsed = 0;
            this.swingCombo = 0;
            return;
          }
        }
      }
    }

    if (this.playerPos.y <= supportY) {
      const wasAirborne = !this.grounded;
      const dropHeight = this.peakAirY - supportY;
      this.playerPos.y = supportY;

      if (wasAirborne && this.playerVel.y < -15 && dropHeight > 8) {
        this.triggerSuperheroLanding(dropHeight);
      }

      this.playerVel.y = 0;
      this.grounded = true;
      this.jumpsUsed = 0;
      this.swingCombo = 0;
      this.fallStartY = supportY;
      this.peakAirY = supportY;
    } else if (this.playerPos.y > supportY + 0.12) {
      if (this.grounded) {
        this.grounded = false;
        this.fallStartY = this.playerPos.y;
        this.peakAirY = this.playerPos.y;
      }
    }
  }

  private updateTraffic(dt: number): void {
    for (const v of this.city.vehicles) {
      const delta = v.dir * v.speed * dt;
      if (v.axis === 'x') {
        v.group.position.x += delta;
        if (v.group.position.x > v.limit) v.group.position.x = -v.limit;
        if (v.group.position.x < -v.limit) v.group.position.x = v.limit;
      } else {
        v.group.position.z += delta;
        if (v.group.position.z > v.limit) v.group.position.z = -v.limit;
        if (v.group.position.z < -v.limit) v.group.position.z = v.limit;
      }
      for (const w of v.wheels) {
        w.rotation.x += v.speed * dt * 2.1;
      }

      // Check street collision with player
      if (this.playerPos.y < 1.6 && this.invulnTimer <= 0) {
        const dx = Math.abs(this.playerPos.x - v.group.position.x);
        const dz = Math.abs(this.playerPos.z - v.group.position.z);
        const boundX = v.axis === 'x' ? v.halfD : v.halfW;
        const boundZ = v.axis === 'x' ? v.halfW : v.halfD;
        if (dx < boundX + 0.45 && dz < boundZ + 0.45) {
          this.applyDamage(10, 'Watch out for city traffic!');
          this.playerVel.y = 8;
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);

      let hit = false;
      // Check robber hit
      for (const r of this.missions.robbers) {
        if (r.defeated) continue;
        _v1.copy(r.position).add(new THREE.Vector3(0, 1.0, 0));
        if (p.position.distanceTo(_v1) < 1.45) {
          r.hp -= 1;
          hit = true;
          this.sound.playRobberHit();
          if (r.hp <= 0) {
            this.defeatRobber(r);
          } else {
            this.notify('Robber hit with web! One more shot to trap!');
          }
          break;
        }
      }

      // Check drone hit
      if (!hit) {
        for (const d of this.missions.drones) {
          if (d.disabled) continue;
          if (p.position.distanceTo(d.position) < 1.75) {
            hit = true;
            this.disableDrone(d);
            break;
          }
        }
      }

      // Check building hit
      if (!hit) {
        for (const b of this.city.buildings) {
          if (
            p.position.x >= b.minX &&
            p.position.x <= b.maxX &&
            p.position.z >= b.minZ &&
            p.position.z <= b.maxZ &&
            p.position.y <= b.height
          ) {
            hit = true;
            break;
          }
        }
      }

      if (hit || p.life <= 0 || p.position.y < 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateMissions(dt: number): void {
    // Coins
    for (const c of this.missions.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 2.4;
      c.mesh.position.y = c.position.y + Math.sin(this.animTime * 3 + c.phase) * 0.25;
      if (this.playerPos.distanceTo(c.mesh.position) < 2.2) {
        c.collected = true;
        c.mesh.visible = false;
        this.score += 100;
        this.webEnergy = Math.min(this.maxWebEnergy, this.webEnergy + 15);
        this.sound.playCoin();
        this.notify(
          `Spider Coin collected (${this.missions.getProgress().coinsCollected}/${this.missions.coins.length})`
        );
        this.checkVictory();
      }
    }

    // Civilians
    for (const civ of this.missions.civilians) {
      if (civ.rescued) continue;
      const wave = Math.sin(this.animTime * 6 + civ.id) * 0.35;
      civ.leftArm.rotation.z = 2.5 + wave;
      civ.rightArm.rotation.z = -2.5 - wave;
      civ.ring.rotation.z += dt * 1.5;

      if (this.playerPos.distanceTo(civ.position) < 3.0) {
        civ.rescued = true;
        civ.ring.visible = false;
        civ.leftArm.rotation.z = 0.2;
        civ.rightArm.rotation.z = -0.2;
        this.score += 250;
        this.health = Math.min(this.maxHealth, this.health + 15);
        this.sound.playMissionTick();
        this.notify('Civilian rescued! +15 Health (+250)');
        this.checkVictory();
      }
    }

    // Robbers
    for (const r of this.missions.robbers) {
      if (r.defeated) continue;
      r.patrolAngle += dt * 1.25;
      const px = r.homePos.x + Math.cos(r.patrolAngle) * 3.5;
      const pz = r.homePos.z + Math.sin(r.patrolAngle) * 3.5;
      r.position.set(px, r.homePos.y, pz);
      r.group.position.copy(r.position);
      r.group.rotation.y = -r.patrolAngle;

      if (r.attackCooldown > 0) r.attackCooldown -= dt;
      const dist = this.playerPos.distanceTo(r.position);
      if (dist < 2.2 && r.attackCooldown <= 0 && this.invulnTimer <= 0) {
        r.attackCooldown = 1.25;
        this.applyDamage(14, 'Attacked by robber! Shoot webs with Left-Click!');
      }
    }

    // Rogue Drones
    for (const d of this.missions.drones) {
      if (d.disabled) continue;
      d.position.y = d.homePos.y + Math.sin(this.animTime * 2.5 + d.phase) * 1.4;
      d.position.x = d.homePos.x + Math.cos(this.animTime * 1.2 + d.phase) * 3.0;
      d.group.position.copy(d.position);
      d.group.rotation.y += dt * 1.4;
      for (const rot of d.rotors) {
        rot.rotation.y += dt * 22;
      }

      if (this.playerPos.distanceTo(d.position) < 2.6) {
        this.disableDrone(d);
      }
    }

    // Aerial Skyline Ring Gates
    for (const sr of this.missions.skyRings) {
      if (sr.cleared) continue;
      sr.ringMesh.rotation.z += dt * 1.6;
      if (this.playerPos.distanceTo(sr.position) < 4.7) {
        sr.cleared = true;
        sr.group.visible = false;
        this.score += 200;
        this.webEnergy = this.maxWebEnergy;
        this.sound.playCoin();

        const ch = this.missions.challenges.find((c) => c.id === 'ring_master');
        if (ch && !ch.completed) {
          const done = this.missions.skyRings.filter((r) => r.cleared).length;
          ch.progressText = `${done}/${this.missions.skyRings.length}`;
          if (done >= this.missions.skyRings.length) {
            ch.completed = true;
            this.score += 400;
            this.sound.playMissionTick();
            this.notify('Task Complete: All 5 Skyline Gates Cleared! (+400)');
            this.checkVictory();
            continue;
          }
        }
        this.notify(`Skyline Gate cleared! Web Energy refilled (${this.missions.getProgress().ringsCleared}/${this.missions.skyRings.length})`);
        this.checkVictory();
      }
    }

    // Rooftop Beacons
    for (const rt of this.missions.rooftops) {
      if (rt.reached) continue;
      rt.ring.rotation.z += dt * 1.2;
      const horizDist = Math.hypot(
        this.playerPos.x - rt.position.x,
        this.playerPos.z - rt.position.z
      );
      if (horizDist < 6.5 && Math.abs(this.playerPos.y - rt.position.y) < 3.5) {
        rt.reached = true;
        rt.beam.visible = false;
        (rt.ring.material as THREE.MeshBasicMaterial).color.setHex(0x94a3b8);
        this.score += 350;
        this.sound.playMissionTick();
        this.notify(`Rooftop Reached: ${rt.label}! (+350)`);
        this.checkVictory();
      }
    }
  }

  private updateShockwaves(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += dt;
      const t = s.age / s.maxAge;
      if (t >= 1) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      } else {
        s.mesh.scale.setScalar(1 + t * 5.5);
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      }
    }
  }

  private applyDamage(amount: number, msg: string): void {
    this.health = Math.max(0, this.health - amount);
    this.invulnTimer = 0.9;
    this.damageFlash = 1.0;
    this.sound.playDamage();
    this.notify(msg);

    if (this.health <= 0 && this.screenState === 'playing') {
      this.screenState = 'gameover';
      this.swingHeld = false;
      this.releaseWebSwing();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.emitHud();
    }
  }

  private updateCamera(dt: number): void {
    const speed = this.playerVel.length();
    const targetFov = THREE.MathUtils.clamp(62 + (speed - 12) * 0.45, 62, 78);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    // Third-person orbit camera behind the superhero
    const camDist = this.isSwinging ? 8.2 : 6.8;
    const lookY = this.playerPos.y + 1.55;

    const horizDist = Math.cos(this.camPitch) * camDist;
    const offsetY = Math.sin(this.camPitch) * camDist;

    _desiredCamPos.set(
      this.playerPos.x + Math.sin(this.camYaw) * horizDist,
      Math.max(1.2, lookY + offsetY),
      this.playerPos.z + Math.cos(this.camYaw) * horizDist
    );

    if (dt >= 1) {
      this.camera.position.copy(_desiredCamPos);
    } else {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _desiredCamPos.x, 14, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _desiredCamPos.y, 14, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _desiredCamPos.z, 14, dt);
    }

    _camTarget.set(this.playerPos.x, lookY, this.playerPos.z);
    this.camera.lookAt(_camTarget);
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, t);
  }

  private emitHud(): void {
    const markers: MinimapMarker[] = [];
    for (const c of this.missions.coins) {
      if (!c.collected) markers.push({ x: c.position.x, z: c.position.z, type: 'coin' });
    }
    for (const civ of this.missions.civilians) {
      if (!civ.rescued) markers.push({ x: civ.position.x, z: civ.position.z, type: 'civilian' });
    }
    for (const r of this.missions.robbers) {
      if (!r.defeated) markers.push({ x: r.position.x, z: r.position.z, type: 'robber' });
    }
    for (const d of this.missions.drones) {
      if (!d.disabled) markers.push({ x: d.position.x, z: d.position.z, type: 'drone' });
    }
    for (const sr of this.missions.skyRings) {
      if (!sr.cleared) markers.push({ x: sr.position.x, z: sr.position.z, type: 'ring' });
    }
    for (const rt of this.missions.rooftops) {
      if (!rt.reached) markers.push({ x: rt.position.x, z: rt.position.z, type: 'rooftop' });
    }

    this.onHudUpdate({
      screen: this.screenState,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      webEnergy: Math.round(this.webEnergy),
      maxWebEnergy: this.maxWebEnergy,
      speedKmh: Math.round(this.playerVel.length() * 3.6),
      altitudeM: Math.max(0, Math.round(this.playerPos.y)),
      score: this.score,
      elapsedSeconds: Math.floor(this.elapsedMissionTime),
      playerAction: this.actionState,
      swingAvailable: Boolean(this.candidateAnchor),
      isSwinging: this.isSwinging,
      isClimbing: this.isClimbing,
      isPointerLocked: this.isPointerLocked,
      swingCombo: this.swingCombo,
      missions: this.missions.getProgress(),
      challenges: this.missions.challenges.map((c) => ({ ...c })),
      activeObjective: this.missions.getActiveObjectiveText(),
      notification: this.notification,
      damageFlash: this.damageFlash,
      minimap: {
        playerX: this.playerPos.x,
        playerZ: this.playerPos.z,
        playerYaw: this.playerYaw,
        camYaw: this.camYaw,
        markers,
      },
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (this.screenState === 'playing') {
      this.stepPhysics(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.065) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
    } else if (this.screenState === 'menu') {
      // Gentle scenic skyline camera orbit on main menu
      this.animTime += dt;
      this.camYaw = this.animTime * 0.14;
      this.camPitch = 0.28;
      this.updateCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.handleMouseDown);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.sound.dispose();
    this.missions.dispose();
    this.city.dispose();
    this.textures.dispose();
    this.projectileGeo.dispose();
    this.projectileMat.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
    this.renderer.dispose();
  }
}
