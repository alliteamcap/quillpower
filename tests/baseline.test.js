import { test, assert, assertEqual } from './runner.js';
import { isCorrectSpelling, normalizeSpelling, levelFromBaseline, pickBaselineWords } from '../js/spelling.js';
import { stageFromBaseline, rowAccuracy } from '../js/path.js';

test('spelling: capitals and extra spaces are ignored', () => {
  assert(isCorrectSpelling('  Because ', 'because'));
  assert(isCorrectSpelling('THEIR', 'their'));
  assert(!isCorrectSpelling('becuase', 'because'));
});

test("spelling: curly apostrophes count as straight ones", () => {
  assertEqual(normalizeSpelling('they’re'), "they're");
  assert(isCorrectSpelling('you’re', "you're"));
});

test('baseline level: missing level 1 starts at level 1', () => {
  assertEqual(levelFromBaseline([
    { level: 1, correct: 2, total: 4 }, { level: 2, correct: 4, total: 4 }, { level: 3, correct: 4, total: 4 },
  ]), 1);
});

test('baseline level: passing level 1 only starts at level 2', () => {
  assertEqual(levelFromBaseline([
    { level: 1, correct: 3, total: 4 }, { level: 2, correct: 1, total: 4 }, { level: 3, correct: 0, total: 4 },
  ]), 2);
});

test('baseline level: passing levels 1 and 2 starts at level 3 (never higher)', () => {
  assertEqual(levelFromBaseline([
    { level: 1, correct: 4, total: 4 }, { level: 2, correct: 3, total: 4 }, { level: 3, correct: 4, total: 4 },
  ]), 3);
});

test('baseline words: 4 per level, mixing word types', () => {
  const words = [];
  for (const level of [1, 2, 3]) {
    for (const type of ['homophone', 'double letter', 'silent letter']) {
      for (let i = 0; i < 3; i++) words.push({ word: `${type}${level}${i}`, level, type });
    }
  }
  const picked = pickBaselineWords(words);
  assertEqual(picked.length, 12);
  for (const level of [1, 2, 3]) {
    const lv = picked.filter(w => w.level === level);
    assertEqual(lv.length, 4);
    assertEqual(new Set(lv.map(w => w.type)).size, 3);
  }
});

const stats = (keys, hits, errors) => Object.fromEntries([...keys].map(k => [k, { hits, errors }]));

test('keyboard stage: weak home row starts at home row review', () => {
  const s = { ...stats('asdfghjkl', 4, 1), ...stats('qwertyuiop', 4, 0), ...stats('zxcvbnm', 4, 0) };
  assertEqual(stageFromBaseline(s, 90), 0);
});

test('keyboard stage: strong home row, weak top row starts at top row', () => {
  const s = { ...stats('asdfghjkl', 4, 0), ...stats('qwertyuiop', 4, 1) };
  assertEqual(stageFromBaseline(s, 90), 1);
});

test('keyboard stage: too few bottom-row keys typed means bottom row is next', () => {
  const s = { ...stats('asdfghjkl', 4, 0), ...stats('qwertyuiop', 4, 0), ...stats('zx', 2, 0) };
  assertEqual(rowAccuracy(s, 'zxcvbnm'), null);
  assertEqual(stageFromBaseline(s, 90), 2);
});

test('keyboard stage: all letter rows at target starts at capitals', () => {
  const s = { ...stats('asdfghjkl', 4, 0), ...stats('qwertyuiop', 4, 0), ...stats('zxcvbnm', 4, 0) };
  assertEqual(stageFromBaseline(s, 90), 3);
});
