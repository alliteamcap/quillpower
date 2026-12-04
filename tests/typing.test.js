import { test, assert, assertEqual, assertClose } from './runner.js';
import {
  createRun, applyKey, wpm, accuracy, correctChars, elapsedMs, summarize,
  weakestKeys, isFinished, PAUSE_MS,
} from '../js/typing.js';

/** Types each character of text, one every stepMs, starting at t0. Returns end time. */
function typeText(run, text, t0 = 0, stepMs = 200) {
  let t = t0;
  for (const ch of text) { applyKey(run, ch, t); t += stepMs; }
  return t - stepMs;
}

test('wpm: 50 correct characters in 1 minute is 10 WPM', () => {
  assertClose(wpm(50, 60000), 10);
});

test('wpm: 25 characters in 30 seconds is also 10 WPM', () => {
  assertClose(wpm(25, 30000), 10);
});

test('wpm: no time means 0, not infinity', () => {
  assertEqual(wpm(10, 0), 0);
});

test('accuracy: nothing typed yet is 100%', () => {
  assertEqual(accuracy(0, 0), 100);
});

test('accuracy: 9 of 10 right is 90%', () => {
  assertClose(accuracy(9, 10), 90);
});

test('a perfect run finishes with 100% accuracy', () => {
  const run = createRun('cat');
  typeText(run, 'cat');
  assert(isFinished(run), 'should be finished');
  const s = summarize(run, 9999);
  assertEqual(s.accuracy, 100);
  assertEqual(s.correctChars, 3);
  assertEqual(s.errors, 0);
});

test('timer starts at the first key, not when the screen opens', () => {
  const run = createRun('ab');
  applyKey(run, 'a', 5000);
  applyKey(run, 'b', 5400);
  assertEqual(elapsedMs(run, 99999), 400);
});

test('a wrong key counts as an error and is not a correct character', () => {
  const run = createRun('cat');
  applyKey(run, 'c', 0);
  const r = applyKey(run, 'x', 100);
  assertEqual(r.result, 'error');
  assertEqual(r.expected, 'a');
  applyKey(run, 't', 200);
  assertEqual(correctChars(run), 2);
  assertClose(summarize(run, 200).accuracy, 200 / 3);
});

test('backspace fixes the character but the error still counts in accuracy', () => {
  const run = createRun('cat');
  applyKey(run, 'c', 0);
  applyKey(run, 'x', 100);
  assertEqual(applyKey(run, 'Backspace', 200).result, 'backspace');
  applyKey(run, 'a', 300);
  applyKey(run, 't', 400);
  const s = summarize(run, 400);
  assertEqual(s.correctChars, 3);
  assertEqual(s.keystrokes, 4);
  assertClose(s.accuracy, 75);
});

test('backspace at the start does nothing', () => {
  const run = createRun('cat');
  assertEqual(applyKey(run, 'Backspace', 0).result, 'ignored');
  assertEqual(run.keystrokes, 0);
});

test('Shift, Enter and other non-character keys are ignored', () => {
  const run = createRun('a');
  for (const k of ['Shift', 'Enter', 'CapsLock', 'ArrowLeft', 'Tab']) {
    assertEqual(applyKey(run, k, 0).result, 'ignored', k);
  }
  assertEqual(run.keystrokes, 0);
  assertEqual(run.startTime, null);
});

test('typing is case-sensitive; key stats share one key for both cases', () => {
  const run = createRun('Tt');
  assertEqual(applyKey(run, 't', 0).result, 'error');
  applyKey(run, 'Backspace', 50);
  applyKey(run, 'T', 100);
  applyKey(run, 't', 200);
  assertEqual(run.keyStats.t.hits, 3);
  assertEqual(run.keyStats.t.errors, 1);
  assertEqual(run.keyStats.t.typedInstead, { t: 1 });
});

test('key speed averages the gap before each correct hit', () => {
  const run = createRun('aaa');
  applyKey(run, 'a', 0);    // first key: no gap to measure
  applyKey(run, 'a', 300);
  applyKey(run, 'a', 500);
  const s = summarize(run, 500);
  assertClose(s.keys.a.avgMs, 250);
});

test('pauses longer than 3 seconds are left out of key speed', () => {
  const run = createRun('abc');
  applyKey(run, 'a', 0);
  applyKey(run, 'b', 200);
  applyKey(run, 'c', 200 + PAUSE_MS + 1);
  const s = summarize(run, 99999);
  assertClose(s.keys.b.avgMs, 200);
  assertEqual(s.keys.c.avgMs, null);
});

test('keys after the end of the text are ignored', () => {
  const run = createRun('hi');
  typeText(run, 'hi');
  assertEqual(applyKey(run, 'x', 10000).result, 'ignored');
  assertEqual(run.keystrokes, 2);
});

test('a timed test stops at its limit and never counts extra time', () => {
  const run = createRun('a'.repeat(500), { limitMs: 60000 });
  applyKey(run, 'a', 0);
  applyKey(run, 'a', 30000);
  assertEqual(applyKey(run, 'a', 61000).result, 'ignored');
  assert(isFinished(run), 'should be finished after the limit');
  const s = summarize(run, 120000);
  assertEqual(s.ms, 60000);
  assertEqual(s.correctChars, 2);
  assertClose(s.wpm, 0.4);
});

test('a realistic minute: 150 correct characters is 30 WPM', () => {
  const run = createRun('a'.repeat(300), { limitMs: 60000 });
  typeText(run, 'a'.repeat(150), 0, 400); // 150 keys over 59.6 s
  const s = summarize(run, 60000);       // test still running at 60 s
  assertClose(s.wpm, 30, 0.01);
});

test('weakest keys: highest error rate first, more errors breaks ties, only keys with errors', () => {
  const stats = {
    a: { hits: 10, errors: 1, timedHits: 9, totalMs: 1800, typedInstead: {} },
    s: { hits: 4, errors: 2, timedHits: 2, totalMs: 400, typedInstead: {} },
    d: { hits: 5, errors: 0, timedHits: 5, totalMs: 900, typedInstead: {} },
    f: { hits: 2, errors: 1, timedHits: 1, totalMs: 300, typedInstead: {} },
  };
  assertEqual(weakestKeys(stats), ['s', 'f', 'a']);
  assertEqual(weakestKeys(stats, 1), ['s']);
});
