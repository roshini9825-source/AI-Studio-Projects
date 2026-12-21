import {
  BACKDROP_URLS,
  DIFFICULTY_CONFIG,
  LEVELS_PER_REALM,
  TILE,
  TOTAL_LEVELS,
  getLevelScaling,
  getStageModifier,
  getThreatTier,
} from './constants';
import type {
  BiomeId,
  Checkpoint,
  Collectible,
  Difficulty,
  Enemy,
  EnemyKind,
  FallingRock,
  LevelData,
  LevelMeta,
  MovingPlatform,
  Platform,
  PropKind,
  RealmInfo,
  SecretWall,
  Spike,
  StealthZone,
  TreasureChest,
  WaterZone,
  WorldProp,
} from './types';

export const REALM_INFOS: RealmInfo[] = [
  {
    index: 1,
    name: 'Bamboo Forest',
    shortName: 'Bamboo',
    biome: 'bamboo_forest',
    description: 'Slip through misty moonlit groves, cross wooden bridges, and outmaneuver patrolling scouts.',
    backdropUrl: BACKDROP_URLS.bamboo_forest,
    startLevel: 1,
    endLevel: 40,
  },
  {
    index: 2,
    name: 'Japanese Village',
    shortName: 'Village',
    biome: 'japanese_village',
    description: 'Scale lantern-lit pagoda rooftops at dusk while evading archers and canal traps.',
    backdropUrl: BACKDROP_URLS.japanese_village,
    startLevel: 41,
    endLevel: 80,
  },
  {
    index: 3,
    name: 'Dark Mountain',
    shortName: 'Mountain',
    biome: 'dark_mountain',
    description: 'Brave storm-swept cliffs, falling boulders, and rival shinobi lurking in the rain.',
    backdropUrl: BACKDROP_URLS.dark_mountain,
    startLevel: 81,
    endLevel: 120,
  },
  {
    index: 4,
    name: 'Underground Cave',
    shortName: 'Cave',
    biome: 'underground_cave',
    description: 'Descend into jade-lit caverns packed with stalactites, spike vaults, and hidden passages.',
    backdropUrl: BACKDROP_URLS.underground_cave,
    startLevel: 121,
    endLevel: 160,
  },
  {
    index: 5,
    name: 'Ancient Ninja Temple',
    shortName: 'Temple',
    biome: 'ninja_temple',
    description: 'Ascend the burning shrine sanctuary and confront the Iron Shogun and his elite order.',
    backdropUrl: BACKDROP_URLS.ninja_temple,
    startLevel: 161,
    endLevel: 200,
  },
  {
    index: 6,
    name: 'Enemy Samurai Castle',
    shortName: 'Castle',
    biome: 'samurai_castle',
    description: 'Storm the blood-moon fortress and defeat Lord Kageyama on the rooftop.',
    backdropUrl: BACKDROP_URLS.samurai_castle,
    startLevel: 201,
    endLevel: 240,
  },
];

const STAGE_NAMES_BY_REALM: Record<BiomeId, string[]> = {
  bamboo_forest: [
    'Whispering Grove',
    'Mistfall Crossing',
    'Emerald Thicket',
    'Lantern Brook',
    'Grove Vanguard',
    'Mossy Ravine',
    'Silent Canopies',
    'Reedbridge Watch',
    'Moonlit Glade',
    'Fang of the Forest',
  ],
  japanese_village: [
    'Lantern Gate',
    'Sunset Eaves',
    'Koi Canal',
    'Paper Alley',
    'Dusk Enforcer',
    'Pagoda Ridge',
    'Sakura Courtyard',
    'Bell-Tower Run',
    'Market Roofs',
    'Shadow of the Ward',
  ],
  dark_mountain: [
    'Storm Trailhead',
    'Rain-Slick Ledge',
    'Thunder Crag',
    'Howling Gorge',
    'Iron Cliffwarden',
    'Wind-Swept Spine',
    'Boulder Ascent',
    'Lightning Bridge',
    'Cloudbreak Pass',
    'Tempest Shinobi',
  ],
  underground_cave: [
    'Jade Entrance',
    'Dripstone Hollow',
    'Echoing Cistern',
    'Crystal Arch',
    'Cavern Executioner',
    'Subterranean River',
    'Stalactite Vault',
    'Lantern Mines',
    'Obsidian Chasm',
    'Abyssal Phantom',
  ],
  ninja_temple: [
    'Temple Steps',
    'Brazier Court',
    'Crimson Cloister',
    'Sacred Belfry',
    'Shrine Blade',
    'Incense Terrace',
    'Torii Gauntlet',
    'Scroll Vault',
    'Hall of Masters',
    'Kurogane Sanctum',
  ],
  samurai_castle: [
    'Outer Drawbridge',
    'Blood-Moon Moat',
    'Iron Ramparts',
    'Garrison Hall',
    'Fortress Breaker',
    'Banner Battlement',
    'Watchtower Lifts',
    'Hall of Blades',
    'Crimson Keep',
    'Eclipse of Kageyama',
  ],
};

const CHAPTER_PREFIXES_BY_REALM: Record<BiomeId, [string, string, string, string]> = {
  bamboo_forest: ['', 'Deepwood', 'Twilight', 'Hollow'],
  japanese_village: ['', 'Outer', 'Midnight', 'Ember'],
  dark_mountain: ['', 'Upper', 'Blackpeak', 'Gale'],
  underground_cave: ['', 'Sunken', 'Flooded', 'Deep'],
  ninja_temple: ['', 'Inner', 'Gilded', 'Ashen'],
  samurai_castle: ['', 'Upper', 'Obsidian', 'Sovereign'],
};

const SIGNATURE_BOSSES: Record<number, { name: string; kind: 'boss_samurai' | 'boss_ninja' }> = {
  5: { name: 'Tetsu, Grove Warden', kind: 'boss_samurai' },
  10: { name: 'Kiri, Mist Fang', kind: 'boss_ninja' },
  40: { name: 'Jiro, Elder Fang', kind: 'boss_ninja' },
  45: { name: 'Goro, Dusk Enforcer', kind: 'boss_samurai' },
  80: { name: 'Akane, Roof Phantom', kind: 'boss_ninja' },
  85: { name: 'Raiden, Cliff Warlord', kind: 'boss_samurai' },
  120: { name: 'Hayate, Storm Shinobi', kind: 'boss_ninja' },
  125: { name: 'Iwao, Stone Executioner', kind: 'boss_samurai' },
  160: { name: 'Yami, Abyssal Shadow', kind: 'boss_ninja' },
  165: { name: 'Soren, Shrine Blade', kind: 'boss_ninja' },
  200: { name: 'Kurogane, Iron Shogun', kind: 'boss_samurai' },
  205: { name: 'Onimaru, Blood Shogun', kind: 'boss_samurai' },
  240: { name: 'Lord Kageyama', kind: 'boss_ninja' },
};

const BOSS_NAMES_POOL = [
  'Kaito', 'Haru', 'Renji', 'Takumi', 'Shinzo', 'Nobu', 'Daiki', 'Kenshin',
  'Riku', 'Yukio', 'Masa', 'Fumio', 'Tora', 'Kaze', 'Hideo', 'Sato',
  'Kazuki', 'Naoto', 'Shigeru', 'Tatsuo', 'Jin', 'Ryuu', 'Hideki', 'Koji',
  'Seiji', 'Isamu', 'Morio', 'Genda', 'Aoi', 'Katsuo', 'Shun', 'Ichiro',
  'Yutaka', 'Hiro', 'Benjiro', 'Chiyo', 'Eiji', 'Fuyuki',
];

const BOSS_TITLES_BY_BIOME: Record<BiomeId, { samurai: string[]; ninja: string[] }> = {
  bamboo_forest: {
    samurai: ['Bamboo Sentinel', 'Grove Captain', 'Moss Warlord', 'Reed Guardian'],
    ninja: ['Canopy Stalker', 'Mist Blade', 'Silent Viper', 'Leaf Phantom'],
  },
  japanese_village: {
    samurai: ['Canal Warden', 'Ward Commander', 'Market Enforcer', 'Lantern General'],
    ninja: ['Eave Runner', 'Alley Shadow', 'Belfry Fang', 'Night Courier'],
  },
  dark_mountain: {
    samurai: ['Crag Champion', 'Ridge Breaker', 'Thunder Knight', 'Gorge Captain'],
    ninja: ['Wind Assassin', 'Lightning Step', 'Cloud Reaver', 'Tempest Claw'],
  },
  underground_cave: {
    samurai: ['Cavern Crusher', 'Jade Guard', 'Basalt Giant', 'Hollow Warden'],
    ninja: ['Tunnel Shade', 'Echo Stalker', 'Crystal Fang', 'Void Crawler'],
  },
  ninja_temple: {
    samurai: ['Belfry Titan', 'Shrine Champion', 'Incense General', 'Cloister Brute'],
    ninja: ['Scroll Keeper', 'Ashen Master', 'Sanctum Blade', 'Ember Monk'],
  },
  samurai_castle: {
    samurai: ['Rampart Lord', 'Keep Destroyer', 'Steel Shogun', 'Crimson Regent'],
    ninja: ['Throne Shadow', 'Moon Executioner', 'Keep Phantom', 'Imperial Fang'],
  },
};

function getBossMeta(levelIndex: number, biome: BiomeId): { name: string; kind: 'boss_samurai' | 'boss_ninja' } | undefined {
  if (levelIndex % 5 !== 0) return undefined;
  const sig = SIGNATURE_BOSSES[levelIndex];
  if (sig) return sig;
  const bossSlot = Math.floor(levelIndex / 5); // 1..48
  const kind: 'boss_samurai' | 'boss_ninja' = bossSlot % 2 === 1 ? 'boss_samurai' : 'boss_ninja';
  const name = BOSS_NAMES_POOL[(bossSlot - 1) % BOSS_NAMES_POOL.length];
  const titles = BOSS_TITLES_BY_BIOME[biome][kind === 'boss_samurai' ? 'samurai' : 'ninja'];
  const title = titles[Math.floor((bossSlot - 1) / 2) % titles.length];
  return { name: `${name}, ${title}`, kind };
}

const STAGE_MOOD_TINTS = [
  '',
  'rgba(14, 28, 54, 0.1)',
  'rgba(46, 26, 18, 0.09)',
  'rgba(14, 42, 38, 0.09)',
  'rgba(36, 14, 34, 0.1)',
];

export const LEVEL_METAS: LevelMeta[] = Array.from({ length: TOTAL_LEVELS }, (_, i) => {
  const index = i + 1;
  const realmIdx = Math.floor(i / LEVELS_PER_REALM);
  const stageInRealm = (i % LEVELS_PER_REALM) + 1;
  const chapterInRealm = Math.floor((stageInRealm - 1) / 10); // 0..3
  const stageInChapter = ((stageInRealm - 1) % 10) + 1; // 1..10
  const realm = REALM_INFOS[realmIdx];
  const boss = getBossMeta(index, realm.biome);
  const modifier = getStageModifier(index);
  const threat = getThreatTier(index);
  const baseName = STAGE_NAMES_BY_REALM[realm.biome][stageInChapter - 1];
  const prefix = CHAPTER_PREFIXES_BY_REALM[realm.biome][chapterInRealm];
  const stageName = prefix ? `${prefix} ${baseName}` : baseName;
  const atmosphereTint =
    index === 1 || stageInRealm === 1
      ? ''
      : boss
      ? 'rgba(42, 8, 16, 0.13)'
      : STAGE_MOOD_TINTS[(index * 3 + realmIdx + chapterInRealm) % STAGE_MOOD_TINTS.length];
  return {
    index,
    realmIndex: realm.index,
    realmName: realm.name,
    stageInRealm,
    name: stageName,
    biome: realm.biome,
    description: boss
      ? `Confront ${boss.name} inside the ${realm.name.toLowerCase()}.`
      : realm.description,
    backdropUrl: realm.backdropUrl,
    hasBoss: Boolean(boss),
    bossName: boss?.name,
    bossKind: boss?.kind,
    modifier,
    threatTier: threat.index,
    threatLabel: threat.label,
    atmosphereTint,
  };
});

const T = TILE;
const ROWS = 18;
const WORLD_H = ROWS * T;

interface Builder {
  platforms: Platform[];
  movingPlatforms: MovingPlatform[];
  spikes: Spike[];
  water: WaterZone[];
  fallingRocks: FallingRock[];
  secretWalls: SecretWall[];
  stealthZones: StealthZone[];
  checkpoints: Checkpoint[];
  chests: TreasureChest[];
  collectibles: Collectible[];
  props: WorldProp[];
  enemies: Enemy[];
  hints: { x: number; y: number; text: string }[];
  ground: (c: number, r: number, w: number, h?: number, style?: Platform['style']) => void;
  plat: (c: number, r: number, w: number, h?: number, style?: Platform['style']) => void;
  wall: (c: number, r: number, w: number, h: number, style?: Platform['style']) => void;
  bridge: (c: number, r: number, w: number) => void;
  mover: (c1: number, r1: number, c2: number, r2: number, w: number, speed?: number) => void;
  spikesUp: (c: number, standRow: number, count: number) => void;
  waterPool: (c: number, topRow: number, w: number, h?: number) => void;
  rock: (c: number, r: number, rangeCols?: number) => void;
  secret: (c: number, r: number, w: number, h: number) => void;
  stealth: (c: number, standRow: number, w: number, h?: number) => void;
  checkpoint: (c: number, standRow: number) => void;
  chest: (c: number, standRow: number, coins: number, diamonds: number, isSecret?: boolean) => void;
  coin: (c: number, r: number) => void;
  diamond: (c: number, r: number) => void;
  coinRow: (c: number, r: number, count: number, step?: number) => void;
  coinArc: (c: number, baseR: number, count: number, spanCols: number, peakLift: number) => void;
  enemy: (kind: EnemyKind, c: number, standRow: number, minC: number, maxC: number) => void;
  prop: (kind: PropKind, c: number, standRow: number, scale?: number, flip?: boolean) => void;
  hint: (c: number, r: number, text: string) => void;
}

function createEnemy(
  id: number,
  kind: EnemyKind,
  c: number,
  standRow: number,
  minC: number,
  maxC: number,
  hpMult: number
): Enemy {
  const specs: Record<
    EnemyKind,
    { w: number; h: number; hp: number; score: number; coins: number; isBoss: boolean; name?: string }
  > = {
    samurai: { w: 34, h: 54, hp: 70, score: 150, coins: 4, isBoss: false },
    archer: { w: 28, h: 48, hp: 46, score: 140, coins: 3, isBoss: false },
    ninja: { w: 28, h: 46, hp: 62, score: 200, coins: 5, isBoss: false },
    bat: { w: 34, h: 24, hp: 32, score: 100, coins: 2, isBoss: false },
    boss_samurai: {
      w: 68,
      h: 108,
      hp: 460,
      score: 1800,
      coins: 28,
      isBoss: true,
      name: 'Kurogane, Iron Shogun',
    },
    boss_ninja: {
      w: 44,
      h: 66,
      hp: 520,
      score: 2600,
      coins: 40,
      isBoss: true,
      name: 'Lord Kageyama',
    },
  };
  const s = specs[kind];
  const maxHp = Math.round(s.hp * hpMult);
  const y = kind === 'bat' ? standRow * T : standRow * T - s.h;
  return {
    id,
    kind,
    name: s.name,
    isBoss: s.isBoss,
    x: c * T,
    y,
    w: s.w,
    h: s.h,
    vx: 0,
    vy: 0,
    facing: -1,
    hp: maxHp,
    maxHp,
    patrolMinX: minC * T,
    patrolMaxX: maxC * T,
    homeY: y,
    state: 'patrol',
    stateTimer: 0,
    attackCooldown: s.isBoss ? 1.0 : 0.4 + (id % 4) * 0.18,
    hitFlash: 0,
    animTime: id * 0.7,
    grounded: false,
    alpha: 1,
    alerted: false,
    confusedTimer: 0,
    phase: 1,
    attackPattern: 0,
    didDealDamage: false,
    deathTimer: 0,
    scoreValue: s.score,
    coinDrop: s.coins,
  };
}

function defaultStyleForBiome(biome: BiomeId): Platform['style'] {
  switch (biome) {
    case 'bamboo_forest':
      return 'earth';
    case 'japanese_village':
      return 'wood';
    case 'dark_mountain':
      return 'stone';
    case 'underground_cave':
      return 'moss';
    case 'ninja_temple':
      return 'stone';
    case 'samurai_castle':
      return 'castle';
  }
}

function makeBuilder(biome: BiomeId, difficulty: Difficulty, levelHpScale = 1): Builder {
  const platforms: Platform[] = [];
  const movingPlatforms: MovingPlatform[] = [];
  const spikes: Spike[] = [];
  const water: WaterZone[] = [];
  const fallingRocks: FallingRock[] = [];
  const secretWalls: SecretWall[] = [];
  const stealthZones: StealthZone[] = [];
  const checkpoints: Checkpoint[] = [];
  const chests: TreasureChest[] = [];
  const collectibles: Collectible[] = [];
  const props: WorldProp[] = [];
  const enemies: Enemy[] = [];
  const hints: { x: number; y: number; text: string }[] = [];

  const defStyle = defaultStyleForBiome(biome);
  const hpMult = DIFFICULTY_CONFIG[difficulty].enemyHp * levelHpScale;
  let nextId = 1;

  return {
    platforms,
    movingPlatforms,
    spikes,
    water,
    fallingRocks,
    secretWalls,
    stealthZones,
    checkpoints,
    chests,
    collectibles,
    props,
    enemies,
    hints,
    ground(c, r, w, h = ROWS - r, style = defStyle) {
      platforms.push({ x: c * T, y: r * T, w: w * T, h: h * T, kind: 'solid', style });
    },
    plat(c, r, w, h = 1, style = defStyle) {
      platforms.push({ x: c * T, y: r * T, w: w * T, h: h * T, kind: 'solid', style });
    },
    wall(c, r, w, h, style = defStyle) {
      platforms.push({ x: c * T, y: r * T, w: w * T, h: h * T, kind: 'wall', style });
    },
    bridge(c, r, w) {
      platforms.push({ x: c * T, y: r * T, w: w * T, h: 16, kind: 'bridge', style: 'wood' });
    },
    mover(c1, r1, c2, r2, w, speed = 110) {
      movingPlatforms.push({
        x: c1 * T,
        y: r1 * T,
        w: w * T,
        h: 18,
        startX: c1 * T,
        startY: r1 * T,
        endX: c2 * T,
        endY: r2 * T,
        speed,
        phase: 0,
        prevX: c1 * T,
        prevY: r1 * T,
        vx: 0,
        vy: 0,
      });
    },
    spikesUp(c, standRow, count) {
      spikes.push({ x: c * T + 2, y: standRow * T - 18, w: count * T - 4, h: 18, dir: 'up' });
    },
    waterPool(c, topRow, w, h = ROWS - topRow) {
      water.push({ x: c * T, y: topRow * T + 10, w: w * T, h: h * T });
    },
    rock(c, r, rangeCols = 3.2) {
      fallingRocks.push({
        id: nextId++,
        x: c * T + 4,
        y: r * T,
        originX: c * T + 4,
        originY: r * T,
        w: 40,
        h: 40,
        vy: 0,
        state: 'idle',
        timer: 0,
        triggerRangeX: rangeCols * T,
        respawnDelay: 5.2,
      });
    },
    secret(c, r, w, h) {
      secretWalls.push({
        id: nextId++,
        x: c * T,
        y: r * T,
        w: w * T,
        h: h * T,
        revealed: false,
        opacity: 1,
        counted: false,
      });
    },
    stealth(c, standRow, w, h = 2) {
      stealthZones.push({ x: c * T, y: (standRow - h) * T, w: w * T, h: h * T });
    },
    checkpoint(c, standRow) {
      checkpoints.push({ id: nextId++, x: c * T, y: standRow * T - 64, activated: false });
    },
    chest(c, standRow, coins, diamonds, isSecret = false) {
      chests.push({
        id: nextId++,
        x: c * T + 6,
        y: standRow * T - 32,
        opened: false,
        coins,
        diamonds,
        isSecret,
      });
    },
    coin(c, r) {
      collectibles.push({
        id: nextId++,
        kind: 'coin',
        x: c * T + T * 0.5,
        y: r * T + T * 0.5,
        vx: 0,
        vy: 0,
        baseY: r * T + T * 0.5,
        phase: nextId * 0.45,
        collected: false,
      });
    },
    diamond(c, r) {
      collectibles.push({
        id: nextId++,
        kind: 'diamond',
        x: c * T + T * 0.5,
        y: r * T + T * 0.5,
        vx: 0,
        vy: 0,
        baseY: r * T + T * 0.5,
        phase: nextId * 0.6,
        collected: false,
      });
    },
    coinRow(c, r, count, step = 1) {
      for (let i = 0; i < count; i++) {
        this.coin(c + i * step, r);
      }
    },
    coinArc(c, baseR, count, spanCols, peakLift) {
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const lift = Math.sin(t * Math.PI) * peakLift;
        this.coin(c + t * spanCols, baseR - lift);
      }
    },
    enemy(kind, c, standRow, minC, maxC) {
      enemies.push(createEnemy(nextId++, kind, c, standRow, minC, maxC, hpMult));
    },
    prop(kind, c, standRow, scale = 1, flip = false) {
      props.push({ kind, x: c * T, y: standRow * T, scale, flip });
    },
    hint(c, r, text) {
      hints.push({ x: c * T, y: r * T, text });
    },
  };
}

function applyLevelProgression(data: LevelData, meta: LevelMeta, difficulty: Difficulty): LevelData {
  const scaling = getLevelScaling(meta.index, difficulty, meta.modifier);
  const diffHp = DIFFICULTY_CONFIG[difficulty].enemyHp;
  const levelOnlyHp = scaling.hpMult / Math.max(0.1, diffHp);
  const t = (meta.index - 1) / (TOTAL_LEVELS - 1);
  const rng = mulberry32(meta.index * 7919 + 424242);

  for (const e of data.enemies) {
    let hp = Math.round(e.maxHp * levelOnlyHp);
    if (e.isBoss && meta.index <= 40) {
      // Ease early mid-bosses before the player has stacked permanent upgrades
      hp = Math.round(hp * 0.72);
    }
    e.maxHp = Math.max(12, hp);
    e.hp = e.maxHp;
    e.scoreValue = Math.round(e.scoreValue * (1 + t * 0.95));
    e.coinDrop = Math.round(e.coinDrop + t * (e.isBoss ? 18 : 3));

    // Deterministic elite veteran promotion for non-boss enemies
    if (!e.isBoss && e.kind !== 'bat' && scaling.eliteChance > 0 && rng() < scaling.eliteChance) {
      e.isElite = true;
      e.maxHp = Math.round(e.maxHp * 1.45);
      e.hp = e.maxHp;
      e.scoreValue = Math.round(e.scoreValue * 1.6);
      e.coinDrop += 3;
    }
  }

  for (const r of data.fallingRocks) {
    r.respawnDelay = scaling.rockRespawnDelay;
  }

  if (scaling.moverSpeedMult !== 1) {
    for (const mp of data.movingPlatforms) {
      mp.speed = Math.round(mp.speed * scaling.moverSpeedMult);
    }
  }

  if (meta.bossName) {
    for (const e of data.enemies) {
      if (e.isBoss) e.name = meta.bossName;
    }
    if (data.bossArena) {
      data.bossArena.bossName = meta.bossName;
    }
  }

  return { ...data, meta };
}

export function buildLevel(index: number, difficulty: Difficulty): LevelData {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(index)));
  const meta = LEVEL_METAS[clamped - 1];

  // Signature handcrafted showcase stages anchoring the 240-level campaign
  if (clamped === 1) return applyLevelProgression(buildLevel1(difficulty), meta, difficulty);
  if (clamped === 41) return applyLevelProgression(buildLevel2(difficulty), meta, difficulty);
  if (clamped === 81) return applyLevelProgression(buildLevel3(difficulty), meta, difficulty);
  if (clamped === 121) return applyLevelProgression(buildLevel4(difficulty), meta, difficulty);
  if (clamped === 200) return applyLevelProgression(buildLevel5(difficulty), meta, difficulty);
  if (clamped === 240) return applyLevelProgression(buildLevel6(difficulty), meta, difficulty);

  return applyLevelProgression(buildProceduralLevel(meta, difficulty), meta, difficulty);
}

// ============================================================================
// LEVEL 1: BAMBOO FOREST (98 cols)
// ============================================================================
function buildLevel1(difficulty: Difficulty): LevelData {
  const b = makeBuilder('bamboo_forest', difficulty);
  const cols = 98;

  // Starting sanctuary grove
  b.ground(0, 14, 15);
  b.prop('torii', 1.5, 14, 0.95);
  b.prop('lantern', 5, 14);
  b.prop('bamboo_cluster', 8, 14, 1.2);
  b.prop('sign_arrow', 12, 14);
  b.hint(3.5, 10.6, 'A/D Move  ·  Space Jump / Double Jump');
  b.coinRow(7, 13, 4);

  // First gentle stream & bridge
  b.waterPool(15, 14, 5);
  b.bridge(15, 14, 5);
  b.coinArc(15.5, 12.6, 4, 3.6, 1.2);

  // Patrol clearing with stealth bamboo
  b.ground(20, 14, 14);
  b.stealth(22, 14, 3, 2);
  b.hint(23.2, 10.4, 'Left Click / J Katana  ·  Right Click Aim & Throw  ·  C Stealth');
  b.prop('lantern', 21, 14);
  b.enemy('samurai', 28, 14, 24, 33);
  b.plat(26, 11, 5, 1, 'wood');
  b.coinRow(27, 10, 3);

  // Secret cliff alcove above platform (hidden bamboo wall)
  b.ground(34, 10, 10, 8, 'earth');
  b.plat(34, 14, 10, 4); // base
  // Carve lower secret passage on the left face of col 34..39
  b.platforms.pop();
  b.platforms.pop();
  // Proper secret chamber at rows 12..14 inside cols 34..42
  b.ground(34, 14, 9, 4); // floor
  b.plat(34, 10, 9, 2); // roof over passage (row 10..12, open 12..14!)
  b.wall(42, 10, 1, 4); // back wall
  b.secret(34, 12, 1, 2); // walk or slash through!
  b.chest(39, 14, 35, 1, true);
  b.coinRow(36, 13, 2);
  // Top path over col 34..42
  b.prop('bamboo_cluster', 36, 10);
  b.enemy('archer', 40, 10, 36, 41.5);
  b.coinRow(35.5, 9, 3);

  // Step down & checkpoint 1
  b.ground(43, 13, 8);
  b.checkpoint(46, 13);
  b.prop('lantern', 49, 13);
  b.hint(46.5, 9.6, 'Shift Dash  ·  Climb walls with W/Up');

  // Water chasm with moving platform
  b.waterPool(51, 14, 11);
  b.mover(52.5, 12.5, 58, 12.5, 3, 105);
  b.coinArc(54, 10.6, 5, 4.5, 1.3);

  // Wall-jump bamboo canyon
  b.ground(62, 13, 10);
  b.wall(65, 8, 1, 5, 'bamboo');
  b.wall(69, 6, 1, 5, 'bamboo');
  b.plat(70, 8, 4, 1, 'wood');
  b.diamond(71.5, 6.8);
  b.spikesUp(66.5, 13, 2);
  b.coinRow(66.5, 10, 1);
  b.coinRow(67.5, 8.5, 1);
  b.coinRow(66.5, 7, 1);
  b.enemy('samurai', 70, 13, 69, 71.5);

  // Checkpoint 2 & upper/lower split
  b.ground(72, 13, 7);
  b.checkpoint(75, 13);
  b.prop('pine', 73, 13, 1.1);

  // Falling rock ridge + enemies
  b.ground(79, 14, 19);
  b.plat(80, 10.5, 4, 1, 'wood');
  b.rock(82, 5.5, 3);
  b.stealth(80.5, 14, 2.5, 2);
  b.enemy('samurai', 86, 14, 82, 91);
  b.enemy('archer', 91, 14, 89, 93);
  b.bridge(85, 10.5, 6);
  b.coinRow(86, 9.5, 4);
  b.prop('lantern', 93, 14);
  b.prop('bamboo_cluster', 96, 14, 1.3);

  // Second secret high chest on hidden ledge
  b.plat(89, 7, 4, 1, 'wood');
  b.secret(88, 5, 1, 2);
  b.chest(91, 7, 30, 1, true);

  // Exit gate
  return {
    meta: LEVEL_METAS[0],
    width: cols * T,
    height: WORLD_H,
    spawn: { x: 2 * T, y: 14 * T - 52 },
    exit: { x: 94.5 * T, y: 14 * T - 104, w: 72, h: 104 },
    ...extract(b),
  };
}

// ============================================================================
// LEVEL 2: JAPANESE VILLAGE (104 cols)
// ============================================================================
function buildLevel2(difficulty: Difficulty): LevelData {
  const b = makeBuilder('japanese_village', difficulty);
  const cols = 104;

  // Village gate entrance
  b.ground(0, 14, 14, 4, 'stone');
  b.prop('torii', 1.5, 14);
  b.prop('sakura', 5.5, 14, 1.15);
  b.prop('lantern', 10, 14);
  b.coinRow(6, 13, 4);
  b.hint(4, 10.5, 'S / Down while running to Slide  ·  L Smoke Bomb');

  // Canal & rooftop crossing
  b.waterPool(14, 14, 6);
  b.bridge(14, 14, 6);
  b.plat(13, 11, 5, 1, 'roof');
  b.coinRow(14, 10, 3);
  b.enemy('archer', 22, 14, 20.5, 25);

  // First town courtyard with low slide archway
  b.ground(20, 14, 16, 4, 'stone');
  b.plat(26, 10, 4, 3, 'wood'); // 1-tile (48px) gap underneath for crouch/slide/run
  b.plat(25, 9, 6, 1, 'roof');
  b.coinRow(26.5, 13, 3);
  b.coinRow(26, 8, 4);
  b.enemy('samurai', 32, 14, 29, 35);
  b.stealth(21, 14, 2.5, 2);
  b.prop('lantern', 24, 14);
  b.prop('lantern', 34, 14);

  // Secret cellar tucked behind stone facade at cols 36..44
  b.ground(36, 14, 9, 4, 'stone');
  b.plat(36, 10, 9, 2, 'roof');
  b.wall(44, 10, 1, 4, 'wood');
  b.secret(36, 12, 1, 2);
  b.chest(41, 14, 45, 1, true);
  b.diamond(39, 13);
  // Roof above secret
  b.enemy('archer', 41, 10, 37, 43);
  b.enemy('bat', 39, 7, 36, 45);
  b.coinRow(37, 9, 3);

  // Checkpoint 1 on plaza
  b.ground(45, 13, 7, 5, 'stone');
  b.checkpoint(48, 13);
  b.prop('sakura', 50, 13, 1.0);

  // Rising pagoda rooftops over canal
  b.waterPool(52, 14, 18);
  b.plat(54, 12, 4, 1, 'roof');
  b.coinRow(54.5, 11, 3);
  b.plat(60, 10, 4, 1, 'roof');
  b.enemy('archer', 62, 10, 60.5, 63.5);
  b.mover(65, 10, 65, 13, 3, 95);
  b.enemy('bat', 58, 8, 54, 65);
  b.coinArc(61, 8, 4, 4, 1.2);
  b.plat(65.5, 6.5, 4, 1, 'roof');
  b.diamond(67, 5.2);

  // Market bridge & falling tiles
  b.ground(70, 13, 12, 5, 'stone');
  b.bridge(72, 10, 8);
  b.rock(74, 5, 3);
  b.rock(79, 5, 3);
  b.spikesUp(75.5, 13, 2);
  b.enemy('samurai', 73, 13, 70.5, 74.8);
  b.enemy('samurai', 79, 13, 78, 81.5);
  b.coinRow(73, 9, 6);
  b.prop('banner', 71, 13);
  b.prop('banner', 81, 13);

  // Checkpoint 2
  b.ground(82, 13, 6, 5, 'stone');
  b.checkpoint(84.5, 13);
  b.prop('lantern', 86, 13);

  // Final village square
  b.ground(88, 14, 16, 4, 'stone');
  b.stealth(89.5, 14, 2.5, 2);
  b.plat(91, 10.5, 5, 1, 'roof');
  b.enemy('archer', 93, 10.5, 91.5, 95.5);
  b.enemy('samurai', 95, 14, 90, 98.5);
  b.enemy('bat', 96, 8, 90, 100);
  // Secret upper eaves
  b.plat(97, 8, 4, 1, 'roof');
  b.secret(96, 6, 1, 2);
  b.chest(99, 8, 40, 1, true);

  b.prop('sakura', 99, 14, 1.2);
  b.prop('lantern', 102, 14);

  return {
    meta: LEVEL_METAS[1],
    width: cols * T,
    height: WORLD_H,
    spawn: { x: 2 * T, y: 14 * T - 52 },
    exit: { x: 100.5 * T, y: 14 * T - 104, w: 72, h: 104 },
    ...extract(b),
  };
}

// ============================================================================
// LEVEL 3: DARK MOUNTAIN (108 cols)
// ============================================================================
function buildLevel3(difficulty: Difficulty): LevelData {
  const b = makeBuilder('dark_mountain', difficulty);
  const cols = 108;

  // Stormy trailhead
  b.ground(0, 14, 12, 4, 'stone');
  b.prop('pine', 2, 14, 1.2);
  b.prop('rock', 6, 14);
  b.prop('lantern', 10, 14);
  b.coinRow(5, 13, 4);
  b.hint(4, 10.4, 'Q Switch Shuriken/Kunai  ·  E Shadow Tempest');

  // Chasm jump sequence with falling rocks
  b.waterPool(12, 15, 14);
  b.plat(14, 12.5, 4, 1, 'stone');
  b.rock(16, 4.5, 3);
  b.coinArc(14.5, 11, 3, 2.6, 0.9);
  b.plat(20, 11, 4, 1, 'stone');
  b.enemy('bat', 21, 7.5, 16, 25);
  b.coinRow(20.5, 10, 3);

  // Rival ninja ambush ridge
  b.ground(26, 12, 11, 6, 'stone');
  b.ground(37, 14, 3, 4, 'stone');
  b.stealth(27.5, 12, 2.5, 2);
  b.enemy('ninja', 33, 12, 28, 36);
  b.enemy('archer', 38, 14, 37.2, 39.2);
  b.bridge(30, 9, 6);
  b.coinRow(31, 8, 4);
  b.prop('pine', 29, 12, 1.0);
  b.prop('rock', 36, 12);

  // Cliff secret passage underneath ridge at cols 40..48
  b.ground(40, 14, 9, 4, 'stone');
  b.plat(40, 10, 9, 2, 'stone');
  b.wall(48, 10, 1, 4, 'stone');
  b.secret(40, 12, 1, 2);
  b.chest(45, 14, 55, 1, true);
  b.coinRow(42, 13, 2);
  // Upper cliff
  b.spikesUp(42, 10, 2);
  b.coinArc(41.5, 8.2, 3, 2.6, 1);
  b.enemy('samurai', 46, 10, 44.5, 48.5);

  // Checkpoint 1
  b.ground(49, 12, 7, 6, 'stone');
  b.checkpoint(52, 12);
  b.prop('lantern', 54, 12);

  // Vertical mountain ascent with moving lifts
  b.waterPool(56, 15, 16);
  b.mover(57, 12.5, 62, 10, 3, 115);
  b.plat(64, 9.5, 3, 1, 'stone');
  b.coinRow(64.5, 8.5, 2);
  b.mover(67.5, 9.5, 67.5, 13, 3, 105);
  b.enemy('bat', 62, 6.5, 57, 69);
  b.diamond(65, 6.2);

  // Boulder pass
  b.ground(72, 13, 14, 5, 'stone');
  b.rock(75, 4.5, 3.2);
  b.rock(80, 4.5, 3.2);
  b.rock(84, 4.5, 3.2);
  b.spikesUp(77, 13, 1);
  b.enemy('ninja', 79, 13, 73, 85);
  b.bridge(74, 9.5, 5);
  b.coinRow(75, 8.5, 3);
  b.prop('rock', 73, 13);

  // Checkpoint 2
  b.ground(86, 12, 6, 6, 'stone');
  b.checkpoint(88.5, 12);

  // Summit bridge & twin guards
  b.waterPool(92, 15, 4);
  b.bridge(92, 12, 4);
  b.ground(96, 12, 12, 6, 'stone');
  b.enemy('samurai', 99, 12, 96.5, 103);
  b.enemy('ninja', 102, 12, 97, 104);
  b.enemy('bat', 100, 7, 94, 105);
  // Secret upper peak ledge
  b.plat(98, 7.5, 4, 1, 'stone');
  b.secret(97, 5.5, 1, 2);
  b.chest(100, 7.5, 60, 1, true);
  b.prop('torii', 103.5, 12, 0.9);
  b.prop('pine', 106, 12, 1.2);

  return {
    meta: LEVEL_METAS[2],
    width: cols * T,
    height: WORLD_H,
    spawn: { x: 2 * T, y: 14 * T - 52 },
    exit: { x: 104 * T, y: 12 * T - 104, w: 72, h: 104 },
    ...extract(b),
  };
}

// ============================================================================
// LEVEL 4: UNDERGROUND CAVE (108 cols)
// ============================================================================
function buildLevel4(difficulty: Difficulty): LevelData {
  const b = makeBuilder('underground_cave', difficulty);
  const cols = 108;

  // Cave ceiling along entire cavern (row 0..2)
  b.plat(0, 0, cols, 2.5, 'stone');

  // Entrance chamber
  b.ground(0, 14, 13, 4, 'moss');
  b.prop('crystal', 3, 14, 1.1);
  b.prop('lantern', 8, 14);
  b.prop('crystal', 11, 14, 0.9);
  b.coinRow(5, 13, 4);

  // Stalactite tunnel & subterranean lake
  b.waterPool(13, 14.5, 10);
  b.plat(14.5, 12.5, 3, 1, 'moss');
  b.rock(16, 2.6, 3.2);
  b.plat(19.5, 11.5, 2.5, 1, 'moss');
  b.rock(20.5, 2.6, 3.2);
  b.enemy('bat', 18, 7.5, 14, 24);
  b.coinArc(15, 10.5, 4, 5, 1.2);

  // Crystal vault with spike floor & upper bridge
  b.ground(23, 14, 15, 4, 'moss');
  b.spikesUp(25, 14, 3);
  b.spikesUp(31, 14, 3);
  b.bridge(24.5, 11.5, 4);
  b.bridge(30.5, 11.5, 4);
  b.coinRow(25.5, 10.5, 2);
  b.coinRow(31.5, 10.5, 2);
  b.enemy('ninja', 29, 14, 28.2, 30.8);
  b.enemy('archer', 36, 14, 34.5, 37.5);
  b.prop('crystal', 24, 14, 0.8);
  b.prop('crystal', 35, 14, 1.2);

  // Wall-climb cavern shaft + secret alcove
  b.ground(38, 14, 10, 4, 'moss');
  b.wall(40, 7, 1, 5, 'stone');
  b.wall(44, 5, 1, 7, 'stone');
  // Hidden jade room behind left wall at bottom (walk from col 38)
  b.plat(45, 7, 4, 1, 'moss');
  b.secret(40, 12, 1, 2);
  b.chest(43, 14, 65, 1, true);
  b.diamond(41.5, 13);
  b.coinRow(41.5, 10, 1);
  b.coinRow(42.5, 8.5, 1);
  b.coinRow(41.5, 7, 1);
  b.plat(45, 10, 4, 1, 'moss');
  b.coinRow(46, 9, 2);

  // Checkpoint 1
  b.ground(48, 12, 7, 6, 'moss');
  b.checkpoint(51, 12);
  b.prop('lantern', 53, 12);
  b.prop('crystal', 49, 12, 1.0);

  // Moving stone barges over underground river
  b.waterPool(55, 15, 16);
  b.mover(56, 12.5, 62, 12.5, 3, 120);
  b.rock(60, 2.6, 3.2);
  b.mover(64, 11, 69, 13.5, 3, 115);
  b.enemy('bat', 61, 7.5, 56, 68);
  b.enemy('bat', 67, 8.5, 62, 71);
  b.coinRow(58, 10, 4);
  b.diamond(66, 8);

  // Guarded shrine chamber
  b.ground(71, 13, 15, 5, 'moss');
  b.stealth(72.5, 13, 3, 2);
  b.enemy('samurai', 77, 13, 73, 81);
  b.enemy('ninja', 83, 13, 79, 85.5);
  b.plat(75, 9.5, 6, 1, 'stone');
  b.enemy('archer', 78, 9.5, 75.5, 80.5);
  b.coinRow(76, 8.5, 4);
  b.rock(82, 2.6, 3.2);
  b.prop('crystal', 74, 13, 1.1);
  b.prop('brazier', 84, 13);

  // Checkpoint 2
  b.ground(86, 13, 6, 5, 'moss');
  b.checkpoint(88.5, 13);

  // Final gauntlet to temple ascent
  b.ground(92, 14, 16, 4, 'moss');
  b.spikesUp(94, 14, 2);
  b.bridge(93.5, 11, 4);
  b.enemy('samurai', 99, 14, 96.5, 102);
  b.enemy('ninja', 101, 14, 97, 103.5);
  b.plat(97, 8, 5, 1, 'stone');
  b.secret(96, 6, 1, 2);
  b.chest(100, 8, 70, 2, true);
  b.prop('crystal', 102, 14, 1.3);
  b.prop('brazier', 106, 14);

  return {
    meta: LEVEL_METAS[3],
    width: cols * T,
    height: WORLD_H,
    spawn: { x: 2 * T, y: 14 * T - 52 },
    exit: { x: 104 * T, y: 14 * T - 104, w: 72, h: 104 },
    ...extract(b),
  };
}

// ============================================================================
// LEVEL 5: ANCIENT NINJA TEMPLE (114 cols) — BOSS: GIANT SAMURAI (KUROGANE)
// ============================================================================
function buildLevel5(difficulty: Difficulty): LevelData {
  const b = makeBuilder('ninja_temple', difficulty);
  const cols = 114;

  // Temple steps
  b.ground(0, 14, 13, 4, 'stone');
  b.prop('torii', 1.5, 14, 1.05);
  b.prop('brazier', 5, 14);
  b.prop('brazier', 11, 14);
  b.coinRow(6, 13, 4);

  // Burning courtyard & shadow duel
  b.waterPool(13, 14.5, 4);
  b.bridge(13, 14, 4);
  b.ground(17, 14, 16, 4, 'stone');
  b.stealth(18.5, 14, 3, 2);
  b.enemy('ninja', 25, 14, 19, 29);
  b.enemy('samurai', 30, 14, 24, 32.5);
  b.plat(21, 10.5, 5, 1, 'roof');
  b.enemy('archer', 23.5, 10.5, 21.5, 25.5);
  b.coinRow(22, 9.5, 3);
  b.prop('pillar', 20, 14);
  b.prop('pillar', 28, 14);
  b.prop('banner', 32, 14);

  // Hidden reliquary chamber under bell platform
  b.ground(33, 14, 9, 4, 'stone');
  b.plat(33, 10, 9, 2, 'roof');
  b.wall(41, 10, 1, 4, 'stone');
  b.secret(33, 12, 1, 2);
  b.chest(38, 14, 75, 1, true);
  b.diamond(36, 13);
  // Upper bell balcony
  b.enemy('samurai', 38, 10, 34, 41);
  b.prop('brazier', 35, 10);

  // Checkpoint 1
  b.ground(42, 12, 7, 6, 'stone');
  b.checkpoint(45, 12);
  b.prop('lantern', 47, 12);

  // Sacred chasm with moving shrine lifts
  b.waterPool(49, 15, 14);
  b.mover(50, 12, 55, 9.5, 3, 125);
  b.mover(57, 9.5, 61, 12.5, 3, 125);
  b.enemy('bat', 55, 6.5, 50, 62);
  b.coinArc(52, 8.5, 5, 6, 1.4);

  // Inner cloister & wall-jump tower
  b.ground(63, 13, 14, 5, 'stone');
  b.spikesUp(66, 13, 2);
  b.bridge(65, 10, 4);
  b.rock(69, 4.5, 3);
  b.enemy('ninja', 72, 13, 68.5, 76);
  b.enemy('archer', 75, 10, 72.5, 76.5);
  b.plat(72, 10, 5, 1, 'roof');
  // Secret sanctuary loft
  b.plat(71, 6.5, 4, 1, 'roof');
  b.secret(70, 4.5, 1, 2);
  b.chest(73, 6.5, 80, 1, true);
  b.prop('banner', 64, 13);
  b.prop('brazier', 76, 13);

  // Pre-boss checkpoint 2 (with bonus health & coins!)
  b.ground(77, 13, 9, 5, 'stone');
  b.checkpoint(81, 13);
  b.prop('torii', 84, 13, 1.0);
  b.prop('brazier', 79, 13);
  b.coinRow(78, 12, 2);

  // BOSS ARENA: cols 86..113 (flat floor row 14, side tactical platforms)
  b.ground(86, 14, 28, 4, 'stone');
  b.bridge(91, 10.5, 4);
  b.bridge(103, 10.5, 4);
  b.prop('pillar', 89, 14);
  b.prop('brazier', 93, 14);
  b.prop('banner', 98, 14);
  b.prop('banner', 100, 14);
  b.prop('brazier', 105, 14);
  b.prop('pillar', 108, 14);
  b.enemy('boss_samurai', 103, 14, 88, 107);

  return {
    meta: LEVEL_METAS[4],
    width: cols * T,
    height: WORLD_H,
    spawn: { x: 2 * T, y: 14 * T - 52 },
    exit: { x: 109.5 * T, y: 14 * T - 104, w: 72, h: 104 },
    bossArena: {
      triggerX: 89 * T,
      leftWallX: 86 * T,
      rightWallX: 109 * T,
      bossName: 'Kurogane, Iron Shogun',
    },
    ...extract(b),
  };
}

// ============================================================================
// LEVEL 6: ENEMY SAMURAI CASTLE (120 cols) — FINAL BOSS: LORD KAGEYAMA
// ============================================================================
function buildLevel6(difficulty: Difficulty): LevelData {
  const b = makeBuilder('samurai_castle', difficulty);
  const cols = 120;

  // Drawbridge battlements
  b.ground(0, 14, 12, 4, 'castle');
  b.prop('banner', 2, 14);
  b.prop('brazier', 6, 14);
  b.prop('banner', 10, 14);
  b.coinRow(4, 13, 4);

  // Blood-moon moat & drawbridge
  b.waterPool(12, 14.5, 5);
  b.bridge(12, 14, 5);
  b.enemy('bat', 15, 9, 11, 20);

  // Outer fortress rampart
  b.ground(17, 14, 16, 4, 'castle');
  b.stealth(18.5, 14, 2.5, 2);
  b.enemy('samurai', 24, 14, 18, 28);
  b.enemy('ninja', 29, 14, 23, 32.5);
  b.plat(22, 10.5, 6, 1, 'roof');
  b.enemy('archer', 25, 10.5, 22.5, 27.5);
  b.rock(27, 4.5, 3);
  b.coinRow(23, 9.5, 4);
  b.prop('pillar', 20, 14);
  b.prop('brazier', 31, 14);

  // Castle treasury secret passage
  b.ground(33, 14, 9, 4, 'castle');
  b.plat(33, 10, 9, 2, 'castle');
  b.wall(41, 10, 1, 4, 'castle');
  b.secret(33, 12, 1, 2);
  b.chest(38, 14, 90, 2, true);
  b.diamond(36, 13);
  // Upper battlement
  b.spikesUp(35, 10, 2);
  b.enemy('samurai', 39, 10, 37.5, 41.5);

  // Checkpoint 1
  b.ground(42, 12, 7, 6, 'castle');
  b.checkpoint(45, 12);
  b.prop('brazier', 47, 12);

  // Fortress elevator gauntlet
  b.waterPool(49, 15, 16);
  b.mover(50, 12.5, 55, 9, 3, 130);
  b.plat(57, 9, 3, 1, 'roof');
  b.enemy('archer', 58.5, 9, 57.5, 59.5);
  b.mover(60.5, 10, 60.5, 13.5, 3, 125);
  b.enemy('bat', 54, 6, 49, 63);
  b.enemy('bat', 62, 7, 56, 65);
  b.coinRow(57.5, 7.8, 2);
  b.diamond(58.5, 5.8);

  // Elite hall of blades
  b.ground(65, 13, 17, 5, 'castle');
  b.spikesUp(68, 13, 2);
  b.spikesUp(75, 13, 2);
  b.bridge(67.5, 10, 3.5);
  b.bridge(74.5, 10, 3.5);
  b.enemy('ninja', 72, 13, 70.3, 74.7);
  b.enemy('samurai', 79, 13, 77.3, 81.5);
  b.rock(73, 4.5, 3);
  b.rock(79, 4.5, 3);
  b.prop('banner', 66, 13);
  b.prop('banner', 73, 13);
  b.prop('banner', 80, 13);
  // Secret rafter vault
  b.plat(72, 6.5, 5, 1, 'roof');
  b.secret(71, 4.5, 1, 2);
  b.chest(75, 6.5, 100, 2, true);

  // Pre-final-boss checkpoint 2
  b.ground(82, 13, 10, 5, 'castle');
  b.checkpoint(86, 13);
  b.prop('torii', 89.5, 13, 1.05);
  b.prop('brazier', 84, 13);
  b.prop('brazier', 90.5, 13);
  b.coinRow(83, 12, 3);

  // FINAL BOSS ROOFTOP ARENA: cols 92..119
  b.ground(92, 14, 28, 4, 'castle');
  b.bridge(96, 10.5, 4);
  b.bridge(109, 10.5, 4);
  b.bridge(102.5, 8.2, 4);
  b.prop('banner', 94, 14);
  b.prop('brazier', 98, 14);
  b.prop('pillar', 101, 14);
  b.prop('pillar', 108, 14);
  b.prop('brazier', 111, 14);
  b.prop('banner', 114, 14);
  b.enemy('boss_ninja', 109, 14, 94, 113);

  return {
    meta: LEVEL_METAS[5],
    width: cols * T,
    height: WORLD_H,
    spawn: { x: 2 * T, y: 14 * T - 52 },
    exit: { x: 115.5 * T, y: 14 * T - 104, w: 72, h: 104 },
    bossArena: {
      triggerX: 95 * T,
      leftWallX: 92 * T,
      rightWallX: 115 * T,
      bossName: 'Lord Kageyama',
    },
    ...extract(b),
  };
}

function extract(b: Builder) {
  return {
    platforms: b.platforms,
    movingPlatforms: b.movingPlatforms,
    spikes: b.spikes,
    water: b.water,
    fallingRocks: b.fallingRocks,
    secretWalls: b.secretWalls,
    stealthZones: b.stealthZones,
    checkpoints: b.checkpoints,
    chests: b.chests,
    collectibles: b.collectibles,
    props: b.props,
    enemies: b.enemies,
    hints: b.hints,
  };
}

// ============================================================================
// DETERMINISTIC SEEDED GENERATOR FOR LEVELS 2–59 (MATHEMATICALLY VERIFIED)
// ============================================================================
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface BiomeTheme {
  ground: Platform['style'];
  top: Platform['style'];
  wall: Platform['style'];
  isCave: boolean;
  decoA: PropKind;
  decoB: PropKind;
  light: PropKind;
}

function getBiomeTheme(biome: BiomeId): BiomeTheme {
  switch (biome) {
    case 'bamboo_forest':
      return { ground: 'earth', top: 'wood', wall: 'bamboo', isCave: false, decoA: 'bamboo_cluster', decoB: 'pine', light: 'lantern' };
    case 'japanese_village':
      return { ground: 'stone', top: 'roof', wall: 'wood', isCave: false, decoA: 'sakura', decoB: 'banner', light: 'lantern' };
    case 'dark_mountain':
      return { ground: 'stone', top: 'stone', wall: 'stone', isCave: false, decoA: 'pine', decoB: 'rock', light: 'lantern' };
    case 'underground_cave':
      return { ground: 'moss', top: 'stone', wall: 'stone', isCave: true, decoA: 'crystal', decoB: 'rock', light: 'lantern' };
    case 'ninja_temple':
      return { ground: 'stone', top: 'roof', wall: 'stone', isCave: false, decoA: 'pillar', decoB: 'banner', light: 'brazier' };
    case 'samurai_castle':
      return { ground: 'castle', top: 'roof', wall: 'castle', isCave: false, decoA: 'pillar', decoB: 'banner', light: 'brazier' };
  }
}

function pickMeleeEnemy(levelIndex: number, rng: () => number): EnemyKind {
  if (levelIndex <= 10) return 'samurai';
  if (levelIndex <= 40) return rng() < 0.72 ? 'samurai' : 'ninja';
  return rng() < 0.52 ? 'samurai' : 'ninja';
}

function getBiomeWeightedPool(biome: BiomeId, idx: number, modifier: LevelMeta['modifier']): string[] {
  const base = [
    'bridge_stream',
    'stealth_courtyard',
    'moving_chasm',
    'rooftop_steps',
    'slide_archway',
    'double_bridge_arena',
    'lantern_ascent',
    'canopy_zipline',
  ];
  const advanced =
    idx >= 5
      ? [
          'spike_gauntlet',
          'wall_tower',
          'boulder_ridge',
          'waterfall_vault',
          'vertical_shaft',
          'pagoda_tiers',
          'spike_pendulum',
          'canyon_boulders',
          'garrison_rampart',
        ]
      : [];

  const specialty: Record<BiomeId, string[]> = {
    bamboo_forest: ['canopy_zipline', 'bridge_stream', 'waterfall_vault', 'stealth_courtyard', 'lantern_ascent'],
    japanese_village: ['pagoda_tiers', 'rooftop_steps', 'slide_archway', 'double_bridge_arena', 'canopy_zipline'],
    dark_mountain: ['canyon_boulders', 'boulder_ridge', 'vertical_shaft', 'moving_chasm', 'wall_tower'],
    underground_cave: ['spike_pendulum', 'canyon_boulders', 'vertical_shaft', 'boulder_ridge', 'spike_gauntlet'],
    ninja_temple: ['pagoda_tiers', 'garrison_rampart', 'lantern_ascent', 'double_bridge_arena', 'wall_tower'],
    samurai_castle: ['garrison_rampart', 'spike_pendulum', 'spike_gauntlet', 'double_bridge_arena', 'pagoda_tiers'],
  };

  const allowed = new Set([...base, ...advanced]);
  const weighted = [...base, ...advanced];
  for (const s of specialty[biome]) {
    if (allowed.has(s)) weighted.push(s);
  }

  // Bias module flavor slightly when a stage carries a modifier
  if (modifier === 'stealth_watch') {
    weighted.push('stealth_courtyard', 'canopy_zipline', 'slide_archway');
  } else if (modifier === 'tempest_gauntlet' && idx >= 5) {
    weighted.push('moving_chasm', 'canyon_boulders', 'boulder_ridge', 'spike_pendulum');
  } else if (modifier === 'archer_ridge') {
    weighted.push('double_bridge_arena', 'lantern_ascent');
    if (allowed.has('pagoda_tiers')) weighted.push('pagoda_tiers');
  } else if (modifier === 'elite_guard' && idx >= 5) {
    weighted.push('garrison_rampart', 'double_bridge_arena', 'stealth_courtyard');
  }

  return weighted;
}

function pickModule(pool: string[], recent: string[], rng: () => number): string {
  const fresh = pool.filter((id) => !recent.includes(id));
  const fallback = pool.filter((id) => id !== recent[recent.length - 1]);
  const src = fresh.length > 0 ? fresh : fallback.length > 0 ? fallback : pool;
  return src[Math.floor(rng() * src.length)];
}

function buildProceduralLevel(meta: LevelMeta, difficulty: Difficulty): LevelData {
  const idx = meta.index;
  const rng = mulberry32(idx * 2654435761 + 918273);
  const theme = getBiomeTheme(meta.biome);
  // Base hpScale = 1 here; applyLevelProgression applies unified curve + elites to all 240 levels
  const b = makeBuilder(meta.biome, difficulty, 1);

  const tier = (idx - 1) / (TOTAL_LEVELS - 1); // 0..1 across 240 stages
  const minRow = theme.isCave ? 12 : idx >= 60 ? 10 : 11;
  const maxRow = 14;
  const clampRow = (r: number) => Math.max(minRow, Math.min(maxRow, r));
  const moverSpeed = Math.round(105 + tier * 68);
  const chestCoins = 30 + Math.min(110, Math.round(idx * 0.55));
  const chestGems = idx >= 180 ? 2 : idx >= 80 ? (rng() < 0.45 ? 2 : 1) : 1;
  const spawn = { x: 2 * T, y: 14 * T - 52 };

  // 1. Opening layout (3 distinct silhouettes)
  let curCol = 0;
  let curRow = 14;
  const openingVariant = idx % 3;
  if (openingVariant === 1 && !theme.isCave) {
    // Elevated lookout terrace stepping smoothly down
    b.ground(0, 12, 8, ROWS - 12, theme.ground);
    b.ground(8, 13, 5, ROWS - 13, theme.ground);
    b.prop('torii', 1.2, 12, 0.95);
    b.prop(theme.light, 5.5, 12);
    b.prop(theme.decoA, 10.8, 13, 1.1);
    b.coinRow(3.5, 11, 3);
    b.coinRow(8.8, 12, 2);
    spawn.y = 12 * T - 52;
    curCol = 13;
    curRow = 13;
  } else if (openingVariant === 2) {
    // Lantern gate crossing a gentle brook right from spawn
    b.ground(0, 14, 7, ROWS - 14, theme.ground);
    b.waterPool(7, 14, 4);
    b.bridge(7, 14, 4);
    b.ground(11, 14, 4, ROWS - 14, theme.ground);
    b.prop(theme.decoA, 1.2, 14, 1.15);
    b.prop(theme.light, 5.4, 14);
    b.prop(theme.light, 12.2, 14);
    b.coinArc(7.4, 12.6, 4, 3.0, 1.0);
    curCol = 15;
    curRow = 14;
  } else {
    // Classic sanctuary grove
    b.ground(0, curRow, 12, ROWS - curRow, theme.ground);
    b.prop(idx % 2 === 0 ? theme.decoA : 'torii', 1.6, curRow, idx % 2 === 0 ? 1.15 : 0.95);
    b.prop(theme.light, 5.5, curRow);
    b.prop(theme.decoB, 9.5, curRow, 1.05);
    b.coinRow(4.5, curRow - 1, 4);
    curCol = 12;
  }

  const activePool = getBiomeWeightedPool(meta.biome, idx, meta.modifier);
  const secretPool = ['secret_chamber', 'split_loft_secret', 'submerged_alcove'];
  let recentMods: string[] = [];
  let lastMod = '';
  let secretsPlaced = 0;

  const placeModule = (kind: string) => {
    const c = curCol;
    const r = curRow;
    const rockY = theme.isCave ? 2.6 : Math.max(3.5, r - 8.5);
    const nextShift = rng() < 0.38 ? -1 : rng() < 0.72 ? 0 : 1;

    switch (kind) {
      case 'bridge_stream': {
        const w = 5 + Math.floor(rng() * 2); // 5..6
        b.waterPool(c, Math.max(14, r), w);
        b.bridge(c, r, w);
        b.coinArc(c + 0.6, r - 1.3, 4, w - 1.4, 1.1);
        if (idx >= 3 && rng() < 0.45 + tier * 0.35) {
          b.enemy('bat', c + w * 0.5, r - 4, c - 1, c + w + 1);
        }
        curCol = c + w;
        break;
      }
      case 'stealth_courtyard': {
        const w = 15;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.stealth(c + 1.5, r, 3, 2);
        b.plat(c + 5, r - 3.5, 5, 1, theme.top);
        b.coinRow(c + 5.6, r - 4.5, 3);
        b.prop(theme.light, c + 1, r);
        b.prop(theme.decoA, c + 12.5, r, 1.1);
        b.enemy(pickMeleeEnemy(idx, rng), c + 9.5, r, c + 4, c + 13.8);
        if (idx >= 2 && rng() < 0.7 + tier * 0.25) {
          b.enemy('archer', c + 7.5, r - 3.5, c + 5.4, c + 9.4);
        }
        if (idx >= 12 && rng() < 0.45 + tier * 0.35) {
          b.enemy(pickMeleeEnemy(idx, rng), c + 12.8, r, c + 6, c + 14.2);
        }
        curCol = c + w;
        break;
      }
      case 'secret_chamber': {
        // 2-col approach + 10-col roofed chamber (2 full tiles open) + 2-col exit step
        b.ground(c, r, 12, ROWS - r, theme.ground);
        b.bridge(c, r - 2, 2);
        b.plat(c + 2, r - 4, 10, 2, theme.top);
        b.wall(c + 11, r - 4, 1, 4, theme.wall);
        b.secret(c + 2, r - 2, 1, 2);
        b.chest(c + 8, r, chestCoins, chestGems, true);
        b.coinRow(c + 4, r - 1, 3);
        if (idx >= 8 && rng() < 0.55) {
          b.diamond(c + 6.5, r - 1.2);
        }
        b.coinRow(c + 3.5, r - 5, 3);
        b.enemy(rng() < 0.5 ? 'archer' : pickMeleeEnemy(idx, rng), c + 8.5, r - 4, c + 3, c + 11);
        const exitR = clampRow(r - 1);
        b.ground(c + 12, exitR, 2, ROWS - exitR, theme.ground);
        b.prop(theme.light, c + 12.8, exitR);
        curCol = c + 14;
        curRow = exitR;
        secretsPlaced++;
        break;
      }
      case 'moving_chasm': {
        const w = 13;
        const exitR = clampRow(r + nextShift);
        b.waterPool(c, Math.max(14, r, exitR), w);
        const midR = clampRow(Math.min(r, exitR) - 1);
        b.mover(c + 1, r - 0.5, c + 5.2, midR, 3, moverSpeed);
        b.mover(c + 6.2, midR, c + 9.2, exitR - 0.5, 3, moverSpeed + 6);
        b.coinArc(c + 3, midR - 1.4, 5, 6.2, 1.3);
        if (idx >= 6 && rng() < 0.5 + tier * 0.35) {
          b.enemy('bat', c + 6.5, midR - 3.2, c + 1, c + 12);
        }
        curCol = c + w;
        curRow = exitR;
        break;
      }
      case 'spike_gauntlet': {
        const w = 15;
        b.ground(c, r, w, ROWS - r, theme.ground);
        const sLen = idx >= 18 ? 3 : 2;
        b.spikesUp(c + 2.5, r, sLen);
        b.bridge(c + 2, r - 2.5, sLen + 1);
        b.coinRow(c + 2.6, r - 3.5, Math.min(3, sLen));
        b.spikesUp(c + 9, r, sLen);
        b.bridge(c + 8.5, r - 2.5, sLen + 1);
        b.coinRow(c + 9.1, r - 3.5, Math.min(3, sLen));
        b.enemy(pickMeleeEnemy(idx, rng), c + 7, r, c + 2.8 + sLen, c + 8.6);
        if (idx >= 10) {
          b.enemy('archer', c + 13.4, r, c + 12.2, c + 14.3);
        }
        b.prop(theme.decoB, c + 1, r);
        curCol = c + w;
        break;
      }
      case 'wall_tower': {
        const w = 12;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.wall(c + 3, r - 5, 1, 5, theme.wall);
        b.wall(c + 7, r - 7, 1, 5, theme.wall); // bottom 2 tiles remain open
        b.spikesUp(c + 4.5, r, 2);
        b.plat(c + 8, r - 5, 3, 1, theme.top);
        b.diamond(c + 9.2, r - 6.2);
        b.coin(c + 4.5, r - 2.5);
        b.coin(c + 5.6, r - 4);
        b.coin(c + 4.5, r - 5.5);
        b.enemy(pickMeleeEnemy(idx, rng), c + 9.5, r, c + 7.2, c + 11.3);
        curCol = c + w;
        break;
      }
      case 'rooftop_steps': {
        const w = 14;
        const exitR = clampRow(r + nextShift);
        b.waterPool(c, Math.max(14, r, exitR), w);
        b.plat(c + 2, r - 0.5, 3, 1, theme.top);
        b.coinRow(c + 2.4, r - 1.5, 2);
        const peakR = clampRow(Math.min(r, exitR) - 1);
        b.plat(c + 6.8, peakR - 0.5, 3, 1, theme.top);
        b.coinRow(c + 7.2, peakR - 1.5, 2);
        if (idx >= 4 && rng() < 0.65) {
          b.enemy('archer', c + 8.3, peakR - 0.5, c + 7.1, c + 9.4);
        }
        b.plat(c + 11, exitR - 0.5, 2.5, 1, theme.top);
        if (idx >= 9 && rng() < 0.5 + tier * 0.3) {
          b.enemy('bat', c + 5.5, peakR - 3.6, c + 1, c + 12);
        }
        curCol = c + w;
        curRow = exitR;
        break;
      }
      case 'boulder_ridge': {
        const w = 15;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.rock(c + 3.2, rockY, 3.2);
        b.rock(c + 8, rockY, 3.2);
        if (idx >= 14) {
          b.rock(c + 12, rockY, 3.2);
        }
        b.bridge(c + 4.5, r - 3, 5.5);
        b.coinRow(c + 5.2, r - 4, 4);
        if (idx >= 8) {
          b.spikesUp(c + 6.5, r, 1);
        }
        b.enemy(pickMeleeEnemy(idx, rng), c + 10.5, r, c + 8, c + 14);
        b.prop(theme.decoB, c + 1.4, r);
        curCol = c + w;
        break;
      }
      case 'slide_archway': {
        const w = 15;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.stealth(c + 1, r, 2.5, 2);
        b.plat(c + 5, r - 4, 4, 3, theme.wall);
        b.plat(c + 4, r - 5, 6, 1, theme.top);
        b.coinRow(c + 5.5, r - 1, 3);
        b.coinRow(c + 5, r - 6, 4);
        if (idx >= 5 && rng() < 0.7) {
          b.enemy('archer', c + 7, r - 5, c + 4.5, c + 9.4);
        }
        b.enemy(pickMeleeEnemy(idx, rng), c + 12, r, c + 9.6, c + 14.2);
        b.prop(theme.light, c + 3.8, r);
        curCol = c + w;
        break;
      }
      case 'split_loft_secret': {
        const w = 14;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.bridge(c + 2.5, r - 3, 6);
        b.coinRow(c + 3.2, r - 4, 4);
        const loftR = Math.max(theme.isCave ? 6 : 5, r - 6.5);
        b.plat(c + 6, loftR, 5, 1, theme.top);
        b.secret(c + 5, loftR - 2, 1, 2);
        b.chest(c + 8.5, loftR, chestCoins, chestGems, true);
        b.enemy(pickMeleeEnemy(idx, rng), c + 7.5, r, c + 2, c + 11.5);
        if (idx >= 12) {
          b.enemy('archer', c + 12.4, r, c + 11.2, c + 13.4);
        }
        b.prop(theme.decoA, c + 1, r, 1.1);
        curCol = c + w;
        secretsPlaced++;
        break;
      }
      case 'double_bridge_arena': {
        const w = 16;
        b.ground(c, r, 5, ROWS - r, theme.ground);
        b.waterPool(c + 5, Math.max(14, r), 6);
        b.bridge(c + 5, r, 6);
        b.ground(c + 11, r, 5, ROWS - r, theme.ground);
        b.plat(c + 5.5, r - 3.5, 5, 1, theme.top);
        b.coinRow(c + 6.2, r - 4.5, 3);
        b.coinRow(c + 6.2, r - 1.2, 3);
        b.prop(theme.light, c + 2, r);
        b.prop(theme.light, c + 13.8, r);
        b.prop(theme.decoA, c + 0.9, r, 1.05);
        b.enemy(pickMeleeEnemy(idx, rng), c + 13, r, c + 11.4, c + 15.2);
        if (idx >= 2) {
          b.enemy('archer', c + 8, r - 3.5, c + 5.9, c + 9.9);
        }
        if (idx >= 14 && rng() < 0.5 + tier * 0.3) {
          b.enemy(pickMeleeEnemy(idx, rng), c + 3, r, c + 0.8, c + 4.4);
        }
        curCol = c + w;
        break;
      }
      case 'lantern_ascent': {
        const w = 15;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.stealth(c + 0.9, r, 2.5, 2);
        b.plat(c + 2.2, r - 2.6, 3.2, 1, theme.top);
        b.coinRow(c + 2.7, r - 3.6, 2);
        const peakR = Math.max(theme.isCave ? 6.5 : 5.8, r - 5);
        b.plat(c + 6.1, peakR, 3.6, 1, theme.top);
        b.coinRow(c + 6.6, peakR - 1.1, 3);
        if (rng() < 0.55) {
          b.diamond(c + 7.9, peakR - 2.1);
        }
        b.bridge(c + 10.4, r - 2.6, 3.2);
        b.prop(theme.light, c + 4.8, r);
        b.prop(theme.light, c + 10.2, r);
        b.prop(theme.decoB, c + 13.6, r, 1.05);
        b.enemy(pickMeleeEnemy(idx, rng), c + 8.5, r, c + 4, c + 13.8);
        if (idx >= 4) {
          b.enemy('archer', c + 7.9, peakR, c + 6.4, c + 9.2);
        }
        curCol = c + w;
        break;
      }
      case 'waterfall_vault': {
        const w = 15;
        const exitR = clampRow(r + nextShift);
        const midR = clampRow(Math.min(r, exitR) - 1);
        b.waterPool(c, Math.max(14, r, exitR), w);
        b.plat(c + 1.5, r - 0.5, 2.5, 1, theme.top);
        b.ground(c + 5.2, midR, 4.6, ROWS - midR, theme.ground);
        b.plat(c + 11, exitR - 0.5, 2.5, 1, theme.top);
        b.prop(theme.light, c + 6.2, midR);
        b.prop(theme.decoA, c + 8.9, midR, 1.05);
        b.coinRow(c + 1.9, r - 1.5, 2);
        b.coinRow(c + 11.4, exitR - 1.5, 2);
        if (rng() < 0.5) {
          b.chest(c + 7.1, midR, Math.round(chestCoins * 0.65), 0, false);
        } else {
          b.diamond(c + 7.5, midR - 2.2);
        }
        b.enemy(pickMeleeEnemy(idx, rng), c + 7.4, midR, c + 5.5, c + 9.2);
        if (idx >= 8 && rng() < 0.45 + tier * 0.35) {
          b.enemy('bat', c + 7.5, midR - 3.8, c + 1.5, c + 13.5);
        }
        curCol = c + w;
        curRow = exitR;
        break;
      }
      case 'canopy_zipline': {
        const w = 16;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.stealth(c + 1.6, r, 3, 2);
        b.stealth(c + 10.6, r, 2.5, 2);
        b.bridge(c + 1.4, r - 3, 3.2);
        const midR = Math.max(theme.isCave ? 6.5 : 5.8, r - 4.6);
        b.plat(c + 5.8, midR, 4.4, 1, theme.top);
        b.bridge(c + 11.4, r - 3, 3.2);
        b.coinRow(c + 1.9, r - 4, 2);
        b.coinRow(c + 6.4, midR - 1.1, 3);
        b.coinRow(c + 12, r - 4, 2);
        if (idx >= 8 && rng() < 0.5) {
          b.diamond(c + 8, midR - 2.1);
        }
        b.prop(theme.decoA, c + 5.2, r, 1.2);
        b.prop(theme.decoA, c + 13.8, r, 1.15);
        b.prop(theme.light, c + 0.9, r);
        b.enemy(pickMeleeEnemy(idx, rng), c + 7.6, r, c + 3.2, c + 12.6);
        if (idx >= 6) {
          b.enemy('archer', c + 8, midR, c + 6.1, c + 9.7);
        }
        if (idx >= 22 && rng() < 0.5 + tier * 0.3) {
          b.enemy(pickMeleeEnemy(idx, rng), c + 13.8, r, c + 10.5, c + 15.2);
        }
        curCol = c + w;
        break;
      }
      case 'vertical_shaft': {
        const w = 12;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.bridge(c + 0.4, r - 2.6, 2);
        b.wall(c + 2.5, r - 5.4, 1, 5.4, theme.wall);
        b.wall(c + 8, r - 6.4, 1, 4.4, theme.wall); // bottom 2 tiles remain open
        b.spikesUp(c + 4.8, r, 2);
        b.mover(c + 4.3, r - 1.2, c + 4.3, r - 4.8, 2.6, moverSpeed);
        b.plat(c + 9, r - 4.5, 2.6, 1, theme.top);
        b.diamond(c + 10.2, r - 5.7);
        b.coin(c + 5.6, r - 2.6);
        b.coin(c + 5.6, r - 4.2);
        b.coin(c + 5.6, r - 5.8);
        b.enemy(pickMeleeEnemy(idx, rng), c + 10, r, c + 8.2, c + 11.4);
        curCol = c + w;
        break;
      }
      case 'pagoda_tiers': {
        const w = 16;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.prop('pagoda_prop', c + 8, r, 0.95);
        b.stealth(c + 0.8, r, 2.2, 2);
        b.plat(c + 2, r - 3, 3.8, 1, 'roof');
        b.plat(c + 10.2, r - 3, 3.8, 1, 'roof');
        const apexR = Math.max(theme.isCave ? 6.2 : 5.5, r - 5.8);
        b.plat(c + 5.2, apexR, 5.6, 1, 'roof');
        b.coinRow(c + 2.6, r - 4, 2);
        b.coinRow(c + 6.4, apexR - 1.1, 3);
        b.coinRow(c + 10.8, r - 4, 2);
        if (rng() < 0.5) {
          b.diamond(c + 8, apexR - 2.2);
        }
        b.prop(theme.light, c + 4.5, r);
        b.prop(theme.light, c + 11.5, r);
        b.enemy('archer', c + 8, apexR, c + 5.6, c + 10.2);
        b.enemy(pickMeleeEnemy(idx, rng), c + 7.5, r, c + 2.5, c + 13.5);
        if (idx >= 18) {
          b.enemy(pickMeleeEnemy(idx, rng), c + 12.6, r, c + 8.5, c + 15.1);
        }
        curCol = c + w;
        break;
      }
      case 'spike_pendulum': {
        const w = 16;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.spikesUp(c + 2, r, 4.8);
        b.plat(c + 7, r - 2, 2.4, 2, theme.wall);
        b.spikesUp(c + 9.6, r, 4.4);
        b.mover(c + 2.1, r - 1.6, c + 4.2, r - 1.6, 2.6, moverSpeed);
        b.mover(c + 9.7, r - 1.6, c + 11.3, r - 1.6, 2.6, moverSpeed + 8);
        b.coinArc(c + 2.6, r - 3.2, 4, 3.6, 1.0);
        b.coinArc(c + 10.1, r - 3.2, 4, 3.4, 1.0);
        b.prop(theme.light, c + 8.2, r - 2);
        b.enemy('bat', c + 8.2, r - 5.2, c + 2, c + 14);
        if (idx >= 18) {
          b.enemy('archer', c + 14.9, r, c + 14.2, c + 15.6);
        }
        curCol = c + w;
        break;
      }
      case 'canyon_boulders': {
        const w = 16;
        const exitR = clampRow(r + nextShift);
        const midR = clampRow(Math.min(r, exitR) - 1);
        b.waterPool(c, Math.max(14, r, exitR), w);
        b.ground(c + 1.4, r, 2.8, ROWS - r, theme.ground);
        b.ground(c + 5.8, midR, 3.6, ROWS - midR, theme.ground);
        b.ground(c + 11, exitR, 3.4, ROWS - exitR, theme.ground);
        b.rock(c + 2.3, rockY, 3.0);
        b.rock(c + 12.2, rockY, 3.0);
        if (idx >= 24) {
          b.rock(c + 7.2, rockY, 3.0);
        }
        b.bridge(c + 5.6, midR - 3.2, 4);
        b.diamond(c + 7.6, midR - 4.3);
        b.coinRow(c + 1.8, r - 1.1, 2);
        b.coinRow(c + 11.6, exitR - 1.1, 2);
        b.prop(theme.decoB, c + 6.4, midR);
        if (idx >= 10) {
          b.enemy(pickMeleeEnemy(idx, rng), c + 7.5, midR, c + 6.1, c + 9.0);
        }
        curCol = c + w;
        curRow = exitR;
        break;
      }
      case 'garrison_rampart': {
        const w = 17;
        b.ground(c, r, w, ROWS - r, theme.ground);
        b.stealth(c + 1.0, r, 2.4, 2);
        b.plat(c + 4, r - 4, 3.5, 3, theme.wall); // low slide breach (1 tile high)
        b.plat(c + 3.5, r - 5, 6, 1, theme.top);
        b.coinRow(c + 4.4, r - 1, 3);
        b.coinRow(c + 4.5, r - 6.1, 4);
        b.plat(c + 12.4, r - 3.2, 3.4, 1, theme.top);
        if (rng() < 0.6) {
          b.chest(c + 13.6, r - 3.2, Math.round(chestCoins * 0.6), 0, false);
        } else {
          b.coinRow(c + 12.8, r - 4.2, 3);
        }
        b.prop(theme.light, c + 3.1, r);
        b.prop('banner', c + 6.5, r - 5);
        b.prop(theme.decoB, c + 15.8, r);
        b.enemy('archer', c + 6.5, r - 5, c + 3.9, c + 9.0);
        b.enemy(pickMeleeEnemy(idx, rng), c + 10.6, r, c + 8.0, c + 14.5);
        if (idx >= 16) {
          b.enemy(pickMeleeEnemy(idx, rng), c + 14.4, r, c + 10.2, c + 16.2);
        }
        curCol = c + w;
        break;
      }
      case 'submerged_alcove': {
        const w = 13;
        b.ground(c, r, 3, ROWS - r, theme.ground);
        b.waterPool(c + 3, Math.max(14, r), 4);
        b.bridge(c + 3, r, 4);
        b.bridge(c + 5.5, r - 2.2, 2.5);
        b.ground(c + 7, r, 6, ROWS - r, theme.ground);
        b.plat(c + 8, r - 3.5, 5, 1.5, theme.top); // bottom 2 tiles (r-2..r) remain open
        b.wall(c + 12, r - 3.5, 1, 3.5, theme.wall);
        b.secret(c + 8, r - 2, 1, 2);
        b.chest(c + 10.2, r, chestCoins, chestGems, true);
        b.coinRow(c + 8.8, r - 1, 2);
        b.coinRow(c + 8.5, r - 4.6, 3);
        b.enemy('archer', c + 10.6, r - 3.5, c + 8.4, c + 12.2);
        b.prop(theme.light, c + 1.5, r);
        curCol = c + w;
        secretsPlaced++;
        break;
      }
    }
    lastMod = kind;
    recentMods.push(kind);
    if (recentMods.length > 3) recentMods.shift();
  };

  // Ensure every bridge/chasm connects onto a solid ledge before a second chasm
  const isChasm = (m: string) =>
    m === 'bridge_stream' ||
    m === 'moving_chasm' ||
    m === 'rooftop_steps' ||
    m === 'waterfall_vault' ||
    m === 'canyon_boulders';
  const ensureSolidBridge = (nextMod: string) => {
    if (isChasm(lastMod) && isChasm(nextMod)) {
      b.ground(curCol, curRow, 4, ROWS - curRow, theme.ground);
      b.prop(theme.light, curCol + 2, curRow);
      curCol += 4;
    }
  };

  // Progressive section length across the 240-stage campaign
  const section1Count = idx >= 60 ? 3 : 2;
  const section2Count = idx >= 30 ? 3 : 2;
  const section3Count = meta.hasBoss ? (idx >= 160 ? 2 : 1) : idx >= 120 ? 2 : 1;
  const pickSecret = (slot: number) => secretPool[(idx + slot) % secretPool.length];

  // Section 1
  const s1SecretPos = Math.floor(rng() * section1Count);
  for (let i = 0; i < section1Count; i++) {
    const mod = i === s1SecretPos ? pickSecret(0) : pickModule(activePool, recentMods, rng);
    ensureSolidBridge(mod);
    placeModule(mod);
  }

  // Checkpoint 1 plaza
  b.ground(curCol, curRow, 6, ROWS - curRow, theme.ground);
  b.checkpoint(curCol + 2.5, curRow);
  b.prop(theme.light, curCol + 4.8, curRow);
  curCol += 6;
  lastMod = 'checkpoint';

  // Section 2
  const s2SecretPos = Math.floor(rng() * section2Count);
  for (let i = 0; i < section2Count; i++) {
    const mod = i === s2SecretPos ? pickSecret(1) : pickModule(activePool, recentMods, rng);
    ensureSolidBridge(mod);
    placeModule(mod);
  }

  // Checkpoint 2 plaza
  b.ground(curCol, curRow, 7, ROWS - curRow, theme.ground);
  b.checkpoint(curCol + 3, curRow);
  b.prop(theme.decoA, curCol + 1.2, curRow, 1.05);
  b.prop(theme.light, curCol + 5.6, curRow);
  curCol += 7;
  lastMod = 'checkpoint';

  // Section 3 (Gilded Run modifier adds a 3rd hidden secret vault!)
  const extraSecret = meta.modifier === 'treasure_vault' && section3Count >= 1;
  for (let i = 0; i < section3Count; i++) {
    const mod = extraSecret && i === 0 ? pickSecret(2) : pickModule(activePool, recentMods, rng);
    ensureSolidBridge(mod);
    placeModule(mod);
  }

  // Finale: Boss Arena (every 5th stage) or Varied Guarded Exit Courtyard
  let totalCols: number;
  let exitCol: number;
  let exitRow: number;
  let bossArena: LevelData['bossArena'];

  if (meta.hasBoss && meta.bossKind && meta.bossName) {
    // Entry threshold with Torii leading into flat row-14 arena
    b.ground(curCol, curRow, 5, ROWS - curRow, theme.ground);
    b.prop('torii', curCol + 3.2, curRow, 1.0);
    b.prop(theme.light, curCol + 1.2, curRow);
    b.coinRow(curCol + 0.8, curRow - 1, 2);
    curCol += 5;

    const arenaStart = curCol;
    const arenaW = 28;
    const arenaRow = 14;
    const arenaVariant = Math.floor(idx / 5) % 3;
    b.ground(arenaStart, arenaRow, arenaW, ROWS - arenaRow, theme.ground);

    if (arenaVariant === 0) {
      // Classic twin flanking bridges
      b.bridge(arenaStart + 4, 10.5, 4);
      b.bridge(arenaStart + 15.5, 10.5, 4);
    } else if (arenaVariant === 1) {
      // Triple-tier sky deck
      b.bridge(arenaStart + 3.5, 11, 3.8);
      b.bridge(arenaStart + 9.6, 8.5, 4.4);
      b.bridge(arenaStart + 16.2, 11, 3.8);
    } else {
      // Center tactical watch + flanking stealth alcoves
      b.bridge(arenaStart + 8.5, 10.5, 6);
      b.bridge(arenaStart + 3, 11.6, 3);
      b.bridge(arenaStart + 17, 11.6, 3);
    }

    b.prop('pillar', arenaStart + 3, arenaRow);
    b.prop('brazier', arenaStart + 7, arenaRow);
    b.prop('banner', arenaStart + 11.5, arenaRow);
    b.prop('banner', arenaStart + 13.5, arenaRow);
    b.prop('brazier', arenaStart + 18, arenaRow);
    b.prop('pillar', arenaStart + 21, arenaRow);

    b.enemy(meta.bossKind, arenaStart + 16.5, arenaRow, arenaStart + 2, arenaStart + 21);
    const spawnedBoss = b.enemies[b.enemies.length - 1];
    spawnedBoss.name = meta.bossName;

    bossArena = {
      triggerX: (arenaStart + 3) * T,
      leftWallX: arenaStart * T,
      rightWallX: (arenaStart + 23) * T,
      bossName: meta.bossName,
    };
    exitCol = arenaStart + 23.5;
    exitRow = arenaRow;
    totalCols = arenaStart + arenaW;
  } else {
    const endStart = curCol;
    const finaleVariant = idx % 3;
    const endRow = 14;

    if (finaleVariant === 1) {
      // Gauntlet bridge crossing into guarded shrine gate
      const endW = 19;
      b.ground(endStart, endRow, 4, ROWS - endRow, theme.ground);
      b.waterPool(endStart + 4, endRow, 5);
      b.bridge(endStart + 4, endRow, 5);
      b.ground(endStart + 9, endRow, 10, ROWS - endRow, theme.ground);
      b.plat(endStart + 10.5, 10.5, 4.5, 1, theme.top);
      b.enemy(pickMeleeEnemy(idx, rng), endStart + 11.8, endRow, endStart + 9.4, endStart + 14.8);
      if (idx >= 5) {
        b.enemy('archer', endStart + 12.7, 10.5, endStart + 10.8, endStart + 14.4);
      }
      b.enemy('bat', endStart + 6.5, 9.5, endStart + 2, endStart + 11);
      b.coinArc(endStart + 4.6, 12.6, 4, 3.6, 1.1);
      b.prop(theme.decoA, endStart + 14.2, endRow, 1.15);
      b.prop(theme.light, endStart + 17.5, endRow);
      exitCol = endStart + 15.2;
      exitRow = endRow;
      totalCols = endStart + endW;
    } else if (finaleVariant === 2) {
      // Twin-tier sanctuary terrace with bonus chest
      const endW = 18;
      b.ground(endStart, endRow, endW, ROWS - endRow, theme.ground);
      b.stealth(endStart + 1, endRow, 2.5, 2);
      b.plat(endStart + 4, 10.8, 3.6, 1, theme.top);
      b.plat(endStart + 9, 10.8, 3.6, 1, theme.top);
      b.bridge(endStart + 6.5, 8.0, 4);
      b.chest(endStart + 8.1, 8.0, Math.round(chestCoins * 0.55), 0, false);
      b.enemy('samurai', endStart + 6.8, endRow, endStart + 2, endStart + 12.5);
      b.enemy(idx >= 10 ? 'ninja' : 'samurai', endStart + 11.5, endRow, endStart + 6, endStart + 13.5);
      if (idx >= 6) {
        b.enemy('archer', endStart + 10.8, 10.8, endStart + 9.4, endStart + 12.2);
      }
      b.prop(theme.decoB, endStart + 13, endRow, 1.1);
      b.prop(theme.light, endStart + 16.4, endRow);
      exitCol = endStart + 14.2;
      exitRow = endRow;
      totalCols = endStart + endW;
    } else {
      // Classic guarded exit courtyard
      const endW = 16;
      b.ground(endStart, endRow, endW, ROWS - endRow, theme.ground);
      b.stealth(endStart + 1.2, endRow, 2.5, 2);
      b.enemy('samurai', endStart + 6.5, endRow, endStart + 2, endStart + 10.5);
      if (idx >= 3) {
        b.enemy(idx >= 8 ? 'ninja' : 'archer', endStart + 9.8, endRow, endStart + 4, endStart + 11.2);
      }
      b.plat(endStart + 5, 10.5, 5, 1, theme.top);
      if (idx >= 6) {
        b.enemy('archer', endStart + 7.5, 10.5, endStart + 5.4, endStart + 9.4);
      }
      b.prop(theme.decoA, endStart + 11, endRow, 1.15);
      b.prop(theme.light, endStart + 14.5, endRow);
      exitCol = endStart + 12.2;
      exitRow = endRow;
      totalCols = endStart + endW;
    }

    if (secretsPlaced < 2) {
      b.plat(endStart + 7, 7, 4, 1, theme.top);
      b.secret(endStart + 6, 5, 1, 2);
      b.chest(endStart + 9, 7, chestCoins, chestGems, true);
    }
  }

  // Cave ceiling across the entire cavern
  if (theme.isCave) {
    b.plat(0, 0, totalCols, 2.5, 'stone');
  }

  return {
    meta,
    width: totalCols * T,
    height: WORLD_H,
    spawn,
    exit: { x: exitCol * T, y: exitRow * T - 104, w: 72, h: 104 },
    bossArena,
    ...extract(b),
  };
}
