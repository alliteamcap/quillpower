// Pure spelling logic. Capitals are ignored when checking.

export const LEVEL_NAMES = {
  1: 'Everyday words',
  2: 'Grades 4-5 words',
  3: 'Grades 6-7 words',
};

/** Lowercase, trimmed, single spaces, straight apostrophes. */
export function normalizeSpelling(s) {
  return String(s || '')
    .replace(/[‘’ʼ]/g, "'")
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function isCorrectSpelling(typed, word) {
  return normalizeSpelling(typed) === normalizeSpelling(word);
}

/* ---------- Baseline check ---------- */

export const BASELINE_WORDS_PER_LEVEL = 4;
export const BASELINE_PASS = 0.75; // 3 of 4

/** Picks n words per level, spreading across word types where possible. */
export function pickBaselineWords(words, n = BASELINE_WORDS_PER_LEVEL, rng = Math.random) {
  const out = [];
  for (const level of [1, 2, 3]) {
    const pool = words.filter(w => w.level === level);
    const byType = new Map();
    for (const w of pool) {
      if (!byType.has(w.type)) byType.set(w.type, []);
      byType.get(w.type).push(w);
    }
    for (const list of byType.values()) shuffleInPlace(list, rng);
    const types = shuffleInPlace([...byType.keys()], rng);
    const picked = [];
    while (picked.length < n && types.some(t => byType.get(t).length)) {
      for (const t of types) {
        const list = byType.get(t);
        if (list.length && picked.length < n) picked.push(list.pop());
      }
    }
    out.push(...picked);
  }
  return out;
}

function shuffleInPlace(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * scores: [{ level, correct, total }]. Start one level above each level
 * passed in a row from level 1, never above 3.
 */
export function levelFromBaseline(scores) {
  let level = 1;
  for (const lv of [1, 2]) {
    const s = scores.find(x => x.level === lv);
    if (s && s.total > 0 && s.correct / s.total >= BASELINE_PASS) level = lv + 1;
    else break;
  }
  return level;
}
