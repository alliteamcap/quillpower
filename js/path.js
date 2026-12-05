// Keyboard path: the order of key lessons. A stage unlocks when accuracy on
// its keys reaches the child's target 2 sessions in a row (Phase 4).

export const STAGES = [
  { id: 'home',    name: 'Home row review',  keys: 'asdfghjkl;' },
  { id: 'top',     name: 'Top row',          keys: 'qwertyuiop' },
  { id: 'bottom',  name: 'Bottom row',       keys: 'zxcvbnm,./' },
  { id: 'shift',   name: 'Capital letters (Shift)', keys: '' },
  { id: 'punct',   name: 'Punctuation',      keys: ".,?!'\";:" },
  { id: 'numbers', name: 'Numbers (optional)', keys: '1234567890' },
];

const LETTER_ROWS = [
  { stage: 0, keys: 'asdfghjkl' },
  { stage: 1, keys: 'qwertyuiop' },
  { stage: 2, keys: 'zxcvbnm' },
];

export const MIN_ROW_HITS = 8;

/** Accuracy (0-100) over a set of keys, or null with too few hits to judge. */
export function rowAccuracy(keyStats, keys, minHits = MIN_ROW_HITS) {
  let hits = 0;
  let errors = 0;
  for (const k of keys) {
    const s = keyStats[k];
    if (s) { hits += s.hits; errors += s.errors; }
  }
  if (hits < minHits) return null;
  return ((hits - errors) / hits) * 100;
}

/**
 * Starting stage from a lowercase baseline test: the first letter row below
 * the target (or with too little data). All three rows at target = Shift stage.
 */
export function stageFromBaseline(keyStats, target) {
  for (const row of LETTER_ROWS) {
    const acc = rowAccuracy(keyStats, row.keys);
    if (acc === null || acc < target) return row.stage;
  }
  return 3;
}
