// Pure typing scoring logic. No DOM access, so it can be tested.
//
// Rules (see CLAUDE.md):
// - Typing is case-sensitive.
// - Every printable keystroke counts toward accuracy; Backspace fixes the last
//   character but the original error stays counted.
// - WPM = (characters currently correct / 5) / minutes, timer starts at first key.
// - Per-key stats are keyed by the character that SHOULD have been typed,
//   letters lowercased (so "T" and "t" share the "t" key). Space is " ".
// - Gaps longer than PAUSE_MS are pauses, not slowness: left out of key speed.

export const PAUSE_MS = 3000;

/** Creates a typing run over a target text. limitMs makes it a timed test. */
export function createRun(target, { limitMs = null } = {}) {
  return {
    target,
    limitMs,
    typed: [],              // [{ char, correct }]
    keystrokes: 0,
    correctKeystrokes: 0,
    startTime: null,
    lastTime: null,
    endTime: null,
    keyStats: {},           // { key: { hits, errors, timedHits, totalMs, typedInstead: { char: n } } }
  };
}

export function isPrintableKey(key) {
  return typeof key === 'string' && key.length === 1;
}

export function statKey(char) {
  return char.toLowerCase();
}

function statsFor(run, char) {
  const k = statKey(char);
  if (!run.keyStats[k]) {
    run.keyStats[k] = { hits: 0, errors: 0, timedHits: 0, totalMs: 0, typedInstead: {} };
  }
  return run.keyStats[k];
}

export function isFinished(run) {
  return run.endTime !== null;
}

/** Ends the run. A timed test never counts more than its limit. */
export function finishRun(run, now) {
  if (run.endTime !== null) return;
  if (run.startTime === null) { run.startTime = now; }
  run.endTime = run.limitMs !== null ? Math.min(now, run.startTime + run.limitMs) : now;
}

/** True once a timed test has used up its time. */
export function isTimeUp(run, now) {
  return run.limitMs !== null && run.startTime !== null && now - run.startTime >= run.limitMs;
}

/**
 * Applies one key press. Mutates run.
 * Returns { result: 'correct' | 'error' | 'backspace' | 'ignored', expected, finished }.
 */
export function applyKey(run, key, now) {
  const out = (result, expected = null) => ({ result, expected, finished: isFinished(run) });

  if (isFinished(run)) return out('ignored');
  if (isTimeUp(run, now)) { finishRun(run, now); return out('ignored'); }

  if (key === 'Backspace') {
    if (run.typed.length === 0) return out('ignored');
    run.typed.pop();
    run.lastTime = now; // time spent fixing is not key speed
    return out('backspace');
  }

  if (!isPrintableKey(key) || run.typed.length >= run.target.length) return out('ignored');

  if (run.startTime === null) run.startTime = now;

  const expected = run.target[run.typed.length];
  const correct = key === expected;
  const stats = statsFor(run, expected);

  run.keystrokes += 1;
  stats.hits += 1;
  if (correct) {
    run.correctKeystrokes += 1;
    if (run.lastTime !== null) {
      const gap = now - run.lastTime;
      if (gap <= PAUSE_MS) {
        stats.timedHits += 1;
        stats.totalMs += gap;
      }
    }
  } else {
    stats.errors += 1;
    stats.typedInstead[key] = (stats.typedInstead[key] || 0) + 1;
  }

  run.lastTime = now;
  run.typed.push({ char: key, correct });

  if (run.typed.length === run.target.length) finishRun(run, now);
  return out(correct ? 'correct' : 'error', expected);
}

/** Milliseconds of typing so far (capped at the limit for timed tests). */
export function elapsedMs(run, now) {
  if (run.startTime === null) return 0;
  const end = run.endTime !== null ? run.endTime : now;
  const ms = end - run.startTime;
  return run.limitMs !== null ? Math.min(ms, run.limitMs) : ms;
}

export function correctChars(run) {
  return run.typed.reduce((n, t) => n + (t.correct ? 1 : 0), 0);
}

/** Words per minute: one "word" is 5 characters. */
export function wpm(chars, ms) {
  if (!(ms > 0)) return 0;
  return (chars / 5) / (ms / 60000);
}

/** Percent of keystrokes that were right. 100 before anything is typed. */
export function accuracy(correct, total) {
  if (total === 0) return 100;
  return (correct / total) * 100;
}

/** Average ms per correct hit, or null if never timed. */
export function averageKeyMs(stats) {
  return stats.timedHits > 0 ? stats.totalMs / stats.timedHits : null;
}

/** Keys with errors, worst first (error rate, then error count, then slower). */
export function weakestKeys(keyStats, limit = 3) {
  return Object.entries(keyStats)
    .filter(([, s]) => s.errors > 0)
    .sort(([, a], [, b]) =>
      (b.errors / b.hits) - (a.errors / a.hits)
      || b.errors - a.errors
      || (averageKeyMs(b) || 0) - (averageKeyMs(a) || 0))
    .slice(0, limit)
    .map(([key]) => key);
}

/** Everything needed to show or save the result of a run. */
export function summarize(run, now) {
  const ms = elapsedMs(run, now);
  const chars = correctChars(run);
  const keys = {};
  for (const [k, s] of Object.entries(run.keyStats)) {
    keys[k] = {
      hits: s.hits, errors: s.errors, timedHits: s.timedHits, totalMs: s.totalMs,
      avgMs: averageKeyMs(s), typedInstead: { ...s.typedInstead },
    };
  }
  return {
    ms,
    minutes: ms / 60000,
    wpm: wpm(chars, ms),
    accuracy: accuracy(run.correctKeystrokes, run.keystrokes),
    keystrokes: run.keystrokes,
    errors: run.keystrokes - run.correctKeystrokes,
    correctChars: chars,
    finished: isFinished(run),
    weakKeys: weakestKeys(run.keyStats),
    keys,
  };
}
