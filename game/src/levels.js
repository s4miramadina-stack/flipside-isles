// The run's shape: each isle adds cores, shortens the clock and starts tearing its rim away sooner.
// Score, star rating and the best score per isle live here too, so the end-of-level screen and the
// tests read the same arithmetic.

const BEST_KEY = 'flipside-isles-best-v1';

/** The plan for isle `number` (1-based): cores to gather, seconds on the clock, and the crumble. */
export function levelPlan(number) {
  const n = Math.max(1, Math.floor(number) || 1);
  return {
    number: n,
    cores: Math.min(26, 8 + (n - 1) * 2),
    timeLimit: Math.max(78, 152 - (n - 1) * 9),
    bridge: n >= 2,
    vault: n >= 3,
    // The rim begins to give way after `start` seconds, then a batch every `every` seconds.
    crumble: {
      start: Math.max(20, 42 - n * 3.5),
      every: Math.max(2.2, 8 - n * 0.55),
      batch: 4 + n * 2,
    },
  };
}

/** The score for clearing an isle: every core, what is left of the clock, and every heart still lit. */
export function scoreLevel({ cores, remaining, health, plan }) {
  const left = Math.max(0, Math.floor(remaining));
  return cores * 100 + left * 6 + Math.max(0, health) * 120;
}

/** The best score an isle can yield, used to place the two higher stars. */
export function parScore(plan) {
  return plan.cores * 100 + plan.timeLimit * 6 + 3 * 120;
}

/** 1 star for clearing, 2 for a solid run, 3 for a fast and careful one. */
export function rateStars(score, plan) {
  const max = parScore(plan);
  if (score >= max * 0.8) return 3;
  if (score >= max * 0.55) return 2;
  return 1;
}

function storage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Every isle's best score, as a plain number map (empty when storage is unavailable). */
export function loadBests() {
  const store = storage();
  if (!store) return {};
  try {
    const raw = JSON.parse(store.getItem(BEST_KEY) ?? '{}');
    const out = {};
    for (const [key, value] of Object.entries(raw ?? {})) {
      const level = Number.parseInt(key, 10);
      if (Number.isInteger(level) && typeof value === 'number' && Number.isFinite(value)) out[level] = value;
    }
    return out;
  } catch {
    return {};
  }
}

/** The best score for one isle, or 0 when it has never been cleared. */
export function bestFor(level) {
  return loadBests()[level] ?? 0;
}

/** Store a score if it beats the isle's best; returns the best after the write. */
export function recordBest(level, score) {
  const bests = loadBests();
  if (!(score > (bests[level] ?? 0))) return bests[level] ?? 0;
  bests[level] = Math.round(score);
  const store = storage();
  if (store) {
    try {
      store.setItem(BEST_KEY, JSON.stringify(bests));
    } catch {
      // A full or refused store costs a saved best, never the run.
    }
  }
  return bests[level];
}

/** The deepest isle this browser has reached, for the title screen's continue line. */
export function deepestLevel() {
  const levels = Object.keys(loadBests()).map((key) => Number.parseInt(key, 10));
  return levels.length === 0 ? 0 : Math.max(...levels);
}
