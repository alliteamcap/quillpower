// On-screen US keyboard, colored by finger.
// Layout data and charToKey() are pure (testable); renderKeyboard() builds the DOM.

export const FINGERS = {
  lp: 'Left pinky', lr: 'Left ring', lm: 'Left middle', li: 'Left index',
  ri: 'Right index', rm: 'Right middle', rr: 'Right ring', rp: 'Right pinky',
  th: 'Thumbs',
};

// Both hands share colors except the pointer (index) fingers.
const LEGEND = [
  ['lp', 'Pinkies'], ['lr', 'Ring fingers'], ['lm', 'Middle fingers'],
  ['li', 'Left pointer'], ['ri', 'Right pointer'], ['th', 'Thumbs'],
];

// [normal, shifted, finger, width]  (width in key units, default 1)
const ROWS = [
  [['`', '~', 'lp'], ['1', '!', 'lp'], ['2', '@', 'lr'], ['3', '#', 'lm'], ['4', '$', 'li'], ['5', '%', 'li'],
   ['6', '^', 'ri'], ['7', '&', 'ri'], ['8', '*', 'rm'], ['9', '(', 'rr'], ['0', ')', 'rp'], ['-', '_', 'rp'],
   ['=', '+', 'rp'], ['Backspace', null, 'rp', 2]],
  [['Tab', null, 'lp', 1.5], ['q', 'Q', 'lp'], ['w', 'W', 'lr'], ['e', 'E', 'lm'], ['r', 'R', 'li'], ['t', 'T', 'li'],
   ['y', 'Y', 'ri'], ['u', 'U', 'ri'], ['i', 'I', 'rm'], ['o', 'O', 'rr'], ['p', 'P', 'rp'], ['[', '{', 'rp'],
   [']', '}', 'rp'], ['\\', '|', 'rp', 1.5]],
  [['Caps', null, 'lp', 1.75], ['a', 'A', 'lp'], ['s', 'S', 'lr'], ['d', 'D', 'lm'], ['f', 'F', 'li'], ['g', 'G', 'li'],
   ['h', 'H', 'ri'], ['j', 'J', 'ri'], ['k', 'K', 'rm'], ['l', 'L', 'rr'], [';', ':', 'rp'], ["'", '"', 'rp'],
   ['Enter', null, 'rp', 2.25]],
  [['ShiftLeft', null, 'lp', 2.25], ['z', 'Z', 'lp'], ['x', 'X', 'lr'], ['c', 'C', 'lm'], ['v', 'V', 'li'], ['b', 'B', 'li'],
   ['n', 'N', 'ri'], ['m', 'M', 'ri'], [',', '<', 'rm'], ['.', '>', 'rr'], ['/', '?', 'rp'],
   ['ShiftRight', null, 'rp', 2.75]],
  [[' ', null, 'th', 6.25]],
];

const LABELS = { ShiftLeft: 'Shift', ShiftRight: 'Shift', ' ': '' };
const HOME_BUMPS = new Set(['f', 'j']);

export const LAYOUT = ROWS.map(row => row.map(([normal, shifted, finger, width = 1]) => ({
  id: normal,
  normal,
  shifted,
  finger,
  width,
  label: LABELS[normal] !== undefined ? LABELS[normal] : (shifted && /[a-z]/.test(normal) ? shifted : normal),
  shiftLabel: shifted && !/[a-z]/.test(normal) ? shifted : null,
})));

const CHAR_MAP = new Map();
for (const row of LAYOUT) {
  for (const key of row) {
    if (key.normal.length === 1) CHAR_MAP.set(key.normal, { key, shift: false });
    if (key.shifted) CHAR_MAP.set(key.shifted, { key, shift: true });
  }
}

/**
 * Which key (and which Shift) types this character.
 * Returns { keyId, finger, shiftId } or null. Shift is on the opposite hand.
 */
export function charToKey(char) {
  const hit = CHAR_MAP.get(char);
  if (!hit) return null;
  const { key, shift } = hit;
  const leftHand = key.finger.startsWith('l');
  return {
    keyId: key.id,
    finger: key.finger,
    shiftId: shift ? (leftHand ? 'ShiftRight' : 'ShiftLeft') : null,
  };
}

/**
 * Builds the keyboard inside container. Returns controls:
 *   showNext(char)   highlight the key (and Shift) for the next character
 *   flash(char, ok)  brief press feedback on the key that was typed
 *   setFade(level)   1 = full finger colors, 0 = plain keys
 */
export function renderKeyboard(container) {
  container.innerHTML = '';
  container.classList.add('keyboard');
  container.setAttribute('aria-hidden', 'true');
  const els = new Map();

  for (const row of LAYOUT) {
    const rowEl = document.createElement('div');
    rowEl.className = row.length === 1 ? 'kb-row space-row' : 'kb-row';
    for (const key of row) {
      const el = document.createElement('div');
      el.className = `kb-key f-${key.finger}`;
      el.style.flexGrow = key.width;
      if (HOME_BUMPS.has(key.id)) el.classList.add('bump');
      if (key.id === ' ') el.classList.add('space');
      if (key.shiftLabel) {
        el.innerHTML = '<span class="kb-shift"></span><span class="kb-main"></span>';
        el.querySelector('.kb-shift').textContent = key.shiftLabel;
        el.querySelector('.kb-main').textContent = key.label;
      } else {
        el.textContent = key.label;
      }
      rowEl.appendChild(el);
      els.set(key.id, el);
    }
    container.appendChild(rowEl);
  }

  const legend = document.createElement('div');
  legend.className = 'kb-legend';
  for (const [f, name] of LEGEND) {
    const item = document.createElement('span');
    item.className = `kb-legend-item f-${f}`;
    item.textContent = name;
    legend.appendChild(item);
  }
  container.appendChild(legend);

  let marked = [];

  return {
    showNext(char) {
      for (const el of marked) el.classList.remove('next');
      marked = [];
      const hit = char ? charToKey(char) : null;
      if (!hit) return;
      for (const id of [hit.keyId, hit.shiftId]) {
        const el = id && els.get(id);
        if (el) { el.classList.add('next'); marked.push(el); }
      }
    },
    flash(char, ok) {
      const hit = charToKey(char);
      const el = hit && els.get(hit.keyId);
      if (!el) return;
      const cls = ok ? 'pressed' : 'oops';
      el.classList.remove('pressed', 'oops');
      void el.offsetWidth; // restart the animation
      el.classList.add(cls);
      setTimeout(() => el.classList.remove(cls), 260);
    },
    setFade(level) {
      container.style.setProperty('--fade', String(Math.max(0, Math.min(1, level))));
    },
  };
}
