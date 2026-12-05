import { test, assert, assertEqual } from './runner.js';
import {
  absSession, positionOf, cycleOf, isCheck, nextCheckFor, canStartSession, completeSession,
  newRecord, applyPracticeResult, applyCheckResult, duePracticeWords, checkWords, pickNewWords,
  masteredCount, keyOf,
} from '../js/schedule.js';
import { createProfile } from '../js/profiles.js';
import { missMarks, trickyRange } from '../js/spelling.js';

test('schedule: session numbers map to cycle and position', () => {
  assertEqual(absSession(1, 1), 1);
  assertEqual(absSession(2, 3), 8);
  assertEqual(positionOf(8), 3);
  assertEqual(cycleOf(10), 2);
  assert(isCheck(5) && isCheck(10) && !isCheck(4));
});

test('schedule: words reaching the check box in sessions 1-3 go to this check, session 4 to the next', () => {
  assertEqual(nextCheckFor(1), 5);
  assertEqual(nextCheckFor(3), 5);
  assertEqual(nextCheckFor(4), 10);
  assertEqual(nextCheckFor(8), 10);
  assertEqual(nextCheckFor(9), 15);
});

test('day rules: one session per day; a new day is fine', () => {
  const p = createProfile({ nickname: 'Wren', avatar: 'robin' });
  assert(canStartSession(p, '2026-12-05').ok);
  completeSession(p, '2026-12-05');
  assertEqual(canStartSession(p, '2026-12-05'), { ok: false, reason: 'done-today' });
  assert(canStartSession(p, '2026-12-06').ok);
});

test('cycle: 5 sessions on any days finish a cycle; streak counts cycles, gaps never break it', () => {
  const p = createProfile({ nickname: 'Wren', avatar: 'robin' });
  const days = ['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-09', '2026-12-20']; // runs past 7 days
  let finished = false;
  days.forEach(d => { finished = completeSession(p, d).finishedCycle; });
  assert(finished, 'session 5 is still the check');
  assertEqual(p.cycle.number, 2);
  assertEqual(p.cycle.session, 1);
  assertEqual(p.streak, 1);
  completeSession(p, '2027-01-15'); // a long break
  assertEqual(p.streak, 1);
});

test('boxes: correct answers climb 0 -> 1 -> check box; a miss drops to every session', () => {
  const r = newRecord('because', 1);
  applyPracticeResult(r, true, 'because', 1, 'd1');
  assertEqual([r.box, r.nextReview], [1, 3]);
  applyPracticeResult(r, true, 'because', 3, 'd3');
  assertEqual([r.box, r.nextReview], [2, 5]);
  applyPracticeResult(r, false, 'becuase', 4, 'd4');
  assertEqual([r.box, r.nextReview], [0, 5]);
  assertEqual(r.wrong, ['becuase']);
  assertEqual([r.tries, r.correct], [3, 2]);
});

test('boxes: check passes go two cycles, then four cycles, then mastered', () => {
  const r = newRecord('because', 1);
  r.box = 2;
  applyCheckResult(r, true, 'because', 5, 'd5');
  assertEqual([r.box, r.nextReview], [3, 15]);
  applyCheckResult(r, true, 'because', 15, 'd15');
  assertEqual([r.box, r.nextReview], [4, 35]);
  applyCheckResult(r, true, 'because', 35, '2027-03-01');
  assertEqual([r.box, r.nextReview, r.mastered], [5, null, '2027-03-01']);
  assertEqual(masteredCount({ because: r }), 1);
});

test('boxes: a check miss goes back to every session and carries over', () => {
  const r = newRecord('their', 1);
  r.box = 3;
  applyCheckResult(r, false, 'thier', 15, 'd');
  assertEqual([r.box, r.nextReview, r.carry], [0, 16, true]);
});

test('practice: due words are boxes 0-1 met before today, lowest box first', () => {
  const recs = {
    a: { ...newRecord('a', 1), box: 1, nextReview: 3 },
    b: { ...newRecord('b', 2), box: 0, nextReview: 3 },
    c: { ...newRecord('c', 3) },                       // met today: not "due"
    d: { ...newRecord('d', 1), box: 1, nextReview: 4 }, // not yet
    e: { ...newRecord('e', 1), box: 2, nextReview: 5 }, // waits for the check
  };
  assertEqual(duePracticeWords(recs, 3).map(r => r.word), ['b', 'a']);
});

test('check: words from sessions 1-3 plus last cycle session 4, plus up to 5 older due words', () => {
  const recs = {};
  const add = (w, met, box, next) => { recs[w] = { ...newRecord(w, met), box, nextReview: next }; };
  add('s4last', 4, 1, 6);  // session 4 of cycle 1 -> checked at 10
  add('s6', 6, 2, 10);
  add('s8', 8, 0, 9);
  add('s9', 9, 1, 11);     // session 4 of cycle 2 -> next check
  for (let i = 0; i < 7; i++) add(`old${i}`, 1, 3, 10 - (i % 2));
  add('later', 1, 4, 30);
  add('done', 1, 5, null);
  const { cycleWords, older } = checkWords(recs, 10);
  assertEqual(cycleWords.map(r => r.word).sort(), ['s4last', 's6', 's8']);
  assertEqual(older.length, 5);
  assert(older.every(r => r.word.startsWith('old')));
});

test('new words: priority words first, then unseen words at the level, mixing types', () => {
  const bank = [
    { word: 'a1', level: 1, type: 'homophone' }, { word: 'a2', level: 1, type: 'homophone' },
    { word: 'b1', level: 1, type: 'double letter' }, { word: 'c1', level: 1, type: 'silent letter' },
    { word: 'x2', level: 2, type: 'homophone' },
  ];
  const recs = { [keyOf('a1')]: newRecord('a1', 1) };
  const school = { word: 'school', level: 2, type: 'tricky part' };
  const picked = pickNewWords(bank, recs, 1, 3, { priority: [school] });
  assertEqual(picked[0].word, 'school');
  assertEqual(picked.length, 3);
  assert(!picked.some(w => w.word === 'a1'), 'seen words are skipped');
  assertEqual(new Set(picked.slice(1).map(w => w.type)).size, 2);
});

test('new words: when a level runs out, the next level fills in', () => {
  const bank = [{ word: 'a', level: 1, type: 't' }, { word: 'b', level: 2, type: 't' }];
  assertEqual(pickNewWords(bank, {}, 1, 2).map(w => w.word), ['a', 'b']);
});

test('spelling: miss marks show only the letters to fix', () => {
  const marks = missMarks('because', 'becuase');
  assertEqual(marks.filter(Boolean).length, 1);
  assertEqual(missMarks('their', 'their'), [false, false, false, false, false]);
  assertEqual(missMarks('cat', ''), [true, true, true]);
});

test('spelling: tricky part range ignores capitals', () => {
  assertEqual(trickyRange('necessary', 'ss'), [4, 6]);
  assertEqual(trickyRange('Wednesday', 'dn'), [2, 4]);
  assertEqual(trickyRange('cat', 'zz'), null);
});
