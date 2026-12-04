// Phase 1: typing screen. Profiles, sessions and saving come in later phases.
import { createRun, applyKey, summarize, isTimeUp, finishRun, elapsedMs, isFinished } from './typing.js';
import { renderKeyboard } from './keyboard.js';
import { homeRowDrill, birdPassage, testPassage } from './passages.js';

const TEST_MS = 60000;
const $ = id => document.getElementById(id);

const passageEl = $('passage');
const hintEl = $('hint');
const resultsEl = $('results');
const kb = renderKeyboard($('keyboard'));

let mode = 'home';
let run = null;
let spans = [];
let ticker = null;
let previous = null; // last result on this page, for "better than last time"

function makeTarget() {
  const capitals = $('optCapitals').checked;
  if (mode === 'home') return homeRowDrill(14);
  if (mode === 'birds') return birdPassage({ sentences: 2, capitals });
  return testPassage({ capitals });
}

function start(target = makeTarget()) {
  clearInterval(ticker);
  run = createRun(target, { limitMs: mode === 'test' ? TEST_MS : null });
  passageEl.innerHTML = '';
  spans = [...target].map(ch => {
    const s = document.createElement('span');
    s.className = 'ch todo';
    s.textContent = ch;
    passageEl.appendChild(s);
    return s;
  });
  passageEl.scrollTop = 0;
  resultsEl.hidden = true;
  markCurrent();
  updateStats();
  hintEl.className = 'hint';
  hintEl.textContent = 'Start typing when you are ready. The clock starts with your first key.';
  passageEl.focus({ preventScroll: true });
}

function markCurrent() {
  const pos = run.typed.length;
  passageEl.querySelectorAll('.cur').forEach(el => el.classList.remove('cur'));
  if (spans[pos]) spans[pos].classList.add('cur');
  kb.showNext(isFinished(run) ? null : run.target[pos]);
  scrollToCurrent(pos);
}

function scrollToCurrent(pos) {
  const el = spans[Math.min(pos, spans.length - 1)];
  if (!el) return;
  const lineHeight = parseFloat(getComputedStyle(passageEl).lineHeight);
  const padTop = parseFloat(getComputedStyle(passageEl).paddingTop);
  // keep the current line as the second visible line
  passageEl.scrollTop = Math.max(0, el.offsetTop - padTop - lineHeight);
}

function fmtTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function updateStats() {
  const now = performance.now();
  const s = summarize(run, now);
  if (mode === 'test') {
    $('timeLabel').textContent = 'Time left';
    $('statTime').textContent = fmtTime(TEST_MS - s.ms);
  } else {
    $('timeLabel').textContent = 'Time';
    $('statTime').textContent = fmtTime(s.ms);
  }
  // WPM jumps around in the first seconds, so wait a moment before showing it
  $('statWpm').textContent = s.ms >= 3000 ? String(Math.round(s.wpm)) : '–';
  $('statAcc').textContent = `${Math.round(s.accuracy)}%`;
  $('speedBox').hidden = !$('optSpeed').checked;
}

function tick() {
  const now = performance.now();
  if (isTimeUp(run, now)) {
    finishRun(run, now);
    showResults();
    return;
  }
  updateStats();
}

function keyName(k) {
  return k === ' ' ? 'space' : k;
}

function praiseFor(s) {
  const acc = Math.round(s.accuracy);
  const speed = Math.round(s.wpm);
  const lines = [];
  if (acc >= 98) lines.push(`Sharp as a hawk: ${acc}% accuracy!`);
  else if (acc >= 90) lines.push(`Steady flying: ${acc}% of your keys were right.`);
  else if (acc >= 75) lines.push(`You kept going to the end, with ${s.correctChars} letters typed correctly.`);
  else lines.push(`You finished! ${s.correctChars} letters typed correctly. Slow and careful will lift your accuracy.`);

  if (previous) {
    if (speed > Math.round(previous.wpm) && $('optSpeed').checked) {
      lines.push(`That is ${speed - Math.round(previous.wpm)} words per minute faster than your last try.`);
    } else if (acc > Math.round(previous.accuracy)) {
      lines.push(`Your accuracy went up ${acc - Math.round(previous.accuracy)} points since your last try.`);
    }
  }
  return lines.join(' ');
}

function showResults() {
  clearInterval(ticker);
  ticker = null;
  const s = summarize(run, performance.now());
  updateStats();
  kb.showNext(null);

  $('praise').textContent = praiseFor(s);
  const big = $('resultStats');
  big.innerHTML = '';
  const items = [['Accuracy', `${Math.round(s.accuracy)}%`], ['Time', fmtTime(s.ms)]];
  if ($('optSpeed').checked) items.unshift(['Words per minute', String(Math.round(s.wpm))]);
  for (const [label, value] of items) {
    const d = document.createElement('div');
    d.className = 'stat';
    d.innerHTML = '<span class="label"></span><span class="value"></span>';
    d.querySelector('.label').textContent = label;
    d.querySelector('.value').textContent = value;
    big.appendChild(d);
  }

  const pk = $('practiceKeys');
  pk.innerHTML = '';
  if (s.weakKeys.length) {
    pk.append('Keys to give extra care next time: ');
    for (const k of s.weakKeys) {
      const span = document.createElement('span');
      span.className = 'k';
      span.textContent = keyName(k);
      pk.appendChild(span);
    }
  } else {
    pk.textContent = 'Every key was right the first time. Wonderful!';
  }

  hintEl.textContent = '';
  resultsEl.hidden = false;
  previous = s;
  $('btnNew').focus();
}

function onKey(e) {
  if (!run || isFinished(run)) return;
  const tag = e.target && e.target.tagName;
  if (tag === 'SELECT' || tag === 'INPUT') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const printable = e.key.length === 1;
  if (!printable && e.key !== 'Backspace') return;
  e.preventDefault(); // stop space scrolling, quick-find, button presses

  if (e.getModifierState && e.getModifierState('CapsLock')) {
    hintEl.className = 'hint caps';
    hintEl.textContent = 'Caps Lock is on. Use Shift for capital letters.';
  } else if (run.startTime !== null || hintEl.classList.contains('caps')) {
    hintEl.className = 'hint';
    hintEl.textContent = '';
  }

  const now = performance.now();
  const r = applyKey(run, e.key, now);
  if (r.result === 'correct' || r.result === 'error') {
    const i = run.typed.length - 1;
    spans[i].className = r.result === 'correct' ? 'ch ok' : 'ch err';
    kb.flash(e.key, r.result === 'correct');
    if (!ticker) ticker = setInterval(tick, 200);
  } else if (r.result === 'backspace') {
    spans[run.typed.length].className = 'ch todo';
  }

  if (isFinished(run)) {
    markCurrent();
    showResults();
    return;
  }
  markCurrent();
  updateStats();
}

document.addEventListener('keydown', onKey);

document.querySelectorAll('[data-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    mode = btn.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    btn.blur();
    start();
  });
});

$('optCapitals').addEventListener('change', () => { if (mode !== 'home') start(); else passageEl.focus(); });
$('optSpeed').addEventListener('change', () => { updateStats(); passageEl.focus(); });
$('optKeyboard').addEventListener('change', e => {
  const v = e.target.value;
  $('keyboard').classList.toggle('hidden', v === 'hide');
  if (v !== 'hide') kb.setFade(Number(v));
  passageEl.focus();
});
$('btnNew').addEventListener('click', () => start());
$('btnAgain').addEventListener('click', () => start(run.target));

passageEl.addEventListener('focus', () => passageEl.classList.add('focused'));
passageEl.addEventListener('blur', () => passageEl.classList.remove('focused'));

start();
