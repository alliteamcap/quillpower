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
js/schedule.js       pure: 5-session cycles, day rules, review boxes, what to practice/check, new word picking
js/session.js        session screens: meet + recall (sessions 1-4), spelling check (session 5)
js/app.js            screens: picker, new player, baseline, home, session, typing practice
tests/index.html     browser test runner (open via the local server)
tests/*.test.js      typing, keyboard, profiles/storage, baseline, schedule, word bank tests
data/words.json      word bank: ~100 per level; fields word, level, type, tricky, sentence, tip
images/birds/        bird images (later phases)
.nojekyll            GitHub Pages serves files as-is
```

## Data model (localStorage)

- `quillpower.index` = `{ schema, profileIds }`; `quillpower.profile.<id>` = one child's profile.
- Profile fields: `id, nickname, avatar, createdAt, accuracyTarget (90), level (1-3), wordsPerSession, keyboardStage,
  baseline, spelling {words, checks}, cycle {number, session, lastSessionDate, history, inProgress}, streak, typing {history, keys, checks},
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

## Cycles and review boxes (js/schedule.js)

- Sessions are counted, not days. Absolute session n; position 1-5 in the cycle; position 5 = check.
- One session per day per child (`lastSessionDate`), which also keeps session 5 at least a day after session 4.
  A cycle that runs past 7 days still ends with the check. Streak = finished cycles (days off never break it).
- `cycle.inProgress = { n, newWords, answered }` lets a child stop and resume the same session with the same new words.
- Word record (`spelling.words[lowercase word]`): `word, source, box, nextReview, metSession, tries, correct, wrong[], lastSeen, mastered, carry`.
- Boxes: 0 every session, 1 every other session, 2 at the check, 3 two cycles later, 4 four cycles later, 5 mastered.
  Practice correct: box +1 (max 2); box 1 -> review in n+2; box 2 -> this cycle's check (from sessions 1-3) or the next (session 4).
  Check correct: box = max(box, 2) + 1 (box 3 -> +10 sessions, box 4 -> +20, box 5 mastered with date). Any miss -> box 0, next session.
- Practice recall = today's new words + due words (boxes 0-1, up to 6). Check = words met in sessions 1-3 + last cycle's
  session 4 + up to 5 older words due at a check (boxes 2-4).
- New words: `wordsPerSession` (3) at the child's level, mixing types; falls through to the next level when a level runs out.
  `priority` list is ready for the school list (Phase 4).
- Feathers: +1 per word right first try, +2 per practice session, +5 per check.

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
3. **Spelling + schedule**: words.json (3 levels, ~100 each), meet/recall steps with speech, review boxes, 5-session cycles. DONE
   (plus a basic session 5 spelling check so cycles can finish).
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

- Session 3 (2026-12-05): avatars redrawn as species SVGs (+ falcon, penguin, blue-footed booby; goldfinch removed),
  3 players allowed (two children + tester), backup save dialog remembering the folder, per-player voice and speed.
  Phase 3: words.json with 299 words (101/98/100), schedule.js (cycles, day rules, boxes), session.js (meet: see, hear,
  tricky part highlighted, type twice; recall: hidden word spoken in a sentence, miss shows letters to fix and a retype;
  basic check day with results and backup reminder), home shows session N of 5 / check day, words mastered, feathers.
  Full cycle tested end to end in the browser. 63 tests passing.

### Next
- Phase 4: add session step 1 (posture + key lesson on the keyboard path, stage unlock at target 2 sessions in a row,
  weak-key drills) and step 4 (3-minute sentence typing game from the cycle's words) and step 5 (reward); 12-15 minute timer
  ending on a success; PIN parent page (add/paste words per child, this week's school list as `priority`, CSV import/export,
  progress charts); large text, dyslexia font and mute options.
- Phase 5: add the two 1-minute typing tests to check day and the next-cycle adjustments (words per session, level, carry-overs,
  hide WPM / weak-key drills, speed game).
- Remove player is not PIN-protected yet (Phase 4 parent PIN).
- Decide on bundling a readable font into `fonts/` (Atkinson Hyperlegible or Lexend, both OFL); ask before downloading.
- Dyslexia-friendly ideas waiting for approval: syllable chunks, pattern groups, letter-by-letter feedback on misses,
  read-aloud instructions, optional tinted background, extra-spacing setting.

### Open questions
- Are the Chromebooks personal or school-managed? (School-managed may block the site or wipe localStorage on sign-out.)
