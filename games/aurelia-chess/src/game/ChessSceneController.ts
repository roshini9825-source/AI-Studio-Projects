import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Chess } from 'chess.js';
import type {
  AnimatedMoveEvent,
  BoardTheme,
  CameraPreset,
  PieceColor,
  PieceStyle,
  PieceType,
} from '../types/chess';
import { createChessMaterials, type ChessMaterialLibrary } from './materials';
import {
  PieceGeometryCache,
  createPieceMesh,
  createTossCoinMesh,
  disposePieceGroup,
} from './pieceFactory';
import {
  buildBoardAssembly,
  capturedSlotWorld,
  squareToWorld,
  type BoardAssembly,
} from './boardBuilder';
import { chessAudio } from './chessAudio';

interface PieceEntity {
  id: number;
  square: string | null; // null when captured
  type: PieceType;
  color: PieceColor;
  mesh: THREE.Group;
  shadow: THREE.Mesh;
  baseY: number;
  targetLift: number;
  currentLift: number;
  wobbleAmp: number;
  wobblePhase: number;
  capturedIndex: number;
  toppled: boolean;
}

interface MoveAnim {
  entity: PieceEntity;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  elapsed: number;
  duration: number;
  delay: number;
  arcHeight: number;
  isKnight: boolean;
  isCastle: boolean;
  isCapture: boolean;
  isPromotion: boolean;
  soundPlayed: boolean;
  onComplete?: () => void;
}

interface CaptureAnim {
  entity: PieceEntity;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  elapsed: number;
  duration: number;
  delay: number;
  spinAxisX: number;
  spinAxisZ: number;
  landed: boolean;
}

interface ToppleAnim {
  entity: PieceEntity;
  elapsed: number;
  duration: number;
  dirX: number;
  dirZ: number;
}

interface CoinTossAnim {
  active: boolean;
  elapsed: number;
  duration: number;
  landOnWhite: boolean;
  holdElapsed: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
}

export interface SceneCallbacks {
  onSquareClick: (square: string) => void;
  onWebGLContextLost?: () => void;
}

export interface HighlightState {
  selectedSquare: string | null;
  legalTargets: { to: string; isCapture: boolean }[];
  lastMoveFrom: string | null;
  lastMoveTo: string | null;
  checkSquare: string | null;
}

// Reusable math scratchpad to keep render loop allocation-free
const _ndc = new THREE.Vector2();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _camOffset = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export class ChessSceneController {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private reducedMotion: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envTex: THREE.Texture;
  private mats: ChessMaterialLibrary;
  private geoCache: PieceGeometryCache;
  private board: BoardAssembly;
  private raycaster = new THREE.Raycaster();

  private pieces: PieceEntity[] = [];
  private nextEntityId = 1;
  private moveAnims: MoveAnim[] = [];
  private captureAnims: CaptureAnim[] = [];
  private toppleAnims: ToppleAnim[] = [];

  private tossCoin: THREE.Group;
  private tossAnim: CoinTossAnim = {
    active: false,
    elapsed: 0,
    duration: 1.05,
    landOnWhite: true,
    holdElapsed: 0,
  };

  // Pooled burst particles + ambient dust motes
  private burstParticles: Particle[] = [];
  private readonly maxBurst = 96;
  private burstGeo: THREE.BufferGeometry;
  private burstPosAttr: THREE.BufferAttribute;
  private burstPoints: THREE.Points;
  private dustPoints: THREE.Points;
  private dustGeo: THREE.BufferGeometry;
  private dustBasePositions: Float32Array;

  private pieceStyle: PieceStyle = 'staunton';
  private boardTheme: BoardTheme = 'walnut';
  private perspective: PieceColor = 'w';
  private cameraPreset: CameraPreset = 'play';
  private isTitleMode = true;
  private currentFen = '';
  private highlights: HighlightState = {
    selectedSquare: null,
    legalTargets: [],
    lastMoveFrom: null,
    lastMoveTo: null,
    checkSquare: null,
  };
  private hoveredSquare: string | null = null;
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverRaycastMs = 0;

  // Smooth camera transition & micro-shake
  private camTransitionActive = false;
  private shakeIntensity = 0;
  private clockTurn: PieceColor = 'w';
  private whiteTimeMs = 300000;
  private blackTimeMs = 300000;
  private initialTimeMs = 300000;

  // Loop / render-on-demand pacing
  private disposed = false;
  private frameId = 0;
  private lastFrameMs = 0;
  private elapsedTotal = 0;
  private renderBusy = false;
  private renderDirty = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x211a15);
    this.scene.fog = new THREE.FogExp2(0x211a15, 0.026);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.15, 80);
    // Hero title composition: elevated 3/4 view offset slightly left so board sits gracefully to the right
    this.camera.position.set(-1.6, 8.2, 10.6);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();

    // Warm/Cool 3-point lighting rig (identical intensities for GPU and software WebGL)
    const hemi = new THREE.HemisphereLight(0xaec6e2, 0x4f3624, 1.05);
    hemi.position.set(0, 18, 0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d8, 2.35);
    keyLight.position.set(6.5, 13.5, 7.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    const d = 8.4;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 3;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffd093, 0.95);
    rimLight.position.set(-7.5, 7.2, -8.5);
    this.scene.add(rimLight);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xffe9c7, 2.2, 8.5, 4.5);
      softbox.position.set(0, 9.5, -1.5);
      softbox.lookAt(0, 0, 0);
      this.scene.add(softbox);
    }

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.4;
    this.controls.maxDistance = 19.5;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.target.set(-1.35, 0.35, 0.0);
    this.controls.autoRotate = !this.isSoftwareGl && !this.reducedMotion;
    this.controls.autoRotateSpeed = 0.36;
    this.controls.addEventListener('start', this.handleControlsStart);
    this.controls.addEventListener('change', this.handleControlsChange);
    this.controls.update();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.mats = createChessMaterials(maxAniso);
    this.geoCache = new PieceGeometryCache();
    this.board = buildBoardAssembly(this.mats, maxAniso, this.boardTheme);
    this.scene.add(this.board.root);

    this.tossCoin = createTossCoinMesh(this.mats);
    this.scene.add(this.tossCoin);

    // Burst impact particle pool
    const burstArr = new Float32Array(this.maxBurst * 3);
    for (let i = 0; i < this.maxBurst; i++) {
      burstArr[i * 3 + 1] = -999;
      this.burstParticles.push({
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0.1,
      });
    }
    this.burstGeo = new THREE.BufferGeometry();
    this.burstPosAttr = new THREE.BufferAttribute(burstArr, 3);
    this.burstGeo.setAttribute('position', this.burstPosAttr);
    const burstMat = new THREE.PointsMaterial({
      map: this.mats.particleTex,
      color: 0xf0ca78,
      size: 0.24,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.burstPoints = new THREE.Points(this.burstGeo, burstMat);
    this.burstPoints.frustumCulled = false;
    this.scene.add(this.burstPoints);

    // Soft ambient warm parlor dust motes
    const dustCount = 64;
    this.dustBasePositions = new Float32Array(dustCount * 3);
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const x = (Math.random() - 0.5) * 14;
      const y = 0.6 + Math.random() * 5.2;
      const z = (Math.random() - 0.5) * 14;
      this.dustBasePositions[i * 3] = x;
      this.dustBasePositions[i * 3 + 1] = y;
      this.dustBasePositions[i * 3 + 2] = z;
      dustPos[i * 3] = x;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = z;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      map: this.mats.particleTex,
      color: 0xffe2a8,
      size: 0.11,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, dustMat);
    this.scene.add(this.dustPoints);

    // Bind canvas events
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
    dom.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Load classic opening showcase position
    this.syncFromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastFrameMs = performance.now();
    this.requestRender();
    if (!this.isSoftwareGl) {
      this.startLoop();
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebGLContextLost?.();
  };

  private handleControlsStart = (): void => {
    this.camTransitionActive = false;
  };

  private handleControlsChange = (): void => {
    if (this.isSoftwareGl) {
      this.requestRender();
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.requestRender();
  }

  private updateNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickSquare(e: PointerEvent): string | null {
    this.updateNdc(e);
    this.raycaster.setFromCamera(_ndc, this.camera);

    // Check piece groups first so clicking the upper body of a tall King/Queen picks its square
    const activeMeshes = this.pieces.filter((p) => p.square !== null).map((p) => p.mesh);
    const pieceHits = this.raycaster.intersectObjects(activeMeshes, true);
    if (pieceHits.length > 0) {
      let obj: THREE.Object3D | null = pieceHits[0].object;
      while (obj && obj.parent !== this.scene) {
        obj = obj.parent;
      }
      if (obj) {
        const found = this.pieces.find((p) => p.mesh === obj && p.square !== null);
        if (found && found.square) return found.square;
      }
    }

    const sqHits = this.raycaster.intersectObjects(this.board.pickPlanes, false);
    if (sqHits.length > 0) {
      return (sqHits[0].object.userData.square as string) ?? null;
    }
    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.button !== 0 || this.isTitleMode) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 49) return; // Ignore orbit drags (>7px)
    const sq = this.pickSquare(e);
    if (sq) {
      this.callbacks.onSquareClick(sq);
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.isTitleMode) return;
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 45) return;
    this.lastHoverRaycastMs = now;

    const sq = this.pickSquare(e);
    if (sq !== this.hoveredSquare) {
      this.hoveredSquare = sq;
      this.renderer.domElement.style.cursor = sq ? 'pointer' : 'grab';
      this.refreshHighlightMeshes();
      this.requestRender();
    }
  };

  private handlePointerLeave = (): void => {
    if (this.hoveredSquare !== null) {
      this.hoveredSquare = null;
      this.renderer.domElement.style.cursor = 'default';
      this.refreshHighlightMeshes();
      this.requestRender();
    }
  };

  // ---------------------------------------------------------------------------
  // Public API called from React
  // ---------------------------------------------------------------------------
  setTitleMode(isTitle: boolean): void {
    this.isTitleMode = isTitle;
    this.controls.autoRotate = isTitle && !this.isSoftwareGl && !this.reducedMotion;
    if (isTitle) {
      this.hoveredSquare = null;
      _targetPos.set(-1.6, 8.2, 10.6);
      _targetLook.set(-1.35, 0.35, 0.0);
      this.camTransitionActive = true;
    } else {
      this.applyCameraPreset(this.cameraPreset, this.perspective, true);
    }
    this.requestRender();
  }

  setPerspective(color: PieceColor, animate = true): void {
    this.perspective = color;
    if (!this.isTitleMode) {
      this.applyCameraPreset(this.cameraPreset, color, animate);
    }
  }

  setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset = preset;
    if (!this.isTitleMode) {
      this.applyCameraPreset(preset, this.perspective, true);
    }
  }

  private applyCameraPreset(preset: CameraPreset, color: PieceColor, animate: boolean): void {
    const sign = color === 'w' ? 1 : -1;
    if (preset === 'play') {
      _targetPos.set(0, 9.4, sign * 9.8);
      _targetLook.set(0, 0.1, sign * 0.15);
    } else if (preset === 'top') {
      _targetPos.set(0, 14.2, sign * 1.45);
      _targetLook.set(0, 0, 0);
    } else {
      _targetPos.set(sign * 10.6, 7.6, sign * 6.8);
      _targetLook.set(0, 0.15, 0);
    }

    if (animate && !this.reducedMotion) {
      this.camTransitionActive = true;
    } else {
      this.camTransitionActive = false;
      this.camera.position.copy(_targetPos);
      this.controls.target.copy(_targetLook);
      this.controls.update();
    }
    this.requestRender();
  }

  setPieceStyle(style: PieceStyle): void {
    if (this.pieceStyle === style) return;
    this.pieceStyle = style;
    // Rebuild all live piece meshes in place preserving animations/positions
    for (const ent of this.pieces) {
      const pos = ent.mesh.position.clone();
      const rot = ent.mesh.rotation.clone();
      this.scene.remove(ent.mesh);
      disposePieceGroup(ent.mesh);
      const next = createPieceMesh(ent.type, ent.color, style, this.mats, this.geoCache);
      next.position.copy(pos);
      next.rotation.copy(rot);
      this.scene.add(next);
      ent.mesh = next;
    }
    this.requestRender();
  }

  setBoardTheme(theme: BoardTheme): void {
    if (this.boardTheme === theme) return;
    this.boardTheme = theme;
    this.board.applyTheme(theme);
    this.requestRender();
  }

  setHighlights(state: HighlightState): void {
    this.highlights = state;
    // Apply smooth subtle lift to selected piece
    for (const ent of this.pieces) {
      if (ent.square && ent.square === state.selectedSquare) {
        ent.targetLift = 0.28;
      } else {
        ent.targetLift = 0;
      }
    }
    this.refreshHighlightMeshes();
    this.requestRender();
  }

  updateClockVisuals(turn: PieceColor, whiteMs: number, blackMs: number, initialMs: number): void {
    this.clockTurn = turn;
    this.whiteTimeMs = whiteMs;
    this.blackTimeMs = blackMs;
    this.initialTimeMs = Math.max(initialMs, 1000);
    // Rotate hands clockwise toward XII as time runs down
    const wFrac = 1 - Math.min(1, Math.max(0, whiteMs / this.initialTimeMs));
    const bFrac = 1 - Math.min(1, Math.max(0, blackMs / this.initialTimeMs));
    this.board.clockRig.whiteMinuteHand.rotation.z = -(Math.PI * 0.5) * (1 - wFrac);
    this.board.clockRig.blackMinuteHand.rotation.z = -(Math.PI * 0.5) * (1 - bFrac);
    this.board.clockRig.whitePlunger.position.y = turn === 'w' ? 0.94 : 0.86;
    this.board.clockRig.blackPlunger.position.y = turn === 'b' ? 0.94 : 0.86;
  }

  triggerCoinToss(landOnWhite: boolean): void {
    if (this.reducedMotion) return;
    this.tossAnim = {
      active: true,
      elapsed: 0,
      duration: 1.05,
      landOnWhite,
      holdElapsed: 0,
    };
    this.tossCoin.visible = true;
    this.tossCoin.position.set(0, 1.5, 0);
    this.tossCoin.rotation.set(0, 0, 0);
    this.tossCoin.scale.setScalar(1);
    chessAudio.playCoinToss();
    this.requestRender();
  }

  syncFromFen(fen: string): void {
    this.currentFen = fen;
    this.clearAllPieces();

    const chess = new Chess(fen);
    const board = chess.board();
    const aliveCounts: Record<PieceColor, Record<PieceType, number>> = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    };

    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const cell = board[r][f];
        if (!cell) continue;
        const sq = cell.square;
        aliveCounts[cell.color][cell.type]++;
        this.spawnPiece(cell.type, cell.color, sq, -1);
      }
    }

    // Populate flanking capture trays with missing pieces
    const startCounts: Record<PieceType, number> = { q: 1, r: 2, b: 2, n: 2, p: 8, k: 1 };
    const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
    (['w', 'b'] as PieceColor[]).forEach((c) => {
      let idx = 0;
      for (const pt of order) {
        const missing = Math.max(0, startCounts[pt] - aliveCounts[c][pt]);
        for (let k = 0; k < missing; k++) {
          this.spawnPiece(pt, c, null, idx++);
        }
      }
    });

    // If position is checkmate, gently topple the mated king
    if (chess.isCheckmate()) {
      const turn = chess.turn();
      const king = this.pieces.find((p) => p.square !== null && p.color === turn && p.type === 'k');
      if (king) {
        king.toppled = true;
        king.mesh.rotation.z = Math.PI * 0.44;
        king.mesh.position.y = 0.28;
      }
    }

    this.refreshHighlightMeshes();
    this.requestRender();
  }

  animateMove(ev: AnimatedMoveEvent, nextFen: string): void {
    this.currentFen = nextFen;
    // Finish any in-flight move animations cleanly so piece squares stay exact
    this.flushPendingMoveAnims();

    const mover = this.pieces.find((p) => p.square === ev.from);
    if (!mover) {
      this.syncFromFen(nextFen);
      return;
    }

    const isEnPassant = ev.flags.includes('e');
    const isKingsideCastle = ev.flags.includes('k');
    const isQueensideCastle = ev.flags.includes('q');
    const isCastle = isKingsideCastle || isQueensideCastle;
    const isCapture = Boolean(ev.captured) || isEnPassant;
    const isPromotion = Boolean(ev.promotion);

    // Handle captured piece tumble to side tray
    let victim: PieceEntity | undefined;
    if (isEnPassant) {
      const capRank = ev.color === 'w' ? '5' : '4';
      const capSq = `${ev.to[0]}${capRank}`;
      victim = this.pieces.find((p) => p.square === capSq);
    } else if (isCapture) {
      victim = this.pieces.find((p) => p.square === ev.to);
    }

    const [sx, sz] = squareToWorld(ev.from);
    const [ex, ez] = squareToWorld(ev.to);
    mover.square = ev.to;
    mover.targetLift = 0;

    if (victim) {
      victim.square = null;
      const capCount = this.pieces.filter((p) => p.square === null && p.color === victim!.color && p !== victim).length;
      victim.capturedIndex = capCount;
      const [tx, ty, tz] = capturedSlotWorld(victim.color, capCount);
      this.captureAnims.push({
        entity: victim,
        startX: victim.mesh.position.x,
        startY: victim.mesh.position.y,
        startZ: victim.mesh.position.z,
        endX: tx,
        endY: ty,
        endZ: tz,
        elapsed: 0,
        duration: 0.62,
        delay: 0.16,
        spinAxisX: (Math.random() > 0.5 ? 1 : -1) * (Math.PI * 2.2),
        spinAxisZ: (Math.random() > 0.5 ? 1 : -1) * (Math.PI * 1.8),
        landed: false,
      });
    }

    const isKnight = ev.piece === 'n';
    const dist = Math.hypot(ex - sx, ez - sz);
    const duration = this.reducedMotion
      ? 0.04
      : isKnight
        ? 0.44
        : Math.min(0.46, 0.24 + dist * 0.036);
    const arcHeight = isKnight ? 1.18 : isCapture ? 0.56 : 0.26 + Math.min(0.18, dist * 0.025);

    this.moveAnims.push({
      entity: mover,
      startX: sx,
      startZ: sz,
      endX: ex,
      endZ: ez,
      elapsed: 0,
      duration,
      delay: 0,
      arcHeight,
      isKnight,
      isCastle,
      isCapture,
      isPromotion,
      soundPlayed: false,
      onComplete: () => {
        if (isPromotion && ev.promotion) {
          this.promoteEntity(mover, ev.promotion);
          this.spawnBurst(ex, 0.45, ez, 24, 2.2);
          chessAudio.playPromotion();
        } else {
          this.spawnBurst(ex, 0.08, ez, isCapture ? 18 : 8, isCapture ? 1.65 : 0.85);
        }

        if (isCapture) {
          this.shakeIntensity = Math.min(0.12, 0.065);
        } else if (isKnight) {
          this.shakeIntensity = Math.min(0.08, 0.035);
        }

        if (ev.isCheckmate && ev.checkedKingSquare) {
          const king = this.pieces.find((p) => p.square === ev.checkedKingSquare);
          if (king) {
            this.toppleAnims.push({
              entity: king,
              elapsed: 0,
              duration: 0.9,
              dirX: 0.25,
              dirZ: 1,
            });
          }
          chessAudio.playCheck();
          this.shakeIntensity = 0.14;
        } else if (ev.isCheck && ev.checkedKingSquare) {
          const king = this.pieces.find((p) => p.square === ev.checkedKingSquare);
          if (king) {
            king.wobbleAmp = 0.18;
            king.wobblePhase = 0;
          }
          chessAudio.playCheck();
        }
      },
    });

    // Synchronized dual-piece castling choreography
    if (isCastle) {
      const rank = ev.color === 'w' ? '1' : '8';
      const rookFrom = isKingsideCastle ? `h${rank}` : `a${rank}`;
      const rookTo = isKingsideCastle ? `f${rank}` : `d${rank}`;
      const rook = this.pieces.find((p) => p.square === rookFrom);
      if (rook) {
        const [rsx, rsz] = squareToWorld(rookFrom);
        const [rex, rez] = squareToWorld(rookTo);
        rook.square = rookTo;
        this.moveAnims.push({
          entity: rook,
          startX: rsx,
          startZ: rsz,
          endX: rex,
          endZ: rez,
          elapsed: 0,
          duration: this.reducedMotion ? 0.04 : 0.42,
          delay: this.reducedMotion ? 0 : 0.09,
          arcHeight: 1.05,
          isKnight: false,
          isCastle: true,
          isCapture: false,
          isPromotion: false,
          soundPlayed: true,
          onComplete: () => {
            this.spawnBurst(rex, 0.08, rez, 10, 0.95);
          },
        });
      }
    }

    this.requestRender();
  }

  private promoteEntity(entity: PieceEntity, nextType: PieceType): void {
    entity.type = nextType;
    const pos = entity.mesh.position.clone();
    const rotY = entity.color === 'w' ? 0 : Math.PI;
    this.scene.remove(entity.mesh);
    disposePieceGroup(entity.mesh);
    const next = createPieceMesh(nextType, entity.color, this.pieceStyle, this.mats, this.geoCache);
    next.position.copy(pos);
    next.rotation.set(0, rotY, 0);
    this.scene.add(next);
    entity.mesh = next;
  }

  private flushPendingMoveAnims(): void {
    while (this.moveAnims.length > 0) {
      const a = this.moveAnims.shift()!;
      a.entity.mesh.position.set(a.endX, a.entity.baseY, a.endZ);
      a.entity.mesh.rotation.set(0, a.entity.color === 'w' ? 0 : Math.PI, 0);
      a.entity.shadow.position.set(a.endX, 0.004, a.endZ);
      a.entity.shadow.scale.setScalar(1);
      a.onComplete?.();
    }
    while (this.captureAnims.length > 0) {
      const c = this.captureAnims.shift()!;
      c.entity.mesh.position.set(c.endX, c.endY, c.endZ);
      c.entity.mesh.rotation.set(0, c.entity.color === 'w' ? 0 : Math.PI, 0);
      c.entity.shadow.visible = false;
    }
  }

  private spawnPiece(
    type: PieceType,
    color: PieceColor,
    square: string | null,
    capturedIndex: number,
  ): PieceEntity {
    const mesh = createPieceMesh(type, color, this.pieceStyle, this.mats, this.geoCache);
    const shadow = new THREE.Mesh(this.geoCache.shadowPlane, this.mats.contactShadow);
    shadow.rotation.x = -Math.PI / 2;

    let baseY = 0;
    if (square) {
      const [wx, wz] = squareToWorld(square);
      mesh.position.set(wx, 0, wz);
      shadow.position.set(wx, 0.004, wz);
    } else {
      const [tx, ty, tz] = capturedSlotWorld(color, capturedIndex);
      mesh.position.set(tx, ty, tz);
      baseY = ty;
      shadow.visible = false;
    }

    this.scene.add(mesh);
    this.scene.add(shadow);

    const ent: PieceEntity = {
      id: this.nextEntityId++,
      square,
      type,
      color,
      mesh,
      shadow,
      baseY,
      targetLift: 0,
      currentLift: 0,
      wobbleAmp: 0,
      wobblePhase: 0,
      capturedIndex,
      toppled: false,
    };
    this.pieces.push(ent);
    return ent;
  }

  private clearAllPieces(): void {
    this.moveAnims = [];
    this.captureAnims = [];
    this.toppleAnims = [];
    for (const ent of this.pieces) {
      this.scene.remove(ent.mesh);
      this.scene.remove(ent.shadow);
      disposePieceGroup(ent.mesh);
    }
    this.pieces = [];
  }

  private refreshHighlightMeshes(): void {
    const legalMap = new Map<string, boolean>();
    for (const l of this.highlights.legalTargets) {
      legalMap.set(l.to, l.isCapture);
    }

    this.board.squareHighlights.forEach((hl, sq) => {
      hl.base.visible = false;
      hl.dot.visible = false;
      hl.ring.visible = false;

      if (sq === this.highlights.checkSquare) {
        hl.base.material = this.mats.highlightCheck;
        hl.base.visible = true;
      } else if (sq === this.highlights.selectedSquare) {
        hl.base.material = this.mats.highlightSelected;
        hl.base.visible = true;
      } else if (sq === this.highlights.lastMoveFrom || sq === this.highlights.lastMoveTo) {
        hl.base.material = this.mats.highlightLastMove;
        hl.base.visible = true;
      } else if (sq === this.hoveredSquare && !this.isTitleMode) {
        hl.base.material = this.mats.highlightHover;
        hl.base.visible = true;
      }

      if (legalMap.has(sq)) {
        if (legalMap.get(sq)) {
          hl.ring.visible = true;
        } else {
          hl.dot.visible = true;
        }
      }
    });
  }

  private spawnBurst(x: number, y: number, z: number, count: number, speed: number): void {
    if (this.reducedMotion) return;
    let spawned = 0;
    for (let i = 0; i < this.maxBurst && spawned < count; i++) {
      const p = this.burstParticles[i];
      if (p.life <= 0) {
        const a = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.65) * speed;
        p.x = x + (Math.random() - 0.5) * 0.14;
        p.y = y;
        p.z = z + (Math.random() - 0.5) * 0.14;
        p.vx = Math.cos(a) * spd;
        p.vy = 0.6 + Math.random() * speed * 0.85;
        p.vz = Math.sin(a) * spd;
        p.maxLife = 0.35 + Math.random() * 0.38;
        p.life = p.maxLife;
        spawned++;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Simulation & Render Loop (GPU rAF / Software WebGL fence-paced on-demand)
  // ---------------------------------------------------------------------------
  private step(dt: number): boolean {
    this.elapsedTotal += dt;
    let keepAnimating = false;

    // 1. Camera damping transition
    if (this.camTransitionActive) {
      const lambda = 6.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, lambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, lambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, lambda, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLook.x, lambda, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLook.y, lambda, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLook.z, lambda, dt);
      if (
        this.camera.position.distanceToSquared(_targetPos) < 0.002 &&
        this.controls.target.distanceToSquared(_targetLook) < 0.002
      ) {
        this.camera.position.copy(_targetPos);
        this.controls.target.copy(_targetLook);
        this.camTransitionActive = false;
      } else {
        keepAnimating = true;
      }
    }

    // 2. Smooth piece lift & check wobble
    for (const ent of this.pieces) {
      if (ent.square !== null && !ent.toppled) {
        const diff = Math.abs(ent.targetLift - ent.currentLift);
        if (diff > 0.001) {
          ent.currentLift = THREE.MathUtils.damp(ent.currentLift, ent.targetLift, 14, dt);
          const isMoving = this.moveAnims.some((m) => m.entity === ent);
          if (!isMoving) {
            ent.mesh.position.y = ent.baseY + ent.currentLift;
            const s = 1 + ent.currentLift * 0.45;
            ent.shadow.scale.setScalar(s);
          }
          keepAnimating = true;
        } else if (ent.targetLift > 0) {
          // Subtle serene hover bob while selected
          const bob = Math.sin(this.elapsedTotal * 3.4) * 0.025;
          ent.mesh.position.y = ent.baseY + ent.targetLift + bob;
          keepAnimating = true;
        }

        if (ent.wobbleAmp > 0.002) {
          ent.wobblePhase += dt * 28;
          ent.wobbleAmp *= Math.exp(-6.5 * dt);
          ent.mesh.rotation.z = Math.sin(ent.wobblePhase) * ent.wobbleAmp;
          keepAnimating = true;
        } else if (ent.wobbleAmp !== 0) {
          ent.wobbleAmp = 0;
          ent.mesh.rotation.z = 0;
        }
      }
    }

    // 3. Move animations (slide, vault, castle, promotion spin)
    for (let i = this.moveAnims.length - 1; i >= 0; i--) {
      const a = this.moveAnims[i];
      if (a.delay > 0) {
        a.delay -= dt;
        keepAnimating = true;
        continue;
      }
      a.elapsed += dt;
      const rawT = Math.min(1, a.elapsed / a.duration);
      const t = easeInOutCubic(rawT);

      const x = THREE.MathUtils.lerp(a.startX, a.endX, t);
      const z = THREE.MathUtils.lerp(a.startZ, a.endZ, t);
      const arc = Math.sin(rawT * Math.PI) * a.arcHeight;
      // Subtle tactile double-tap micro-settle at very end of landing
      const settle = rawT > 0.86 ? Math.sin(((rawT - 0.86) / 0.14) * Math.PI) * 0.028 : 0;
      const y = a.entity.baseY + arc + settle;

      a.entity.mesh.position.set(x, y, z);
      a.entity.shadow.position.set(x, 0.004, z);
      a.entity.shadow.scale.setScalar(1 + arc * 0.35);

      // Gentle dynamic pitch into motion direction (or proud spin on promotion)
      const baseRotY = a.entity.color === 'w' ? 0 : Math.PI;
      if (a.isPromotion) {
        a.entity.mesh.rotation.set(0, baseRotY + rawT * Math.PI * 2, 0);
      } else {
        const dx = a.endX - a.startX;
        const dz = a.endZ - a.startZ;
        const len = Math.max(0.001, Math.hypot(dx, dz));
        const tilt = Math.sin(rawT * Math.PI) * (a.isKnight ? 0.24 : 0.11);
        a.entity.mesh.rotation.x = (dz / len) * tilt;
        a.entity.mesh.rotation.z = -(dx / len) * tilt;
        a.entity.mesh.rotation.y = baseRotY;
      }

      if (!a.soundPlayed && rawT >= 0.84) {
        a.soundPlayed = true;
        if (a.isCastle) {
          chessAudio.playCastle(this.pieceStyle);
        } else if (a.isCapture) {
          chessAudio.playCapture(a.entity.type, this.pieceStyle);
        } else {
          chessAudio.playMove(a.entity.type, this.pieceStyle);
        }
      }

      if (rawT >= 1) {
        a.entity.mesh.position.set(a.endX, a.entity.baseY, a.endZ);
        a.entity.mesh.rotation.set(0, baseRotY, 0);
        a.entity.shadow.position.set(a.endX, 0.004, a.endZ);
        a.entity.shadow.scale.setScalar(1);
        this.moveAnims.splice(i, 1);
        a.onComplete?.();
      } else {
        keepAnimating = true;
      }
    }

    // 4. Dramatic tumbling capture coin arcs into velvet trays
    for (let i = this.captureAnims.length - 1; i >= 0; i--) {
      const c = this.captureAnims[i];
      if (c.delay > 0) {
        c.delay -= dt;
        keepAnimating = true;
        continue;
      }
      c.elapsed += dt;
      const rawT = Math.min(1, c.elapsed / c.duration);
      const t = easeInOutCubic(rawT);
      const x = THREE.MathUtils.lerp(c.startX, c.endX, t);
      const z = THREE.MathUtils.lerp(c.startZ, c.endZ, t);
      const y = THREE.MathUtils.lerp(c.startY, c.endY, t) + Math.sin(rawT * Math.PI) * 1.95;

      c.entity.mesh.position.set(x, y, z);
      c.entity.shadow.visible = false;

      // Tumble like a struck antique chess piece/coin, straightening right before nesting in the felt tray
      const spinEnvelope = rawT < 0.78 ? rawT / 0.78 : 1 - (rawT - 0.78) / 0.22;
      c.entity.mesh.rotation.x = Math.sin(rawT * Math.PI) * c.spinAxisX * spinEnvelope * 0.35;
      c.entity.mesh.rotation.z = Math.sin(rawT * Math.PI) * c.spinAxisZ * spinEnvelope * 0.35;
      c.entity.mesh.rotation.y = (c.entity.color === 'w' ? 0 : Math.PI) + rawT * Math.PI * 2;

      if (rawT >= 1) {
        c.entity.mesh.position.set(c.endX, c.endY, c.endZ);
        c.entity.mesh.rotation.set(0, c.entity.color === 'w' ? 0 : Math.PI, 0);
        c.entity.baseY = c.endY;
        this.captureAnims.splice(i, 1);
      } else {
        keepAnimating = true;
      }
    }

    // 5. Dignified checkmate King bow & topple
    for (let i = this.toppleAnims.length - 1; i >= 0; i--) {
      const tp = this.toppleAnims[i];
      tp.elapsed += dt;
      const rawT = Math.min(1, tp.elapsed / tp.duration);
      const t = rawT * rawT; // accelerating gravitational fall
      tp.entity.mesh.rotation.z = t * Math.PI * 0.44 * tp.dirZ;
      tp.entity.mesh.rotation.x = t * Math.PI * 0.14 * tp.dirX;
      tp.entity.mesh.position.y = THREE.MathUtils.lerp(0, 0.28, t);
      if (rawT >= 1) {
        tp.entity.toppled = true;
        this.spawnBurst(tp.entity.mesh.position.x, 0.12, tp.entity.mesh.position.z, 16, 1.3);
        this.toppleAnims.splice(i, 1);
      } else {
        keepAnimating = true;
      }
    }

    // 6. Opening antique sovereign coin toss flip
    if (this.tossAnim.active) {
      if (this.tossAnim.elapsed < this.tossAnim.duration) {
        this.tossAnim.elapsed += dt;
        const t = Math.min(1, this.tossAnim.elapsed / this.tossAnim.duration);
        const arcY = 1.6 + Math.sin(t * Math.PI) * 3.1;
        this.tossCoin.position.set(0, arcY, 0);
        const flips = this.tossAnim.landOnWhite ? 4 : 4.5;
        this.tossCoin.rotation.x = easeOutBack(Math.min(1, t * 0.96)) * Math.PI * 2 * flips;
        this.tossCoin.rotation.z = Math.sin(t * Math.PI) * 0.28;
        this.tossCoin.rotation.y = t * Math.PI * 1.2;
      } else {
        this.tossAnim.holdElapsed += dt;
        const finalX = this.tossAnim.landOnWhite ? 0 : Math.PI;
        this.tossCoin.rotation.set(finalX, 0, 0);
        this.tossCoin.position.set(0, 1.6, 0);
        if (this.tossAnim.holdElapsed > 0.72) {
          const fadeT = Math.min(1, (this.tossAnim.holdElapsed - 0.72) / 0.28);
          this.tossCoin.scale.setScalar(1 - fadeT);
          if (fadeT >= 1) {
            this.tossAnim.active = false;
            this.tossCoin.visible = false;
          }
        }
      }
      keepAnimating = true;
    }

    // 7. Burst impact particles
    let anyBurst = false;
    const bArr = this.burstPosAttr.array as Float32Array;
    for (let i = 0; i < this.maxBurst; i++) {
      const p = this.burstParticles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 4.2 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.02, p.y + p.vy * dt);
        p.z += p.vz * dt;
        if (p.life <= 0) {
          bArr[i * 3 + 1] = -999;
        } else {
          bArr[i * 3] = p.x;
          bArr[i * 3 + 1] = p.y;
          bArr[i * 3 + 2] = p.z;
          anyBurst = true;
        }
      }
    }
    if (anyBurst) {
      this.burstPosAttr.needsUpdate = true;
      keepAnimating = true;
    }

    // 8. Gentle drifting dust motes (GPU only)
    if (!this.isSoftwareGl && !this.reducedMotion) {
      const dAttr = this.dustGeo.attributes.position as THREE.BufferAttribute;
      const dArr = dAttr.array as Float32Array;
      for (let i = 0; i < dArr.length; i += 3) {
        const idx = i / 3;
        dArr[i] = this.dustBasePositions[i] + Math.sin(this.elapsedTotal * 0.28 + idx) * 0.25;
        dArr[i + 1] = this.dustBasePositions[i + 1] + Math.cos(this.elapsedTotal * 0.22 + idx * 1.3) * 0.18;
      }
      dAttr.needsUpdate = true;
    }

    // 9. Decaying micro camera shake on heavy capture/checkmate
    _camOffset.set(0, 0, 0);
    if (this.shakeIntensity > 0.001) {
      _camOffset.set(
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity,
      );
      this.shakeIntensity *= Math.exp(-16 * dt);
      keepAnimating = true;
    } else {
      this.shakeIntensity = 0;
    }

    return keepAnimating;
  }

  private drawFrame(dt: number): boolean {
    const keepAnimating = this.step(dt);
    this.controls.update();
    if (this.shakeIntensity > 0) {
      this.camera.position.add(_camOffset);
      this.renderer.render(this.scene, this.camera);
      this.camera.position.sub(_camOffset);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    return keepAnimating;
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.disposed) return;
      const dt = Math.min((now - this.lastFrameMs) / 1000, 0.05);
      this.lastFrameMs = now;
      this.drawFrame(Math.max(dt, 0.001));
      this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl?.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl?.flush?.();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  requestRender(): void {
    if (this.disposed || !this.isSoftwareGl) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame((now) => {
      if (this.disposed) return;
      this.renderDirty = false;
      const dt = Math.min((now - this.lastFrameMs) / 1000, 0.05);
      this.lastFrameMs = now;
      const keep = this.drawFrame(Math.max(dt, 0.016));
      this.afterDraw(() => {
        this.renderBusy = false;
        if (this.renderDirty || keep) {
          this.requestRender();
        }
      });
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.removeEventListener('change', this.handleControlsChange);
    this.controls.dispose();
    this.clearAllPieces();
    disposePieceGroup(this.tossCoin);
    this.burstGeo.dispose();
    (this.burstPoints.material as THREE.Material).dispose();
    this.dustGeo.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.board.dispose();
    this.geoCache.dispose();
    this.mats.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
