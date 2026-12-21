/**
 * Reads a game's own save data (its namespaced localStorage keys, un-prefixed) and returns a score.
 * Only genuine values from the games' saves are used – games without a score concept return null.
 */
type Extractor = (save: Record<string, string>) => number | null;

const safeJson = (s: string | undefined): unknown => { if (!s) return null; try { return JSON.parse(s); } catch { return null; } };

export const SCORE_EXTRACTORS: Record<string, Extractor> = {
  // progress map: { [levelId]: { unlocked, stars, highScore } } -> total of per-level high scores
  'bird-island-siege': save => {
    const p = safeJson(save['bird_island_siege_progress_v1']) as Record<string, { highScore?: number }> | null;
    if (!p || typeof p !== 'object') return null;
    return Object.values(p).reduce((a, l) => a + (Number(l?.highScore) || 0), 0);
  },
  'temple-run-lost-kingdom': save => {
    const p = safeJson(save['temple_run_lost_kingdom_save_v1']) as { highScore?: number } | null;
    return p && Number.isFinite(Number(p.highScore)) ? Number(p.highScore) : null;
  },
  'shadow-ninja': save => {
    const p = safeJson(save['shadow_ninja_save_v1']) as { highScore?: number } | null;
    return p && Number.isFinite(Number(p.highScore)) ? Number(p.highScore) : null;
  },
  // records: { [levelNumber]: { stars, bestScore } } -> total of best scores across cleared levels
  'candy-busters': save => {
    const p = safeJson(save['candy_busters_progress_v1']) as { records?: Record<string, { bestScore?: number }> } | null;
    if (!p || typeof p !== 'object' || !p.records || typeof p.records !== 'object') return null;
    return Object.values(p.records).reduce((a, r) => a + (Number(r?.bestScore) || 0), 0);
  },
  'blackbox-rl': save => {
    const n = parseInt(save['blackbox_rl_best_score_v1'] ?? '', 10);
    return Number.isFinite(n) ? n : null;
  },
};

export function extractScore(gameId: string, save: Record<string, string>): number | null {
  const fn = SCORE_EXTRACTORS[gameId];
  if (!fn) return null;
  try { return fn(save); } catch { return null; }
}
