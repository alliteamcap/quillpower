import { test, assert, assertEqual } from './runner.js';
import {
  validateNickname, createProfile, todayString, recordTyping, backupFileName,
  exportProfile, parseBackup, importAction, needsBaseline, withDefaults, MAX_PROFILES,
} from '../js/profiles.js';
import { createStore, memoryBackend } from '../js/storage.js';

const fixedRng = () => 0.5;

test('profiles: nickname is trimmed and spaces collapsed', () => {
  const v = validateNickname('  Swift   Wren ');
  assert(v.ok);
  assertEqual(v.name, 'Swift Wren');
});

test('profiles: empty, too long or odd-character nicknames are refused kindly', () => {
  assert(!validateNickname('').ok);
  assert(!validateNickname('a'.repeat(17)).ok);
  assert(!validateNickname('<b>hi</b>').ok);
  assert(validateNickname("Jay-Jay O'Hawk").ok);
});

test('profiles: a new profile starts at level 1, stage 0, session 1 of cycle 1, needing a baseline', () => {
  const p = createProfile({ nickname: 'Kestrel', avatar: 'owl', date: '2026-12-04', rng: fixedRng });
  assertEqual(p.level, 1);
  assertEqual(p.keyboardStage, 0);
  assertEqual(p.cycle.number, 1);
  assertEqual(p.cycle.session, 1);
  assertEqual(p.createdAt, '2026-12-04');
  assert(needsBaseline(p));
  assert(/^p[a-z0-9]{10}$/.test(p.id), 'id format');
});

test('profiles: todayString uses the local date', () => {
  assertEqual(todayString(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
});

test('profiles: recordTyping saves a rounded entry and adds up key stats', () => {
  const p = createProfile({ nickname: 'Kestrel', avatar: 'owl' });
  const summary = {
    minutes: 1, wpm: 12.345, accuracy: 91.66,
    keys: { a: { hits: 10, errors: 1, timedHits: 8, totalMs: 2400, avgMs: 300 } },
  };
  recordTyping(p, summary, { kind: 'baseline', date: '2026-12-04' });
  recordTyping(p, summary, { date: '2026-12-05' });
  assertEqual(p.typing.history[0], { date: '2026-12-04', kind: 'baseline', minutes: 1, wpm: 12.3, accuracy: 91.7 });
  assertEqual(p.typing.keys.a, { hits: 20, errors: 2, timedHits: 16, totalMs: 4800 });
});

test('backups: file name uses spaces, no underscores or hyphens', () => {
  const p = createProfile({ nickname: "Jay-Jay O'Hawk", avatar: 'owl' });
  assertEqual(backupFileName(p, '2026-12-04'), 'QuillPower backup JayJay OHawk 2026 12 04.json');
});

test('backups: export then import gives back the same profile', () => {
  const p = createProfile({ nickname: 'Kestrel', avatar: 'owl' });
  p.level = 2;
  const r = parseBackup(exportProfile(p));
  assert(r.ok, r.message);
  assertEqual(r.profile, p);
});

test('backups: junk, other JSON and newer versions are refused with a message', () => {
  assert(!parseBackup('not json').ok);
  assert(!parseBackup('{"hello":1}').ok);
  const p = createProfile({ nickname: 'Kestrel', avatar: 'owl' });
  const newer = JSON.parse(exportProfile(p));
  newer.schema = 99;
  const r = parseBackup(JSON.stringify(newer));
  assert(!r.ok && r.message.includes('newer'));
});

test('backups: an older backup missing fields is filled with defaults', () => {
  const r = parseBackup(JSON.stringify({
    app: 'QuillPower', type: 'profile', schema: 1,
    profile: { id: 'pabc123', nickname: 'Wren', avatar: 'robin' },
  }));
  assert(r.ok);
  assertEqual(r.profile.settings.rate, withDefaults({}).settings.rate);
  assertEqual(r.profile.typing.history, []);
});

test('backups: importing decides add, replace, or full', () => {
  const a = createProfile({ nickname: 'Wren', avatar: 'robin' });
  const b = createProfile({ nickname: 'Kestrel', avatar: 'owl' });
  const c = createProfile({ nickname: 'Puffin', avatar: 'puffin' });
  const d = createProfile({ nickname: 'Tern', avatar: 'penguin' });
  assertEqual(importAction([], a), 'add');
  assertEqual(importAction([a], a), 'replace');
  assertEqual(MAX_PROFILES, 3);
  assertEqual(importAction([a, b], c), 'add');
  assertEqual(importAction([a, b, c], d), 'full');
});

test('storage: profiles save, load and delete; index keeps order', () => {
  const store = createStore(memoryBackend());
  const a = createProfile({ nickname: 'Wren', avatar: 'robin' });
  const b = createProfile({ nickname: 'Kestrel', avatar: 'owl' });
  store.saveProfile(a);
  store.saveProfile(b);
  a.level = 3;
  store.saveProfile(a); // update, not a duplicate
  assertEqual(store.loadProfiles().map(p => p.nickname), ['Wren', 'Kestrel']);
  assertEqual(store.loadProfile(a.id).level, 3);
  store.deleteProfile(a.id);
  assertEqual(store.loadProfiles().map(p => p.nickname), ['Kestrel']);
});

test('storage: damaged saved data is skipped instead of crashing', () => {
  const backend = memoryBackend();
  const store = createStore(backend);
  const a = createProfile({ nickname: 'Wren', avatar: 'robin' });
  store.saveProfile(a);
  backend.setItem(`quillpower.profile.${a.id}`, '{broken');
  assertEqual(store.loadProfiles(), []);
});
