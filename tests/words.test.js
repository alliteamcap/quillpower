import { test, assert, assertEqual } from './runner.js';
import { normalizeSpelling } from '../js/spelling.js';

const TYPES = new Set(['homophone', 'double letter', 'silent letter', 'ie/ei', 'tricky part']);
const data = await fetch('../data/words.json').then(r => r.json());
const words = data.words;

test('word bank: about 100 words in each level', () => {
  for (const level of [1, 2, 3]) {
    const n = words.filter(w => w.level === level).length;
    assert(n >= 95 && n <= 110, `level ${level} has ${n} words`);
  }
});

test('word bank: every word has a known type, a sentence using it, and a tip', () => {
  const bad = words.filter(w =>
    !TYPES.has(w.type) || !w.tip || !w.sentence
    || !normalizeSpelling(w.sentence).includes(normalizeSpelling(w.word)));
  assertEqual(bad.map(w => w.word), []);
});

test('word bank: the tricky part is inside the word', () => {
  const bad = words.filter(w => !w.tricky || !w.word.toLowerCase().includes(w.tricky.toLowerCase()));
  assertEqual(bad.map(w => w.word), []);
});

test('word bank: no word appears twice', () => {
  const seen = new Set();
  const dupes = [];
  for (const w of words) {
    const k = normalizeSpelling(w.word);
    if (seen.has(k)) dupes.push(w.word);
    seen.add(k);
  }
  assertEqual(dupes, []);
});
