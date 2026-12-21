import { BirdType, BlockDef, DifficultyLevel, LevelDef, LevelTheme, MaterialType, PigDef, PigType } from './types';

export const WORLD_WIDTH = 2000;
export const WORLD_HEIGHT = 760;
export const WORLD_GROUND_Y = 640;
export const SLING_X = 270;
export const SLING_Y = 510;

// Helper to stack blocks accurately upward from WORLD_GROUND_Y
const g = (heightAboveGround: number) => WORLD_GROUND_Y - heightAboveGround;

interface ChapterConfig {
  chapter: string;
  theme: LevelTheme;
  names: string[];
}

const CHAPTERS: ChapterConfig[] = [
  {
    chapter: 'Chapter 1 · Bird Island Coast',
    theme: 'beach',
    names: [
      'Beachfront Outpost',
      'Driftwood Watch',
      'Glass Pavilions',
      'Sandy Pier',
      'TNT Harbor Pier',
      'Palm Lookout',
      'Tidepool Shrine',
      'Coconut Bastion',
      'Sunset Boardwalk',
      'Captain’s Dockyard',
    ],
  },
  {
    chapter: 'Chapter 2 · Coral Reef Cove',
    theme: 'beach',
    names: [
      'Coral Archway',
      'Shell Shanty',
      'Lagoon Twins',
      'Crystal Cabana',
      'Reef Breakwater',
      'Pelican Perch',
      'Starfish Spire',
      'Breezy Rampart',
      'Tidal Storehouse',
      'First Mate’s Brig',
    ],
  },
  {
    chapter: 'Chapter 3 · Cobalt Jungle Outpost',
    theme: 'jungle',
    names: [
      'Canopy Skybridge',
      'Vineyard Tower',
      'Mossy Gate',
      'Fern Courtyard',
      'Bamboo Bunker',
      'Boulder Avalanche',
      'Jungle Canopy Shelf',
      'Treetop Guardhouse',
      'Emerald Shrine',
      'Jungle Chief’s Camp',
    ],
  },
  {
    chapter: 'Chapter 4 · Timber Ravine',
    theme: 'jungle',
    names: [
      'Ravine Crossing',
      'Logjam Redoubt',
      'Split-Level Lodge',
      'Hanging Crag',
      'Timber & Stone',
      'Corporal’s Bunker',
      'Cascading Pillars',
      'Gorge Watchtower',
      'Iron Shelf Vault',
      'Ravine Commander',
    ],
  },
  {
    chapter: 'Chapter 5 · Bouncy Bazaar',
    theme: 'jungle',
    names: [
      'Spring Drum Alley',
      'Ricochet Market',
      'Bumper Canopy',
      'Trampoline Tower',
      'Twin Drum Plaza',
      'Acrobat’s Keep',
      'Slingshot Bankshot',
      'Deflector Courtyard',
      'High-Bounce Vault',
      'Bazaar Ringmaster',
    ],
  },
  {
    chapter: 'Chapter 6 · Ironwood Fortress',
    theme: 'jungle',
    names: [
      'Steel Eaves',
      'Riveted Outpost',
      'Armored Balcony',
      'Low-Angle Breach',
      'Ironwood Twin Keep',
      'Shielded Powder Room',
      'Girder Gauntlet',
      'Boulder & Beam',
      'Reinforced Armory',
      'Ironwood Warden',
    ],
  },
  {
    chapter: 'Chapter 7 · Piggy Gatehouses',
    theme: 'castle',
    names: [
      'Twin Gatehouses',
      'Cobble Ramparts',
      'Sentry Bastion',
      'Iron-Roofed Guard',
      'Portcullis Crossing',
      'Powder Keg Keep',
      'Stone Curtain Wall',
      'Moat Watchtower',
      'Double Shield Gate',
      'Gatehouse Captain',
    ],
  },
  {
    chapter: 'Chapter 8 · Obsidian Armory',
    theme: 'castle',
    names: [
      'Blackstone Vault',
      'Bumper Turret',
      'Armored Arsenal',
      'Shattered Skylight',
      'Ricochet Dungeon',
      'Heavy Mortar Hold',
      'Steel Canopy Hall',
      'Explosive Foundry',
      'Obsidian Twin Spires',
      'Armory Quartermaster',
    ],
  },
  {
    chapter: 'Chapter 9 · Mudbeard’s Citadel',
    theme: 'castle',
    names: [
      'Outer Bailey',
      'Royal Courtyard',
      'Shielded Promenade',
      'Twin Crown Towers',
      'Citadel Sky-Bridge',
      'Bunker of the Guard',
      'Bouncy Battlements',
      'King’s Anteroom',
      'Royal Treasury',
      'Mudbeard’s Vanguard',
    ],
  },
  {
    chapter: 'Chapter 10 · Volcanic Throne Room',
    theme: 'castle',
    names: [
      'Caldera Approach',
      'Magma Gate',
      'Basalt Fortress',
      'Steel Canopy Maze',
      'Triple Guard Keep',
      'Ember Arsenal',
      'Royal Egg Chamber',
      'Sovereign Rampart',
      'Grand Throne Approach',
      'King Mudbeard’s Final Stand',
    ],
  },
];

// Deterministic PRNG per level number so layouts stay consistent across sessions
function makeRng(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getPigRadius(type: PigType): number {
  if (type === 'king') return 34;
  if (type === 'corporal') return 25;
  if (type === 'helmet') return 22;
  return 20;
}

function buildTower(
  blocks: BlockDef[],
  pigs: PigDef[],
  cx: number,
  width: number,
  tiers: number,
  pillarMat: MaterialType,
  beamMat: MaterialType,
  pigList: PigType[],
  includeTntInBase: boolean,
  capIceOrWood: boolean
) {
  const pillarW = pillarMat === 'stone' ? 28 : 24;
  const beamT = 24;
  let floorH = 0;

  for (let t = 0; t < tiers; t++) {
    const tierH = t === 0 ? 116 : 96;
    const span = Math.max(88, width - t * 14);
    const leftX = cx - span / 2 + pillarW / 2;
    const rightX = cx + span / 2 - pillarW / 2;

    blocks.push({
      x: leftX,
      y: g(floorH + tierH / 2),
      w: pillarW,
      h: tierH,
      material: t === tiers - 1 && capIceOrWood ? 'ice' : pillarMat,
    });
    blocks.push({
      x: rightX,
      y: g(floorH + tierH / 2),
      w: pillarW,
      h: tierH,
      material: t === tiers - 1 && capIceOrWood ? 'ice' : pillarMat,
    });

    // Place TNT or Pig inside tier
    if (t === 0 && includeTntInBase) {
      blocks.push({
        x: cx,
        y: g(floorH + 25),
        w: 48,
        h: 48,
        material: 'tnt',
      });
    } else if (pigList[t]) {
      const pt = pigList[t];
      pigs.push({
        x: cx,
        y: g(floorH + getPigRadius(pt) + 2),
        type: pt,
      });
    }

    floorH += tierH;
    blocks.push({
      x: cx,
      y: g(floorH + beamT / 2),
      w: span + 26,
      h: beamT,
      material: beamMat,
    });
    floorH += beamT;
  }

  // Optional roof pig
  if (pigList[tiers]) {
    const pt = pigList[tiers];
    pigs.push({
      x: cx,
      y: g(floorH + getPigRadius(pt) + 2),
      type: pt,
    });
  } else if (capIceOrWood) {
    blocks.push({
      x: cx,
      y: g(floorH + 18),
      w: 58,
      h: 34,
      material: 'wood',
    });
  }
}

function addBalloonPayload(
  blocks: BlockDef[],
  cx: number,
  balloonH: number,
  payload: 'tnt' | 'boulder' | 'stone' | 'magma'
) {
  blocks.push({
    x: cx,
    y: g(balloonH),
    w: 52,
    h: 52,
    material: 'balloon',
    shape: 'circle',
  });
  blocks.push({
    x: cx,
    y: g(balloonH + 34),
    w: 94,
    h: 16,
    material: 'wood',
  });
  if (payload === 'boulder') {
    blocks.push({ x: cx - 32, y: g(balloonH + 54), w: 12, h: 24, material: 'ice' });
    blocks.push({ x: cx + 32, y: g(balloonH + 54), w: 12, h: 24, material: 'ice' });
  }
  blocks.push({
    x: cx,
    y: g(balloonH + 66),
    w: 48,
    h: 48,
    material: payload,
    shape: payload === 'boulder' ? 'circle' : 'rect',
  });
}

function generateLevel(id: number): LevelDef {
  const chapterIdx = Math.floor((id - 1) / 10);
  const subIdx = (id - 1) % 10;
  const chapterCfg = CHAPTERS[chapterIdx];
  const name = chapterCfg.names[subIdx];
  const isBoss = id % 10 === 0;

  const difficulty: DifficultyLevel =
    id <= 25 ? 'Easy' : id <= 60 ? 'Medium' : 'Hard';

  const rng = makeRng(id * 97 + 13);
  const blocks: BlockDef[] = [];
  const pigs: PigDef[] = [];

  const pickPig = (rankBias: number): PigType => {
    const r = rng() + rankBias;
    if (difficulty === 'Easy') {
      return r > 0.85 ? 'helmet' : 'minion';
    }
    if (difficulty === 'Medium') {
      if (r > 1.05) return 'corporal';
      if (r > 0.55) return 'helmet';
      return 'minion';
    }
    if (r > 0.95) return 'corporal';
    if (r > 0.4) return 'helmet';
    return 'minion';
  };

  const variant = subIdx % 3;

  // Chapter-driven obstacle architecture across Levels 1..100
  if (chapterIdx === 0) {
    // Chapter 1 (1-10): Classic Wood & Glass Beach Forts + TNT Harbor Traps
    const baseMat: MaterialType = variant === 1 ? 'ice' : 'wood';
    if (variant === 0) {
      buildTower(
        blocks,
        pigs,
        1180,
        156,
        2,
        baseMat,
        'wood',
        ['minion', pickPig(0.1), isBoss ? 'helmet' : 'minion'],
        id % 3 === 0,
        true
      );
      if (id >= 4) {
        buildTower(
          blocks,
          pigs,
          1430,
          126,
          1,
          'ice',
          'wood',
          [pickPig(0.2)],
          false,
          true
        );
      }
    } else if (variant === 1) {
      buildTower(blocks, pigs, 1100, 136, 2, 'ice', 'wood', ['minion', pickPig(0.1)], false, true);
      blocks.push({ x: 1245, y: g(20), w: 34, h: 40, material: 'egg', shape: 'circle' });
      buildTower(blocks, pigs, 1390, 136, 2, 'wood', 'ice', [pickPig(0.2), 'minion'], id % 2 === 0, false);
    } else {
      blocks.push({ x: 1005, y: g(45), w: 28, h: 90, material: 'wood' });
      buildTower(blocks, pigs, 1195, 150, 2, 'wood', 'wood', ['minion', pickPig(0.15)], true, true);
      buildTower(
        blocks,
        pigs,
        1445,
        130,
        isBoss ? 2 : 1,
        'ice',
        'wood',
        [isBoss ? 'helmet' : 'minion', 'minion'],
        false,
        true
      );
    }
    if (isBoss) pigs.push({ x: 1320, y: g(22), type: 'corporal' });
  } else if (chapterIdx === 1) {
    // Chapter 2 (11-20): Coral Reef Cove — Sky Balloons suspending TNT & Stone over Glass Roofs
    if (variant === 0) {
      buildTower(blocks, pigs, 1165, 150, 1, 'ice', 'ice', ['helmet'], false, false);
      addBalloonPayload(blocks, 1165, 240, id % 2 === 0 ? 'tnt' : 'stone');
      buildTower(blocks, pigs, 1425, 146, 2, 'wood', 'wood', ['minion', pickPig(0.2)], id >= 15, true);
    } else if (variant === 1) {
      buildTower(blocks, pigs, 1105, 136, 1, 'wood', 'ice', ['minion'], false, false);
      addBalloonPayload(blocks, 1105, 240, 'tnt');
      blocks.push({ x: 1265, y: g(20), w: 34, h: 40, material: 'egg', shape: 'circle' });
      buildTower(blocks, pigs, 1420, 142, 2, 'ice', 'wood', [pickPig(0.2), 'helmet'], false, true);
    } else {
      buildTower(blocks, pigs, 1150, 148, 2, 'wood', 'ice', ['minion', 'helmet'], true, false);
      buildTower(blocks, pigs, 1435, 146, 1, 'ice', 'ice', [pickPig(0.25)], false, false);
      addBalloonPayload(blocks, 1435, 245, 'tnt');
    }
    if (isBoss) pigs.push({ x: 1290, y: g(24), type: 'corporal' });
  } else if (chapterIdx === 2) {
    // Chapter 3 (21-30): Cobalt Jungle Outpost — Spiked Barricades & Perched Rolling Boulders
    blocks.push({ x: 985, y: g(58), w: 30, h: 116, material: 'spike' });
    if (variant === 0) {
      buildTower(blocks, pigs, 1185, 150, 2, 'wood', 'stone', [pickPig(0.2), pickPig(0.3)], id % 2 === 0, true);
      blocks.push({ x: 1365, y: g(75), w: 26, h: 150, material: 'stone' });
      blocks.push({ x: 1475, y: g(75), w: 26, h: 150, material: 'stone' });
      blocks.push({ x: 1420, y: g(162), w: 148, h: 22, material: 'wood' });
      blocks.push({ x: 1388, y: g(192), w: 22, h: 36, material: 'ice' });
      blocks.push({ x: 1430, y: g(206), w: 62, h: 62, material: 'boulder', shape: 'circle' });
      pigs.push({ x: 1420, y: g(22), type: pickPig(0.25) });
    } else if (variant === 1) {
      buildTower(blocks, pigs, 1155, 148, 2, 'stone', 'wood', [pickPig(0.2), 'helmet'], false, true);
      buildTower(blocks, pigs, 1435, 150, 2, 'wood', 'ice', ['minion', pickPig(0.3)], true, false);
      blocks.push({ x: 1300, y: g(245), w: 132, h: 20, material: 'steel' });
      pigs.push({ x: 1300, y: g(277), type: 'helmet' });
    } else {
      buildTower(blocks, pigs, 1170, 146, 1, 'stone', 'ice', [pickPig(0.2)], false, false);
      addBalloonPayload(blocks, 1170, 245, 'boulder');
      buildTower(blocks, pigs, 1445, 152, 2, 'wood', 'stone', [pickPig(0.3), 'helmet'], true, true);
    }
    if (isBoss) pigs.push({ x: 1565, y: g(26), type: 'corporal' });
  } else if (chapterIdx === 3) {
    // Chapter 4 (31-40): Timber Ravine — Elevated Steel Shelves, Bridges & Balloon TNT Drops
    if (variant === 0) {
      blocks.push({ x: 995, y: g(58), w: 32, h: 116, material: 'stone' });
      buildTower(blocks, pigs, 1165, 150, 2, 'stone', 'wood', [pickPig(0.2), pickPig(0.35)], true, true);
      buildTower(blocks, pigs, 1425, 146, 2, 'wood', 'stone', [pickPig(0.3), 'helmet'], false, false);
      blocks.push({ x: 1295, y: g(305), w: 148, h: 20, material: 'steel' });
      pigs.push({ x: 1295, y: g(337), type: 'helmet' });
    } else if (variant === 1) {
      buildTower(blocks, pigs, 1125, 142, 2, 'wood', 'stone', [pickPig(0.25), 'helmet'], false, true);
      buildTower(blocks, pigs, 1425, 142, 2, 'stone', 'wood', [pickPig(0.35), 'minion'], false, true);
      blocks.push({ x: 1275, y: g(128), w: 126, h: 22, material: 'ice' });
      pigs.push({ x: 1275, y: g(160), type: 'helmet' });
      addBalloonPayload(blocks, 1275, 275, 'tnt');
    } else {
      blocks.push({ x: 985, y: g(60), w: 30, h: 120, material: 'spike' });
      buildTower(blocks, pigs, 1185, 152, 2, 'stone', 'wood', [pickPig(0.3), 'corporal'], true, true);
      buildTower(blocks, pigs, 1470, 146, 2, 'wood', 'stone', ['helmet', pickPig(0.25)], false, true);
    }
    if (isBoss) {
      pigs.push({ x: 1585, y: g(26), type: 'corporal' });
      blocks.push({ x: 1585, y: g(88), w: 110, h: 20, material: 'steel' });
    }
  } else if (chapterIdx === 4) {
    // Chapter 5 (41-50): Bouncy Bazaar — Spring Drum Bumpers & Spinning Windmill Gates
    blocks.push({ x: 955, y: g(175), w: 18, h: 156, material: 'windmill' });
    if (variant === 0) {
      blocks.push({ x: 1055, y: g(295), w: 58, h: 58, material: 'bumper', shape: 'circle' });
      buildTower(blocks, pigs, 1205, 152, 2, 'wood', 'stone', [pickPig(0.3), 'helmet'], true, true);
      buildTower(blocks, pigs, 1475, 150, 2, 'stone', 'wood', [pickPig(0.35), 'corporal'], false, true);
    } else if (variant === 1) {
      blocks.push({ x: 1045, y: g(95), w: 56, h: 56, material: 'bumper', shape: 'circle' });
      buildTower(blocks, pigs, 1215, 150, 2, 'stone', 'wood', ['helmet', pickPig(0.3)], false, true);
      buildTower(blocks, pigs, 1485, 150, 2, 'wood', 'stone', ['corporal', pickPig(0.2)], true, false);
      blocks.push({ x: 1350, y: g(295), w: 140, h: 20, material: 'steel' });
      pigs.push({ x: 1350, y: g(328), type: 'helmet' });
    } else {
      blocks.push({ x: 1295, y: g(285), w: 86, h: 18, material: 'bumper', angle: -0.3 });
      buildTower(blocks, pigs, 1155, 148, 2, 'stone', 'wood', [pickPig(0.25), 'helmet'], true, true);
      buildTower(blocks, pigs, 1455, 152, 2, 'wood', 'stone', [pickPig(0.4), 'helmet'], false, true);
      blocks.push({ x: 1305, y: g(20), w: 34, h: 40, material: 'egg', shape: 'circle' });
    }
    if (isBoss) {
      pigs.push({ x: 1615, y: g(26), type: 'corporal' });
      blocks.push({ x: 1615, y: g(90), w: 112, h: 20, material: 'steel' });
    }
  } else if (chapterIdx === 5) {
    // Chapter 6 (51-60): Ironwood Fortress — Steel Eaves, Spiked Shields & Windmill Deflectors
    blocks.push({ x: 985, y: g(60), w: 30, h: 120, material: 'spike' });
    if (variant === 0) {
      blocks.push({ x: 1220, y: g(305), w: 280, h: 20, material: 'steel' });
      buildTower(blocks, pigs, 1145, 146, 2, 'stone', 'wood', ['helmet', pickPig(0.4)], true, false);
      buildTower(blocks, pigs, 1345, 146, 2, 'wood', 'stone', [pickPig(0.35), 'corporal'], false, true);
      pigs.push({ x: 1220, y: g(337), type: 'helmet' });
      blocks.push({ x: 1520, y: g(195), w: 18, h: 150, material: 'windmill' });
      pigs.push({ x: 1585, y: g(24), type: 'corporal' });
    } else if (variant === 1) {
      blocks.push({ x: 955, y: g(220), w: 18, h: 150, material: 'windmill' });
      buildTower(blocks, pigs, 1185, 152, 2, 'stone', 'stone', ['helmet', 'corporal'], false, true);
      buildTower(blocks, pigs, 1465, 154, 2, 'wood', 'stone', [pickPig(0.35), 'helmet'], true, true);
      blocks.push({ x: 1325, y: g(290), w: 56, h: 56, material: 'bumper', shape: 'circle' });
    } else {
      blocks.push({ x: 1090, y: g(305), w: 115, h: 18, material: 'steel', angle: 0.16 });
      blocks.push({ x: 1090, y: g(348), w: 62, h: 62, material: 'boulder', shape: 'circle' });
      buildTower(blocks, pigs, 1215, 150, 2, 'stone', 'wood', [pickPig(0.35), 'helmet'], true, false);
      buildTower(blocks, pigs, 1475, 154, 2, 'stone', 'stone', ['corporal', pickPig(0.3)], false, true);
    }
    if (isBoss) {
      pigs.push({ x: 1595, y: g(26), type: 'corporal' });
      blocks.push({ x: 1595, y: g(92), w: 112, h: 20, material: 'steel' });
    }
  } else if (chapterIdx === 6) {
    // Chapter 7 (61-70): Piggy Gatehouses — Windmill Portcullis, Balloon Boulders & Steel Roofs
    blocks.push({ x: 965, y: g(180), w: 18, h: 162, material: 'windmill' });
    if (variant === 0) {
      blocks.push({ x: 1245, y: g(310), w: 300, h: 22, material: 'steel' });
      buildTower(blocks, pigs, 1155, 148, 2, 'stone', 'wood', ['helmet', 'corporal'], true, false);
      buildTower(blocks, pigs, 1365, 148, 2, 'stone', 'stone', ['corporal', 'helmet'], false, true);
      pigs.push({ x: 1245, y: g(344), type: 'corporal' });
    } else if (variant === 1) {
      buildTower(blocks, pigs, 1185, 150, 1, 'stone', 'ice', ['corporal'], false, false);
      addBalloonPayload(blocks, 1185, 250, 'boulder');
      buildTower(blocks, pigs, 1465, 158, 3, 'stone', 'wood', ['helmet', 'corporal', 'helmet'], true, true);
    } else {
      blocks.push({ x: 1055, y: g(275), w: 56, h: 56, material: 'bumper', shape: 'circle' });
      buildTower(blocks, pigs, 1195, 154, 3, 'stone', 'wood', ['helmet', 'corporal', 'helmet'], true, true);
      buildTower(blocks, pigs, 1485, 150, 2, 'stone', 'stone', ['corporal', 'helmet'], false, true);
      blocks.push({ x: 1485, y: g(305), w: 176, h: 20, material: 'steel' });
    }
    if (isBoss) {
      pigs.push({ x: 1610, y: g(36), type: 'king' });
      blocks.push({ x: 1610, y: g(105), w: 120, h: 20, material: 'steel' });
    }
  } else if (chapterIdx === 7) {
    // Chapter 8 (71-80): Obsidian Armory — Molten Magma Cores inside Stone Vaults & Bumpers
    if (variant === 0) {
      blocks.push({ x: 990, y: g(60), w: 28, h: 120, material: 'steel' });
      blocks.push({ x: 1060, y: g(240), w: 56, h: 56, material: 'bumper', shape: 'circle' });
      buildTower(blocks, pigs, 1195, 152, 2, 'stone', 'stone', ['corporal', 'helmet'], false, true);
      blocks.push({ x: 1195, y: g(26), w: 48, h: 48, material: 'magma' });
      buildTower(blocks, pigs, 1475, 154, 2, 'wood', 'stone', ['helmet', 'corporal'], true, true);
    } else if (variant === 1) {
      buildTower(blocks, pigs, 1145, 148, 2, 'stone', 'wood', ['helmet', 'corporal'], false, true);
      blocks.push({ x: 1300, y: g(25), w: 48, h: 48, material: 'magma' });
      blocks.push({ x: 1300, y: g(85), w: 116, h: 20, material: 'stone' });
      pigs.push({ x: 1300, y: g(118), type: 'corporal' });
      buildTower(blocks, pigs, 1455, 148, 2, 'stone', 'stone', ['corporal', 'helmet'], false, true);
      blocks.push({ x: 1300, y: g(295), w: 260, h: 22, material: 'steel' });
    } else {
      blocks.push({ x: 965, y: g(185), w: 18, h: 160, material: 'windmill' });
      buildTower(blocks, pigs, 1185, 152, 3, 'stone', 'wood', ['helmet', 'corporal', 'helmet'], false, true);
      blocks.push({ x: 1345, y: g(26), w: 48, h: 48, material: 'magma' });
      buildTower(blocks, pigs, 1500, 152, 2, 'stone', 'stone', ['corporal', 'helmet'], true, true);
    }
    if (isBoss) {
      pigs.push({ x: 1630, y: g(36), type: 'king' });
      blocks.push({ x: 1630, y: g(108), w: 120, h: 20, material: 'steel' });
    }
  } else if (chapterIdx === 8) {
    // Chapter 9 (81-90): Mudbeard's Citadel — Double Windmills, Spiked Ramparts & Steel Battlements
    blocks.push({ x: 960, y: g(60), w: 30, h: 120, material: 'spike' });
    blocks.push({ x: 960, y: g(235), w: 18, h: 148, material: 'windmill' });
    if (variant === 0) {
      blocks.push({ x: 1230, y: g(310), w: 310, h: 22, material: 'steel' });
      buildTower(blocks, pigs, 1145, 150, 2, 'stone', 'stone', ['helmet', 'corporal'], true, false);
      buildTower(blocks, pigs, 1365, 150, 2, 'stone', 'wood', ['corporal', 'helmet'], false, true);
      pigs.push({ x: 1230, y: g(344), type: 'corporal' });
      blocks.push({ x: 1555, y: g(195), w: 18, h: 150, material: 'windmill' });
    } else if (variant === 1) {
      buildTower(blocks, pigs, 1175, 152, 3, 'stone', 'wood', ['helmet', 'corporal', 'helmet'], true, true);
      blocks.push({ x: 1335, y: g(285), w: 56, h: 56, material: 'bumper', shape: 'circle' });
      buildTower(blocks, pigs, 1495, 154, 2, 'stone', 'stone', ['corporal', 'helmet'], false, true);
      blocks.push({ x: 1495, y: g(310), w: 180, h: 20, material: 'steel' });
      pigs.push({ x: 1495, y: g(344), type: 'corporal' });
    } else {
      buildTower(blocks, pigs, 1145, 148, 2, 'stone', 'stone', ['helmet', 'corporal'], false, true);
      addBalloonPayload(blocks, 1305, 255, 'tnt');
      pigs.push({ x: 1305, y: g(26), type: 'corporal' });
      buildTower(blocks, pigs, 1470, 152, 3, 'wood', 'stone', ['helmet', 'corporal', 'helmet'], true, true);
    }
    if (isBoss) {
      pigs.push({ x: 1625, y: g(36), type: 'king' });
    }
  } else {
    // Chapter 10 (91-100): Volcanic Throne Room — Combined Gauntlet (Magma + Windmills + Balloons + Bumpers + Steel)
    blocks.push({ x: 965, y: g(75), w: 30, h: 150, material: 'steel' });
    blocks.push({ x: 965, y: g(245), w: 58, h: 58, material: 'bumper', shape: 'circle' });
    blocks.push({ x: 1275, y: g(345), w: 360, h: 22, material: 'steel' });

    buildTower(blocks, pigs, 1115, 146, 2, 'stone', 'stone', ['helmet', 'corporal'], true, false);
    buildTower(blocks, pigs, 1435, 146, 2, 'stone', 'wood', ['corporal', 'helmet'], false, true);

    if (variant === 0 || isBoss) {
      pigs.push({ x: 1275, y: g(36), type: isBoss ? 'king' : 'corporal' });
      blocks.push({ x: 1275, y: g(120), w: 112, h: 22, material: 'wood' });
      blocks.push({ x: 1275, y: g(152), w: 48, h: 48, material: 'magma' });
      blocks.push({ x: 1565, y: g(185), w: 18, h: 152, material: 'windmill' });
    } else if (variant === 1) {
      addBalloonPayload(blocks, 1275, 225, 'magma');
      pigs.push({ x: 1275, y: g(26), type: 'corporal' });
      blocks.push({ x: 1560, y: g(60), w: 30, h: 120, material: 'spike' });
    } else {
      blocks.push({ x: 1275, y: g(180), w: 18, h: 146, material: 'windmill' });
      blocks.push({ x: 1275, y: g(26), w: 48, h: 48, material: 'magma' });
      pigs.push({ x: 1275, y: g(378), type: 'corporal' });
    }

    buildTower(blocks, pigs, 1665, 134, 2, 'wood', 'stone', ['helmet', 'minion'], true, true);
  }

  // Tailor bird roster to difficulty & obstacles present across all 11 hero birds
  const hasStoneOrArmor = blocks.some(
    (b) => b.material === 'stone' || b.material === 'steel' || b.material === 'spike'
  );
  const hasIce = blocks.some((b) => b.material === 'ice');
  let birds: BirdType[];

  if (difficulty === 'Easy') {
    const easySets: BirdType[][] = [
      ['red', 'chuck', 'bubbles', 'red'],
      ['blues', 'stella', 'chuck', 'red'],
      ['hal', 'red', 'bubbles', 'bomb'],
      ['silver', 'blues', 'chuck', 'red'],
    ];
    birds = [...easySets[(id - 1) % easySets.length]];
    if (id === 1) birds = ['red', 'chuck', 'bubbles', 'hal'];
    if (hasIce && !birds.includes('blues')) birds[1] = 'blues';
  } else if (difficulty === 'Medium') {
    const medSets: BirdType[][] = [
      ['hal', 'bomb', 'stella', 'chuck'],
      ['bubbles', 'silver', 'matilda', 'blues'],
      ['chuck', 'hal', 'bomb', 'bubbles'],
      ['stella', 'terence', 'matilda', 'red'],
    ];
    birds = [...medSets[(id - 1) % medSets.length]];
    if (hasStoneOrArmor && !birds.includes('bomb')) birds[1] = 'bomb';
    if (isBoss) birds.unshift('mighty');
  } else {
    const hardSets: BirdType[][] = [
      ['terence', 'hal', 'bomb', 'silver', 'stella'],
      ['mighty', 'bubbles', 'matilda', 'chuck', 'blues'],
      ['silver', 'bomb', 'terence', 'hal', 'bubbles'],
      ['stella', 'mighty', 'bomb', 'matilda', 'red'],
    ];
    birds = [...hardSets[(id - 1) % hardSets.length]];
    if (isBoss && !birds.includes('mighty')) birds.unshift('mighty');
  }

  // Calibrated star thresholds from pigs & destructible blocks
  const pigScore = pigs.reduce((sum, p) => {
    if (p.type === 'king') return sum + 15000;
    if (p.type === 'corporal') return sum + 8000;
    if (p.type === 'helmet') return sum + 6500;
    return sum + 5000;
  }, 0);
  const blockBonusEstimate = Math.min(18000, blocks.length * 420);
  const t1 = Math.round((pigScore + blockBonusEstimate * 0.45) / 1000) * 1000;
  const t2 = t1 + 12000;
  const t3 = t2 + 12000;

  const chapterObstacleNotes = [
    'Beachfront wood & glass towers with TNT harbor traps.',
    'Pop sky balloons to drop TNT and boulders through glass roofs.',
    'Guarded by spiked jungle barricades and perched rolling boulders.',
    'Elevated steel shelves, ravine bridges, and balloon TNT drops.',
    'Spinning windmill gates and spring drum bumpers deflect every shot.',
    'Armored steel eaves, spiked shields, and spinning deflectors.',
    'Windmill portcullis, balloon boulders, and reinforced steel roofs.',
    'Molten magma cores hidden inside stone vaults and bumper chambers.',
    'Double spinning windmills, spiked ramparts, and steel battlements.',
    'Volcanic gauntlet of magma cores, windmills, balloons, and steel keeps.',
  ];

  return {
    id,
    chapter: chapterCfg.chapter,
    name: isBoss ? `${name} (Boss)` : name,
    subtitle:
      id === 100
        ? 'Final battle against King Leonard Mudbeard amid magma, windmills & steel!'
        : chapterObstacleNotes[chapterIdx],
    difficulty,
    theme: chapterCfg.theme,
    birds,
    blocks,
    pigs,
    starThresholds: [t1, t2, t3],
  };
}

export const LEVELS: LevelDef[] = Array.from({ length: 100 }, (_, idx) =>
  generateLevel(idx + 1)
);
