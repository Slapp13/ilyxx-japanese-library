# AI Handoff — Duolingo APK to Web

Updated: 2026-12-18

## Project locations

- Web reconstruction: `B:\REA-Workspace\Duolingo\web-game`
- Source APK: `B:\REA-Workspace\Duolingo\rea-private\base.apk`
- Decoded APK resources: `B:\REA-Workspace\Duolingo\rea-private\apktool-decoded-resources`
- Complete imported decode: `B:\REA-Workspace\Duolingo\web-game\apk-assets\decoded-resources`
- Original APK copy: `B:\REA-Workspace\Duolingo\web-game\apk-assets\source\base.apk`
- Current fidelity log: `B:\REA-Workspace\Duolingo\web-game\PORT_STATUS.md`
- Graphify graph: `B:\REA-Workspace\Duolingo\web-game\graphify-out\graph.json`

Source APK is Duolingo 6.106.5, package `com.duolingo`, SHA-256 `c26a0311d135e2d14e0275af9ae0a3dbcb211ad97693839273f6704132781acd`.

## Current implementation

The browser app is opened from `index.html`; main behavior is in `game.js`, layout overrides in `assets.css`, and offline shell/cache in `sw.js`.

Recent work wired APK assets into browser behavior:

- Duolingo Sans font, Duo/result Rive and Lottie animations, result art, course English flag SVG, and lesson heart SVGs.
- Correct/wrong sounds, normal/slow answer playback controls, button/menu sounds, streak 5/10 sounds, and lesson-completion sounds.
- Home path and lesson CSS use measured values from decoded Android layouts. These are browser recreations and have not been proven pixel-identical.

Syntax verification last run: `node --check game.js && node --check sw.js` — passed. No browser screenshot comparison or full test suite was run.

## Graphify

Graphify was run from the web-game folder with:

```text
graphify update . --no-cluster
```

Extraction found 3,912 nodes and 7,599 relation edges in 320 recognized source files. It saw 19,004 files and skipped 17,517 unsupported extensions. Then graphify cluster-only . --no-label generated a 3,912-node / 7,104-edge graph, graph.html, and GRAPH_REPORT.md with 284 communities (107 shown, 177 thin communities omitted). Graph diagnosis found no dangling endpoints or exact duplicate edges; 52 self-loops and 392 relation-variant groups are present. The graph does not represent most Android XML/resources or binary assets. Use graphify explain, graphify path, and graphify query with graphify-out/graph.json. After source changes run graphify update . --no-cluster, then graphify cluster-only . --no-label.

## Important fidelity limits

- The APK has course catalog metadata, but the language lesson bank is server-delivered and absent from this package. The web app still has six demo units and 30 sample prompts.
- Friends, league, account/profile, purchases, course enrollment, and cloud progress are local/demo flows.
- Native DEX logic, Android widgets, exact Rive state-machine triggers/timing, and matching runtime screen captures have not been ported or compared. Do not describe the whole app as 1:1 yet.
- User requested work without MuMu/emulator for now. Continue with static REA evidence and browser adapters unless they change that direction.

## Recommended next steps

1. Read `PORT_STATUS.md` and inspect `graphify-out\graph.json` before editing.
2. Keep using assets already copied under `assets\` and `apk-assets\decoded-resources`; avoid recopying the 269 MB decode.
3. Improve one screen/interaction at a time from corresponding decoded layouts, starting with path/menu/lesson result and exact SFX mapping.
4. Mark each item as exact asset reuse, layout approximation, or unavailable/server-backed in `PORT_STATUS.md`.
5. Do not replace missing server content with claims of authentic course data; preserve the explicit demo label/limitation.

## Server domains (APK-extracted, 2026-12-18 deepsearch)
Source: strings/domains extracted from decoded APK resources/classes (`classes*.dex`) of `com.duolingo` 6.106.5 (not a live traffic capture).

Global (.com):
- `https://android-api.duolingo.com` (observed path string: `/api/1/sync`)
- `https://android-api-cf.duolingo.com`
- `https://www.duolingo.com`
- `https://api.duolingo.com`
- `https://goals-api.duolingo.com`
- `https://duolingo-leaderboards-prod.duolingo.com`
- `https://duolingo-achievements-prod.duolingo.com`
- `https://stories.duolingo.com` / `https://stories-cdn.duolingo.com`
- `https://math-prod.duolingo.com` / `https://math-cdn.duolingo.com`
- `https://localization-duostrings.duolingo.com/duostrings/`
- `https://simg-ssl.duolingo.com` (images/avatars/assets)
- `https://metrics.duolingo.com/experiments`
- `https://tts-data.duolingo.com`
- `https://schools.duolingo.com/api/1` / `/api/2`
- `https://spam-control-api.duolingo.com`
- `https://invite.duolingo.com` / `https://drive-thru.duolingo.com` / `https://store.duolingo.com`

China (.cn):
- `https://android-api.duolingo.cn` (observed path string: `/api/1/sync`)
- `https://www.duolingo.cn`
- `https://goals-api.duolingo.cn` / goals-backend
- `https://duolingo-leaderboards-prod.duolingo.cn`
- `https://duolingo-achievements-prod.duolingo.cn`
- `https://stories.duolingo.cn` / `stories-static.duolingo.cn`
- `https://simg-ssl.duolingo.cn`, `https://data-static.duolingo.cn`, `https://tts-static.duolingo.cn`, `https://images-static.duolingo.cn`, `https://explanations-static.duolingo.cn`, `https://grade-static.duolingo.cn`, `https://alphabets-resources.duolingo.cn`
- `https://phone-verify.duolingo.cn` / `https://phone-verify-ext.duolingo.cn`
- `https://wechat-backend-api-prod.duolingo.cn`

Important fidelity boundary (still true): the real lesson/course bank is server-delivered (not in the APK). This local web port does not authenticate to Duolingo services and uses local demo lesson content; it cannot be certified as a full 1:1 runtime without matching account/server state and runtime capture.

