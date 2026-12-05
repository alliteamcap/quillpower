// Pure profile logic: create, validate, record results, backup files.
// No names or progress ever go into the repo: profiles live only in the browser.

export const MAX_PROFILES = 3; // two children + one tester
export const PROFILE_SCHEMA = 1;
export const DEFAULT_ACCURACY_TARGET = 90;
const HISTORY_CAP = 500;

/** Local date as YYYY-MM-DD (not UTC, so evening sessions count as today). */
export function todayString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Nicknames: 1-16 letters, numbers, spaces, apostrophes or hyphens. */
export function validateNickname(raw) {
  const name = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!name) return { ok: false, name, message: 'Pick a nickname first.' };
  if (name.length > 16) return { ok: false, name, message: 'Nicknames can be up to 16 letters.' };
  if (!/^[\p{L}\p{N}' -]+$/u.test(name)) {
    return { ok: false, name, message: 'Use letters, numbers and spaces only.' };
  }
  return { ok: true, name, message: '' };
}

export function newId(rng = Math.random) {
  let s = 'p';
  for (let i = 0; i < 10; i++) s += Math.floor(rng() * 36).toString(36);
  return s;
}

function defaults() {
  return {
    schema: PROFILE_SCHEMA,
    id: '',
    nickname: '',
    avatar: 'robin',
    createdAt: null,
    accuracyTarget: DEFAULT_ACCURACY_TARGET,
    level: 1,                 // 1 everyday, 2 grades 4-5, 3 grades 6-7
    wordsPerSession: 3,
    keyboardStage: 0,         // index into STAGES in path.js
    baseline: null,
    spelling: { words: {}, checks: [] },  // per-word records keyed by lowercase word (see schedule.js)
    cycle: { number: 1, session: 1, lastSessionDate: null, history: [], inProgress: null },
    streak: 0,
    typing: { history: [], keys: {}, checks: [] },
    feathers: 0,
    birds: [],
    settings: { voice: null, rate: 0.85, keyboardFade: 1, showSpeed: true, largeText: false, font: 'default', mute: false },
    lastBackupAt: null,
  };
}

/** Fills any missing fields with defaults (for older backups). */
export function withDefaults(p) {
  const d = defaults();
  const out = { ...d, ...p };
  for (const k of ['spelling', 'cycle', 'typing', 'settings']) {
    out[k] = { ...d[k], ...(p && p[k] ? p[k] : {}) };
  }
  return out;
}

export function createProfile({ nickname, avatar, date = todayString(), rng = Math.random }) {
  const v = validateNickname(nickname);
  if (!v.ok) throw new Error(v.message);
  return withDefaults({ id: newId(rng), nickname: v.name, avatar, createdAt: date });
}

/** True when the baseline check has not been done yet. */
export function needsBaseline(profile) {
  return !profile.baseline;
}

/** Adds one typing result and merges its per-key stats into the running totals. */
export function recordTyping(profile, summary, { kind = 'practice', date = todayString() } = {}) {
  const entry = {
    date,
    kind,
    minutes: Math.round(summary.minutes * 100) / 100,
    wpm: Math.round(summary.wpm * 10) / 10,
    accuracy: Math.round(summary.accuracy * 10) / 10,
  };
  profile.typing.history.push(entry);
  if (profile.typing.history.length > HISTORY_CAP) {
    profile.typing.history.splice(0, profile.typing.history.length - HISTORY_CAP);
  }
  for (const [k, s] of Object.entries(summary.keys || {})) {
    const t = profile.typing.keys[k] || { hits: 0, errors: 0, timedHits: 0, totalMs: 0 };
    t.hits += s.hits;
    t.errors += s.errors;
    t.timedHits += s.timedHits || 0;
    t.totalMs += s.totalMs || 0;
    profile.typing.keys[k] = t;
  }
  return entry;
}

/* ---------- Backups ---------- */

export function backupFileName(profile, date = todayString()) {
  const safe = profile.nickname.replace(/[^\p{L}\p{N} ]/gu, '').trim() || 'player';
  return `QuillPower backup ${safe} ${date.replace(/-/g, ' ')}.json`;
}

export function exportProfile(profile, date = todayString()) {
  return JSON.stringify({
    app: 'QuillPower',
    type: 'profile',
    schema: PROFILE_SCHEMA,
    exportedAt: date,
    profile,
  }, null, 2);
}

/** Reads a backup file's text. Returns { ok: true, profile } or { ok: false, message }. */
export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, message: 'That file is not a QuillPower backup.' };
  }
  if (!data || data.app !== 'QuillPower' || data.type !== 'profile' || !data.profile) {
    return { ok: false, message: 'That file is not a QuillPower backup.' };
  }
  if (typeof data.schema !== 'number' || data.schema > PROFILE_SCHEMA) {
    return { ok: false, message: 'This backup comes from a newer version of QuillPower. Reload the page and try again.' };
  }
  const p = data.profile;
  if (typeof p.id !== 'string' || !/^p[a-z0-9]{4,20}$/.test(p.id)) {
    return { ok: false, message: 'This backup is damaged (missing profile id).' };
  }
  if (!validateNickname(p.nickname).ok) {
    return { ok: false, message: 'This backup is damaged (bad nickname).' };
  }
  return { ok: true, profile: withDefaults(p) };
}

/**
 * Decides what importing a backup would do, given the profiles already here.
 * Returns 'add', 'replace' (same profile already here), or 'full'.
 */
export function importAction(existing, incoming) {
  if (existing.some(p => p.id === incoming.id)) return 'replace';
  if (existing.length >= MAX_PROFILES) return 'full';
  return 'add';
}
