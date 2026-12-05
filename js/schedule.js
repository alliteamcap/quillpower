// Pure scheduling logic: 5-session cycles and per-word review boxes.
//
// Sessions are counted, not days. n = absolute session number (1, 2, 3, ...).
// Position in cycle = 1..5; position 5 is the check.
//
// Review boxes:
//   0 every session      1 every other session   2 at the session 5 check
//   3 two cycles later    4 four cycles later     5 mastered
// A miss sends a word back to box 0. Capitals are ignored when checking.

import { normalizeSpelling } from './spelling.js';

export const SESSIONS_PER_CYCLE = 5;
export const BOX_NAMES = [
  'Every session', 'Every other session', 'At the check',
  'Two cycles later', 'Four cycles later', 'Mastered',
];
export const MASTERED = 5;
export const MAX_DUE_IN_PRACTICE = 6;
export const OLDER_WORDS_AT_CHECK = 5;

/* ---------- session numbers ---------- */

export function absSession(cycleNumber, position) {
  return (cycleNumber - 1) * SESSIONS_PER_CYCLE + position;
}
export function positionOf(n) { return ((n - 1) % SESSIONS_PER_CYCLE) + 1; }
export function cycleOf(n) { return Math.floor((n - 1) / SESSIONS_PER_CYCLE) + 1; }
export function isCheck(n) { return positionOf(n) === SESSIONS_PER_CYCLE; }
export function checkOfCycle(n) { return cycleOf(n) * SESSIONS_PER_CYCLE; }

/** Which check a word reaching box 2 in session n goes to. Session 4's words roll to the next cycle's check. */
export function nextCheckFor(n) {
  return positionOf(n) <= 3 ? checkOfCycle(n) : checkOfCycle(n) + SESSIONS_PER_CYCLE;
}

export function currentSession(profile) {
  return absSession(profile.cycle.number, profile.cycle.session);
}

/* ---------- day rules ---------- */

/**
 * Can this child start a session today?
 * Returns { ok, reason } with reason 'done-today' when one was already finished today.
 * (One session per day also guarantees session 5 is at least a day after session 4,
 * and a cycle can stretch past 7 days: session 5 is still the check.)
 */
export function canStartSession(profile, today) {
  const last = profile.cycle.lastSessionDate;
  if (last && last >= today) return { ok: false, reason: 'done-today' };
  return { ok: true, reason: '' };
}

/** Marks the current session finished. Returns { finishedCycle }. Mutates profile. */
export function completeSession(profile, today) {
  const n = currentSession(profile);
  profile.cycle.lastSessionDate = today;
  profile.cycle.history.push({ n, date: today, position: positionOf(n) });
  profile.cycle.inProgress = null;
  if (isCheck(n)) {
    profile.cycle.number += 1;
    profile.cycle.session = 1;
    profile.streak += 1; // streaks count finished cycles, so days off never break one
    return { finishedCycle: true };
  }
  profile.cycle.session += 1;
  return { finishedCycle: false };
}

/* ---------- word records ---------- */

export function keyOf(word) {
  return normalizeSpelling(word);
}

export function newRecord(word, n, { source = 'bank' } = {}) {
  return {
    word, source,
    box: 0,
    nextReview: n,      // due in this session's recall step
    metSession: n,
    tries: 0,
    correct: 0,
    wrong: [],          // the wrong spellings typed
    lastSeen: null,
    mastered: null,     // date mastered
  };
}

/** Result of a recall in a practice session (1-4). */
export function applyPracticeResult(rec, correct, typed, n, today) {
  rec.tries += 1;
  rec.lastSeen = today;
  if (correct) {
    rec.correct += 1;
    rec.box = Math.min(rec.box + 1, 2);
    rec.nextReview = rec.box === 1 ? n + 2 : nextCheckFor(n);
  } else {
    rec.wrong.push(typed);
    rec.box = 0;
    rec.nextReview = n + 1;
  }
  return rec;
}

/** Result in a session 5 check. Passing a check moves a word to at least box 3. */
export function applyCheckResult(rec, correct, typed, n, today) {
  rec.tries += 1;
  rec.lastSeen = today;
  if (correct) {
    rec.correct += 1;
    rec.box = Math.max(rec.box, 2) + 1;
    if (rec.box >= MASTERED) {
      rec.box = MASTERED;
      rec.mastered = today;
      rec.nextReview = null;
    } else {
      rec.nextReview = n + (rec.box === 3 ? 2 : 4) * SESSIONS_PER_CYCLE;
    }
  } else {
    rec.wrong.push(typed);
    rec.box = 0;
    rec.nextReview = n + 1;
    rec.carry = true; // missed at a check: keep it in the next cycle
  }
  return rec;
}

/* ---------- what to practice ---------- */

/** Older words due for review in practice session n (boxes 0-1), most urgent first. */
export function duePracticeWords(records, n, limit = MAX_DUE_IN_PRACTICE) {
  return Object.values(records)
    .filter(r => r.box <= 1 && r.nextReview !== null && r.nextReview <= n && r.metSession < n)
    .sort((a, b) => a.box - b.box || a.nextReview - b.nextReview)
    .slice(0, limit);
}

/**
 * Words for the check in session n:
 * words met in sessions 1-3 of this cycle plus session 4 of the last cycle,
 * then up to 5 older words due at a check (boxes 2-4).
 */
export function checkWords(records, n, olderLimit = OLDER_WORDS_AT_CHECK) {
  const met = new Set([n - 6, n - 4, n - 3, n - 2]);
  const all = Object.values(records).filter(r => r.box < MASTERED);
  const cycleWords = all.filter(r => met.has(r.metSession));
  const inCycle = new Set(cycleWords);
  const older = all
    .filter(r => !inCycle.has(r) && r.box >= 2 && r.nextReview !== null && r.nextReview <= n)
    .sort((a, b) => a.nextReview - b.nextReview)
    .slice(0, olderLimit);
  return { cycleWords, older };
}

/**
 * New words for session n: priority words first (school list, carried words),
 * then unseen bank words at the child's level, mixing word types.
 */
export function pickNewWords(bank, records, level, count, { priority = [], rng = Math.random } = {}) {
  const seen = w => !!records[keyOf(w.word)];
  const out = [];
  for (const w of priority) {
    if (out.length >= count) break;
    if (!seen(w) && !out.includes(w)) out.push(w);
  }
  const levels = [level, level + 1, level - 1].filter(l => l >= 1 && l <= 3);
  for (const lv of levels) {
    if (out.length >= count) break;
    const pool = bank.filter(w => w.level === lv && !seen(w) && !out.includes(w));
    const byType = new Map();
    for (const w of shuffled(pool, rng)) {
      if (!byType.has(w.type)) byType.set(w.type, []);
      byType.get(w.type).push(w);
    }
    const types = shuffled([...byType.keys()], rng);
    while (out.length < count && types.some(t => byType.get(t).length)) {
      for (const t of types) {
        const list = byType.get(t);
        if (list.length && out.length < count) out.push(list.pop());
      }
    }
  }
  return out;
}

function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function masteredCount(records) {
  return Object.values(records).filter(r => r.box === MASTERED).length;
}
