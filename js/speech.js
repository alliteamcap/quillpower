// Web Speech wrapper. Privacy: only voices with localService === true are used,
// because online voices send the spoken text to an outside server.

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

export function speechSupported() {
  return !!synth && typeof SpeechSynthesisUtterance !== 'undefined';
}

/** Resolves with all voices once the browser has loaded them. */
export function loadVoices() {
  if (!speechSupported()) return Promise.resolve([]);
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise(resolve => {
    const done = () => resolve(synth.getVoices());
    synth.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500); // some browsers never fire the event
  });
}

/** Local US English first, then other local English. Never an online voice. */
export function pickVoice(voices, preferredName) {
  const local = voices.filter(v => v.localService);
  if (preferredName) {
    const chosen = local.find(v => v.name === preferredName);
    if (chosen) return chosen;
  }
  return local.find(v => v.lang === 'en-US')
    || local.find(v => v.lang && v.lang.startsWith('en'))
    || null;
}

/** Speaks text; resolves when finished. Rate below 1 is easier for spelling. */
export function speak(text, { voice, rate = 0.85, pitch = 1 } = {}) {
  if (!speechSupported() || !voice || !voice.localService) return Promise.resolve(false);
  synth.cancel();
  return new Promise(resolve => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = rate;
    u.pitch = pitch;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    synth.speak(u);
  });
}

export function stopSpeaking() {
  if (speechSupported()) synth.cancel();
}
