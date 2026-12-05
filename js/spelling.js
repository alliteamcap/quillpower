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

/**
 * For a missed word: which letters of the correct spelling to highlight.
 * Letters that line up with what was typed (longest common subsequence) are not
 * marked, so the child sees only the part to fix. Returns one boolean per letter.
 */
export function missMarks(correct, typed) {
  const a = [...normalizeSpelling(correct)];
  const b = [...normalizeSpelling(typed)];
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const marks = new Array(a.length).fill(true);
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { marks[i] = false; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return marks;
}

/** [start, end) of the tricky part inside the word, or null. */
export function trickyRange(word, tricky) {
  if (!tricky) return null;
  const at = word.toLowerCase().indexOf(tricky.toLowerCase());
  return at < 0 ? null : [at, at + tricky.length];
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
