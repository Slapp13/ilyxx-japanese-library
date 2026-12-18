# Duolingo APK to browser reconstruction

Source APK: `com.duolingo` 6.106.5 (base APK SHA-256 `c26a0311d135e2d14e0275af9ae0a3dbcb211ad97693839273f6704132781acd`).

## Work completed

- REA/JADX package inventory: 78,092 classes, 17,951 resources, and 512 declared Android components.
- Resource-only Apktool decode of the APK. The decoded layouts expose the home stats toolbar, bottom navigation, learning path node, and lesson coach measurements.
- Browser shell with the course path directly below the home toolbar, a local course-picker drawer, five APK-aligned tabs (Learn, Friends, Leaderboards, Shop, Feed), APK-shaped social, league, shop, feed, and profile screens, node action popup, lesson flow, four exercise types, hearts with timed regeneration, XP, gems, streak, quests, daily reset, and browser-local progress.
- APK media extracted under `assets`: 299 Rive files, 453 audio files, 17 fonts, 106 PNG/WebP images (about 5.7 MB), and the APK course metadata `courses_and_languages.json`; the local picker stores the corresponding APK course IDs. Duolingo Sans, selected Duo and lesson-completion Rive files, APK Lottie coach animations at 153×233dp, APK vector result art (`duo_happy`/`duo_sad`), Lottie `duo_sad` feedback animation, and answer/lesson sound effects are wired into the UI.
- Vendored the `@rive-app/canvas` 2.60.0 runtime and its WASM files under `vendor/package` for local playback.
- Service worker caches the app shell and selected media, then stores other same-origin assets when first requested.
- Direct `file:///` bootstrap is supported; the JavaScript entrypoint parse error that caused a blank screen was corrected. The Lottie runtime and APK animation data are vendored locally so the coach does not require a network fetch.
- Full decoded APK import is present under `apk-assets/decoded-resources`: 18,102 files / 269,320,614 bytes, with the original `base.apk` under `apk-assets/source/base.apk` and a complete `APK_ASSET_MANIFEST.json`.
- Lesson feedback now uses one APK-style bottom panel, `right_answer`/`wrong_answer` SFX, Lottie success/sad coach states, APK result vectors, and an energy bottom sheet matching the decoded no-energy layout.
- Latest pass wires the APK's lesson-complete Rive animation and current `lessoncomplete_v6` sound into the result screen, uses the extracted 5/10-answer streak SFX, adds menu/word-tile press sounds, and gives listening exercises normal/slow playback controls based on `fragment_listen.xml`.
- Home screen follows the decoded resource dimensions: 86dp bottom navigation, 98×93dp progress ring, 70×65dp lesson node, and a 70×25dp stars row. The unit header, node action popup, and lesson coach follow the corresponding decoded APK containers. The lesson coach is 153×233dp and the progress indicator uses three 16dp segments. These are source-layout measurements; CSS pixel mapping can vary by device density.
- Graphify outputs are in `graphify-out/`: `graph.json` (3,912 nodes / 7,104 clustered edges), `graph.html`, and `GRAPH_REPORT.md` (284 communities; 107 shown, 177 thin communities omitted). Extraction began with 7,599 relation edges from 320 recognized files. It skipped 17,517 files with unsupported extensions, mostly APK resources/binaries; this is not a graph of all imported assets. Graph integrity check found no dangling endpoints or exact duplicate edges.
- `AI_HANDOFF.md` records project paths, graph details, status, limitations, and next steps for another agent.
- Finish pass (2026-12-18): home now surfaces hearts, daily quest card, and a practice CTA; quests/practice screens are reachable and use valid navigation; shop refill is disabled when full/insufficient gems; leaderboard is sorted locally and labels demo state; profile includes local reset; demo/server-backed limitations are shown in UI. `node --check game.js && node --check sw.js` passed. Service worker cache bumped to `v29`. Playwright browser smoke could not run in this environment (Chromium binary not installed).

## Fidelity status and audit

### Reused exactly from the APK

- The decoded APK tree and original base.apk are preserved under apk-assets.
- The app uses the extracted Duolingo Sans font, answer/button/streak/lesson audio files, coach and lesson-complete Rive/Lottie animations, and Duo result art.
- Lesson heart artwork and the English course flag are converted from APK vector paths and color values into browser SVGs.

### Browser approximation based on APK evidence

- Home path, node shapes, unit headers, lesson progress segments, feedback panel, popup transitions, and listening controls follow the decoded Android layouts and dimensions. These are CSS recreations, not pixel-identical Android renders.
- Sound selection follows APK asset names for normal/correct/wrong, 5/10 streak, perfect-lesson, and completion states. Exact Android timing and trigger rules remain unconfirmed.
- JavaScript and service-worker syntax pass node --check; no browser screenshot comparison has been run in this pass.

### Not 1:1 yet

- The APK contains course catalog metadata, but not the server-delivered language lesson bank. The six units and 30 sample prompts in the web app remain demo content.
- Friends, League, account/profile, purchases, cloud progress, and course enrollment are local/demo flows; Duolingo services are not connected.
- DEX behavior, native Android widgets, exact Rive state-machine triggers, and runtime screen measurements have not been translated or compared against a matching app screen. Imported Android-only resources do not execute in a browser without adapters.
- Because there is no matched reference capture for the same account, course, and app state, no whole screen or complete interaction can currently be certified pixel-perfect 1:1.


## 2026-12-18 pass (UI fidelity + server-domain evidence)
- Deep-searched/extracted Duolingo server domains from `apk-assets/source/base.apk` and saved evidence to `SERVER_DOMAINS.md` + `assets/duolingo_domains.json`.
- Verified public endpoints live: `https://www.duolingo.com/api/1/version_info` (200), `https://www.duolingo.com/2017-06-30/config` (200, saved as `assets/duolingo_config.json`).
- App now does a real public (no-auth) fetch to those endpoints at startup and shows status in Settings/Profile (`serverStatusLabel()`), with bundled snapshot fallback.
- UI pass toward APK dark mode (`values-night/colors.xml` juicy* tokens): dark theme default, theme toggle in Settings, dark surfaces for top bar/path/lesson/feedback/sheets/tabs.
- Verified: `node --check game.js` + `node --check sw.js` pass; Playwright+Edge smoke screenshots captured (`final-dark-*.png`, `final-settings*.png`), no page errors / no failed requests except favicon.
- Still not certifiable as full production 1:1: lesson content/accounts/progress/leaderboards/purchases are server-side/private; this build uses local demo lesson data (30 prompts) and local state.
