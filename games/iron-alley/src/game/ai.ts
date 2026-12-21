import { Difficulty, FighterState, InputState, Projectile } from './types';

export interface AiMemory {
  decisionTimer: number;
  currentPlan: 'approach' | 'retreat' | 'footsie' | 'pressure' | 'block' | 'anti_air';
  comboStep: number;
}

export function createAiMemory(): AiMemory {
  return {
    decisionTimer: 0.25,
    currentPlan: 'footsie',
    comboStep: 0,
  };
}

export function emptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    light: false,
    heavy: false,
    special: false,
    super: false,
    lightJust: false,
    heavyJust: false,
    specialJust: false,
    superJust: false,
    upJust: false,
    dashFwdJust: false,
    dashBackJust: false,
  };
}

export function computeAiInput(
  ai: FighterState,
  opponent: FighterState,
  projectiles: Projectile[],
  difficulty: Difficulty,
  memory: AiMemory,
  dt: number
): InputState {
  const input = emptyInput();
  if (ai.hp <= 0 || opponent.hp <= 0) return input;

  const dx = opponent.x - ai.x;
  const dist = Math.abs(dx);
  const fwdIsRight = ai.facing === 1;

  const setFwd = () => {
    if (fwdIsRight) input.right = true;
    else input.left = true;
  };
  const setBack = () => {
    if (fwdIsRight) input.left = true;
    else input.right = true;
  };

  const aggro = difficulty === 'hard' ? 0.88 : difficulty === 'normal' ? 0.6 : 0.34;
  const blockSkill = difficulty === 'hard' ? 0.72 : difficulty === 'normal' ? 0.44 : 0.16;

  memory.decisionTimer -= dt;
  if (memory.decisionTimer <= 0) {
    memory.decisionTimer = (difficulty === 'hard' ? 0.11 : difficulty === 'normal' ? 0.2 : 0.32) + Math.random() * 0.18;
    const roll = Math.random();
    if (dist > 390) {
      memory.currentPlan = roll < aggro ? 'approach' : 'footsie';
    } else if (dist > 165) {
      memory.currentPlan = roll < aggro * 0.72 ? 'approach' : roll < 0.86 ? 'footsie' : 'retreat';
    } else {
      memory.currentPlan = roll < aggro ? 'pressure' : roll < 0.8 ? 'block' : 'retreat';
    }
  }

  // Threat check: incoming projectile
  const threatProj = projectiles.find(
    (p) =>
      p.ownerSlot !== ai.slot &&
      Math.sign(ai.x - p.x) === Math.sign(p.vx) &&
      Math.abs(ai.x - p.x) < 280
  );
  if (threatProj) {
    if (threatProj.kind === 'quake_wave' && Math.random() < blockSkill + 0.25 && ai.y === 0) {
      input.up = true;
      input.upJust = true;
      return input;
    }
    if (Math.random() < blockSkill) {
      setBack();
      if (threatProj.kind === 'quake_wave') input.down = true;
      return input;
    }
  }

  // Combo follow-up when AI is already attacking and landed a hit
  if (
    (ai.action === 'light' || ai.action === 'crouch_light' || ai.action === 'heavy' || ai.action === 'crouch_heavy') &&
    ai.moveHasHit
  ) {
    if (ai.action === 'light' && Math.random() < (difficulty === 'hard' ? 0.82 : 0.5)) {
      input.heavyJust = true;
      input.heavy = true;
      return input;
    }
    if ((ai.action === 'heavy' || ai.action === 'crouch_heavy') && ai.fury >= 100 && Math.random() < (difficulty === 'hard' ? 0.65 : 0.35)) {
      input.superJust = true;
      input.super = true;
      return input;
    }
    if ((ai.action === 'heavy' || ai.action === 'crouch_heavy') && ai.specialCooldown <= 0 && Math.random() < (difficulty === 'hard' ? 0.58 : 0.28)) {
      input.specialJust = true;
      input.special = true;
      return input;
    }
  }

  // Reactive block when opponent swings up close
  const oppAttacking =
    opponent.action === 'light' ||
    opponent.action === 'heavy' ||
    opponent.action === 'crouch_light' ||
    opponent.action === 'crouch_heavy' ||
    opponent.action === 'special' ||
    opponent.action === 'super' ||
    opponent.action === 'air_light' ||
    opponent.action === 'air_heavy';

  if (oppAttacking && dist < 210 && Math.random() < blockSkill) {
    setBack();
    if (opponent.action === 'crouch_light' || opponent.action === 'crouch_heavy') {
      input.down = true;
    }
    return input;
  }

  // Anti-air if opponent jumps in close
  if (opponent.y < -60 && dist < 175 && ai.y === 0 && Math.random() < blockSkill * 0.65) {
    if (ai.fury >= 100 && Math.random() < 0.3) {
      input.superJust = true;
      input.super = true;
    } else {
      input.heavyJust = true;
      input.heavy = true;
    }
    return input;
  }

  // Super opportunistically at medium/close range
  if (ai.fury >= 100 && dist < 260 && Math.random() < (difficulty === 'hard' ? 0.032 : difficulty === 'normal' ? 0.015 : 0.006)) {
    input.superJust = true;
    input.super = true;
    return input;
  }

  // Special move at range or close pressure
  if (ai.specialCooldown <= 0) {
    const canFire =
      (ai.config.specialType === 'projectile' || ai.config.specialType === 'slash' || ai.config.specialType === 'quake') &&
      dist > 260 &&
      dist < 760;
    const canLunge = ai.config.specialType === 'lunge' && dist > 180 && dist < 440;
    if ((canFire || canLunge) && Math.random() < (difficulty === 'hard' ? 0.042 : difficulty === 'normal' ? 0.022 : 0.01)) {
      input.specialJust = true;
      input.special = true;
      return input;
    }
  }

  // Execute movement plan
  if (memory.currentPlan === 'approach') {
    setFwd();
    if (dist > 290 && Math.random() < (difficulty === 'hard' ? 0.05 : 0.022)) {
      input.dashFwdJust = true;
    } else if (dist > 190 && dist < 340 && ai.y === 0 && Math.random() < 0.014 * aggro) {
      input.up = true;
      input.upJust = true;
    }
  } else if (memory.currentPlan === 'retreat') {
    setBack();
    if (dist < 140 && Math.random() < 0.03) {
      input.dashBackJust = true;
    }
  } else if (memory.currentPlan === 'footsie') {
    if (dist > 240) setFwd();
    else if (dist < 125) setBack();
  } else if (memory.currentPlan === 'block') {
    setBack();
    if (Math.random() < 0.28) input.down = true;
  } else if (memory.currentPlan === 'pressure') {
    if (dist > 135) setFwd();
  }

  // Attacks when in range
  if (ai.y < -30 && dist < 175 && Math.random() < 0.09) {
    if (Math.random() < 0.55) {
      input.heavyJust = true;
      input.heavy = true;
    } else {
      input.lightJust = true;
      input.light = true;
    }
    return input;
  }

  if (dist < 145 && Math.random() < (difficulty === 'hard' ? 0.13 : difficulty === 'normal' ? 0.075 : 0.038)) {
    const r = Math.random();
    if (r < 0.42) {
      input.lightJust = true;
      input.light = true;
    } else if (r < 0.68) {
      input.heavyJust = true;
      input.heavy = true;
    } else if (r < 0.86) {
      input.down = true;
      input.heavyJust = true;
      input.heavy = true;
    } else {
      input.down = true;
      input.lightJust = true;
      input.light = true;
    }
  } else if (dist < 195 && dist >= 145 && Math.random() < (difficulty === 'hard' ? 0.06 : 0.025)) {
    input.heavyJust = true;
    input.heavy = true;
  }

  return input;
}
