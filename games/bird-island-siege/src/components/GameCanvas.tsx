import React, { useEffect, useRef } from 'react';
import Matter from 'matter-js';
import {
  BIRD_CATALOG,
  BirdType,
  FloatingScore,
  LevelDef,
  MaterialType,
  Particle,
  PigType,
  Shockwave,
} from '../game/types';
import {
  SLING_X,
  SLING_Y,
  WORLD_GROUND_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/levels';
import {
  drawBird,
  drawBlock,
  drawEggBomb,
  drawEnvironment,
  drawLiftBubbles,
  drawParticlesAndFX,
  drawPig,
  drawSlingshotBack,
  drawSlingshotFront,
  drawTrajectoryPreview,
  RenderBird,
  RenderBlock,
  RenderEggBomb,
  RenderPig,
} from '../game/renderer';
import { soundFX } from '../game/audio';
import img_island_sky_backdrop_1797581732236 from '../assets/images/island_sky_backdrop_1797581732236.jpg';

interface GameCanvasProps {
  level: LevelDef;
  isPaused: boolean;
  isRotatedLandscape?: boolean;
  inspectTarget: 'sling' | 'fortress';
  swapSignal: { type: BirdType; seq: number } | null;
  swapQueueSignal: { index: number; seq: number } | null;
  onInspectReset: () => void;
  onHudUpdate: (hud: {
    score: number;
    pigsRemaining: number;
    totalPigs: number;
    activeBird: BirdType | null;
    queuedBirds: BirdType[];
    canTriggerAbility: boolean;
    birdInFlight: boolean;
    canSwapBird: boolean;
  }) => void;
  onLevelWin: (score: number, unusedBirds: number) => void;
  onLevelFail: (score: number) => void;
}

interface EntityBlock {
  kind: 'block';
  body: Matter.Body;
  w: number;
  h: number;
  material: MaterialType;
  shape: 'rect' | 'circle';
  hp: number;
  maxHp: number;
}

interface EntityPig {
  kind: 'pig';
  body: Matter.Body;
  radius: number;
  type: PigType;
  hp: number;
  maxHp: number;
}

interface EntityBird {
  kind: 'bird';
  body: Matter.Body;
  radius: number;
  type: BirdType;
  abilityUsed: boolean;
  hasCollided: boolean;
  spawnedAt: number;
}

interface EntityEggBomb {
  kind: 'eggBomb';
  body: Matter.Body;
}

type TaggedBody = Matter.Body & {
  gameEntity?: EntityBlock | EntityPig | EntityBird | EntityEggBomb;
};

const MAX_PULL = 116;
const LAUNCH_POWER = 0.245;

const MATERIAL_CONFIG: Record<
  MaterialType,
  {
    hp: number;
    density: number;
    friction: number;
    restitution: number;
    points: number;
    isStatic?: boolean;
  }
> = {
  wood: { hp: 58, density: 0.0018, friction: 0.78, restitution: 0.08, points: 500 },
  ice: { hp: 32, density: 0.0014, friction: 0.35, restitution: 0.12, points: 450 },
  stone: { hp: 115, density: 0.0034, friction: 0.85, restitution: 0.05, points: 800 },
  tnt: { hp: 18, density: 0.0018, friction: 0.75, restitution: 0.08, points: 1000 },
  boulder: { hp: 220, density: 0.005, friction: 0.6, restitution: 0.2, points: 900 },
  egg: { hp: 9999, density: 0.0015, friction: 0.7, restitution: 0.1, points: 2500 },
  steel: {
    hp: 99999,
    density: 0.01,
    friction: 0.6,
    restitution: 0.25,
    points: 0,
    isStatic: true,
  },
  bumper: {
    hp: 99999,
    density: 0.01,
    friction: 0.1,
    restitution: 1.08,
    points: 0,
    isStatic: true,
  },
  balloon: {
    hp: 12,
    density: 0.001,
    friction: 0.35,
    restitution: 0.42,
    points: 600,
    isStatic: true,
  },
  spike: {
    hp: 105,
    density: 0.0044,
    friction: 0.95,
    restitution: 0.04,
    points: 750,
  },
  windmill: {
    hp: 99999,
    density: 0.01,
    friction: 0.25,
    restitution: 0.55,
    points: 0,
    isStatic: true,
  },
  magma: {
    hp: 34,
    density: 0.0026,
    friction: 0.8,
    restitution: 0.08,
    points: 950,
  },
};

const PIG_CONFIG: Record<PigType, { radius: number; hp: number; points: number }> = {
  minion: { radius: 20, hp: 24, points: 5000 },
  helmet: { radius: 22, hp: 46, points: 6500 },
  corporal: { radius: 25, hp: 66, points: 8000 },
  king: { radius: 34, hp: 115, points: 15000 },
};

export const GameCanvas: React.FC<GameCanvasProps> = ({
  level,
  isPaused,
  isRotatedLandscape = false,
  inspectTarget,
  swapSignal,
  swapQueueSignal,
  onInspectReset,
  onHudUpdate,
  onLevelWin,
  onLevelFail,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;

  const rotatedRef = useRef(isRotatedLandscape);
  rotatedRef.current = isRotatedLandscape;

  const inspectRef = useRef(inspectTarget);
  inspectRef.current = inspectTarget;

  const swapHandlerRef = useRef<((type: BirdType) => void) | null>(null);
  const swapQueueHandlerRef = useRef<((idx: number) => void) | null>(null);

  const callbacksRef = useRef({
    onHudUpdate,
    onLevelWin,
    onLevelFail,
    onInspectReset,
  });
  callbacksRef.current = { onHudUpdate, onLevelWin, onLevelFail, onInspectReset };

  useEffect(() => {
    if (swapSignal && swapHandlerRef.current) {
      swapHandlerRef.current(swapSignal.type);
    }
  }, [swapSignal]);

  useEffect(() => {
    if (swapQueueSignal && swapQueueHandlerRef.current) {
      swapQueueHandlerRef.current(swapQueueSignal.index);
    }
  }, [swapQueueSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Load island matte-painting backdrop image
    const backdropImg = new Image();
    backdropImg.src = img_island_sky_backdrop_1797581732236;

    // Initialize Matter.js Engine
    const engine = Matter.Engine.create({
      positionIterations: 8,
      velocityIterations: 6,
    });
    engine.gravity.y = 1.0;

    // World bounds
    const ground = Matter.Bodies.rectangle(
      WORLD_WIDTH / 2,
      WORLD_GROUND_Y + 60,
      WORLD_WIDTH + 900,
      120,
      {
        isStatic: true,
        friction: 0.9,
        restitution: 0.15,
        label: 'ground',
      }
    );
    const leftWall = Matter.Bodies.rectangle(-180, WORLD_HEIGHT / 2, 120, WORLD_HEIGHT * 2, {
      isStatic: true,
      label: 'wall',
    });
    const rightWall = Matter.Bodies.rectangle(
      WORLD_WIDTH + 160,
      WORLD_HEIGHT / 2,
      120,
      WORLD_HEIGHT * 2,
      {
        isStatic: true,
        label: 'wall',
      }
    );
    Matter.World.add(engine.world, [ground, leftWall, rightWall]);

    // Game entities
    const blocks: EntityBlock[] = [];
    const pigs: EntityPig[] = [];
    const activeBirds: EntityBird[] = [];
    const eggBombs: EntityEggBomb[] = [];
    const particles: Particle[] = [];
    const shockwaves: Shockwave[] = [];
    const floatingScores: FloatingScore[] = [];
    const liftedBubbles: Array<{ body: Matter.Body; radius: number; expiresAt: number }> = [];

    // Spawn level blocks (omitting unchanged lines up to Bird queue state)

    // Spawn level blocks
    for (const b of level.blocks) {
      const cfg = MATERIAL_CONFIG[b.material];
      const commonOpts: Matter.IChamferableBodyDefinition = {
        isStatic: Boolean(cfg.isStatic),
        density: cfg.density,
        friction: cfg.friction,
        frictionStatic: 1.0,
        restitution: cfg.restitution,
        slop: 0.01,
        angle: b.angle ?? 0,
      };
      const body = (
        b.shape === 'circle'
          ? Matter.Bodies.circle(b.x, b.y, b.w / 2, commonOpts)
          : Matter.Bodies.rectangle(b.x, b.y, b.w, b.h, commonOpts)
      ) as TaggedBody;

      const entity: EntityBlock = {
        kind: 'block',
        body,
        w: b.w,
        h: b.h,
        material: b.material,
        shape: b.shape ?? 'rect',
        hp: cfg.hp,
        maxHp: cfg.hp,
      };
      body.gameEntity = entity;
      blocks.push(entity);
      Matter.World.add(engine.world, body);
    }

    // Spawn level pigs
    for (const p of level.pigs) {
      const cfg = PIG_CONFIG[p.type];
      const body = Matter.Bodies.circle(p.x, p.y, cfg.radius, {
        density: 0.0022,
        friction: 0.65,
        restitution: 0.22,
        slop: 0.01,
      }) as TaggedBody;
      const entity: EntityPig = {
        kind: 'pig',
        body,
        radius: cfg.radius,
        type: p.type,
        hp: cfg.hp,
        maxHp: cfg.hp,
      };
      body.gameEntity = entity;
      pigs.push(entity);
      Matter.World.add(engine.world, body);
    }

    // Bird queue state
    const birdQueue: BirdType[] = [...level.birds];
    let loadedBirdType: BirdType | null = birdQueue.shift() ?? null;
    let isAiming = false;
    let pouchX = SLING_X;
    let pouchY = SLING_Y;

    let score = 0;
    let roundFinished = false;
    let winPendingAt: number | null = null;
    let flightStartedAt: number | null = null;
    let settleTimer = 0;
    const spawnGraceUntil = performance.now() + 550;

    // Camera & Screen Shake
    let cameraX = 480; // start glancing at fortress then glide to sling
    let userPanOffset: number | null = null;
    let isPanning = false;
    let panStartLocalX = 0;
    let panStartCameraX = 0;
    let shakeIntensity = 0;
    let introTimer = 1.1; // seconds before auto-panning back to slingshot

    const emitHud = () => {
      const mainBird = activeBirds[0];
      const canTrigger =
        Boolean(mainBird && !mainBird.abilityUsed && !mainBird.hasCollided) ||
        Boolean(
          mainBird &&
            (mainBird.type === 'bomb' || mainBird.type === 'bubbles') &&
            !mainBird.abilityUsed
        );
      callbacksRef.current.onHudUpdate({
        score,
        pigsRemaining: pigs.length,
        totalPigs: level.pigs.length,
        activeBird: loadedBirdType ?? mainBird?.type ?? null,
        queuedBirds: [...birdQueue],
        canTriggerAbility: canTrigger,
        birdInFlight: activeBirds.length > 0,
        canSwapBird: Boolean(loadedBirdType && activeBirds.length === 0 && !isAiming),
      });
    };
    swapHandlerRef.current = (newType: BirdType) => {
      if (loadedBirdType && activeBirds.length === 0 && !roundFinished) {
        loadedBirdType = newType;
        spawnDebris(SLING_X, SLING_Y, 'feather', BIRD_CATALOG[newType].color, 6, 3.5);
        emitHud();
      }
    };
    const swapQueuedBirdAt = (queueIdx: number) => {
      if (
        !loadedBirdType ||
        activeBirds.length > 0 ||
        roundFinished ||
        queueIdx < 0 ||
        queueIdx >= birdQueue.length
      ) {
        return;
      }
      const nextBird = birdQueue[queueIdx];
      birdQueue[queueIdx] = loadedBirdType;
      loadedBirdType = nextBird;
      soundFX.playClick();
      const qx = SLING_X - 75 - queueIdx * 48;
      const qy = WORLD_GROUND_Y - BIRD_CATALOG[birdQueue[queueIdx]].radius;
      spawnDebris(qx, qy, 'feather', BIRD_CATALOG[birdQueue[queueIdx]].color, 5, 3);
      spawnDebris(SLING_X, SLING_Y, 'feather', BIRD_CATALOG[loadedBirdType].color, 6, 3.5);
      emitHud();
    };
    swapQueueHandlerRef.current = swapQueuedBirdAt;
    emitHud();

    const addScore = (pts: number, x: number, y: number, color = '#FEF08A') => {
      score += pts;
      floatingScores.push({
        x,
        y: y - 16,
        text: `+${pts.toLocaleString()}`,
        color,
        life: 1.0,
        maxLife: 1.0,
      });
    };

    const spawnDebris = (
      x: number,
      y: number,
      kind: Particle['kind'],
      color: string,
      count: number,
      speed = 5
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.3 + Math.random() * 0.9) * speed;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.5,
          size: kind === 'smoke' ? 10 + Math.random() * 14 : 4 + Math.random() * 6,
          color,
          alpha: 1,
          life: 0.55 + Math.random() * 0.5,
          maxLife: 1.0,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.3,
          kind,
        });
      }
    };

    const removeBlock = (block: EntityBlock) => {
      const idx = blocks.indexOf(block);
      if (idx === -1) return;
      blocks.splice(idx, 1);
      Matter.World.remove(engine.world, block.body);

      const { x, y } = block.body.position;
      if (block.material === 'tnt') {
        triggerExplosion(x, y, 200, 0.11);
      } else if (block.material === 'magma') {
        triggerExplosion(x, y, 145, 0.078);
      } else if (block.material === 'balloon') {
        soundFX.playPigPop(false);
        spawnDebris(x, y, 'spark', '#EC4899', 14, 6);
        addScore(MATERIAL_CONFIG.balloon.points, x, y, '#F9A8D4');
      } else {
        soundFX.playDestroy(block.material);
        const color =
          block.material === 'ice'
            ? '#7DD3FC'
            : block.material === 'stone' ||
                block.material === 'boulder' ||
                block.material === 'spike'
              ? '#94A3B8'
              : '#F59E0B';
        const kind: Particle['kind'] =
          block.material === 'ice'
            ? 'ice'
            : block.material === 'stone' || block.material === 'spike'
              ? 'stone'
              : 'wood';
        spawnDebris(x, y, kind, color, 10, 5.5);
        addScore(MATERIAL_CONFIG[block.material].points, x, y, '#FDE68A');
      }
    };

    const removePig = (pig: EntityPig) => {
      const idx = pigs.indexOf(pig);
      if (idx === -1) return;
      pigs.splice(idx, 1);
      Matter.World.remove(engine.world, pig.body);
      const { x, y } = pig.body.position;

      soundFX.playPigPop(pig.type === 'king');
      spawnDebris(x, y, 'smoke', '#E2E8F0', 12, 4);
      spawnDebris(x, y, 'spark', '#A3E635', 8, 5);
      addScore(PIG_CONFIG[pig.type].points, x, y, '#86EFAC');
      emitHud();
    };

    const triggerExplosion = (cx: number, cy: number, radius: number, maxForce: number) => {
      soundFX.playExplosion();
      shakeIntensity = Math.max(shakeIntensity, 16);
      shockwaves.push({
        x: cx,
        y: cy,
        radius: 14,
        maxRadius: radius,
        color: '#FB923C',
        life: 0.45,
        maxLife: 0.45,
      });
      spawnDebris(cx, cy, 'smoke', '#475569', 16, 6);
      spawnDebris(cx, cy, 'spark', '#F97316', 18, 9);

      // Copy arrays because explosions can destroy blocks/pigs immediately
      const blockSnapshot = [...blocks];
      for (const b of blockSnapshot) {
        if (
          b.material === 'egg' ||
          b.material === 'steel' ||
          b.material === 'bumper' ||
          b.material === 'windmill'
        ) {
          continue;
        }
        const dx = b.body.position.x - cx;
        const dy = b.body.position.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < radius && dist > 0.01) {
          const falloff = 1 - dist / radius;
          const forceMag = maxForce * falloff * b.body.mass;
          Matter.Body.applyForce(b.body, b.body.position, {
            x: (dx / dist) * forceMag,
            y: (dy / dist) * forceMag - forceMag * 0.25,
          });
          b.hp -= 125 * falloff;
          if (b.hp <= 0) {
            removeBlock(b);
          }
        }
      }

      const pigSnapshot = [...pigs];
      for (const p of pigSnapshot) {
        const dx = p.body.position.x - cx;
        const dy = p.body.position.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < radius) {
          const falloff = 1 - dist / radius;
          p.hp -= 130 * falloff;
          if (dist > 0.01) {
            const forceMag = maxForce * falloff * p.body.mass * 0.85;
            Matter.Body.applyForce(p.body, p.body.position, {
              x: (dx / dist) * forceMag,
              y: (dy / dist) * forceMag - forceMag * 0.25,
            });
          }
          if (p.hp <= 0) {
            removePig(p);
          }
        }
      }
    };

    // Collision damage handler
    Matter.Events.on(engine, 'collisionStart', (event) => {
      if (performance.now() < spawnGraceUntil) return;

      for (const pair of event.pairs) {
        const bodyA = pair.bodyA as TaggedBody;
        const bodyB = pair.bodyB as TaggedBody;
        const entA = bodyA.gameEntity;
        const entB = bodyB.gameEntity;

        // Egg bomb detonates on first touch!
        if (entA?.kind === 'eggBomb' || entB?.kind === 'eggBomb') {
          const egg = (entA?.kind === 'eggBomb' ? entA : entB) as EntityEggBomb;
          const idx = eggBombs.indexOf(egg);
          if (idx !== -1) {
            eggBombs.splice(idx, 1);
            Matter.World.remove(engine.world, egg.body);
            triggerExplosion(egg.body.position.x, egg.body.position.y, 185, 0.095);
          }
          continue;
        }

        const relVx = bodyA.velocity.x - bodyB.velocity.x;
        const relVy = bodyA.velocity.y - bodyB.velocity.y;
        const relSpeed = Math.hypot(relVx, relVy);
        if (relSpeed < 2.2) continue;

        const applyCollisionToEntity = (
          target: EntityBlock | EntityPig | EntityBird | undefined,
          other: EntityBlock | EntityPig | EntityBird | undefined,
          otherBody: Matter.Body
        ) => {
          if (!target) return;

          if (target.kind === 'bird') {
            if (!target.hasCollided) {
              target.hasCollided = true;
              spawnDebris(
                target.body.position.x,
                target.body.position.y,
                'feather',
                BIRD_CATALOG[target.type].color,
                6,
                4
              );
              emitHud();
            }
            if (
              other?.kind === 'block' &&
              other.material === 'spike' &&
              target.type !== 'terence' &&
              target.type !== 'mighty'
            ) {
              Matter.Body.setVelocity(target.body, {
                x: target.body.velocity.x * 0.42,
                y: target.body.velocity.y * 0.45,
              });
            }
            return;
          }

          if (
            target.kind === 'block' &&
            (target.material === 'egg' ||
              target.material === 'steel' ||
              target.material === 'bumper' ||
              target.material === 'windmill')
          ) {
            if (target.material === 'bumper') {
              soundFX.playImpact('ice', relSpeed * 1.1);
              spawnDebris(
                target.body.position.x,
                target.body.position.y,
                'spark',
                '#FACC15',
                6,
                5
              );
            } else if (
              (target.material === 'steel' || target.material === 'windmill') &&
              relSpeed > 4.2
            ) {
              soundFX.playImpact('stone', relSpeed);
            }
            return;
          }

          if (target.kind === 'block' && target.material === 'balloon') {
            removeBlock(target);
            return;
          }

          const massFactor = otherBody.isStatic
            ? 1.0
            : Math.min(2.4, Math.max(0.55, otherBody.mass / 3.5));

          let multiplier = 1.0;
          if (other?.kind === 'bird' && target.kind === 'block') {
            if (other.type === 'chuck' && target.material === 'wood') multiplier = 2.4;
            if (other.type === 'blues' && target.material === 'ice') multiplier = 2.8;
            if (
              (other.type === 'bomb' || other.type === 'terence') &&
              (target.material === 'stone' || target.material === 'spike')
            ) {
              multiplier = 2.2;
            }
            if (other.type === 'terence') multiplier *= 1.5;
          }

          const dmg = (relSpeed - 1.8) * 5.2 * massFactor * multiplier;
          if (dmg <= 1.2) return;

          if (target.kind === 'block') {
            target.hp -= dmg;
            if (relSpeed > 5) {
              soundFX.playImpact(target.material, relSpeed);
            }
            if (target.hp <= 0) {
              removeBlock(target);
            }
          } else if (target.kind === 'pig') {
            target.hp -= dmg * 1.15;
            if (target.hp <= 0) {
              removePig(target);
            }
          }
        };

        applyCollisionToEntity(entA, entB, bodyB);
        applyCollisionToEntity(entB, entA, bodyA);
      }
    });

    // Special Ability Trigger
    const activateSpecialAbility = () => {
      if (roundFinished || pausedRef.current) return;
      const bird = activeBirds[0];
      if (!bird || bird.abilityUsed) return;
      if (
        bird.hasCollided &&
        bird.type !== 'bomb' &&
        bird.type !== 'bubbles'
      ) {
        return;
      }

      bird.abilityUsed = true;
      soundFX.playAbility(bird.type);
      const { x, y } = bird.body.position;
      const { x: vx, y: vy } = bird.body.velocity;

      if (bird.type === 'red') {
        shockwaves.push({
          x,
          y,
          radius: 20,
          maxRadius: 170,
          color: '#EF4444',
          life: 0.35,
          maxLife: 0.35,
        });
        for (const b of [...blocks]) {
          if (b.material === 'egg' || b.material === 'steel' || b.material === 'bumper') continue;
          const dx = b.body.position.x - x;
          const dy = b.body.position.y - y;
          const d = Math.hypot(dx, dy);
          if (d < 170 && d > 0.1) {
            const f = (1 - d / 170) * 0.08 * b.body.mass;
            Matter.Body.applyForce(b.body, b.body.position, {
              x: (dx / d) * f,
              y: (dy / d) * f,
            });
            b.hp -= (1 - d / 170) * 32;
            if (b.hp <= 0) removeBlock(b);
          }
        }
        for (const p of [...pigs]) {
          const dx = p.body.position.x - x;
          const dy = p.body.position.y - y;
          const d = Math.hypot(dx, dy);
          if (d < 170) {
            p.hp -= (1 - d / 170) * 26;
            if (p.hp <= 0) removePig(p);
          }
        }
      } else if (bird.type === 'chuck') {
        const speed = Math.hypot(vx, vy);
        const nx = speed > 0.1 ? vx / speed : 1;
        const ny = speed > 0.1 ? vy / speed : 0;
        Matter.Body.setVelocity(bird.body, {
          x: nx * Math.max(24, speed * 1.9),
          y: ny * Math.max(12, speed * 1.5),
        });
        spawnDebris(x, y, 'feather', '#FACC15', 10, 4);
      } else if (bird.type === 'bomb') {
        triggerExplosion(x, y, 240, 0.14);
        Matter.World.remove(engine.world, bird.body);
        const idx = activeBirds.indexOf(bird);
        if (idx !== -1) activeBirds.splice(idx, 1);
      } else if (bird.type === 'matilda') {
        const eggBody = Matter.Bodies.circle(x, y + 26, 14, {
          density: 0.005,
          restitution: 0.1,
        }) as TaggedBody;
        const eggEnt: EntityEggBomb = { kind: 'eggBomb', body: eggBody };
        eggBody.gameEntity = eggEnt;
        eggBombs.push(eggEnt);
        Matter.World.add(engine.world, eggBody);
        Matter.Body.setVelocity(eggBody, { x: vx * 0.15, y: 14 });
        Matter.Body.setVelocity(bird.body, { x: vx * 1.15, y: -12 });
        spawnDebris(x, y, 'feather', '#FFFFFF', 8, 4);
      } else if (bird.type === 'blues') {
        const speed = Math.hypot(vx, vy);
        const baseAngle = Math.atan2(vy, vx);
        const offsets = [-0.24, 0.24];
        for (const off of offsets) {
          const cloneBody = Matter.Bodies.circle(x, y + off * 45, bird.radius, {
            density: BIRD_CATALOG.blues.density,
            restitution: 0.35,
            friction: 0.5,
          }) as TaggedBody;
          const cloneEnt: EntityBird = {
            kind: 'bird',
            body: cloneBody,
            radius: bird.radius,
            type: 'blues',
            abilityUsed: true,
            hasCollided: false,
            spawnedAt: performance.now(),
          };
          cloneBody.gameEntity = cloneEnt;
          activeBirds.push(cloneEnt);
          Matter.World.add(engine.world, cloneBody);
          Matter.Body.setVelocity(cloneBody, {
            x: Math.cos(baseAngle + off) * speed * 1.05,
            y: Math.sin(baseAngle + off) * speed * 1.05,
          });
        }
        spawnDebris(x, y, 'feather', '#38BDF8', 10, 4);
      } else if (bird.type === 'terence') {
        Matter.Body.setVelocity(bird.body, { x: vx * 1.2, y: vy + 6 });
        shockwaves.push({
          x,
          y,
          radius: 18,
          maxRadius: 110,
          color: '#991B1B',
          life: 0.28,
          maxLife: 0.28,
        });
      } else if (bird.type === 'hal') {
        // Boomerang spin backward with heavy torque
        const backSpeed = Math.max(21, Math.abs(vx) * 1.45);
        Matter.Body.setVelocity(bird.body, {
          x: -backSpeed,
          y: Math.min(vy, -3.5),
        });
        Matter.Body.setAngularVelocity(bird.body, -0.35);
        spawnDebris(x, y, 'feather', '#16A34A', 12, 4.5);
      } else if (bird.type === 'bubbles') {
        // Inflate 3x and push nearby structures outward
        Matter.Body.scale(bird.body, 3.0, 3.0);
        bird.radius = bird.radius * 3.0;
        shakeIntensity = Math.max(shakeIntensity, 8);
        shockwaves.push({
          x,
          y,
          radius: 20,
          maxRadius: 155,
          color: '#F97316',
          life: 0.32,
          maxLife: 0.32,
        });
        for (const b of [...blocks]) {
          if (
            b.material === 'egg' ||
            b.material === 'steel' ||
            b.material === 'bumper' ||
            b.material === 'windmill'
          ) {
            continue;
          }
          const dx = b.body.position.x - x;
          const dy = b.body.position.y - y;
          const d = Math.hypot(dx, dy);
          if (d < 165 && d > 0.1) {
            const f = (1 - d / 165) * 0.095 * b.body.mass;
            Matter.Body.applyForce(b.body, b.body.position, {
              x: (dx / d) * f,
              y: (dy / d) * f - f * 0.25,
            });
            b.hp -= (1 - d / 165) * 42;
            if (b.hp <= 0) removeBlock(b);
          }
        }
        for (const p of [...pigs]) {
          const dx = p.body.position.x - x;
          const dy = p.body.position.y - y;
          const d = Math.hypot(dx, dy);
          if (d < 165) {
            p.hp -= (1 - d / 165) * 40;
            if (p.hp <= 0) removePig(p);
          }
        }
      } else if (bird.type === 'stella') {
        // Trap up to 6 nearby destructible blocks & pigs in lifting bubbles
        const expiresAt = performance.now() + 1150;
        shockwaves.push({
          x,
          y,
          radius: 20,
          maxRadius: 175,
          color: '#EC4899',
          life: 0.35,
          maxLife: 0.35,
        });
        const candidates: Array<{ body: Matter.Body; radius: number; dist: number }> = [];
        for (const b of blocks) {
          if (
            b.material === 'egg' ||
            b.material === 'steel' ||
            b.material === 'bumper' ||
            b.material === 'windmill'
          ) {
            continue;
          }
          const d = Math.hypot(b.body.position.x - x, b.body.position.y - y);
          if (d < 185) candidates.push({ body: b.body, radius: Math.max(b.w, b.h) * 0.65, dist: d });
        }
        for (const p of pigs) {
          const d = Math.hypot(p.body.position.x - x, p.body.position.y - y);
          if (d < 185) candidates.push({ body: p.body, radius: p.radius * 1.45, dist: d });
        }
        candidates.sort((a, b) => a.dist - b.dist);
        for (const item of candidates.slice(0, 6)) {
          Matter.Body.setVelocity(item.body, { x: item.body.velocity.x * 0.3, y: -3.5 });
          liftedBubbles.push({ body: item.body, radius: item.radius, expiresAt });
        }
        spawnDebris(x, y, 'feather', '#EC4899', 10, 4);
      } else if (bird.type === 'silver') {
        // Loop and slam straight down!
        Matter.Body.setVelocity(bird.body, {
          x: vx * 0.2,
          y: 25,
        });
        Matter.Body.setAngularVelocity(bird.body, 0.45);
        shockwaves.push({
          x,
          y,
          radius: 14,
          maxRadius: 95,
          color: '#CBD5E1',
          life: 0.25,
          maxLife: 0.25,
        });
        spawnDebris(x, y, 'feather', '#CBD5E1', 10, 4);
      } else if (bird.type === 'mighty') {
        // Supersonic dive + wide tectonic shockwave
        Matter.Body.setVelocity(bird.body, {
          x: vx * 1.35,
          y: Math.max(vy + 9, 14),
        });
        shakeIntensity = Math.max(shakeIntensity, 14);
        shockwaves.push({
          x,
          y,
          radius: 24,
          maxRadius: 230,
          color: '#FBBF24',
          life: 0.42,
          maxLife: 0.42,
        });
        for (const b of [...blocks]) {
          if (
            b.material === 'egg' ||
            b.material === 'steel' ||
            b.material === 'bumper' ||
            b.material === 'windmill'
          ) {
            continue;
          }
          const dx = b.body.position.x - x;
          const dy = b.body.position.y - y;
          const d = Math.hypot(dx, dy);
          if (d < 230 && d > 0.1) {
            const f = (1 - d / 230) * 0.11 * b.body.mass;
            Matter.Body.applyForce(b.body, b.body.position, {
              x: (dx / d) * f,
              y: (dy / d) * f - f * 0.2,
            });
            b.hp -= (1 - d / 230) * 75;
            if (b.hp <= 0) removeBlock(b);
          }
        }
        for (const p of [...pigs]) {
          const dx = p.body.position.x - x;
          const dy = p.body.position.y - y;
          const d = Math.hypot(dx, dy);
          if (d < 230) {
            p.hp -= (1 - d / 230) * 70;
            if (p.hp <= 0) removePig(p);
          }
        }
      }
      emitHud();
    };

    // Coordinate conversion helpers (desktop & Android mobile portrait/landscape)
    const getWorldMetrics = () => {
      const rect = canvas.getBoundingClientRect();
      const layoutW = canvas.clientWidth || rect.width;
      const layoutH = canvas.clientHeight || rect.height;
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.max(300, Math.floor(layoutW * dpr));
      const targetH = Math.max(200, Math.floor(layoutH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      // Ensure at least 740 world units horizontally on narrow screens
      const scale = Math.min(canvas.height / WORLD_HEIGHT, canvas.width / 740);
      const viewWorldWidth = canvas.width / scale;
      const viewWorldHeight = canvas.height / scale;
      const offsetY = Math.max(0, (viewWorldHeight - WORLD_HEIGHT) * 0.56);
      const maxCamX = Math.max(0, WORLD_WIDTH - viewWorldWidth);
      return { rect, dpr, scale, offsetY, viewWorldWidth, maxCamX };
    };

    const getLocalPointer = (clientX: number, clientY: number, rect: DOMRect) => {
      if (rotatedRef.current) {
        // Container is rotated +90deg clockwise (origin top-left, left: 100vw)
        return {
          localX: clientY - rect.top,
          localY: rect.right - clientX,
        };
      }
      return {
        localX: clientX - rect.left,
        localY: clientY - rect.top,
      };
    };

    const clientToWorld = (clientX: number, clientY: number) => {
      const { rect, dpr, scale, offsetY } = getWorldMetrics();
      const { localX, localY } = getLocalPointer(clientX, clientY, rect);
      const canvasX = localX * dpr;
      const canvasY = localY * dpr;
      return {
        x: canvasX / scale + cameraX,
        y: canvasY / scale - offsetY,
      };
    };

    // Pointer input handlers
    const onPointerDown = (e: PointerEvent) => {
      if (roundFinished || pausedRef.current) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = clientToWorld(e.clientX, e.clientY);

      // Check if user tapped a waiting queued bird behind the slingshot to swap order!
      if (loadedBirdType && activeBirds.length === 0) {
        for (let idx = 0; idx < birdQueue.length; idx++) {
          const bType = birdQueue[idx];
          const meta = BIRD_CATALOG[bType];
          const qx = SLING_X - 75 - idx * 48;
          const qy = WORLD_GROUND_Y - meta.radius;
          if (Math.hypot(pt.x - qx, pt.y - qy) < 42) {
            swapQueuedBirdAt(idx);
            return;
          }
        }
      }

      // If a bird is loaded and click/touch is near slingshot pouch, start aiming
      if (loadedBirdType && activeBirds.length === 0) {
        const distToSling = Math.hypot(pt.x - SLING_X, pt.y - SLING_Y);
        if (distToSling < 145) {
          isAiming = true;
          userPanOffset = null;
          callbacksRef.current.onInspectReset();
          updatePull(pt.x, pt.y);
          return;
        }
      }

      // If bird is in flight and hasn't used special ability, activate it!
      if (activeBirds.length > 0) {
        const mainBird = activeBirds[0];
        if (
          !mainBird.abilityUsed &&
          (!mainBird.hasCollided ||
            mainBird.type === 'bomb' ||
            mainBird.type === 'bubbles')
        ) {
          activateSpecialAbility();
          return;
        }
      }

      // Otherwise pan camera horizontally
      isPanning = true;
      const rect = canvas.getBoundingClientRect();
      panStartLocalX = getLocalPointer(e.clientX, e.clientY, rect).localX;
      panStartCameraX = cameraX;
    };

    const updatePull = (wx: number, wy: number) => {
      let dx = wx - SLING_X;
      let dy = wy - SLING_Y;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_PULL) {
        dx = (dx / dist) * MAX_PULL;
        dy = (dy / dist) * MAX_PULL;
      }
      // Prevent pulling below ground
      if (SLING_Y + dy > WORLD_GROUND_Y - 26) {
        dy = WORLD_GROUND_Y - 26 - SLING_Y;
      }
      pouchX = SLING_X + dx;
      pouchY = SLING_Y + dy;
      soundFX.playStretch(Math.min(1, dist / MAX_PULL));
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isAiming) {
        const pt = clientToWorld(e.clientX, e.clientY);
        updatePull(pt.x, pt.y);
      } else if (isPanning) {
        const { rect, dpr, scale, maxCamX } = getWorldMetrics();
        const { localX } = getLocalPointer(e.clientX, e.clientY, rect);
        const deltaLocal = localX - panStartLocalX;
        const deltaWorld = (deltaLocal * dpr) / scale;
        userPanOffset = Math.max(0, Math.min(maxCamX, panStartCameraX - deltaWorld));
        cameraX = userPanOffset;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      if (isAiming && loadedBirdType) {
        isAiming = false;
        const pullDist = Math.hypot(SLING_X - pouchX, SLING_Y - pouchY);
        if (pullDist > 20) {
          // Launch bird!
          const meta = BIRD_CATALOG[loadedBirdType];
          const body = Matter.Bodies.circle(pouchX, pouchY, meta.radius, {
            density: meta.density,
            restitution: 0.36,
            friction: 0.55,
            frictionAir: 0.0018,
          }) as TaggedBody;

          const birdEnt: EntityBird = {
            kind: 'bird',
            body,
            radius: meta.radius,
            type: loadedBirdType,
            abilityUsed: false,
            hasCollided: false,
            spawnedAt: performance.now(),
          };
          body.gameEntity = birdEnt;
          activeBirds.push(birdEnt);
          Matter.World.add(engine.world, body);

          const vx = (SLING_X - pouchX) * LAUNCH_POWER;
          const vy = (SLING_Y - pouchY) * LAUNCH_POWER;
          Matter.Body.setVelocity(body, { x: vx, y: vy });

          soundFX.playLaunch(loadedBirdType);
          loadedBirdType = null;
          flightStartedAt = performance.now();
          settleTimer = 0;
          emitHud();
        }
        pouchX = SLING_X;
        pouchY = SLING_Y;
      }
      isPanning = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        activateSpecialAbility();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    // Main animation loop
    let rafId = 0;
    let lastTime = performance.now();
    const fixedDt = 1000 / 60;
    let accumulator = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dtMs = Math.min(48, now - lastTime);
      const dtSec = dtMs / 1000;
      lastTime = now;

      const { scale, offsetY, viewWorldWidth, maxCamX } = getWorldMetrics();

      if (!pausedRef.current) {
        if (introTimer > 0) introTimer = Math.max(0, introTimer - dtSec);

        // Apply Stella bubble buoyancy before physics step
        for (let i = liftedBubbles.length - 1; i >= 0; i--) {
          const lb = liftedBubbles[i];
          if (now >= lb.expiresAt) {
            spawnDebris(lb.body.position.x, lb.body.position.y, 'spark', '#F472B6', 6, 4);
            liftedBubbles.splice(i, 1);
          } else {
            Matter.Body.applyForce(lb.body, lb.body.position, {
              x: 0,
              y: -0.00145 * lb.body.mass,
            });
          }
        }

        // Physics substeps
        accumulator += dtMs;
        while (accumulator >= fixedDt) {
          for (const b of blocks) {
            if (b.material === 'windmill') {
              Matter.Body.rotate(b.body, 0.024);
              Matter.Body.setAngularVelocity(b.body, 0.024);
            }
          }
          Matter.Engine.update(engine, fixedDt);
          accumulator -= fixedDt;
        }

        // Remove out-of-bounds blocks or pigs
        for (const p of [...pigs]) {
          if (p.body.position.x > WORLD_WIDTH + 60 || p.body.position.y > WORLD_GROUND_Y + 80) {
            removePig(p);
          }
        }
        for (const b of [...blocks]) {
          if (b.body.position.x > WORLD_WIDTH + 80 || b.body.position.y > WORLD_GROUND_Y + 80) {
            removeBlock(b);
          }
        }

        // Update particles
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx;
          pt.y += pt.vy;
          if (pt.kind !== 'smoke') pt.vy += 0.16;
          pt.rotation += pt.vRot;
          pt.life -= dtSec;
          if (pt.life <= 0) particles.splice(i, 1);
        }

        for (let i = shockwaves.length - 1; i >= 0; i--) {
          shockwaves[i].life -= dtSec;
          if (shockwaves[i].life <= 0) shockwaves.splice(i, 1);
        }

        for (let i = floatingScores.length - 1; i >= 0; i--) {
          const fs = floatingScores[i];
          fs.y -= 32 * dtSec;
          fs.life -= dtSec;
          if (fs.life <= 0) floatingScores.splice(i, 1);
        }

        // Check win / turn progression
        if (!roundFinished) {
          if (pigs.length === 0) {
            if (winPendingAt === null) {
              winPendingAt = now + 950;
            } else if (now >= winPendingAt) {
              roundFinished = true;
              const remainingCount = birdQueue.length + (loadedBirdType ? 1 : 0);
              const bonus = remainingCount * 10000;
              if (bonus > 0) {
                score += bonus;
                floatingScores.push({
                  x: SLING_X + 120,
                  y: SLING_Y - 120,
                  text: `FLOCK BONUS +${bonus.toLocaleString()}`,
                  color: '#FBBF24',
                  life: 2.0,
                  maxLife: 2.0,
                });
              }
              soundFX.playWin();
              emitHud();
              callbacksRef.current.onLevelWin(score, remainingCount);
            }
          } else if (activeBirds.length > 0 && !loadedBirdType) {
            // Check if all active birds & blocks have settled or flight timed out
            const maxBirdSpeed = activeBirds.reduce(
              (m, b) => Math.max(m, b.body.speed),
              0
            );
            const flightElapsed = flightStartedAt ? now - flightStartedAt : 0;
            if (maxBirdSpeed < 0.45 && eggBombs.length === 0) {
              settleTimer += dtSec;
            } else {
              settleTimer = 0;
            }

            if (settleTimer > 1.05 || flightElapsed > 5400) {
              // Remove spent birds from active list so next bird loads
              for (const ab of activeBirds) {
                Matter.World.remove(engine.world, ab.body);
              }
              activeBirds.length = 0;
              flightStartedAt = null;
              settleTimer = 0;
              userPanOffset = null;

              if (birdQueue.length > 0) {
                loadedBirdType = birdQueue.shift() ?? null;
                emitHud();
              } else if (pigs.length > 0) {
                roundFinished = true;
                soundFX.playLose();
                emitHud();
                callbacksRef.current.onLevelFail(score);
              }
            }
          }
        }

        // Camera target calculation
        let targetCamX = cameraX;
        if (!isPanning) {
          if (inspectRef.current === 'fortress') {
            targetCamX = maxCamX;
          } else if (userPanOffset !== null) {
            targetCamX = userPanOffset;
          } else if (introTimer > 0) {
            targetCamX = maxCamX * 0.85;
          } else if (activeBirds.length > 0) {
            const leadX = activeBirds[0].body.position.x;
            targetCamX = Math.max(0, Math.min(maxCamX, leadX - viewWorldWidth * 0.36));
          } else {
            targetCamX = 0;
          }
          cameraX += (targetCamX - cameraX) * Math.min(1, dtSec * 4.5);
        }

        shakeIntensity = Math.max(0, shakeIntensity - dtSec * 36);
      }

      // Render frame
      const shakeX = shakeIntensity > 0.2 ? (Math.random() - 0.5) * shakeIntensity : 0;
      const shakeY = shakeIntensity > 0.2 ? (Math.random() - 0.5) * shakeIntensity : 0;

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.translate(-cameraX + shakeX, offsetY + shakeY);

      const timeSec = now / 1000;
      drawEnvironment(ctx, level.theme, backdropImg, cameraX, timeSec);

      // Draw queued birds waiting behind the slingshot
      birdQueue.forEach((bType, idx) => {
        const meta = BIRD_CATALOG[bType];
        const hop = Math.abs(Math.sin(timeSec * 3.5 + idx * 1.4)) * 5;
        drawBird(
          ctx,
          {
            x: SLING_X - 75 - idx * 48,
            y: WORLD_GROUND_Y - meta.radius - hop,
            angle: 0,
            radius: meta.radius * 0.9,
            type: bType,
            abilityUsed: false,
            isFlying: false,
            inSling: false,
          },
          timeSec
        );
      });

      // Back slingshot fork + band
      drawSlingshotBack(ctx, pouchX, pouchY, Boolean(loadedBirdType));

      // Trajectory preview when pulling
      if (isAiming && loadedBirdType) {
        const pullDist = Math.hypot(SLING_X - pouchX, SLING_Y - pouchY);
        if (pullDist > 20) {
          const vx = (SLING_X - pouchX) * LAUNCH_POWER;
          const vy = (SLING_Y - pouchY) * LAUNCH_POWER;
          drawTrajectoryPreview(ctx, pouchX, pouchY, vx, vy);
        }
      }

      // Loaded bird sitting in pouch
      if (loadedBirdType) {
        const meta = BIRD_CATALOG[loadedBirdType];
        const aimAngle = isAiming
          ? Math.atan2(SLING_Y - pouchY, SLING_X - pouchX) * 0.25
          : 0;
        drawBird(
          ctx,
          {
            x: pouchX,
            y: pouchY,
            angle: aimAngle,
            radius: meta.radius,
            type: loadedBirdType,
            abilityUsed: false,
            isFlying: false,
            inSling: true,
          },
          timeSec
        );
      }

      // Front slingshot fork + band
      drawSlingshotFront(ctx, pouchX, pouchY, Boolean(loadedBirdType));

      // Destructible blocks
      for (const b of blocks) {
        const rb: RenderBlock = {
          x: b.body.position.x,
          y: b.body.position.y,
          w: b.w,
          h: b.h,
          angle: b.body.angle,
          material: b.material,
          shape: b.shape,
          hp: b.hp,
          maxHp: b.maxHp,
        };
        drawBlock(ctx, rb);
      }

      // Pigs
      const leadBirdPos = activeBirds[0]?.body.position;
      for (const p of pigs) {
        const panicking = leadBirdPos
          ? Math.hypot(p.body.position.x - leadBirdPos.x, p.body.position.y - leadBirdPos.y) <
            260
          : false;
        const rp: RenderPig = {
          x: p.body.position.x,
          y: p.body.position.y,
          angle: p.body.angle,
          radius: p.radius,
          type: p.type,
          hp: p.hp,
          maxHp: p.maxHp,
          panicking,
        };
        drawPig(ctx, rp);
      }

      // Egg bombs
      for (const eb of eggBombs) {
        const re: RenderEggBomb = {
          x: eb.body.position.x,
          y: eb.body.position.y,
          angle: eb.body.angle,
        };
        drawEggBomb(ctx, re);
      }

      // Flying birds
      for (const ab of activeBirds) {
        const rb: RenderBird = {
          x: ab.body.position.x,
          y: ab.body.position.y,
          angle: ab.body.angle,
          radius: ab.radius,
          type: ab.type,
          abilityUsed: ab.abilityUsed,
          isFlying: true,
          inSling: false,
        };
        drawBird(ctx, rb, timeSec);
      }

      // Stella lift bubbles
      if (liftedBubbles.length > 0) {
        drawLiftBubbles(
          ctx,
          liftedBubbles.map((lb) => ({
            x: lb.body.position.x,
            y: lb.body.position.y,
            radius: lb.radius,
          }))
        );
      }

      // Particles, shockwaves & floating score popups
      drawParticlesAndFX(ctx, particles, shockwaves, floatingScores);

      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      Matter.World.clear(engine.world, false);
      Matter.Engine.clear(engine);
    };
  }, [level]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block cursor-grab active:cursor-grabbing select-none touch-none"
      aria-label={`Game canvas for ${level.name}`}
    />
  );
};
