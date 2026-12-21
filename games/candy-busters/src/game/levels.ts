import type { CandyColor, GoalDef, LevelConfig } from './types';

export const TOTAL_LEVELS = 200;

export const CHAPTERS = [
  { id: 1, name: 'Sweet Pantry', range: '1–20', start: 1, end: 20, hint: 'Clusters, glass, cocoa & locks' },
  { id: 2, name: 'Cocoa Vault', range: '21–40', start: 21, end: 40, hint: 'Sturdy cocoa blocks & jam' },
  { id: 3, name: 'Ribbon Locks', range: '41–60', start: 41, end: 60, hint: 'Tangled cages & glazed rows' },
  { id: 4, name: 'Jam Panic', range: '61–80', start: 61, end: 80, hint: 'Spreading berry spills' },
  { id: 5, name: 'Frost Citadel', range: '81–100', start: 81, end: 100, hint: 'Double frost fortresses' },
  { id: 6, name: 'Caramel Maze', range: '101–120', start: 101, end: 120, hint: 'Tight paths & locked vaults' },
  { id: 7, name: 'Sugar Spire', range: '121–140', start: 121, end: 140, hint: 'Stacked blocks & fast combos' },
  { id: 8, name: 'Berry Cascade', range: '141–160', start: 141, end: 160, hint: 'Dual jam & five-flavor boards' },
  { id: 9, name: 'Gilded Bakery', range: '161–180', start: 161, end: 180, hint: 'Expert lock & cocoa layouts' },
  { id: 10, name: 'Master Kitchen', range: '181–200', start: 181, end: 200, hint: 'Final championship gauntlets' },
] as const;

function chapterFor(id: number) {
  return CHAPTERS[Math.min(CHAPTERS.length - 1, Math.floor((id - 1) / 20))];
}

function rectGlass(r1: number, c1: number, r2: number, c2: number, level = 1) {
  const items: { row: number; col: number; level: number }[] = [];
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) items.push({ row: r, col: c, level });
  }
  return items;
}

function rectCrates(r1: number, c1: number, r2: number, c2: number, hp = 1) {
  const items: { row: number; col: number; hp: number }[] = [];
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) items.push({ row: r, col: c, hp });
  }
  return items;
}

function rectLocks(r1: number, c1: number, r2: number, c2: number) {
  const items: { row: number; col: number }[] = [];
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) items.push({ row: r, col: c });
  }
  return items;
}

// First 24 handcrafted signature stages
const HANDCRAFTED: Omit<LevelConfig, 'chapter' | 'chapterName'>[] = [
  {
    id: 1,
    name: 'First Batch',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 20,
    starScores: [2800, 5200, 8200],
    goals: [
      { id: 'berry', kind: 'color', color: 'berry', target: 22, label: 'Berry' },
      { id: 'citrus', kind: 'color', color: 'citrus', target: 22, label: 'Citrus' },
    ],
    boosters: { hammer: 2, 'row-blast': 1, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 2,
    name: 'Sugar Glaze',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 22,
    starScores: [3800, 6600, 9800],
    sugarGlassMap: rectGlass(2, 2, 5, 5, 1),
    goals: [
      { id: 'glass', kind: 'sugarGlass', target: 16, label: 'Sugar Glass' },
      { id: 'mint', kind: 'color', color: 'mint', target: 24, label: 'Mint' },
    ],
    boosters: { hammer: 2, 'row-blast': 1, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 3,
    name: 'Wafer Pantry',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 24,
    starScores: [4200, 7200, 10800],
    crateMap: [...rectCrates(3, 1, 3, 2, 1), ...rectCrates(3, 5, 3, 6, 1), ...rectCrates(5, 2, 5, 5, 1)],
    goals: [
      { id: 'crate', kind: 'crate', target: 8, label: 'Crates' },
      { id: 'blueberry', kind: 'color', color: 'blueberry', target: 26, label: 'Blueberry' },
    ],
    boosters: { hammer: 2, 'row-blast': 1, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 4,
    name: 'Rocket Alley',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'plum'],
    moves: 22,
    starScores: [5000, 8600, 12800],
    sugarGlassMap: [...rectGlass(1, 0, 1, 7, 1), ...rectGlass(6, 0, 6, 7, 1)],
    goals: [
      { id: 'glass', kind: 'sugarGlass', target: 16, label: 'Sugar Glass' },
      { id: 'plum', kind: 'color', color: 'plum', target: 28, label: 'Plum' },
    ],
    boosters: { hammer: 2, 'row-blast': 2, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 5,
    name: 'Checker Frost',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 23,
    starScores: [5600, 9400, 13800],
    sugarGlassMap: (() => {
      const cells: { row: number; col: number; level: number }[] = [];
      for (let r = 1; r <= 6; r++) for (let c = 1; c <= 6; c++) if ((r + c) % 2 === 0) cells.push({ row: r, col: c, level: 1 });
      return cells;
    })(),
    goals: [
      { id: 'glass', kind: 'sugarGlass', target: 18, label: 'Sugar Glass' },
      { id: 'score', kind: 'score', target: 5600, label: 'Score' },
    ],
    boosters: { hammer: 2, 'row-blast': 1, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 6,
    name: 'Tight Budget',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 18,
    starScores: [4800, 8200, 12000],
    crateMap: [{ row: 2, col: 3, hp: 1 }, { row: 2, col: 4, hp: 1 }, { row: 5, col: 3, hp: 1 }, { row: 5, col: 4, hp: 1 }],
    sugarGlassMap: rectGlass(3, 2, 4, 5, 1),
    goals: [
      { id: 'glass', kind: 'sugarGlass', target: 8, label: 'Sugar Glass' },
      { id: 'crate', kind: 'crate', target: 4, label: 'Crates' },
      { id: 'berry', kind: 'color', color: 'berry', target: 24, label: 'Berry' },
    ],
    boosters: { hammer: 2, 'row-blast': 1, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 7,
    name: 'Double Crust',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 25,
    starScores: [6200, 10200, 14800],
    crateMap: [
      { row: 2, col: 2, hp: 2 }, { row: 2, col: 5, hp: 2 },
      { row: 5, col: 2, hp: 2 }, { row: 5, col: 5, hp: 2 },
      { row: 3, col: 3, hp: 1 }, { row: 3, col: 4, hp: 1 },
      { row: 4, col: 3, hp: 1 }, { row: 4, col: 4, hp: 1 },
    ],
    goals: [
      { id: 'crate', kind: 'crate', target: 8, label: 'Crates' },
      { id: 'berry', kind: 'color', color: 'berry', target: 28, label: 'Berry' },
    ],
    boosters: { hammer: 3, 'row-blast': 1, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 8,
    name: 'Cocoa Pillars',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 26,
    starScores: [6800, 11200, 16000],
    crateMap: [
      { row: 2, col: 1, hp: 3 }, { row: 5, col: 1, hp: 3 },
      { row: 2, col: 6, hp: 3 }, { row: 5, col: 6, hp: 3 },
      { row: 3, col: 3, hp: 2 }, { row: 4, col: 4, hp: 2 },
    ],
    goals: [
      { id: 'crate', kind: 'crate', target: 6, label: 'Cocoa Blocks' },
      { id: 'citrus', kind: 'color', color: 'citrus', target: 30, label: 'Citrus' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 9,
    name: 'Crystal Glaze',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'plum'],
    moves: 27,
    starScores: [7600, 12400, 17800],
    sugarGlassMap: rectGlass(2, 2, 5, 5, 2),
    goals: [
      { id: 'glass', kind: 'sugarGlass', target: 16, label: 'Sugar Glass' },
      { id: 'citrus', kind: 'color', color: 'citrus', target: 30, label: 'Citrus' },
      { id: 'mint', kind: 'color', color: 'mint', target: 30, label: 'Mint' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 10,
    name: 'Crossroad Wall',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 26,
    starScores: [7200, 11800, 16800],
    crateMap: [...rectCrates(3, 0, 3, 2, 2), ...rectCrates(3, 5, 3, 7, 2), { row: 4, col: 3, hp: 3 }, { row: 4, col: 4, hp: 3 }],
    sugarGlassMap: rectGlass(5, 2, 6, 5, 1),
    goals: [
      { id: 'crate', kind: 'crate', target: 8, label: 'Cocoa Blocks' },
      { id: 'glass', kind: 'sugarGlass', target: 8, label: 'Sugar Glass' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 2, shuffle: 2 },
  },
  {
    id: 11,
    name: 'Corner Fortress',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 28,
    starScores: [7800, 12800, 18500],
    crateMap: [
      { row: 0, col: 0, hp: 3 }, { row: 0, col: 1, hp: 2 }, { row: 1, col: 0, hp: 2 },
      { row: 0, col: 7, hp: 3 }, { row: 0, col: 6, hp: 2 }, { row: 1, col: 7, hp: 2 },
      { row: 7, col: 0, hp: 3 }, { row: 7, col: 1, hp: 2 }, { row: 6, col: 0, hp: 2 },
      { row: 7, col: 7, hp: 3 }, { row: 7, col: 6, hp: 2 }, { row: 6, col: 7, hp: 2 },
    ],
    goals: [
      { id: 'crate', kind: 'crate', target: 12, label: 'Cocoa Blocks' },
      { id: 'score', kind: 'score', target: 7800, label: 'Score' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 2, shuffle: 3 },
  },
  {
    id: 12,
    name: 'Twin Frost Gates',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 28,
    starScores: [8600, 13800, 19800],
    sugarGlassMap: [...rectGlass(1, 2, 2, 5, 2), ...rectGlass(5, 2, 6, 5, 2)],
    crateMap: [...rectCrates(3, 1, 4, 1, 3), ...rectCrates(3, 6, 4, 6, 3), ...rectCrates(3, 3, 4, 4, 2)],
    goals: [
      { id: 'glass', kind: 'sugarGlass', target: 16, label: 'Sugar Glass' },
      { id: 'crate', kind: 'crate', target: 8, label: 'Cocoa Blocks' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 2, shuffle: 3 },
  },
  {
    id: 13,
    name: 'Wrapped Treats',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 22,
    starScores: [5400, 9200, 13600],
    lockedMap: [...rectLocks(2, 2, 2, 5), ...rectLocks(5, 2, 5, 5)],
    goals: [
      { id: 'lock', kind: 'lock', target: 8, label: 'Ribbon Locks' },
      { id: 'berry', kind: 'color', color: 'berry', target: 26, label: 'Berry' },
    ],
    boosters: { hammer: 2, 'row-blast': 1, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 14,
    name: 'Bow Lattice',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'plum'],
    moves: 24,
    starScores: [6200, 10400, 15200],
    lockedMap: [
      { row: 1, col: 1 }, { row: 1, col: 3 }, { row: 1, col: 4 }, { row: 1, col: 6 },
      { row: 3, col: 2 }, { row: 3, col: 5 }, { row: 4, col: 2 }, { row: 4, col: 5 },
      { row: 6, col: 1 }, { row: 6, col: 3 }, { row: 6, col: 4 }, { row: 6, col: 6 },
    ],
    goals: [
      { id: 'lock', kind: 'lock', target: 12, label: 'Ribbon Locks' },
      { id: 'plum', kind: 'color', color: 'plum', target: 28, label: 'Plum' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 15,
    name: 'Sealed Pantry',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 25,
    starScores: [6800, 11400, 16500],
    lockedMap: rectLocks(2, 2, 4, 5),
    crateMap: [{ row: 5, col: 1, hp: 2 }, { row: 5, col: 2, hp: 1 }, { row: 5, col: 5, hp: 1 }, { row: 5, col: 6, hp: 2 }],
    goals: [
      { id: 'lock', kind: 'lock', target: 12, label: 'Ribbon Locks' },
      { id: 'crate', kind: 'crate', target: 4, label: 'Crates' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 16,
    name: 'Frosted Cages',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 26,
    starScores: [7400, 12200, 17800],
    sugarGlassMap: rectGlass(2, 2, 5, 5, 1),
    lockedMap: [
      { row: 2, col: 2 }, { row: 2, col: 5 }, { row: 3, col: 3 }, { row: 3, col: 4 },
      { row: 4, col: 3 }, { row: 4, col: 4 }, { row: 5, col: 2 }, { row: 5, col: 5 },
    ],
    goals: [
      { id: 'lock', kind: 'lock', target: 8, label: 'Ribbon Locks' },
      { id: 'glass', kind: 'sugarGlass', target: 16, label: 'Sugar Glass' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 2, shuffle: 2 },
  },
  {
    id: 17,
    name: 'Prison Bars',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 26,
    starScores: [7800, 12800, 18800],
    lockedMap: [...rectLocks(1, 2, 6, 2), ...rectLocks(1, 5, 6, 5)],
    crateMap: [{ row: 3, col: 0, hp: 2 }, { row: 4, col: 0, hp: 2 }, { row: 3, col: 7, hp: 2 }, { row: 4, col: 7, hp: 2 }],
    goals: [
      { id: 'lock', kind: 'lock', target: 12, label: 'Ribbon Locks' },
      { id: 'crate', kind: 'crate', target: 4, label: 'Crates' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 2, shuffle: 3 },
  },
  {
    id: 18,
    name: 'Gilded Vault',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 28,
    starScores: [8800, 14500, 21000],
    lockedMap: [
      { row: 2, col: 2 }, { row: 2, col: 3 }, { row: 2, col: 4 }, { row: 2, col: 5 },
      { row: 3, col: 2 }, { row: 3, col: 5 }, { row: 4, col: 2 }, { row: 4, col: 5 },
      { row: 5, col: 2 }, { row: 5, col: 3 }, { row: 5, col: 4 }, { row: 5, col: 5 },
    ],
    crateMap: [{ row: 3, col: 3, hp: 3 }, { row: 3, col: 4, hp: 3 }, { row: 4, col: 3, hp: 3 }, { row: 4, col: 4, hp: 3 }],
    goals: [
      { id: 'lock', kind: 'lock', target: 12, label: 'Ribbon Locks' },
      { id: 'crate', kind: 'crate', target: 4, label: 'Cocoa Blocks' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 2, shuffle: 3 },
  },
  {
    id: 19,
    name: 'Berry Spill',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 22,
    starScores: [6000, 10200, 15200],
    jamMap: [{ row: 3, col: 3 }, { row: 3, col: 4 }, { row: 4, col: 3 }, { row: 4, col: 4 }],
    goals: [
      { id: 'jam', kind: 'jam', target: 4, label: 'Clear Jam' },
      { id: 'score', kind: 'score', target: 6000, label: 'Score' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 1, shuffle: 2 },
  },
  {
    id: 20,
    name: 'Dual Puddles',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry'],
    moves: 24,
    starScores: [7000, 11800, 17400],
    jamMap: [
      { row: 1, col: 1 }, { row: 1, col: 2 }, { row: 2, col: 1 },
      { row: 5, col: 6 }, { row: 6, col: 5 }, { row: 6, col: 6 },
    ],
    crateMap: [{ row: 3, col: 3, hp: 2 }, { row: 4, col: 4, hp: 2 }],
    goals: [
      { id: 'jam', kind: 'jam', target: 6, label: 'Clear Jam' },
      { id: 'crate', kind: 'crate', target: 2, label: 'Crates' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 2, shuffle: 2 },
  },
  {
    id: 21,
    name: 'Sticky Crates',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'plum'],
    moves: 26,
    starScores: [7600, 12600, 18800],
    jamMap: [
      { row: 6, col: 1 }, { row: 6, col: 2 }, { row: 6, col: 5 }, { row: 6, col: 6 },
      { row: 7, col: 3 }, { row: 7, col: 4 },
    ],
    crateMap: [
      { row: 4, col: 1, hp: 2 }, { row: 4, col: 2, hp: 2 },
      { row: 4, col: 5, hp: 2 }, { row: 4, col: 6, hp: 2 },
    ],
    lockedMap: [{ row: 2, col: 3 }, { row: 2, col: 4 }],
    goals: [
      { id: 'jam', kind: 'jam', target: 6, label: 'Clear Jam' },
      { id: 'crate', kind: 'crate', target: 4, label: 'Crates' },
      { id: 'lock', kind: 'lock', target: 2, label: 'Ribbon Locks' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 2, shuffle: 3 },
  },
  {
    id: 22,
    name: 'Glazed Tide',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 27,
    starScores: [8600, 14200, 20800],
    jamMap: [
      { row: 7, col: 0 }, { row: 7, col: 1 }, { row: 7, col: 2 },
      { row: 7, col: 5 }, { row: 7, col: 6 }, { row: 7, col: 7 },
    ],
    sugarGlassMap: rectGlass(2, 2, 4, 5, 2),
    goals: [
      { id: 'jam', kind: 'jam', target: 6, label: 'Clear Jam' },
      { id: 'glass', kind: 'sugarGlass', target: 12, label: 'Sugar Glass' },
    ],
    boosters: { hammer: 3, 'row-blast': 2, 'color-pop': 2, shuffle: 3 },
  },
  {
    id: 23,
    name: 'Locked Spill',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 28,
    starScores: [9400, 15400, 22400],
    jamMap: [
      { row: 3, col: 2 }, { row: 3, col: 3 }, { row: 3, col: 4 }, { row: 3, col: 5 },
      { row: 4, col: 2 }, { row: 4, col: 5 },
    ],
    lockedMap: [
      { row: 3, col: 2 }, { row: 3, col: 5 }, { row: 4, col: 2 }, { row: 4, col: 5 },
      { row: 2, col: 3 }, { row: 2, col: 4 },
    ],
    crateMap: [{ row: 5, col: 3, hp: 3 }, { row: 5, col: 4, hp: 3 }],
    goals: [
      { id: 'jam', kind: 'jam', target: 6, label: 'Clear Jam' },
      { id: 'lock', kind: 'lock', target: 6, label: 'Ribbon Locks' },
      { id: 'crate', kind: 'crate', target: 2, label: 'Cocoa Blocks' },
    ],
    boosters: { hammer: 4, 'row-blast': 2, 'color-pop': 2, shuffle: 3 },
  },
  {
    id: 24,
    name: 'Grand Gate',
    rows: 8, cols: 8,
    colors: ['berry', 'citrus', 'mint', 'blueberry', 'plum'],
    moves: 30,
    starScores: [11000, 17500, 25500],
    sugarGlassMap: rectGlass(1, 1, 6, 6, 1),
    crateMap: [
      { row: 2, col: 2, hp: 3 }, { row: 2, col: 5, hp: 3 },
      { row: 5, col: 2, hp: 3 }, { row: 5, col: 5, hp: 3 },
    ],
    lockedMap: [
      { row: 1, col: 3 }, { row: 1, col: 4 }, { row: 6, col: 3 }, { row: 6, col: 4 },
      { row: 3, col: 1 }, { row: 4, col: 6 },
    ],
    jamMap: [{ row: 3, col: 3 }, { row: 3, col: 4 }, { row: 4, col: 3 }, { row: 4, col: 4 }],
    goals: [
      { id: 'jam', kind: 'jam', target: 4, label: 'Clear Jam' },
      { id: 'lock', kind: 'lock', target: 6, label: 'Ribbon Locks' },
      { id: 'crate', kind: 'crate', target: 4, label: 'Cocoa Blocks' },
    ],
    boosters: { hammer: 4, 'row-blast': 3, 'color-pop': 2, shuffle: 3 },
  },
];

// Deterministic PRNG for Stages 25–200 so every stage is consistent across reloads
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ADJECTIVES = [
  'Frosted', 'Glazed', 'Toasted', 'Spiced', 'Velvet', 'Golden', 'Caramel', 'Honeyed',
  'Crisp', 'Royal', 'Berry', 'Amber', 'Twisted', 'Gilded', 'Sweet', 'Bitter',
];
const NOUNS = [
  'Vault', 'Bridge', 'Tower', 'Garden', 'Cellar', 'Pantry', 'Lattice', 'Gate',
  'Spiral', 'Chamber', 'Arch', 'Crown', 'Trench', 'Meadow', 'Loom', 'Kitchen',
];

const ALL_COLORS: CandyColor[] = ['berry', 'citrus', 'mint', 'blueberry', 'plum'];
const COLOR_LABELS: Record<CandyColor, string> = {
  berry: 'Berry',
  citrus: 'Citrus',
  mint: 'Mint',
  blueberry: 'Blueberry',
  plum: 'Plum',
};

function buildGeneratedLevel(id: number): LevelConfig {
  const rng = mulberry32(id * 9781 + 4129);
  const ch = chapterFor(id);
  const tier = Math.floor((id - 1) / 20); // 0..9
  const isBoss = id % 20 === 0;
  const isMiniBoss = id % 10 === 0;

  const adj = ADJECTIVES[Math.floor(rng() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(rng() * NOUNS.length)];
  const name = id === 200 ? 'Grand Finale' : isBoss ? `${ch.name} Crown` : `${adj} ${noun}`;

  const useFiveColors = tier >= 2 || rng() < 0.55;
  const colorPool = [...ALL_COLORS];
  if (!useFiveColors) {
    const dropIdx = Math.floor(rng() * colorPool.length);
    colorPool.splice(dropIdx, 1);
  }

  const pattern = id % 6;
  const glassMap: { row: number; col: number; level: number }[] = [];
  const crateMap: { row: number; col: number; hp: number }[] = [];
  const lockedMap: { row: number; col: number }[] = [];
  const jamMap: { row: number; col: number }[] = [];

  const crateSet = new Set<string>();
  const addCrate = (r: number, c: number, hp: number) => {
    const key = `${r},${c}`;
    if (crateSet.has(key)) return;
    crateSet.add(key);
    crateMap.push({ row: r, col: c, hp });
  };

  const lockSet = new Set<string>();
  const addLock = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (crateSet.has(key) || lockSet.has(key)) return;
    lockSet.add(key);
    lockedMap.push({ row: r, col: c });
  };

  const glassSet = new Set<string>();
  const addGlass = (r: number, c: number, level: number) => {
    const key = `${r},${c}`;
    if (crateSet.has(key) || glassSet.has(key)) return;
    glassSet.add(key);
    glassMap.push({ row: r, col: c, level });
  };

  const jamSet = new Set<string>();
  const addJam = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (crateSet.has(key) || jamSet.has(key)) return;
    jamSet.add(key);
    jamMap.push({ row: r, col: c });
  };

  const defaultHp = tier >= 5 ? 3 : tier >= 2 ? 2 : 1;
  const doubleGlassChance = Math.min(0.85, 0.25 + tier * 0.08);

  if (pattern === 0) {
    // Symmetric twin pillars + center jam/locks
    for (let r = 2; r <= 5; r++) {
      addCrate(r, 1, r % 2 === 0 ? defaultHp : Math.max(1, defaultHp - 1));
      addCrate(r, 6, r % 2 === 0 ? defaultHp : Math.max(1, defaultHp - 1));
    }
    for (let r = 2; r <= 5; r++) {
      for (let c = 3; c <= 4; c++) {
        if (rng() < doubleGlassChance) addGlass(r, c, 2);
        else addGlass(r, c, 1);
      }
    }
    if (tier >= 2) {
      addLock(2, 2); addLock(2, 5); addLock(5, 2); addLock(5, 5);
    }
    if (tier >= 3 || isBoss) {
      addJam(3, 3); addJam(3, 4); addJam(4, 3); addJam(4, 4);
    }
  } else if (pattern === 1) {
    // Diamond frost & ribbon frame
    for (let r = 1; r <= 6; r++) {
      for (let c = 1; c <= 6; c++) {
        const dist = Math.abs(r - 3.5) + Math.abs(c - 3.5);
        if (dist <= 2.2) addGlass(r, c, rng() < doubleGlassChance ? 2 : 1);
        else if (dist <= 3.1 && (r === 1 || r === 6 || c === 1 || c === 6)) addLock(r, c);
      }
    }
    addCrate(0, 0, defaultHp); addCrate(0, 7, defaultHp);
    addCrate(7, 0, defaultHp); addCrate(7, 7, defaultHp);
    if (tier >= 3) {
      addJam(3, 3); addJam(4, 4);
    }
  } else if (pattern === 2) {
    // Crossroad fortress
    for (let c = 1; c <= 6; c++) {
      if (c === 3 || c === 4) {
        addCrate(3, c, defaultHp);
        addCrate(4, c, defaultHp);
      } else {
        addLock(3, c);
        addLock(4, c);
      }
    }
    for (let r = 1; r <= 2; r++) {
      addGlass(r, 2, 1); addGlass(r, 5, 1);
      addGlass(7 - r, 2, rng() < doubleGlassChance ? 2 : 1);
      addGlass(7 - r, 5, rng() < doubleGlassChance ? 2 : 1);
    }
    if (tier >= 2) {
      addJam(1, 3); addJam(1, 4);
      addJam(6, 3); addJam(6, 4);
    }
  } else if (pattern === 3) {
    // Checker frost & cocoa corners
    for (let r = 1; r <= 6; r++) {
      for (let c = 1; c <= 6; c++) {
        if ((r + c) % 2 === 0) addGlass(r, c, rng() < doubleGlassChance ? 2 : 1);
      }
    }
    addCrate(2, 2, defaultHp); addCrate(2, 5, defaultHp);
    addCrate(5, 2, defaultHp); addCrate(5, 5, defaultHp);
    if (tier >= 1) {
      addLock(3, 3); addLock(3, 4); addLock(4, 3); addLock(4, 4);
    }
    if (tier >= 3) {
      addJam(0, 3); addJam(0, 4); addJam(7, 3); addJam(7, 4);
    }
  } else if (pattern === 4) {
    // Bottom jam tide + upper barrier
    const jamCount = Math.min(8, 4 + Math.floor(tier / 2));
    for (let c = 0; c < jamCount; c++) {
      const col = c % 2 === 0 ? c / 2 : 7 - Math.floor(c / 2);
      addJam(7, col);
    }
    for (let c = 1; c <= 6; c++) {
      if (c === 2 || c === 5) addCrate(4, c, defaultHp);
      else addCrate(4, c, Math.max(1, defaultHp - 1));
    }
    for (let c = 2; c <= 5; c++) {
      addLock(2, c);
      addGlass(1, c, rng() < doubleGlassChance ? 2 : 1);
    }
  } else {
    // Grand vault box
    for (let i = 2; i <= 5; i++) {
      addLock(2, i);
      addLock(5, i);
    }
    addLock(3, 2); addLock(4, 2); addLock(3, 5); addLock(4, 5);
    addCrate(3, 3, defaultHp); addCrate(3, 4, defaultHp);
    addCrate(4, 3, defaultHp); addCrate(4, 4, defaultHp);
    for (let c = 1; c <= 6; c++) {
      addGlass(6, c, rng() < doubleGlassChance ? 2 : 1);
    }
    if (tier >= 2 || isMiniBoss) {
      addJam(1, 1); addJam(1, 6);
      if (isBoss) { addJam(6, 1); addJam(6, 6); }
    }
  }

  // Choose up to 3 balanced goals that match actual map counts
  const goals: GoalDef[] = [];
  if (jamMap.length > 0 && goals.length < 3) {
    goals.push({ id: 'jam', kind: 'jam', target: jamMap.length, label: 'Clear Jam' });
  }
  if (lockedMap.length > 0 && goals.length < 3) {
    goals.push({ id: 'lock', kind: 'lock', target: lockedMap.length, label: 'Ribbon Locks' });
  }
  if (crateMap.length > 0 && goals.length < 3) {
    goals.push({
      id: 'crate',
      kind: 'crate',
      target: crateMap.length,
      label: crateMap.some((c) => c.hp >= 3) ? 'Cocoa Blocks' : 'Crates',
    });
  }
  if (glassMap.length > 0 && goals.length < 3) {
    goals.push({ id: 'glass', kind: 'sugarGlass', target: glassMap.length, label: 'Sugar Glass' });
  }
  if (goals.length < 2) {
    const color = colorPool[Math.floor(rng() * colorPool.length)];
    goals.push({
      id: color,
      kind: 'color',
      color,
      target: 26 + tier * 2,
      label: COLOR_LABELS[color],
    });
  }

  const obstacleWeight =
    crateMap.reduce((s, c) => s + c.hp, 0) * 0.6 +
    glassMap.reduce((s, g) => s + g.level, 0) * 0.45 +
    lockedMap.length * 0.5 +
    jamMap.length * 0.8;

  const moves = Math.max(
    22,
    Math.min(40, Math.round(18 + obstacleWeight * 0.65 + (isBoss ? 3 : 0)))
  );
  const star1 = Math.round((5500 + tier * 1050 + (isBoss ? 2000 : 0)) / 100) * 100;

  return {
    id,
    chapter: ch.id,
    chapterName: ch.name,
    name,
    rows: 8,
    cols: 8,
    colors: colorPool,
    moves,
    starScores: [star1, Math.round(star1 * 1.6), Math.round(star1 * 2.3)],
    goals,
    sugarGlassMap: glassMap.length > 0 ? glassMap : undefined,
    crateMap: crateMap.length > 0 ? crateMap : undefined,
    lockedMap: lockedMap.length > 0 ? lockedMap : undefined,
    jamMap: jamMap.length > 0 ? jamMap : undefined,
    boosters: {
      hammer: isBoss ? 3 : 2,
      'row-blast': isMiniBoss ? 2 : 1,
      'color-pop': tier >= 3 ? 2 : 1,
      shuffle: 2,
    },
  };
}

export const LEVELS: LevelConfig[] = [
  ...HANDCRAFTED.map((lvl) => {
    const ch = chapterFor(lvl.id);
    return { ...lvl, chapter: ch.id, chapterName: ch.name };
  }),
  ...Array.from({ length: TOTAL_LEVELS - HANDCRAFTED.length }, (_, i) =>
    buildGeneratedLevel(HANDCRAFTED.length + i + 1)
  ),
];
