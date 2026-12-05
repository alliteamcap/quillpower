# QuillPower

A bird-themed typing and spelling practice web app for two children (ages 8-12, US English, know the home row).
Plain HTML, CSS and JavaScript (ES modules). No build step: it runs as-is on GitHub Pages.

## Privacy rules (always follow)

The repo and the GitHub Pages site are **public**.

- Never put children's names, ages, school, photos or progress in the code, the repo, commit messages or test data.
- No analytics, trackers, ads, logins, CDNs or any outside requests. Fonts, images and data all come from this repo.
- Children's data is saved only in the browser (`localStorage`).
- Backup/export files are never committed (`.gitignore` blocks `QuillPower backup*`, `*backup*.json`, `*export*`).
- The parent PIN is only a kid-lock, not security. Never describe it as protecting data.
- Speech: use only voices with `localService === true`. Online voices (Chrome "Google ...", Edge "... Online (Natural)") send the text to a server.
- Commits use the GitHub noreply email, set in this repo's local git config.

## Conventions

- File names: no underscores or hyphens. Use one-word lowercase names for web files (e.g. `schedule.js`), spaces only in user-facing files like backups (e.g. `QuillPower backup Wren 2026 12 04.json`).
- ES modules (`<script type="module">`). Pure logic (scoring, schedule, spelling checks) lives in modules with no DOM access, so it can be tested.
- Positive feedback only. No harsh sounds, no red X marks, no "wrong!" text. Praise is specific ("12 words per minute, 3 more than last time").
- Readability defaults (dyslexia-friendly, applied everywhere): cream background (not pure white), dark gray-brown text (not pure black), sans-serif font, line height 1.5+, slightly wider letter and word spacing, left-aligned text, no italics, no ALL CAPS for words, no underlined text except links. Never use color alone to show an error: add a shape cue too.

## Running locally

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```
Open http://localhost:8000 (app), http://localhost:8000/tests/ (tests), http://localhost:8000/voicetest.html (voice check).
Opening the HTML files directly (file://) does not work, because browsers block modules and JSON there.
The server only listens on this laptop. The children use the GitHub Pages site.

## Structure

```
index.html           app (Phase 1: typing screen)
voicetest.html       reads 5 practice words aloud, lists local/online voices
serve.ps1            local test server (no install needed)
css/app.css          naturalist theme, readability defaults
css/keyboard.css     on-screen keyboard, finger colors
js/typing.js         pure scoring: keystrokes, WPM, accuracy, per-key stats
js/keyboard.js       on-screen keyboard: layout, finger map, highlight, fade
js/passages.js       Phase 1 practice text (home-row drills, bird sentences)
js/speech.js         Web Speech wrapper (local voices only)
js/typingview.js     reusable typing screen (passage, live stats, keyboard)
js/storage.js        localStorage store (memory fallback if blocked)
js/profiles.js       pure: create/validate profile, record typing, backup export/parse
js/spelling.js       pure: spelling check (ignores capitals), baseline word pick + level
js/path.js           keyboard path stages, baseline stage placement
js/avatars.js        SVG bird avatars (placeholders)
js/app.js            screens: picker, new player, baseline, home, typing practice
tests/index.html     browser test runner (open via the local server)
tests/*.test.js      typing, keyboard, profiles/storage, baseline tests
data/words.json      word bank (starter: 12 per level; Phase 3 grows to ~100 each)
images/birds/        bird images (later phases)
.nojekyll            GitHub Pages serves files as-is
```

## Data model (localStorage)

- `quillpower.index` = `{ schema, profileIds }`; `quillpower.profile.<id>` = one child's profile.
- Profile fields: `id, nickname, avatar, createdAt, accuracyTarget (90), level (1-3), wordsPerSession, keyboardStage,
  baseline, spelling.words, cycle {number, session, lastSessionDate, history}, streak, typing {history, keys, checks},
  feathers, birds, settings {voice, rate, keyboardFade, showSpeed, largeText, font, mute}, lastBackupAt`.
- Max 3 profiles (`MAX_PROFILES`): two children plus one tester. Older backups are filled with defaults (`withDefaults`).
- Backup file: `{ app: "QuillPower", type: "profile", schema, exportedAt, profile }`,
  named `QuillPower backup <nickname> YYYY MM DD.json`. Same id on restore = replace (after confirm).
- Saving a backup uses the save dialog (`showSaveFilePicker`, id `quillpowerbackups`, so Chrome/Edge reopen the last folder);
  browsers without it download to Downloads. On this laptop the parent's folder is `C:\ProjectsAI\QuillPower\QuillPower backups`,
  inside the project but git-ignored (`QuillPower backup*`). Never commit it; check `git status` before every commit.
- Each player picks their own voice and speed on the home screen ("My voice"), saved in `settings.voice` / `settings.rate`.
  Voice names differ per device; a missing voice falls back to the default local US English voice (with a note).
- Avatars (js/avatars.js, species-specific SVG): robin, blue jay, cardinal, great horned owl, puffin, peregrine falcon,
  emperor penguin, blue-footed booby. Unknown avatar ids fall back to robin.

## Baseline check rules

- 1-minute lowercase typing test (WPM hidden during it) + 12 spoken words (4 per level, mixed types). No right/wrong shown during it.
- Level: start at 1; each level passed at 75%+ in a row from level 1 moves up one, max 3.
- Keyboard stage: first letter row (home, top, bottom) under the accuracy target or with fewer than 8 hits; all three at target = Shift stage.
- No voice on the device: the word shows for 3 seconds instead.
- Backup reminder shown at the end of the baseline (and later after each session 5 check).

## Scoring definitions (js/typing.js)

- Typing is case-sensitive. (Spelling checks will ignore capitals.)
- Every printable keystroke counts. Backspace is not a keystroke and fixes the last character, but an error stays counted in accuracy.
- Accuracy = correct keystrokes / all keystrokes x 100 (100 when nothing typed yet).
- WPM = (characters currently correct / 5) / minutes. Timer starts at the first keystroke.
- Per key (keyed by the character that should have been typed): `hits`, `errors`, and average time for correct hits.
  Gaps over 3 seconds are ignored for speed (pauses, not slowness).

## Phases

1. **Setup + typing screen** (live errors, on-screen keyboard, WPM, accuracy, scoring tests). DONE.
2. **Profiles + storage**: profile picker, nickname + bird avatar, localStorage, export/import JSON per child, baseline check. DONE.
3. Spelling + schedule: words.json (3 levels, ~100 each), meet/recall steps with speech, review boxes, 5-session cycles.
4. Full practice session: keyboard path stages, sentence typing game, feathers, PIN parent page (words, CSV, charts), large text / dyslexia font / mute options.
5. Session 5 check + automatic next-cycle adjustments.
6. Field guide birds, rare and milestone birds, polish.

## Status

### Done
- Session 1 (2026-12-04): repo setup, CLAUDE.md, `.gitignore`, `serve.ps1`, `voicetest.html`, Phase 1 typing screen
  (passage + 1-minute test modes, live error marking, on-screen keyboard colored by finger with next-key highlight and fade setting,
  live WPM/accuracy/time, results with keys to practice), scoring tests in `tests/`.
  Repo public at github.com/alliteamcap/quillpower; GitHub Pages live at https://alliteamcap.github.io/quillpower/.
- Session 2 (2026-12-04): Phase 2. Profile picker (max 2), new player (nickname + 6 SVG bird avatars),
  baseline check (typing + spoken spelling, sets level and keyboard stage, backup reminder), home screen
  (cycle label, level, keyboard stage, best typing, feathers, backup, remove player), free typing practice saved per profile,
  backup download + restore from file, starter words.json (36 words). 46 tests passing.

### Next
- Phase 3: grow words.json to ~100 per level (every homophone with a sentence); meet + recall steps with speech;
  review boxes and per-word tracking; 5-session cycle rules (one session per day, session 5 at least a day after 4);
  enable "Start today's session".
- Remove player is not PIN-protected yet (Phase 4 parent PIN).
- Decide on bundling a readable font into `fonts/` (Atkinson Hyperlegible or Lexend, both OFL); ask before downloading.
- Dyslexia-friendly ideas waiting for approval: syllable chunks, pattern groups, letter-by-letter feedback on misses,
  read-aloud instructions, optional tinted background, extra-spacing setting.

### Open questions
- Are the Chromebooks personal or school-managed? (School-managed may block the site or wipe localStorage on sign-out.)
