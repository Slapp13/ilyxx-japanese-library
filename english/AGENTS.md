# Agent continuation notes

Before changing this project, read `AI_HANDOFF.md` and `PORT_STATUS.md`.

- Project: Duolingo 6.106.5 browser reconstruction; web app entry: `index.html`; logic: `game.js`; styles: `assets.css`; service worker: `sw.js`.
- Do not call the current port fully 1:1. Keep the missing remote course data and local/demo account flows explicit.
- Reuse the extracted APK assets already in `assets/` and `apk-assets/`; do not recopy the 269 MB decoded tree.
- Graphify output is under `graphify-out/`; see `AI_HANDOFF.md` for commands, graph coverage, and diagnostics.
- User asked to continue without MuMu/emulator for now.
