import { AiMemory, computeAiInput, createAiMemory, emptyInput } from './ai';
import { sound } from './audio';
import { ARENA_HEIGHT, ARENA_WIDTH, GROUND_Y, MAX_X, MIN_X, ROSTER, STAGES } from './roster';
import {
  Afterimage,
  AmbientDrop,
  AttackMoveId,
  ClothNode,
  Difficulty,
  FighterId,
  FighterState,
  FloatingCallout,
  GameMode,
  GamePhase,
  HudSnapshot,
  InputState,
  MoveSpec,
  Particle,
  Projectile,
  SlashArc,
  StageId,
} from './types';

const GRAVITY = 2180;
const ROUND_TIME = 99;
const ROUNDS_TO_WIN = 2;

export class FightingEngine {
  public phase: GamePhase = 'TITLE_MENU';
  public mode: GameMode = 'cpu';
  public difficulty: Difficulty = 'normal';
  public stageId: StageId = 'overpass';
  public roundNumber = 1;
  public timer = ROUND_TIME;
  public phaseTimer = 0;
  public bannerText = '';
  public bannerSubtext = '';
  public bannerTone: 'amber' | 'crimson' | 'emerald' | 'neutral' = 'amber';
  public winnerSlot: 0 | 1 | 'draw' | null = null;

  public fighters: [FighterState, FighterState];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public slashArcs: SlashArc[] = [];
  public afterimages: Afterimage[] = [];
  public callouts: FloatingCallout[] = [];
  public ambientDrops: AmbientDrop[] = [];

  // Camera & Juice State
  public camX = ARENA_WIDTH / 2;
  public camY = ARENA_HEIGHT / 2;
  public camZoom = 1.0;
  public shakeTime = 0;
  public shakeStrength = 0;
  public hitstopTimer = 0;
  public superFreezeTimer = 0;
  public superFlashColor = '#F59E0B';
  public superFlashPos = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 - 120 };
  public slowMoTimer = 0;
  public screenInvertFlash = 0;
  public koBurstCenter = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
  public globalTime = 0;
  public speedLinesAlpha = 0;
  public ambientFlash = 0;

  private nextProjectileId = 1;
  private aiMemories: [AiMemory, AiMemory] = [createAiMemory(), createAiMemory()];
  private demoResetTimer = 0;
  private steamTimer = 0;
  private emberTimer = 0;
  private lastHudPush = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private p1Id: FighterId = 'kenji';
  private p2Id: FighterId = 'vera';

  constructor(onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.fighters = [
      this.createFighter(0, this.p1Id, 390, 1),
      this.createFighter(1, this.p2Id, 890, -1),
    ];
    this.initAmbientDrops();
    this.emitHud(true);
  }

  private createCloth(x: number, y: number, count: number): ClothNode[] {
    const nodes: ClothNode[] = [];
    for (let i = 0; i < count; i++) {
      nodes.push({ x: x - i * 11, y: y + i * 3, vx: 0, vy: 0 });
    }
    return nodes;
  }

  private createFighter(slot: 0 | 1, id: FighterId, x: number, facing: 1 | -1): FighterState {
    const cfg = ROSTER[id];
    const headY = GROUND_Y - cfg.height + 28;
    return {
      slot,
      config: cfg,
      x,
      y: 0,
      vx: 0,
      vy: 0,
      facing,
      hp: cfg.maxHp,
      displayHp: cfg.maxHp,
      fury: 25,
      guard: 100,
      guardBrokenTimer: 0,
      action: 'idle',
      actionTime: 0,
      moveId: null,
      moveHasHit: false,
      moveHitsCount: 0,
      nextMultiHitAt: 0,
      hitstunDuration: 0,
      blockstunDuration: 0,
      invulnTimer: 0,
      flashTimer: 0,
      hitTintColor: '#FFFFFF',
      specialCooldown: 0,
      comboCount: 0,
      comboTimer: 0,
      maxComboMatch: 0,
      damageDealtMatch: 0,
      roundsWon: 0,
      walkCycle: 0,
      breathCycle: slot * 1.6,
      scaleX: 1,
      scaleY: 1,
      lastTapDir: 0,
      lastTapTimer: 0,
      cloth: this.createCloth(x, headY, 6),
      cloth2: this.createCloth(x, headY + 4, 5),
      hasSpawnedProjectile: false,
      pendingSuperBurst: false,
      knockdownTimer: 0,
      bounceDone: false,
      stepSoundTimer: 0,
      inputBuffer: null,
      lastDamageWasCounter: false,
    };
  }

  private initAmbientDrops() {
    this.ambientDrops = [];
    const count = 90;
    for (let i = 0; i < count; i++) {
      this.ambientDrops.push({
        x: Math.random() * ARENA_WIDTH,
        y: Math.random() * ARENA_HEIGHT,
        speed: 620 + Math.random() * 440,
        length: 14 + Math.random() * 24,
        alpha: 0.14 + Math.random() * 0.24,
        size: 1.5 + Math.random() * 2.5,
      });
    }
  }

  public setSelections(p1Id: FighterId, p2Id: FighterId, stageId: StageId, mode: GameMode, difficulty: Difficulty) {
    this.p1Id = p1Id;
    this.p2Id = p2Id;
    this.stageId = stageId;
    this.mode = mode;
    this.difficulty = difficulty;
    if (this.phase === 'TITLE_MENU') {
      this.fighters = [
        this.createFighter(0, p1Id, 390, 1),
        this.createFighter(1, p2Id, 890, -1),
      ];
      this.projectiles = [];
      this.afterimages = [];
      this.slashArcs = [];
      this.callouts = [];
    }
    this.emitHud(true);
  }

  public startMatch() {
    sound.unlock();
    sound.playBell();
    this.roundNumber = 1;
    this.winnerSlot = null;
    this.fighters = [
      this.createFighter(0, this.p1Id, 380, 1),
      this.createFighter(1, this.p2Id, 900, -1),
    ];
    this.resetRoundState(true);
    this.emitHud(true);
  }

  public rematch() {
    sound.unlock();
    this.startMatch();
  }

  public returnToTitle() {
    this.phase = 'TITLE_MENU';
    this.bannerText = '';
    this.bannerSubtext = '';
    this.winnerSlot = null;
    this.slowMoTimer = 0;
    this.hitstopTimer = 0;
    this.superFreezeTimer = 0;
    this.fighters = [
      this.createFighter(0, this.p1Id, 390, 1),
      this.createFighter(1, this.p2Id, 890, -1),
    ];
    this.projectiles = [];
    this.slashArcs = [];
    this.afterimages = [];
    this.callouts = [];
    this.emitHud(true);
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud(true);
    }
  }

  private resetRoundState(isFirstRound: boolean) {
    this.timer = ROUND_TIME;
    this.projectiles = [];
    this.slashArcs = [];
    this.afterimages = [];
    this.callouts = [];
    this.hitstopTimer = 0;
    this.superFreezeTimer = 0;
    this.slowMoTimer = 0;
    this.screenInvertFlash = 0;
    this.speedLinesAlpha = 0;
    this.camX = ARENA_WIDTH / 2;
    this.camY = ARENA_HEIGHT / 2;
    this.camZoom = 1.0;
    this.aiMemories = [createAiMemory(), createAiMemory()];

    this.fighters.forEach((f, idx) => {
      const startX = idx === 0 ? 380 : 900;
      const facing: 1 | -1 = idx === 0 ? 1 : -1;
      const keptRounds = isFirstRound ? 0 : f.roundsWon;
      const keptMaxCombo = isFirstRound ? 0 : f.maxComboMatch;
      const keptDamage = isFirstRound ? 0 : f.damageDealtMatch;
      const keptFury = isFirstRound ? 20 : Math.min(100, Math.max(20, f.fury * 0.65));
      const fresh = this.createFighter(f.slot, f.config.id, startX, facing);
      fresh.roundsWon = keptRounds;
      fresh.maxComboMatch = keptMaxCombo;
      fresh.damageDealtMatch = keptDamage;
      fresh.fury = keptFury;
      this.fighters[idx] = fresh;
    });

    this.phase = 'ROUND_INTRO';
    this.phaseTimer = 1.95;
    this.bannerText = `ROUND ${this.roundNumber}`;
    this.bannerSubtext = this.roundNumber === 3 ? 'FINAL ROUND' : STAGES[this.stageId].name.toUpperCase();
    this.bannerTone = 'amber';
  }

  public step(rawDt: number, rawP1: InputState, rawP2: InputState) {
    const dt = Math.min(rawDt, 0.05);
    this.globalTime += dt;

    if (this.phase === 'PAUSED') {
      return;
    }

    // Visual decay runs even during hitstop/freeze so flashes settle nicely
    if (this.screenInvertFlash > 0) this.screenInvertFlash = Math.max(0, this.screenInvertFlash - dt * 3.8);
    if (this.ambientFlash > 0) this.ambientFlash = Math.max(0, this.ambientFlash - dt * 2.5);
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    // Ambient stage weather updates continuously
    this.updateAmbientEffects(dt);

    // Super freeze dramatic pause
    if (this.superFreezeTimer > 0) {
      this.superFreezeTimer -= dt;
      this.speedLinesAlpha = Math.min(1, this.speedLinesAlpha + dt * 9);
      this.updateCamera(dt, true);
      this.updateParticles(dt * 0.35);
      this.emitHud(false);
      return;
    } else {
      this.speedLinesAlpha = Math.max(0, this.speedLinesAlpha - dt * 3.2);
    }

    // Hitstop freeze frames for chunky impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt * 0.2);
      return;
    }

    // Slow motion on KO
    let simDt = dt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= dt;
      simDt = dt * 0.28;
    }

    // Phase progression
    if (this.phase === 'ROUND_INTRO') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0.72 && this.bannerText !== 'FIGHT!') {
        this.bannerText = 'FIGHT!';
        this.bannerSubtext = '';
        this.bannerTone = 'emerald';
        sound.playBell();
        this.spawnRing(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 40, '#F59E0B', 260);
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'PLAYING';
        this.bannerText = '';
        this.emitHud(true);
      }
    } else if (this.phase === 'ROUND_OVER') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        const p1Won = this.fighters[0].roundsWon >= ROUNDS_TO_WIN;
        const p2Won = this.fighters[1].roundsWon >= ROUNDS_TO_WIN;
        if (p1Won || p2Won) {
          this.phase = 'MATCH_OVER';
          this.winnerSlot = p1Won ? 0 : 1;
          const winner = this.fighters[this.winnerSlot];
          this.bannerText = `${winner.config.name} WINS`;
          this.bannerSubtext = p1Won ? 'Victory · Player 1' : this.mode === 'cpu' ? 'CPU Victory' : 'Victory · Player 2';
          this.bannerTone = 'amber';
          this.emitHud(true);
        } else {
          this.roundNumber += 1;
          this.resetRoundState(false);
          sound.playBell();
          this.emitHud(true);
        }
      }
    }

    // Decide inputs per mode
    let p1Input = emptyInput();
    let p2Input = emptyInput();

    if (this.phase === 'TITLE_MENU') {
      // Live background attract-mode sparring!
      p1Input = computeAiInput(this.fighters[0], this.fighters[1], this.projectiles, 'normal', this.aiMemories[0], simDt);
      p2Input = computeAiInput(this.fighters[1], this.fighters[0], this.projectiles, 'normal', this.aiMemories[1], simDt);
      this.demoResetTimer += simDt;
      if (this.fighters[0].hp < 240 || this.fighters[1].hp < 240 || this.demoResetTimer > 18) {
        this.fighters[0].hp = this.fighters[0].config.maxHp;
        this.fighters[0].displayHp = this.fighters[0].config.maxHp;
        this.fighters[1].hp = this.fighters[1].config.maxHp;
        this.fighters[1].displayHp = this.fighters[1].config.maxHp;
        this.demoResetTimer = 0;
      }
    } else if (this.phase === 'PLAYING') {
      p1Input = rawP1;
      p2Input =
        this.mode === 'cpu'
          ? computeAiInput(this.fighters[1], this.fighters[0], this.projectiles, this.difficulty, this.aiMemories[1], simDt)
          : rawP2;

      // Round clock countdown
      this.timer = Math.max(0, this.timer - simDt);
      if (this.timer <= 0) {
        this.resolveTimeOver();
      }
    }

    // Update fighters
    this.updateFighter(this.fighters[0], this.fighters[1], p1Input, simDt);
    this.updateFighter(this.fighters[1], this.fighters[0], p2Input, simDt);

    // Resolve pushbox overlap so fighters don't clip through each other
    this.resolvePushboxes();

    // Update facing when grounded & neutral
    this.updateFacing(this.fighters[0], this.fighters[1]);
    this.updateFacing(this.fighters[1], this.fighters[0]);

    // Update projectiles & check hits
    this.updateProjectiles(simDt);

    // Check melee hits
    this.checkMeleeHit(this.fighters[0], this.fighters[1]);
    this.checkMeleeHit(this.fighters[1], this.fighters[0]);

    // Check KO condition
    if (this.phase === 'PLAYING') {
      this.checkKo();
    }

    // Update visual effects
    this.updateParticles(simDt);
    this.updateSlashArcs(simDt);
    this.updateAfterimages(simDt);
    this.updateCallouts(simDt);
    this.updateCamera(dt, false);

    // Trailing delayed HP bars
    this.fighters.forEach((f) => {
      if (f.displayHp > f.hp) {
        f.displayHp = Math.max(f.hp, f.displayHp - simDt * 340);
      } else {
        f.displayHp = f.hp;
      }
    });

    this.emitHud(false);
  }

  private isActionBusy(f: FighterState): boolean {
    return (
      f.action === 'hitstun' ||
      f.action === 'blockstun' ||
      f.action === 'knockdown' ||
      f.action === 'wakeup' ||
      f.action === 'ko' ||
      f.action === 'victory' ||
      f.action === 'dash_fwd' ||
      f.action === 'dash_back' ||
      f.action === 'light' ||
      f.action === 'heavy' ||
      f.action === 'crouch_light' ||
      f.action === 'crouch_heavy' ||
      f.action === 'air_light' ||
      f.action === 'air_heavy' ||
      f.action === 'special' ||
      f.action === 'super'
    );
  }

  private isAttackAction(action: FighterState['action']): action is AttackMoveId {
    return (
      action === 'light' ||
      action === 'heavy' ||
      action === 'crouch_light' ||
      action === 'crouch_heavy' ||
      action === 'air_light' ||
      action === 'air_heavy' ||
      action === 'special' ||
      action === 'super'
    );
  }

  private startMove(f: FighterState, moveId: AttackMoveId) {
    const move = f.config.moves[moveId];
    if (moveId === 'super' && f.fury < 100) return;
    if (moveId === 'special' && f.specialCooldown > 0) return;

    f.action = moveId;
    f.moveId = moveId;
    f.actionTime = 0;
    f.moveHasHit = false;
    f.moveHitsCount = 0;
    f.nextMultiHitAt = move.startup;
    f.hasSpawnedProjectile = false;
    f.inputBuffer = null;

    if (moveId === 'special') {
      f.specialCooldown = 1.05;
      if (this.phase === 'PLAYING') {
        sound.playSpecial(f.config.specialType);
      }
      if (f.config.specialType === 'lunge') {
        f.vx = f.facing * (move.lungeX ?? 600);
        this.spawnAfterimage(f, f.config.palette.fxPrimary, 0.28);
      }
    } else if (moveId === 'super') {
      f.fury = 0;
      f.invulnTimer = move.startup + 0.16;
      f.pendingSuperBurst = true;
      this.superFreezeTimer = 0.44;
      this.superFlashColor = f.config.palette.fxPrimary;
      this.superFlashPos = { x: f.x, y: GROUND_Y + f.y - f.config.height * 0.56 };
      this.ambientFlash = 0.65;
      this.shake(0.32, 11);
      if (this.phase === 'PLAYING') {
        sound.playSuperActivate();
      }
      this.spawnRing(f.x, GROUND_Y + f.y - f.config.height * 0.55, f.config.palette.fxPrimary, 210);
      this.spawnRing(f.x, GROUND_Y + f.y - f.config.height * 0.55, f.config.palette.fxCore, 120);
      this.spawnCallout(f.x, GROUND_Y + f.y - f.config.height - 22, f.config.superName.toUpperCase(), undefined, f.config.palette.fxCore, 1.35);
      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24;
        this.particles.push({
          x: f.x,
          y: GROUND_Y + f.y - f.config.height * 0.55,
          vx: Math.cos(ang) * (240 + Math.random() * 340),
          vy: Math.sin(ang) * (240 + Math.random() * 340),
          size: 3 + Math.random() * 4,
          length: 20 + Math.random() * 24,
          life: 0.32 + Math.random() * 0.24,
          maxLife: 0.56,
          color: i % 2 === 0 ? f.config.palette.fxPrimary : f.config.palette.fxCore,
          alpha: 1,
          gravity: 0,
          drag: 0.92,
          kind: 'spark',
        });
      }
      if (move.lungeX) f.vx = f.facing * move.lungeX * 0.55;
      if (move.lungeY && f.y === 0) {
        f.vy = move.lungeY;
      }
    } else {
      if (move.lungeX) f.vx = f.facing * move.lungeX;
      if (this.phase === 'PLAYING') {
        sound.playWhoosh(moveId === 'light' || moveId === 'crouch_light' ? 1.25 : 0.85);
      }
    }

    // Subtle squash/stretch anticipation
    f.scaleX = moveId === 'heavy' || moveId === 'super' ? 1.09 : 1.04;
    f.scaleY = moveId === 'heavy' || moveId === 'super' ? 0.93 : 0.97;
  }

  private updateFighter(f: FighterState, opponent: FighterState, input: InputState, dt: number) {
    f.actionTime += dt;
    f.breathCycle += dt * 3.4;
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);
    if (f.specialCooldown > 0) f.specialCooldown = Math.max(0, f.specialCooldown - dt);
    if (f.guardBrokenTimer > 0) f.guardBrokenTimer = Math.max(0, f.guardBrokenTimer - dt);
    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) f.comboCount = 0;
    }
    if (f.lastTapTimer > 0) f.lastTapTimer -= dt;

    // Regenerate guard gradually when not blocking
    if (f.action !== 'block_high' && f.action !== 'block_low' && f.action !== 'blockstun' && f.guardBrokenTimer <= 0) {
      f.guard = Math.min(100, f.guard + dt * 15);
    }

    // Recover squash & stretch smoothly
    f.scaleX += (1 - f.scaleX) * Math.min(1, dt * 15);
    f.scaleY += (1 - f.scaleY) * Math.min(1, dt * 15);

    // Input buffering during attacks/recovery (forgiving window for fluid combos)
    if (input.superJust && f.fury >= 100) {
      f.inputBuffer = { move: 'super', expiresAt: this.globalTime + 0.22 };
    } else if (input.specialJust && f.specialCooldown <= 0) {
      f.inputBuffer = { move: 'special', expiresAt: this.globalTime + 0.22 };
    } else if (input.heavyJust) {
      f.inputBuffer = {
        move: f.y < -10 ? 'air_heavy' : input.down ? 'crouch_heavy' : 'heavy',
        expiresAt: this.globalTime + 0.2,
      };
    } else if (input.lightJust) {
      f.inputBuffer = {
        move: f.y < -10 ? 'air_light' : input.down ? 'crouch_light' : 'light',
        expiresAt: this.globalTime + 0.2,
      };
    }

    // Combo canceling once current attack has connected or entered late active
    if (this.isAttackAction(f.action) && f.moveId && f.inputBuffer && this.globalTime <= f.inputBuffer.expiresAt) {
      const moveSpec = f.config.moves[f.moveId];
      const canChain = f.moveHasHit || (f.moveId === 'light' && f.actionTime >= moveSpec.startup + moveSpec.active * 0.55);
      if (canChain && moveSpec.cancelsInto?.includes(f.inputBuffer.move)) {
        this.startMove(f, f.inputBuffer.move);
      }
    }

    // State-specific behavior
    if (f.action === 'ko') {
      f.vx *= Math.pow(0.25, dt);
      if (f.y < 0) {
        f.vy += GRAVITY * dt;
      }
    } else if (f.action === 'victory') {
      f.vx *= Math.pow(0.08, dt);
    } else if (f.action === 'hitstun') {
      f.vx *= Math.pow(0.18, dt);
      if (f.y >= 0 && f.actionTime >= f.hitstunDuration) {
        f.action = 'idle';
        f.actionTime = 0;
      }
    } else if (f.action === 'blockstun') {
      f.vx *= Math.pow(0.14, dt);
      if (f.actionTime >= f.blockstunDuration) {
        f.action = input.down ? 'crouch' : 'idle';
        f.actionTime = 0;
      }
    } else if (f.action === 'knockdown') {
      f.vx *= Math.pow(0.18, dt);
      f.knockdownTimer -= dt;
      if (f.knockdownTimer <= 0 && f.y === 0) {
        f.action = 'wakeup';
        f.actionTime = 0;
        f.invulnTimer = 0.28;
      }
    } else if (f.action === 'wakeup') {
      f.vx = 0;
      if (f.actionTime >= 0.34) {
        f.action = 'idle';
        f.actionTime = 0;
      }
    } else if (f.action === 'dash_fwd' || f.action === 'dash_back') {
      const dur = 0.22;
      if (Math.floor(f.actionTime * 36) !== Math.floor((f.actionTime - dt) * 36)) {
        this.spawnAfterimage(f, f.config.palette.fxPrimary, 0.24);
      }
      f.vx *= Math.pow(0.32, dt);
      if (input.lightJust || input.heavyJust || input.specialJust || input.superJust) {
        const chosen: AttackMoveId = input.superJust
          ? 'super'
          : input.specialJust
          ? 'special'
          : input.heavyJust
          ? 'heavy'
          : 'light';
        this.startMove(f, chosen);
      } else if (f.actionTime >= dur) {
        f.action = 'idle';
        f.actionTime = 0;
      }
    } else if (this.isAttackAction(f.action) && f.moveId) {
      const move = f.config.moves[f.moveId];
      const totalDur = move.startup + move.active + move.recovery;

      // Spawn projectile on active frame
      if (move.spawnsProjectile && !f.hasSpawnedProjectile && f.actionTime >= move.startup) {
        f.hasSpawnedProjectile = true;
        this.spawnProjectile(f, move);
      }

      // Lunge velocity & afterimage for specials/supers
      if (f.moveId === 'super' || (f.moveId === 'special' && f.config.specialType === 'lunge')) {
        if (Math.floor(f.actionTime * 40) !== Math.floor((f.actionTime - dt) * 40)) {
          this.spawnAfterimage(f, f.moveId === 'super' ? f.config.palette.fxCore : f.config.palette.fxPrimary, 0.28);
        }
        if (f.moveId === 'super' && f.actionTime < move.startup + move.active * 0.72) {
          if (f.config.superType === 'tempest_flurry' || f.config.superType === 'phantom_gale') {
            f.vx = f.facing * (move.lungeX ?? 760);
          } else if (f.config.superType === 'rising_dragon') {
            f.vx = f.facing * 240;
          }
        }
      }

      // Spawn comic motion slash arc on active start
      if (f.actionTime >= move.startup && f.actionTime - dt < move.startup) {
        this.spawnMoveSlashArc(f, move);
      }

      // Smooth gliding friction during attack recovery on ground
      if (f.y === 0) {
        f.vx *= Math.pow(f.moveId === 'special' && f.config.specialType === 'lunge' ? 0.34 : 0.14, dt);
      }

      // Multi-hit reset timer
      if (move.multiHits && f.moveHitsCount < move.multiHits && f.actionTime >= f.nextMultiHitAt) {
        f.moveHasHit = false;
        f.nextMultiHitAt += move.multiHitInterval ?? 0.12;
      }

      if (f.actionTime >= totalDur && f.y === 0) {
        f.action = input.down ? 'crouch' : 'idle';
        f.moveId = null;
        f.actionTime = 0;
      }
    } else {
      // Neutral / movement state
      const movingRight = input.right && !input.left;
      const movingLeft = input.left && !input.right;
      const isBack = (movingLeft && f.facing === 1) || (movingRight && f.facing === -1);
      const isFwd = (movingRight && f.facing === 1) || (movingLeft && f.facing === -1);

      if (f.y === 0) {
        // Trigger attacks from neutral
        if (f.inputBuffer && this.globalTime <= f.inputBuffer.expiresAt) {
          if (f.inputBuffer.move === 'super' && f.fury >= 100) {
            this.startMove(f, 'super');
          } else if (f.inputBuffer.move === 'special' && f.specialCooldown <= 0) {
            this.startMove(f, 'special');
          } else if (f.inputBuffer.move !== 'super' && f.inputBuffer.move !== 'special') {
            this.startMove(f, f.inputBuffer.move);
          }
        } else if (input.dashFwdJust) {
          f.action = 'dash_fwd';
          f.actionTime = 0;
          f.vx = f.facing * f.config.dashSpeed;
          this.spawnDustBurst(f.x, GROUND_Y, -f.facing, 8);
          if (this.phase === 'PLAYING') sound.playDash();
        } else if (input.dashBackJust) {
          f.action = 'dash_back';
          f.actionTime = 0;
          f.vx = -f.facing * f.config.dashSpeed * 0.85;
          f.invulnTimer = 0.12;
          this.spawnDustBurst(f.x, GROUND_Y, f.facing, 7);
          if (this.phase === 'PLAYING') sound.playDash();
        } else if (input.upJust) {
          f.vy = f.config.jumpVelocity;
          f.vx = isFwd ? f.config.walkFwdSpeed * 1.12 * f.facing : isBack ? -f.config.walkBackSpeed * 1.12 * f.facing : 0;
          f.action = 'jump';
          f.actionTime = 0;
          f.scaleX = 0.88;
          f.scaleY = 1.14;
          this.spawnDustBurst(f.x, GROUND_Y, 0, 10);
        } else if (isBack && this.isOpponentThreatening(opponent, f) && f.guardBrokenTimer <= 0) {
          f.action = input.down ? 'block_low' : 'block_high';
          f.vx *= Math.pow(0.02, dt);
        } else if (input.down) {
          f.action = 'crouch';
          f.vx *= Math.pow(0.02, dt);
        } else if (isFwd) {
          f.action = 'walk_fwd';
          const targetVx = f.facing * f.config.walkFwdSpeed;
          f.vx += (targetVx - f.vx) * (1 - Math.exp(-18 * dt));
          f.walkCycle += dt * 11 * Math.min(1, Math.abs(f.vx) / Math.max(1, f.config.walkFwdSpeed) + 0.25);
          f.stepSoundTimer -= dt;
          if (f.stepSoundTimer <= 0) {
            f.stepSoundTimer = 0.28;
            this.spawnDustBurst(f.x - f.facing * 16, GROUND_Y, -f.facing, 2);
          }
        } else if (isBack) {
          f.action = 'walk_back';
          const targetVx = -f.facing * f.config.walkBackSpeed;
          f.vx += (targetVx - f.vx) * (1 - Math.exp(-18 * dt));
          f.walkCycle -= dt * 9 * Math.min(1, Math.abs(f.vx) / Math.max(1, f.config.walkBackSpeed) + 0.25);
        } else {
          f.action = 'idle';
          f.vx *= Math.pow(0.008, dt);
          if (Math.abs(f.vx) < 4) f.vx = 0;
        }
      } else {
        // Airborne neutral — allow air attacks
        if (input.heavyJust) {
          this.startMove(f, 'air_heavy');
        } else if (input.lightJust) {
          this.startMove(f, 'air_light');
        }
      }
    }

    // Integrate physics
    f.x += f.vx * dt;
    if (f.y < 0 || f.vy < 0) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= 0) {
        f.y = 0;
        const impactVy = f.vy;
        f.vy = 0;

        if (f.action === 'ko') {
          if (!f.bounceDone && impactVy > 260) {
            f.bounceDone = true;
            f.vy = -impactVy * 0.36;
            f.vx *= 0.6;
            this.spawnDustBurst(f.x, GROUND_Y, 0, 14);
            this.shake(0.22, 9);
            sound.playLand();
          }
        } else if (f.action === 'hitstun' && impactVy > 340) {
          // Ground bounce / knockdown after launch
          f.action = 'knockdown';
          f.actionTime = 0;
          f.knockdownTimer = 0.56;
          this.spawnDustBurst(f.x, GROUND_Y, 0, 16);
          this.spawnRing(f.x, GROUND_Y - 8, '#D6CFC0', 80);
          this.shake(0.18, 7);
          sound.playLand();
        } else {
          f.scaleX = 1.13;
          f.scaleY = 0.87;
          this.spawnDustBurst(f.x, GROUND_Y, 0, 8);
          if (this.phase === 'PLAYING') sound.playLand();
          if (f.action === 'jump' || f.action === 'air_light' || f.action === 'air_heavy' || f.action === 'super') {
            f.action = input.down ? 'crouch' : 'idle';
            f.moveId = null;
            f.actionTime = 0;
          }
        }
      }
    }

    // Clamp to arena walls
    if (f.x < MIN_X) {
      f.x = MIN_X;
      if (f.vx < 0) f.vx = 0;
    } else if (f.x > MAX_X) {
      f.x = MAX_X;
      if (f.vx > 0) f.vx = 0;
    }

    // Update cloth spring physics (headband tails / scarf)
    this.updateCloth(f, dt);
  }

  private isOpponentThreatening(opp: FighterState, defender: FighterState): boolean {
    const dist = Math.abs(opp.x - defender.x);
    if (this.isAttackAction(opp.action) && dist < 245) return true;
    return this.projectiles.some((p) => p.ownerSlot !== defender.slot && Math.abs(p.x - defender.x) < 340);
  }

  private updateCloth(f: FighterState, dt: number) {
    const headBaseY =
      f.action === 'crouch' || f.action === 'crouch_light' || f.action === 'crouch_heavy' || f.action === 'block_low'
        ? GROUND_Y + f.y - f.config.height * 0.56
        : f.action === 'knockdown' || f.action === 'ko'
        ? GROUND_Y + f.y - 24
        : GROUND_Y + f.y - f.config.height + 30;
    const anchorX = f.x - f.facing * 12;
    const windX = -f.facing * 45 + Math.sin(this.globalTime * 4.2 + f.slot) * 32;

    const solve = (chain: ClothNode[], segLen: number, phaseOffset: number) => {
      if (chain.length === 0) return;
      chain[0].x = anchorX;
      chain[0].y = headBaseY;
      for (let i = 1; i < chain.length; i++) {
        const node = chain[i];
        const prev = chain[i - 1];
        const wave = Math.sin(this.globalTime * 11 + i * 0.9 + phaseOffset) * 24;
        node.vx += (windX - f.vx * 0.38) * dt * 2.2;
        node.vy += (140 + wave - f.vy * 0.25) * dt * 1.4;
        node.vx *= Math.pow(0.08, dt);
        node.vy *= Math.pow(0.08, dt);
        node.x += node.vx * dt;
        node.y += node.vy * dt;

        const dx = node.x - prev.x;
        const dy = node.y - prev.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        if (dist > segLen) {
          const pull = (dist - segLen) / dist;
          node.x -= dx * pull;
          node.y -= dy * pull;
        }
      }
    };

    solve(f.cloth, 12, 0);
    solve(f.cloth2, 10, 1.8);
  }

  private resolvePushboxes() {
    const [a, b] = this.fighters;
    if (Math.abs(a.y - b.y) > 130) return;
    const minDist = (a.config.bodyWidth + b.config.bodyWidth) * 0.52;
    const dx = b.x - a.x;
    const dist = Math.abs(dx);
    if (dist < minDist) {
      const overlap = (minDist - dist) * 0.5;
      const dir = dx === 0 ? (a.slot === 0 ? 1 : -1) : Math.sign(dx);
      a.x -= dir * overlap;
      b.x += dir * overlap;
      if (a.x < MIN_X) {
        const push = MIN_X - a.x;
        a.x = MIN_X;
        b.x = Math.min(MAX_X, b.x + push);
      }
      if (b.x > MAX_X) {
        const push = b.x - MAX_X;
        b.x = MAX_X;
        a.x = Math.max(MIN_X, a.x - push);
      }
    }
  }

  private updateFacing(f: FighterState, opp: FighterState) {
    if (f.y < 0 || this.isActionBusy(f)) return;
    if (Math.abs(opp.x - f.x) > 8) {
      f.facing = opp.x > f.x ? 1 : -1;
    }
  }

  private spawnProjectile(f: FighterState, move: MoveSpec) {
    const pal = f.config.palette;
    const kind =
      f.config.specialType === 'quake'
        ? 'quake_wave'
        : f.config.specialType === 'slash'
        ? 'jade_crescent'
        : 'flame_wave';

    const startX = f.x + f.facing * (kind === 'quake_wave' ? 92 : 76);
    const startY = kind === 'quake_wave' ? GROUND_Y - 38 : GROUND_Y + f.y - f.config.height * 0.56;
    const speed = kind === 'jade_crescent' ? 760 : kind === 'quake_wave' ? 540 : 620;

    this.projectiles.push({
      id: this.nextProjectileId++,
      ownerSlot: f.slot,
      kind,
      x: startX,
      y: startY,
      vx: f.facing * speed,
      vy: 0,
      radius: kind === 'quake_wave' ? 44 : 34,
      damage: move.damage,
      chipDamage: move.chipDamage,
      hitstun: move.hitstun,
      blockstun: move.blockstun,
      knockbackX: move.knockbackX,
      knockbackY: move.knockbackY,
      life: kind === 'quake_wave' ? 1.15 : 1.75,
      maxLife: kind === 'quake_wave' ? 1.15 : 1.75,
      color: pal.fxPrimary,
      glow: pal.fxGlow,
      core: pal.fxCore,
      hasHit: false,
    });

    this.spawnRing(startX, startY, pal.fxPrimary, 95);
    if (kind === 'quake_wave') {
      this.shake(0.24, 9);
      this.spawnDustBurst(startX, GROUND_Y, f.facing, 18);
    }
  }

  private updateProjectiles(dt: number) {
    // Check projectile vs projectile clash
    for (let i = 0; i < this.projectiles.length; i++) {
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const a = this.projectiles[i];
        const b = this.projectiles[j];
        if (a.ownerSlot !== b.ownerSlot && !a.hasHit && !b.hasHit) {
          if (Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius) {
            a.hasHit = true;
            b.hasHit = true;
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            this.spawnHitSparks(mx, my, '#FEF08A', '#F97316', 22, 1.3);
            this.spawnRing(mx, my, '#FFFFFF', 140);
            this.shake(0.18, 7);
            sound.playHit('heavy');
          }
        }
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      // Trailing particles
      if (Math.random() < 0.72) {
        this.particles.push({
          x: p.x - Math.sign(p.vx) * (10 + Math.random() * 14),
          y: p.y + (Math.random() - 0.5) * p.radius * 0.9,
          vx: -p.vx * 0.14 + (Math.random() - 0.5) * 40,
          vy: p.kind === 'quake_wave' ? -80 - Math.random() * 180 : (Math.random() - 0.5) * 60,
          size: p.kind === 'quake_wave' ? 4 + Math.random() * 6 : 3 + Math.random() * 4,
          life: 0.25 + Math.random() * 0.22,
          maxLife: 0.45,
          color: Math.random() < 0.35 ? p.core : p.color,
          alpha: 0.9,
          gravity: p.kind === 'quake_wave' ? 560 : -40,
          drag: 0.94,
          kind: p.kind === 'quake_wave' ? 'debris' : 'ember',
        });
      }

      if (p.kind === 'quake_wave' && Math.random() < 0.5) {
        this.spawnDustBurst(p.x, GROUND_Y, Math.sign(p.vx), 2);
      }

      // Hit opponent check
      const defender = this.fighters[p.ownerSlot === 0 ? 1 : 0];
      const attacker = this.fighters[p.ownerSlot];
      if (!p.hasHit && defender.invulnTimer <= 0 && defender.action !== 'knockdown' && defender.action !== 'ko') {
        const hurt = this.getHurtbox(defender);
        const cx = Math.max(hurt.x, Math.min(p.x, hurt.x + hurt.w));
        const cy = Math.max(hurt.y, Math.min(p.y, hurt.y + hurt.h));
        if (Math.hypot(p.x - cx, p.y - cy) < p.radius) {
          p.hasHit = true;
          this.applyHit(attacker, defender, {
            id: 'special',
            name: attacker.config.specialName,
            startup: 0,
            active: 0,
            recovery: 0,
            damage: p.damage,
            chipDamage: p.chipDamage,
            hitstun: p.hitstun,
            blockstun: p.blockstun,
            hitstop: 0.065,
            knockbackX: p.knockbackX,
            knockbackY: p.knockbackY,
            guardDamage: 18,
            meterGain: 14,
            height: p.kind === 'quake_wave' ? 'low' : 'mid',
            hitbox: { offsetX: 0, offsetY: 0, w: 0, h: 0 },
          }, cx, cy, Math.sign(p.vx) as 1 | -1);
        }
      }

      if (p.hasHit || p.life <= 0 || p.x < -120 || p.x > ARENA_WIDTH + 120) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private getHurtbox(f: FighterState) {
    const isLow = f.action === 'crouch' || f.action === 'crouch_light' || f.action === 'crouch_heavy' || f.action === 'block_low';
    const h = isLow ? f.config.height * 0.62 : f.config.height * 0.96;
    const w = f.config.bodyWidth;
    return {
      x: f.x - w / 2,
      y: GROUND_Y + f.y - h,
      w,
      h,
    };
  }

  private checkMeleeHit(attacker: FighterState, defender: FighterState) {
    if (!this.isAttackAction(attacker.action) || !attacker.moveId || attacker.moveHasHit) return;
    const move = attacker.config.moves[attacker.moveId];
    if (move.spawnsProjectile && attacker.config.specialType === 'projectile') return;
    if (attacker.actionTime < move.startup || attacker.actionTime > move.startup + move.active) return;
    if (defender.invulnTimer > 0 || defender.action === 'knockdown' || defender.action === 'ko') return;

    const hb = move.hitbox;
    const hitRect = {
      x: attacker.facing === 1 ? attacker.x + hb.offsetX - hb.w / 2 : attacker.x - hb.offsetX - hb.w / 2,
      y: GROUND_Y + attacker.y + hb.offsetY - hb.h / 2,
      w: hb.w,
      h: hb.h,
    };
    const hurt = this.getHurtbox(defender);

    const overlapX = Math.max(0, Math.min(hitRect.x + hitRect.w, hurt.x + hurt.w) - Math.max(hitRect.x, hurt.x));
    const overlapY = Math.max(0, Math.min(hitRect.y + hitRect.h, hurt.y + hurt.h) - Math.max(hitRect.y, hurt.y));

    if (overlapX > 0 && overlapY > 0) {
      attacker.moveHasHit = true;
      attacker.moveHitsCount += 1;
      const impactX = Math.max(hitRect.x, hurt.x) + overlapX * 0.5;
      const impactY = Math.max(hitRect.y, hurt.y) + overlapY * 0.5;
      this.applyHit(attacker, defender, move, impactX, impactY, attacker.facing);
    }
  }

  private applyHit(
    attacker: FighterState,
    defender: FighterState,
    move: MoveSpec,
    impactX: number,
    impactY: number,
    hitDir: 1 | -1
  ) {
    const isDefenderBlocking =
      defender.guardBrokenTimer <= 0 &&
      (defender.action === 'block_high' ||
        defender.action === 'block_low' ||
        defender.action === 'blockstun' ||
        ((defender.action === 'walk_back' || defender.action === 'crouch') &&
          ((defender.facing === 1 && hitDir === -1) || (defender.facing === -1 && hitDir === 1))));

    const blockHeightValid =
      move.height === 'mid' ||
      (move.height === 'low' && (defender.action === 'block_low' || defender.action === 'crouch')) ||
      (move.height === 'high' && defender.action !== 'block_low');

    // Simple block check: player holding back blocks high/mid; crouch+back blocks low/mid
    const blocked = isDefenderBlocking && (defender.action === 'block_high' || defender.action === 'block_low' || blockHeightValid);

    if (blocked) {
      defender.hp = Math.max(1, defender.hp - move.chipDamage);
      defender.guard = Math.max(0, defender.guard - move.guardDamage);
      defender.action = 'blockstun';
      defender.actionTime = 0;
      defender.blockstunDuration = move.blockstun;
      defender.vx = hitDir * move.knockbackX * 0.55;
      defender.flashTimer = 0.08;
      defender.hitTintColor = '#93C5FD';
      attacker.fury = Math.min(100, attacker.fury + move.meterGain * 0.45);
      defender.fury = Math.min(100, defender.fury + 6);

      this.hitstopTimer = Math.max(this.hitstopTimer, move.hitstop * 0.65);
      this.shake(0.11, 3.5);
      this.spawnBlockSparks(impactX, impactY, '#BAE6FD');
      this.spawnRing(impactX, impactY, '#7DD3FC', 68);
      if (this.phase === 'PLAYING') sound.playBlock();

      if (defender.guard <= 0) {
        defender.guard = 100;
        defender.guardBrokenTimer = 1.6;
        defender.action = 'hitstun';
        defender.hitstunDuration = 0.68;
        defender.vx = hitDir * 240;
        this.spawnRing(defender.x, GROUND_Y - 110, '#F87171', 165);
        this.spawnCallout(defender.x, GROUND_Y - defender.config.height - 20, 'GUARD BREAK', undefined, '#FCA5A5', 1.25);
        this.shake(0.28, 10);
        if (this.phase === 'PLAYING') sound.playGuardBreak();
      } else {
        this.spawnCallout(impactX, impactY - 34, 'BLOCKED', undefined, '#BAE6FD', 0.85);
      }
      return;
    }

    // Counter hit bonus if defender was mid-startup
    const isCounter = this.isAttackAction(defender.action) && defender.moveId && defender.actionTime < defender.config.moves[defender.moveId].startup;
    const comboScaling = Math.max(0.5, 1 - attacker.comboCount * 0.08);
    const damage = Math.round(move.damage * (isCounter ? 1.2 : 1) * comboScaling);

    defender.hp = Math.max(0, defender.hp - damage);
    attacker.damageDealtMatch += damage;
    attacker.comboCount += 1;
    attacker.comboTimer = 1.15;
    attacker.maxComboMatch = Math.max(attacker.maxComboMatch, attacker.comboCount);
    attacker.fury = Math.min(100, attacker.fury + move.meterGain);
    defender.fury = Math.min(100, defender.fury + move.meterGain * 0.72);

    defender.action = 'hitstun';
    defender.actionTime = 0;
    defender.hitstunDuration = move.hitstun * (isCounter ? 1.22 : 1);
    defender.vx = hitDir * move.knockbackX;
    if (move.knockbackY < 0) {
      defender.vy = move.knockbackY;
      defender.y = Math.min(defender.y, -4);
    }
    defender.flashTimer = 0.14;
    defender.hitTintColor = '#FFFFFF';
    defender.scaleX = 0.88;
    defender.scaleY = 1.12;
    defender.lastDamageWasCounter = Boolean(isCounter);

    // Big impact juice!
    const isSuperHit = move.id === 'super';
    const isHeavyHit = move.damage >= 85 || move.launches || move.sweeps || isSuperHit;
    this.hitstopTimer = Math.max(this.hitstopTimer, isSuperHit ? 0.095 : move.hitstop);
    this.shake(isSuperHit ? 0.28 : isHeavyHit ? 0.18 : 0.09, isSuperHit ? 14 : isHeavyHit ? 8.5 : 4);

    if (isSuperHit) {
      this.screenInvertFlash = 0.18;
      this.ambientFlash = 0.4;
    }

    const pal = attacker.config.palette;
    this.spawnHitSparks(impactX, impactY, pal.fxCore, pal.fxPrimary, isSuperHit ? 26 : isHeavyHit ? 18 : 10, isSuperHit ? 1.45 : isHeavyHit ? 1.15 : 0.85);
    this.spawnRing(impactX, impactY, isHeavyHit ? pal.fxPrimary : '#FEF08A', isSuperHit ? 175 : isHeavyHit ? 115 : 64);

    if (this.phase === 'PLAYING') {
      sound.playHit(isSuperHit ? 'super' : isHeavyHit ? 'heavy' : 'light');
    }

    // Pop callouts
    const callColor = isCounter ? '#FCD34D' : isSuperHit ? pal.fxCore : isHeavyHit ? '#FDBA74' : '#F4F1EA';
    const sub = isCounter ? 'COUNTER' : attacker.comboCount >= 2 ? `${attacker.comboCount} HIT` : undefined;
    this.spawnCallout(impactX, impactY - 38, `${damage}`, sub, callColor, isSuperHit ? 1.32 : isHeavyHit ? 1.12 : 0.92);
  }

  private checkKo() {
    const p1Dead = this.fighters[0].hp <= 0;
    const p2Dead = this.fighters[1].hp <= 0;
    if (!p1Dead && !p2Dead) return;

    const loser = p1Dead ? this.fighters[0] : this.fighters[1];
    const winner = p1Dead ? this.fighters[1] : this.fighters[0];

    winner.roundsWon += 1;
    winner.action = 'victory';
    winner.actionTime = 0;

    loser.action = 'ko';
    loser.actionTime = 0;
    loser.vy = -440;
    loser.vx = -winner.facing * 390;
    loser.bounceDone = false;

    this.phase = 'ROUND_OVER';
    this.phaseTimer = 2.65;
    this.slowMoTimer = 1.15;
    this.screenInvertFlash = 0.55;
    this.shake(0.55, 18);
    this.koBurstCenter = { x: loser.x, y: GROUND_Y + loser.y - loser.config.height * 0.5 };
    this.bannerText = 'K.O.';
    this.bannerSubtext = winner.hp === winner.config.maxHp ? `PERFECT · ${winner.config.name}` : winner.config.name;
    this.bannerTone = 'crimson';

    this.spawnHitSparks(loser.x, GROUND_Y + loser.y - 105, '#FEF08A', '#EF4444', 44, 1.9);
    this.spawnRing(loser.x, GROUND_Y + loser.y - 105, '#FFFFFF', 260);
    this.spawnRing(loser.x, GROUND_Y + loser.y - 105, '#EF4444', 360);
    sound.playKO();
    this.emitHud(true);
  }

  private resolveTimeOver() {
    const [p1, p2] = this.fighters;
    const winner = p1.hp / p1.config.maxHp >= p2.hp / p2.config.maxHp ? p1 : p2;
    const loser = winner === p1 ? p2 : p1;
    winner.roundsWon += 1;
    winner.action = 'victory';
    loser.action = 'idle';
    this.phase = 'ROUND_OVER';
    this.phaseTimer = 2.3;
    this.bannerText = 'TIME OVER';
    this.bannerSubtext = winner.config.name;
    this.bannerTone = 'amber';
    sound.playBell();
    this.emitHud(true);
  }

  private spawnMoveSlashArc(f: FighterState, move: MoveSpec) {
    const pal = f.config.palette;
    const isHeavy = move.damage >= 85 || move.id === 'super';
    const baseY = GROUND_Y + f.y + move.hitbox.offsetY;
    this.slashArcs.push({
      x: f.x + f.facing * (move.hitbox.offsetX * 0.52),
      y: baseY,
      facing: f.facing,
      radiusX: isHeavy ? 105 : 74,
      radiusY: move.sweeps ? 36 : isHeavy ? 88 : 54,
      startAngle: move.sweeps ? 0.1 : -1.15,
      endAngle: move.sweeps ? 2.5 : 0.95,
      life: move.id === 'super' ? 0.24 : 0.15,
      maxLife: move.id === 'super' ? 0.24 : 0.15,
      color: isHeavy ? pal.fxPrimary : '#F4F1EA',
      core: pal.fxCore,
      thickness: move.id === 'super' ? 18 : isHeavy ? 12 : 7,
    });
  }

  private spawnHitSparks(x: number, y: number, coreColor: string, glowColor: string, count: number, scale: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (220 + Math.random() * 540) * scale;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: (2.5 + Math.random() * 4.5) * scale,
        length: (16 + Math.random() * 34) * scale,
        life: 0.18 + Math.random() * 0.22,
        maxLife: 0.4,
        color: i % 3 === 0 ? coreColor : glowColor,
        alpha: 1,
        gravity: 340,
        drag: 0.9,
        kind: i % 5 === 0 ? 'slash_shard' : 'spark',
      });
    }
  }

  private spawnBlockSparks(x: number, y: number, color: string) {
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 150 + Math.random() * 320;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 3,
        length: 12 + Math.random() * 18,
        life: 0.16 + Math.random() * 0.12,
        maxLife: 0.28,
        color: i % 2 === 0 ? '#FFFFFF' : color,
        alpha: 0.95,
        gravity: 160,
        drag: 0.88,
        kind: 'spark',
      });
    }
  }

  private spawnDustBurst(x: number, y: number, dir: number, count: number) {
    const tint = this.stageId === 'dockyard' ? '#94A3B8' : '#C9BFA9';
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y - 4 - Math.random() * 6,
        vx: (dir * (70 + Math.random() * 140)) + (Math.random() - 0.5) * 110,
        vy: -30 - Math.random() * 120,
        size: 10 + Math.random() * 18,
        life: 0.28 + Math.random() * 0.34,
        maxLife: 0.62,
        color: tint,
        alpha: 0.42,
        gravity: -40,
        drag: 0.92,
        kind: 'dust',
        grow: 26,
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, targetRadius: number) {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 14,
      grow: targetRadius * 4.2,
      life: 0.24,
      maxLife: 0.24,
      color,
      alpha: 0.9,
      gravity: 0,
      drag: 1,
      kind: 'ring',
    });
  }

  private spawnAfterimage(f: FighterState, color: string, life: number) {
    this.afterimages.push({
      x: f.x,
      y: f.y,
      facing: f.facing,
      action: f.action,
      actionTime: f.actionTime,
      moveId: f.moveId,
      bulk: f.config.bulk,
      height: f.config.height,
      color,
      life,
      maxLife: life,
      scaleX: f.scaleX,
      scaleY: f.scaleY,
    });
  }

  private spawnCallout(x: number, y: number, text: string, subtext: string | undefined, color: string, scale: number) {
    this.callouts.push({
      x,
      y,
      vy: -78,
      text,
      subtext,
      color,
      life: 0.72,
      maxLife: 0.72,
      scale,
    });
  }

  public shake(duration: number, strength: number) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeStrength = Math.max(this.shakeStrength, strength);
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      if (p.grow) p.size += p.grow * dt;
    }
  }

  private updateSlashArcs(dt: number) {
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }
  }

  private updateAfterimages(dt: number) {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
  }

  private updateCallouts(dt: number) {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      c.vy *= Math.pow(0.15, dt);
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private updateAmbientEffects(dt: number) {
    const stage = STAGES[this.stageId];
    if (stage.weather === 'rain') {
      for (const drop of this.ambientDrops) {
        drop.x -= drop.speed * 0.14 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > GROUND_Y + 45) {
          if (Math.random() < 0.26) {
            this.particles.push({
              x: drop.x,
              y: GROUND_Y + (Math.random() - 0.15) * 44,
              vx: 0,
              vy: 0,
              size: 2,
              grow: 38,
              life: 0.24,
              maxLife: 0.24,
              color: '#BBDDFB',
              alpha: 0.35,
              gravity: 0,
              drag: 1,
              kind: 'rain_splash',
            });
          }
          drop.y = -30 - Math.random() * 140;
          drop.x = Math.random() * (ARENA_WIDTH + 220);
        }
      }
    } else {
      // Sunset overpass: floating warm embers & drifting subway grate steam
      for (const drop of this.ambientDrops) {
        drop.x += Math.sin(this.globalTime * 0.9 + drop.y * 0.02) * 18 * dt;
        drop.y -= drop.speed * 0.045 * dt;
        if (drop.y < -15) {
          drop.y = GROUND_Y + 40;
          drop.x = Math.random() * ARENA_WIDTH;
        }
      }

      this.steamTimer -= dt;
      if (this.steamTimer <= 0) {
        this.steamTimer = 0.18;
        this.particles.push({
          x: 865 + (Math.random() - 0.5) * 70,
          y: GROUND_Y - 12,
          vx: (Math.random() - 0.5) * 26 - 14,
          vy: -42 - Math.random() * 38,
          size: 24 + Math.random() * 20,
          grow: 24,
          life: 2.2 + Math.random() * 1.1,
          maxLife: 3.3,
          color: '#E7E0D2',
          alpha: 0.11,
          gravity: -12,
          drag: 0.985,
          kind: 'steam',
        });
      }

      this.emberTimer -= dt;
      if (this.emberTimer <= 0) {
        this.emberTimer = 0.25;
        this.particles.push({
          x: Math.random() * ARENA_WIDTH,
          y: GROUND_Y - 10 - Math.random() * 120,
          vx: 16 + Math.random() * 28,
          vy: -24 - Math.random() * 38,
          size: 1.5 + Math.random() * 2.2,
          life: 2.4,
          maxLife: 2.4,
          color: '#FBBF24',
          alpha: 0.55,
          gravity: -6,
          drag: 0.99,
          kind: 'ember',
        });
      }
    }
  }

  private updateCamera(dt: number, focusSuper: boolean) {
    if (focusSuper) {
      this.camX += (this.superFlashPos.x - this.camX) * Math.min(1, dt * 12);
      this.camY += (this.superFlashPos.y - this.camY) * Math.min(1, dt * 12);
      this.camZoom += (1.14 - this.camZoom) * Math.min(1, dt * 10);
      return;
    }

    const [a, b] = this.fighters;
    const midX = (a.x + b.x) * 0.5;
    const clampedX = Math.max(ARENA_WIDTH * 0.42, Math.min(ARENA_WIDTH * 0.58, midX));
    const sep = Math.abs(a.x - b.x);
    const targetZoom = this.phase === 'TITLE_MENU' ? 1.02 : Math.max(1.0, Math.min(1.09, 1.12 - sep / 4200));
    const targetY = ARENA_HEIGHT / 2 + Math.min(0, (a.y + b.y) * 0.08);

    this.camX += (clampedX - this.camX) * Math.min(1, dt * 6);
    this.camY += (targetY - this.camY) * Math.min(1, dt * 5);
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 4.5);
  }

  private emitHud(force: boolean) {
    if (!force && this.globalTime - this.lastHudPush < 0.05) return;
    this.lastHudPush = this.globalTime;

    const mapF = (f: FighterState) => ({
      id: f.config.id,
      name: f.config.name,
      portraitUrl: f.config.portraitUrl,
      hp: Math.ceil(f.hp),
      maxHp: f.config.maxHp,
      displayHp: f.displayHp,
      fury: Math.floor(f.fury),
      guard: Math.floor(f.guard),
      guardBroken: f.guardBrokenTimer > 0,
      roundsWon: f.roundsWon,
      combo: f.comboCount,
      maxCombo: f.maxComboMatch,
      damageDealt: f.damageDealtMatch,
      accent: f.config.palette.accent,
      fxColor: f.config.palette.fxPrimary,
      specialName: f.config.specialName,
      superName: f.config.superName,
    });

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      difficulty: this.difficulty,
      roundNumber: this.roundNumber,
      timer: Math.ceil(this.timer),
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      bannerTone: this.bannerTone,
      winnerSlot: this.winnerSlot,
      superFlashActive: this.superFreezeTimer > 0,
      superFlashColor: this.superFlashColor,
      muted: sound.muted,
      fighters: [mapF(this.fighters[0]), mapF(this.fighters[1])],
    });
  }
}
