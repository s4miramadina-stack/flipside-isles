// One score for the run: 100 a core (doubled when two come within ten seconds of each other), 25 for
// every placed block that survives a flip, and 5 for every second left when an isle is won. The best
// score is kept in local storage.
const BEST_KEY = 'flipside-isles-best-score-v1';
export const COMBO_WINDOW = 10;

export function createScore() {
  return { total: 0, cores: 0, lastCoreAt: -999, combo: 1, held: 0, timeBonus: 0 };
}

/** Take one core at run time `at`; returns the points and the multiplier that earned them. */
export function collectCore(score, at) {
  score.combo = score.cores > 0 && at - score.lastCoreAt <= COMBO_WINDOW ? 2 : 1;
  score.cores += 1;
  const gain = 100 * score.combo;
  score.total += gain;
  score.lastCoreAt = at;
  return { gain, combo: score.combo };
}

/** Award the placed blocks that stayed attached to an anchor through the last flip. */
export function awardHeld(score, held) {
  const gain = Math.max(0, held) * 25;
  score.held = held;
  score.total += gain;
  return gain;
}

/** The end-of-isle bonus for time still on the clock. */
export function addTimeBonus(score, remaining) {
  const gain = Math.max(0, Math.floor(remaining)) * 5;
  score.timeBonus = gain;
  score.total += gain;
  return gain;
}

function storage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadBest() {
  const store = storage();
  if (!store) return 0;
  const value = Number(store.getItem(BEST_KEY));
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** Store a score if it beats the best; returns the best after the write. */
export function saveBest(score) {
  const best = loadBest();
  if (!(score > best)) return best;
  const store = storage();
  if (store) {
    try {
      store.setItem(BEST_KEY, String(Math.floor(score)));
    } catch {
      // A refused store costs a saved best, never the run.
    }
  }
  return Math.floor(score);
}
