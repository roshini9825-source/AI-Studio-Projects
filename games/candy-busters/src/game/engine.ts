import {
  CANDY_PALETTE,
  type BurstEvent,
  type BusterType,
  type CandyColor,
  type CandyPiece,
  type Cell,
  type LevelConfig,
} from './types';

let globalPieceId = 1;

export function nextPieceId(): number {
  return globalPieceId++;
}

function randomColor(colors: CandyColor[]): CandyColor {
  return colors[Math.floor(Math.random() * colors.length)];
}

export function cloneGrid(grid: Cell[][]): Cell[][] {
  return grid.map((row) =>
    row.map((cell) => ({
      ...cell,
      candy: cell.candy ? { ...cell.candy } : null,
    }))
  );
}

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

export function inBounds(grid: Cell[][], r: number, c: number): boolean {
  return r >= 0 && r < grid.length && c >= 0 && c < grid[0].length;
}

export function countJam(grid: Cell[][]): number {
  let total = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell.jam) total++;
    }
  }
  return total;
}

export function spreadJam(
  grid: Cell[][]
): { nextGrid: Cell[][]; spreadTo: { row: number; col: number } | null } {
  const candidates: { row: number; col: number }[] = [];
  const seen = new Set<string>();

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (!grid[r][c].jam) continue;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        const key = `${nr},${nc}`;
        if (!inBounds(grid, nr, nc) || seen.has(key)) continue;
        const target = grid[nr][nc];
        if (!target.jam && target.crate === 0 && target.candy) {
          seen.add(key);
          candidates.push({ row: nr, col: nc });
        }
      }
    }
  }

  if (candidates.length === 0) {
    return { nextGrid: grid, spreadTo: null };
  }

  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  const next = cloneGrid(grid);
  next[pick.row][pick.col].jam = true;
  return { nextGrid: next, spreadTo: pick };
}

export function findCluster(
  grid: Cell[][],
  startRow: number,
  startCol: number
): { row: number; col: number }[] {
  if (!inBounds(grid, startRow, startCol)) return [];
  const start = grid[startRow][startCol];
  if (start.crate > 0 || start.locked || !start.candy || start.candy.buster !== 'none') {
    return [];
  }

  const targetColor = start.candy.color;
  const visited = new Set<string>();
  const queue: { row: number; col: number }[] = [{ row: startRow, col: startCol }];
  const cluster: { row: number; col: number }[] = [];
  visited.add(`${startRow},${startCol}`);

  while (queue.length > 0) {
    const { row, col } = queue.shift()!;
    cluster.push({ row, col });
    for (const [dr, dc] of DIRS) {
      const nr = row + dr;
      const nc = col + dc;
      const key = `${nr},${nc}`;
      if (visited.has(key) || !inBounds(grid, nr, nc)) continue;
      const neighbor = grid[nr][nc];
      if (
        neighbor.crate === 0 &&
        !neighbor.locked &&
        neighbor.candy &&
        neighbor.candy.buster === 'none' &&
        neighbor.candy.color === targetColor
      ) {
        visited.add(key);
        queue.push({ row: nr, col: nc });
      }
    }
  }

  return cluster;
}

export function findAdjacentBusters(
  grid: Cell[][],
  row: number,
  col: number
): { row: number; col: number; buster: BusterType }[] {
  const result: { row: number; col: number; buster: BusterType }[] = [];
  for (const [dr, dc] of DIRS) {
    const nr = row + dr;
    const nc = col + dc;
    if (!inBounds(grid, nr, nc)) continue;
    const neighbor = grid[nr][nc];
    if (
      neighbor.crate === 0 &&
      !neighbor.locked &&
      neighbor.candy &&
      neighbor.candy.buster !== 'none'
    ) {
      result.push({ row: nr, col: nc, buster: neighbor.candy.buster });
    }
  }
  return result;
}

export function hasValidMove(grid: Cell[][]): boolean {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      const cell = grid[r][c];
      if (cell.crate > 0 || cell.locked || !cell.candy) continue;
      if (cell.candy.buster !== 'none') return true;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(grid, nr, nc)) continue;
        const n = grid[nr][nc];
        if (
          n.crate === 0 &&
          !n.locked &&
          n.candy &&
          n.candy.buster === 'none' &&
          n.candy.color === cell.candy.color
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

export function determineForgeBuster(
  cluster: { row: number; col: number }[]
): BusterType {
  if (cluster.length >= 9) return 'star';
  if (cluster.length >= 7) return 'bomb';
  if (cluster.length >= 5) {
    let minR = Infinity;
    let maxR = -Infinity;
    let minC = Infinity;
    let maxC = -Infinity;
    for (const { row, col } of cluster) {
      if (row < minR) minR = row;
      if (row > maxR) maxR = row;
      if (col < minC) minC = col;
      if (col > maxC) maxC = col;
    }
    const height = maxR - minR;
    const width = maxC - minC;
    if (width > height) return 'rocket-h';
    if (height > width) return 'rocket-v';
    return Math.random() < 0.5 ? 'rocket-h' : 'rocket-v';
  }
  return 'none';
}

export function createInitialGrid(level: LevelConfig): Cell[][] {
  const grid: Cell[][] = Array.from({ length: level.rows }, (_, r) =>
    Array.from({ length: level.cols }, (_, c) => ({
      row: r,
      col: c,
      candy: null,
      sugarGlass: 0,
      crate: 0,
      locked: false,
      jam: false,
    }))
  );

  if (level.sugarGlassMap) {
    for (const sg of level.sugarGlassMap) {
      if (inBounds(grid, sg.row, sg.col)) {
        grid[sg.row][sg.col].sugarGlass = sg.level;
      }
    }
  }

  if (level.crateMap) {
    for (const cr of level.crateMap) {
      if (inBounds(grid, cr.row, cr.col)) {
        grid[cr.row][cr.col].crate = cr.hp;
      }
    }
  }

  if (level.lockedMap) {
    for (const lk of level.lockedMap) {
      if (inBounds(grid, lk.row, lk.col) && grid[lk.row][lk.col].crate === 0) {
        grid[lk.row][lk.col].locked = true;
      }
    }
  }

  if (level.jamMap) {
    for (const jm of level.jamMap) {
      if (inBounds(grid, jm.row, jm.col) && grid[jm.row][jm.col].crate === 0) {
        grid[jm.row][jm.col].jam = true;
      }
    }
  }

  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (grid[r][c].crate > 0) continue;
      let color = randomColor(level.colors);
      if (!grid[r][c].locked && Math.random() < 0.28) {
        const candidates: CandyColor[] = [];
        if (r > 0 && grid[r - 1][c].candy && !grid[r - 1][c].locked) {
          candidates.push(grid[r - 1][c].candy!.color);
        }
        if (c > 0 && grid[r][c - 1].candy && !grid[r][c - 1].locked) {
          candidates.push(grid[r][c - 1].candy!.color);
        }
        if (candidates.length > 0) {
          color = candidates[Math.floor(Math.random() * candidates.length)];
        }
      }
      grid[r][c].candy = {
        id: nextPieceId(),
        color,
        buster: 'none',
        dropDistance: level.rows - r + 1,
      };
    }
  }

  if (!hasValidMove(grid)) {
    return shuffleBoard(grid, level.colors);
  }
  return grid;
}

export function shuffleBoard(grid: Cell[][], colors: CandyColor[]): Cell[][] {
  const next = cloneGrid(grid);
  const positions: { row: number; col: number }[] = [];
  const bag: CandyPiece[] = [];

  for (let r = 0; r < next.length; r++) {
    for (let c = 0; c < next[0].length; c++) {
      const cell = next[r][c];
      if (cell.crate === 0 && !cell.locked && cell.candy && cell.candy.buster === 'none') {
        positions.push({ row: r, col: c });
        bag.push(cell.candy);
      }
    }
  }

  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }

  positions.forEach((pos, i) => {
    next[pos.row][pos.col].candy = {
      ...bag[i],
      dropDistance: 0,
      justForged: true,
    };
  });

  if (!hasValidMove(next) && positions.length >= 2) {
    const forcedColor = randomColor(colors);
    for (const pos of positions) {
      for (const [dr, dc] of DIRS) {
        const nr = pos.row + dr;
        const nc = pos.col + dc;
        if (
          inBounds(next, nr, nc) &&
          next[nr][nc].crate === 0 &&
          !next[nr][nc].locked &&
          next[nr][nc].candy &&
          next[nr][nc].candy!.buster === 'none'
        ) {
          next[pos.row][pos.col].candy!.color = forcedColor;
          next[nr][nc].candy!.color = forcedColor;
          return next;
        }
      }
    }
  }

  return next;
}

function busterFamily(b: BusterType): 'rocket' | 'bomb' | 'star' | 'none' {
  if (b === 'rocket-h' || b === 'rocket-v') return 'rocket';
  if (b === 'bomb') return 'bomb';
  if (b === 'star') return 'star';
  return 'none';
}

function mostCommonColor(grid: Cell[][], fallback: CandyColor): CandyColor {
  const counts = new Map<CandyColor, number>();
  for (const row of grid) {
    for (const cell of row) {
      if (cell.crate === 0 && !cell.locked && cell.candy && cell.candy.buster === 'none') {
        counts.set(cell.candy.color, (counts.get(cell.candy.color) ?? 0) + 1);
      }
    }
  }
  let best = fallback;
  let bestCount = -1;
  counts.forEach((cnt, color) => {
    if (cnt > bestCount) {
      bestCount = cnt;
      best = color;
    }
  });
  return best;
}

interface HitSets {
  clearSet: Set<string>;
  hitCrates: Set<string>;
  damagedGlass: Set<string>;
  brokenLocks: Set<string>;
  clearedJam: Set<string>;
  busterQueue: { row: number; col: number; buster: BusterType; color: CandyColor }[];
  seenBusters: Set<string>;
}

function createHitSets(): HitSets {
  return {
    clearSet: new Set<string>(),
    hitCrates: new Set<string>(),
    damagedGlass: new Set<string>(),
    brokenLocks: new Set<string>(),
    clearedJam: new Set<string>(),
    busterQueue: [],
    seenBusters: new Set<string>(),
  };
}

function applyDamageToCell(grid: Cell[][], r: number, c: number, sets: HitSets) {
  if (!inBounds(grid, r, c)) return;
  const key = `${r},${c}`;
  const cell = grid[r][c];
  if (cell.crate > 0) {
    sets.hitCrates.add(key);
    return;
  }
  if (cell.locked) {
    // Breaking a ribbon lock frees the candy underneath
    sets.brokenLocks.add(key);
    if (cell.jam) sets.clearedJam.add(key);
    return;
  }
  if (cell.sugarGlass > 0) {
    sets.damagedGlass.add(key);
  }
  if (cell.jam) {
    sets.clearedJam.add(key);
  }
  if (cell.candy) {
    sets.clearSet.add(key);
    if (cell.candy.buster !== 'none' && !sets.seenBusters.has(key)) {
      sets.seenBusters.add(key);
      sets.busterQueue.push({
        row: r,
        col: c,
        buster: cell.candy.buster,
        color: cell.candy.color,
      });
    }
  }
}

function processBusterQueue(
  next: Cell[][],
  sets: HitSets,
  beams: BurstEvent['beams'],
  explosions: BurstEvent['explosions'],
  lightningArcs: BurstEvent['lightningArcs'],
  onShake?: (level: 'sm' | 'lg') => void
): number {
  const rows = next.length;
  const cols = next[0].length;
  let chainCount = 0;

  while (sets.busterQueue.length > 0) {
    const item = sets.busterQueue.shift()!;
    chainCount++;
    const colorHex = CANDY_PALETTE[item.color].light;
    if (item.buster === 'rocket-h') {
      beams.push({ orientation: 'h', index: item.row, color: colorHex, thickness: 1 });
      onShake?.('sm');
      for (let c = 0; c < cols; c++) applyDamageToCell(next, item.row, c, sets);
    } else if (item.buster === 'rocket-v') {
      beams.push({ orientation: 'v', index: item.col, color: colorHex, thickness: 1 });
      onShake?.('sm');
      for (let r = 0; r < rows; r++) applyDamageToCell(next, r, item.col, sets);
    } else if (item.buster === 'bomb') {
      explosions.push({ row: item.row, col: item.col, radius: 1.85, color: colorHex });
      onShake?.('lg');
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          applyDamageToCell(next, item.row + dr, item.col + dc, sets);
        }
      }
    } else if (item.buster === 'star') {
      const targetColor = mostCommonColor(next, item.color);
      const starHex = CANDY_PALETTE[targetColor].light;
      explosions.push({ row: item.row, col: item.col, radius: 2.1, color: '#FDE68A' });
      onShake?.('lg');
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = next[r][c];
          if (cell.crate === 0 && !cell.locked && cell.candy && cell.candy.color === targetColor) {
            lightningArcs.push({
              fromRow: item.row,
              fromCol: item.col,
              toRow: r,
              toCol: c,
              color: starHex,
            });
            applyDamageToCell(next, r, c, sets);
          }
        }
      }
    }
  }
  return chainCount;
}

function commitHitSets(
  next: Cell[][],
  sets: HitSets,
  forgedBuster: BurstEvent['forgedBuster']
) {
  const clearedCells: BurstEvent['clearedCells'] = [];
  sets.clearSet.forEach((key) => {
    const [r, c] = key.split(',').map(Number);
    const cell = next[r][c];
    if (cell.candy) {
      clearedCells.push({
        row: r,
        col: c,
        color: cell.candy.color,
        wasBuster: cell.candy.buster,
      });
      cell.candy = null;
    }
  });

  if (forgedBuster) {
    next[forgedBuster.row][forgedBuster.col].candy = {
      id: nextPieceId(),
      color: forgedBuster.color,
      buster: forgedBuster.buster,
      dropDistance: 0,
      justForged: true,
    };
  }

  const damagedGlass: BurstEvent['damagedGlass'] = [];
  sets.damagedGlass.forEach((key) => {
    const [r, c] = key.split(',').map(Number);
    if (next[r][c].sugarGlass > 0) {
      next[r][c].sugarGlass -= 1;
      damagedGlass.push({ row: r, col: c, remainingLevel: next[r][c].sugarGlass });
    }
  });

  const damagedCrates: BurstEvent['damagedCrates'] = [];
  sets.hitCrates.forEach((key) => {
    const [r, c] = key.split(',').map(Number);
    if (next[r][c].crate > 0) {
      next[r][c].crate -= 1;
      damagedCrates.push({ row: r, col: c, remainingHp: next[r][c].crate });
    }
  });

  const unlockedCells: BurstEvent['unlockedCells'] = [];
  sets.brokenLocks.forEach((key) => {
    const [r, c] = key.split(',').map(Number);
    if (next[r][c].locked) {
      next[r][c].locked = false;
      unlockedCells.push({ row: r, col: c });
    }
  });

  const clearedJam: BurstEvent['clearedJam'] = [];
  sets.clearedJam.forEach((key) => {
    const [r, c] = key.split(',').map(Number);
    if (next[r][c].jam) {
      next[r][c].jam = false;
      clearedJam.push({ row: r, col: c });
    }
  });

  return { clearedCells, damagedGlass, damagedCrates, unlockedCells, clearedJam };
}

export function resolveTap(
  grid: Cell[][],
  tapRow: number,
  tapCol: number
): { nextGrid: Cell[][]; event: BurstEvent } | null {
  if (!inBounds(grid, tapRow, tapCol)) return null;
  const origin = grid[tapRow][tapCol];
  if (origin.crate > 0 || origin.locked || !origin.candy) return null;

  const rows = grid.length;
  const cols = grid[0].length;
  const next = cloneGrid(grid);
  const sets = createHitSets();

  const beams: BurstEvent['beams'] = [];
  const explosions: BurstEvent['explosions'] = [];
  const lightningArcs: BurstEvent['lightningArcs'] = [];

  let forgedBuster: BurstEvent['forgedBuster'] = null;
  let comboLabel: string | null = null;
  let usedBuster = false;
  let shakeLevel: BurstEvent['shakeLevel'] = 'none';
  let clusterSize = 0;

  const upgradeShake = (lvl: 'sm' | 'lg') => {
    if (lvl === 'lg' || shakeLevel === 'none') shakeLevel = lvl;
  };

  if (origin.candy.buster !== 'none') {
    usedBuster = true;
    const primaryBuster = origin.candy.buster;
    const primaryColor = origin.candy.color;
    const primaryFamily = busterFamily(primaryBuster);
    const originKey = `${tapRow},${tapCol}`;
    sets.seenBusters.add(originKey);
    sets.clearSet.add(originKey);
    if (origin.sugarGlass > 0) sets.damagedGlass.add(originKey);
    if (origin.jam) sets.clearedJam.add(originKey);

    const neighbors = findAdjacentBusters(next, tapRow, tapCol);

    if (neighbors.length > 0) {
      neighbors.sort((a, b) => {
        const rank = (x: BusterType) => (x === 'star' ? 3 : x === 'bomb' ? 2 : 1);
        return rank(b.buster) - rank(a.buster);
      });
      const partner = neighbors[0];
      const partnerKey = `${partner.row},${partner.col}`;
      const partnerFamily = busterFamily(partner.buster);
      sets.seenBusters.add(partnerKey);
      sets.clearSet.add(partnerKey);
      if (next[partner.row][partner.col].sugarGlass > 0) sets.damagedGlass.add(partnerKey);
      if (next[partner.row][partner.col].jam) sets.clearedJam.add(partnerKey);

      shakeLevel = 'lg';

      if (primaryFamily === 'star' && partnerFamily === 'star') {
        comboLabel = 'Grand Supernova';
        explosions.push({ row: tapRow, col: tapCol, radius: 5, color: '#FCD34D' });
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) applyDamageToCell(next, r, c, sets);
        }
      } else if (primaryFamily === 'star' || partnerFamily === 'star') {
        const otherColor =
          primaryFamily === 'star' ? primaryColor : next[partner.row][partner.col].candy!.color;
        const targetColor = mostCommonColor(next, otherColor);
        const otherFamily = primaryFamily === 'star' ? partnerFamily : primaryFamily;
        comboLabel = otherFamily === 'bomb' ? 'Star Bomb Sweep' : 'Star Rocket Sweep';
        const paletteColor = CANDY_PALETTE[targetColor].light;
        explosions.push({ row: tapRow, col: tapCol, radius: 2.5, color: paletteColor });

        let extraEffects = 0;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cell = next[r][c];
            if (cell.crate === 0 && !cell.locked && cell.candy && cell.candy.color === targetColor) {
              lightningArcs.push({
                fromRow: tapRow,
                fromCol: tapCol,
                toRow: r,
                toCol: c,
                color: paletteColor,
              });
              applyDamageToCell(next, r, c, sets);
              if (extraEffects < 4) {
                extraEffects++;
                if (otherFamily === 'bomb') {
                  explosions.push({ row: r, col: c, radius: 1.6, color: paletteColor });
                  for (let dr = -1; dr <= 1; dr++) {
                    for (let dc = -1; dc <= 1; dc++) applyDamageToCell(next, r + dr, c + dc, sets);
                  }
                } else {
                  const horiz = extraEffects % 2 === 0;
                  beams.push({
                    orientation: horiz ? 'h' : 'v',
                    index: horiz ? r : c,
                    color: paletteColor,
                    thickness: 1,
                  });
                  if (horiz) {
                    for (let cc = 0; cc < cols; cc++) applyDamageToCell(next, r, cc, sets);
                  } else {
                    for (let rr = 0; rr < rows; rr++) applyDamageToCell(next, rr, c, sets);
                  }
                }
              }
            }
          }
        }
      } else if (primaryFamily === 'bomb' && partnerFamily === 'bomb') {
        comboLabel = 'Mega Blast';
        explosions.push({ row: tapRow, col: tapCol, radius: 3.1, color: '#F59E0B' });
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) applyDamageToCell(next, tapRow + dr, tapCol + dc, sets);
        }
      } else if (
        (primaryFamily === 'bomb' && partnerFamily === 'rocket') ||
        (primaryFamily === 'rocket' && partnerFamily === 'bomb')
      ) {
        comboLabel = 'Triple Cross';
        beams.push({ orientation: 'h', index: tapRow, color: '#FCD34D', thickness: 3 });
        beams.push({ orientation: 'v', index: tapCol, color: '#FCD34D', thickness: 3 });
        explosions.push({ row: tapRow, col: tapCol, radius: 2.2, color: '#FB923C' });
        for (let d = -1; d <= 1; d++) {
          for (let c = 0; c < cols; c++) applyDamageToCell(next, tapRow + d, c, sets);
          for (let r = 0; r < rows; r++) applyDamageToCell(next, r, tapCol + d, sets);
        }
      } else {
        comboLabel = 'Cross Rocket';
        beams.push({ orientation: 'h', index: tapRow, color: '#FCD34D', thickness: 1 });
        beams.push({ orientation: 'v', index: tapCol, color: '#FCD34D', thickness: 1 });
        for (let c = 0; c < cols; c++) applyDamageToCell(next, tapRow, c, sets);
        for (let r = 0; r < rows; r++) applyDamageToCell(next, r, tapCol, sets);
      }
    } else {
      sets.busterQueue.push({
        row: tapRow,
        col: tapCol,
        buster: primaryBuster,
        color: primaryColor,
      });
    }
  } else {
    const cluster = findCluster(next, tapRow, tapCol);
    if (cluster.length < 2) return null;
    clusterSize = cluster.length;

    const forgeType = determineForgeBuster(cluster);
    if (forgeType !== 'none') {
      forgedBuster = {
        row: tapRow,
        col: tapCol,
        color: origin.candy.color,
        buster: forgeType,
      };
      comboLabel =
        forgeType === 'star'
          ? 'Star Forged'
          : forgeType === 'bomb'
          ? 'Bomb Forged'
          : 'Rocket Forged';
      shakeLevel = 'sm';
    } else if (cluster.length >= 4) {
      shakeLevel = 'sm';
    }

    for (const pos of cluster) {
      const key = `${pos.row},${pos.col}`;
      sets.clearSet.add(key);
      if (next[pos.row][pos.col].sugarGlass > 0) sets.damagedGlass.add(key);
      if (next[pos.row][pos.col].jam) sets.clearedJam.add(key);
      for (const [dr, dc] of DIRS) {
        const nr = pos.row + dr;
        const nc = pos.col + dc;
        if (!inBounds(next, nr, nc)) continue;
        if (next[nr][nc].crate > 0) sets.hitCrates.add(`${nr},${nc}`);
        if (next[nr][nc].locked) {
          sets.brokenLocks.add(`${nr},${nc}`);
          if (next[nr][nc].jam) sets.clearedJam.add(`${nr},${nc}`);
        }
      }
    }
  }

  const chainCount = processBusterQueue(next, sets, beams, explosions, lightningArcs, upgradeShake);
  if (chainCount >= 2 && !comboLabel) {
    comboLabel = `Chain ×${chainCount}`;
  }

  const outcome = commitHitSets(next, sets, forgedBuster);
  const baseCount = outcome.clearedCells.length;
  const scoreGained =
    baseCount * 40 +
    Math.max(0, baseCount - 2) * baseCount * 14 +
    outcome.damagedGlass.length * 120 +
    outcome.damagedCrates.length * 160 +
    outcome.unlockedCells.length * 140 +
    outcome.clearedJam.length * 150 +
    (comboLabel ? 220 : 0) +
    (chainCount > 1 ? chainCount * 150 : 0);

  return {
    nextGrid: next,
    event: {
      ...outcome,
      forgedBuster,
      beams,
      explosions,
      lightningArcs,
      scoreGained,
      clusterSize: clusterSize || baseCount,
      comboLabel,
      usedBuster,
      shakeLevel,
    },
  };
}

export function applyHammerBooster(
  grid: Cell[][],
  row: number,
  col: number
): { nextGrid: Cell[][]; event: BurstEvent } | null {
  if (!inBounds(grid, row, col)) return null;
  const next = cloneGrid(grid);
  const cell = next[row][col];
  if (cell.crate === 0 && !cell.locked && !cell.candy && cell.sugarGlass === 0 && !cell.jam) {
    return null;
  }

  const sets = createHitSets();
  const beams: BurstEvent['beams'] = [];
  const explosions: BurstEvent['explosions'] = [];
  const lightningArcs: BurstEvent['lightningArcs'] = [];

  applyDamageToCell(next, row, col, sets);
  processBusterQueue(next, sets, beams, explosions, lightningArcs);
  const outcome = commitHitSets(next, sets, null);

  return {
    nextGrid: next,
    event: {
      ...outcome,
      forgedBuster: null,
      beams,
      explosions,
      lightningArcs,
      scoreGained:
        outcome.clearedCells.length * 60 +
        outcome.damagedGlass.length * 120 +
        outcome.damagedCrates.length * 160 +
        outcome.unlockedCells.length * 140 +
        outcome.clearedJam.length * 150,
      clusterSize: outcome.clearedCells.length,
      comboLabel: 'Mallet Bust',
      usedBuster: true,
      shakeLevel: 'sm',
    },
  };
}

export function applyRowBlastBooster(
  grid: Cell[][],
  row: number
): { nextGrid: Cell[][]; event: BurstEvent } | null {
  if (row < 0 || row >= grid.length) return null;
  const next = cloneGrid(grid);
  const sets = createHitSets();
  const beams: BurstEvent['beams'] = [
    { orientation: 'h', index: row, color: '#FCD34D', thickness: 1.2 },
  ];
  const explosions: BurstEvent['explosions'] = [];
  const lightningArcs: BurstEvent['lightningArcs'] = [];

  for (let c = 0; c < next[0].length; c++) {
    applyDamageToCell(next, row, c, sets);
  }
  processBusterQueue(next, sets, beams, explosions, lightningArcs);
  const outcome = commitHitSets(next, sets, null);

  return {
    nextGrid: next,
    event: {
      ...outcome,
      forgedBuster: null,
      beams,
      explosions,
      lightningArcs,
      scoreGained:
        outcome.clearedCells.length * 55 +
        outcome.damagedGlass.length * 120 +
        outcome.damagedCrates.length * 160 +
        outcome.unlockedCells.length * 140 +
        outcome.clearedJam.length * 150,
      clusterSize: outcome.clearedCells.length,
      comboLabel: 'Row Whisk',
      usedBuster: true,
      shakeLevel: 'sm',
    },
  };
}

export function applyColorPopBooster(
  grid: Cell[][],
  row: number,
  col: number
): { nextGrid: Cell[][]; event: BurstEvent } | null {
  if (!inBounds(grid, row, col)) return null;
  const origin = grid[row][col];
  if (origin.crate > 0 || !origin.candy) return null;

  const targetColor = origin.candy.color;
  const next = cloneGrid(grid);
  const sets = createHitSets();
  const beams: BurstEvent['beams'] = [];
  const explosions: BurstEvent['explosions'] = [
    { row, col, radius: 2.1, color: CANDY_PALETTE[targetColor].light },
  ];
  const lightningArcs: BurstEvent['lightningArcs'] = [];

  for (let r = 0; r < next.length; r++) {
    for (let c = 0; c < next[0].length; c++) {
      const cell = next[r][c];
      if (cell.crate === 0 && cell.candy && cell.candy.color === targetColor) {
        if (r !== row || c !== col) {
          lightningArcs.push({
            fromRow: row,
            fromCol: col,
            toRow: r,
            toCol: c,
            color: CANDY_PALETTE[targetColor].light,
          });
        }
        applyDamageToCell(next, r, c, sets);
      }
    }
  }

  processBusterQueue(next, sets, beams, explosions, lightningArcs);
  const outcome = commitHitSets(next, sets, null);

  return {
    nextGrid: next,
    event: {
      ...outcome,
      forgedBuster: null,
      beams,
      explosions,
      lightningArcs,
      scoreGained:
        outcome.clearedCells.length * 60 +
        outcome.damagedGlass.length * 120 +
        outcome.damagedCrates.length * 160 +
        outcome.unlockedCells.length * 140 +
        outcome.clearedJam.length * 150 +
        200,
      clusterSize: outcome.clearedCells.length,
      comboLabel: `${CANDY_PALETTE[targetColor].name} Pop`,
      usedBuster: true,
      shakeLevel: 'lg',
    },
  };
}

export function applyGravityAndRefill(
  grid: Cell[][],
  colors: CandyColor[]
): { nextGrid: Cell[][]; reshuffled: boolean } {
  const rows = grid.length;
  const cols = grid[0].length;
  const next = cloneGrid(grid);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].candy) {
        next[r][c].candy!.dropDistance = 0;
        next[r][c].candy!.justForged = false;
      }
    }
  }

  let moved = true;
  while (moved) {
    moved = false;
    for (let c = 0; c < cols; c++) {
      for (let r = rows - 2; r >= 0; r--) {
        const cell = next[r][c];
        if (cell.crate > 0 || cell.locked || !cell.candy) continue;
        let targetR = r;
        while (
          targetR + 1 < rows &&
          next[targetR + 1][c].crate === 0 &&
          !next[targetR + 1][c].locked &&
          !next[targetR + 1][c].candy
        ) {
          targetR++;
        }
        if (targetR > r) {
          next[targetR][c].candy = {
            ...cell.candy,
            dropDistance: cell.candy.dropDistance + (targetR - r),
          };
          cell.candy = null;
          moved = true;
        }
      }
    }

    // Diagonal slide into pockets below crates or locked candies
    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (next[r][c].crate > 0 || next[r][c].locked || next[r][c].candy) continue;
        if (next[r - 1][c].crate > 0 || next[r - 1][c].locked) {
          const sideDirs = Math.random() < 0.5 ? [-1, 1] : [1, -1];
          for (const dc of sideDirs) {
            const nc = c + dc;
            if (
              nc >= 0 &&
              nc < cols &&
              next[r - 1][nc].crate === 0 &&
              !next[r - 1][nc].locked &&
              next[r - 1][nc].candy
            ) {
              next[r][c].candy = {
                ...next[r - 1][nc].candy!,
                dropDistance: next[r - 1][nc].candy!.dropDistance + 1,
              };
              next[r - 1][nc].candy = null;
              moved = true;
              break;
            }
          }
        }
      }
    }
  }

  for (let c = 0; c < cols; c++) {
    let spawnCount = 0;
    for (let r = rows - 1; r >= 0; r--) {
      if (next[r][c].crate === 0 && !next[r][c].candy) {
        spawnCount++;
        next[r][c].candy = {
          id: nextPieceId(),
          color: randomColor(colors),
          buster: 'none',
          dropDistance: Math.max(2, Math.min(rows + 1, spawnCount + r + 1)),
        };
      }
    }
  }

  let reshuffled = false;
  if (!hasValidMove(next)) {
    return { nextGrid: shuffleBoard(next, colors), reshuffled: true };
  }

  return { nextGrid: next, reshuffled };
}

export function previewClusterScore(count: number): number {
  if (count < 2) return 0;
  return count * 40 + Math.max(0, count - 2) * count * 14;
}
