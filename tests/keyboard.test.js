import { test, assertEqual } from './runner.js';
import { charToKey } from '../js/keyboard.js';
import { simplify, HOME_ROW_WORDS } from '../js/passages.js';

test('keyboard: lowercase letter needs no Shift', () => {
  assertEqual(charToKey('p'), { keyId: 'p', finger: 'rp', shiftId: null });
});

test('keyboard: capital letter uses the Shift on the other hand', () => {
  assertEqual(charToKey('A').shiftId, 'ShiftRight');
  assertEqual(charToKey('J').shiftId, 'ShiftLeft');
});

test('keyboard: shifted punctuation maps to its key', () => {
  assertEqual(charToKey('?'), { keyId: '/', finger: 'rp', shiftId: 'ShiftLeft' });
  assertEqual(charToKey('"').keyId, "'");
});

test('keyboard: space is typed with a thumb; unknown characters return null', () => {
  assertEqual(charToKey(' ').finger, 'th');
  assertEqual(charToKey('é'), null);
});

test('passages: simplify makes plain lowercase practice text', () => {
  assertEqual(simplify('Penguins cannot fly, but they swim!'), 'penguins cannot fly but they swim');
  assertEqual(simplify('A V-shape.'), 'a v shape');
});

test('passages: home-row words only use home-row keys', () => {
  const bad = HOME_ROW_WORDS.filter(w => !/^[asdfghjkl;]+$/.test(w));
  assertEqual(bad, []);
});
