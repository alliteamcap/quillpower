// Reusable typing screen: passage with live errors, live stats, on-screen keyboard.
// Used by free practice, the baseline check, and (later) session steps.
import { createRun, applyKey, summarize, isTimeUp, finishRun, isFinished } from './typing.js';
import { renderKeyboard } from './keyboard.js';

const TEMPLATE = `
  <div class="stats">
    <div class="stat"><span class="label" data-ref="timeLabel">Time</span><span class="value" data-ref="time">0:00</span></div>
    <div class="stat" data-ref="speedBox"><span class="label">Words per minute</span><span class="value" data-ref="wpm">–</span></div>
    <div class="stat"><span class="label">Accuracy</span><span class="value" data-ref="acc">100%</span></div>
  </div>
  <div class="passage-wrap">
    <div class="passage" tabindex="0" aria-label="Text to type" data-ref="passage"></div>
    <p class="hint" data-ref="hint"></p>
  </div>
  <div data-ref="keyboard"></div>`;

export function fmtTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * createTypingView(root, { onFinish(summary, run), showSpeed, keyboardFade })
 * Returns { start(target, { limitMs }), stop(), setShowSpeed(b), setKeyboardFade(v), focus() }
 */
export function createTypingView(root, opts = {}) {
  root.innerHTML = TEMPLATE;
  const ref = name => root.querySelector(`[data-ref="${name}"]`);
  const passageEl = ref('passage');
  const hintEl = ref('hint');
  const kbEl = ref('keyboard');
  const kb = renderKeyboard(kbEl);

  let showSpeed = opts.showSpeed !== false;
  let run = null;
  let spans = [];
  let ticker = null;
  let active = false;

  function setKeyboardFade(v) {
    kbEl.classList.toggle('hidden', v === 'hide');
    if (v !== 'hide') kb.setFade(Number(v));
  }
  setKeyboardFade(opts.keyboardFade ?? 1);

  function markCurrent() {
    const pos = run.typed.length;
    passageEl.querySelectorAll('.cur').forEach(el => el.classList.remove('cur'));
    if (spans[pos]) spans[pos].classList.add('cur');
    kb.showNext(isFinished(run) ? null : run.target[pos]);
    const el = spans[Math.min(pos, spans.length - 1)];
    if (el) {
      const cs = getComputedStyle(passageEl);
      passageEl.scrollTop = Math.max(0, el.offsetTop - parseFloat(cs.paddingTop) - parseFloat(cs.lineHeight));
    }
  }

  function updateStats() {
    if (!run) return;
    const s = summarize(run, performance.now());
    if (run.limitMs !== null) {
      ref('timeLabel').textContent = 'Time left';
      ref('time').textContent = fmtTime(run.limitMs - s.ms);
    } else {
      ref('timeLabel').textContent = 'Time';
      ref('time').textContent = fmtTime(s.ms);
    }
    ref('wpm').textContent = s.ms >= 3000 || s.finished ? String(Math.round(s.wpm)) : '–';
    ref('acc').textContent = `${Math.round(s.accuracy)}%`;
    ref('speedBox').hidden = !showSpeed;
  }

  function finish() {
    clearInterval(ticker);
    ticker = null;
    active = false;
    document.removeEventListener('keydown', onKey);
    updateStats();
    kb.showNext(null);
    hintEl.textContent = '';
    if (opts.onFinish) opts.onFinish(summarize(run, performance.now()), run);
  }

  function tick() {
    const now = performance.now();
    if (isTimeUp(run, now)) {
      finishRun(run, now);
      markCurrent();
      finish();
      return;
    }
    updateStats();
  }

  function onKey(e) {
    if (!active || !run || isFinished(run)) return;
    if (!root.isConnected || root.closest('[hidden]')) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.length !== 1 && e.key !== 'Backspace') return;
    e.preventDefault(); // stop page scrolling on space, quick-find, button presses

    if (e.getModifierState && e.getModifierState('CapsLock')) {
      hintEl.className = 'hint caps';
      hintEl.textContent = 'Caps Lock is on. Use Shift for capital letters.';
    } else if (run.startTime !== null || hintEl.classList.contains('caps')) {
      hintEl.className = 'hint';
      hintEl.textContent = '';
    }

    const r = applyKey(run, e.key, performance.now());
    if (r.result === 'correct' || r.result === 'error') {
      spans[run.typed.length - 1].className = r.result === 'correct' ? 'ch ok' : 'ch err';
      kb.flash(e.key, r.result === 'correct');
      if (!ticker) ticker = setInterval(tick, 200);
    } else if (r.result === 'backspace') {
      spans[run.typed.length].className = 'ch todo';
    }
    markCurrent();
    if (isFinished(run)) finish();
    else updateStats();
  }

  passageEl.addEventListener('focus', () => passageEl.classList.add('focused'));
  passageEl.addEventListener('blur', () => passageEl.classList.remove('focused'));

  return {
    start(target, { limitMs = null, hint } = {}) {
      clearInterval(ticker);
      ticker = null;
      run = createRun(target, { limitMs });
      passageEl.innerHTML = '';
      spans = [...target].map(ch => {
        const s = document.createElement('span');
        s.className = 'ch todo';
        s.textContent = ch;
        passageEl.appendChild(s);
        return s;
      });
      passageEl.scrollTop = 0;
      markCurrent();
      updateStats();
      hintEl.className = 'hint';
      hintEl.textContent = hint || 'Start typing when you are ready. The clock starts with your first key.';
      active = true;
      document.removeEventListener('keydown', onKey);
      document.addEventListener('keydown', onKey);
      passageEl.focus({ preventScroll: true });
    },
    stop() {
      clearInterval(ticker);
      ticker = null;
      active = false;
      document.removeEventListener('keydown', onKey);
    },
    setShowSpeed(b) { showSpeed = b; updateStats(); },
    setKeyboardFade,
    focus() { passageEl.focus({ preventScroll: true }); },
    get target() { return run ? run.target : ''; },
  };
}
