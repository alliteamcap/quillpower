// QuillPower app: screens, profiles, baseline check, free typing practice.
import { createStore, defaultBackend } from './storage.js';
import {
  MAX_PROFILES, createProfile, validateNickname, needsBaseline, recordTyping, todayString,
  backupFileName, exportProfile, parseBackup, importAction,
} from './profiles.js';
import { AVATARS, birdSvg } from './avatars.js';
import { createTypingView, fmtTime } from './typingview.js';
import { homeRowDrill, birdPassage, testPassage } from './passages.js';
import { pickBaselineWords, levelFromBaseline, isCorrectSpelling, LEVEL_NAMES } from './spelling.js';
import { STAGES, stageFromBaseline } from './path.js';
import { loadVoices, pickVoice, speak, stopSpeaking } from './speech.js';
import { canStartSession, currentSession, positionOf, isCheck, masteredCount } from './schedule.js';
import { startSession } from './session.js';

const $ = id => document.getElementById(id);
const { backend, persistent } = defaultBackend();
const store = createStore(backend);
$('storageWarning').hidden = persistent;

let profiles = [];
let current = null;
let voices = [];
let wordsCache = null;

/* ---------- helpers ---------- */

function show(screen) {
  stopSpeaking();
  practiceView.stop();
  baselineView.stop();
  document.querySelectorAll('[data-screen]').forEach(s => { s.hidden = s.dataset.screen !== screen; });
  $('who').hidden = !current || screen === 'picker' || screen === 'create';
  if (current) {
    $('whoAvatar').innerHTML = birdSvg(current.avatar, { size: 32 });
    $('whoName').textContent = current.nickname;
  }
  window.scrollTo(0, 0);
}

function showStep(step) {
  document.querySelectorAll('[data-screen="baseline"] [data-step]').forEach(s => { s.hidden = s.dataset.step !== step; });
  window.scrollTo(0, 0);
}

function save() {
  try {
    store.saveProfile(current);
    return true;
  } catch {
    $('storageWarning').hidden = false;
    $('storageWarning').textContent = 'This browser is out of space for QuillPower. Save a backup file now.';
    return false;
  }
}

function cycleLabel(p) {
  return p.cycle.session === 5
    ? `Cycle ${p.cycle.number} · session 5 of 5: check day`
    : `Cycle ${p.cycle.number} · session ${p.cycle.session} of 5`;
}

function friendlyDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function download(name, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Chrome and Edge (also on Chromebooks) let us ask where to save, and they
// remember the last folder picked under this id. Other browsers download.
const BACKUP_PICKER_ID = 'quillpowerbackups';

async function saveBackup(msgEl) {
  const date = todayString();
  const name = backupFileName(current, date);
  const before = current.lastBackupAt;
  current.lastBackupAt = date;
  const text = exportProfile(current, date);
  if (window.showSaveFilePicker) {
    try {
      const handle = await window.showSaveFilePicker({
        id: BACKUP_PICKER_ID,
        suggestedName: name,
        startIn: 'documents',
        types: [{ description: 'QuillPower backup', accept: { 'application/json': ['.json'] } }],
      });
      const w = await handle.createWritable();
      await w.write(text);
      await w.close();
      save();
      msgEl.textContent = `Backup saved as "${handle.name}".`;
    } catch (err) {
      current.lastBackupAt = before;
      msgEl.textContent = err && err.name === 'AbortError'
        ? 'Backup not saved. You can try again any time.'
        : 'The backup could not be saved. Try again, or try another folder.';
    }
    return;
  }
  save();
  download(name, text);
  msgEl.textContent = `Backup saved to your Downloads folder as "${name}".`;
}

async function loadWords() {
  if (!wordsCache) {
    const res = await fetch('data/words.json');
    wordsCache = (await res.json()).words;
  }
  return wordsCache;
}

function card(label, value, note = '') {
  const d = document.createElement('div');
  d.className = 'stat card';
  d.innerHTML = '<span class="label"></span><span class="value"></span><span class="card-note"></span>';
  d.querySelector('.label').textContent = label;
  d.querySelector('.value').textContent = value;
  d.querySelector('.card-note').textContent = note;
  return d;
}

/* ---------- picker ---------- */

function renderPicker() {
  profiles = store.loadProfiles();
  const grid = $('profileGrid');
  grid.innerHTML = '';
  for (const p of profiles) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'profile-card';
    b.innerHTML = `${birdSvg(p.avatar, { size: 88 })}<span class="pc-name"></span><span class="pc-sub"></span>`;
    b.querySelector('.pc-name').textContent = p.nickname;
    b.querySelector('.pc-sub').textContent = needsBaseline(p) ? 'Ready to start' : cycleLabel(p);
    b.addEventListener('click', () => openProfile(p.id));
    grid.appendChild(b);
  }
  if (profiles.length < MAX_PROFILES) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'profile-card add';
    add.innerHTML = '<span class="plus" aria-hidden="true">+</span><span class="pc-name">New player</span>';
    add.addEventListener('click', openCreate);
    grid.appendChild(add);
  }
  current = null;
  show('picker');
}

function openProfile(id) {
  current = store.loadProfile(id);
  if (!current) { renderPicker(); return; }
  if (needsBaseline(current)) startBaseline();
  else renderHome();
}

$('restoreFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const msg = $('restoreMsg');
  const r = parseBackup(await file.text());
  if (!r.ok) { msg.textContent = r.message; return; }
  const action = importAction(store.loadProfiles(), r.profile);
  if (action === 'full') {
    msg.textContent = `There are already ${MAX_PROFILES} players here. Remove one first to restore this backup.`;
    return;
  }
  if (action === 'replace' && !confirm(`Replace ${r.profile.nickname}'s progress on this device with the backup?`)) return;
  if (!AVATARS.some(a => a.id === r.profile.avatar)) r.profile.avatar = AVATARS[0].id;
  try {
    store.saveProfile(r.profile);
  } catch {
    msg.textContent = 'This browser has no room to save the backup.';
    return;
  }
  renderPicker();
  $('restoreMsg').textContent = `Restored ${r.profile.nickname}.`;
});

/* ---------- create ---------- */

function openCreate() {
  $('nickname').value = '';
  $('createMsg').textContent = '';
  const grid = $('avatarGrid');
  grid.querySelectorAll('label').forEach(l => l.remove());
  AVATARS.forEach((a, i) => {
    const label = document.createElement('label');
    label.className = 'avatar-choice';
    label.innerHTML = `<input type="radio" name="avatar" value="${a.id}" ${i === 0 ? 'checked' : ''}>${birdSvg(a.id, { size: 72 })}<span></span>`;
    label.querySelector('span').textContent = a.name;
    grid.appendChild(label);
  });
  show('create');
  $('nickname').focus();
}

$('createForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = validateNickname($('nickname').value);
  if (!v.ok) { $('createMsg').textContent = v.message; return; }
  if (store.loadProfiles().some(p => p.nickname.toLowerCase() === v.name.toLowerCase())) {
    $('createMsg').textContent = 'That nickname is taken here. Try another one.';
    return;
  }
  const avatar = document.querySelector('input[name="avatar"]:checked').value;
  current = createProfile({ nickname: v.name, avatar });
  if (!save()) return;
  startBaseline();
});

document.querySelectorAll('[data-go="picker"]').forEach(b => b.addEventListener('click', renderPicker));
$('btnSwitch').addEventListener('click', renderPicker);

/* ---------- baseline check ---------- */

const baseline = { typing: null, words: [], index: 0, answers: [] };

const baselineView = createTypingView($('baselineTyping'), {
  showSpeed: false,
  onFinish(summary) {
    baseline.typing = summary;
    $('noVoiceNote').hidden = !!voiceForCurrent();
    showStep('spellintro');
    $('btnSpellStart').focus();
  },
});

function voiceForCurrent() {
  return current ? pickVoice(voices, current.settings.voice) : null;
}

async function startBaseline() {
  baseline.typing = null;
  baseline.answers = [];
  baseline.index = 0;
  baseline.words = pickBaselineWords(await loadWords());
  show('baseline');
  showStep('intro');
  $('btnBaselineStart').focus();
}

$('btnBaselineStart').addEventListener('click', () => {
  showStep('typing');
  baselineView.setKeyboardFade(current.settings.keyboardFade);
  baselineView.start(testPassage({ capitals: false }), {
    limitMs: 60000,
    hint: 'Start typing when you are ready. The clock starts with your first key and runs for one minute.',
  });
});

$('btnSpellStart').addEventListener('click', () => {
  showStep('spelling');
  presentWord();
});

function sayCurrentWord() {
  const w = baseline.words[baseline.index];
  const voice = voiceForCurrent();
  const flash = $('flashWord');
  if (voice) {
    flash.textContent = '';
    speak(`${w.word}. ${w.sentence} ${w.word}.`, { voice, rate: current.settings.rate });
  } else {
    flash.textContent = w.word;
    setTimeout(() => { if (flash.textContent === w.word) flash.textContent = ''; }, 3000);
  }
}

function presentWord() {
  $('spellProgress').textContent = `Word ${baseline.index + 1} of ${baseline.words.length}`;
  $('spellInput').value = '';
  $('spellInput').focus();
  sayCurrentWord();
}

$('btnHear').addEventListener('click', () => { sayCurrentWord(); $('spellInput').focus(); });

$('spellForm').addEventListener('submit', e => {
  e.preventDefault();
  const typed = $('spellInput').value;
  if (!typed.trim()) { $('spellInput').focus(); return; }
  const w = baseline.words[baseline.index];
  baseline.answers.push({ word: w.word, level: w.level, typed: typed.trim(), correct: isCorrectSpelling(typed, w.word) });
  baseline.index += 1;
  if (baseline.index < baseline.words.length) presentWord();
  else finishBaseline();
});

function finishBaseline() {
  stopSpeaking();
  const date = todayString();
  const scores = [1, 2, 3].map(level => {
    const a = baseline.answers.filter(x => x.level === level);
    return { level, correct: a.filter(x => x.correct).length, total: a.length };
  });
  const level = levelFromBaseline(scores);
  const t = baseline.typing;
  const stage = stageFromBaseline(t.keys, current.accuracyTarget);

  current.level = level;
  current.keyboardStage = stage;
  current.baseline = {
    date, level, stage, levelScores: scores,
    wpm: Math.round(t.wpm * 10) / 10,
    accuracy: Math.round(t.accuracy * 10) / 10,
    words: baseline.answers,
  };
  recordTyping(current, t, { kind: 'baseline', date });
  current.typing.checks.push({ date, kind: 'baseline', wpm: current.baseline.wpm, accuracy: current.baseline.accuracy });
  save();

  const right = baseline.answers.filter(a => a.correct).length;
  const spellLine = right >= baseline.answers.length / 2
    ? `spelled ${right} of ${baseline.answers.length} words right`
    : `worked through all ${baseline.answers.length} spelling words`;
  $('baselinePraise').textContent =
    `You typed ${Math.round(t.wpm)} words per minute and ${spellLine}. That gives us a great starting point.`;
  const cards = $('baselineCards');
  cards.innerHTML = '';
  cards.append(
    card('Spelling level', `Level ${level}`, LEVEL_NAMES[level]),
    card('Keyboard path', STAGES[stage].name, 'Your first key lesson'),
    card('Typing', `${Math.round(t.wpm)} WPM`, `${Math.round(t.accuracy)}% accuracy`),
  );
  $('baselineBackupMsg').textContent = '';
  showStep('done');
  $('btnBaselineBackup').focus();
}

$('btnBaselineBackup').addEventListener('click', () => saveBackup($('baselineBackupMsg')));
$('btnBaselineHome').addEventListener('click', renderHome);

/* ---------- home ---------- */

function renderHome() {
  show('home');
  $('homeAvatar').innerHTML = birdSvg(current.avatar, { size: 96 });
  $('homeHello').textContent = `Hi, ${current.nickname}!`;
  $('homeCycle').textContent = cycleLabel(current);
  const best = current.typing.history.reduce((m, h) => (h.accuracy >= current.accuracyTarget && h.wpm > m ? h.wpm : m), 0);
  const cards = $('homeCards');
  cards.innerHTML = '';
  cards.append(
    card('Spelling level', `Level ${current.level}`, LEVEL_NAMES[current.level]),
    card('Keyboard path', STAGES[current.keyboardStage].name, `Stage ${current.keyboardStage + 1} of ${STAGES.length}`),
    card('Best typing', best ? `${Math.round(best)} WPM` : '–', `at ${current.accuracyTarget}%+ accuracy`),
    card('Words mastered', String(masteredCount(current.spelling.words)), `${Object.keys(current.spelling.words).length} words met so far`),
    card('Feathers', String(current.feathers), `Cycles finished: ${current.streak}`),
  );
  const status = canStartSession(current, todayString());
  const n = currentSession(current);
  $('btnSession').disabled = !status.ok;
  $('btnSession').textContent = isCheck(n) ? 'Start check day' : `Start session ${positionOf(n)}`;
  $('homeSessionNote').textContent = status.ok
    ? (isCheck(n) ? 'Check day: a spelling check of the words from this cycle.' : 'About 5 minutes: meet new words, then spell them from memory.')
    : 'You finished a session today. Great work! The next one is ready tomorrow.';
  renderVoicePicker();
  $('homeBackupInfo').textContent = current.lastBackupAt
    ? `Last backup: ${friendlyDate(current.lastBackupAt)}.`
    : 'No backup saved yet.';
  $('homeMsg').textContent = '';
}

$('btnBackup').addEventListener('click', async () => {
  await saveBackup($('homeMsg'));
  if (current.lastBackupAt) $('homeBackupInfo').textContent = `Last backup: ${friendlyDate(current.lastBackupAt)}.`;
});

/* Each player picks their own voice and speed. Voice names differ between
   devices, so a saved voice that is missing here falls back to the default. */
async function renderVoicePicker() {
  if (!voices.length) voices = await loadVoices();
  const sel = $('homeVoice');
  const local = voices.filter(v => v.localService && v.lang && v.lang.startsWith('en'));
  sel.innerHTML = '';
  for (const v of local) {
    const opt = document.createElement('option');
    opt.value = v.name;
    opt.textContent = v.name.replace(/^Microsoft /, '').replace(/ - English.*$/, '') + ` (${v.lang})`;
    sel.appendChild(opt);
  }
  const chosen = voiceForCurrent();
  if (chosen) sel.value = chosen.name;
  sel.disabled = !local.length;
  $('btnTryVoice').disabled = !local.length;
  $('homeRate').value = String(current.settings.rate);
  $('homeRateValue').textContent = rateLabel(current.settings.rate);
  $('voiceMsg').textContent = local.length ? '' : 'This device has no voice for reading words aloud.';
  if (current.settings.voice && chosen && chosen.name !== current.settings.voice) {
    $('voiceMsg').textContent = `Your usual voice is not on this device, so ${chosen.name.replace(/^Microsoft /, '').replace(/ - English.*$/, '')} is used here.`;
  }
}

function rateLabel(r) {
  return r < 0.8 ? 'slow' : r <= 0.95 ? 'gentle' : r <= 1.05 ? 'normal' : 'quick';
}

function tryVoice() {
  const voice = voiceForCurrent();
  if (voice) speak(`Hi ${current.nickname}. Let's spell the word beautiful.`, { voice, rate: current.settings.rate });
}

$('homeVoice').addEventListener('change', e => {
  current.settings.voice = e.target.value;
  save();
  $('voiceMsg').textContent = '';
  tryVoice();
});
$('homeRate').addEventListener('input', e => {
  current.settings.rate = Number(e.target.value);
  $('homeRateValue').textContent = rateLabel(current.settings.rate);
});
$('homeRate').addEventListener('change', () => { save(); tryVoice(); });
$('btnTryVoice').addEventListener('click', tryVoice);

$('btnRemove').addEventListener('click', () => {
  const name = current.nickname;
  if (!confirm(`Remove ${name} from this device? All of ${name}'s progress here will be deleted.\n\nSave a backup first if you might want it later.`)) return;
  if (!confirm(`Are you sure? This cannot be undone.`)) return;
  store.deleteProfile(current.id);
  renderPicker();
});

/* ---------- today's session ---------- */

$('btnSession').addEventListener('click', async () => {
  if (!canStartSession(current, todayString()).ok) return;
  const bank = await loadWords();
  if (!voices.length) voices = await loadVoices();
  show('session');
  startSession({
    root: $('sessionRoot'),
    profile: current,
    save,
    bank,
    canSpeak: () => !!voiceForCurrent(),
    speak: text => speak(text, { voice: voiceForCurrent(), rate: current.settings.rate }),
    onHome: renderHome,
    onBackup: msgEl => saveBackup(msgEl),
  });
});

/* ---------- free typing practice ---------- */

let mode = 'home';
let lastPractice = null;

const practiceView = createTypingView($('practiceTyping'), {
  onFinish(summary) {
    recordTyping(current, summary, { kind: 'practice' });
    save();
    showPracticeResults(summary);
  },
});

function practiceTarget() {
  const capitals = $('optCapitals').checked;
  if (mode === 'home') return homeRowDrill(14);
  if (mode === 'birds') return birdPassage({ sentences: 2, capitals });
  return testPassage({ capitals });
}

function startPractice(target = practiceTarget()) {
  $('results').hidden = true;
  practiceView.start(target, { limitMs: mode === 'test' ? 60000 : null });
}

$('btnPractice').addEventListener('click', () => {
  show('practice');
  $('optSpeed').checked = current.settings.showSpeed;
  $('optKeyboard').value = String(current.settings.keyboardFade);
  practiceView.setShowSpeed(current.settings.showSpeed);
  practiceView.setKeyboardFade(current.settings.keyboardFade);
  lastPractice = null;
  startPractice();
});
$('btnPracticeBack').addEventListener('click', renderHome);

document.querySelectorAll('[data-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    mode = btn.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    btn.blur();
    startPractice();
  });
});

$('optCapitals').addEventListener('change', () => { if (mode !== 'home') startPractice(); else practiceView.focus(); });
$('optSpeed').addEventListener('change', e => {
  current.settings.showSpeed = e.target.checked;
  save();
  practiceView.setShowSpeed(e.target.checked);
  practiceView.focus();
});
$('optKeyboard').addEventListener('change', e => {
  const v = e.target.value;
  current.settings.keyboardFade = v === 'hide' ? 'hide' : Number(v);
  save();
  practiceView.setKeyboardFade(current.settings.keyboardFade);
  practiceView.focus();
});
$('btnNew').addEventListener('click', () => startPractice());
$('btnAgain').addEventListener('click', () => startPractice(practiceView.target));

function praiseFor(s) {
  const acc = Math.round(s.accuracy);
  const speed = Math.round(s.wpm);
  const lines = [];
  if (acc >= 98) lines.push(`Sharp as a hawk: ${acc}% accuracy!`);
  else if (acc >= 90) lines.push(`Steady flying: ${acc}% of your keys were right.`);
  else if (acc >= 75) lines.push(`You kept going to the end, with ${s.correctChars} letters typed correctly.`);
  else lines.push(`You finished! ${s.correctChars} letters typed correctly. Slow and careful will lift your accuracy.`);
  if (lastPractice) {
    if (current.settings.showSpeed && speed > Math.round(lastPractice.wpm)) {
      lines.push(`That is ${speed - Math.round(lastPractice.wpm)} words per minute faster than your last try.`);
    } else if (acc > Math.round(lastPractice.accuracy)) {
      lines.push(`Your accuracy went up ${acc - Math.round(lastPractice.accuracy)} points since your last try.`);
    }
  }
  return lines.join(' ');
}

function showPracticeResults(s) {
  $('praise').textContent = praiseFor(s);
  const big = $('resultStats');
  big.innerHTML = '';
  if (current.settings.showSpeed) big.append(card('Words per minute', String(Math.round(s.wpm))));
  big.append(card('Accuracy', `${Math.round(s.accuracy)}%`), card('Time', fmtTime(s.ms)));
  const pk = $('practiceKeys');
  pk.innerHTML = '';
  if (s.weakKeys.length) {
    pk.append('Keys to give extra care next time: ');
    for (const k of s.weakKeys) {
      const span = document.createElement('span');
      span.className = 'k';
      span.textContent = k === ' ' ? 'space' : k;
      pk.appendChild(span);
    }
  } else {
    pk.textContent = 'Every key was right the first time. Wonderful!';
  }
  $('results').hidden = false;
  lastPractice = s;
  $('btnNew').focus();
}

/* ---------- start ---------- */

loadVoices().then(v => { voices = v; });
renderPicker();
