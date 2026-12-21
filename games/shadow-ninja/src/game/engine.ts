import { AudioEngine } from './audio';
import { preloadBackdrops } from './backgrounds';
import {
  BIOMES,
  COMBAT,
  DIFFICULTY_CONFIG,
  LEVEL_MODIFIERS,
  PHYSICS,
  TOTAL_LEVELS,
  getLevelScaling,
  getSkinById,
  getUpgradeStats,
} from './constants';
import { buildLevel } from './levels';
import { advanceMissions, ensureMissionBoard } from './missions';
import { renderGame } from './renderer';
import type {
  Afterimage,
  Enemy,
  FloatingText,
  GameScreen,
  HudSnapshot,
  InputState,
  LevelData,
  LevelScaling,
  LevelSummary,
  MissionEventType,
  MissionSkillTag,
  NinjaSkin,
  Particle,
  Player,
  Projectile,
  Rect,
  SaveData,
  SlashArc,
  SmokeCloud,
} from './types';

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function createEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    jumpPressed: false,
    upPressed: false,
    downPressed: false,
    attackPressed: false,
    throwPressed: false,
    dashPressed: false,
    specialPressed: false,
    smokePressed: false,
    stealthPressed: false,
    switchWeaponPressed: false,
    fanPressed: false,
    blinkPressed: false,
    guardPressed: false,
    healPressed: false,
  };
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: AudioEngine;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onSaveChange: (save: SaveData) => void;
  private save: SaveData;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private hudTimer = 0;

  private viewW = 1280;
  private viewH = 720;
  private viewScale = 1;
  private worldViewW = 1280;
  private worldViewH = 720;
  private dpr = 1;

  private mouseX = 640;
  private mouseY = 360;
  private mouseActiveTimer = 0;
  private pendingThrowAim: { x: number; y: number } | null = null;
  private modalInputDelay = 0;

  private screen: GameScreen = 'TITLE';
  private level: LevelData;
  private player: Player;
  private skin: NinjaSkin;

  private projectiles: Projectile[] = [];
  private smokeClouds: SmokeCloud[] = [];
  private slashArcs: SlashArc[] = [];
  private afterimages: Afterimage[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private weatherDrops: { x: number; y: number; vx: number; vy: number; size: number; phase: number }[] = [];

  private nextProjId = 1;
  private nextCollectId = 10000;

  private camX = 0;
  private camY = 0;
  private shakeMag = 0;
  private hitstopTimer = 0;
  private time = 0;
  private lightningTimer = 6;
  private lightningAlpha = 0;
  private specialFlash = 0;
  private damageFlash = 0;
  private toastText: string | null = null;
  private toastTimer = 0;

  private bossLocked = false;
  private bossDefeated = false;

  // Run stats
  private runScore = 0;
  private levelScore = 0;
  private levelCoins = 0;
  private levelDiamonds = 0;
  private enemiesDefeated = 0;
  private totalEnemies = 0;
  private secretsFound = 0;
  private totalSecrets = 0;
  private levelTime = 0;
  private levelDamageTaken = 0;
  private stealthStrikeActive = false;
  private missionSaveDirty = false;
  private missionFlushTimer = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private levelSummary: LevelSummary | null = null;

  // Input
  private keyInput: InputState = createEmptyInput();
  private touchHeld = { left: false, right: false, up: false, down: false, jump: false };
  private pendingPresses = {
    jump: false,
    up: false,
    down: false,
    attack: false,
    throw: false,
    dash: false,
    special: false,
    smoke: false,
    stealth: false,
    switchWeapon: false,
    fan: false,
    blink: false,
    guard: false,
    heal: false,
  };

  constructor(
    canvas: HTMLCanvasElement,
    initialSave: SaveData,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onSaveChange: (save: SaveData) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    this.ctx = ctx;
    this.save = { ...initialSave };
    this.skin = getSkinById(this.save.equippedSkin);
    this.onHudUpdate = onHudUpdate;
    this.onSaveChange = onSaveChange;
    this.audio = new AudioEngine();
    this.audio.setSettings(this.save.musicEnabled, this.save.sfxEnabled);

    preloadBackdrops();

    this.level = buildLevel(1, this.save.difficulty);
    this.player = this.createPlayer(this.level.spawn.x, this.level.spawn.y);
    this.setupTitleShowcase();
    this.handleResize();
    this.initWeather();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('mousedown', this.handleCanvasMouseDown);
    this.canvas.addEventListener('mousemove', this.handleCanvasMouseMove);
    this.canvas.addEventListener('mouseleave', this.handleCanvasMouseLeave);
    this.canvas.addEventListener('wheel', this.handleCanvasWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);

    this.lastTimestamp = performance.now();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private setupTitleShowcase(): void {
    this.level = buildLevel(1, this.save.difficulty);
    this.player = this.createPlayer(440, 14 * 48 - PHYSICS.PLAYER_H);
    this.player.facing = 1;
    this.player.grounded = true;
    this.clearTransientEntities();
    this.initWeather();
    this.camX = 0;
    this.camY = Math.max(0, this.level.height - this.worldViewH);
  }

  private createPlayer(x: number, y: number): Player {
    const stats = getUpgradeStats(this.save.upgrades);
    const scarf = Array.from({ length: 9 }, (_, i) => ({ x: x + 10 - i * 4, y: y + 14 }));
    return {
      x,
      y,
      w: PHYSICS.PLAYER_W,
      h: PHYSICS.PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      energy: stats.maxEnergy,
      maxEnergy: stats.maxEnergy,
      grounded: false,
      onBridge: false,
      onWall: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsLeft: 2,
      crouching: false,
      sliding: false,
      slideTimer: 0,
      slideCooldown: 0,
      dashing: false,
      dashTimer: 0,
      dashCooldown: 0,
      attackTimer: 0,
      attackCooldown: 0,
      attackBufferTimer: 0,
      attackCombo: 1,
      activeComboStep: 1,
      comboResetTimer: 0,
      attackHitIds: new Set<number>(),
      throwTimer: 0,
      throwCooldown: 0,
      smokeCooldown: 0,
      specialCooldown: 0,
      fanCooldown: 0,
      blinkCooldown: 0,
      guardCooldown: 0,
      guardTimer: 0,
      healCooldown: 0,
      stealthActive: false,
      inStealthZone: false,
      inSmoke: false,
      stealthAlpha: 1,
      invulnTimer: 0,
      hurtTimer: 0,
      hitFlash: 0,
      dropThroughTimer: 0,
      weapon: 'shuriken',
      animState: 'idle',
      animTime: 0,
      dead: false,
      deathTimer: 0,
      safeX: x,
      safeY: y,
      spawnX: x,
      spawnY: y,
      scarf,
      stepTimer: 0,
      wallJumpLockTimer: 0,
    };
  }

  private clearTransientEntities(): void {
    this.projectiles = [];
    this.smokeClouds = [];
    this.slashArcs = [];
    this.afterimages = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.specialFlash = 0;
    this.damageFlash = 0;
    this.bossLocked = false;
    this.bossDefeated = false;
  }

  public startLevel(levelIndex: number, preserveRunScore = false): void {
    this.audio.unlock();
    const clampedIndex = clamp(Math.floor(levelIndex), 1, TOTAL_LEVELS);
    this.level = buildLevel(clampedIndex, this.save.difficulty);
    this.player = this.createPlayer(this.level.spawn.x, this.level.spawn.y);
    this.clearTransientEntities();
    if (!preserveRunScore) {
      this.runScore = 0;
    }
    this.levelScore = 0;
    this.levelCoins = 0;
    this.levelDiamonds = 0;
    this.enemiesDefeated = 0;
    this.totalEnemies = this.level.enemies.length;
    this.secretsFound = 0;
    this.totalSecrets = this.level.secretWalls.length;
    this.levelTime = 0;
    this.levelDamageTaken = 0;
    this.stealthStrikeActive = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.levelSummary = null;
    this.save = { ...this.save, missions: ensureMissionBoard(this.save.missions) };
    this.screen = 'PLAYING';
    this.initWeather();
    this.snapCamera();
    this.audio.setBiome(this.level.meta.biome, false);
    const mod = LEVEL_MODIFIERS[this.level.meta.modifier];
    const modSuffix = mod.id !== 'none' ? ` · ${mod.label}` : '';
    this.showToast(`Level ${clampedIndex} · ${this.level.meta.name}${modSuffix}`, mod.id !== 'none' ? 2.9 : 2.4);
    this.emitHud();
  }

  private getScaling(): LevelScaling {
    return getLevelScaling(this.level.meta.index, this.save.difficulty, this.level.meta.modifier);
  }

  public restartLevel(): void {
    this.startLevel(this.level.meta.index, false);
  }

  public respawnAtCheckpoint(): void {
    if (this.screen !== 'GAME_OVER') return;
    this.audio.unlock();
    const p = this.player;
    p.x = p.spawnX;
    p.y = p.spawnY;
    p.vx = 0;
    p.vy = 0;
    p.hp = p.maxHp;
    p.energy = p.maxEnergy;
    p.dead = false;
    p.deathTimer = 0;
    p.invulnTimer = 1.6;
    p.hurtTimer = 0;
    p.guardTimer = 0;
    p.fanCooldown = 0;
    p.blinkCooldown = 0;
    p.guardCooldown = 0;
    p.healCooldown = 0;
    p.stealthActive = false;
    p.jumpsLeft = 2;
    p.safeX = p.spawnX;
    p.safeY = p.spawnY;
    for (let i = 0; i < p.scarf.length; i++) {
      p.scarf[i] = { x: p.x + p.w / 2 - i * 4, y: p.y + 14 };
    }
    // Reset boss if player died inside boss fight
    if (this.bossLocked && !this.bossDefeated) {
      this.bossLocked = false;
      this.audio.setBiome(this.level.meta.biome, false);
      const boss = this.level.enemies.find((e) => e.isBoss);
      if (boss) {
        boss.hp = boss.maxHp;
        boss.phase = 1;
        boss.state = 'patrol';
        boss.stateTimer = 0;
        boss.attackCooldown = 1.0;
        boss.didDealDamage = false;
        boss.hitFlash = 0;
        boss.confusedTimer = 0;
        boss.alpha = 1;
        boss.x = boss.patrolMaxX - 180;
        boss.y = boss.homeY;
        boss.vx = 0;
        boss.vy = 0;
      }
    }
    this.damageFlash = 0;
    this.projectiles = [];
    this.smokeClouds = [];
    this.screen = 'PLAYING';
    this.snapCamera();
    this.emitHud();
  }

  public nextLevel(): void {
    const next = this.level.meta.index + 1;
    if (next <= TOTAL_LEVELS) {
      this.startLevel(next, true);
    } else {
      this.screen = 'VICTORY';
      this.emitHud();
    }
  }

  public togglePause(): void {
    if (this.screen === 'PLAYING') {
      this.flushMissionSave();
      this.screen = 'PAUSED';
      this.clearHeldInputs();
      this.emitHud();
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      this.emitHud();
    }
  }

  public goToTitle(): void {
    this.flushMissionSave();
    this.screen = 'TITLE';
    this.clearHeldInputs();
    this.setupTitleShowcase();
    this.audio.setBiome('bamboo_forest', false);
    this.emitHud();
  }

  private recordMissionEvent(event: MissionEventType, amount = 1, skillTag?: MissionSkillTag, immediateFlush = true): void {
    const currentBoard = ensureMissionBoard(this.save.missions);
    const res = advanceMissions(currentBoard, event, amount, { skillTag });
    if (!res.changed) return;
    this.save = { ...this.save, missions: res.board };
    this.missionSaveDirty = true;
    if (res.newlyCompleted.length > 0) {
      const m = res.newlyCompleted[0];
      const tag = m.tier === 'bounty' ? 'Bounty Complete' : 'Daily Complete';
      this.showToast(`${tag} · ${m.title} (+${m.rewardCoins}c, +${m.rewardShards} shards)`, 3.2);
      this.audio.playSecret();
      this.flushMissionSave();
      return;
    }
    if (immediateFlush) {
      this.flushMissionSave();
    }
  }

  private flushMissionSave(): void {
    if (!this.missionSaveDirty) return;
    this.missionSaveDirty = false;
    this.missionFlushTimer = 0;
    this.onSaveChange(this.save);
  }

  public updateSave(nextSave: SaveData): void {
    this.save = { ...nextSave };
    this.skin = getSkinById(this.save.equippedSkin);
    const stats = getUpgradeStats(this.save.upgrades);
    if (this.player) {
      const hpDelta = stats.maxHp - this.player.maxHp;
      const enDelta = stats.maxEnergy - this.player.maxEnergy;
      this.player.maxHp = stats.maxHp;
      this.player.maxEnergy = stats.maxEnergy;
      if (hpDelta > 0) this.player.hp = Math.min(stats.maxHp, this.player.hp + hpDelta);
      if (enDelta > 0) this.player.energy = Math.min(stats.maxEnergy, this.player.energy + enDelta);
    }
    this.audio.setSettings(this.save.musicEnabled, this.save.sfxEnabled);
    this.onSaveChange(this.save);
    this.emitHud();
  }

  public toggleMusic(): void {
    this.audio.unlock();
    this.updateSave({ ...this.save, musicEnabled: !this.save.musicEnabled });
  }

  public toggleSfx(): void {
    this.audio.unlock();
    this.updateSave({ ...this.save, sfxEnabled: !this.save.sfxEnabled });
  }

  public setTouchControl(control: keyof GameEngine['touchHeld'], active: boolean): void {
    this.audio.unlock();
    const prev = this.touchHeld[control];
    this.touchHeld[control] = active;
    if (active && !prev) {
      if (control === 'jump') this.pendingPresses.jump = true;
      if (control === 'up') this.pendingPresses.up = true;
      if (control === 'down') this.pendingPresses.down = true;
    }
  }

  public triggerTouchAction(
    action: 'attack' | 'throw' | 'dash' | 'special' | 'smoke' | 'stealth' | 'switchWeapon' | 'fan' | 'blink' | 'guard' | 'heal'
  ): void {
    this.audio.unlock();
    if (action === 'throw') this.pendingThrowAim = null;
    this.pendingPresses[action] = true;
  }

  private clearHeldInputs(): void {
    this.keyInput = createEmptyInput();
    this.touchHeld = { left: false, right: false, up: false, down: false, jump: false };
    this.pendingThrowAim = null;
    Object.keys(this.pendingPresses).forEach((k) => {
      this.pendingPresses[k as keyof typeof this.pendingPresses] = false;
    });
  }

  private showToast(text: string, duration = 2.0): void {
    this.toastText = text;
    this.toastTimer = duration;
  }

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    this.viewW = Math.max(320, parent ? parent.clientWidth : window.innerWidth);
    this.viewH = Math.max(320, parent ? parent.clientHeight : window.innerHeight);
    const worldH = this.level ? this.level.height : 864;
    const targetWorldH = this.viewW < 768 ? 560 : 720;
    let scale = clamp(this.viewH / targetWorldH, 0.58, 1.38);
    if (this.viewH / scale > worldH) {
      scale = this.viewH / worldH;
    }
    this.viewScale = scale;
    this.worldViewW = this.viewW / scale;
    this.worldViewH = this.viewH / scale;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.screen === 'TITLE') {
      this.camY = Math.max(0, worldH - this.worldViewH);
    }
    this.initWeather();
  };

  private handleBlur = (): void => {
    this.clearHeldInputs();
    this.mouseActiveTimer = 0;
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      this.emitHud();
    }
  };

  private updateMouseCoords(e: MouseEvent): { wx: number; wy: number } {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = clamp(e.clientX - rect.left, 0, this.viewW);
    this.mouseY = clamp(e.clientY - rect.top, 0, this.viewH);
    this.mouseActiveTimer = 3.5;
    return {
      wx: this.camX + this.mouseX / this.viewScale,
      wy: this.camY + this.mouseY / this.viewScale,
    };
  }

  private handleCanvasMouseMove = (e: MouseEvent): void => {
    const caps = (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities;
    if (caps?.firesTouchEvents) return;
    if (this.screen !== 'PLAYING') return;
    this.updateMouseCoords(e);
  };

  private handleCanvasMouseLeave = (): void => {
    this.mouseActiveTimer = 0;
  };

  private handleCanvasWheel = (e: WheelEvent): void => {
    if (this.screen !== 'PLAYING') return;
    if (Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    this.audio.unlock();
    this.pendingPresses.switchWeapon = true;
  };

  private handleCanvasMouseDown = (e: MouseEvent): void => {
    if (e.target !== this.canvas) return;
    const caps = (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities;
    if (caps?.firesTouchEvents) return;
    if (this.screen !== 'PLAYING') return;
    this.audio.unlock();
    const { wx, wy } = this.updateMouseCoords(e);
    const pcx = this.player.x + this.player.w / 2;
    const clickDir: 1 | -1 = wx >= pcx ? 1 : -1;

    if (e.button === 0) {
      e.preventDefault();
      if (!this.player.dashing && !this.player.sliding && this.player.hurtTimer <= 0) {
        if ((clickDir === 1 && !this.keyInput.left) || (clickDir === -1 && !this.keyInput.right)) {
          this.player.facing = clickDir;
        }
      }
      this.pendingPresses.attack = true;
    } else if (e.button === 2) {
      e.preventDefault();
      this.pendingThrowAim = { x: wx, y: wy };
      this.pendingPresses.throw = true;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    this.audio.unlock();

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat && (this.screen === 'PLAYING' || this.screen === 'PAUSED')) {
        this.togglePause();
      }
      return;
    }

    if (e.repeat) return;

    if (code === 'KeyR') {
      if (this.screen === 'PLAYING' || this.screen === 'PAUSED') {
        this.restartLevel();
        return;
      }
      if (this.screen === 'GAME_OVER' && this.modalInputDelay <= 0) {
        this.respawnAtCheckpoint();
        return;
      }
    }

    if ((code === 'Enter' || code === 'Space') && this.modalInputDelay <= 0) {
      if (this.screen === 'LEVEL_COMPLETE') {
        e.preventDefault();
        this.nextLevel();
        return;
      }
      if (this.screen === 'GAME_OVER') {
        e.preventDefault();
        this.respawnAtCheckpoint();
        return;
      }
      if (this.screen === 'VICTORY') {
        e.preventDefault();
        this.startLevel(1, false);
        return;
      }
    }

    switch (code) {
      case 'KeyA':
      case 'ArrowLeft':
        this.keyInput.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keyInput.right = true;
        break;
      case 'KeyW':
      case 'ArrowUp':
        this.keyInput.up = true;
        this.pendingPresses.up = true;
        if (this.player.onWall === 0 || this.player.grounded) {
          this.pendingPresses.jump = true;
        }
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.keyInput.down = true;
        this.pendingPresses.down = true;
        break;
      case 'Space':
        this.keyInput.jump = true;
        this.pendingPresses.jump = true;
        break;
      case 'KeyJ':
      case 'KeyZ':
        this.pendingPresses.attack = true;
        break;
      case 'KeyK':
      case 'KeyX':
        this.pendingThrowAim = null;
        this.pendingPresses.throw = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.pendingPresses.dash = true;
        break;
      case 'KeyE':
        this.pendingPresses.special = true;
        break;
      case 'KeyL':
        this.pendingPresses.smoke = true;
        break;
      case 'KeyC':
        this.pendingPresses.stealth = true;
        break;
      case 'KeyQ':
        this.pendingPresses.switchWeapon = true;
        break;
      case 'KeyF':
        this.pendingPresses.fan = true;
        break;
      case 'KeyG':
        this.pendingPresses.blink = true;
        break;
      case 'KeyV':
        this.pendingPresses.guard = true;
        break;
      case 'KeyH':
        this.pendingPresses.heal = true;
        break;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    switch (e.code) {
      case 'KeyA':
      case 'ArrowLeft':
        this.keyInput.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keyInput.right = false;
        break;
      case 'KeyW':
      case 'ArrowUp':
        this.keyInput.up = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.keyInput.down = false;
        break;
      case 'Space':
        this.keyInput.jump = false;
        break;
    }
  };

  private consumeInput(): InputState {
    const inp: InputState = {
      left: this.keyInput.left || this.touchHeld.left,
      right: this.keyInput.right || this.touchHeld.right,
      up: this.keyInput.up || this.touchHeld.up,
      down: this.keyInput.down || this.touchHeld.down,
      jump: this.keyInput.jump || this.keyInput.up || this.touchHeld.jump || this.touchHeld.up,
      jumpPressed: this.pendingPresses.jump,
      upPressed: this.pendingPresses.up,
      downPressed: this.pendingPresses.down,
      attackPressed: this.pendingPresses.attack,
      throwPressed: this.pendingPresses.throw,
      dashPressed: this.pendingPresses.dash,
      specialPressed: this.pendingPresses.special,
      smokePressed: this.pendingPresses.smoke,
      stealthPressed: this.pendingPresses.stealth,
      switchWeaponPressed: this.pendingPresses.switchWeapon,
      fanPressed: this.pendingPresses.fan,
      blinkPressed: this.pendingPresses.blink,
      guardPressed: this.pendingPresses.guard,
      healPressed: this.pendingPresses.heal,
    };
    this.pendingPresses.jump = false;
    this.pendingPresses.up = false;
    this.pendingPresses.down = false;
    this.pendingPresses.attack = false;
    this.pendingPresses.throw = false;
    this.pendingPresses.dash = false;
    this.pendingPresses.special = false;
    this.pendingPresses.smoke = false;
    this.pendingPresses.stealth = false;
    this.pendingPresses.switchWeapon = false;
    this.pendingPresses.fan = false;
    this.pendingPresses.blink = false;
    this.pendingPresses.guard = false;
    this.pendingPresses.heal = false;
    return inp;
  }

  private loop = (now: number): void => {
    const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    this.accumulator += rawDt;
    while (this.accumulator >= this.fixedDt) {
      this.step(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    const shakeX = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    renderGame(this.ctx, this.viewW, this.viewH, {
      level: this.level,
      player: this.player,
      skin: this.skin,
      projectiles: this.projectiles,
      smokeClouds: this.smokeClouds,
      slashArcs: this.slashArcs,
      afterimages: this.afterimages,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      camX: this.camX,
      camY: this.camY,
      viewScale: this.viewScale,
      worldViewW: this.worldViewW,
      worldViewH: this.worldViewH,
      shakeX,
      shakeY,
      time: this.time,
      lightningAlpha: this.lightningAlpha,
      bossLocked: this.bossLocked,
      specialFlash: this.specialFlash,
      damageFlash: this.damageFlash,
      mouseX: this.mouseX,
      mouseY: this.mouseY,
      mouseAlpha: this.screen === 'PLAYING' ? clamp(this.mouseActiveTimer / 0.6, 0, 1) : 0,
      weatherDrops: this.weatherDrops,
      isTitleDemo: this.screen === 'TITLE',
    });

    this.rafId = requestAnimationFrame(this.loop);
  };

  private step(dt: number): void {
    this.time += dt;
    this.shakeMag = Math.max(0, this.shakeMag - dt * 36);
    this.specialFlash = Math.max(0, this.specialFlash - dt * 3.5);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 3.2);
    this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.8);
    this.mouseActiveTimer = Math.max(0, this.mouseActiveTimer - dt);

    this.updateWeather(dt);

    if (this.screen === 'TITLE') {
      // Frame the ninja cleanly on solid ground to the right of the menu text
      const showcaseX = 1015;
      this.player.x = showcaseX;
      this.player.y = 14 * 48 - PHYSICS.PLAYER_H;
      this.player.facing = 1;
      this.player.grounded = true;
      this.player.animState = 'idle';
      this.player.animTime += dt;
      const desiredCamX = showcaseX - this.worldViewW * 0.72 + Math.sin(this.time * 0.22) * 24;
      this.camX = clamp(desiredCamX, 0, Math.max(0, this.level.width - this.worldViewW));
      this.camY = clamp(14 * 48 - this.worldViewH * 0.76, 0, Math.max(0, this.level.height - this.worldViewH));
      this.updateScarf(dt, true);
      return;
    }

    if (this.screen !== 'PLAYING') {
      this.modalInputDelay = Math.max(0, this.modalInputDelay - dt);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.levelTime += dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    const input = this.consumeInput();
    this.updateMovingPlatforms(dt);
    this.updatePlayer(dt, input);
    this.updateScarf(dt, false);
    this.updateFallingRocks(dt);
    this.updateSmokeClouds(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateCollectibles(dt);
    this.updateWorldInteractions(dt);
    this.updateEffects(dt);
    this.updateCamera(dt);

    if (this.missionSaveDirty) {
      this.missionFlushTimer += dt;
      if (this.missionFlushTimer >= 1.5) {
        this.flushMissionSave();
      }
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.06) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private initWeather(): void {
    const weather = BIOMES[this.level.meta.biome].weather;
    const count = weather === 'rain' || weather === 'blood_rain' ? 115 : 42;
    this.weatherDrops = Array.from({ length: count }, () => {
      if (weather === 'rain' || weather === 'blood_rain') {
        return {
          x: Math.random() * (this.viewW + 200),
          y: Math.random() * this.viewH,
          vx: -210,
          vy: 760 + Math.random() * 200,
          size: 12,
          phase: Math.random() * 6.28,
        };
      }
      if (weather === 'embers') {
        return {
          x: Math.random() * this.viewW,
          y: Math.random() * this.viewH,
          vx: 18 + Math.random() * 28,
          vy: -(34 + Math.random() * 48),
          size: 3 + Math.random() * 3.5,
          phase: Math.random() * 6.28,
        };
      }
      return {
        x: Math.random() * this.viewW,
        y: Math.random() * this.viewH,
        vx: -(22 + Math.random() * 38),
        vy: 18 + Math.random() * 32,
        size: 4 + Math.random() * 4.5,
        phase: Math.random() * 6.28,
      };
    });
  }

  private updateWeather(dt: number): void {
    const weather = BIOMES[this.level.meta.biome].weather;
    if (weather === 'rain' || weather === 'blood_rain') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningAlpha = 1;
        this.lightningTimer = 7 + Math.random() * 9;
      }
    }
    for (const d of this.weatherDrops) {
      d.x += (d.vx + (weather === 'leaves' || weather === 'petals' ? Math.sin(this.time * 2 + d.phase) * 20 : 0)) * dt;
      d.y += d.vy * dt;
      if (d.y > this.viewH + 20) {
        d.y = -15;
        d.x = Math.random() * (this.viewW + 240);
      } else if (d.y < -20) {
        d.y = this.viewH + 15;
        d.x = Math.random() * this.viewW;
      }
      if (d.x < -30) d.x = this.viewW + 30;
      if (d.x > this.viewW + 240) d.x = -20;
    }
  }

  private updateMovingPlatforms(dt: number): void {
    for (const mp of this.level.movingPlatforms) {
      mp.prevX = mp.x;
      mp.prevY = mp.y;
      const dx = mp.endX - mp.startX;
      const dy = mp.endY - mp.startY;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) continue;
      mp.phase += (mp.speed / dist) * dt;
      const t = (1 - Math.cos(mp.phase * Math.PI)) * 0.5;
      mp.x = mp.startX + dx * t;
      mp.y = mp.startY + dy * t;
      mp.vx = (mp.x - mp.prevX) / dt;
      mp.vy = (mp.y - mp.prevY) / dt;
    }
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    const stats = getUpgradeStats(this.save.upgrades);
    p.animTime += dt;

    if (p.dead) {
      p.deathTimer += dt;
      p.vy = Math.min(PHYSICS.MAX_FALL, p.vy + PHYSICS.GRAVITY * dt);
      p.y += p.vy * dt;
      this.resolveVerticalPlatforms(p, false);
      if (p.deathTimer >= 1.15) {
        this.modalInputDelay = 0.45;
        this.screen = 'GAME_OVER';
        this.emitHud();
      }
      return;
    }

    // Cooldowns & timers
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    p.slideCooldown = Math.max(0, p.slideCooldown - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.attackBufferTimer = Math.max(0, p.attackBufferTimer - dt);
    p.throwCooldown = Math.max(0, p.throwCooldown - dt);
    p.smokeCooldown = Math.max(0, p.smokeCooldown - dt);
    p.specialCooldown = Math.max(0, p.specialCooldown - dt);
    p.fanCooldown = Math.max(0, p.fanCooldown - dt);
    p.blinkCooldown = Math.max(0, p.blinkCooldown - dt);
    p.guardCooldown = Math.max(0, p.guardCooldown - dt);
    p.guardTimer = Math.max(0, p.guardTimer - dt);
    p.healCooldown = Math.max(0, p.healCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
    p.throwTimer = Math.max(0, p.throwTimer - dt);
    p.wallJumpLockTimer = Math.max(0, p.wallJumpLockTimer - dt);

    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.attackCombo = 1;
    }

    // Energy regeneration / stealth drain
    if (p.stealthActive) {
      p.energy -= COMBAT.STEALTH_DRAIN * dt;
      if (p.energy <= 0) {
        p.energy = 0;
        p.stealthActive = false;
      }
    } else {
      p.energy = Math.min(p.maxEnergy, p.energy + stats.energyRegen * dt);
    }

    // Stealth zone & smoke detection
    const pRect: Rect = { x: p.x, y: p.y, w: p.w, h: p.h };
    p.inStealthZone = this.level.stealthZones.some((sz) => rectsOverlap(pRect, sz));
    p.inSmoke = this.smokeClouds.some(
      (sc) => Math.hypot(p.x + p.w / 2 - sc.x, p.y + p.h / 2 - sc.y) < sc.radius * 0.9
    );
    const targetAlpha = p.stealthActive || p.inSmoke ? 0.34 : p.inStealthZone ? 0.48 : 1;
    p.stealthAlpha += (targetAlpha - p.stealthAlpha) * Math.min(1, dt * 12);

    // Weapon switch
    if (input.switchWeaponPressed) {
      p.weapon = p.weapon === 'shuriken' ? 'kunai' : 'shuriken';
      this.spawnText(p.x + p.w / 2, p.y - 12, p.weapon === 'kunai' ? 'KUNAI' : 'SHURIKEN', '#e2e8f0', 0.85);
    }

    // Toggle stealth
    if (input.stealthPressed) {
      if (!p.stealthActive && p.energy >= 10) {
        p.stealthActive = true;
        this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 10, '#64748b', 'circle', 90);
        this.spawnText(p.x + p.w / 2, p.y - 14, 'STEALTH', '#94a3b8', 0.85);
      } else {
        p.stealthActive = false;
      }
    }

    // Jump buffer
    if (input.jumpPressed) {
      // Drop through bridge if holding down
      if (input.down && p.grounded && p.onBridge) {
        p.dropThroughTimer = 0.24;
        p.y += 4;
        p.grounded = false;
        p.vy = 110;
      } else {
        p.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
      }
    }

    // Movement axis
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    // Slide & crouch
    if (!p.dashing && p.hurtTimer <= 0) {
      if (p.sliding) {
        p.slideTimer -= dt;
        p.vx = p.facing * PHYSICS.SLIDE_SPEED;
        if (Math.random() < 0.45) {
          this.particles.push({
            x: p.x + p.w / 2 - p.facing * 8,
            y: p.y + p.h - 2,
            vx: -p.facing * (40 + Math.random() * 60),
            vy: -20 - Math.random() * 35,
            size: 4,
            color: '#94a3b8',
            alpha: 0.6,
            life: 0.24,
            maxLife: 0.24,
            gravity: 0,
            drag: 0.92,
            shape: 'circle',
            rotation: 0,
            rotSpeed: 0,
          });
        }
        if (p.slideTimer <= 0 || !p.grounded) {
          p.sliding = false;
          this.tryStandUp();
        }
      } else if (input.down && p.grounded) {
        if (Math.abs(p.vx) > 170 && input.downPressed && p.slideCooldown <= 0) {
          p.sliding = true;
          p.slideTimer = PHYSICS.SLIDE_DURATION;
          p.slideCooldown = PHYSICS.SLIDE_COOLDOWN;
          this.setPlayerHeight(PHYSICS.PLAYER_CROUCH_H);
          this.audio.playSlide();
        } else {
          p.crouching = true;
          this.setPlayerHeight(PHYSICS.PLAYER_CROUCH_H);
        }
      } else if (p.crouching) {
        this.tryStandUp();
      }
    }

    // Dash
    if (input.dashPressed && p.dashCooldown <= 0 && !p.dashing && p.hurtTimer <= 0 && p.energy >= COMBAT.DASH_ENERGY) {
      p.dashing = true;
      p.dashTimer = PHYSICS.DASH_DURATION;
      p.dashCooldown = stats.dashCooldown;
      p.invulnTimer = Math.max(p.invulnTimer, PHYSICS.DASH_DURATION + 0.06);
      p.energy -= COMBAT.DASH_ENERGY;
      if (moveDir !== 0) p.facing = moveDir as 1 | -1;
      p.vx = p.facing * PHYSICS.DASH_SPEED;
      p.vy = 0;
      p.sliding = false;
      this.audio.playDash();
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 10, this.skin.scarfColor, 'spark', 180);
    }

    if (p.dashing) {
      p.dashTimer -= dt;
      p.vx = p.facing * PHYSICS.DASH_SPEED;
      p.vy = 0;
      this.afterimages.push({
        x: p.x,
        y: p.y,
        w: p.w,
        h: p.h,
        facing: p.facing,
        life: 0.16,
        maxLife: 0.16,
        color: this.skin.scarfColor,
        crouching: p.crouching || p.sliding,
      });
      if (p.dashTimer <= 0) {
        p.dashing = false;
        p.vx *= 0.45;
      }
    } else if (!p.sliding) {
      // Horizontal accel/decel
      if (p.hurtTimer <= 0 && p.wallJumpLockTimer <= 0) {
        if (moveDir !== 0 && !p.crouching) {
          p.facing = moveDir as 1 | -1;
          const maxSpd = (p.stealthActive ? PHYSICS.STEALTH_SPEED : PHYSICS.RUN_SPEED) * stats.speedMult;
          const accel = p.grounded ? PHYSICS.GROUND_ACCEL : PHYSICS.AIR_ACCEL;
          p.vx = this.approach(p.vx, moveDir * maxSpd, accel * dt);
        } else {
          const decel = p.grounded ? PHYSICS.GROUND_DECEL : PHYSICS.AIR_DECEL;
          p.vx = this.approach(p.vx, 0, decel * dt);
        }
      }

      // Wall slide / climb
      const pressingWall = p.onWall !== 0 && (moveDir === p.onWall || input.up);
      if (!p.grounded && p.onWall !== 0 && pressingWall && p.hurtTimer <= 0) {
        if (input.up) {
          p.vy = -PHYSICS.WALL_CLIMB_SPEED;
          p.jumpsLeft = 2;
        } else if (p.vy > PHYSICS.WALL_SLIDE_SPEED) {
          p.vy = PHYSICS.WALL_SLIDE_SPEED;
          if (Math.random() < 0.25) {
            this.particles.push({
              x: p.onWall === 1 ? p.x + p.w : p.x,
              y: p.y + 18,
              vx: -p.onWall * 30,
              vy: -15,
              size: 3,
              color: '#cbd5e1',
              alpha: 0.5,
              life: 0.2,
              maxLife: 0.2,
              gravity: 0,
              drag: 0.9,
              shape: 'circle',
              rotation: 0,
              rotSpeed: 0,
            });
          }
        }
      } else {
        // Gravity
        p.vy = Math.min(PHYSICS.MAX_FALL, p.vy + PHYSICS.GRAVITY * dt);
      }
    }

    // Execute buffered jump
    if (p.jumpBufferTimer > 0 && p.hurtTimer <= 0) {
      if (p.coyoteTimer > 0) {
        p.vy = PHYSICS.JUMP_VEL;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsLeft = 1;
        p.sliding = false;
        this.tryStandUp();
        this.audio.playJump(false);
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, 6, '#cbd5e1', 'circle', 85);
      } else if (p.onWall !== 0 && !p.grounded) {
        // Wall jump away from wall
        p.vx = -p.onWall * PHYSICS.WALL_JUMP_VX;
        p.vy = PHYSICS.WALL_JUMP_VY;
        p.facing = (-p.onWall) as 1 | -1;
        p.wallJumpLockTimer = 0.13;
        p.jumpsLeft = 1;
        p.jumpBufferTimer = 0;
        this.audio.playJump(false);
        this.spawnBurst(p.onWall === 1 ? p.x + p.w : p.x, p.y + p.h / 2, 7, '#e2e8f0', 'circle', 110);
      } else if (p.jumpsLeft > 0) {
        p.vy = PHYSICS.DOUBLE_JUMP_VEL;
        p.jumpsLeft--;
        p.jumpBufferTimer = 0;
        p.animTime = 0;
        p.sliding = false;
        this.tryStandUp();
        this.audio.playJump(true);
        this.particles.push({
          x: p.x + p.w / 2,
          y: p.y + p.h,
          vx: 0,
          vy: 0,
          size: 14,
          color: this.skin.scarfColor,
          alpha: 0.75,
          life: 0.22,
          maxLife: 0.22,
          gravity: 0,
          drag: 1,
          shape: 'ring',
          rotation: 0,
          rotSpeed: 0,
        });
      }
    }

    // Variable jump height (short hop when releasing Space early)
    if (!input.jump && p.vy < -280 && !p.dashing) {
      p.vy *= 0.88;
    }

    // Combat actions (with 0.11s sword attack buffer for fluid 3-hit combos)
    if (input.attackPressed) {
      p.attackBufferTimer = 0.11;
    }
    if (p.attackBufferTimer > 0 && p.attackCooldown <= 0 && p.hurtTimer <= 0 && !p.sliding) {
      p.attackBufferTimer = 0;
      this.performSwordAttack();
    }
    if (input.throwPressed) {
      const aim = this.pendingThrowAim;
      this.pendingThrowAim = null;
      if (p.throwCooldown <= 0 && p.hurtTimer <= 0) {
        this.performThrow(aim);
      }
    }
    if (input.smokePressed && p.smokeCooldown <= 0 && p.energy >= COMBAT.SMOKE_COST) {
      this.performSmokeBomb();
    }
    if (input.specialPressed && p.specialCooldown <= 0 && p.energy >= COMBAT.SPECIAL_COST && p.hurtTimer <= 0) {
      this.performSpecialAttack();
    }
    if (input.fanPressed && p.fanCooldown <= 0 && p.energy >= COMBAT.FAN_COST && p.hurtTimer <= 0) {
      this.performShurikenFan();
    }
    if (input.blinkPressed && p.blinkCooldown <= 0 && p.energy >= COMBAT.BLINK_COST && p.hurtTimer <= 0) {
      this.performShadowBlink();
    }
    if (input.guardPressed && p.guardCooldown <= 0 && p.energy >= COMBAT.GUARD_COST) {
      this.performWindGuard();
    }
    if (input.healPressed && p.healCooldown <= 0 && p.energy >= COMBAT.HEAL_COST && p.hp < p.maxHp && !p.dead) {
      this.performLotusMend();
    }

    if (p.attackTimer > 0) {
      p.attackTimer -= dt;
      this.checkSwordHits();
    }

    // Move & collide horizontally
    const wasGrounded = p.grounded;
    p.x += p.vx * dt;
    this.resolveHorizontalPlatforms(p);

    // Move & collide vertically
    p.grounded = false;
    p.onBridge = false;
    p.y += p.vy * dt;
    this.resolveVerticalPlatforms(p, p.dropThroughTimer <= 0);

    if (p.grounded) {
      p.coyoteTimer = PHYSICS.COYOTE_TIME;
      p.jumpsLeft = 2;
      if (!wasGrounded && p.vy >= 0) {
        this.audio.playLand();
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, 5, '#cbd5e1', 'circle', 65);
      }
      // Record safe ground position away from spikes/edges
      if (!this.isNearHazard(p.x, p.y, p.w, p.h)) {
        p.safeX = p.x;
        p.safeY = p.y - (PHYSICS.PLAYER_H - p.h);
      }
      // Footstep dust
      if (Math.abs(p.vx) > 120 && !p.sliding) {
        p.stepTimer -= dt;
        if (p.stepTimer <= 0) {
          p.stepTimer = 0.24;
          this.particles.push({
            x: p.x + p.w / 2,
            y: p.y + p.h - 2,
            vx: -p.facing * 25,
            vy: -18,
            size: 3.2,
            color: '#94a3b8',
            alpha: 0.45,
            life: 0.22,
            maxLife: 0.22,
            gravity: 0,
            drag: 0.9,
            shape: 'circle',
            rotation: 0,
            rotSpeed: 0,
          });
        }
      }
    }

    // Check if player fell below world
    if (p.y > this.level.height + 100) {
      this.damagePlayer(25, 0, true);
    }

    // Choose animation state
    if (p.hurtTimer > 0) p.animState = 'hurt';
    else if (p.dashing) p.animState = 'dash';
    else if (p.attackTimer > 0) p.animState = 'attack';
    else if (p.throwTimer > 0) p.animState = 'throw';
    else if (p.sliding) p.animState = 'slide';
    else if (p.crouching) p.animState = 'crouch';
    else if (!p.grounded && p.onWall !== 0 && input.up) p.animState = 'wall_climb';
    else if (!p.grounded && p.onWall !== 0 && p.vy > 0) p.animState = 'wall_slide';
    else if (!p.grounded && p.vy < 0 && p.jumpsLeft === 0) p.animState = 'double_jump';
    else if (!p.grounded && p.vy < 0) p.animState = 'jump';
    else if (!p.grounded) p.animState = 'fall';
    else if (Math.abs(p.vx) > 20) p.animState = 'run';
    else p.animState = 'idle';
  }

  private setPlayerHeight(newH: number): void {
    const p = this.player;
    if (p.h === newH) return;
    p.y += p.h - newH;
    p.h = newH;
  }

  private tryStandUp(): void {
    const p = this.player;
    if (p.h === PHYSICS.PLAYER_H) {
      p.crouching = false;
      return;
    }
    const testRect: Rect = {
      x: p.x + 2,
      y: p.y - (PHYSICS.PLAYER_H - p.h),
      w: p.w - 4,
      h: PHYSICS.PLAYER_H,
    };
    const blocked = this.level.platforms.some((pl) => pl.kind !== 'bridge' && rectsOverlap(testRect, pl));
    if (!blocked) {
      this.setPlayerHeight(PHYSICS.PLAYER_H);
      p.crouching = false;
    }
  }

  private isNearHazard(x: number, y: number, w: number, h: number): boolean {
    const box: Rect = { x: x - 10, y, w: w + 20, h: h + 10 };
    if (this.level.spikes.some((s) => rectsOverlap(box, s))) return true;
    if (this.level.water.some((wz) => rectsOverlap(box, wz))) return true;
    return false;
  }

  private resolveHorizontalPlatforms(p: Player): void {
    p.onWall = 0;
    const minX = this.bossLocked && this.level.bossArena ? this.level.bossArena.leftWallX : 0;
    const maxX = this.bossLocked && this.level.bossArena ? this.level.bossArena.rightWallX : this.level.width;
    if (p.x < minX) {
      p.x = minX;
      p.vx = 0;
    }
    if (p.x + p.w > maxX) {
      p.x = maxX - p.w;
      p.vx = 0;
    }

    for (const pl of this.level.platforms) {
      if (pl.kind === 'bridge') continue;
      if (rectsOverlap(p, pl)) {
        if (p.vx > 0) {
          p.x = pl.x - p.w;
          p.onWall = 1;
        } else if (p.vx < 0) {
          p.x = pl.x + pl.w;
          p.onWall = -1;
        }
        p.vx = 0;
      }
    }

    // Subtle adjacent-wall probe so wall-climb/jump feels sticky and reliable
    if (p.onWall === 0 && !p.grounded) {
      const rightProbe: Rect = { x: p.x + p.w, y: p.y + 6, w: 3, h: p.h - 12 };
      const leftProbe: Rect = { x: p.x - 3, y: p.y + 6, w: 3, h: p.h - 12 };
      for (const pl of this.level.platforms) {
        if (pl.kind === 'bridge') continue;
        if (rectsOverlap(rightProbe, pl)) {
          p.onWall = 1;
          break;
        }
        if (rectsOverlap(leftProbe, pl)) {
          p.onWall = -1;
          break;
        }
      }
    }
  }

  private resolveVerticalPlatforms(p: Player, collideBridges: boolean): void {
    const prevBottom = p.y + p.h - p.vy * this.fixedDt;

    for (const pl of this.level.platforms) {
      if (pl.kind === 'bridge') {
        if (!collideBridges || p.vy < 0) continue;
        if (
          p.x + p.w > pl.x + 2 &&
          p.x < pl.x + pl.w - 2 &&
          prevBottom <= pl.y + 10 &&
          p.y + p.h >= pl.y
        ) {
          p.y = pl.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.onBridge = true;
        }
        continue;
      }
      if (rectsOverlap(p, pl)) {
        if (p.vy >= 0) {
          p.y = pl.y - p.h;
          p.vy = 0;
          p.grounded = true;
        } else if (p.vy < 0) {
          p.y = pl.y + pl.h;
          p.vy = 0;
        }
      }
    }

    // Moving platforms (one-way top landing + smooth horizontal/vertical carry)
    if (collideBridges && p.vy >= -40) {
      for (const mp of this.level.movingPlatforms) {
        if (
          p.x + p.w > mp.x + 2 &&
          p.x < mp.x + mp.w - 2 &&
          prevBottom <= mp.prevY + 12 &&
          p.y + p.h >= mp.y - 2
        ) {
          p.y = mp.y - p.h;
          p.x += mp.x - mp.prevX;
          p.vy = 0;
          p.grounded = true;
          p.onBridge = true;
        }
      }
    }
  }

  private updateScarf(dt: number, breezy: boolean): void {
    const p = this.player;
    const anchorX = p.x + p.w / 2 - p.facing * 4;
    const anchorY = p.y + (p.crouching || p.sliding ? 8 : 14);
    p.scarf[0].x = anchorX;
    p.scarf[0].y = anchorY;

    const windX = breezy ? -130 - Math.sin(this.time * 2.3) * 40 : -p.facing * 48 - p.vx * 0.22;
    const segLen = 5.2;
    for (let i = 1; i < p.scarf.length; i++) {
      const prev = p.scarf[i - 1];
      const cur = p.scarf[i];
      cur.x += windX * dt;
      cur.y += (Math.sin(this.time * 9 + i * 0.8) * (breezy ? 62 : 34) + 28) * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      if (dist > segLen) {
        cur.x = prev.x + (dx / dist) * segLen;
        cur.y = prev.y + (dy / dist) * segLen;
      }
    }
  }

  private performSwordAttack(): void {
    const p = this.player;
    p.activeComboStep = p.attackCombo;
    p.attackTimer = COMBAT.SWORD_DURATION;
    p.attackCooldown = COMBAT.SWORD_COOLDOWN;
    p.comboResetTimer = 0.6;
    p.attackHitIds.clear();
    p.vx += p.facing * 90;
    // Gentle aerial stall so slashing bats and airborne targets feels crisp
    if (!p.grounded && p.vy > 0) {
      p.vy = Math.min(p.vy, 65);
    }

    this.audio.playSword(p.activeComboStep);
    this.slashArcs.push({
      x: p.x + p.w / 2 + p.facing * 12,
      y: p.y + p.h * 0.45,
      facing: p.facing,
      radius: p.activeComboStep === 3 ? 54 : 42,
      comboStep: p.activeComboStep,
      life: 0.14,
      maxLife: 0.14,
      color: this.skin.slashColor,
      coreColor: this.skin.slashCore,
    });

    p.attackCombo = p.attackCombo >= 3 ? 1 : p.attackCombo + 1;
  }

  private checkSwordHits(): void {
    const p = this.player;
    const stats = getUpgradeStats(this.save.upgrades);
    const scaling = this.getScaling();
    const isStealthCrit = p.stealthActive || p.inStealthZone || p.inSmoke;
    const isFinisher = p.activeComboStep === 3;
    const range = isFinisher ? COMBAT.SWORD_RANGE + 14 : COMBAT.SWORD_RANGE;
    const hitbox: Rect = {
      x: p.facing === 1 ? p.x + p.w * 0.4 : p.x + p.w * 0.6 - range,
      y: p.y - 6,
      w: range,
      h: p.h + 10,
    };

    // Hit enemies
    for (const e of this.level.enemies) {
      if (e.state === 'dead' || p.attackHitIds.has(e.id)) continue;
      if (rectsOverlap(hitbox, e)) {
        p.attackHitIds.add(e.id);
        const base = isFinisher ? COMBAT.SWORD_COMBO3_DAMAGE : COMBAT.SWORD_DAMAGE;
        const dmg = Math.round(base * stats.damageMult * (isStealthCrit ? scaling.stealthCritMult : 1));
        this.stealthStrikeActive = isStealthCrit;
        this.damageEnemy(e, dmg, p.facing * (isFinisher ? 310 : 250), isStealthCrit);
        this.stealthStrikeActive = false;
        p.energy = Math.min(p.maxEnergy, p.energy + COMBAT.ENERGY_ON_HIT);
        if (isStealthCrit) p.stealthActive = false;
      }
    }

    // Deflect incoming enemy arrows & shurikens (aimed back toward cursor if active)
    for (const proj of this.projectiles) {
      if (proj.fromPlayer || (proj.kind !== 'arrow' && proj.kind !== 'enemy_shuriken')) continue;
      const pr: Rect = { x: proj.x - 10, y: proj.y - 10, w: 20, h: 20 };
      if (rectsOverlap(hitbox, pr)) {
        proj.fromPlayer = true;
        const speed = Math.max(540, Math.hypot(proj.vx, proj.vy) * 1.45);
        if (this.mouseActiveTimer > 0) {
          const aimX = this.camX + this.mouseX / this.viewScale;
          const aimY = this.camY + this.mouseY / this.viewScale;
          const dx = aimX - proj.x;
          const dy = aimY - proj.y;
          const d = Math.hypot(dx, dy);
          if (d > 8) {
            proj.vx = (dx / d) * speed;
            proj.vy = (dy / d) * speed;
          } else {
            proj.vx = p.facing * speed;
            proj.vy = 0;
          }
        } else {
          proj.vx = -proj.vx * 1.45;
          proj.vy = -proj.vy * 0.5;
        }
        proj.gravity = 0;
        proj.rotation = Math.atan2(proj.vy, proj.vx);
        proj.damage = Math.round(34 * stats.damageMult);
        proj.life = Math.max(proj.life, 1.4);
        proj.hitIds.clear();
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
        this.audio.playDeflect();
        this.spawnBurst(proj.x, proj.y, 12, '#fef08a', 'spark', 240);
        this.spawnText(proj.x, proj.y - 12, 'DEFLECT', '#fde047', 0.95);
        this.addScore(scaling.deflectBonus);
        this.recordMissionEvent('deflect', 1);
      }
    }

    // Reveal secret walls on slash
    for (const sw of this.level.secretWalls) {
      if (!sw.revealed && rectsOverlap(hitbox, sw)) {
        this.revealSecretWall(sw);
      }
    }

    // Open chests on slash
    for (const ch of this.level.chests) {
      if (!ch.opened && rectsOverlap(hitbox, { x: ch.x, y: ch.y, w: 36, h: 32 })) {
        this.openChest(ch);
      }
    }
  }

  private performThrow(aim?: { x: number; y: number } | null): void {
    const p = this.player;
    const stats = getUpgradeStats(this.save.upgrades);
    const isKunai = p.weapon === 'kunai';
    const cost = isKunai ? COMBAT.KUNAI_COST : COMBAT.SHURIKEN_COST;
    if (p.energy < cost) return;

    p.energy -= cost;
    p.throwCooldown = COMBAT.THROW_COOLDOWN;
    p.throwTimer = 0.14;
    this.audio.playThrow(isKunai);

    const originX = p.x + p.w / 2;
    const originY = p.y + p.h * 0.42;
    let angle = p.facing === 1 ? 0 : Math.PI;
    if (aim) {
      const dx = aim.x - originX;
      const dy = aim.y - originY;
      if (Math.hypot(dx, dy) > 8) {
        angle = Math.atan2(dy, dx);
        // Gentle ±8° horizontal snap so crisp straight throws stay effortless
        if (Math.abs(angle) < 0.14) angle = 0;
        else if (Math.abs(Math.abs(angle) - Math.PI) < 0.14) angle = Math.PI;
        if (!p.dashing && !p.sliding) {
          p.facing = Math.cos(angle) >= 0 ? 1 : -1;
        }
      }
    }
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const speed = isKunai ? COMBAT.KUNAI_SPEED : COMBAT.SHURIKEN_SPEED;
    const baseDmg = isKunai ? COMBAT.KUNAI_DAMAGE : COMBAT.SHURIKEN_DAMAGE;

    this.projectiles.push({
      id: this.nextProjId++,
      kind: isKunai ? 'kunai' : 'shuriken',
      fromPlayer: true,
      x: originX + dirX * 14,
      y: originY + dirY * 10,
      vx: dirX * speed,
      vy: dirY * speed,
      radius: isKunai ? 9 : 8,
      damage: Math.round(baseDmg * stats.damageMult),
      rotation: angle,
      rotSpeed: isKunai ? 0 : (dirX >= 0 ? 1 : -1) * 26,
      life: 1.4,
      maxLife: 1.4,
      piercing: isKunai,
      hitIds: new Set<number>(),
      gravity: 0,
    });
  }

  private performSmokeBomb(): void {
    const p = this.player;
    p.energy -= COMBAT.SMOKE_COST;
    p.smokeCooldown = COMBAT.SMOKE_COOLDOWN;
    this.audio.playSmoke();
    this.smokeClouds.push({
      x: p.x + p.w / 2,
      y: p.y + p.h * 0.6,
      radius: COMBAT.SMOKE_RADIUS,
      life: COMBAT.SMOKE_DURATION,
      maxLife: COMBAT.SMOKE_DURATION,
    });
    this.spawnBurst(p.x + p.w / 2, p.y + p.h * 0.6, 18, '#cbd5e1', 'circle', 160);
    // Confuse nearby non-boss enemies immediately
    for (const e of this.level.enemies) {
      if (e.state === 'dead') continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) < COMBAT.SMOKE_RADIUS + 40) {
        e.confusedTimer = e.isBoss ? 1.2 : 3.2;
        e.alerted = false;
      }
    }
    this.recordMissionEvent('use_skill', 1, 'smoke');
  }

  private performSpecialAttack(): void {
    const p = this.player;
    p.energy -= COMBAT.SPECIAL_COST;
    p.specialCooldown = COMBAT.SPECIAL_COOLDOWN;
    p.invulnTimer = Math.max(p.invulnTimer, 0.45);
    p.stealthActive = false;
    this.specialFlash = 1;
    this.shakeMag = 14;
    this.hitstopTimer = 0.05;
    this.audio.playSpecial();
    this.recordMissionEvent('use_skill', 1, 'special');

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    this.slashArcs.push({
      x: cx,
      y: cy,
      facing: p.facing,
      radius: 175,
      comboStep: 3,
      life: 0.34,
      maxLife: 0.34,
      color: this.skin.slashColor,
      coreColor: this.skin.slashCore,
      isSpecial: true,
    });

    this.spawnBurst(cx, cy, 32, this.skin.slashColor, 'spark', 360);
    this.spawnText(cx, cy - 42, 'SHADOW TEMPEST', this.skin.eyeColor, 1.15);

    const stats = getUpgradeStats(this.save.upgrades);
    // Damage all enemies inside tempest radius
    for (const e of this.level.enemies) {
      if (e.state === 'dead') continue;
      const dist = Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy);
      if (dist <= 220) {
        const dir = e.x >= p.x ? 1 : -1;
        this.damageEnemy(e, Math.round(COMBAT.SPECIAL_DAMAGE * stats.damageMult), dir * 340, true);
      }
    }

    // Launch radial shadow kunai
    const angles = [-0.45, -0.2, 0, 0.2, 0.45, Math.PI - 0.3, Math.PI, Math.PI + 0.3];
    for (const a of angles) {
      this.projectiles.push({
        id: this.nextProjId++,
        kind: 'kunai',
        fromPlayer: true,
        x: cx,
        y: cy,
        vx: Math.cos(a) * 860,
        vy: Math.sin(a) * 860,
        radius: 9,
        damage: Math.round(COMBAT.KUNAI_DAMAGE * stats.damageMult),
        rotation: a,
        rotSpeed: 0,
        life: 0.9,
        maxLife: 0.9,
        piercing: true,
        hitIds: new Set<number>(),
        gravity: 0,
      });
    }
  }

  private performShurikenFan(): void {
    const p = this.player;
    const stats = getUpgradeStats(this.save.upgrades);
    p.energy -= COMBAT.FAN_COST;
    p.fanCooldown = COMBAT.FAN_COOLDOWN;
    p.throwTimer = 0.18;
    this.audio.playThrow(false);

    const originX = p.x + p.w / 2;
    const originY = p.y + p.h * 0.42;
    let baseAngle = p.facing === 1 ? 0 : Math.PI;
    if (this.mouseActiveTimer > 0) {
      const aimX = this.camX + this.mouseX / this.viewScale;
      const aimY = this.camY + this.mouseY / this.viewScale;
      const dx = aimX - originX;
      const dy = aimY - originY;
      if (Math.hypot(dx, dy) > 10) {
        baseAngle = Math.atan2(dy, dx);
        if (!p.dashing && !p.sliding) {
          p.facing = Math.cos(baseAngle) >= 0 ? 1 : -1;
        }
      }
    }

    const spread = [-0.28, -0.14, 0, 0.14, 0.28];
    const speed = COMBAT.SHURIKEN_SPEED * 1.05;
    const damage = Math.round(COMBAT.FAN_DAMAGE * stats.damageMult);
    for (const offset of spread) {
      const a = baseAngle + offset;
      const dirX = Math.cos(a);
      const dirY = Math.sin(a);
      this.projectiles.push({
        id: this.nextProjId++,
        kind: 'shuriken',
        fromPlayer: true,
        x: originX + dirX * 14,
        y: originY + dirY * 10,
        vx: dirX * speed,
        vy: dirY * speed,
        radius: 8,
        damage,
        rotation: a,
        rotSpeed: (dirX >= 0 ? 1 : -1) * 30,
        life: 1.05,
        maxLife: 1.05,
        piercing: true,
        hitIds: new Set<number>(),
        gravity: 0,
      });
    }
    this.spawnBurst(originX + Math.cos(baseAngle) * 14, originY + Math.sin(baseAngle) * 10, 8, '#cbd5e1', 'spark', 160);
    this.spawnText(originX, p.y - 12, 'SHURIKEN FAN', '#e2e8f0', 0.9);
    this.recordMissionEvent('use_skill', 1, 'fan');
  }

  private performShadowBlink(): void {
    const p = this.player;
    const stats = getUpgradeStats(this.save.upgrades);
    p.energy -= COMBAT.BLINK_COST;
    p.blinkCooldown = COMBAT.BLINK_COOLDOWN;
    p.invulnTimer = Math.max(p.invulnTimer, 0.28);
    p.sliding = false;
    p.dashing = false;
    this.audio.playDash();
    this.audio.playSword(3);

    const startX = p.x;
    const startY = p.y;
    const startCx = startX + p.w / 2;
    const startCy = startY + p.h / 2;
    const dir = p.facing;

    // Prefer blinking behind nearest living enemy in front within range
    let desiredDist = COMBAT.BLINK_RANGE;
    let bestEnemyDist = Infinity;
    for (const e of this.level.enemies) {
      if (e.state === 'dead') continue;
      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      const dx = (ex - startCx) * dir;
      if (dx > 16 && dx < 280 && Math.abs(ey - startCy) < 96 && dx < bestEnemyDist) {
        bestEnemyDist = dx;
        const behind = dir === 1 ? e.x + e.w + 14 - startX : startX - (e.x - p.w - 14);
        desiredDist = clamp(behind, 70, COMBAT.BLINK_RANGE + 50);
      }
    }

    // Step forward safely against non-bridge solid platforms
    const step = 8;
    let safeX = startX;
    for (let d = step; d <= desiredDist; d += step) {
      const testX = clamp(startX + dir * d, 4, this.level.width - p.w - 4);
      const testRect: Rect = { x: testX, y: p.y + 2, w: p.w, h: p.h - 4 };
      const blocked = this.level.platforms.some((pl) => pl.kind !== 'bridge' && rectsOverlap(testRect, pl));
      if (blocked) break;
      safeX = testX;
    }

    // Spawn afterimage trail along the blink segment
    const trailSteps = 6;
    for (let i = 0; i <= trailSteps; i++) {
      const t = i / trailSteps;
      this.afterimages.push({
        x: startX + (safeX - startX) * t,
        y: startY,
        w: p.w,
        h: p.h,
        facing: dir,
        life: 0.24 - t * 0.06,
        maxLife: 0.24,
        color: this.skin.scarfColor,
        crouching: false,
      });
    }

    p.x = safeX;
    p.vx = dir * 160;
    p.vy = Math.min(0, p.vy * 0.25);

    const endCx = p.x + p.w / 2;
    const minX = Math.min(startCx, endCx) - 22;
    const maxX = Math.max(startCx, endCx) + 22;
    const segRect: Rect = { x: minX, y: p.y - 16, w: maxX - minX, h: p.h + 32 };

    let hitAny = false;
    for (const e of this.level.enemies) {
      if (e.state === 'dead') continue;
      if (rectsOverlap(segRect, e)) {
        hitAny = true;
        this.damageEnemy(e, Math.round(COMBAT.BLINK_DAMAGE * stats.damageMult), dir * 240, true);
      }
    }
    for (const sw of this.level.secretWalls) {
      if (!sw.revealed && rectsOverlap(segRect, sw)) {
        this.revealSecretWall(sw);
      }
    }

    if (hitAny) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
      this.shakeMag = Math.max(this.shakeMag, 9);
    }

    this.slashArcs.push({
      x: (startCx + endCx) / 2,
      y: startCy,
      facing: dir,
      radius: Math.max(58, Math.abs(endCx - startCx) * 0.52),
      comboStep: 3,
      life: 0.2,
      maxLife: 0.2,
      color: this.skin.slashColor,
      coreColor: this.skin.slashCore,
      isSpecial: false,
    });
    this.spawnBurst(startCx, startCy, 10, '#334155', 'circle', 130);
    this.spawnBurst(endCx, startCy, 14, this.skin.eyeColor, 'spark', 210);
    this.spawnText(endCx, p.y - 16, 'SHADOW BLINK', this.skin.eyeColor, 0.95);
    this.recordMissionEvent('use_skill', 1, 'blink');
  }

  private performWindGuard(): void {
    const p = this.player;
    p.energy -= COMBAT.GUARD_COST;
    p.guardCooldown = COMBAT.GUARD_COOLDOWN;
    p.guardTimer = COMBAT.GUARD_DURATION;
    this.audio.playDeflect();
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    this.particles.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: 30,
      color: '#7dd3fc',
      alpha: 0.85,
      life: 0.28,
      maxLife: 0.28,
      gravity: 0,
      drag: 1,
      shape: 'ring',
      rotation: 0,
      rotSpeed: 0,
    });
    this.spawnBurst(cx, cy, 14, '#7dd3fc', 'spark', 180);
    this.spawnText(cx, p.y - 16, 'WIND GUARD', '#7dd3fc', 0.95);
    this.recordMissionEvent('use_skill', 1, 'guard');
  }

  private performLotusMend(): void {
    const p = this.player;
    p.energy -= COMBAT.HEAL_COST;
    p.healCooldown = COMBAT.HEAL_COOLDOWN;
    const healAmt = COMBAT.HEAL_BASE_HP + this.save.upgrades.vitality * 5;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + healAmt);
    const gained = Math.round(p.hp - before);
    this.audio.playHeal();
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    this.particles.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: 28,
      color: '#6ee7b7',
      alpha: 0.85,
      life: 0.34,
      maxLife: 0.34,
      gravity: 0,
      drag: 1,
      shape: 'ring',
      rotation: 0,
      rotSpeed: 0,
    });
    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 32,
        y: p.y + p.h - Math.random() * 14,
        vx: (Math.random() - 0.5) * 50,
        vy: -(80 + Math.random() * 90),
        size: 3.5 + Math.random() * 2.5,
        color: i % 3 === 0 ? '#fde68a' : '#34d399',
        alpha: 0.95,
        life: 0.6 + Math.random() * 0.3,
        maxLife: 0.9,
        gravity: -20,
        drag: 0.97,
        shape: 'petal',
        rotation: Math.random() * 6.28,
        rotSpeed: (Math.random() - 0.5) * 5,
      });
    }
    this.spawnText(cx, p.y - 16, `+${gained} HP`, '#6ee7b7', 1.05);
    this.recordMissionEvent('use_skill', 1, 'heal');
    this.emitHud();
  }

  private updateFallingRocks(dt: number): void {
    const p = this.player;
    const scaling = this.getScaling();
    for (const r of this.level.fallingRocks) {
      if (r.state === 'idle') {
        if (Math.abs(p.x + p.w / 2 - (r.x + r.w / 2)) < r.triggerRangeX && p.y > r.y - 20) {
          r.state = 'shaking';
          r.timer = scaling.rockWarnTime;
        }
      } else if (r.state === 'shaking') {
        r.timer -= dt;
        if (Math.random() < 0.4) {
          this.particles.push({
            x: r.x + Math.random() * r.w,
            y: r.y + r.h,
            vx: (Math.random() - 0.5) * 40,
            vy: 60,
            size: 2.5,
            color: '#94a3b8',
            alpha: 0.7,
            life: 0.4,
            maxLife: 0.4,
            gravity: 300,
            drag: 0.98,
            shape: 'square',
            rotation: 0,
            rotSpeed: 0,
          });
        }
        if (r.timer <= 0) {
          r.state = 'falling';
          r.vy = 80;
        }
      } else if (r.state === 'falling') {
        r.vy = Math.min(820, r.vy + 1450 * dt);
        r.y += r.vy * dt;
        if (!p.dead && rectsOverlap(r, p)) {
          const rockDmg = Math.min(48, Math.round(22 * scaling.hazardDmgMult));
          this.damagePlayer(rockDmg, p.x > r.x ? 180 : -180, false);
          this.breakRock(r);
          continue;
        }
        // Smash on solid platforms below origin
        const hitFloor = this.level.platforms.some(
          (pl) => pl.kind !== 'bridge' && pl.y >= r.originY + r.h + 24 && rectsOverlap(r, pl)
        );
        if (hitFloor || r.y > this.level.height) {
          this.breakRock(r);
        }
      } else if (r.state === 'broken') {
        r.timer -= dt;
        if (r.timer <= 0 && Math.abs(p.x - r.originX) > 200) {
          r.x = r.originX;
          r.y = r.originY;
          r.vy = 0;
          r.state = 'idle';
        }
      }
    }
  }

  private breakRock(r: LevelData['fallingRocks'][number]): void {
    r.state = 'broken';
    r.timer = r.respawnDelay;
    this.shakeMag = Math.max(this.shakeMag, 5);
    this.audio.playLand();
    this.spawnBurst(r.x + r.w / 2, r.y + r.h / 2, 12, '#64748b', 'square', 220);
  }

  private updateSmokeClouds(dt: number): void {
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      this.smokeClouds[i].life -= dt;
      if (this.smokeClouds[i].life <= 0) this.smokeClouds.splice(i, 1);
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const scaling = this.getScaling();
    const playerStealthed = p.stealthActive || p.inStealthZone || p.inSmoke;

    for (const e of this.level.enemies) {
      e.animTime += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.confusedTimer = Math.max(0, e.confusedTimer - dt);

      if (e.state === 'dead') {
        e.deathTimer = Math.max(0, e.deathTimer - dt);
        continue;
      }

      if (e.isBoss && !this.bossLocked) {
        continue;
      }

      const dx = p.x + p.w / 2 - (e.x + e.w / 2);
      const dy = p.y + p.h / 2 - (e.y + e.h / 2);
      const dist = Math.hypot(dx, dy);
      const baseDetect = e.kind === 'archer' ? 460 : 340;
      const detectRange = e.isBoss
        ? 1200
        : playerStealthed
        ? Math.round(58 * Math.min(1.2, scaling.detectRangeMult))
        : Math.round(baseDetect * scaling.detectRangeMult);
      const canSee = !p.dead && e.confusedTimer <= 0 && dist < detectRange && Math.abs(dy) < (e.isBoss ? 480 : 195);

      if (e.isBoss && e.hp <= e.maxHp * scaling.bossPhaseThreshold && e.phase === 1) {
        e.phase = 2;
        this.shakeMag = 12;
        this.audio.playBossSlam();
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, 26, '#ef4444', 'spark', 320);
        this.showToast(`${e.name} is enraged!`, 2.2);
      }

      const eliteDmg = e.isElite ? 1.2 : 1.0;
      const eliteSpd = e.isElite ? 1.12 : 1.0;
      const eliteAggro = e.isElite ? 1.12 : 1.0;
      const dmgMult = scaling.dmgMult * eliteDmg;
      const spdMult = scaling.speedMult * eliteSpd;
      const aggroMult = scaling.aggressionMult * eliteAggro;

      if (e.state === 'hurt') {
        e.stateTimer -= dt;
        e.vx *= 0.88;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.kind === 'bat') {
        this.updateBatAI(e, dt, dx, dy, dist, canSee, spdMult, aggroMult);
      } else if (e.kind === 'samurai') {
        this.updateSamuraiAI(e, dt, dx, dist, canSee, dmgMult, spdMult, aggroMult);
      } else if (e.kind === 'archer') {
        this.updateArcherAI(e, dt, dx, dy, canSee, dmgMult, aggroMult, scaling.projectileSpeedMult);
      } else if (e.kind === 'ninja') {
        this.updateEnemyNinjaAI(e, dt, dx, dist, canSee, dmgMult, spdMult, aggroMult, scaling.projectileSpeedMult);
      } else if (e.kind === 'boss_samurai') {
        this.updateBossSamuraiAI(e, dt, dx, dist, scaling);
      } else if (e.kind === 'boss_ninja') {
        this.updateBossNinjaAI(e, dt, dx, dist, scaling);
      }

      if (!e.isBoss) {
        e.alerted =
          e.confusedTimer <= 0 && (canSee || e.state === 'chase' || e.state === 'windup' || e.state === 'attack');
      }

      // Physics for grounded enemies
      if (e.kind !== 'bat') {
        e.vy = Math.min(PHYSICS.MAX_FALL, e.vy + PHYSICS.GRAVITY * dt);
        e.x += e.vx * dt;
        if (e.isBoss && this.level.bossArena) {
          e.x = clamp(e.x, this.level.bossArena.leftWallX + 8, this.level.bossArena.rightWallX - e.w - 8);
        } else {
          const maxLeft = Math.max(e.patrolMinX, e.patrolMaxX - e.w + 10);
          e.x = clamp(e.x, e.patrolMinX - 10, maxLeft);
        }
        e.y += e.vy * dt;
        e.grounded = false;
        for (const pl of this.level.platforms) {
          if (pl.kind === 'bridge') continue;
          if (rectsOverlap(e, pl) && e.vy >= 0) {
            e.y = pl.y - e.h;
            e.vy = 0;
            e.grounded = true;
          }
        }
        if (!e.isBoss && e.y > this.level.height + 60) {
          e.hp = 0;
          e.state = 'dead';
          e.deathTimer = 0;
          this.enemiesDefeated++;
          this.addScore(e.scoreValue);
          this.emitHud();
          continue;
        }
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }

      // Contact damage (slightly smaller hitbox for fairness)
      if (!p.dead && p.invulnTimer <= 0 && !p.dashing) {
        const eb: Rect = { x: e.x + 5, y: e.y + 5, w: e.w - 10, h: e.h - 8 };
        if (rectsOverlap(p, eb)) {
          const contactDmg = Math.min(36, Math.round((e.isBoss ? 18 : 11) * dmgMult));
          this.damagePlayer(contactDmg, dx >= 0 ? 220 : -220, false);
        }
      }
    }
  }

  private patrolEnemy(e: Enemy, speed: number): void {
    e.vx = e.facing * speed;
    if (e.x <= e.patrolMinX) {
      e.x = e.patrolMinX;
      e.facing = 1;
    } else if (e.x + e.w >= e.patrolMaxX) {
      e.x = e.patrolMaxX - e.w;
      e.facing = -1;
    }
  }

  private updateBatAI(
    e: Enemy,
    dt: number,
    dx: number,
    dy: number,
    dist: number,
    canSee: boolean,
    spdMult: number,
    aggroMult: number
  ): void {
    if (canSee) {
      e.facing = dx >= 0 ? 1 : -1;
      if (e.state === 'patrol' && e.attackCooldown <= 0 && dist < 310) {
        e.state = 'windup';
        e.stateTimer = Math.max(0.24, 0.35 / aggroMult);
        e.vx *= 0.2;
        e.vy *= 0.2;
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.72;
          const a = Math.atan2(dy, dx);
          const diveSpd = 280 * spdMult;
          e.vx = Math.cos(a) * diveSpd;
          e.vy = Math.sin(a) * diveSpd;
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'patrol';
          e.attackCooldown = Math.max(0.85, 1.4 / aggroMult);
        }
      } else {
        e.vx = e.facing * 95 * spdMult;
        e.vy = (e.homeY + Math.sin(this.time * 4 + e.id) * 24 - e.y) * 3;
      }
    } else {
      e.state = 'patrol';
      this.patrolEnemy(e, 85 * spdMult);
      e.vy = (e.homeY + Math.sin(this.time * 4 + e.id) * 28 - e.y) * 3.5;
    }
  }

  private updateSamuraiAI(
    e: Enemy,
    dt: number,
    dx: number,
    dist: number,
    canSee: boolean,
    dmgMult: number,
    spdMult: number,
    aggroMult: number
  ): void {
    if (e.state === 'windup') {
      e.vx = 0;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        e.stateTimer = 0.18;
        e.didDealDamage = false;
        e.vx = e.facing * (this.level.meta.index >= 45 || e.isElite ? 220 : 180) * spdMult;
        this.audio.playEnemyAttack();
        this.slashArcs.push({
          x: e.x + e.w / 2 + e.facing * 18,
          y: e.y + e.h * 0.45,
          facing: e.facing,
          radius: e.isElite ? 50 : 44,
          comboStep: 1,
          life: 0.15,
          maxLife: 0.15,
          color: e.isElite ? '#f59e0b' : '#f87171',
          coreColor: '#fef2f2',
          isEnemy: true,
        });
      }
      return;
    }
    if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (!e.didDealDamage && dist < (e.isElite ? 74 : 68) && Math.sign(dx) === e.facing) {
        e.didDealDamage = true;
        this.damagePlayer(Math.min(44, Math.round(18 * dmgMult)), e.facing * 260, false);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = Math.max(0.28, 0.45 / aggroMult);
        e.attackCooldown = Math.max(0.65, 1.05 / aggroMult);
      }
      return;
    }
    if (e.state === 'recover') {
      e.vx *= 0.8;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = canSee ? 'chase' : 'patrol';
      return;
    }

    if (canSee) {
      e.facing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) < (e.isElite ? 66 : 58) && e.attackCooldown <= 0) {
        e.state = 'windup';
        e.stateTimer = Math.max(0.28, 0.4 / aggroMult);
      } else if (e.x >= e.patrolMinX && e.x + e.w <= e.patrolMaxX) {
        e.vx = e.facing * 135 * spdMult;
      } else {
        e.vx = 0;
      }
    } else {
      e.state = 'patrol';
      this.patrolEnemy(e, (e.confusedTimer > 0 ? 25 : 68) * spdMult);
    }
  }

  private updateArcherAI(
    e: Enemy,
    dt: number,
    dx: number,
    dy: number,
    canSee: boolean,
    dmgMult: number,
    aggroMult: number,
    projSpeedMult: number
  ): void {
    e.vx = 0;
    if (e.state === 'windup') {
      e.facing = dx >= 0 ? 1 : -1;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = Math.max(0.32, 0.5 / aggroMult);
        e.attackCooldown = Math.max(1.05, 1.65 / aggroMult);
        e.attackPattern++;
        const baseA = Math.atan2(dy - 4, dx);
        const idx = this.level.meta.index;
        const isVolley = this.level.meta.modifier === 'archer_ridge';
        const offsets =
          idx >= 140 && e.attackPattern % 3 === 0
            ? [-0.12, 0, 0.12]
            : (idx >= 55 && e.attackPattern % 3 === 0) ||
              (isVolley && e.attackPattern % 2 === 0) ||
              (e.isElite && e.attackPattern % 2 === 0)
            ? [-0.08, 0.08]
            : [0];
        const arrowSpd = 510 * projSpeedMult;
        const arrowDmg = Math.min(36, Math.round(14 * dmgMult));
        this.audio.playThrow(false);
        for (const off of offsets) {
          const a = baseA + off;
          this.projectiles.push({
            id: this.nextProjId++,
            kind: 'arrow',
            fromPlayer: false,
            x: e.x + e.w / 2 + e.facing * 16,
            y: e.y + 22,
            vx: Math.cos(a) * arrowSpd,
            vy: Math.sin(a) * arrowSpd,
            radius: 6,
            damage: arrowDmg,
            rotation: a,
            rotSpeed: 0,
            life: 2.2,
            maxLife: 2.2,
            piercing: false,
            hitIds: new Set<number>(),
            gravity: 40,
          });
        }
      }
      return;
    }
    if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'patrol';
      return;
    }
    if (canSee) {
      e.facing = dx >= 0 ? 1 : -1;
      if (e.attackCooldown <= 0) {
        e.state = 'windup';
        e.stateTimer = Math.max(0.4, 0.58 / aggroMult);
      }
    }
  }

  private updateEnemyNinjaAI(
    e: Enemy,
    dt: number,
    dx: number,
    dist: number,
    canSee: boolean,
    dmgMult: number,
    spdMult: number,
    aggroMult: number,
    projSpeedMult: number
  ): void {
    e.alpha += ((e.state === 'stealth' ? 0.25 : 1) - e.alpha) * Math.min(1, dt * 8);

    if (e.state === 'windup') {
      e.vx = 0;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        if (dist < 115) {
          e.state = 'attack';
          e.stateTimer = 0.22;
          e.vx = e.facing * 360 * spdMult;
          e.didDealDamage = false;
          this.audio.playEnemyAttack();
        } else {
          // Throw enemy shuriken (twin fan on late levels or elites)
          e.state = 'recover';
          e.stateTimer = Math.max(0.24, 0.35 / aggroMult);
          e.attackCooldown = Math.max(0.85, 1.3 / aggroMult);
          const baseA = e.facing === 1 ? 0 : Math.PI;
          const offsets = this.level.meta.index >= 85 || e.isElite ? [-0.1, 0.1] : [0];
          const spd = 490 * projSpeedMult;
          const dmg = Math.min(34, Math.round(13 * dmgMult));
          this.audio.playThrow(false);
          for (const off of offsets) {
            const a = baseA + off;
            this.projectiles.push({
              id: this.nextProjId++,
              kind: 'enemy_shuriken',
              fromPlayer: false,
              x: e.x + e.w / 2 + e.facing * 12,
              y: e.y + 20,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              radius: 7,
              damage: dmg,
              rotation: 0,
              rotSpeed: e.facing * 20,
              life: 1.8,
              maxLife: 1.8,
              piercing: false,
              hitIds: new Set<number>(),
              gravity: 0,
            });
          }
        }
      }
      return;
    }
    if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (!e.didDealDamage && dist < 54) {
        e.didDealDamage = true;
        this.damagePlayer(Math.min(40, Math.round(15 * dmgMult)), e.facing * 240, false);
      }
      if (e.stateTimer <= 0) {
        e.state = 'stealth';
        e.stateTimer = 0.9;
        e.attackCooldown = Math.max(0.75, 1.1 / aggroMult);
      }
      return;
    }
    if (e.state === 'recover' || e.state === 'stealth') {
      e.stateTimer -= dt;
      if (e.state === 'stealth') {
        e.vx = e.facing * 165 * spdMult;
      } else {
        e.vx *= 0.85;
      }
      if (e.stateTimer <= 0) e.state = canSee ? 'chase' : 'patrol';
      return;
    }

    if (canSee) {
      e.facing = dx >= 0 ? 1 : -1;
      if (e.attackCooldown <= 0 && dist < 320) {
        e.state = 'windup';
        e.stateTimer = Math.max(0.25, 0.34 / aggroMult);
      } else {
        e.vx = e.facing * 195 * spdMult;
        if (e.grounded && dist > 140 && Math.random() < 0.025) {
          e.vy = -520;
        }
      }
    } else {
      e.state = 'patrol';
      this.patrolEnemy(e, (e.confusedTimer > 0 ? 30 : 95) * spdMult);
    }
  }

  private updateBossSamuraiAI(e: Enemy, dt: number, dx: number, dist: number, scaling: LevelScaling): void {
    const fast = Math.min(1.65, (e.phase === 2 ? 1.32 : 1.0) * (0.92 + (scaling.aggressionMult - 0.9) * 0.55));
    const dmgMult = scaling.dmgMult;

    if (e.state === 'windup') {
      e.vx = 0;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.didDealDamage = false;
        if (e.attackPattern === 0) {
          // Massive cleave + ground shockwave
          e.state = 'attack';
          e.stateTimer = 0.28;
          this.audio.playBossSlam();
          this.shakeMag = 10;
          this.slashArcs.push({
            x: e.x + e.w / 2 + e.facing * 26,
            y: e.y + e.h * 0.45,
            facing: e.facing,
            radius: 90,
            comboStep: 3,
            life: 0.24,
            maxLife: 0.24,
            color: '#f97316',
            coreColor: '#fef9c3',
            isEnemy: true,
          });
          this.spawnShockwave(e.x + e.w / 2 + e.facing * 36, e.y + e.h - 14, e.facing, 370 * fast, Math.round(18 * dmgMult));
        } else if (e.attackPattern === 1) {
          // Bull charge
          e.state = 'charge';
          e.stateTimer = 0.72;
          e.vx = e.facing * 430 * fast;
          this.audio.playEnemyAttack();
        } else {
          // Jump slam (dual shockwaves on landing!)
          e.state = 'leap';
          e.vy = -760;
          e.vx = clamp(dx * 1.4, -360, 360);
          e.grounded = false;
          this.audio.playJump(false);
        }
      }
      return;
    }

    if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (!e.didDealDamage && dist < 110 && Math.sign(dx) === e.facing) {
        e.didDealDamage = true;
        this.damagePlayer(Math.round(24 * dmgMult), e.facing * 340, false);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.6 / fast;
        e.attackCooldown = 1.05 / fast;
      }
      return;
    }

    if (e.state === 'charge') {
      e.stateTimer -= dt;
      if (Math.random() < 0.5) {
        this.spawnBurst(e.x + e.w / 2, e.y + e.h - 4, 1, '#f97316', 'circle', 60);
      }
      if (e.stateTimer <= 0) {
        e.vx = 0;
        e.state = 'recover';
        e.stateTimer = 0.55 / fast;
        e.attackCooldown = 1.15 / fast;
      }
      return;
    }

    if (e.state === 'leap') {
      if (e.grounded && e.vy >= 0) {
        this.audio.playBossSlam();
        this.shakeMag = 14;
        this.spawnBurst(e.x + e.w / 2, e.y + e.h, 20, '#fb923c', 'square', 280);
        this.spawnShockwave(e.x + e.w / 2, e.y + e.h - 14, -1, 340 * fast, Math.round(16 * dmgMult));
        this.spawnShockwave(e.x + e.w / 2, e.y + e.h - 14, 1, 340 * fast, Math.round(16 * dmgMult));
        e.vx = 0;
        e.state = 'recover';
        e.stateTimer = 0.65 / fast;
        e.attackCooldown = 1.2 / fast;
      }
      return;
    }

    if (e.state === 'recover') {
      e.vx *= 0.85;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'chase';
      return;
    }

    // Chase & choose next attack
    e.facing = dx >= 0 ? 1 : -1;
    e.vx = e.facing * 125 * fast;
    if (e.attackCooldown <= 0) {
      const patternCount = e.phase === 2 || this.level.meta.index >= 60 ? 3 : 2;
      e.attackPattern = (e.attackPattern + 1) % patternCount;
      e.state = 'windup';
      e.stateTimer = Math.max(0.36, (e.attackPattern === 1 ? 0.62 : 0.54) / fast);
    }
  }

  private spawnShockwave(x: number, y: number, dir: 1 | -1, speed: number, damage: number): void {
    this.projectiles.push({
      id: this.nextProjId++,
      kind: 'shockwave',
      fromPlayer: false,
      x,
      y,
      vx: dir * speed,
      vy: 0,
      radius: 14,
      damage,
      rotation: dir === 1 ? 0 : Math.PI,
      rotSpeed: 0,
      life: 1.9,
      maxLife: 1.9,
      piercing: true,
      hitIds: new Set<number>(),
      gravity: 0,
      color: '#f97316',
    });
  }

  private updateBossNinjaAI(e: Enemy, dt: number, dx: number, dist: number, scaling: LevelScaling): void {
    const fast = Math.min(1.6, (e.phase === 2 ? 1.28 : 1.0) * (0.92 + (scaling.aggressionMult - 0.9) * 0.5));
    const dmgMult = scaling.dmgMult;
    const p = this.player;

    if (e.state === 'windup') {
      e.vx = 0;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.didDealDamage = false;
        if (e.attackPattern === 0) {
          // Teleport behind player + twin slash
          this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, 16, '#9333ea', 'circle', 200);
          const arena = this.level.bossArena;
          const targetX = p.x - p.facing * 88;
          e.x = arena ? clamp(targetX, arena.leftWallX + 16, arena.rightWallX - e.w - 16) : targetX;
          e.y = Math.min(e.homeY, p.y - 16);
          e.facing = p.x >= e.x ? 1 : -1;
          this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, 16, '#ef4444', 'spark', 220);
          this.audio.playSmoke();
          e.state = 'attack';
          e.stateTimer = 0.24;
          e.vx = e.facing * 320;
          this.slashArcs.push({
            x: e.x + e.w / 2 + e.facing * 18,
            y: e.y + e.h * 0.45,
            facing: e.facing,
            radius: 66,
            comboStep: 3,
            life: 0.2,
            maxLife: 0.2,
            color: e.phase === 2 ? '#ef4444' : '#a855f7',
            coreColor: '#ffffff',
            isEnemy: true,
          });
        } else if (e.attackPattern === 1) {
          // Jump + shuriken fan
          e.state = 'leap';
          e.vy = -660;
          e.vx = -e.facing * 140;
          e.grounded = false;
          const fan = e.phase === 2 ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.25, 0, 0.25];
          const baseA = Math.atan2(p.y - e.y, p.x - e.x);
          this.audio.playThrow(true);
          for (const off of fan) {
            this.projectiles.push({
              id: this.nextProjId++,
              kind: 'enemy_shuriken',
              fromPlayer: false,
              x: e.x + e.w / 2,
              y: e.y + 24,
              vx: Math.cos(baseA + off) * 520 * fast,
              vy: Math.sin(baseA + off) * 520 * fast,
              radius: 8,
              damage: Math.round(14 * dmgMult),
              rotation: 0,
              rotSpeed: 24,
              life: 2.0,
              maxLife: 2.0,
              piercing: false,
              hitIds: new Set<number>(),
              gravity: 0,
            });
          }
        } else {
          // Shadow blitz dash across arena
          e.state = 'charge';
          e.stateTimer = 0.52;
          e.vx = e.facing * 620 * fast;
          this.audio.playDash();
        }
      }
      return;
    }

    if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (!e.didDealDamage && dist < 80) {
        e.didDealDamage = true;
        this.damagePlayer(Math.round(20 * dmgMult), e.facing * 300, false);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.45 / fast;
        e.attackCooldown = 0.85 / fast;
      }
      return;
    }

    if (e.state === 'charge') {
      e.stateTimer -= dt;
      this.afterimages.push({
        x: e.x,
        y: e.y,
        w: e.w,
        h: e.h,
        facing: e.facing,
        life: 0.16,
        maxLife: 0.16,
        color: e.phase === 2 ? '#ef4444' : '#7e22ce',
        crouching: false,
      });
      if (e.stateTimer <= 0) {
        e.vx = 0;
        e.state = 'recover';
        e.stateTimer = 0.5 / fast;
        e.attackCooldown = 0.9 / fast;
      }
      return;
    }

    if (e.state === 'leap') {
      if (e.grounded && e.vy >= 0) {
        e.vx = 0;
        e.state = 'recover';
        e.stateTimer = 0.4 / fast;
        e.attackCooldown = 0.85 / fast;
      }
      return;
    }

    if (e.state === 'recover') {
      e.vx *= 0.82;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'chase';
      return;
    }

    e.facing = dx >= 0 ? 1 : -1;
    e.vx = e.facing * 200 * fast;
    if (e.attackCooldown <= 0) {
      e.attackPattern = (e.attackPattern + 1) % 3;
      e.state = 'windup';
      e.stateTimer = 0.48 / fast;
    }
  }

  private damageEnemy(e: Enemy, amount: number, knockVx: number, crit: boolean): void {
    e.hp -= amount;
    e.hitFlash = 0.11;
    e.alerted = true;
    this.audio.playHit(crit);
    this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, crit ? 14 : 8, crit ? '#fde047' : '#f87171', 'spark', 240);
    this.spawnText(
      e.x + e.w / 2,
      e.y - 8,
      crit ? `CRIT -${amount}` : `-${amount}`,
      crit ? '#fde047' : '#ffffff',
      crit ? 1.15 : 0.95
    );

    this.comboCount++;
    this.comboTimer = 3.2;

    if (!e.isBoss) {
      e.vx = knockVx;
      if (e.kind !== 'bat') e.vy = -140;
      e.state = 'hurt';
      e.stateTimer = 0.18;
      this.shakeMag = Math.max(this.shakeMag, crit ? 6 : 3);
    } else {
      this.shakeMag = Math.max(this.shakeMag, crit ? 5 : 2.5);
    }

    if (crit) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
    }

    if (e.hp <= 0) {
      e.hp = 0;
      e.state = 'dead';
      e.deathTimer = 0.45;
      this.enemiesDefeated++;
      const bonus = Math.round(e.scoreValue * (1 + Math.min(1.5, (this.comboCount - 1) * 0.15)));
      this.addScore(bonus);
      this.audio.playEnemyDeath(e.isBoss);
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, e.isBoss ? 48 : 18, e.isBoss ? '#f59e0b' : '#ef4444', 'spark', 320);

      // Drop coins & occasional heart/energy orb
      for (let i = 0; i < e.coinDrop; i++) {
        this.spawnDynamicCollectible('coin', e.x + e.w / 2, e.y + e.h / 2);
      }
      if (e.isBoss) {
        this.bossDefeated = true;
        this.bossLocked = false;
        this.shakeMag = 16;
        this.spawnDynamicCollectible('diamond', e.x + e.w / 2 - 20, e.y + e.h / 2);
        this.spawnDynamicCollectible('diamond', e.x + e.w / 2 + 20, e.y + e.h / 2);
        this.audio.setBiome(this.level.meta.biome, false);
        this.showToast(`${e.name} defeated! Enter the Torii gate.`, 3.4);
      } else if (Math.random() < 0.34 || this.player.hp < this.player.maxHp * 0.5) {
        this.spawnDynamicCollectible('health', e.x + e.w / 2, e.y + e.h / 2);
      } else if (Math.random() < 0.4) {
        this.spawnDynamicCollectible('energy', e.x + e.w / 2, e.y + e.h / 2);
      }
      this.recordMissionEvent('defeat_enemy', 1, undefined, false);
      if (this.stealthStrikeActive) this.recordMissionEvent('defeat_stealth', 1, undefined, false);
      if (e.isBoss) this.recordMissionEvent('defeat_boss', 1, undefined, false);
      else if (e.kind === 'samurai') this.recordMissionEvent('defeat_samurai', 1, undefined, false);
      else if (e.kind === 'archer') this.recordMissionEvent('defeat_archer', 1, undefined, false);
      else if (e.kind === 'ninja') this.recordMissionEvent('defeat_ninja', 1, undefined, false);
      this.flushMissionSave();
      this.emitHud();
    }
  }

  private damagePlayer(amount: number, knockVx: number, hazardRespawn: boolean): void {
    const p = this.player;
    if (p.dead || (p.invulnTimer > 0 && !hazardRespawn)) return;

    const guarded = p.guardTimer > 0 && !hazardRespawn;
    const finalAmount = guarded ? Math.max(1, Math.round(amount * 0.4)) : amount;

    p.hp = Math.max(0, p.hp - finalAmount);
    if (finalAmount > 0) this.levelDamageTaken += finalAmount;
    p.hitFlash = 0.16;
    p.invulnTimer = 1.05;
    p.stealthActive = false;
    this.damageFlash = guarded ? 0.35 : 1;
    if (!guarded) {
      this.comboCount = 0;
    }
    this.shakeMag = Math.max(this.shakeMag, guarded ? 4 : 8);
    if (guarded) {
      this.audio.playDeflect();
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 10, '#7dd3fc', 'spark', 190);
      this.spawnText(p.x + p.w / 2, p.y - 14, `GUARD -${finalAmount}`, '#7dd3fc', 0.95);
    } else {
      this.audio.playPlayerHurt();
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 12, '#ef4444', 'spark', 220);
      this.spawnText(p.x + p.w / 2, p.y - 12, `-${finalAmount}`, '#f87171', 1.05);
    }

    if (p.hp <= 0) {
      p.dead = true;
      p.deathTimer = 0;
      p.vx = knockVx * 0.5;
      p.vy = -340;
      this.audio.playPlayerDeath();
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 24, this.skin.scarfColor, 'petal', 240);
      this.emitHud();
      return;
    }

    if (hazardRespawn) {
      p.x = p.safeX;
      p.y = p.safeY - 12;
      p.vx = 0;
      p.vy = -120;
      p.invulnTimer = 1.35;
    } else {
      p.hurtTimer = 0.24;
      p.vx = knockVx;
      p.vy = -300;
    }
    this.emitHud();
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      proj.vy += proj.gravity * dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      if (proj.rotSpeed !== 0) {
        proj.rotation += proj.rotSpeed * dt;
      } else if (proj.kind === 'arrow') {
        proj.rotation = Math.atan2(proj.vy, proj.vx);
      }

      let remove = proj.life <= 0;
      const box: Rect = {
        x: proj.x - proj.radius,
        y: proj.y - proj.radius,
        w: proj.radius * 2,
        h: proj.radius * 2,
      };

      // Solid wall collision (shockwaves ride the floor so skip wall hit except vertical)
      if (!remove && proj.kind !== 'shockwave') {
        for (const pl of this.level.platforms) {
          if (pl.kind !== 'bridge' && rectsOverlap(box, pl)) {
            this.spawnBurst(proj.x, proj.y, 5, '#cbd5e1', 'spark', 120);
            remove = true;
            break;
          }
        }
      }

      if (!remove && proj.fromPlayer) {
        for (const e of this.level.enemies) {
          if (e.state === 'dead' || proj.hitIds.has(e.id)) continue;
          if (rectsOverlap(box, e)) {
            proj.hitIds.add(e.id);
            this.damageEnemy(e, proj.damage, Math.sign(proj.vx) * 140, proj.kind === 'kunai');
            if (!proj.piercing) {
              remove = true;
              break;
            }
          }
        }
        // Check secret walls
        for (const sw of this.level.secretWalls) {
          if (!sw.revealed && rectsOverlap(box, sw)) {
            this.revealSecretWall(sw);
          }
        }
      } else if (!remove && !proj.fromPlayer) {
        if (!p.dead && p.guardTimer > 0 && (proj.kind === 'arrow' || proj.kind === 'enemy_shuriken')) {
          const pcx = p.x + p.w / 2;
          const pcy = p.y + p.h / 2;
          if (Math.hypot(proj.x - pcx, proj.y - pcy) < 42) {
            const stats = getUpgradeStats(this.save.upgrades);
            const scaling = this.getScaling();
            proj.fromPlayer = true;
            const speed = Math.max(540, Math.hypot(proj.vx, proj.vy) * 1.45);
            if (this.mouseActiveTimer > 0) {
              const aimX = this.camX + this.mouseX / this.viewScale;
              const aimY = this.camY + this.mouseY / this.viewScale;
              const dx = aimX - proj.x;
              const dy = aimY - proj.y;
              const d = Math.hypot(dx, dy);
              if (d > 8) {
                proj.vx = (dx / d) * speed;
                proj.vy = (dy / d) * speed;
              } else {
                proj.vx = p.facing * speed;
                proj.vy = 0;
              }
            } else {
              proj.vx = -proj.vx * 1.45;
              proj.vy = -proj.vy * 0.5;
            }
            proj.gravity = 0;
            proj.rotation = Math.atan2(proj.vy, proj.vx);
            proj.damage = Math.round(34 * stats.damageMult);
            proj.life = Math.max(proj.life, 1.4);
            proj.hitIds.clear();
            this.audio.playDeflect();
            this.spawnBurst(proj.x, proj.y, 12, '#7dd3fc', 'spark', 230);
            this.spawnText(proj.x, proj.y - 12, 'DEFLECT!', '#7dd3fc', 0.95);
            this.addScore(scaling.deflectBonus);
            this.recordMissionEvent('deflect', 1);
            continue;
          }
        }
        if (!p.dead && p.invulnTimer <= 0 && !p.dashing && rectsOverlap(box, p)) {
          this.damagePlayer(proj.damage, Math.sign(proj.vx) * 200, false);
          if (!proj.piercing) remove = true;
        }
      }

      if (remove) this.projectiles.splice(i, 1);
    }
  }

  private spawnDynamicCollectible(kind: 'coin' | 'diamond' | 'health' | 'energy', x: number, y: number): void {
    this.level.collectibles.push({
      id: this.nextCollectId++,
      kind,
      x,
      y,
      vx: (Math.random() - 0.5) * 280,
      vy: -(240 + Math.random() * 240),
      baseY: y,
      phase: Math.random() * 6.28,
      collected: false,
      dynamic: true,
      life: 16,
    });
  }

  private updateCollectibles(dt: number): void {
    const p = this.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    for (let i = this.level.collectibles.length - 1; i >= 0; i--) {
      const c = this.level.collectibles[i];
      if (c.collected) continue;

      if (c.dynamic) {
        c.vy = Math.min(700, c.vy + 1250 * dt);
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vx *= 0.96;
        for (const pl of this.level.platforms) {
          if (pl.kind !== 'bridge' && c.x >= pl.x && c.x <= pl.x + pl.w && c.y + 8 >= pl.y && c.y - 8 <= pl.y + 18 && c.vy >= 0) {
            c.y = pl.y - 8;
            c.vy *= -0.35;
            if (Math.abs(c.vy) < 40) c.vy = 0;
          }
        }
        if (c.life !== undefined) {
          c.life -= dt;
          if (c.life <= 0) {
            this.level.collectibles.splice(i, 1);
            continue;
          }
        }
      }

      // Gentle magnetic pickup pull
      const dx = px - c.x;
      const dy = py - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 64 && dist > 1) {
        c.x += (dx / dist) * 320 * dt;
        c.y += (dy / dist) * 320 * dt;
      }

      if (dist < 28) {
        c.collected = true;
        if (c.kind === 'coin') {
          const val = this.getScaling().coinValue;
          this.levelCoins += val;
          this.addScore(25);
          this.audio.playCoin();
          this.spawnBurst(c.x, c.y, 5, '#facc15', 'spark', 110);
          this.recordMissionEvent('collect_coin', val, undefined, false);
        } else if (c.kind === 'diamond') {
          this.levelDiamonds += 1;
          this.addScore(250);
          p.energy = Math.min(p.maxEnergy, p.energy + 35);
          this.audio.playDiamond();
          this.spawnBurst(c.x, c.y, 12, '#38bdf8', 'spark', 180);
          this.spawnText(c.x, c.y - 12, '+1 DIAMOND', '#7dd3fc', 0.95);
          this.recordMissionEvent('collect_diamond', 1);
        } else if (c.kind === 'health') {
          p.hp = Math.min(p.maxHp, p.hp + 25);
          this.audio.playHeal();
          this.spawnText(c.x, c.y - 12, '+25 HP', '#86efac', 0.9);
        } else if (c.kind === 'energy') {
          p.energy = Math.min(p.maxEnergy, p.energy + 30);
          this.audio.playCoin();
          this.spawnText(c.x, c.y - 12, '+30 EN', '#7dd3fc', 0.9);
        }
      }
    }
  }

  private revealSecretWall(sw: LevelData['secretWalls'][number]): void {
    sw.revealed = true;
    if (!sw.counted) {
      sw.counted = true;
      this.secretsFound++;
      this.addScore(200);
      this.audio.playSecret();
      this.spawnBurst(sw.x + sw.w / 2, sw.y + sw.h / 2, 16, '#fde047', 'spark', 190);
      this.showToast('Secret passage discovered!', 2.2);
      this.recordMissionEvent('find_secret', 1);
      this.emitHud();
    }
  }

  private openChest(ch: LevelData['chests'][number]): void {
    ch.opened = true;
    this.audio.playSecret();
    this.addScore(150);
    const coinCount = Math.max(3, Math.round(ch.coins / 10));
    for (let i = 0; i < coinCount; i++) {
      this.spawnDynamicCollectible('coin', ch.x + 18, ch.y + 8);
    }
    for (let i = 0; i < ch.diamonds; i++) {
      this.spawnDynamicCollectible('diamond', ch.x + 18, ch.y + 6);
    }
    this.spawnBurst(ch.x + 18, ch.y + 12, 18, '#facc15', 'spark', 220);
    this.recordMissionEvent('open_chest', 1);
  }

  private updateWorldInteractions(dt: number): void {
    const p = this.player;

    // Fade revealed secret walls & reveal when touched
    for (const sw of this.level.secretWalls) {
      if (!sw.revealed && rectsOverlap(p, sw)) {
        this.revealSecretWall(sw);
      }
      if (sw.revealed && sw.opacity > 0) {
        sw.opacity = Math.max(0, sw.opacity - dt * 2.8);
      }
    }

    // Open chests on touch
    for (const ch of this.level.chests) {
      if (!ch.opened && rectsOverlap(p, { x: ch.x - 4, y: ch.y - 4, w: 44, h: 40 })) {
        this.openChest(ch);
      }
    }

    // Checkpoints
    for (const cp of this.level.checkpoints) {
      if (!cp.activated && rectsOverlap(p, { x: cp.x, y: cp.y, w: 44, h: 68 })) {
        cp.activated = true;
        p.spawnX = cp.x + 6;
        p.spawnY = cp.y + 64 - PHYSICS.PLAYER_H;
        p.hp = Math.min(p.maxHp, p.hp + 45);
        p.energy = p.maxEnergy;
        this.audio.playCheckpoint();
        this.spawnBurst(cp.x + 20, cp.y + 20, 18, '#fbbf24', 'spark', 180);
        this.showToast('Checkpoint reached · +45 HP', 2.0);
        this.emitHud();
      }
    }

    // Spikes
    const scaling = this.getScaling();
    if (!p.dead && p.invulnTimer <= 0) {
      for (const s of this.level.spikes) {
        const sb: Rect = { x: s.x + 4, y: s.y + 4, w: s.w - 8, h: s.h - 4 };
        if (rectsOverlap(p, sb)) {
          this.damagePlayer(Math.min(42, Math.round(18 * scaling.hazardDmgMult)), -p.facing * 200, false);
          break;
        }
      }
    }

    // Water hazard
    if (!p.dead) {
      for (const w of this.level.water) {
        if (p.x + p.w > w.x + 4 && p.x < w.x + w.w - 4 && p.y + p.h > w.y + 18) {
          this.audio.playSplash();
          this.spawnBurst(p.x + p.w / 2, w.y + 4, 16, '#bae6fd', 'circle', 200);
          this.damagePlayer(Math.min(44, Math.round(20 * scaling.hazardDmgMult)), 0, true);
          break;
        }
      }
    }

    // Trigger boss arena
    if (this.level.bossArena && !this.bossLocked && !this.bossDefeated && p.x >= this.level.bossArena.triggerX) {
      this.bossLocked = true;
      this.shakeMag = 10;
      this.audio.setBiome(this.level.meta.biome, true);
      this.showToast(`Boss · ${this.level.bossArena.bossName}`, 2.6);
      this.emitHud();
    }

    // Exit portal
    if (!this.bossLocked && (!this.level.bossArena || this.bossDefeated) && rectsOverlap(p, this.level.exit)) {
      this.completeLevel();
    }
  }

  private completeLevel(): void {
    const idx = this.level.meta.index;
    const clearBonus = 400 + idx * 20 + Math.round(this.player.hp * 2);
    this.addScore(clearBonus);

    const allSecrets = this.totalSecrets === 0 || this.secretsFound >= this.totalSecrets;
    const combatGoal2 = Math.ceil(this.totalEnemies * 0.75);
    const combatGoal3 = Math.ceil(this.totalEnemies * 0.8);
    const highHp = this.player.hp >= this.player.maxHp * 0.7;

    let stars = 1;
    let starHint = '';
    if (allSecrets && (this.enemiesDefeated >= combatGoal3 || highHp)) {
      stars = 3;
    } else if (allSecrets || this.enemiesDefeated >= combatGoal2) {
      stars = 2;
      if (!allSecrets) {
        starHint = `Find all ${this.totalSecrets} secrets to earn 3 stars.`;
      } else {
        starHint = `Defeat ${combatGoal3}+ enemies or finish above 70% HP for 3 stars.`;
      }
    } else {
      stars = 1;
      starHint = `Find all ${this.totalSecrets} secrets or defeat ${combatGoal2}+ enemies for 2 stars.`;
    }

    this.recordMissionEvent('complete_stage', 1, undefined, false);
    if (this.levelDamageTaken === 0) {
      this.recordMissionEvent('flawless_stage', 1, undefined, false);
    }
    this.missionSaveDirty = false;

    const prevBest = this.save.bestLevelScores[idx] ?? 0;
    const prevStars = this.save.bestLevelStars[idx] ?? 0;
    const isNewBest = this.levelScore > prevBest;
    const nextSave: SaveData = {
      ...this.save,
      unlockedLevel: Math.max(this.save.unlockedLevel, Math.min(TOTAL_LEVELS, idx + 1)),
      totalCoins: this.save.totalCoins + this.levelCoins,
      totalDiamonds: this.save.totalDiamonds + this.levelDiamonds,
      highScore: Math.max(this.save.highScore, this.runScore),
      bestLevelScores: {
        ...this.save.bestLevelScores,
        [idx]: Math.max(prevBest, this.levelScore),
      },
      bestLevelStars: {
        ...this.save.bestLevelStars,
        [idx]: Math.max(prevStars, stars),
      },
    };
    this.save = nextSave;
    this.onSaveChange(nextSave);

    const mod = LEVEL_MODIFIERS[this.level.meta.modifier];
    this.levelSummary = {
      levelIndex: idx,
      levelName: this.level.meta.name,
      score: this.levelScore,
      totalScore: this.runScore,
      coinsEarned: this.levelCoins,
      diamondsEarned: this.levelDiamonds,
      enemiesDefeated: this.enemiesDefeated,
      totalEnemies: this.totalEnemies,
      secretsFound: this.secretsFound,
      totalSecrets: this.totalSecrets,
      timeSeconds: Math.round(this.levelTime),
      isNewBest,
      stars,
      starHint,
      modifierLabel: mod.id !== 'none' ? mod.label : null,
      modifierBonusPct: Math.round(mod.scoreBonus * 100),
    };
    this.levelCoins = 0;
    this.levelDiamonds = 0;

    this.audio.playLevelComplete();
    this.clearHeldInputs();
    this.modalInputDelay = 0.45;
    this.screen = idx >= TOTAL_LEVELS ? 'VICTORY' : 'LEVEL_COMPLETE';
    this.emitHud();
  }

  private addScore(points: number): void {
    const modBonus = 1 + LEVEL_MODIFIERS[this.level.meta.modifier].scoreBonus;
    const scaled = Math.round(points * DIFFICULTY_CONFIG[this.save.difficulty].scoreMult * modBonus);
    this.levelScore += scaled;
    this.runScore += scaled;
  }

  private updateEffects(dt: number): void {
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.vx *= pt.drag;
      pt.vy *= pt.drag;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rotation += pt.rotSpeed * dt;
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    shape: Particle['shape'],
    speed: number
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 2.5 + Math.random() * 3.5,
        color,
        alpha: 0.95,
        life: 0.22 + Math.random() * 0.28,
        maxLife: 0.5,
        gravity: shape === 'circle' ? 120 : 480,
        drag: 0.93,
        shape,
        rotation: a,
        rotSpeed: (Math.random() - 0.5) * 10,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -54,
      text,
      color,
      scale,
      life: 0.78,
      maxLife: 0.78,
    });
  }

  private snapCamera(): void {
    const p = this.player;
    this.camX = clamp(p.x - this.worldViewW * 0.36, 0, Math.max(0, this.level.width - this.worldViewW));
    this.camY = clamp(p.y - this.worldViewH * 0.58, 0, Math.max(0, this.level.height - this.worldViewH));
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    let targetX = p.x + p.facing * 95 - this.worldViewW * 0.44;
    let targetY = p.y - this.worldViewH * 0.58;

    if (this.bossLocked && this.level.bossArena) {
      const arenaMid = (this.level.bossArena.leftWallX + this.level.bossArena.rightWallX) * 0.5;
      targetX = arenaMid - this.worldViewW * 0.5;
      targetY = 14 * 48 - this.worldViewH * 0.78;
    }

    targetX = clamp(targetX, 0, Math.max(0, this.level.width - this.worldViewW));
    targetY = clamp(targetY, 0, Math.max(0, this.level.height - this.worldViewH));

    this.camX += (targetX - this.camX) * Math.min(1, dt * 6.5);
    this.camY += (targetY - this.camY) * Math.min(1, dt * 5.2);
  }

  private approach(val: number, target: number, delta: number): number {
    if (val < target) return Math.min(val + delta, target);
    if (val > target) return Math.max(val - delta, target);
    return target;
  }

  private emitHud(): void {
    const p = this.player;
    const stats = getUpgradeStats(this.save.upgrades);
    const activeBoss = this.bossLocked
      ? this.level.enemies.find((e) => e.isBoss && e.state !== 'dead') ?? null
      : null;

    const span = Math.max(1, this.level.exit.x - this.level.spawn.x);
    const progress = clamp((p.x - this.level.spawn.x) / span, 0, 1);
    const checkpointsProgress = this.level.checkpoints.map((cp) => ({
      pos: clamp((cp.x - this.level.spawn.x) / span, 0.04, 0.96),
      active: cp.activated,
    }));
    const bossProgress = this.level.bossArena
      ? clamp((this.level.bossArena.triggerX - this.level.spawn.x) / span, 0.08, 0.94)
      : null;
    const comboMult = 1 + Math.min(1.5, Math.max(0, this.comboCount - 1) * 0.15);

    const mod = LEVEL_MODIFIERS[this.level.meta.modifier];
    this.onHudUpdate({
      screen: this.screen,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      energy: Math.floor(p.energy),
      maxEnergy: p.maxEnergy,
      coins: this.save.totalCoins + this.levelCoins,
      diamonds: this.save.totalDiamonds + this.levelDiamonds,
      score: this.runScore,
      combo: this.comboCount,
      comboMult,
      levelIndex: this.level.meta.index,
      levelName: this.level.meta.name,
      realmName: this.level.meta.realmName,
      threatLabel: this.level.meta.threatLabel,
      modifierLabel: mod.id !== 'none' ? mod.label : null,
      modifierAccent: mod.accent,
      progress,
      checkpointsProgress,
      bossProgress,
      weapon: p.weapon,
      stealth: p.stealthActive || p.inStealthZone || p.inSmoke,
      smokeReady: clamp(1 - p.smokeCooldown / COMBAT.SMOKE_COOLDOWN, 0, 1),
      specialReady: clamp(1 - p.specialCooldown / COMBAT.SPECIAL_COOLDOWN, 0, 1),
      dashReady: clamp(1 - p.dashCooldown / stats.dashCooldown, 0, 1),
      fanReady: clamp(1 - p.fanCooldown / COMBAT.FAN_COOLDOWN, 0, 1),
      blinkReady: clamp(1 - p.blinkCooldown / COMBAT.BLINK_COOLDOWN, 0, 1),
      guardReady: clamp(1 - p.guardCooldown / COMBAT.GUARD_COOLDOWN, 0, 1),
      guardActiveTimer: p.guardTimer,
      healReady: clamp(1 - p.healCooldown / COMBAT.HEAL_COOLDOWN, 0, 1),
      secretsFound: this.secretsFound,
      totalSecrets: this.totalSecrets,
      enemiesDefeated: this.enemiesDefeated,
      totalEnemies: this.totalEnemies,
      boss: activeBoss
        ? {
            name: activeBoss.name ?? 'Boss',
            hp: Math.ceil(activeBoss.hp),
            maxHp: activeBoss.maxHp,
            phase: activeBoss.phase,
          }
        : null,
      toast: this.toastText,
      levelSummary: this.levelSummary,
      musicEnabled: this.save.musicEnabled,
      sfxEnabled: this.save.sfxEnabled,
    });
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('mousedown', this.handleCanvasMouseDown);
    this.canvas.removeEventListener('mousemove', this.handleCanvasMouseMove);
    this.canvas.removeEventListener('mouseleave', this.handleCanvasMouseLeave);
    this.canvas.removeEventListener('wheel', this.handleCanvasWheel);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.audio.destroy();
  }
}
