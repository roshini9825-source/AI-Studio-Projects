import { useMemo, useState, type CSSProperties } from 'react';
import {
  determineForgeBuster,
  findAdjacentBusters,
  findCluster,
  previewClusterScore,
} from '../game/engine';
import type { BoosterType, Cell } from '../game/types';
import {
  CandyIcon,
  JamPuddleIcon,
  RibbonLockIcon,
  SugarGlassIcon,
  WaferCrateIcon,
} from './CandyPiece';
import { EffectsOverlay, type ActiveEffectPayload } from './EffectsOverlay';

interface GameBoardProps {
  grid: Cell[][];
  activeBooster: BoosterType | null;
  disabled: boolean;
  shakeLevel: 'none' | 'sm' | 'lg';
  latestEffect: ActiveEffectPayload | null;
  onCellTap: (row: number, col: number) => void;
}

export function GameBoard({
  grid,
  activeBooster,
  disabled,
  shakeLevel,
  latestEffect,
  onCellTap,
}: GameBoardProps) {
  const [hovered, setHovered] = useState<{ row: number; col: number } | null>(null);
  const rows = grid.length;
  const cols = grid[0]?.length ?? 8;

  const hoverInfo = useMemo(() => {
    if (!hovered || disabled) {
      return {
        highlighted: new Set<string>(),
        badge: null as string | null,
        isBusterCombo: false,
      };
    }

    const { row, col } = hovered;
    const cell = grid[row]?.[col];
    if (!cell) return { highlighted: new Set<string>(), badge: null, isBusterCombo: false };

    if (activeBooster === 'row-blast') {
      const set = new Set<string>();
      for (let c = 0; c < cols; c++) set.add(`${row},${c}`);
      return { highlighted: set, badge: `Row ${row + 1}`, isBusterCombo: false };
    }

    if (activeBooster === 'hammer') {
      const set = new Set<string>();
      if (cell.crate > 0 || cell.locked || cell.candy || cell.sugarGlass > 0 || cell.jam) {
        set.add(`${row},${col}`);
        return {
          highlighted: set,
          badge: cell.locked ? 'Unlock' : 'Bust',
          isBusterCombo: false,
        };
      }
      return { highlighted: set, badge: null, isBusterCombo: false };
    }

    if (activeBooster === 'color-pop') {
      const set = new Set<string>();
      if (cell.crate === 0 && cell.candy) {
        const target = cell.candy.color;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (grid[r][c].crate === 0 && grid[r][c].candy?.color === target) {
              set.add(`${r},${c}`);
            }
          }
        }
        return { highlighted: set, badge: `Pop ${set.size}`, isBusterCombo: true };
      }
      return { highlighted: set, badge: null, isBusterCombo: false };
    }

    if (cell.crate > 0 || cell.locked || !cell.candy) {
      return { highlighted: new Set<string>(), badge: null, isBusterCombo: false };
    }

    if (cell.candy.buster !== 'none') {
      const set = new Set<string>([`${row},${col}`]);
      const adj = findAdjacentBusters(grid, row, col);
      if (adj.length > 0) {
        adj.forEach((a) => set.add(`${a.row},${a.col}`));
        return { highlighted: set, badge: 'Combo', isBusterCombo: true };
      }
      const label =
        cell.candy.buster === 'star'
          ? 'All Color'
          : cell.candy.buster === 'bomb'
          ? '3×3 Blast'
          : cell.candy.buster === 'rocket-h'
          ? 'Row Blast'
          : 'Col Blast';
      return { highlighted: set, badge: label, isBusterCombo: false };
    }

    const cluster = findCluster(grid, row, col);
    if (cluster.length < 2) {
      return { highlighted: new Set<string>(), badge: null, isBusterCombo: false };
    }

    const set = new Set(cluster.map((p) => `${p.row},${p.col}`));
    const forge = determineForgeBuster(cluster);
    const pts = previewClusterScore(cluster.length);
    const badge =
      forge === 'star'
        ? `${cluster.length} · Star`
        : forge === 'bomb'
        ? `${cluster.length} · Bomb`
        : forge === 'rocket-h' || forge === 'rocket-v'
        ? `${cluster.length} · Rocket`
        : `${cluster.length} · +${pts}`;

    return { highlighted: set, badge, isBusterCombo: false };
  }, [hovered, grid, rows, cols, activeBooster, disabled]);

  const shakeClass =
    shakeLevel === 'lg'
      ? 'animate-shake-lg'
      : shakeLevel === 'sm'
      ? 'animate-shake-sm'
      : '';

  return (
    <div
      className={`relative mx-auto w-full max-w-[min(560px,96vw,55dvh)] lg:max-w-[min(560px,78vh,92vw)] select-none ${shakeClass}`}
    >
      {/* Recessed brass-and-walnut confectionery tray */}
      <div className="relative rounded-2xl border border-amber-200/25 bg-[#160e0b]/95 p-1.5 sm:p-3 shadow-[0_24px_64px_rgba(0,0,0,0.65),inset_0_2px_10px_rgba(0,0,0,0.8)]">
        <div
          className="relative grid gap-1 sm:gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            aspectRatio: `${cols} / ${rows}`,
          }}
          onMouseLeave={() => setHovered(null)}
        >
          {grid.map((rowArr, r) =>
            rowArr.map((cell, c) => {
              const key = `${r},${c}`;
              const isHighlighted = hoverInfo.highlighted.has(key);
              const isOrigin = hovered?.row === r && hovered?.col === c && isHighlighted;
              const isChecker = (r + c) % 2 === 0;
              const dropOffset = cell.candy?.dropDistance
                ? `-${Math.min(280, cell.candy.dropDistance * 52)}px`
                : '0px';

              return (
                <button
                  key={key}
                  type="button"
                  disabled={disabled}
                  onMouseEnter={() => setHovered({ row: r, col: c })}
                  onFocus={() => setHovered({ row: r, col: c })}
                  onBlur={() => setHovered(null)}
                  onClick={() => onCellTap(r, c)}
                  aria-label={
                    cell.crate > 0
                      ? `${cell.crate >= 3 ? 'Cocoa block' : 'Wafer crate'} at row ${r + 1}, column ${c + 1}, ${cell.crate} hits remaining`
                      : cell.candy
                      ? `${cell.locked ? 'Locked ' : ''}${cell.candy.color}${cell.candy.buster !== 'none' ? ` ${cell.candy.buster} buster` : ''} at row ${r + 1}, column ${c + 1}${cell.sugarGlass > 0 ? ', on sugar glass' : ''}${cell.jam ? ', in jam' : ''}`
                      : `Empty cell row ${r + 1}, column ${c + 1}`
                  }
                  className={`group relative flex aspect-square items-center justify-center rounded-lg sm:rounded-xl transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                    cell.jam
                      ? 'bg-[#2a1230] ring-1 ring-fuchsia-400/50'
                      : isChecker
                      ? 'bg-[#251914]'
                      : 'bg-[#1f1410]'
                  } ${
                    isHighlighted
                      ? activeBooster === 'hammer' || activeBooster === 'row-blast'
                        ? 'ring-2 ring-amber-300 bg-amber-500/25 z-10'
                        : hoverInfo.isBusterCombo
                        ? 'ring-2 ring-amber-200 bg-amber-400/20 scale-[1.05] z-10'
                        : 'ring-2 ring-amber-200/80 bg-white/10 scale-[1.04] z-10'
                      : 'hover:bg-white/[0.04]'
                  } ${
                    activeBooster ? 'cursor-crosshair' : cell.locked ? 'cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  {/* Sugar glass frosting layer beneath candy */}
                  {cell.sugarGlass > 0 && (
                    <div className="pointer-events-none absolute inset-[2px] z-0">
                      <SugarGlassIcon level={cell.sugarGlass} className="h-full w-full" />
                    </div>
                  )}

                  {/* Spreading blackberry jam puddle beneath candy */}
                  {cell.jam && (
                    <div className="pointer-events-none absolute inset-0 z-[1]">
                      <JamPuddleIcon className="h-full w-full" />
                    </div>
                  )}

                  {/* Solid wafer crate or cocoa block */}
                  {cell.crate > 0 ? (
                    <div className="relative z-10 h-[92%] w-[92%] drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)]">
                      <WaferCrateIcon hp={cell.crate} />
                    </div>
                  ) : cell.candy ? (
                    <div
                      key={cell.candy.id}
                      style={{ '--drop-offset': dropOffset } as CSSProperties}
                      className={`relative z-10 flex h-[86%] w-[86%] items-center justify-center drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)] transition-transform duration-150 ${
                        cell.candy.justForged
                          ? 'animate-candy-forge'
                          : cell.candy.dropDistance > 0
                          ? 'animate-candy-drop'
                          : ''
                      } ${
                        cell.candy.buster !== 'none' && !cell.locked && !isHighlighted
                          ? 'animate-buster-breathe'
                          : ''
                      } ${isHighlighted ? 'brightness-110' : ''} ${
                        cell.locked ? 'opacity-90' : ''
                      }`}
                    >
                      <CandyIcon color={cell.candy.color} buster={cell.candy.buster} />
                    </div>
                  ) : null}

                  {/* Ribbon sugar cage over locked candy */}
                  {cell.locked && cell.crate === 0 && (
                    <div className="pointer-events-none absolute inset-0 z-20 drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                      <RibbonLockIcon className="h-full w-full" />
                    </div>
                  )}

                  {/* Floating hover preview badge on hovered origin */}
                  {isOrigin && hoverInfo.badge && (
                    <div className="pointer-events-none absolute -top-7 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#120b08]/95 px-2 py-0.5 text-[11px] font-semibold tracking-tight text-amber-200 ring-1 ring-amber-300/40 shadow-lg tabular-nums">
                      {hoverInfo.badge}
                    </div>
                  )}
                </button>
              );
            })
          )}

          {/* Live canvas particles, rocket beams, explosions, and floating scores */}
          <EffectsOverlay rows={rows} cols={cols} latestEffect={latestEffect} />
        </div>
      </div>
    </div>
  );
}
