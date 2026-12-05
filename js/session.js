// Session screens. Practice sessions (1-4): meet new words, then recall.
// Session 5: spelling check (typing tests and next-cycle changes come in Phase 5).
// Steps for the key lesson and typing game arrive in Phase 4.
import {
  currentSession, positionOf, isCheck, completeSession, keyOf, newRecord,
  applyPracticeResult, applyCheckResult, duePracticeWords, checkWords, pickNewWords,
} from './schedule.js';
import { isCorrectSpelling, missMarks, trickyRange } from './spelling.js';
import { todayString } from './profiles.js';

const FEATHERS = { rightFirstTry: 1, session: 2, check: 5 };

/**
 * ctx: { root, profile, save(), bank, speak(text), canSpeak(), onHome(), onBackup(msgEl) }
 */
export function startSession(ctx) {
  const p = ctx.profile;
  const n = currentSession(p);
  const today = todayString();
  const records = p.spelling.words;
  const byWord = new Map(ctx.bank.map(w => [keyOf(w.word), w]));
  const info = rec => byWord.get(keyOf(rec.word)) || { word: rec.word, sentence: '', tip: '', type: '', tricky: '' };

  const root = ctx.root;
  const $ = sel => root.querySelector(sel);

  function render(html) {
    root.innerHTML = html;
    window.scrollTo(0, 0);
  }

  function header(step, total, title) {
    return `<div class="session-head">
      <p class="progress">${isCheck(n) ? 'Check day' : `Session ${positionOf(n)} of 5`} · Step ${step} of ${total}</p>
      <button type="button" class="link-btn" data-exit>Stop for now</button>
    </div><h1>${title}</h1>`;
  }

  function wireExit() {
    root.querySelectorAll('[data-exit]').forEach(b => b.addEventListener('click', ctx.onHome));
  }

  function sayWord(w) {
    const text = w.sentence ? `${w.word}. ${w.sentence} ${w.word}.` : `${w.word}.`;
    if (ctx.canSpeak()) ctx.speak(text);
    return ctx.canSpeak();
  }

  /** The word as HTML with the tricky part marked (or missed letters marked). */
  function wordHtml(word, { tricky = '', marks = null } = {}) {
    const letters = [...word];
    const range = marks ? null : trickyRange(word, tricky);
    let html = '';
    let lettersIndex = 0;
    letters.forEach((ch, i) => {
      const safe = ch === ' ' ? '&nbsp;' : escapeHtml(ch);
      let hot = false;
      if (range) hot = i >= range[0] && i < range[1];
      if (marks) { hot = marks[lettersIndex] === true; }
      lettersIndex += 1;
      html += hot ? `<mark>${safe}</mark>` : safe;
    });
    return `<span class="big-word">${html}</span>`;
  }

  /* ---------------- practice session ---------------- */

  function practice() {
    if (!p.cycle.inProgress || p.cycle.inProgress.n !== n) {
      const fresh = pickNewWords(ctx.bank, records, p.level, p.wordsPerSession);
      p.cycle.inProgress = { n, newWords: fresh.map(w => w.word), answered: [] };
      ctx.save();
    }
    const newWords = p.cycle.inProgress.newWords.map(w => byWord.get(keyOf(w)) || { word: w });
    let i = 0;
    if (newWords.length) meet(); else recallIntro();

    function meet() {
      const w = newWords[i];
      let typedOk = 0;
      render(`${header(1, 2, 'Meet new words')}
        <p class="note">Word ${i + 1} of ${newWords.length}. Look, listen, then type it twice.</p>
        <div class="panel word-card">
          ${wordHtml(w.word, { tricky: w.tricky })}
          ${w.type ? `<span class="pill">${escapeHtml(w.type)}</span>` : ''}
          <p class="tip">${escapeHtml(w.tip || '')}</p>
          ${w.sentence ? `<p class="sentence">${escapeHtml(w.sentence)}</p>` : ''}
          <button type="button" data-hear>Hear it</button>
        </div>
        <form class="spell-form" data-form>
          <label class="field"><span data-label>Type it (1 of 2)</span>
            <input data-input autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
          </label>
          <button type="submit" class="primary">Enter</button>
        </form>
        <p class="msg" data-msg role="status"></p>`);
      wireExit();
      if (!records[keyOf(w.word)]) { records[keyOf(w.word)] = newRecord(w.word, n); ctx.save(); }
      $('[data-hear]').addEventListener('click', () => { sayWord(w); $('[data-input]').focus({ preventScroll: true }); });
      $('[data-form]').addEventListener('submit', e => {
        e.preventDefault();
        const input = $('[data-input]');
        if (!input.value.trim()) return;
        if (isCorrectSpelling(input.value, w.word)) {
          typedOk += 1;
          input.value = '';
          if (typedOk >= 2) {
            i += 1;
            if (i < newWords.length) meet(); else recallIntro();
            return;
          }
          $('[data-label]').textContent = 'Type it (2 of 2)';
          $('[data-msg]').textContent = 'Nice! One more time.';
        } else {
          $('[data-msg]').textContent = 'Almost! Look at the highlighted part and try again.';
          input.select();
        }
        input.focus({ preventScroll: true });
      });
      sayWord(w);
      $('[data-input]').focus({ preventScroll: true });
    }

    function recallIntro() {
      const answered = new Set(p.cycle.inProgress.answered);
      const due = duePracticeWords(records, n).filter(r => !answered.has(keyOf(r.word)));
      const fresh = newWords.map(w => records[keyOf(w.word)]).filter(r => r && !answered.has(keyOf(r.word)));
      const list = shuffle([...fresh, ...due.filter(r => !fresh.includes(r))]);
      if (!list.length) { finishPractice(); return; }
      render(`${header(2, 2, 'Remember and spell')}
        <p>You will hear ${list.length} word${list.length === 1 ? '' : 's'}, each in a sentence. Type each one from memory.
        The word stays hidden, so listen carefully. You can hear it again as often as you like.</p>
        <button type="button" class="primary" data-go>Start</button>`);
      wireExit();
      $('[data-go]').addEventListener('click', () => recall(list, 0));
      $('[data-go]').focus({ preventScroll: true });
    }

    function recall(list, k) {
      const rec = list[k];
      const w = info(rec);
      render(`${header(2, 2, 'Remember and spell')}
        <p class="note">Word ${k + 1} of ${list.length}</p>
        <div class="panel word-card">
          <p class="flash-word" data-flash></p>
          <button type="button" data-hear>Hear it again</button>
        </div>
        <form class="spell-form" data-form>
          <label class="field">Type the word
            <input data-input autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
          </label>
          <button type="submit" class="primary">Check</button>
        </form>
        <div data-feedback></div>`);
      wireExit();
      const hear = () => {
        if (!sayWord(w)) {
          const f = $('[data-flash]');
          f.textContent = w.word;
          setTimeout(() => { if (f.isConnected) f.textContent = ''; }, 3000);
        }
        $('[data-input]').focus({ preventScroll: true });
      };
      $('[data-hear]').addEventListener('click', hear);
      let done = false;
      $('[data-form]').addEventListener('submit', e => {
        e.preventDefault();
        if (done) return;
        const typed = $('[data-input]').value.trim();
        if (!typed) return;
        done = true;
        const ok = isCorrectSpelling(typed, w.word);
        applyPracticeResult(rec, ok, typed, n, today);
        p.cycle.inProgress.answered.push(keyOf(rec.word));
        if (ok) p.feathers += FEATHERS.rightFirstTry;
        ctx.save();
        const next = () => (k + 1 < list.length ? recall(list, k + 1) : finishPractice());
        const fb = $('[data-feedback]');
        $('[data-input]').disabled = true;
        if (ok) {
          fb.innerHTML = `<div class="panel good">
            <p class="praise">${escapeHtml(praiseFor(w))}</p>
            ${wordHtml(w.word, { tricky: w.tricky })}
            <div class="actions"><button type="button" class="primary" data-next>Next</button></div></div>`;
          fb.querySelector('[data-next]').addEventListener('click', next);
          fb.querySelector('[data-next]').focus({ preventScroll: true });
        } else {
          const fixLine = missMarks(w.word, typed).some(Boolean)
            ? 'Good try! Here is how it is spelled. The highlighted letters are the part to fix.'
            : 'Good try! You have all the right letters, plus an extra one. Here is how it is spelled.';
          fb.innerHTML = `<div class="panel gentle">
            <p>${fixLine}</p>
            ${wordHtml(w.word, { marks: missMarks(w.word, typed) })}
            <p class="note">You typed: <span class="typed"></span></p>
            ${w.tip ? `<p class="tip">${escapeHtml(w.tip)}</p>` : ''}
            <form class="spell-form" data-retype>
              <label class="field">Type it once more to lock it in
                <input data-input2 autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
              </label>
              <button type="submit" class="primary">Enter</button>
            </form>
            <p class="msg" data-msg2 role="status"></p></div>`;
          fb.querySelector('.typed').textContent = typed;
          const input2 = fb.querySelector('[data-input2]');
          fb.querySelector('[data-retype]').addEventListener('submit', ev => {
            ev.preventDefault();
            if (isCorrectSpelling(input2.value, w.word)) next();
            else { fb.querySelector('[data-msg2]').textContent = 'Check the highlighted letters and try once more.'; input2.select(); }
          });
          input2.focus({ preventScroll: true });
        }
        fb.scrollIntoView({ block: 'nearest' });
      });
      hear();
    }

    function finishPractice() {
      const position = positionOf(n);
      const answered = p.cycle.inProgress ? p.cycle.inProgress.answered.length : 0;
      completeSession(p, today);
      p.feathers += FEATHERS.session;
      ctx.save();
      const nextLine = position === 4
        ? 'Next time is check day: a short spelling check of your words.'
        : `Come back on another day for session ${position + 1}.`;
      render(`<h1>Session ${position} done. Well flown!</h1>
        <p class="praise">You practiced ${answered} word${answered === 1 ? '' : 's'} today and earned feathers for your field guide.</p>
        <p>${nextLine}</p>
        <div class="cards"><div class="stat card"><span class="label">Feathers</span><span class="value">${p.feathers}</span></div></div>
        <div class="actions"><button type="button" class="primary" data-home>Back to my page</button></div>`);
      $('[data-home]').addEventListener('click', ctx.onHome);
      $('[data-home]').focus({ preventScroll: true });
    }
  }

  /* ---------------- session 5 check ---------------- */

  function check() {
    const { cycleWords, older } = checkWords(records, n);
    const list = shuffle([...cycleWords, ...older]);
    const answers = [];
    render(`${header(1, 1, 'Check day')}
      <p>Time to show what you remember! You will hear ${list.length} word${list.length === 1 ? '' : 's'}.
      There are no hints today. Just do your best, and you will see how you did at the end.</p>
      <div class="actions"><button type="button" class="primary" data-go>Start the check</button></div>`);
    wireExit();
    if (!list.length) {
      $('[data-go]').textContent = 'Finish';
      $('[data-go]').addEventListener('click', () => finishCheck());
      return;
    }
    $('[data-go]').addEventListener('click', () => ask(0));
    $('[data-go]').focus({ preventScroll: true });

    function ask(k) {
      const rec = list[k];
      const w = info(rec);
      render(`${header(1, 1, 'Check day')}
        <p class="note">Word ${k + 1} of ${list.length}</p>
        <div class="panel word-card">
          <p class="flash-word" data-flash></p>
          <button type="button" data-hear>Hear it again</button>
        </div>
        <form class="spell-form" data-form>
          <label class="field">Type the word
            <input data-input autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
          </label>
          <button type="submit" class="primary">Next</button>
        </form>`);
      wireExit();
      const hear = () => {
        if (!sayWord(w)) {
          const f = $('[data-flash]');
          f.textContent = w.word;
          setTimeout(() => { if (f.isConnected) f.textContent = ''; }, 3000);
        }
        $('[data-input]').focus({ preventScroll: true });
      };
      $('[data-hear]').addEventListener('click', hear);
      $('[data-form]').addEventListener('submit', e => {
        e.preventDefault();
        const typed = $('[data-input]').value.trim();
        if (!typed) return;
        answers.push({ rec, typed, ok: isCorrectSpelling(typed, w.word) });
        if (k + 1 < list.length) ask(k + 1); else finishCheck();
      });
      hear();
    }

    function finishCheck() {
      for (const a of answers) applyCheckResult(a.rec, a.ok, a.typed, n, today);
      const right = answers.filter(a => a.ok).length;
      const total = answers.length;
      const score = total ? Math.round((right / total) * 100) : 100;
      const last = p.spelling.checks && p.spelling.checks.length ? p.spelling.checks[p.spelling.checks.length - 1] : null;
      p.spelling.checks = p.spelling.checks || [];
      p.spelling.checks.push({
        date: today, n, cycle: p.cycle.number, total, correct: right, score,
        missed: answers.filter(a => !a.ok).map(a => ({ word: a.rec.word, typed: a.typed })),
      });
      completeSession(p, today);
      p.feathers += FEATHERS.check;
      ctx.save();

      const missed = answers.filter(a => !a.ok);
      const better = last && score > last.score ? ` That beats your last check (${last.score}%)!` : '';
      render(`<h1>Check done. Cycle complete!</h1>
        <p class="praise">You spelled ${right} of ${total} words right: ${score}%.${better}</p>
        <p>Cycles finished: ${p.streak}. Your next cycle starts next time.</p>
        ${missed.length ? `<div class="panel gentle"><h2>Words to keep practicing</h2>
          <p class="note">These come back in your next sessions.</p><ul class="missed-list">${missed.map(a =>
            `<li>${wordHtml(info(a.rec).word, { marks: missMarks(info(a.rec).word, a.typed) })}</li>`).join('')}</ul></div>` : ''}
        <div class="panel backup-card">
          <h2>Save a backup</h2>
          <p>Check day is a good time to save your progress.</p>
          <div class="actions">
            <button type="button" class="primary" data-backup>Save backup file</button>
            <button type="button" data-home>Back to my page</button>
          </div>
          <p class="msg" data-bmsg role="status"></p>
        </div>`);
      $('[data-home]').addEventListener('click', ctx.onHome);
      $('[data-backup]').addEventListener('click', () => ctx.onBackup($('[data-bmsg]')));
      $('[data-backup]').focus({ preventScroll: true });
    }
  }

  if (isCheck(n)) check(); else practice();
}

function praiseFor(w) {
  if (w.tricky && w.tricky.trim().length > 0 && w.tricky !== w.word) {
    return `Yes! You got the tricky "${w.tricky}" in ${w.word} right.`;
  }
  return `Yes! ${w.word} is spelled perfectly.`;
}

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function escapeHtml(s) {
  return String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
}
