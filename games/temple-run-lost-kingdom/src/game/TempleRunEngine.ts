import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { getCharacterById, getCostumeForCharacter } from './characters';
import { getKingdomById, KINGDOMS } from './kingdoms';
import {
  buildExplorerMesh,
  buildPursuerMesh,
  createStoneTrackTexture,
  createWaterfallTexture,
  ExplorerAnimState,
  ExplorerRig,
  PursuerRig,
  updateExplorerPose,
  updatePursuerPose,
} from './models';
import {
  ActionSignal,
  ActivePowerUpState,
  ChallengeDefinition,
  GameMode,
  GameSettings,
  HudTelemetry,
  HumanPursuerState,
  KingdomDefinition,
  KingdomId,
  ObstacleKind,
  PowerUpType,
  RunResult,
  SaveGameData,
} from './types';

type Heading = 0 | 1 | 2 | 3; // 0: -Z, 1: +X, 2: +Z, 3: -X

const LANE_POSITIONS = [-2.2, 0, 2.2];
const TRACK_WIDTH = 6.8;
const STRAIGHT_LEN = 26;
const TURN_LEN = 7.2;

// Pre-allocated scratch math objects (Zero GC in render loop)
const _vForward = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vPlayerWorld = new THREE.Vector3();
const _vPursuerWorld = new THREE.Vector3();
const _vCamTarget = new THREE.Vector3();
const _vCamPos = new THREE.Vector3();
const _vScratch = new THREE.Vector3();

function setDirVectors(heading: Heading, outForward: THREE.Vector3, outRight: THREE.Vector3) {
  switch (heading) {
    case 0:
      outForward.set(0, 0, -1);
      outRight.set(1, 0, 0);
      break;
    case 1:
      outForward.set(1, 0, 0);
      outRight.set(0, 0, 1);
      break;
    case 2:
      outForward.set(0, 0, 1);
      outRight.set(-1, 0, 0);
      break;
    case 3:
      outForward.set(-1, 0, 0);
      outRight.set(0, 0, -1);
      break;
  }
}

function headingToYaw(heading: Heading): number {
  switch (heading) {
    case 0:
      return 0;
    case 1:
      return -Math.PI / 2;
    case 2:
      return Math.PI;
    case 3:
      return Math.PI / 2;
  }
}

interface ObstacleInstance {
  id: number;
  kind: ObstacleKind;
  sLocal: number;
  length: number;
  lanes: number[]; // blocked lanes (-1, 0, 1)
  requiresJump?: boolean;
  requiresSlide?: boolean;
  mesh: THREE.Object3D;
  dynamicMesh?: THREE.Object3D;
  hitResolved: boolean;
  passed: boolean;
  phaseOffset: number;
}

interface CollectibleInstance {
  id: number;
  kind: 'coin' | 'gem' | 'artifact' | 'powerup';
  powerUpType?: PowerUpType;
  sLocal: number;
  laneX: number;
  y: number;
  mesh: THREE.Object3D;
  collected: boolean;
  worldPos: THREE.Vector3;
}

interface TrackSegment {
  index: number;
  origin: THREE.Vector3;
  heading: Heading;
  length: number;
  kind: 'straight' | 'turn_left' | 'turn_right';
  targetHeading: Heading;
  group: THREE.Group;
  obstacles: ObstacleInstance[];
  collectibles: CollectibleInstance[];
  kingdomId: KingdomId;
}

export interface EngineCallbacks {
  onTelemetry: (hud: HudTelemetry) => void;
  onRunEnd: (result: RunResult) => void;
}

export interface StartRunConfig {
  mode: GameMode;
  kingdom: KingdomId;
  challenge?: ChallengeDefinition;
  saveData: SaveGameData;
  useHeadstart?: boolean;
}

export class TempleRunEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private isSoftwareGl: boolean;

  private frameId = 0;
  private destroyed = false;
  private clock = new THREE.Clock();
  private lastHudEmit = 0;

  // Mode: 'menu_backdrop' | 'cinematic' | 'playing' | 'caught_anim' | 'paused' | 'ended'
  private engineMode:
    | 'menu_backdrop'
    | 'cinematic'
    | 'playing'
    | 'caught_anim'
    | 'paused'
    | 'ended' = 'menu_backdrop';

  // Run Config & State
  private runConfig: StartRunConfig | null = null;
  private activeKingdom: KingdomDefinition = KINGDOMS[0];
  private settings: GameSettings;

  // World & Track
  private worldGroup = new THREE.Group();
  private segments: TrackSegment[] = [];
  private nextSegmentOrigin = new THREE.Vector3(0, 0, 0);
  private nextSegmentHeading: Heading = 0;
  private nextSegmentIndex = 0;
  private turnBalance = 0;
  private obstacleIdCounter = 1;
  private collectibleIdCounter = 1;
  private trackTextures = new Map<KingdomId, THREE.CanvasTexture>();
  private waterfallTexture: THREE.CanvasTexture;
  private torchFlames: THREE.Mesh[] = [];

  // Ambient particles
  private ambientParticles: THREE.Points | null = null;
  private ambientPositions: Float32Array | null = null;

  // Actors (Both realistic adult humans!)
  private explorerRig: ExplorerRig | null = null;
  private pursuerRig: PursuerRig | null = null;
  private relicAltarGroup: THREE.Group | null = null;

  // Player Physics & Animation State
  private currentSegArrayIdx = 0;
  private segProgress = 2;
  private currentLane = 0;
  private laneX = 0;
  private playerY = 0;
  private velY = 0;
  private wasAirborne = false;
  private jumpsUsed = 0;
  private slideTimer = 0;
  private rollTimer = 0;
  private landTimer = 0;
  private turnAnimTimer = 0;
  private turnAnimDir: -1 | 1 = 1;
  private stumbleTimer = 0;
  private invulnTimer = 0;
  private specialMoveTimer = 0;
  private specialMoveType:
    | 'wall_run_left'
    | 'wall_run_right'
    | 'rope_swing'
    | 'zipline'
    | 'climb'
    | null = null;
  private bufferedTurn: { dir: -1 | 1; timer: number } | null = null;

  // Gameplay Telemetry
  private distance = 0;
  private score = 0;
  private coins = 0;
  private gems = 0;
  private artifacts = 0;
  private obstaclesDodged = 0;
  private cleanDodgeStreak = 0;
  private health = 3;
  private maxHealth = 3;
  private baseSpeed = 14.2;
  private currentSpeed = 14.2;
  private sprintTimer = 0;
  private timeRemaining: number | null = null;
  private damageTaken = false;

  // Power-ups & Special
  private activePowerUps = new Map<PowerUpType, { remaining: number; duration: number }>();
  private specialCharge = 0;
  private specialActiveTimer = 0;
  private actionPrompt: string | null = null;
  private actionSignal: ActionSignal | null = null;
  private actionPromptTimer = 0;

  // Environmental debris burst particles
  private debrisPieces: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
  private debrisGeo = new THREE.BoxGeometry(0.18, 0.14, 0.18);

  // Human Pursuer AI State
  private pursuerDistance = 9.5; // visible human chase distance behind player (1.2m = caught, 14m = safe)
  private pursuerState: HumanPursuerState = 'following';
  private pursuerStateTimer = 0;
  private pursuerLaneX = 0;
  private pursuerY = 0;
  private pursuerAnimTime = 0;
  private pursuerFootstepAccum = 0;
  private caughtAnimTimer = 0;
  private caughtReason = '';
  private pursuerAlertCooldown = 9;

  // Camera & Cinematics
  private cameraYaw = 0;
  private cameraShakeTimer = 0;
  private cameraShakeIntensity = 0;
  private cinematicTimer = 0;
  private cinematicDuration = 3.2;
  private cinematicPhase: 'intro' | 'victory' = 'intro';
  private animTime = 0;
  private footstepAccum = 0;

  // Shared Geometries & Materials
  private coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.09, 14);
  private coinMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    metalness: 0.9,
    roughness: 0.2,
  });
  private gemGeo = new THREE.OctahedronGeometry(0.36, 0);
  private gemMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.75,
    metalness: 0.3,
    roughness: 0.1,
  });
  private artifactGeo = new THREE.TorusKnotGeometry(0.32, 0.1, 48, 8);
  private artifactMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.1,
    metalness: 0.95,
    roughness: 0.15,
  });

  // Bound event listeners
  private resizeObserver: ResizeObserver;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = settings;
    this.callbacks = callbacks;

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
      antialias: !this.isSoftwareGl && settings.graphicsQuality === 'high',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio, settings.graphicsQuality === 'high' ? 2 : 1.35)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) /
        (container.clientHeight || window.innerHeight),
      0.1,
      240
    );

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x86efac, 0x1e3a28, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe6b8, 2.35);
    this.keyLight.position.set(18, 32, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.scene.add(this.worldGroup);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    for (const k of KINGDOMS) {
      this.trackTextures.set(
        k.id,
        createStoneTrackTexture(
          k.palette.stoneHex,
          k.palette.trimHex,
          k.palette.accentEmissiveHex,
          maxAniso,
          k.footstepSurface
        )
      );
    }
    this.waterfallTexture = createWaterfallTexture();

    this.initAmbientParticles();

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(container);

    this.handleKeyDownBound = (e) => this.onKeyDown(e);
    window.addEventListener('keydown', this.handleKeyDownBound);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.onTouchMove, { passive: true });
    canvas.addEventListener('touchend', this.onTouchEnd, { passive: true });
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('mouseup', this.onMouseUp);

    this.setupMenuBackdrop(KingdomId.JUNGLE, 'kaelen', 'kaelen_classic');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.tick();
  }

  private initAmbientParticles() {
    const count = 240;
    const geo = new THREE.BufferGeometry();
    this.ambientPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.ambientPositions[i * 3 + 1] = Math.random() * 14;
      this.ambientPositions[i * 3 + 2] = (Math.random() - 0.5) * 54;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xa7f3d0,
      size: 0.17,
      transparent: true,
      opacity: 0.6,
    });
    this.ambientParticles = new THREE.Points(geo, mat);
    this.scene.add(this.ambientParticles);
  }

  private onResize() {
    if (this.destroyed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    soundEngine.updateSettings(settings);
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, settings.graphicsQuality === 'high' ? 2 : 1.35)
      );
    }
  }

  public applyKingdomAtmosphere(kingdomId: KingdomId) {
    const kingdom = getKingdomById(kingdomId);
    this.activeKingdom = kingdom;
    const p = kingdom.palette;

    this.scene.background = new THREE.Color(p.skyHex);
    this.scene.fog = new THREE.FogExp2(p.fogHex, p.fogDensity);
    this.keyLight.color.setHex(p.keyLightHex);
    this.keyLight.intensity = p.keyIntensity;
    this.hemiLight.color.setHex(p.hemiSkyHex);
    this.hemiLight.groundColor.setHex(p.hemiGroundHex);
    this.hemiLight.intensity = p.hemiIntensity;

    if (this.ambientParticles) {
      (this.ambientParticles.material as THREE.PointsMaterial).color.setHex(p.ambientParticleHex);
    }
  }

  public setupMenuBackdrop(kingdomId: KingdomId, charId: string, costumeId?: string) {
    this.engineMode = 'menu_backdrop';
    this.clearWorld();
    this.applyKingdomAtmosphere(kingdomId);

    const char = getCharacterById(charId);
    const costume = getCostumeForCharacter(charId, costumeId);
    this.explorerRig = buildExplorerMesh(char, costume);
    this.explorerRig.root.position.set(1.2, 0, -4.5);
    this.explorerRig.root.rotation.y = -0.3;
    this.scene.add(this.explorerRig.root);

    this.buildRelicAltar(new THREE.Vector3(1.6, 0, -13));

    // Normal ~1.82m human pursuer visible standing watch in the temple background
    this.pursuerRig = buildPursuerMesh(this.activeKingdom.pursuerOutfit);
    this.pursuerRig.root.position.set(-1.3, 0, -11.5);
    this.pursuerRig.root.rotation.y = 0.25;
    this.scene.add(this.pursuerRig.root);

    this.nextSegmentOrigin.set(0, 0, 10);
    this.nextSegmentHeading = 0;
    this.nextSegmentIndex = 0;
    for (let i = 0; i < 4; i++) {
      this.spawnStraightSegment(true);
    }
  }

  public startRun(config: StartRunConfig) {
    soundEngine.unlock();
    this.runConfig = config;
    this.settings = config.saveData.settings;
    this.clearWorld();
    this.applyKingdomAtmosphere(config.kingdom);

    const char = getCharacterById(config.saveData.selectedCharacterId);
    const costumeId = config.saveData.selectedCostumes[char.id];
    const costume = getCostumeForCharacter(char.id, costumeId);

    this.explorerRig = buildExplorerMesh(char, costume);
    this.scene.add(this.explorerRig.root);

    // Build realistic human pursuer dressed for this stage
    this.pursuerRig = buildPursuerMesh(this.activeKingdom.pursuerOutfit);
    this.scene.add(this.pursuerRig.root);

    // Reset physics & telemetry
    this.currentSegArrayIdx = 0;
    this.segProgress = 4;
    this.currentLane = 0;
    this.laneX = 0;
    this.playerY = 0;
    this.velY = 0;
    this.wasAirborne = false;
    this.jumpsUsed = 0;
    this.slideTimer = 0;
    this.rollTimer = 0;
    this.landTimer = 0;
    this.turnAnimTimer = 0;
    this.stumbleTimer = 0;
    this.invulnTimer = 0;
    this.specialMoveTimer = 0;
    this.specialMoveType = null;
    this.bufferedTurn = null;

    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.gems = 0;
    this.artifacts = 0;
    this.obstaclesDodged = 0;
    this.cleanDodgeStreak = 0;
    this.health = 3;
    this.maxHealth = 3;
    const diff = this.activeKingdom.difficultyFactor || 1.0;
    this.baseSpeed = (13.4 + (diff - 1) * 3.8) * char.baseStats.agility;
    this.currentSpeed = this.baseSpeed;
    this.sprintTimer = 0;
    this.damageTaken = false;
    this.timeRemaining =
      config.mode === GameMode.CHALLENGE && config.challenge
        ? config.challenge.timeLimitSeconds
        : null;

    this.activePowerUps.clear();
    this.specialCharge = 35;
    this.specialActiveTimer = 0;
    this.actionPrompt = null;
    this.actionPromptTimer = 0;

    // Human pursuer starts a realistic chase distance behind the player
    this.pursuerDistance = 6.2;
    this.pursuerState = 'following';
    this.pursuerStateTimer = 0;
    this.pursuerLaneX = 0;
    this.pursuerY = 0;
    this.caughtAnimTimer = 0;
    this.pursuerAlertCooldown = 10;

    this.cameraYaw = 0;
    this.cameraShakeTimer = 0;

    // Build initial track
    this.nextSegmentOrigin.set(0, 0, 8);
    this.nextSegmentHeading = 0;
    this.nextSegmentIndex = 0;
    this.turnBalance = 0;

    for (let i = 0; i < 9; i++) {
      const safe = i < 2;
      if (!safe && i % 4 === 3) {
        this.spawnTurnSegment();
      } else {
        this.spawnStraightSegment(safe);
      }
    }

    if (config.useHeadstart) {
      this.activatePowerUp(PowerUpType.SPEED_BOOST);
      this.activatePowerUp(PowerUpType.SHIELD);
      this.showSignal('boost');
    }

    this.buildRelicAltar(new THREE.Vector3(0, 0, -2));

    if (this.settings.cinematicsEnabled) {
      this.engineMode = 'cinematic';
      this.cinematicPhase = 'intro';
      this.cinematicTimer = 0;
      this.cinematicDuration = 3.2;
      soundEngine.playPursuerAlert();
    } else {
      this.engineMode = 'playing';
      if (this.relicAltarGroup) {
        this.scene.remove(this.relicAltarGroup);
        this.relicAltarGroup = null;
      }
    }

    soundEngine.setMusicContext(this.activeKingdom.id, 0.25);
    soundEngine.startMusic();
    this.emitHud();
  }

  public skipCinematic() {
    if (this.engineMode === 'cinematic' && this.cinematicPhase === 'intro') {
      this.engineMode = 'playing';
      if (this.relicAltarGroup) {
        this.scene.remove(this.relicAltarGroup);
        this.relicAltarGroup = null;
      }
      this.emitHud();
    }
  }

  public pauseGame() {
    if (this.engineMode === 'playing') {
      this.engineMode = 'paused';
      soundEngine.stopMusic();
    }
  }

  public resumeGame() {
    if (this.engineMode === 'paused') {
      this.engineMode = 'playing';
      this.clock.getDelta();
      soundEngine.startMusic();
    }
  }

  public useReviveTotem() {
    if (this.engineMode !== 'ended') return;
    this.engineMode = 'playing';
    this.health = 2;
    this.pursuerDistance = 9.8;
    this.pursuerState = 'recovering';
    this.pursuerStateTimer = 2.0;
    this.invulnTimer = 2.8;
    this.playerY = 0;
    this.velY = 0;
    this.activatePowerUp(PowerUpType.SHIELD);
    this.showSignal('shield');
    soundEngine.playPowerUp();
    soundEngine.startMusic();
  }

  public stopToMenu(kingdomId: KingdomId, charId: string, costumeId?: string) {
    soundEngine.stopMusic();
    this.setupMenuBackdrop(kingdomId, charId, costumeId);
  }

  private buildRelicAltar(pos: THREE.Vector3) {
    if (this.relicAltarGroup) {
      this.scene.remove(this.relicAltarGroup);
    }
    const group = new THREE.Group();
    group.position.copy(pos);

    const stoneMat = new THREE.MeshStandardMaterial({
      color: this.activeKingdom.palette.trimHex,
      roughness: 0.78,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.05, 0.9, 8), stoneMat);
    base.position.y = 0.45;
    group.add(base);

    const relic = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        metalness: 0.9,
        roughness: 0.1,
      })
    );
    relic.position.y = 1.4;
    group.add(relic);

    this.relicAltarGroup = group;
    this.scene.add(group);
  }

  private clearWorld() {
    for (const seg of this.segments) {
      this.worldGroup.remove(seg.group);
    }
    this.segments = [];
    this.torchFlames = [];
    if (this.explorerRig) {
      this.scene.remove(this.explorerRig.root);
      this.explorerRig = null;
    }
    if (this.pursuerRig) {
      this.scene.remove(this.pursuerRig.root);
      this.pursuerRig = null;
    }
    if (this.relicAltarGroup) {
      this.scene.remove(this.relicAltarGroup);
      this.relicAltarGroup = null;
    }
  }

  private spawnTurnSegment() {
    const origin = this.nextSegmentOrigin.clone();
    const heading = this.nextSegmentHeading;
    setDirVectors(heading, _vForward, _vRight);

    let turnDir: -1 | 1 = Math.random() > 0.5 ? 1 : -1;
    if (this.turnBalance >= 1) turnDir = -1;
    if (this.turnBalance <= -1) turnDir = 1;
    this.turnBalance += turnDir;

    const targetHeading = ((heading + turnDir + 4) % 4) as Heading;
    const kind = turnDir === -1 ? 'turn_left' : 'turn_right';

    const segGroup = new THREE.Group();
    segGroup.position.copy(origin);
    segGroup.rotation.y = headingToYaw(heading);

    const k = getKingdomById(this.activeKingdom.id);
    const tex = this.trackTextures.get(k.id)!;

    const deckMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.08,
    });
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(TRACK_WIDTH + 0.6, 0.9, TURN_LEN + 0.6),
      deckMat
    );
    deck.position.set(0, -0.45, -TURN_LEN / 2);
    deck.receiveShadow = true;
    segGroup.add(deck);

    const wallMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.85 });
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 0.8, 2.2, 0.7), wallMat);
    frontWall.position.set(0, 1.1, -TURN_LEN - 0.1);
    segGroup.add(frontWall);

    const oppSide = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, TURN_LEN + 0.8), wallMat);
    oppSide.position.set(
      turnDir === -1 ? TRACK_WIDTH / 2 + 0.25 : -(TRACK_WIDTH / 2 + 0.25),
      1.1,
      -TURN_LEN / 2
    );
    segGroup.add(oppSide);

    // Architectural leading torches flank the open exit corridor instead of arrow symbols
    const exitX = turnDir * (TRACK_WIDTH / 2 + 0.35);
    this.addPillarWithTorch(segGroup, exitX, -1.1, k);
    this.addPillarWithTorch(segGroup, exitX, -TURN_LEN + 0.8, k);
    this.addPillarWithTorch(segGroup, -exitX, -TURN_LEN + 0.4, k);

    this.worldGroup.add(segGroup);

    const seg: TrackSegment = {
      index: this.nextSegmentIndex++,
      origin,
      heading,
      length: TURN_LEN,
      kind,
      targetHeading,
      group: segGroup,
      obstacles: [],
      collectibles: [],
      kingdomId: k.id,
    };
    this.segments.push(seg);

    const centerPlaza = origin.clone().addScaledVector(_vForward, TURN_LEN / 2);
    setDirVectors(targetHeading, _vForward, _vRight);
    this.nextSegmentOrigin.copy(centerPlaza).addScaledVector(_vForward, TRACK_WIDTH / 2);
    this.nextSegmentHeading = targetHeading;
  }

  private spawnStraightSegment(safe = false) {
    const origin = this.nextSegmentOrigin.clone();
    const heading = this.nextSegmentHeading;
    setDirVectors(heading, _vForward, _vRight);

    let k = this.activeKingdom;
    if (this.runConfig?.mode === GameMode.ENDLESS && !safe) {
      const idx = Math.floor(this.distance / 420) % KINGDOMS.length;
      k = KINGDOMS[idx];
    }

    const segGroup = new THREE.Group();
    segGroup.position.copy(origin);
    segGroup.rotation.y = headingToYaw(heading);

    const tex = this.trackTextures.get(k.id)!;
    const deckMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: k.palette.trimHex,
      roughness: 0.82,
      metalness: 0.15,
    });

    const obstacles: ObstacleInstance[] = [];
    const collectibles: CollectibleInstance[] = [];

    const roll = safe ? 1 : Math.random();
    let hasChasm = false;
    let isNarrowBridge = false;
    const chasmStart = 10.5;
    let chasmLen = 4.5;

    if (!safe && roll < 0.28) {
      const specRoll = Math.random();
      if (specRoll < 0.24) {
        // Narrow mossy bridge (stay in center lane!)
        isNarrowBridge = true;
        this.addNarrowBridgeObstacle(segGroup, 6.5, 13.0, k, obstacles, deckMat);
        this.spawnCoinLine(segGroup, origin, heading, 8, 18.5, 0, collectibles);
      } else if (specRoll < 0.5) {
        hasChasm = true;
        chasmLen = 4.4;
        this.addBrokenBridgeObstacle(segGroup, chasmStart, chasmLen, obstacles);
        this.addCoinArc(
          segGroup,
          origin,
          heading,
          chasmStart + chasmLen / 2,
          LANE_POSITIONS[Math.floor(Math.random() * 3)],
          2.2,
          collectibles
        );
      } else if (specRoll < 0.68) {
        hasChasm = true;
        chasmLen = 7.4;
        this.addRopeSwingObstacle(segGroup, chasmStart, chasmLen, k, obstacles);
        this.addCoinArc(segGroup, origin, heading, chasmStart + chasmLen / 2, 0, 2.7, collectibles);
      } else if (specRoll < 0.85) {
        hasChasm = true;
        chasmLen = 9.0;
        this.addZiplineObstacle(segGroup, chasmStart, chasmLen, k, obstacles);
        for (let z = 2; z <= chasmLen - 1; z += 1.8) {
          this.addCoin(segGroup, origin, heading, chasmStart + z, 0, 3.1, collectibles);
        }
      } else {
        hasChasm = true;
        chasmLen = 7.4;
        const side = Math.random() > 0.5 ? -1 : 1;
        this.addWallRunObstacle(segGroup, chasmStart, chasmLen, side, k, obstacles);
        for (let z = 1.5; z <= chasmLen - 1; z += 1.8) {
          this.addCoin(segGroup, origin, heading, chasmStart + z, side * 2.2, 1.8, collectibles);
        }
      }
    }

    // Build road deck
    if (isNarrowBridge) {
      const len1 = 6.5;
      const deck1 = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.9, len1), deckMat);
      deck1.position.set(0, -0.45, -len1 / 2);
      deck1.receiveShadow = true;
      segGroup.add(deck1);

      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.9, 6.5), deckMat);
      deck2.position.set(0, -0.45, -(19.5 + 3.25));
      deck2.receiveShadow = true;
      segGroup.add(deck2);
    } else if (!hasChasm) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.9, STRAIGHT_LEN), deckMat);
      deck.position.set(0, -0.45, -STRAIGHT_LEN / 2);
      deck.receiveShadow = true;
      segGroup.add(deck);
    } else {
      const len1 = chasmStart;
      const deck1 = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.9, len1), deckMat);
      deck1.position.set(0, -0.45, -len1 / 2);
      deck1.receiveShadow = true;
      segGroup.add(deck1);

      const start2 = chasmStart + chasmLen;
      const len2 = STRAIGHT_LEN - start2;
      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.9, len2), deckMat);
      deck2.position.set(0, -0.45, -(start2 + len2 / 2));
      deck2.receiveShadow = true;
      segGroup.add(deck2);

      const hazardMat = new THREE.MeshStandardMaterial({
        color: k.palette.hazardHex,
        emissive: k.palette.hazardEmissiveHex,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      });
      const abyss = new THREE.Mesh(
        new THREE.PlaneGeometry(TRACK_WIDTH * 4, chasmLen + 4),
        hazardMat
      );
      abyss.rotation.x = -Math.PI / 2;
      abyss.position.set(0, -3.5, -(chasmStart + chasmLen / 2));
      segGroup.add(abyss);
    }

    if (!isNarrowBridge) {
      const curbL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, STRAIGHT_LEN), trimMat);
      curbL.position.set(-TRACK_WIDTH / 2 - 0.15, 0.12, -STRAIGHT_LEN / 2);
      const curbR = curbL.clone();
      curbR.position.x = TRACK_WIDTH / 2 + 0.15;
      segGroup.add(curbL, curbR);
    }

    this.decorateKingdomSegment(
      segGroup,
      k,
      hasChasm || isNarrowBridge ? chasmStart : -1,
      this.nextSegmentIndex
    );

    if (!safe && !hasChasm && !isNarrowBridge) {
      // Gradual challenge ramp: Stage 1 uses sparser obstacle slots, later stages get denser
      const slots = k.order === 1 ? [8.5, 19.5] : [7.2, 15.8, 22.4];
      for (const sPos of slots) {
        const spawnProb = k.order === 1 ? 0.68 : k.order === 2 ? 0.78 : 0.84;
        if (Math.random() < spawnProb) {
          this.spawnObstaclePattern(segGroup, origin, heading, sPos, k, obstacles, collectibles);
        } else {
          this.spawnCoinLine(
            segGroup,
            origin,
            heading,
            sPos - 2,
            sPos + 3,
            Math.floor(Math.random() * 3) - 1,
            collectibles
          );
        }
      }

      if (Math.random() < 0.34) {
        const lane = Math.floor(Math.random() * 3) - 1;
        const pTypes = [
          PowerUpType.MAGNET,
          PowerUpType.SHIELD,
          PowerUpType.SPEED_BOOST,
          PowerUpType.DOUBLE_TREASURE,
          PowerUpType.HEALTH_ORB,
        ];
        const pType = pTypes[Math.floor(Math.random() * pTypes.length)];
        this.addPowerUpCollectible(
          segGroup,
          origin,
          heading,
          12,
          LANE_POSITIONS[lane + 1],
          pType,
          collectibles
        );
      } else if (Math.random() < 0.38) {
        const lane = Math.floor(Math.random() * 3) - 1;
        const isArtifact = Math.random() < 0.24;
        this.addSpecialTreasure(
          segGroup,
          origin,
          heading,
          12,
          LANE_POSITIONS[lane + 1],
          isArtifact ? 'artifact' : 'gem',
          collectibles
        );
      }
    } else if (safe) {
      this.spawnCoinLine(segGroup, origin, heading, 8, 22, 0, collectibles);
    }

    this.worldGroup.add(segGroup);

    const seg: TrackSegment = {
      index: this.nextSegmentIndex++,
      origin,
      heading,
      length: STRAIGHT_LEN,
      kind: 'straight',
      targetHeading: heading,
      group: segGroup,
      obstacles,
      collectibles,
      kingdomId: k.id,
    };
    this.segments.push(seg);

    setDirVectors(heading, _vForward, _vRight);
    this.nextSegmentOrigin.copy(origin).addScaledVector(_vForward, STRAIGHT_LEN);
  }

  private addPillarWithTorch(parent: THREE.Group, x: number, z: number, k: KingdomDefinition) {
    const pillarMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.8 });
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.4, 0.85), pillarMat);
    pillar.position.set(x, 2.2, z);
    pillar.castShadow = true;
    parent.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.4, 1.15), pillarMat);
    cap.position.set(x, 4.5, z);
    parent.add(cap);

    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: k.palette.accentEmissiveHex,
        emissive: k.palette.accentEmissiveHex,
        emissiveIntensity: 1.9,
      })
    );
    flame.position.set(x, 4.95, z);
    parent.add(flame);
    this.torchFlames.push(flame);
  }

  private addAncientStatue(parent: THREE.Group, x: number, z: number, mat: THREE.Material) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.6), mat);
    ped.position.y = 0.6;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.9), mat);
    torso.position.y = 2.2;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.8, 6), mat);
    head.position.y = 3.55;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 0.85), mat);
    crown.position.y = 4.05;
    g.add(ped, torso, head, crown);
    parent.add(g);
  }

  private addWaterfall(parent: THREE.Group, side: -1 | 1, z: number) {
    const fallMat = new THREE.MeshBasicMaterial({
      map: this.waterfallTexture,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 15), fallMat);
    fall.position.set(side * 9.8, 5.2, z);
    fall.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    parent.add(fall);

    // Mist splash basin at bottom
    const mist = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.6, 0.8, 12),
      new THREE.MeshBasicMaterial({
        color: 0xccfbf1,
        transparent: true,
        opacity: 0.35,
      })
    );
    mist.position.set(side * 9.0, -1.6, z);
    parent.add(mist);
  }

  private decorateKingdomSegment(
    parent: THREE.Group,
    k: KingdomDefinition,
    chasmStart: number,
    segIdx: number
  ) {
    const sideMat = new THREE.MeshStandardMaterial({ color: k.palette.sideHex, roughness: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.74 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: k.palette.accentEmissiveHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 1.0,
    });

    const flankL = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, STRAIGHT_LEN), sideMat);
    flankL.position.set(-13.5, -2.8, -STRAIGHT_LEN / 2);
    const flankR = flankL.clone();
    flankR.position.x = 13.5;
    parent.add(flankL, flankR);

    for (const z of [-5, -14, -22]) {
      if (chasmStart > 0 && Math.abs(-z - chasmStart) < 3) continue;
      this.addPillarWithTorch(parent, -4.1, z, k);
      this.addPillarWithTorch(parent, 4.1, z, k);
    }

    if (k.id === KingdomId.JUNGLE) {
      for (const side of [-1, 1]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.62, 7.5, 7), sideMat);
        trunk.position.set(side * 7.8, 2.5, -10);
        const canopy = new THREE.Mesh(
          new THREE.DodecahedronGeometry(3.1, 0),
          new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.86 })
        );
        canopy.position.set(side * 7.8, 6.8, -10);
        parent.add(trunk, canopy);
      }
      if (segIdx % 3 === 1) {
        this.addWaterfall(parent, 1, -15);
      }
    } else if (k.id === KingdomId.FORBIDDEN_TEMPLE) {
      // STAGE 2: Abandoned stone temple, ancient statues, waterfalls, vaulted tunnel arches, dense jungle!
      const isTunnel = segIdx % 3 === 2 && chasmStart < 0;

      // Dense jungle trees framing outside the temple walls
      for (const side of [-1, 1]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 9, 7), sideMat);
        trunk.position.set(side * 12.2, 3.0, -13);
        const canopy = new THREE.Mesh(
          new THREE.DodecahedronGeometry(3.5, 0),
          new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.88 })
        );
        canopy.position.set(side * 12.2, 8.2, -13);
        parent.add(trunk, canopy);
      }

      if (isTunnel) {
        // High vaulted underground temple tunnel (ceiling y = 7.1 ensures ZERO camera clipping!)
        const wallL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.5, STRAIGHT_LEN), trimMat);
        wallL.position.set(-5.2, 3.6, -STRAIGHT_LEN / 2);
        const wallR = wallL.clone();
        wallR.position.x = 5.2;
        const ceiling = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.2, STRAIGHT_LEN), trimMat);
        ceiling.position.set(0, 7.4, -STRAIGHT_LEN / 2);
        parent.add(wallL, wallR, ceiling);

        // Warm amber tunnel wall sconces
        for (const z of [-6, -13, -20]) {
          for (const side of [-1, 1]) {
            const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 0.32), accentMat);
            sconce.position.set(side * 4.35, 3.1, z);
            parent.add(sconce);
          }
        }
      } else {
        // Towering carved stone temple archways + ancient flanking statues
        const archTop = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.2, 1.5), trimMat);
        archTop.position.set(0, 7.4, -13);
        parent.add(archTop);

        const capstone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.8, 4), trimMat);
        capstone.rotation.y = Math.PI / 4;
        capstone.position.set(0, 8.7, -13);
        parent.add(capstone);

        this.addAncientStatue(parent, -6.2, -8, trimMat);
        this.addAncientStatue(parent, 6.2, -18, trimMat);

        // Animated Waterfalls pouring down temple cliffs!
        this.addWaterfall(parent, -1, -13);
        if (segIdx % 2 === 0) {
          this.addWaterfall(parent, 1, -13);
        }
      }
    } else if (k.id === KingdomId.DESERT) {
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(7.2, 9.5, 4), trimMat);
      pyr.rotation.y = Math.PI / 4;
      pyr.position.set(12.5, 2.2, -16);
      parent.add(pyr);
      if (segIdx % 2 === 0) {
        this.addAncientStatue(parent, -6.2, -12, trimMat);
      }
    } else if (k.id === KingdomId.LAVA) {
      const lavaMat = new THREE.MeshStandardMaterial({
        color: 0xff4500,
        emissive: 0xea580c,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      const lavaRiver = new THREE.Mesh(new THREE.PlaneGeometry(32, STRAIGHT_LEN), lavaMat);
      lavaRiver.rotation.x = -Math.PI / 2;
      lavaRiver.position.set(0, -1.9, -STRAIGHT_LEN / 2);
      parent.add(lavaRiver);
    } else if (k.id === KingdomId.SKY) {
      for (const side of [-1, 1]) {
        const island = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.5, 6), trimMat);
        island.rotation.x = Math.PI;
        island.position.set(side * 9.5, 1.5, -12);
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.9, 5, 6), sideMat);
        spire.position.set(side * 9.5, 5.5, -12);
        parent.add(island, spire);
      }
    } else if (k.id === KingdomId.UNDERWATER) {
      const coral = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.45, 8, 20, Math.PI), accentMat);
      coral.position.set(0, 0, -13);
      parent.add(coral);
    } else if (k.id === KingdomId.FROZEN) {
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.35,
        roughness: 0.15,
        metalness: 0.3,
      });
      for (const side of [-1, 1]) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(1.4, 7.5, 5), iceMat);
        shard.position.set(side * 7.8, 2.8, -14);
        shard.rotation.z = side * -0.18;
        parent.add(shard);
      }
    }
  }

  private addNarrowBridgeObstacle(
    parent: THREE.Group,
    start: number,
    len: number,
    k: KingdomDefinition,
    obstacles: ObstacleInstance[],
    deckMat: THREE.Material
  ) {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, len), deckMat);
    bridge.position.set(0, -0.45, -(start + len / 2));
    bridge.receiveShadow = true;
    parent.add(bridge);

    const edgeMat = new THREE.MeshStandardMaterial({
      color: k.palette.accentEmissiveHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 0.9,
    });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.25, len), edgeMat);
      rail.position.set(side * 1.22, 0.12, -(start + len / 2));
      parent.add(rail);
    }

    obstacles.push({
      id: this.obstacleIdCounter++,
      kind: ObstacleKind.NARROW_BRIDGE,
      sLocal: start,
      length: len,
      lanes: [-1, 1], // stay in center lane 0!
      mesh: bridge,
      hitResolved: false,
      passed: false,
      phaseOffset: 0,
    });
  }

  private addBrokenBridgeObstacle(
    parent: THREE.Group,
    start: number,
    len: number,
    obstacles: ObstacleInstance[]
  ) {
    obstacles.push({
      id: this.obstacleIdCounter++,
      kind: ObstacleKind.BROKEN_BRIDGE,
      sLocal: start,
      length: len,
      lanes: [-1, 0, 1],
      requiresJump: true,
      mesh: parent,
      hitResolved: false,
      passed: false,
      phaseOffset: 0,
    });
  }

  private addRopeSwingObstacle(
    parent: THREE.Group,
    start: number,
    len: number,
    k: KingdomDefinition,
    obstacles: ObstacleInstance[]
  ) {
    const beamMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.7 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
    const arch = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 1, 0.5, 0.6), beamMat);
    arch.position.set(0, 6.2, -(start + len / 2));
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), ropeMat);
    rope.position.set(0, 4.4, -(start + len / 2));
    parent.add(arch, rope);

    obstacles.push({
      id: this.obstacleIdCounter++,
      kind: ObstacleKind.ROPE_SWING,
      sLocal: start,
      length: len,
      lanes: [-1, 0, 1],
      requiresJump: true,
      mesh: rope,
      hitResolved: false,
      passed: false,
      phaseOffset: 0,
    });
  }

  private addZiplineObstacle(
    parent: THREE.Group,
    start: number,
    len: number,
    k: KingdomDefinition,
    obstacles: ObstacleInstance[]
  ) {
    const cableMat = new THREE.MeshStandardMaterial({
      color: k.palette.accentEmissiveHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 1.5,
    });
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len + 2, 8), cableMat);
    cable.rotation.x = Math.PI / 2;
    cable.position.set(0, 3.8, -(start + len / 2));
    parent.add(cable);

    obstacles.push({
      id: this.obstacleIdCounter++,
      kind: ObstacleKind.ZIPLINE,
      sLocal: start,
      length: len,
      lanes: [-1, 0, 1],
      mesh: cable,
      hitResolved: false,
      passed: false,
      phaseOffset: 0,
    });
  }

  private addWallRunObstacle(
    parent: THREE.Group,
    start: number,
    len: number,
    side: -1 | 1,
    k: KingdomDefinition,
    obstacles: ObstacleInstance[]
  ) {
    const wallMat = new THREE.MeshStandardMaterial({
      color: k.palette.accentEmissiveHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 0.55,
      roughness: 0.4,
    });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, len + 1), wallMat);
    wall.position.set(side * (TRACK_WIDTH / 2 - 0.1), 1.6, -(start + len / 2));
    parent.add(wall);

    obstacles.push({
      id: this.obstacleIdCounter++,
      kind: ObstacleKind.WALL_RUN,
      sLocal: start,
      length: len,
      lanes: side === -1 ? [0, 1] : [-1, 0],
      mesh: wall,
      hitResolved: false,
      passed: false,
      phaseOffset: side,
    });
  }

  private spawnObstaclePattern(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sLocal: number,
    k: KingdomDefinition,
    obstacles: ObstacleInstance[],
    collectibles: CollectibleInstance[]
  ) {
    // Stage-tailored obstacle mixes introducing new hazards gradually!
    const pool =
      k.order === 1
        ? [
            ObstacleKind.LOW_SPIKES,
            ObstacleKind.OVERHEAD_BEAM,
            ObstacleKind.ROLLING_LOG,
            ObstacleKind.FIRE_TRAP,
            ObstacleKind.FALLING_PILLAR,
          ]
        : k.order === 2
        ? [
            ObstacleKind.ROTATING_WOOD_BARRIER,
            ObstacleKind.SWINGING_OBSTACLE,
            ObstacleKind.FALLING_ROCK,
            ObstacleKind.MOVING_PLATFORM,
            ObstacleKind.FIRE_TRAP,
            ObstacleKind.LOW_SPIKES,
            ObstacleKind.OVERHEAD_BEAM,
            ObstacleKind.COLLAPSING_FLOOR,
          ]
        : [
            ObstacleKind.LOW_SPIKES,
            ObstacleKind.OVERHEAD_BEAM,
            ObstacleKind.ROTATING_BLADE,
            ObstacleKind.ROTATING_WOOD_BARRIER,
            ObstacleKind.SWINGING_OBSTACLE,
            ObstacleKind.FIRE_TRAP,
            ObstacleKind.ROLLING_LOG,
            ObstacleKind.FALLING_ROCK,
            ObstacleKind.FALLING_PILLAR,
            ObstacleKind.HAZARD_POOL,
            ObstacleKind.COLLAPSING_FLOOR,
            ObstacleKind.MOVING_PLATFORM,
            ObstacleKind.CLIMB_WALL,
          ];

    const kind = pool[Math.floor(Math.random() * pool.length)];
    const stoneMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.78 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.85 });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.25,
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      color: k.palette.hazardHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });

    if (kind === ObstacleKind.OVERHEAD_BEAM) {
      const g = new THREE.Group();
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.8, 0.55), stoneMat);
      postL.position.set(-TRACK_WIDTH / 2 + 0.3, 1.4, -sLocal);
      const postR = postL.clone();
      postR.position.x = TRACK_WIDTH / 2 - 0.3;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 1.15, 0.8), stoneMat);
      beam.position.set(0, 1.95, -sLocal);
      beam.castShadow = true;
      const rune = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH - 0.8, 0.16, 0.84), hazardMat);
      rune.position.set(0, 1.45, -sLocal);
      g.add(postL, postR, beam, rune);
      parent.add(g);

      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.0,
        lanes: [-1, 0, 1],
        requiresSlide: true,
        mesh: g,
        hitResolved: false,
        passed: false,
        phaseOffset: 0,
      });
      this.addCoin(parent, segOrigin, heading, sLocal, 0, 0.55, collectibles);
      return;
    }

    if (kind === ObstacleKind.ROTATING_WOOD_BARRIER) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.3, 8), stoneMat);
      post.position.set(0, 1.15, -sLocal);
      const spinner = new THREE.Group();
      spinner.position.set(0, 0.95, -sLocal);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 4.4, 8), woodMat);
      bar.rotation.z = Math.PI / 2;
      bar.castShadow = true;
      const ironCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.35, 8), metalMat);
      ironCapL.rotation.z = Math.PI / 2;
      ironCapL.position.x = -2.1;
      const ironCapR = ironCapL.clone();
      ironCapR.position.x = 2.1;
      spinner.add(bar, ironCapL, ironCapR);
      g.add(post, spinner);
      parent.add(g);

      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.1,
        lanes: [0], // Jumpable or dodge around edges; safe routes updated dynamically
        requiresJump: true,
        mesh: g,
        dynamicMesh: spinner,
        hitResolved: false,
        passed: false,
        phaseOffset: Math.random() * Math.PI * 2,
      });
      this.addCoin(parent, segOrigin, heading, sLocal, LANE_POSITIONS[0], 0.85, collectibles);
      return;
    }

    if (kind === ObstacleKind.SWINGING_OBSTACLE) {
      const g = new THREE.Group();
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 0.6, 0.6, 0.7), stoneMat);
      frameTop.position.set(0, 6.2, -sLocal);
      const pivot = new THREE.Group();
      pivot.position.set(0, 6.0, -sLocal);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 6), metalMat);
      chain.position.y = -2.2;
      const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.45, 10), stoneMat);
      weight.rotation.x = Math.PI / 2;
      weight.position.y = -4.6;
      weight.castShadow = true;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.08, 6, 14), hazardMat);
      band.position.y = -4.6;
      pivot.add(chain, weight, band);
      g.add(frameTop, pivot);
      parent.add(g);

      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.2,
        lanes: [0],
        requiresJump: true,
        mesh: g,
        dynamicMesh: pivot,
        hitResolved: false,
        passed: false,
        phaseOffset: Math.random() * Math.PI * 2,
      });
      return;
    }

    if (kind === ObstacleKind.CLIMB_WALL) {
      const g = new THREE.Group();
      const wall = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.4, 0.8), stoneMat);
      wall.position.set(0, 1.2, -sLocal);
      const rungs = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.9), hazardMat);
      rungs.position.set(0, 1.2, -sLocal);
      g.add(wall, rungs);
      parent.add(g);
      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.2,
        lanes: [0],
        requiresJump: true,
        mesh: g,
        hitResolved: false,
        passed: false,
        phaseOffset: 0,
      });
      return;
    }

    if (kind === ObstacleKind.ROTATING_BLADE) {
      const g = new THREE.Group();
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.4, 8), stoneMat);
      axle.position.set(0, 1.1, -sLocal);
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.12, 16), metalMat);
      blade.rotation.x = Math.PI / 2;
      blade.position.set(0, 1.1, -sLocal);
      g.add(axle, blade);
      parent.add(g);

      const safeLane = Math.floor(Math.random() * 3) - 1;
      const blocked = [-1, 0, 1].filter((l) => l !== safeLane);
      blade.position.x = LANE_POSITIONS[blocked[0] + 1];

      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.2,
        lanes: [blocked[0]],
        requiresJump: true,
        mesh: g,
        dynamicMesh: blade,
        hitResolved: false,
        passed: false,
        phaseOffset: Math.random() * 6,
      });
      return;
    }

    if (kind === ObstacleKind.ROLLING_LOG || kind === ObstacleKind.FALLING_ROCK) {
      const laneIdx = Math.floor(Math.random() * 3);
      const lane = laneIdx - 1;
      const x = LANE_POSITIONS[laneIdx];
      const obj =
        kind === ObstacleKind.ROLLING_LOG
          ? new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.0, 12), woodMat)
          : new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), stoneMat);
      if (kind === ObstacleKind.ROLLING_LOG) {
        obj.rotation.z = Math.PI / 2;
      }
      obj.position.set(x, kind === ObstacleKind.FALLING_ROCK ? 5.6 : 0.65, -sLocal);
      obj.castShadow = true;
      parent.add(obj);

      const warn = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.82, 16), hazardMat);
      warn.rotation.x = -Math.PI / 2;
      warn.position.set(x, 0.04, -sLocal);
      parent.add(warn);

      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.2,
        lanes: [lane],
        requiresJump: true,
        mesh: warn,
        dynamicMesh: obj,
        hitResolved: false,
        passed: false,
        phaseOffset: 0,
      });
      return;
    }

    if (kind === ObstacleKind.MOVING_PLATFORM) {
      const g = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 1.4), hazardMat);
      slab.position.set(0, 0.3, -sLocal);
      g.add(slab);
      parent.add(g);
      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.4,
        lanes: [0],
        requiresJump: true,
        mesh: g,
        dynamicMesh: slab,
        hitResolved: false,
        passed: false,
        phaseOffset: Math.random() * Math.PI * 2,
      });
      return;
    }

    // Standard 1- or 2-lane hazard (ALWAYS leaves >=1 open safe lane!)
    const openLane = Math.floor(Math.random() * 3) - 1;
    const blockedLanes = [-1, 0, 1].filter((l) => l !== openLane);
    if (Math.random() > 0.45) blockedLanes.pop();

    const g = new THREE.Group();
    for (const lane of blockedLanes) {
      const x = LANE_POSITIONS[lane + 1];
      if (kind === ObstacleKind.LOW_SPIKES) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 0.9), stoneMat);
        base.position.set(x, 0.12, -sLocal);
        g.add(base);
        for (let sx = -0.6; sx <= 0.6; sx += 0.4) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.78, 6), metalMat);
          spike.position.set(x + sx, 0.55, -sLocal);
          g.add(spike);
        }
      } else if (kind === ObstacleKind.FIRE_TRAP) {
        const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 0.35, 8), stoneMat);
        brazier.position.set(x, 0.18, -sLocal);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.35, 8), hazardMat);
        flame.position.set(x, 0.95, -sLocal);
        g.add(brazier, flame);
      } else if (kind === ObstacleKind.FALLING_PILLAR) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 2.0, 8), stoneMat);
        pillar.rotation.z = Math.PI / 2;
        pillar.position.set(x, 0.5, -sLocal);
        g.add(pillar);
      } else {
        const poolMesh = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.15, 1.9), hazardMat);
        poolMesh.position.set(x, 0.05, -sLocal);
        g.add(poolMesh);
      }
    }
    parent.add(g);

    obstacles.push({
      id: this.obstacleIdCounter++,
      kind,
      sLocal,
      length: 1.4,
      lanes: blockedLanes,
      requiresJump: true,
      mesh: g,
      hitResolved: false,
      passed: false,
      phaseOffset: 0,
    });

    this.addCoin(parent, segOrigin, heading, sLocal, LANE_POSITIONS[openLane + 1], 0.8, collectibles);
  }

  private addCoin(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sLocal: number,
    laneX: number,
    y: number,
    collectibles: CollectibleInstance[]
  ) {
    const mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(laneX, y, -sLocal);
    parent.add(mesh);

    setDirVectors(heading, _vForward, _vRight);
    const worldPos = segOrigin
      .clone()
      .addScaledVector(_vForward, sLocal)
      .addScaledVector(_vRight, laneX);
    worldPos.y = y;

    collectibles.push({
      id: this.collectibleIdCounter++,
      kind: 'coin',
      sLocal,
      laneX,
      y,
      mesh,
      collected: false,
      worldPos,
    });
  }

  private spawnCoinLine(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sStart: number,
    sEnd: number,
    lane: number,
    collectibles: CollectibleInstance[]
  ) {
    const x = LANE_POSITIONS[lane + 1];
    for (let s = sStart; s <= sEnd; s += 1.65) {
      this.addCoin(parent, segOrigin, heading, s, x, 0.85, collectibles);
    }
  }

  private addCoinArc(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sCenter: number,
    laneX: number,
    peakY: number,
    collectibles: CollectibleInstance[]
  ) {
    for (let i = -2; i <= 2; i++) {
      const y = peakY - Math.abs(i) * 0.38;
      this.addCoin(parent, segOrigin, heading, sCenter + i * 1.1, laneX, y, collectibles);
    }
  }

  private addSpecialTreasure(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sLocal: number,
    laneX: number,
    kind: 'gem' | 'artifact',
    collectibles: CollectibleInstance[]
  ) {
    const mesh = new THREE.Mesh(
      kind === 'artifact' ? this.artifactGeo : this.gemGeo,
      kind === 'artifact' ? this.artifactMat : this.gemMat
    );
    mesh.position.set(laneX, 1.15, -sLocal);
    parent.add(mesh);

    setDirVectors(heading, _vForward, _vRight);
    const worldPos = segOrigin
      .clone()
      .addScaledVector(_vForward, sLocal)
      .addScaledVector(_vRight, laneX);
    worldPos.y = 1.15;

    collectibles.push({
      id: this.collectibleIdCounter++,
      kind,
      sLocal,
      laneX,
      y: 1.15,
      mesh,
      collected: false,
      worldPos,
    });
  }

  private addPowerUpCollectible(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sLocal: number,
    laneX: number,
    powerUpType: PowerUpType,
    collectibles: CollectibleInstance[]
  ) {
    const colors: Record<PowerUpType, number> = {
      [PowerUpType.MAGNET]: 0xf43f5e,
      [PowerUpType.SHIELD]: 0x38bdf8,
      [PowerUpType.SPEED_BOOST]: 0xfbbf24,
      [PowerUpType.DOUBLE_TREASURE]: 0xa855f7,
      [PowerUpType.HEALTH_ORB]: 0x10b981,
    };
    const c = colors[powerUpType];
    const mat = new THREE.MeshStandardMaterial({
      color: c,
      emissive: c,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.5,
    });
    const mesh = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), mat);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 8, 18), mat);
    mesh.add(core, halo);
    mesh.position.set(laneX, 1.15, -sLocal);
    parent.add(mesh);

    setDirVectors(heading, _vForward, _vRight);
    const worldPos = segOrigin
      .clone()
      .addScaledVector(_vForward, sLocal)
      .addScaledVector(_vRight, laneX);
    worldPos.y = 1.15;

    collectibles.push({
      id: this.collectibleIdCounter++,
      kind: 'powerup',
      powerUpType,
      sLocal,
      laneX,
      y: 1.15,
      mesh,
      collected: false,
      worldPos,
    });
  }

  // Player Action Inputs
  public inputLeft() {
    if (this.engineMode !== 'playing') return;
    if (this.tryTurn(-1)) return;
    if (this.currentLane > -1) {
      this.currentLane -= 1;
      this.turnAnimTimer = 0.22;
      this.turnAnimDir = -1;
    }
    this.bufferedTurn = { dir: -1, timer: 0.36 };
  }

  public inputRight() {
    if (this.engineMode !== 'playing') return;
    if (this.tryTurn(1)) return;
    if (this.currentLane < 1) {
      this.currentLane += 1;
      this.turnAnimTimer = 0.22;
      this.turnAnimDir = 1;
    }
    this.bufferedTurn = { dir: 1, timer: 0.36 };
  }

  public inputJump() {
    if (this.engineMode !== 'playing') return;
    if (this.specialMoveType === 'zipline' || this.specialMoveType === 'rope_swing') return;

    if (this.playerY <= 0.1 && this.jumpsUsed === 0) {
      this.velY = 12.6;
      this.jumpsUsed = 1;
      this.slideTimer = 0;
      this.rollTimer = 0;
      soundEngine.playJump(false);
    } else if (this.jumpsUsed === 1) {
      this.velY = 10.8;
      this.jumpsUsed = 2;
      this.slideTimer = 0;
      this.rollTimer = 0;
      soundEngine.playJump(true);
      this.showSignal('double_jump');
    }
  }

  public inputSlide() {
    if (this.engineMode !== 'playing') return;
    if (this.playerY > 0.35) {
      // Fast-fall slam into agile forward roll!
      this.velY = -21;
      this.rollTimer = 0.45;
      this.slideTimer = 0.55;
      soundEngine.playRoll();
      this.showSignal('roll');
      return;
    }
    if (this.slideTimer > 0.2) {
      // Tap down during slide chains a forward roll
      this.rollTimer = 0.4;
      soundEngine.playRoll();
      this.showSignal('roll');
      return;
    }
    this.slideTimer = 0.72;
    soundEngine.playSlide();
  }

  public inputSprint() {
    if (this.engineMode !== 'playing') return;
    if (this.sprintTimer <= 0) {
      this.sprintTimer = 1.65;
      this.showSignal('sprint');
    }
  }

  public inputSpecialAbility() {
    if (this.engineMode !== 'playing') return;
    if (this.specialCharge < 100 || this.specialActiveTimer > 0) return;
    this.specialCharge = 0;
    this.specialActiveTimer = 6.5;
    this.activatePowerUp(PowerUpType.SPEED_BOOST);
    this.activatePowerUp(PowerUpType.MAGNET);
    this.activatePowerUp(PowerUpType.SHIELD);
    this.spawnDebrisBurst(_vPlayerWorld, 0xfbbf24, 12);
    this.showSignal('ability');
    soundEngine.playPowerUp();
  }

  private tryTurn(dir: -1 | 1): boolean {
    let seg = this.segments[this.currentSegArrayIdx];
    if (!seg) return false;

    if (seg.kind === 'straight' && this.segProgress >= seg.length - 3.2) {
      const upcoming = this.segments[this.currentSegArrayIdx + 1];
      if (upcoming && (upcoming.kind === 'turn_left' || upcoming.kind === 'turn_right')) {
        this.currentSegArrayIdx += 1;
        this.segProgress = 0.5;
        seg = upcoming;
      }
    }

    if (seg.kind === 'straight') return false;
    const neededDir = seg.kind === 'turn_left' ? -1 : 1;
    if (dir !== neededDir) return false;

    const nextSeg = this.segments[this.currentSegArrayIdx + 1];
    if (!nextSeg) return false;

    this.currentSegArrayIdx += 1;
    this.segProgress = 0.5;
    this.currentLane = 0;
    this.laneX = 0;
    this.bufferedTurn = null;
    this.turnAnimTimer = 0.28;
    this.turnAnimDir = dir;
    soundEngine.playTurn();
    return true;
  }

  private onKeyDown(e: KeyboardEvent) {
    if (this.engineMode === 'cinematic' && (e.code === 'Space' || e.code === 'Enter')) {
      this.skipCinematic();
      return;
    }
    if (this.engineMode !== 'playing') return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        e.preventDefault();
        this.inputLeft();
        break;
      case 'ArrowRight':
      case 'KeyD':
        e.preventDefault();
        this.inputRight();
        break;
      case 'ArrowUp':
      case 'KeyW':
      case 'Space':
        e.preventDefault();
        this.inputJump();
        break;
      case 'ArrowDown':
      case 'KeyS':
        e.preventDefault();
        this.inputSlide();
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.inputSprint();
        break;
      case 'KeyQ':
      case 'KeyE':
        this.inputSpecialAbility();
        break;
    }
  }

  private onTouchStart = (e: TouchEvent) => {
    if (this.engineMode === 'cinematic' && e.touches.length === 1) {
      this.skipCinematic();
      return;
    }
    if (e.touches.length === 1) {
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
      this.touchActive = true;
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (!this.touchActive || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - this.touchStartX;
    const dy = e.touches[0].clientY - this.touchStartY;
    if (Math.abs(dx) > 32 || Math.abs(dy) > 32) {
      this.touchActive = false;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) this.inputLeft();
        else this.inputRight();
      } else {
        if (dy < 0) this.inputJump();
        else this.inputSlide();
      }
    }
  };

  private onTouchEnd = () => {
    this.touchActive = false;
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.engineMode === 'cinematic') {
      this.skipCinematic();
      return;
    }
    this.touchStartX = e.clientX;
    this.touchStartY = e.clientY;
    this.touchActive = true;
  };

  private onMouseUp = (e: MouseEvent) => {
    if (!this.touchActive) return;
    this.touchActive = false;
    const dx = e.clientX - this.touchStartX;
    const dy = e.clientY - this.touchStartY;
    if (Math.abs(dx) > 28 || Math.abs(dy) > 28) {
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) this.inputLeft();
        else this.inputRight();
      } else {
        if (dy < 0) this.inputJump();
        else this.inputSlide();
      }
    }
  };

  private activatePowerUp(type: PowerUpType) {
    if (type === PowerUpType.HEALTH_ORB) {
      this.health = Math.min(this.maxHealth, this.health + 1);
      this.pursuerDistance = Math.min(13.5, this.pursuerDistance + 2.2);
      this.pursuerState = 'recovering';
      this.pursuerStateTimer = 1.6;
      this.showSignal('heal');
      soundEngine.playGem();
      return;
    }

    const upgrades = this.runConfig?.saveData.upgrades;
    const char = getCharacterById(this.runConfig?.saveData.selectedCharacterId || 'kaelen');

    let duration = 7;
    if (type === PowerUpType.MAGNET)
      duration = 7 + ((upgrades?.magnetLevel || 1) - 1) * 1.5 + char.baseStats.magnetBonus;
    if (type === PowerUpType.SHIELD)
      duration = 9 + ((upgrades?.shieldLevel || 1) - 1) * 2 + char.baseStats.shieldBonus;
    if (type === PowerUpType.SPEED_BOOST)
      duration = 5 + ((upgrades?.boostLevel || 1) - 1) * 1.2;
    if (type === PowerUpType.DOUBLE_TREASURE)
      duration = 8 + ((upgrades?.doubleTreasureLevel || 1) - 1) * 1.8;

    this.activePowerUps.set(type, { remaining: duration, duration });
    soundEngine.playPowerUp();
  }

  private showSignal(signal: ActionSignal) {
    this.actionSignal = signal;
    this.actionPrompt = null;
    this.actionPromptTimer = 1.05;
  }

  private spawnDebrisBurst(origin: THREE.Vector3, colorHex: number, count = 10) {
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.debrisGeo, mat);
      m.position.copy(origin);
      m.position.y += 0.4 + Math.random() * 0.5;
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 9,
        3.5 + Math.random() * 5.5,
        (Math.random() - 0.5) * 9
      );
      this.scene.add(m);
      this.debrisPieces.push({ mesh: m, vel, life: 0.7 + Math.random() * 0.35 });
    }
  }

  private updateDebris(dt: number) {
    for (let i = this.debrisPieces.length - 1; i >= 0; i--) {
      const p = this.debrisPieces[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.debrisPieces.splice(i, 1);
        continue;
      }
      p.vel.y -= 18 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 8;
      p.mesh.rotation.y += dt * 6;
      const sc = Math.max(0.1, p.life);
      p.mesh.scale.set(sc, sc, sc);
    }
  }

  private tick = () => {
    if (this.destroyed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.06);
    this.animTime += dt;

    // Scroll waterfall textures & gently flicker torches
    this.waterfallTexture.offset.y -= dt * 1.25;
    if (this.torchFlames.length > 0) {
      for (let i = 0; i < this.torchFlames.length; i++) {
        const f = this.torchFlames[i];
        const s = 0.88 + Math.sin(this.animTime * 12 + i * 1.7) * 0.16;
        f.scale.set(s, s * 1.15, s);
      }
    }

    if (this.engineMode === 'menu_backdrop') {
      this.updateMenuBackdrop(dt);
    } else if (this.engineMode === 'cinematic') {
      this.updateCinematic(dt);
    } else if (this.engineMode === 'playing') {
      this.updateGameplay(dt);
    } else if (this.engineMode === 'caught_anim') {
      this.updateCaughtAnimation(dt);
    }

    this.updateDebris(dt);
    this.updateAmbientParticles(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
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

  private updateAmbientParticles(dt: number) {
    if (!this.ambientParticles || !this.ambientPositions) return;
    const pos = this.ambientPositions;
    const count = pos.length / 3;
    const cx = this.camera.position.x;
    const cz = this.camera.position.z;
    const id = this.activeKingdom.id;

    // Distinct weather vectors per stage environment
    const vy =
      id === KingdomId.LAVA
        ? 2.2
        : id === KingdomId.UNDERWATER
        ? 1.5
        : id === KingdomId.FROZEN
        ? -2.8
        : id === KingdomId.FORBIDDEN_TEMPLE
        ? -2.2
        : -1.1;
    const vx =
      id === KingdomId.DESERT
        ? 7.5
        : id === KingdomId.FROZEN
        ? -3.4
        : id === KingdomId.SKY
        ? 4.2
        : Math.sin(this.animTime * 0.7) * 0.6;
    const vz = id === KingdomId.SKY ? 5.0 : id === KingdomId.DESERT ? 2.8 : 0;

    for (let i = 0; i < count; i++) {
      pos[i * 3] += vx * dt;
      pos[i * 3 + 1] += vy * dt;
      pos[i * 3 + 2] += vz * dt;
      if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 13;
      if (pos[i * 3 + 1] > 14) pos[i * 3 + 1] = 0.5;

      if (pos[i * 3] - cx > 24) pos[i * 3] -= 48;
      if (pos[i * 3] - cx < -24) pos[i * 3] += 48;
      if (pos[i * 3 + 2] - cz > 28) pos[i * 3 + 2] -= 56;
      if (pos[i * 3 + 2] - cz < -28) pos[i * 3 + 2] += 56;
    }
    (this.ambientParticles.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateMenuBackdrop(dt: number) {
    if (this.explorerRig) {
      updateExplorerPose(this.explorerRig, 'idle', this.animTime, 0, 0);
    }
    if (this.pursuerRig) {
      updatePursuerPose(this.pursuerRig, 'following', this.animTime * 0.35, 0, false);
    }
    if (this.relicAltarGroup) {
      this.relicAltarGroup.children[1].rotation.y += dt * 1.4;
      this.relicAltarGroup.children[1].position.y = 1.4 + Math.sin(this.animTime * 2.5) * 0.12;
    }
    const orbit = Math.sin(this.animTime * 0.25) * 1.8;
    this.camera.position.set(1.2 + orbit, 2.7, 1.5);
    this.camera.lookAt(0.2, 1.35, -8.5);
    this.keyLight.position.set(16, 28, 12);
    this.keyLight.target.position.set(0, 0, -10);
  }

  private updateCinematic(dt: number) {
    this.cinematicTimer += dt;
    const t = Math.min(1, this.cinematicTimer / this.cinematicDuration);

    if (this.cinematicPhase === 'intro') {
      if (this.explorerRig) {
        this.explorerRig.root.position.set(0, 0, 2 - t * 2.5);
        this.explorerRig.root.rotation.y = 0;
        updateExplorerPose(this.explorerRig, t < 0.38 ? 'idle' : 'sprint', this.animTime, 0.4, 0);
      }
      if (this.pursuerRig) {
        // Human pursuer steps forward and sprints after the explorer!
        this.pursuerRig.root.position.set(0.35, 0, 8.2 - t * 2.2);
        this.pursuerRig.root.rotation.y = 0;
        updatePursuerPose(
          this.pursuerRig,
          t < 0.38 ? 'following' : 'catching_up',
          this.animTime,
          0.3,
          false
        );
      }
      if (this.relicAltarGroup) {
        this.relicAltarGroup.children[1].rotation.y += dt * 4;
        if (t > 0.35) {
          this.relicAltarGroup.children[1].visible = false;
        }
      }

      const camX = Math.sin(t * Math.PI) * 4.4;
      const camZ = THREE.MathUtils.lerp(-4.8, 10.5, t);
      const camY = THREE.MathUtils.lerp(2.1, 3.6, t);
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(0, 1.35, t < 0.5 ? 0 : 2.5);

      if (t >= 1) {
        this.skipCinematic();
      }
    } else if (this.cinematicPhase === 'victory') {
      if (this.explorerRig) {
        updateExplorerPose(this.explorerRig, 'idle', this.animTime, 0, 0);
      }
      if (this.pursuerRig) {
        updatePursuerPose(this.pursuerRig, 'recovering', this.animTime * 0.4, 0, false);
      }
      const angle = t * Math.PI * 1.35;
      this.camera.position.set(
        _vPlayerWorld.x + Math.sin(angle) * 4.8,
        2.6,
        _vPlayerWorld.z + Math.cos(angle) * 4.8
      );
      this.camera.lookAt(_vPlayerWorld.x, 1.25, _vPlayerWorld.z);

      if (t >= 1 && this.runConfig) {
        this.finishRun(true, `Cleared ${this.activeKingdom.stageLabel}: ${this.activeKingdom.name}!`);
      }
    }

    if (this.animTime - this.lastHudEmit > 0.08) {
      this.emitHud();
    }
  }

  private updateCaughtAnimation(dt: number) {
    this.caughtAnimTimer += dt;
    if (this.explorerRig) {
      updateExplorerPose(this.explorerRig, 'caught', this.animTime, 0, 0);
    }
    if (this.pursuerRig) {
      updatePursuerPose(this.pursuerRig, 'game_over', this.animTime, 0, false);
    }
    // Slight dramatic pull-in framing both humans stopped on the path
    const midZ = _vPlayerWorld.z;
    this.camera.position.lerp(
      _vCamPos.set(_vPlayerWorld.x + 2.8, 2.2, midZ + 4.4),
      Math.min(1, dt * 6)
    );
    this.camera.lookAt(_vPlayerWorld.x, 1.15, _vPlayerWorld.z);

    if (this.caughtAnimTimer >= 0.78) {
      this.finishRun(false, this.caughtReason);
    }
  }

  private triggerCaughtSequence(reason: string) {
    if (this.engineMode !== 'playing') return;
    this.engineMode = 'caught_anim';
    this.caughtAnimTimer = 0;
    this.caughtReason = reason;
    this.pursuerState = 'game_over';
    this.pursuerDistance = 1.05;
    soundEngine.stopMusic();
    soundEngine.playHit(false);
    this.emitHud();
  }

  private updateGameplay(dt: number) {
    if (!this.runConfig || !this.explorerRig || !this.pursuerRig) return;

    // Timers
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);
    if (this.rollTimer > 0) this.rollTimer = Math.max(0, this.rollTimer - dt);
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);
    if (this.turnAnimTimer > 0) this.turnAnimTimer = Math.max(0, this.turnAnimTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.sprintTimer > 0) this.sprintTimer = Math.max(0, this.sprintTimer - dt);
    if (this.specialActiveTimer > 0) this.specialActiveTimer = Math.max(0, this.specialActiveTimer - dt);
    if (this.actionPromptTimer > 0) {
      this.actionPromptTimer -= dt;
      if (this.actionPromptTimer <= 0) {
        this.actionPrompt = null;
        this.actionSignal = null;
      }
    }
    if (this.bufferedTurn) {
      this.bufferedTurn.timer -= dt;
      if (this.bufferedTurn.timer <= 0) this.bufferedTurn = null;
    }

    // Challenge countdown
    if (this.timeRemaining !== null) {
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        const ch = this.runConfig.challenge!;
        const won =
          (ch.type === 'time_distance' && this.distance >= ch.targetValue) ||
          (ch.type === 'coin_rush' && this.coins >= ch.targetValue) ||
          (ch.type === 'no_damage' && !this.damageTaken && this.distance >= ch.targetValue) ||
          (ch.type === 'artifact_hunt' && this.artifacts >= ch.targetValue);
        this.finishRun(won, won ? 'Challenge Completed!' : 'Time Expired!');
        return;
      }
    }

    for (const [k, v] of this.activePowerUps.entries()) {
      v.remaining -= dt;
      if (v.remaining <= 0) this.activePowerUps.delete(k);
    }

    const hasBoost = this.activePowerUps.has(PowerUpType.SPEED_BOOST);
    const hasShield = this.activePowerUps.has(PowerUpType.SHIELD);
    const hasMagnet = this.activePowerUps.has(PowerUpType.MAGNET);
    const hasDouble = this.activePowerUps.has(PowerUpType.DOUBLE_TREASURE);

    this.explorerRig.shieldMesh.visible = hasShield;
    this.explorerRig.magnetRing.visible = hasMagnet;
    this.explorerRig.boostAura.visible = hasBoost;
    this.explorerRig.magnetRing.rotation.z += dt * 4;
    this.explorerRig.shieldMesh.rotation.y += dt * 1.5;

    // Speed progression
    const distScale = Math.min(10.5, this.distance * 0.008);
    let targetSpeed = this.baseSpeed + distScale;
    if (hasBoost) targetSpeed *= 1.52;
    else if (this.sprintTimer > 0) targetSpeed *= 1.24;
    if (this.stumbleTimer > 0) targetSpeed *= 0.65;
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, targetSpeed, 6, dt);

    const stepForward = this.currentSpeed * dt;
    this.segProgress += stepForward;
    this.distance += stepForward;

    const charStats = getCharacterById(this.runConfig.saveData.selectedCharacterId).baseStats;
    const multiplier = (hasDouble ? 2 : 1) * charStats.treasureMultiplier;
    this.score += Math.round(stepForward * 10 * multiplier);

    // Endless biome transitions across all stages
    if (this.runConfig.mode === GameMode.ENDLESS) {
      const targetKingdomIdx = Math.floor(this.distance / 420) % KINGDOMS.length;
      const targetKingdom = KINGDOMS[targetKingdomIdx];
      if (targetKingdom.id !== this.activeKingdom.id) {
        this.applyKingdomAtmosphere(targetKingdom.id);
        this.showSignal('stage_shift');
      }
    }

    // Segment transitions & responsive corner turns
    let seg = this.segments[this.currentSegArrayIdx];
    if (seg && (seg.kind === 'turn_left' || seg.kind === 'turn_right') && this.bufferedTurn) {
      this.tryTurn(this.bufferedTurn.dir);
      seg = this.segments[this.currentSegArrayIdx];
    }

    if (seg && this.segProgress >= seg.length) {
      if (seg.kind === 'turn_left' || seg.kind === 'turn_right') {
        if (hasBoost || hasShield || this.health > 1) {
          if (!hasBoost && !hasShield) {
            this.takeDamage('Missed temple turn!');
          } else if (hasShield) {
            this.activePowerUps.delete(PowerUpType.SHIELD);
            this.spawnDebrisBurst(_vPlayerWorld, 0x38bdf8, 10);
            this.showSignal('shield_save');
            soundEngine.playHit(true);
          }
          const neededDir = seg.kind === 'turn_left' ? -1 : 1;
          this.tryTurn(neededDir);
        } else {
          this.triggerCaughtSequence('Missed turn — caught by pursuer!');
          return;
        }
      } else {
        this.segProgress -= seg.length;
        this.currentSegArrayIdx += 1;
      }
    }

    seg = this.segments[this.currentSegArrayIdx];
    if (!seg) return;

    while (this.currentSegArrayIdx > 2) {
      const old = this.segments.shift()!;
      this.worldGroup.remove(old.group);
      this.currentSegArrayIdx -= 1;
    }
    while (this.segments.length - this.currentSegArrayIdx < 8) {
      if (this.nextSegmentIndex % 4 === 3) {
        this.spawnTurnSegment();
      } else {
        this.spawnStraightSegment(false);
      }
    }

    const targetLaneX = LANE_POSITIONS[this.currentLane + 1];
    this.laneX = THREE.MathUtils.damp(this.laneX, targetLaneX, 16, dt);

    // Special traversal or vertical physics with fall/land detection
    if (this.specialMoveTimer > 0) {
      this.specialMoveTimer -= dt;
      if (this.specialMoveType === 'zipline' || this.specialMoveType === 'rope_swing') {
        this.playerY = 2.4;
        this.velY = 0;
      } else if (
        this.specialMoveType === 'wall_run_left' ||
        this.specialMoveType === 'wall_run_right'
      ) {
        this.playerY = 1.25;
        this.velY = 0;
      } else if (this.specialMoveType === 'climb') {
        this.playerY = 1.8;
        this.velY = 0;
      }
      if (this.specialMoveTimer <= 0) {
        this.specialMoveType = null;
      }
      this.wasAirborne = false;
    } else {
      this.velY -= 32 * dt;
      this.playerY += this.velY * dt;
      if (this.playerY <= 0) {
        if (this.wasAirborne) {
          this.wasAirborne = false;
          this.landTimer = 0.16;
          this.spawnDebrisBurst(_vPlayerWorld, this.activeKingdom.palette.stoneHex, 5);
          soundEngine.playLand();
        }
        this.playerY = 0;
        this.velY = 0;
        this.jumpsUsed = 0;
      } else {
        this.wasAirborne = true;
      }
    }

    // Update Explorer World Position & Orientation
    setDirVectors(seg.heading, _vForward, _vRight);
    _vPlayerWorld
      .copy(seg.origin)
      .addScaledVector(_vForward, this.segProgress)
      .addScaledVector(_vRight, this.laneX);
    _vPlayerWorld.y = this.playerY;

    this.explorerRig.root.position.copy(_vPlayerWorld);
    const targetYaw = headingToYaw(seg.heading);
    let yawDiff = targetYaw - this.cameraYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.cameraYaw += yawDiff * Math.min(1, dt * 10);
    this.explorerRig.root.rotation.y = this.cameraYaw;

    // Choose Explorer Animation State (full realistic state machine!)
    let animState: ExplorerAnimState = 'run';
    if (this.specialMoveType) animState = this.specialMoveType;
    else if (this.stumbleTimer > 0) animState = 'stumble';
    else if (this.rollTimer > 0) animState = 'roll';
    else if (this.slideTimer > 0) animState = 'slide';
    else if (this.playerY > 0.12) {
      if (this.velY < -2.2) animState = 'fall';
      else animState = this.jumpsUsed >= 2 ? 'double_jump' : 'jump';
    } else if (this.landTimer > 0) animState = 'land';
    else if (this.turnAnimTimer > 0) animState = this.turnAnimDir < 0 ? 'turn_left' : 'turn_right';
    else if (hasBoost || this.sprintTimer > 0) animState = 'sprint';

    updateExplorerPose(
      this.explorerRig,
      animState,
      this.animTime,
      (this.currentSpeed - 13) / 14,
      this.playerY
    );

    // Footstep sound cadence
    if (this.playerY <= 0.05 && this.slideTimer <= 0 && !this.specialMoveType) {
      this.footstepAccum += this.currentSpeed * dt;
      if (this.footstepAccum >= 3.0) {
        this.footstepAccum = 0;
        soundEngine.playFootstep(this.activeKingdom.footstepSurface);
      }
    }

    // Update Obstacles & Collisions
    this.updateObstaclesAndCollisions(seg, dt, hasBoost, hasShield);
    if (this.engineMode !== 'playing') return;

    // Update Collectibles & Magnet attraction
    this.updateCollectibles(seg, dt, hasMagnet, multiplier);

    // Update Human Pursuer AI
    this.updatePursuerAI(seg, dt, hasBoost);
    if (this.engineMode !== 'playing') return;

    // Smooth Chase Camera — wide enough so both human explorer & human pursuer are clearly visible without wall clipping
    const targetFov = hasBoost ? 72 : this.sprintTimer > 0 ? 67 : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const camBack = THREE.MathUtils.clamp(this.pursuerDistance + 3.6, 8.6, 11.4);
    const camUp = 3.85;
    _vScratch.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    _vCamPos.copy(_vPlayerWorld).addScaledVector(_vScratch, -camBack);
    _vCamPos.y = Math.min(5.2, _vPlayerWorld.y * 0.4 + camUp); // clamped beneath tunnel ceiling (y=7.4)!

    if (this.cameraShakeTimer > 0 && this.settings.cameraShake) {
      this.cameraShakeTimer -= dt;
      _vCamPos.x += (Math.random() - 0.5) * this.cameraShakeIntensity;
      _vCamPos.y += (Math.random() - 0.5) * this.cameraShakeIntensity;
    }

    this.camera.position.lerp(_vCamPos, Math.min(1, dt * 13));
    _vCamTarget.copy(_vPlayerWorld).addScaledVector(_vScratch, 4.8);
    _vCamTarget.y = _vPlayerWorld.y * 0.35 + 1.25;
    this.camera.lookAt(_vCamTarget);

    this.keyLight.position.set(_vPlayerWorld.x + 14, _vPlayerWorld.y + 28, _vPlayerWorld.z + 14);
    this.keyLight.target.position.copy(_vPlayerWorld);

    this.checkVictoryConditions();

    if (this.animTime - this.lastHudEmit > 0.055) {
      this.emitHud();
    }
  }

  private updateObstaclesAndCollisions(
    seg: TrackSegment,
    dt: number,
    hasBoost: boolean,
    hasShield: boolean
  ) {
    for (const obs of seg.obstacles) {
      // Animate dynamic obstacle meshes
      if (obs.kind === ObstacleKind.ROTATING_BLADE && obs.dynamicMesh) {
        obs.dynamicMesh.rotation.z += dt * 7.5;
      } else if (obs.kind === ObstacleKind.ROTATING_WOOD_BARRIER && obs.dynamicMesh) {
        obs.dynamicMesh.rotation.y += dt * 2.9;
        // Dynamically compute which lane(s) the rotating timber bar sweeps across
        const c = Math.abs(Math.cos(obs.dynamicMesh.rotation.y));
        obs.lanes = c > 0.65 ? [-1, 0, 1] : c > 0.3 ? [0] : [];
      } else if (obs.kind === ObstacleKind.SWINGING_OBSTACLE && obs.dynamicMesh) {
        const angle = Math.sin(this.animTime * 2.4 + obs.phaseOffset) * 0.62;
        obs.dynamicMesh.rotation.z = angle;
        const xPos = Math.sin(angle) * 4.5;
        obs.lanes = [xPos < -1.1 ? -1 : xPos > 1.1 ? 1 : 0];
      } else if (obs.kind === ObstacleKind.FALLING_ROCK && obs.dynamicMesh) {
        const distAhead = obs.sLocal - this.segProgress;
        if (distAhead < 14 && distAhead > -2) {
          obs.dynamicMesh.position.y = Math.max(0.75, obs.dynamicMesh.position.y - dt * 13.5);
        }
      } else if (obs.kind === ObstacleKind.ROLLING_LOG && obs.dynamicMesh) {
        obs.dynamicMesh.rotation.x += dt * 6;
      } else if (obs.kind === ObstacleKind.MOVING_PLATFORM && obs.dynamicMesh) {
        const osc = Math.sin(this.animTime * 2.4 + obs.phaseOffset) * 2.2;
        obs.dynamicMesh.position.x = osc;
        obs.lanes = [osc < -1.1 ? -1 : osc > 1.1 ? 1 : 0];
      }

      if (obs.hitResolved) continue;

      const sMin = obs.sLocal - 0.65;
      const sMax = obs.sLocal + obs.length - 0.25;

      if (this.segProgress > sMax && !obs.passed) {
        obs.passed = true;
        this.obstaclesDodged += 1;
        this.cleanDodgeStreak += 1;
        this.specialCharge = Math.min(100, this.specialCharge + 6);
        // Clean obstacle avoidance pushes human pursuer slightly farther behind
        if (this.cleanDodgeStreak >= 2 && this.pursuerState !== 'catching_up') {
          this.pursuerDistance = Math.min(13.5, this.pursuerDistance + 0.35);
          this.pursuerState = 'recovering';
          this.pursuerStateTimer = 0.9;
        }
      }

      if (this.segProgress < sMin || this.segProgress > sMax) continue;

      // Special traversal triggers
      if (obs.kind === ObstacleKind.ZIPLINE) {
        if (this.specialMoveType !== 'zipline') {
          this.specialMoveType = 'zipline';
          this.specialMoveTimer = obs.length / Math.max(10, this.currentSpeed) + 0.15;
          this.showSignal('zipline');
          soundEngine.playPowerUp();
        }
        obs.hitResolved = true;
        continue;
      }

      if (obs.kind === ObstacleKind.ROPE_SWING) {
        if (this.playerY > 0.25 || hasBoost) {
          this.specialMoveType = 'rope_swing';
          this.specialMoveTimer = obs.length / Math.max(10, this.currentSpeed) + 0.15;
          this.showSignal('rope_swing');
          soundEngine.playJump(true);
          obs.hitResolved = true;
          continue;
        }
      }

      if (obs.kind === ObstacleKind.WALL_RUN) {
        const wallSide = obs.phaseOffset;
        if (this.currentLane === wallSide || hasBoost) {
          this.specialMoveType = wallSide === -1 ? 'wall_run_left' : 'wall_run_right';
          this.specialMoveTimer = obs.length / Math.max(10, this.currentSpeed) + 0.1;
          this.showSignal('wall_run');
          obs.hitResolved = true;
          continue;
        }
      }

      const laneHit = obs.lanes.includes(this.currentLane);
      if (!laneHit) continue;

      if (obs.kind === ObstacleKind.NARROW_BRIDGE) {
        if (this.playerY > 0.35 || hasBoost || this.specialMoveType) continue;
        obs.hitResolved = true;
        if (hasShield) {
          this.activePowerUps.delete(PowerUpType.SHIELD);
          this.currentLane = 0;
          this.spawnDebrisBurst(_vPlayerWorld, 0x38bdf8, 8);
          this.showSignal('shield_save');
          soundEngine.playHit(true);
        } else {
          this.takeDamage('');
        }
        continue;
      }

      if (obs.kind === ObstacleKind.BROKEN_BRIDGE) {
        if (this.playerY > 0.42 || hasBoost || this.specialMoveType) continue;
        obs.hitResolved = true;
        if (hasShield) {
          this.activePowerUps.delete(PowerUpType.SHIELD);
          this.velY = 12;
          this.spawnDebrisBurst(_vPlayerWorld, 0x38bdf8, 10);
          this.showSignal('shield_save');
          soundEngine.playHit(true);
        } else {
          this.finishRun(false, '');
          return;
        }
      } else if (obs.kind === ObstacleKind.OVERHEAD_BEAM) {
        if (this.slideTimer > 0 || this.rollTimer > 0 || hasBoost) continue;
        this.handleObstacleImpact(obs, hasBoost, hasShield);
      } else if (obs.kind === ObstacleKind.CLIMB_WALL) {
        if (this.playerY > 0.32 || hasBoost) {
          this.specialMoveType = 'climb';
          this.specialMoveTimer = 0.45;
          this.showSignal('climb');
          obs.hitResolved = true;
          continue;
        }
        this.handleObstacleImpact(obs, hasBoost, hasShield);
      } else {
        if (this.playerY > 0.85 || hasBoost) continue;
        this.handleObstacleImpact(obs, hasBoost, hasShield);
      }
    }
  }

  private handleObstacleImpact(obs: ObstacleInstance, hasBoost: boolean, hasShield: boolean) {
    obs.hitResolved = true;
    if (hasBoost) return;
    if (this.invulnTimer > 0) return;

    if (hasShield) {
      this.activePowerUps.delete(PowerUpType.SHIELD);
      this.invulnTimer = 1.4;
      this.spawnDebrisBurst(_vPlayerWorld, 0x38bdf8, 12);
      this.showSignal('shield_save');
      soundEngine.playHit(true);
      this.triggerShake(0.25, 0.25);
      return;
    }

    this.takeDamage('');
  }

  private takeDamage(reason: string) {
    this.damageTaken = true;
    this.cleanDodgeStreak = 0;
    this.health -= 1;
    this.stumbleTimer = 0.82;
    this.invulnTimer = 1.5;

    // Environmental destruction debris burst on collision
    this.spawnDebrisBurst(_vPlayerWorld, this.activeKingdom.palette.trimHex, 14);

    // Human pursuer reacts immediately and closes the gap!
    this.pursuerDistance = Math.max(1.0, this.pursuerDistance - 3.6);
    this.pursuerState = 'catching_up';
    this.pursuerStateTimer = 2.6;

    soundEngine.playHit(false);
    soundEngine.playPursuerAlert();
    this.triggerShake(0.38, 0.35);
    this.showSignal('hit');

    if (this.health <= 0 || this.pursuerDistance <= 1.25) {
      this.triggerCaughtSequence(reason);
    }
  }

  private updateCollectibles(
    seg: TrackSegment,
    dt: number,
    hasMagnet: boolean,
    multiplier: number
  ) {
    const magnetRange = hasMagnet ? 11.5 : 2.1;

    for (const item of seg.collectibles) {
      if (item.collected) continue;
      item.mesh.rotation.y += dt * 3.2;

      const distSq = item.worldPos.distanceToSquared(_vPlayerWorld);
      if (distSq < magnetRange * magnetRange && (hasMagnet || item.kind === 'coin')) {
        if (hasMagnet) {
          item.worldPos.lerp(_vPlayerWorld, Math.min(1, dt * 10));
          item.mesh.visible = false;
        }
      }

      if (distSq < 2.2 * 2.2 || (hasMagnet && distSq < 6.5 * 6.5)) {
        item.collected = true;
        item.mesh.visible = false;

        if (item.kind === 'coin') {
          const val = Math.round(1 * multiplier);
          this.coins += val;
          this.score += 25 * val;
          this.specialCharge = Math.min(100, this.specialCharge + 2.5);
          soundEngine.playCoin();
        } else if (item.kind === 'gem') {
          const val = Math.round(1 * multiplier);
          this.gems += val;
          this.score += 250 * val;
          this.specialCharge = Math.min(100, this.specialCharge + 10);
          soundEngine.playGem();
        } else if (item.kind === 'artifact') {
          this.artifacts += 1;
          this.gems += 2;
          this.score += 750;
          this.specialCharge = 100;
          this.pursuerDistance = Math.min(13.5, this.pursuerDistance + 1.5);
          this.spawnDebrisBurst(_vPlayerWorld, 0xfde047, 10);
          this.showSignal('artifact');
          soundEngine.playVictoryFanfare();
        } else if (item.kind === 'powerup' && item.powerUpType) {
          this.activatePowerUp(item.powerUpType);
          const signalMap: Record<PowerUpType, ActionSignal> = {
            [PowerUpType.MAGNET]: 'magnet',
            [PowerUpType.SHIELD]: 'shield',
            [PowerUpType.SPEED_BOOST]: 'boost',
            [PowerUpType.DOUBLE_TREASURE]: 'double_treasure',
            [PowerUpType.HEALTH_ORB]: 'heal',
          };
          this.showSignal(signalMap[item.powerUpType]);
        }
      }
    }
  }

  // Smart Human Pursuer AI: realistic speed, reacts to player mistakes, stays visible on same path
  private updatePursuerAI(seg: TrackSegment, dt: number, hasBoost: boolean) {
    if (!this.pursuerRig) return;

    this.pursuerAnimTime += dt;
    if (this.pursuerStateTimer > 0) {
      this.pursuerStateTimer -= dt;
      if (this.pursuerStateTimer <= 0) {
        this.pursuerState = 'following';
      }
    }

    // Periodic realistic pressure surge without being unfairly faster than the player at all times
    this.pursuerAlertCooldown -= dt;
    if (this.pursuerAlertCooldown <= 0 && this.pursuerState === 'following' && !hasBoost) {
      this.pursuerAlertCooldown = 11 + Math.random() * 5;
      this.pursuerState = 'running';
      this.pursuerStateTimer = 2.8;
      soundEngine.playPursuerAlert();
    }

    // Distance dynamics based on AI state
    if (hasBoost) {
      this.pursuerDistance = Math.min(13.5, this.pursuerDistance + dt * 2.1);
      this.pursuerState = 'recovering';
    } else if (this.sprintTimer > 0) {
      this.pursuerDistance = Math.min(12.8, this.pursuerDistance + dt * 1.15);
    } else if (this.pursuerState === 'catching_up') {
      // Gently pulls closer briefly after a mistake, never teleporting
      if (this.stumbleTimer > 0) {
        this.pursuerDistance = Math.max(1.3, this.pursuerDistance - dt * 1.6);
      }
    } else if (this.pursuerState === 'running') {
      this.pursuerDistance = Math.max(4.6, this.pursuerDistance - dt * 0.65);
    } else if (this.pursuerState === 'recovering') {
      this.pursuerDistance = Math.min(11.8, this.pursuerDistance + dt * 0.7);
    } else {
      // Steady natural human chase gap around 5.2–6.4m so both characters stay framed on screen
      const targetGap = 5.6;
      this.pursuerDistance = THREE.MathUtils.damp(this.pursuerDistance, targetGap, 0.45, dt);
    }

    const chaseIntensity = 1 - Math.min(1, this.pursuerDistance / 13.5);
    soundEngine.setMusicContext(this.activeKingdom.id, chaseIntensity);

    // Follow player's actual lane smoothly with human reaction lag & subtle turn bank
    const prevLaneX = this.pursuerLaneX;
    this.pursuerLaneX = THREE.MathUtils.damp(this.pursuerLaneX, this.laneX, 5.5, dt);
    const laneVel = (this.pursuerLaneX - prevLaneX) / Math.max(0.016, dt);

    // Check if pursuer is passing over a chasm so they jump realistically!
    const pursuerSLocal = this.segProgress - this.pursuerDistance;
    let isJumpingGap = false;
    for (const obs of seg.obstacles) {
      if (
        (obs.kind === ObstacleKind.BROKEN_BRIDGE ||
          obs.kind === ObstacleKind.ROPE_SWING ||
          obs.kind === ObstacleKind.ZIPLINE) &&
        pursuerSLocal >= obs.sLocal - 0.5 &&
        pursuerSLocal <= obs.sLocal + obs.length + 0.5
      ) {
        isJumpingGap = true;
        const p = (pursuerSLocal - obs.sLocal) / Math.max(1, obs.length);
        this.pursuerY = Math.max(0, Math.sin(p * Math.PI) * 2.1);
      }
    }
    if (!isJumpingGap) {
      this.pursuerY = THREE.MathUtils.damp(this.pursuerY, 0, 12, dt);
      this.pursuerFootstepAccum += this.currentSpeed * dt;
      if (this.pursuerFootstepAccum >= 3.35) {
        this.pursuerFootstepAccum = 0;
        soundEngine.playPursuerFootstep(chaseIntensity);
      }
    }

    setDirVectors(seg.heading, _vForward, _vRight);
    _vPursuerWorld
      .copy(seg.origin)
      .addScaledVector(_vForward, this.segProgress - this.pursuerDistance)
      .addScaledVector(_vRight, this.pursuerLaneX);
    _vPursuerWorld.y = this.pursuerY;

    this.pursuerRig.root.position.lerp(_vPursuerWorld, Math.min(1, dt * 10));
    this.pursuerRig.root.rotation.y = this.cameraYaw;
    this.pursuerRig.root.rotation.z = THREE.MathUtils.damp(
      this.pursuerRig.root.rotation.z,
      THREE.MathUtils.clamp(-laneVel * 0.045, -0.22, 0.22),
      10,
      dt
    );

    updatePursuerPose(
      this.pursuerRig,
      this.pursuerState,
      this.pursuerAnimTime,
      (this.currentSpeed - 13) / 14,
      isJumpingGap
    );
  }

  private checkVictoryConditions() {
    if (!this.runConfig) return;

    if (this.runConfig.mode === GameMode.STORY) {
      if (this.distance >= this.activeKingdom.storyDistanceGoal) {
        if (this.settings.cinematicsEnabled) {
          this.engineMode = 'cinematic';
          this.cinematicPhase = 'victory';
          this.cinematicTimer = 0;
          this.cinematicDuration = 2.4;
          soundEngine.playVictoryFanfare();
        } else {
          this.finishRun(
            true,
            `Cleared ${this.activeKingdom.stageLabel}: ${this.activeKingdom.name}!`
          );
        }
      }
    } else if (this.runConfig.mode === GameMode.CHALLENGE && this.runConfig.challenge) {
      const ch = this.runConfig.challenge;
      if (ch.type === 'time_distance' && this.distance >= ch.targetValue) {
        this.finishRun(true, 'Sprint Challenge Cleared!');
      } else if (ch.type === 'coin_rush' && this.coins >= ch.targetValue) {
        this.finishRun(true, 'Gold Rush Cleared!');
      } else if (ch.type === 'no_damage' && this.distance >= ch.targetValue && !this.damageTaken) {
        this.finishRun(true, 'Untouchable Survival Cleared!');
      } else if (ch.type === 'artifact_hunt' && this.artifacts >= ch.targetValue) {
        this.finishRun(true, 'All Relics Recovered!');
      }
    }
  }

  private finishRun(victory: boolean, reason: string) {
    if (this.engineMode === 'ended') return;
    this.engineMode = 'ended';
    soundEngine.stopMusic();
    if (victory) soundEngine.playVictoryFanfare();
    else soundEngine.playFailureSound();

    const prevBest = this.runConfig?.saveData.highScore || 0;
    const result: RunResult = {
      mode: this.runConfig?.mode || GameMode.ENDLESS,
      kingdom: this.activeKingdom.id,
      challengeId: this.runConfig?.challenge?.id,
      isDailyChallenge: this.runConfig?.challenge?.isDaily,
      victory,
      score: Math.round(this.score),
      distance: Math.round(this.distance),
      coinsCollected: this.coins,
      gemsCollected: this.gems,
      artifactsCollected: this.artifacts,
      obstaclesDodged: this.obstaclesDodged,
      newHighScore: Math.round(this.score) > prevBest,
      reason,
    };

    this.emitHud();
    this.callbacks.onRunEnd(result);
  }

  private triggerShake(duration: number, intensity: number) {
    this.cameraShakeTimer = duration;
    this.cameraShakeIntensity = intensity;
  }

  private emitHud() {
    this.lastHudEmit = this.animTime;
    const activePowerUps: ActivePowerUpState[] = [];
    for (const [type, v] of this.activePowerUps.entries()) {
      activePowerUps.push({ type, remaining: v.remaining, duration: v.duration });
    }

    let missionProgress = 0;
    let missionLabel = `${Math.round(this.distance)} m`;
    let bossActive = false;

    if (this.runConfig?.mode === GameMode.STORY) {
      const goal = this.activeKingdom.storyDistanceGoal;
      missionProgress = Math.min(1, this.distance / goal);
      missionLabel = `${Math.round(this.distance)} / ${goal}`;
      bossActive = this.distance >= goal * 0.78;
    } else if (this.runConfig?.mode === GameMode.CHALLENGE && this.runConfig.challenge) {
      const ch = this.runConfig.challenge;
      const cur =
        ch.type === 'coin_rush'
          ? this.coins
          : ch.type === 'artifact_hunt'
          ? this.artifacts
          : Math.round(this.distance);
      missionProgress = Math.min(1, cur / ch.targetValue);
      missionLabel = `${cur} / ${ch.targetValue}`;
    } else {
      const nextBiome = Math.round(420 - (this.distance % 420));
      missionProgress = (this.distance % 420) / 420;
      missionLabel = `${nextBiome}`;
    }

    const charStats = getCharacterById(
      this.runConfig?.saveData.selectedCharacterId || 'kaelen'
    ).baseStats;
    const multiplier =
      (this.activePowerUps.has(PowerUpType.DOUBLE_TREASURE) ? 2 : 1) *
      charStats.treasureMultiplier;

    this.callbacks.onTelemetry({
      distance: Math.round(this.distance),
      score: Math.round(this.score),
      coins: this.coins,
      gems: this.gems,
      artifacts: this.artifacts,
      health: this.health,
      maxHealth: this.maxHealth,
      speed: Math.round(this.currentSpeed * 2.4),
      multiplier: Number(multiplier.toFixed(2)),
      pursuerDistance: Number(this.pursuerDistance.toFixed(1)),
      pursuerState: this.pursuerState,
      currentKingdom: this.activeKingdom.id,
      activePowerUps,
      specialCharge: Math.round(this.specialCharge),
      specialActive: this.specialActiveTimer > 0,
      actionPrompt: null,
      actionSignal: this.actionSignal,
      cinematicTitle: null,
      cinematicSubtitle: null,
      isCinematic: this.engineMode === 'cinematic',
      missionProgress,
      missionLabel,
      bossActive,
      timeRemaining: this.timeRemaining !== null ? Math.ceil(this.timeRemaining) : null,
    });
  }

  public destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopMusic();
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDownBound);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('touchstart', this.onTouchStart);
    canvas.removeEventListener('touchmove', this.onTouchMove);
    canvas.removeEventListener('touchend', this.onTouchEnd);
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('mouseup', this.onMouseUp);

    this.coinGeo.dispose();
    this.coinMat.dispose();
    this.gemGeo.dispose();
    this.gemMat.dispose();
    this.artifactGeo.dispose();
    this.artifactMat.dispose();
    this.debrisGeo.dispose();
    this.waterfallTexture.dispose();
    this.trackTextures.forEach((t) => t.dispose());
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
