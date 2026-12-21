import { FightingEngine } from './engine';
import { ARENA_HEIGHT, ARENA_WIDTH, GROUND_Y, STAGE_LIST, STAGES } from './roster';
import {
  Afterimage,
  AttackMoveId,
  FighterAction,
  FighterState,
  Particle,
  Projectile,
  SlashArc,
  StageId,
} from './types';

interface PoseJoints {
  hipX: number;
  hipY: number;
  torsoAngle: number;
  headTilt: number;
  lShoulderAngle: number;
  lElbowAngle: number;
  rShoulderAngle: number;
  rElbowAngle: number;
  lHipAngle: number;
  lKneeAngle: number;
  rHipAngle: number;
  rKneeAngle: number;
  bodyLeanY: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

function easeInCubic(t: number): number {
  const k = clamp01(t);
  return k * k * k;
}

function easeInOutQuad(t: number): number {
  const k = clamp01(t);
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

function lerpPose(a: PoseJoints, b: PoseJoints, t: number): PoseJoints {
  const k = clamp01(t);
  return {
    hipX: lerp(a.hipX, b.hipX, k),
    hipY: lerp(a.hipY, b.hipY, k),
    torsoAngle: lerp(a.torsoAngle, b.torsoAngle, k),
    headTilt: lerp(a.headTilt, b.headTilt, k),
    lShoulderAngle: lerp(a.lShoulderAngle, b.lShoulderAngle, k),
    lElbowAngle: lerp(a.lElbowAngle, b.lElbowAngle, k),
    rShoulderAngle: lerp(a.rShoulderAngle, b.rShoulderAngle, k),
    rElbowAngle: lerp(a.rElbowAngle, b.rElbowAngle, k),
    lHipAngle: lerp(a.lHipAngle, b.lHipAngle, k),
    lKneeAngle: lerp(a.lKneeAngle, b.lKneeAngle, k),
    rHipAngle: lerp(a.rHipAngle, b.rHipAngle, k),
    rKneeAngle: lerp(a.rKneeAngle, b.rKneeAngle, k),
    bodyLeanY: lerp(a.bodyLeanY, b.bodyLeanY, k),
  };
}

function makeBasePose(breath = 0): PoseJoints {
  return {
    hipX: 0,
    hipY: -94,
    torsoAngle: 0.14,
    headTilt: -0.08,
    lShoulderAngle: 1.05,
    lElbowAngle: 1.15,
    rShoulderAngle: 1.45,
    rElbowAngle: 1.25,
    lHipAngle: -0.34,
    lKneeAngle: 0.36,
    rHipAngle: 0.38,
    rKneeAngle: -0.26,
    bodyLeanY: breath,
  };
}

export class ArenaRenderer {
  private bgImages: Partial<Record<StageId, HTMLImageElement>> = {};
  private smoothedPoses: [PoseJoints, PoseJoints] = [makeBasePose(), makeBasePose()];
  private lastGlobalTime = -1;

  constructor() {
    for (const stage of STAGE_LIST) {
      const img = new Image();
      img.src = stage.backgroundUrl;
      this.bgImages[stage.id] = img;
    }
  }

  public render(ctx: CanvasRenderingContext2D, engine: FightingEngine, viewW: number, viewH: number) {
    const rawDt = this.lastGlobalTime < 0 ? 1 / 60 : engine.globalTime - this.lastGlobalTime;
    this.lastGlobalTime = engine.globalTime;
    const renderDt =
      engine.phase === 'PAUSED' || engine.hitstopTimer > 0
        ? 0
        : engine.slowMoTimer > 0
        ? Math.min(Math.max(rawDt, 0), 0.05) * 0.35
        : Math.min(Math.max(rawDt, 0), 0.05);

    // Advance smoothed skeletal pose blend for both fighters once per frame
    for (const f of engine.fighters) {
      const target = this.computePose(f.action, f.actionTime, f.moveId, f.walkCycle, f.breathCycle, f);
      if (renderDt > 0) {
        const speed = this.getBlendSpeed(f);
        const alpha = 1 - Math.exp(-speed * renderDt);
        this.smoothedPoses[f.slot] = lerpPose(this.smoothedPoses[f.slot], target, alpha);
      } else if (this.lastGlobalTime === 0) {
        this.smoothedPoses[f.slot] = target;
      }
    }

    ctx.save();
    ctx.fillStyle = '#090B0E';
    ctx.fillRect(0, 0, viewW, viewH);

    // Cover-fit virtual arena cleanly inside viewport while keeping fighting ground visible
    const scale = Math.max(viewW / ARENA_WIDTH, viewH / ARENA_HEIGHT);
    const drawW = ARENA_WIDTH * scale;
    const drawH = ARENA_HEIGHT * scale;
    const offsetX = (viewW - drawW) / 2;
    const offsetY = (viewH - drawH) / 2;

    // Camera shake offset
    let shakeX = 0;
    let shakeY = 0;
    if (engine.shakeTime > 0) {
      const decay = Math.min(1, engine.shakeTime * 5);
      shakeX = (Math.random() - 0.5) * 2 * engine.shakeStrength * decay;
      shakeY = (Math.random() - 0.5) * 2 * engine.shakeStrength * decay;
    }

    ctx.translate(offsetX + drawW / 2 + shakeX, offsetY + drawH / 2 + shakeY);
    ctx.scale(scale * engine.camZoom, scale * engine.camZoom);
    ctx.translate(-engine.camX, -engine.camY);

    // 1. Stage Background with parallax feel
    this.drawStage(ctx, engine);

    // 2. Super Freeze dark dramatic wash
    if (engine.superFreezeTimer > 0) {
      ctx.fillStyle = 'rgba(6, 8, 14, 0.72)';
      ctx.fillRect(-140, -140, ARENA_WIDTH + 280, ARENA_HEIGHT + 280);
      this.drawSpeedLines(ctx, engine.superFlashPos.x, engine.superFlashPos.y, engine.superFlashColor, 0.78);
    } else if (engine.speedLinesAlpha > 0.02) {
      this.drawSpeedLines(ctx, engine.superFlashPos.x, engine.superFlashPos.y, engine.superFlashColor, engine.speedLinesAlpha * 0.45);
    }

    // 3. Ambient steam behind fighters
    for (const p of engine.particles) {
      if (p.kind === 'steam') this.drawParticle(ctx, p);
    }

    // 4. Wet asphalt reflections of fighters & projectiles
    this.drawFloorReflections(ctx, engine);

    // 5. Ground contact shadows
    for (const f of engine.fighters) {
      this.drawContactShadow(ctx, f);
    }

    // 6. Afterimages (trails for dashes / specials / supers)
    for (const ghost of engine.afterimages) {
      this.drawAfterimage(ctx, ghost, engine.fighters);
    }

    // 7. Dynamic energy lighting pools on floor from projectiles & specials
    this.drawEnergyFloorGlow(ctx, engine);

    // 8. Fighters (draw active attacker on top so punches pop cleanly)
    const [p1, p2] = engine.fighters;
    const p1Attacking = p1.moveId !== null && p1.action === p1.moveId;
    const p2Attacking = p2.moveId !== null && p2.action === p2.moveId;
    const drawOrder = p1Attacking && !p2Attacking ? [p2, p1] : [p1, p2];
    for (const f of drawOrder) {
      this.drawFighter(ctx, f, engine.globalTime);
    }

    // 9. Slash smear arcs
    for (const arc of engine.slashArcs) {
      this.drawSlashArc(ctx, arc);
    }

    // 10. Projectiles
    for (const proj of engine.projectiles) {
      this.drawProjectile(ctx, proj, engine.globalTime);
    }

    // 11. Foreground particles (sparks, dust, rings, debris, embers, splashes)
    for (const p of engine.particles) {
      if (p.kind !== 'steam') this.drawParticle(ctx, p);
    }

    // 12. Rain streaks / Sunset floating dust motes
    this.drawWeatherOverlay(ctx, engine);

    // 13. Floating arcade callouts (damage numbers, COUNTER, GUARD BREAK)
    this.drawCallouts(ctx, engine);

    // 14. KO radial impact burst overlay
    if (engine.screenInvertFlash > 0.02) {
      const grad = ctx.createRadialGradient(
        engine.koBurstCenter.x,
        engine.koBurstCenter.y,
        20,
        engine.koBurstCenter.x,
        engine.koBurstCenter.y,
        680
      );
      grad.addColorStop(0, `rgba(255, 250, 230, ${engine.screenInvertFlash * 0.72})`);
      grad.addColorStop(0.5, `rgba(239, 68, 68, ${engine.screenInvertFlash * 0.25})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-120, -120, ARENA_WIDTH + 240, ARENA_HEIGHT + 240);
    }

    ctx.restore();

    // 15. Subtle cinema vignette & bottom ground framing scrim in screen space
    const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewW * 0.28, viewW / 2, viewH / 2, viewW * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5,6,10,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle flash tint during super activation
    if (engine.ambientFlash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = engine.superFlashColor;
      ctx.globalAlpha = engine.ambientFlash * 0.16;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }
  }

  private drawStage(ctx: CanvasRenderingContext2D, engine: FightingEngine) {
    const stage = STAGES[engine.stageId];
    const img = this.bgImages[engine.stageId];

    // Overscan background slightly so camera shake/zoom never shows black edges
    const overscan = 110;
    if (img && img.complete && img.naturalWidth > 0) {
      const parallaxShift = (engine.camX - ARENA_WIDTH / 2) * 0.12;
      ctx.drawImage(
        img,
        -overscan + parallaxShift,
        -overscan * 0.55,
        ARENA_WIDTH + overscan * 2,
        ARENA_HEIGHT + overscan * 1.1
      );
    } else {
      // Polished fallback gradient urban sky & asphalt
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, '#141923');
      sky.addColorStop(0.6, '#2B211E');
      sky.addColorStop(1, '#5A3A24');
      ctx.fillStyle = sky;
      ctx.fillRect(-overscan, -overscan, ARENA_WIDTH + overscan * 2, GROUND_Y + overscan);
      ctx.fillStyle = '#14161B';
      ctx.fillRect(-overscan, GROUND_Y, ARENA_WIDTH + overscan * 2, ARENA_HEIGHT - GROUND_Y + overscan);
    }

    // Animated warm lamp light pools & mood tint
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const pulse = 0.85 + Math.sin(engine.globalTime * 2.1) * 0.12;
    if (stage.id === 'overpass') {
      // Warm streetlamp glow pools on Sunset Overpass
      const lamps = [
        { x: 1095, y: 245, r: 220 },
        { x: 472, y: 318, r: 130 },
        { x: 785, y: 325, r: 120 },
      ];
      for (const l of lamps) {
        const g = ctx.createRadialGradient(l.x, l.y, 6, l.x, l.y, l.r);
        g.addColorStop(0, `rgba(255, 200, 110, ${0.28 * pulse})`);
        g.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
      }

      // Subtle passing elevated train lights streak across bridge every ~9s
      const trainCycle = engine.globalTime % 9.5;
      if (trainCycle < 2.2) {
        const t = trainCycle / 2.2;
        const tx = -380 + t * (ARENA_WIDTH + 760);
        const ty = 212 - t * 68;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(-0.14);
        for (let w = 0; w < 6; w++) {
          ctx.fillStyle = 'rgba(255, 224, 145, 0.22)';
          ctx.fillRect(w * 64, 0, 42, 16);
        }
        ctx.restore();
      }
    } else {
      // Dockyard halogen lights & distant crane beacon
      const beacon = Math.max(0, Math.sin(engine.globalTime * 3.1));
      const bg = ctx.createRadialGradient(510, 140, 4, 510, 140, 62);
      bg.addColorStop(0, `rgba(255, 90, 70, ${0.42 * beacon})`);
      bg.addColorStop(1, 'rgba(255, 50, 40, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(448, 78, 124, 124);

      const workLamps = [
        { x: 1165, y: 205, r: 210 },
        { x: 995, y: 270, r: 165 },
      ];
      for (const l of workLamps) {
        const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
        g.addColorStop(0, `rgba(255, 198, 120, ${0.26 * pulse})`);
        g.addColorStop(1, 'rgba(255, 160, 70, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
      }
    }
    ctx.restore();

    // Subtle ground stage line readability gradient
    const floorScrim = ctx.createLinearGradient(0, GROUND_Y - 12, 0, ARENA_HEIGHT + 40);
    floorScrim.addColorStop(0, 'rgba(10,12,16,0.0)');
    floorScrim.addColorStop(0.28, 'rgba(10,12,16,0.16)');
    floorScrim.addColorStop(1, 'rgba(6,7,10,0.68)');
    ctx.fillStyle = floorScrim;
    ctx.fillRect(-overscan, GROUND_Y - 12, ARENA_WIDTH + overscan * 2, ARENA_HEIGHT - GROUND_Y + 90);
  }

  private drawFloorReflections(ctx: CanvasRenderingContext2D, engine: FightingEngine) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-120, GROUND_Y, ARENA_WIDTH + 240, 220);
    ctx.clip();

    for (const f of engine.fighters) {
      const airFade = Math.max(0.03, 0.2 - Math.abs(f.y) / 900);
      ctx.save();
      ctx.translate(f.x, GROUND_Y + 8 - f.y * 0.14);
      ctx.scale(f.facing * f.scaleX, -0.58 * f.scaleY);
      ctx.globalAlpha = airFade;
      this.drawBodySilhouette(ctx, f, f.config.palette.primary, this.smoothedPoses[f.slot]);
      ctx.restore();
    }

    for (const p of engine.projectiles) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(p.x, GROUND_Y + 18, 4, p.x, GROUND_Y + 18, p.radius * 2.4);
      g.addColorStop(0, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = g;
      ctx.fillRect(p.x - p.radius * 2.4, GROUND_Y - 4, p.radius * 4.8, 90);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawContactShadow(ctx: CanvasRenderingContext2D, f: FighterState) {
    const heightScale = Math.max(0.42, 1 - Math.abs(f.y) / 420);
    const rx = (f.action === 'knockdown' || f.action === 'ko' ? 78 : 54 * f.config.bulk) * heightScale;
    const ry = 13 * heightScale;

    ctx.save();
    ctx.fillStyle = `rgba(4, 5, 8, ${0.58 * heightScale})`;
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 4, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawEnergyFloorGlow(ctx: CanvasRenderingContext2D, engine: FightingEngine) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const f of engine.fighters) {
      if (f.moveId === 'super' || f.moveId === 'special' || f.fury >= 100) {
        const radius = f.moveId === 'super' ? 220 : f.moveId === 'special' ? 140 : 88;
        const alpha = f.moveId === 'super' ? 0.36 : f.moveId === 'special' ? 0.22 : 0.1 + Math.sin(engine.globalTime * 8) * 0.04;
        const g = ctx.createRadialGradient(f.x, GROUND_Y + 4, 8, f.x, GROUND_Y + 4, radius);
        g.addColorStop(0, f.config.palette.fxPrimary);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(f.x, GROUND_Y + 4, radius, radius * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawAfterimage(ctx: CanvasRenderingContext2D, ghost: Afterimage, fighters: [FighterState, FighterState]) {
    const t = Math.max(0, ghost.life / ghost.maxLife);
    const ref = fighters.find((f) => Math.abs(f.config.bulk - ghost.bulk) < 0.01) ?? fighters[0];
    ctx.save();
    ctx.translate(ghost.x, GROUND_Y + ghost.y);
    ctx.scale(ghost.facing * ghost.scaleX, ghost.scaleY);
    ctx.globalAlpha = t * 0.42;
    this.drawPoseSilhouette(
      ctx,
      ghost.action,
      ghost.actionTime,
      ghost.moveId,
      ghost.bulk,
      ghost.height,
      ghost.color,
      ref.walkCycle,
      ref.breathCycle,
      undefined,
      ref
    );
    ctx.restore();
  }

  private drawBodySilhouette(ctx: CanvasRenderingContext2D, f: FighterState, color: string, precomputedPose?: PoseJoints) {
    this.drawPoseSilhouette(
      ctx,
      f.action,
      f.actionTime,
      f.moveId,
      f.config.bulk,
      f.config.height,
      color,
      f.walkCycle,
      f.breathCycle,
      precomputedPose,
      f
    );
  }

  private drawPoseSilhouette(
    ctx: CanvasRenderingContext2D,
    action: FighterAction,
    actionTime: number,
    moveId: AttackMoveId | null,
    bulk: number,
    height: number,
    color: string,
    walkCycle: number,
    breathCycle: number,
    precomputedPose?: PoseJoints,
    fighterRef?: FighterState
  ) {
    const pose = precomputedPose ?? this.computePose(action, actionTime, moveId, walkCycle, breathCycle, fighterRef);
    const s = height / 200;
    ctx.save();
    ctx.scale(s, s);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawSimple = (x1: number, y1: number, len: number, angle: number, w: number) => {
      const x2 = x1 + Math.sin(angle) * len;
      const y2 = y1 + Math.cos(angle) * len;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      return { x: x2, y: y2 };
    };

    const hx = pose.hipX;
    const hy = pose.hipY + pose.bodyLeanY;
    const lk = drawSimple(hx - 6, hy, 44, pose.lHipAngle, 18 * bulk);
    drawSimple(lk.x, lk.y, 44, pose.lHipAngle + pose.lKneeAngle, 15 * bulk);
    const rk = drawSimple(hx + 6, hy, 44, pose.rHipAngle, 18 * bulk);
    drawSimple(rk.x, rk.y, 44, pose.rHipAngle + pose.rKneeAngle, 15 * bulk);

    const sx = hx + Math.sin(pose.torsoAngle) * -58;
    const sy = hy + Math.cos(pose.torsoAngle) * -58;
    drawSimple(hx, hy, 58, Math.PI - pose.torsoAngle, 36 * bulk);
    const le = drawSimple(sx - 6, sy + 6, 30, pose.lShoulderAngle, 14 * bulk);
    drawSimple(le.x, le.y, 28, pose.lShoulderAngle + pose.lElbowAngle, 12 * bulk);
    const re = drawSimple(sx + 6, sy + 6, 30, pose.rShoulderAngle, 14 * bulk);
    drawSimple(re.x, re.y, 28, pose.rShoulderAngle + pose.rElbowAngle, 12 * bulk);
    ctx.beginPath();
    ctx.arc(sx + Math.sin(pose.torsoAngle) * -22, sy - 22, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawFighter(ctx: CanvasRenderingContext2D, f: FighterState, globalTime: number) {
    const pal = f.config.palette;
    const bulk = f.config.bulk;
    const s = f.config.height / 200;
    const pose = this.smoothedPoses[f.slot];

    // Draw flowing cloth tails behind head/shoulders in world coordinates
    if (f.config.id === 'kenji') {
      this.drawClothRibbon(ctx, f.cloth, pal.secondary, 8, '#111318');
      this.drawClothRibbon(ctx, f.cloth2, '#A31D20', 6.5, '#111318');
    } else if (f.config.id === 'sora') {
      this.drawClothRibbon(ctx, f.cloth, pal.secondary, 10, '#0D1715');
      this.drawClothRibbon(ctx, f.cloth2, '#059669', 7, '#0D1715');
    }

    // Full-fury golden aura pulse around fighter
    if (f.fury >= 100 && f.action !== 'ko') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const pulse = 0.55 + Math.sin(globalTime * 10) * 0.25;
      const g = ctx.createRadialGradient(
        f.x,
        GROUND_Y + f.y - f.config.height * 0.5,
        14,
        f.x,
        GROUND_Y + f.y - f.config.height * 0.5,
        118
      );
      g.addColorStop(0, pal.fxCore);
      g.addColorStop(0.5, pal.fxPrimary);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.24 * pulse;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, GROUND_Y + f.y - f.config.height * 0.5, 118, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(f.x, GROUND_Y + f.y);
    ctx.scale(f.facing * f.scaleX * s, f.scaleY * s);

    const hipX = pose.hipX;
    const hipY = pose.hipY + pose.bodyLeanY;
    const shX = hipX + Math.sin(pose.torsoAngle) * -58;
    const shY = hipY + Math.cos(pose.torsoAngle) * -58;

    const ink = '#0B0D11';

    // 1. Back leg
    this.drawLeg(ctx, hipX - 8, hipY, pose.lHipAngle, pose.lKneeAngle, bulk, pal.pantsShade, pal.shoes, ink, f.config.id === 'kenji');
    // 2. Back arm
    this.drawArm(ctx, shX - 10 * bulk, shY + 8, pose.lShoulderAngle, pose.lElbowAngle, bulk, pal.skinShadow, pal.wrap, pal.primaryShade, ink, f.config.id === 'vera' || f.config.id === 'sora');

    // 3. Torso
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(pose.torsoAngle);

    const tw = 24 * bulk;
    const bw = 18 * bulk;
    ctx.beginPath();
    ctx.moveTo(-bw, 4);
    ctx.lineTo(-tw, -58);
    ctx.lineTo(tw, -58);
    ctx.lineTo(bw, 4);
    ctx.closePath();
    ctx.fillStyle = f.config.id === 'malik' ? pal.skin : pal.primary;
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Outfit detailing per fighter
    if (f.config.id === 'kenji') {
      // Karate gi V-neck & shadow fold
      ctx.fillStyle = pal.skin;
      ctx.beginPath();
      ctx.moveTo(-5, -58);
      ctx.lineTo(12, -58);
      ctx.lineTo(4, -30);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-8, -58);
      ctx.lineTo(6, -12);
      ctx.moveTo(12, -58);
      ctx.lineTo(-4, -22);
      ctx.stroke();
      // Black belt
      ctx.fillStyle = '#14171D';
      ctx.fillRect(-bw - 2, -6, bw * 2 + 4, 11);
      ctx.strokeRect(-bw - 2, -6, bw * 2 + 4, 11);
    } else if (f.config.id === 'vera') {
      // Cropped teal bomber jacket over dark tank
      ctx.fillStyle = '#1E222A';
      ctx.beginPath();
      ctx.moveTo(-4, -56);
      ctx.lineTo(11, -56);
      ctx.lineTo(9, 2);
      ctx.lineTo(-4, 2);
      ctx.closePath();
      ctx.fill();
      // Bomber zipper & orange patch
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -56);
      ctx.lineTo(-4, -4);
      ctx.stroke();
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.arc(-11, -34, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.config.id === 'malik') {
      // Charcoal & mustard-gold utility vest open over chest
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.moveTo(-tw - 1, -58);
      ctx.lineTo(-4, -58);
      ctx.lineTo(-5, 4);
      ctx.lineTo(-bw - 1, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tw + 1, -58);
      ctx.lineTo(11, -58);
      ctx.lineTo(10, 4);
      ctx.lineTo(bw + 1, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Mustard gold strap
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(-tw + 6, -58, 6, 62);
      ctx.fillRect(10, -28, 7, 10);
      // Heavy belt
      ctx.fillStyle = '#1B1C20';
      ctx.fillRect(-bw - 2, -4, bw * 2 + 4, 10);
    } else if (f.config.id === 'sora') {
      // Tactical emerald & slate hoodie jacket with scarf collar
      ctx.fillStyle = pal.primaryShade;
      ctx.beginPath();
      ctx.moveTo(-6, -56);
      ctx.lineTo(12, -56);
      ctx.lineTo(10, 4);
      ctx.lineTo(-6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(4, -56);
      ctx.lineTo(4, 3);
      ctx.stroke();
      // Scarf collar
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.roundRect(-tw + 2, -66, tw * 2 - 4, 15, 6);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Subtle rim highlight along front edge of torso
    ctx.strokeStyle = pal.fxPrimary;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tw - 2, -54);
    ctx.lineTo(bw - 2, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 4. Head
    ctx.save();
    ctx.translate(2, -74);
    ctx.rotate(pose.headTilt);

    // Neck
    ctx.fillStyle = pal.skinShadow;
    ctx.fillRect(-7, 2, 14, 14);
    // Head shape
    ctx.fillStyle = pal.skin;
    ctx.beginPath();
    ctx.ellipse(0, -4, 15.5, 18.5, 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Eyes & brow facing right
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(4, -8);
    ctx.lineTo(13, -6);
    ctx.lineTo(12, -3);
    ctx.lineTo(5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(6, -4, 5, 3);
    ctx.fillStyle = ink;
    ctx.fillRect(8, -4, 2.5, 3);

    // Hair & distinctive headgear per fighter
    if (f.config.id === 'kenji') {
      // Spiky dark martial artist hair
      ctx.fillStyle = pal.hair;
      ctx.beginPath();
      ctx.moveTo(-16, -6);
      ctx.lineTo(-22, -16);
      ctx.lineTo(-10, -24);
      ctx.lineTo(-2, -31);
      ctx.lineTo(8, -23);
      ctx.lineTo(17, -21);
      ctx.lineTo(14, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crimson headband
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(-16, -15, 32, 7.5);
      ctx.strokeRect(-16, -15, 32, 7.5);
    } else if (f.config.id === 'vera') {
      // Swept short dark hair
      ctx.fillStyle = pal.hair;
      ctx.beginPath();
      ctx.moveTo(-17, -2);
      ctx.lineTo(-20, -17);
      ctx.lineTo(-6, -28);
      ctx.lineTo(14, -22);
      ctx.lineTo(18, -10);
      ctx.lineTo(6, -11);
      ctx.lineTo(-8, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (f.config.id === 'malik') {
      // Buzzed hair & beard
      ctx.fillStyle = pal.hair;
      ctx.beginPath();
      ctx.arc(0, -9, 15, Math.PI, -0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2, 4);
      ctx.lineTo(14, 2);
      ctx.lineTo(12, 13);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
    } else if (f.config.id === 'sora') {
      // Silver-white swept hair
      ctx.fillStyle = pal.hair;
      ctx.beginPath();
      ctx.moveTo(-16, -4);
      ctx.lineTo(-25, -17);
      ctx.lineTo(-8, -29);
      ctx.lineTo(12, -26);
      ctx.lineTo(20, -11);
      ctx.lineTo(6, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore(); // head
    ctx.restore(); // torso

    // 5. Front leg
    this.drawLeg(ctx, hipX + 8, hipY, pose.rHipAngle, pose.rKneeAngle, bulk, pal.pants, pal.shoes, ink, f.config.id === 'kenji');

    // 6. Front arm (with glowing fist aura during special/super!)
    const fistGlow = f.moveId === 'special' || f.moveId === 'super' ? pal.fxPrimary : null;
    this.drawArm(
      ctx,
      shX + 10 * bulk,
      shY + 8,
      pose.rShoulderAngle,
      pose.rElbowAngle,
      bulk,
      pal.skin,
      pal.wrap,
      pal.primary,
      ink,
      f.config.id === 'vera' || f.config.id === 'sora',
      fistGlow
    );

    // 7. Special vertical flame pillar for Kenji's Rising Dragon Super
    if (f.config.superType === 'rising_dragon' && f.action === 'super' && f.actionTime < 0.56) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const fl = 0.8 + Math.sin(globalTime * 42) * 0.2;
      const g = ctx.createRadialGradient(26, -135, 10, 26, -135, 96 * fl);
      g.addColorStop(0, '#FEF08A');
      g.addColorStop(0.5, '#F97316');
      g.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(24, -125, 68 * fl, 148 * fl, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Guard shield barrier effect when blocking
    if (f.action === 'block_high' || f.action === 'block_low' || f.action === 'blockstun') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const blockY = f.action === 'block_low' ? -68 : -118;
      ctx.strokeStyle = f.guard < 30 ? '#FCA5A5' : '#7DD3FC';
      ctx.lineWidth = 4.5;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(18, blockY, 54, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(21, blockY, 44, -Math.PI * 0.34, Math.PI * 0.34);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Guard broken dizzy stars
    if (f.guardBrokenTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const a = globalTime * 7 + (Math.PI * 2 * i) / 3;
        ctx.fillStyle = '#FCD34D';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 24, -206 + Math.sin(a) * 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 10. Crisp silhouette hit flash overlay (never bleeds onto stage behind fighter)
    if (f.flashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.72, f.flashTimer * 5.6);
      ctx.globalCompositeOperation = 'lighter';
      ctx.scale(1 / s, 1 / s);
      this.drawBodySilhouette(ctx, f, f.hitTintColor, pose);
      ctx.restore();
    }

    // 11. Extra signature lightning arcs for Vera & wind blades for Sora during specials/supers
    if (f.config.id === 'vera' && (f.action === 'special' || f.action === 'super')) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3;
      for (let b = 0; b < 3; b++) {
        const seed = Math.sin(globalTime * 45 + b * 2.1);
        ctx.beginPath();
        ctx.moveTo(-25 + b * 22, -165);
        ctx.lineTo(-10 + b * 18 + seed * 18, -110);
        ctx.lineTo(15 + b * 12 - seed * 16, -65);
        ctx.stroke();
      }
      ctx.restore();
    } else if (f.config.id === 'sora' && f.action === 'super') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(38, -112, 86, -1.2, 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#ECFDF5';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(48, -112, 68, -1.0, 0.9);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawLeg(
    ctx: CanvasRenderingContext2D,
    hx: number,
    hy: number,
    hipAng: number,
    kneeAng: number,
    bulk: number,
    pantsColor: string,
    shoeColor: string,
    ink: string,
    barefoot: boolean
  ) {
    const thighLen = 46;
    const shinLen = 46;
    const kx = hx + Math.sin(hipAng) * thighLen;
    const ky = hy + Math.cos(hipAng) * thighLen;
    const fx = kx + Math.sin(hipAng + kneeAng) * shinLen;
    const fy = ky + Math.cos(hipAng + kneeAng) * shinLen;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outline
    ctx.strokeStyle = ink;
    ctx.lineWidth = 24 * bulk;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(kx, ky);
    ctx.lineTo(fx, fy);
    ctx.stroke();

    // Inner fill
    ctx.strokeStyle = pantsColor;
    ctx.lineWidth = 17.5 * bulk;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(kx, ky);
    ctx.lineTo(fx, fy);
    ctx.stroke();

    // Foot / Sneaker
    ctx.save();
    ctx.translate(fx, fy);
    ctx.fillStyle = shoeColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-8, -5, barefoot ? 24 : 27, 13, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawArm(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    shAng: number,
    elAng: number,
    bulk: number,
    skinColor: string,
    wrapColor: string,
    sleeveColor: string,
    ink: string,
    hasSleeve: boolean,
    fistGlow: string | null = null
  ) {
    const upperLen = 33;
    const foreLen = 31;
    const ex = sx + Math.sin(shAng) * upperLen;
    const ey = sy + Math.cos(shAng) * upperLen;
    const hx = ex + Math.sin(shAng + elAng) * foreLen;
    const hy = ey + Math.cos(shAng + elAng) * foreLen;

    ctx.lineCap = 'round';
    // Outline
    ctx.strokeStyle = ink;
    ctx.lineWidth = 19 * bulk;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    // Upper arm
    ctx.strokeStyle = hasSleeve ? sleeveColor : skinColor;
    ctx.lineWidth = 13 * bulk;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Forearm + tape wrap
    ctx.strokeStyle = hasSleeve ? sleeveColor : skinColor;
    ctx.lineWidth = 12 * bulk;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    // Wrist wrap
    const wx = ex + (hx - ex) * 0.56;
    const wy = ey + (hy - ey) * 0.56;
    ctx.strokeStyle = wrapColor;
    ctx.lineWidth = 13 * bulk;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    // Fist glow during special/super
    if (fistGlow) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(hx, hy, 2, hx, hy, 36);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.45, fistGlow);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hx, hy, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fist
    ctx.fillStyle = wrapColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(hx, hy, 8.5 * bulk, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawClothRibbon(ctx: CanvasRenderingContext2D, nodes: { x: number; y: number }[], color: string, width: number, outline: string) {
    if (nodes.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = outline;
    ctx.lineWidth = width + 4;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length; i++) ctx.lineTo(nodes[i].x, nodes[i].y);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length; i++) ctx.lineTo(nodes[i].x, nodes[i].y);
    ctx.stroke();
    ctx.restore();
  }

  private getBlendSpeed(f: FighterState): number {
    if (f.action === 'light' || f.action === 'heavy' || f.action === 'crouch_light' || f.action === 'crouch_heavy' || f.action === 'air_light' || f.action === 'air_heavy' || f.action === 'special' || f.action === 'super') {
      if (f.moveId) {
        const move = f.config.moves[f.moveId];
        if (f.actionTime < move.startup) return 22;
        if (f.actionTime < move.startup + move.active) return 32;
      }
      return 16;
    }
    if (f.action === 'dash_fwd' || f.action === 'dash_back') return 22;
    if (f.action === 'hitstun' || f.action === 'blockstun') return 24;
    if (f.action === 'knockdown' || f.action === 'ko') return 14;
    if (f.action === 'wakeup') return 12;
    if (f.action === 'crouch' || f.action === 'block_high' || f.action === 'block_low') return 20;
    return 15;
  }

  private evalAttackCurve(t: number, startup: number, active: number, recovery: number): { wind: number; strike: number } {
    const s = Math.max(0.04, startup);
    const a = Math.max(0.06, active);
    const r = Math.max(0.08, recovery);
    if (t < s) {
      // Ease into anticipation coil
      return { wind: easeInCubic(t / s), strike: 0 };
    }
    if (t < s + a) {
      // Snappy extension with subtle peak follow-through
      const p = (t - s) / a;
      return { wind: Math.max(0, 1 - p * 3.5), strike: easeOutCubic(Math.min(1, p * 2.2)) };
    }
    // Smooth eased recovery settle back to fighting stance
    const p = clamp01((t - s - a) / r);
    return { wind: 0, strike: 1 - easeInOutQuad(p) };
  }

  private computePose(
    action: FighterAction,
    t: number,
    moveId: AttackMoveId | null,
    walkCycle: number,
    breathCycle: number,
    fighterRef?: FighterState
  ): PoseJoints {
    const breath = Math.sin(breathCycle) * 3.5;
    const sway = Math.cos(breathCycle * 0.5) * 2.2;
    const base: PoseJoints = {
      ...makeBasePose(breath),
      hipX: sway,
      torsoAngle: 0.14 + Math.sin(breathCycle) * 0.025,
      headTilt: -0.08 - Math.sin(breathCycle) * 0.02,
      lShoulderAngle: 1.05 + Math.sin(breathCycle) * 0.05,
      rShoulderAngle: 1.45 - Math.sin(breathCycle) * 0.04,
    };

    if (action === 'walk_fwd' || action === 'walk_back') {
      const sw = Math.sin(walkCycle) * 0.46;
      const counter = Math.cos(walkCycle);
      base.lHipAngle = -0.08 + sw;
      base.lKneeAngle = Math.max(0.08, -sw * 0.68 + 0.24);
      base.rHipAngle = 0.08 - sw;
      base.rKneeAngle = Math.max(0.08, sw * 0.68 + 0.24);
      base.bodyLeanY = Math.abs(counter) * -6.5 + 2;
      base.torsoAngle = action === 'walk_fwd' ? 0.22 + sw * 0.07 : -0.04 - sw * 0.06;
      base.headTilt = action === 'walk_fwd' ? -0.14 : 0.02;
      base.lShoulderAngle = 1.02 - sw * 0.36;
      base.rShoulderAngle = 1.42 + sw * 0.32;
      return base;
    }

    if (action === 'dash_fwd') {
      const p = easeOutCubic(Math.min(1, t / 0.12));
      return lerpPose(base, {
        ...base,
        hipX: 8,
        hipY: -86,
        torsoAngle: 0.48,
        headTilt: -0.26,
        lHipAngle: -0.72,
        lKneeAngle: 0.72,
        rHipAngle: 0.58,
        rKneeAngle: 0.12,
        lShoulderAngle: -0.45,
        lElbowAngle: 0.9,
        rShoulderAngle: 1.52,
        rElbowAngle: 1.15,
        bodyLeanY: 4,
      }, p);
    }

    if (action === 'dash_back') {
      const p = easeOutCubic(Math.min(1, t / 0.12));
      return lerpPose(base, {
        ...base,
        hipX: -6,
        hipY: -86,
        torsoAngle: -0.34,
        headTilt: 0.14,
        lHipAngle: 0.26,
        lKneeAngle: 0.44,
        rHipAngle: -0.48,
        rKneeAngle: 0.38,
        lShoulderAngle: 0.85,
        rShoulderAngle: 1.75,
        bodyLeanY: 3,
      }, p);
    }

    if (action === 'crouch') {
      return {
        ...base,
        hipY: -62,
        torsoAngle: 0.36,
        headTilt: -0.22,
        lHipAngle: -1.15,
        lKneeAngle: 1.95,
        rHipAngle: 0.9,
        rKneeAngle: 1.0,
        lShoulderAngle: 0.92,
        lElbowAngle: 1.22,
        rShoulderAngle: 1.38,
        rElbowAngle: 1.32,
        bodyLeanY: breath * 0.45,
      };
    }

    if (action === 'block_high') {
      return {
        ...base,
        hipX: -4,
        torsoAngle: -0.1,
        headTilt: 0.08,
        lShoulderAngle: 1.78,
        lElbowAngle: 1.28,
        rShoulderAngle: 1.98,
        rElbowAngle: 1.16,
        lHipAngle: -0.46,
        rHipAngle: 0.34,
      };
    }
    if (action === 'block_low') {
      return {
        ...base,
        hipX: -3,
        hipY: -62,
        torsoAngle: 0.08,
        headTilt: -0.05,
        lHipAngle: -1.12,
        lKneeAngle: 1.92,
        rHipAngle: 0.85,
        rKneeAngle: 1.05,
        lShoulderAngle: 1.72,
        lElbowAngle: 1.24,
        rShoulderAngle: 1.88,
        rElbowAngle: 1.16,
        bodyLeanY: 0,
      };
    }

    if (action === 'jump') {
      const airLift = clamp01(t / 0.25);
      return lerpPose(base, {
        ...base,
        hipY: -96,
        torsoAngle: 0.2,
        headTilt: -0.1,
        lHipAngle: -0.56,
        lKneeAngle: 0.96,
        rHipAngle: 0.52,
        rKneeAngle: 0.78,
        lShoulderAngle: 0.52,
        lElbowAngle: 1.2,
        rShoulderAngle: 1.82,
        rElbowAngle: 1.05,
        bodyLeanY: 0,
      }, airLift);
    }

    if (action === 'hitstun') {
      const recoil = Math.exp(-t * 4.5);
      return {
        ...base,
        hipX: -8 * recoil,
        torsoAngle: -0.18 - 0.32 * recoil,
        headTilt: -0.14 - 0.28 * recoil,
        lShoulderAngle: -0.32 * recoil + 0.6 * (1 - recoil),
        lElbowAngle: 0.6 + 0.5 * (1 - recoil),
        rShoulderAngle: 0.25 + 0.8 * (1 - recoil),
        rElbowAngle: 0.8 + 0.4 * (1 - recoil),
        lHipAngle: -0.22 - 0.1 * recoil,
        rHipAngle: 0.18 + 0.14 * recoil,
      };
    }

    if (action === 'blockstun') {
      const recoil = Math.exp(-t * 6);
      return {
        ...base,
        hipX: -5 * recoil,
        torsoAngle: -0.1 - 0.2 * recoil,
        headTilt: 0.08,
        lShoulderAngle: 1.82 + 0.12 * recoil,
        lElbowAngle: 1.28,
        rShoulderAngle: 2.02 + 0.12 * recoil,
        rElbowAngle: 1.16,
      };
    }

    if (action === 'knockdown' || action === 'ko') {
      const fall = easeOutCubic(Math.min(1, t / 0.22));
      return lerpPose(base, {
        ...base,
        hipX: -4,
        hipY: -22,
        torsoAngle: -1.48,
        headTilt: -0.1,
        lHipAngle: 1.45,
        lKneeAngle: 0.18,
        rHipAngle: 1.32,
        rKneeAngle: 0.25,
        lShoulderAngle: -1.1,
        lElbowAngle: 0.25,
        rShoulderAngle: -0.6,
        rElbowAngle: 0.45,
        bodyLeanY: 0,
      }, fall);
    }

    if (action === 'wakeup') {
      const k = easeInOutQuad(Math.min(1, t / 0.34));
      return lerpPose({
        ...base,
        hipY: -32,
        torsoAngle: -0.82,
        lHipAngle: 0.65,
        lKneeAngle: 1.2,
        rHipAngle: 0.95,
        rKneeAngle: 1.1,
        bodyLeanY: 0,
      }, base, k);
    }

    if (action === 'victory') {
      const wave = Math.sin(t * 5) * 0.08;
      return {
        ...base,
        torsoAngle: -0.04,
        headTilt: -0.12,
        rShoulderAngle: 2.82 + wave,
        rElbowAngle: 0.12,
        lShoulderAngle: -0.35,
        lElbowAngle: 0.45,
        lHipAngle: -0.28,
        rHipAngle: 0.26,
      };
    }

    // 3-phase keyframed attack animations driven by exact move frame data
    const moveSpec = moveId && fighterRef ? fighterRef.config.moves[moveId] : null;
    const startup = moveSpec?.startup ?? 0.09;
    const active = moveSpec?.active ?? 0.14;
    const recovery = moveSpec?.recovery ?? 0.2;
    const { wind, strike } = this.evalAttackCurve(t, startup, active, recovery);

    if (moveId === 'light' || action === 'light') {
      const windPose: PoseJoints = {
        ...base,
        hipX: -4,
        torsoAngle: -0.08,
        rShoulderAngle: 0.95,
        rElbowAngle: 1.72,
        lShoulderAngle: 1.25,
        lElbowAngle: 1.25,
      };
      const strikePose: PoseJoints = {
        ...base,
        hipX: 8,
        torsoAngle: 0.32,
        headTilt: -0.16,
        rShoulderAngle: 1.56,
        rElbowAngle: 0.04,
        lShoulderAngle: 0.62,
        lElbowAngle: 1.48,
        lHipAngle: -0.44,
        rHipAngle: 0.48,
      };
      return lerpPose(lerpPose(base, windPose, wind), strikePose, strike);
    }

    if (moveId === 'heavy' || action === 'heavy') {
      const windPose: PoseJoints = {
        ...base,
        hipX: -6,
        torsoAngle: 0.26,
        rHipAngle: 0.52,
        rKneeAngle: 1.48,
        lHipAngle: -0.2,
        rShoulderAngle: 1.2,
        lShoulderAngle: 0.85,
      };
      const strikePose: PoseJoints = {
        ...base,
        hipX: 10,
        torsoAngle: -0.32,
        headTilt: 0.16,
        rHipAngle: 1.66,
        rKneeAngle: 0.04,
        lHipAngle: -0.3,
        lKneeAngle: 0.22,
        rShoulderAngle: -0.26,
        rElbowAngle: 0.65,
        lShoulderAngle: 1.32,
        lElbowAngle: 1.12,
      };
      return lerpPose(lerpPose(base, windPose, wind), strikePose, strike);
    }

    if (moveId === 'crouch_light' || action === 'crouch_light') {
      const crouchBase: PoseJoints = {
        ...base,
        hipY: -62,
        torsoAngle: 0.36,
        headTilt: -0.22,
        lHipAngle: -1.15,
        lKneeAngle: 1.95,
        rHipAngle: 0.9,
        rKneeAngle: 1.0,
        bodyLeanY: 0,
      };
      const windPose: PoseJoints = { ...crouchBase, torsoAngle: 0.14, rShoulderAngle: 0.9, rElbowAngle: 1.65 };
      const strikePose: PoseJoints = {
        ...crouchBase,
        hipX: 8,
        torsoAngle: 0.48,
        rShoulderAngle: 1.5,
        rElbowAngle: 0.05,
        lShoulderAngle: 0.72,
        lElbowAngle: 1.45,
      };
      return lerpPose(lerpPose(crouchBase, windPose, wind), strikePose, strike);
    }

    if (moveId === 'crouch_heavy' || action === 'crouch_heavy') {
      const crouchBase: PoseJoints = {
        ...base,
        hipY: -56,
        torsoAngle: 0.2,
        lHipAngle: -1.15,
        lKneeAngle: 1.95,
        rHipAngle: 0.88,
        rKneeAngle: 1.1,
        bodyLeanY: 0,
      };
      const windPose: PoseJoints = { ...crouchBase, torsoAngle: 0.1, rHipAngle: 0.3, rKneeAngle: 1.6 };
      const strikePose: PoseJoints = {
        ...crouchBase,
        hipX: 10,
        hipY: -46,
        torsoAngle: -0.5,
        headTilt: 0.22,
        rHipAngle: 1.58,
        rKneeAngle: 0.03,
        lShoulderAngle: -0.35,
        rShoulderAngle: 0.65,
      };
      return lerpPose(lerpPose(crouchBase, windPose, wind), strikePose, strike);
    }

    if (moveId === 'air_light' || action === 'air_light') {
      const strikePose: PoseJoints = {
        ...base,
        torsoAngle: 0.38,
        rHipAngle: 1.32,
        rKneeAngle: 1.48,
        lHipAngle: -0.54,
        lKneeAngle: 1.12,
        lShoulderAngle: 0.45,
        rShoulderAngle: 1.35,
      };
      return lerpPose(base, strikePose, strike);
    }

    if (moveId === 'air_heavy' || action === 'air_heavy') {
      const windPose: PoseJoints = { ...base, torsoAngle: 0.15, rHipAngle: 0.4, rKneeAngle: 1.5 };
      const strikePose: PoseJoints = {
        ...base,
        torsoAngle: -0.38,
        headTilt: 0.16,
        rHipAngle: 1.24,
        rKneeAngle: 0.04,
        lHipAngle: -0.58,
        lKneeAngle: 1.24,
        rShoulderAngle: -0.35,
      };
      return lerpPose(lerpPose(base, windPose, wind), strikePose, strike);
    }

    if (moveId === 'special' || action === 'special') {
      const windPose: PoseJoints = {
        ...base,
        hipX: -10,
        hipY: -86,
        torsoAngle: -0.22,
        headTilt: 0.05,
        lShoulderAngle: -0.25,
        lElbowAngle: 1.45,
        rShoulderAngle: -0.35,
        rElbowAngle: 1.55,
        lHipAngle: -0.58,
        lKneeAngle: 0.68,
        rHipAngle: 0.36,
        rKneeAngle: 0.28,
      };
      const strikePose: PoseJoints = {
        ...base,
        hipX: 12,
        hipY: -88,
        torsoAngle: 0.42,
        headTilt: -0.22,
        lShoulderAngle: 1.5,
        lElbowAngle: 0.1,
        rShoulderAngle: 1.62,
        rElbowAngle: 0.06,
        lHipAngle: -0.58,
        lKneeAngle: 0.42,
        rHipAngle: 0.62,
        rKneeAngle: 0.12,
      };
      return lerpPose(lerpPose(base, windPose, wind), strikePose, strike);
    }

    if (moveId === 'super' || action === 'super') {
      const spin = Math.sin(t * 24) * 0.12;
      const windPose: PoseJoints = {
        ...base,
        hipY: -76,
        torsoAngle: 0.36,
        rShoulderAngle: -0.5,
        rElbowAngle: 1.6,
        lShoulderAngle: 0.6,
        lElbowAngle: 1.5,
        lHipAngle: -0.92,
        lKneeAngle: 1.28,
        rHipAngle: 0.72,
        rKneeAngle: 0.9,
      };
      const strikePose: PoseJoints = {
        ...base,
        hipX: 10,
        torsoAngle: 0.26 + spin,
        headTilt: -0.22,
        rShoulderAngle: 2.72,
        rElbowAngle: 0.06,
        lShoulderAngle: 1.38 + spin * 2,
        lElbowAngle: 0.36,
        rHipAngle: 0.98,
        rKneeAngle: 1.32,
        lHipAngle: -0.34,
        lKneeAngle: 0.22,
      };
      return lerpPose(lerpPose(base, windPose, wind), strikePose, strike);
    }

    return base;
  }

  private drawSlashArc(ctx: CanvasRenderingContext2D, arc: SlashArc) {
    const t = Math.max(0, arc.life / arc.maxLife);
    ctx.save();
    ctx.translate(arc.x, arc.y);
    ctx.scale(arc.facing, 1);
    ctx.globalCompositeOperation = 'screen';

    // Outer colored smear
    ctx.globalAlpha = t * 0.85;
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = arc.thickness * (0.6 + t * 0.6);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 0, arc.radiusX, arc.radiusY, 0, arc.startAngle, arc.endAngle);
    ctx.stroke();

    // Hot white core streak
    ctx.globalAlpha = t;
    ctx.strokeStyle = arc.core;
    ctx.lineWidth = arc.thickness * 0.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, arc.radiusX * 1.01, arc.radiusY * 1.01, 0, arc.startAngle + 0.15, arc.endAngle - 0.15);
    ctx.stroke();

    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, time: number) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const dir = Math.sign(p.vx) || 1;
    ctx.scale(dir, 1);

    if (p.kind === 'flame_wave') {
      ctx.globalCompositeOperation = 'screen';
      const pulse = 0.9 + Math.sin(time * 36) * 0.14;
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, p.radius * 2.1 * pulse);
      g.addColorStop(0, p.core);
      g.addColorStop(0.45, p.color);
      g.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 2.1 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Comet energy tail
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(-28, 0, 48, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Inner blazing core
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.core;
      ctx.beginPath();
      ctx.ellipse(6, 0, 26 * pulse, 18 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'jade_crescent') {
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, p.radius * 1.9);
      g.addColorStop(0, p.core);
      g.addColorStop(0.5, p.color);
      g.addColorStop(1, 'rgba(16,185,129,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Twin razor crescent arcs
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-8, 0, 38, -1.15, 1.15);
      ctx.stroke();

      ctx.strokeStyle = p.core;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(-2, 0, 34, -1.0, 1.0);
      ctx.stroke();
    } else {
      // Iron Quake seismic ground spike pillar!
      const h = 74 + Math.sin(time * 28) * 14;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(0, 10, 6, 0, 10, 78);
      g.addColorStop(0, p.core);
      g.addColorStop(0.55, p.color);
      g.addColorStop(1, 'rgba(217,119,6,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 10, 78, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#2A2520';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-36, 40);
      ctx.lineTo(-10, -h * 0.65);
      ctx.lineTo(12, -h);
      ctx.lineTo(34, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle) {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = t * p.alpha;

    if (p.kind === 'ring') {
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, 9 * t);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'rain_splash') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'dust' || p.kind === 'steam') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.globalCompositeOperation = 'screen';
      const ang = Math.atan2(p.vy, p.vx);
      const len = p.length ?? 18;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(ang) * len * t, p.y - Math.sin(ang) * len * t);
      ctx.lineTo(p.x + Math.cos(ang) * 4, p.y + Math.sin(ang) * 4);
      ctx.stroke();
    } else if (p.kind === 'slash_shard') {
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = p.color;
      const ang = Math.atan2(p.vy, p.vx);
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(p.size * 4, 0);
      ctx.lineTo(0, p.size);
      ctx.lineTo(-p.size * 3, 0);
      ctx.lineTo(0, -p.size);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'debris') {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else {
      // Ember glow dot
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawWeatherOverlay(ctx: CanvasRenderingContext2D, engine: FightingEngine) {
    const stage = STAGES[engine.stageId];
    ctx.save();
    if (stage.weather === 'rain') {
      ctx.strokeStyle = 'rgba(186, 224, 255, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const d of engine.ambientDrops) {
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.length * 0.16, d.y + d.length);
      }
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = 'screen';
      for (const d of engine.ambientDrops) {
        if (d.alpha < 0.22) continue;
        ctx.fillStyle = `rgba(255, 200, 110, ${d.alpha * 0.6})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, alpha: number) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = alpha;
    const count = 36;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (i % 3) * 0.04;
      const inner = 130 + (i % 5) * 42;
      const outer = 880;
      ctx.strokeStyle = i % 3 === 0 ? '#FFFFFF' : color;
      ctx.lineWidth = i % 4 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
      ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, engine: FightingEngine) {
    for (const c of engine.callouts) {
      const t = Math.max(0, c.life / c.maxLife);
      const pop = t > 0.82 ? 1 + (t - 0.82) * 2.2 : 1;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale * pop, c.scale * pop);
      ctx.globalAlpha = Math.min(1, t * 2.1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '800 italic 38px "Barlow Condensed", sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#090B0E';
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);

      if (c.subtext) {
        ctx.font = '800 18px "Barlow Condensed", sans-serif';
        ctx.lineWidth = 5;
        ctx.strokeText(c.subtext, 0, -28);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText(c.subtext, 0, -28);
      }

      ctx.restore();
    }
  }
}
