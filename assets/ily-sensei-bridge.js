(function () {
  "use strict";

  var Core = window.IlySenseiCore;
  var LS_PENDING_CONTEXT = (Core && Core.LS_KEYS.PENDING_CONTEXT) || "ily_sensei_pending_context_v1";
  var LS_CHATS = (Core && Core.LS_KEYS.CHATS) || "ily_sensei_chats_v1";
  var LS_ACTIVE_CHAT = (Core && Core.LS_KEYS.ACTIVE_CHAT) || "ily_sensei_active_chat_v1";
  var LS_UI_PREFS = (Core && Core.LS_KEYS.UI_PREFS) || "ily_sensei_ui_prefs_v1";

  var scriptEl = document.currentScript;
  var baseAttr = (scriptEl && scriptEl.getAttribute("data-sensei-base")) || "../ily-sensei/";
  var SCRIPT_DIR = (scriptEl && scriptEl.src) ? scriptEl.src.replace(/[^/?#]+(?:[?#].*)?$/, "") : "../assets/";
  var AVATAR_URL = SCRIPT_DIR + "images/creator.webp?v=20261209f";
  var SENSEI_URL = window.location.protocol === "file:"
    ? (baseAttr.endsWith("/") ? baseAttr + "index.html" : baseAttr)
    : baseAttr;

  var isMori = Boolean(document.getElementById("book-content") || document.querySelector(".top-navbar"));
  var isTango = Boolean(document.getElementById("app-content") || document.querySelector(".topbar"));

  function injectStyles() {
    if (document.getElementById("ily-sensei-bridge-styles")) return;
    var style = document.createElement("style");
    style.id = "ily-sensei-bridge-styles";
    style.textContent = [
      /* Scoped tokens synced across Light / Paper / Sepia / Dark */
      "#sensei-fab, #sensei-popup-modal {",
      "  --sp-bg: #FAF8F5;",
      "  --sp-surface: #FFFFFF;",
      "  --sp-subtle: #F2EFE9;",
      "  --sp-ink: #141417;",
      "  --sp-ink-sec: #464652;",
      "  --sp-ink-muted: #686878;",
      "  --sp-border: #E4E0D7;",
      "  --sp-border-strong: #CCC6B8;",
      "  --sp-mori: #15803D;",
      "  --sp-mori-hover: #166534;",
      "  --sp-mori-soft: #DCFCE7;",
      "  --sp-mori-soft-ink: #14532D;",
      "  --sp-cyan: #0891B2;",
      "  --sp-glow: 0 0 0 1px rgba(21,128,61,0.34), 0 0 18px -4px rgba(8,145,178,0.22);",
      "  --sp-danger: #B91C1C;",
      "  --sp-danger-soft: #FEE2E2;",
      "  --sp-danger-border: #EF4444;",
      "  --sp-code-bg: #F3F0EA;",
      "  --sp-code-border: #DFDBD0;",
      "  --sp-hl-kw: #9D174D; --sp-hl-str: #166534; --sp-hl-num: #B45309; --sp-hl-cmt: #71717A; --sp-hl-fn: #1D4ED8; --sp-hl-tag: #BE185D; --sp-hl-attr: #0F766E;",
      "  --sp-shadow: 0 18px 44px -12px rgba(15, 23, 42, 0.28);",
      "  font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;",
      "}",
      "[data-theme='paper'] #sensei-fab, [data-theme='paper'] #sensei-popup-modal,",
      "[data-theme='sepia'] #sensei-fab, [data-theme='sepia'] #sensei-popup-modal {",
      "  --sp-bg: #F3EDE0; --sp-surface: #FCF9F2; --sp-subtle: #EBE2D0;",
      "  --sp-ink: #1F1C18; --sp-ink-sec: #4B4339; --sp-ink-muted: #706658;",
      "  --sp-border: #DDD2BD; --sp-border-strong: #C6B79E;",
      "  --sp-mori: #166534; --sp-mori-hover: #14532D; --sp-mori-soft: #DCEFD8; --sp-mori-soft-ink: #14532D;",
      "  --sp-code-bg: #EFE7D6; --sp-code-border: #D5C8B0;",
      "  --sp-hl-kw: #831843; --sp-hl-str: #14532D; --sp-hl-num: #92400E; --sp-hl-cmt: #706658; --sp-hl-fn: #1E40AF; --sp-hl-tag: #9D174D; --sp-hl-attr: #115E59;",
      "}",
      "[data-theme='dark'] #sensei-fab, [data-theme='dark'] #sensei-popup-modal {",
      "  --sp-bg: #0E1014; --sp-surface: #161920; --sp-subtle: #1D212A;",
      "  --sp-ink: #F3F4F6; --sp-ink-sec: #CBD5E1; --sp-ink-muted: #94A3B8;",
      "  --sp-border: #262B37; --sp-border-strong: #383F50;",
      "  --sp-mori: #22C55E; --sp-mori-hover: #16A34A; --sp-mori-soft: rgba(34, 197, 94, 0.16); --sp-mori-soft-ink: #86EFAC;",
      "  --sp-cyan: #2DD4BF; --sp-glow: 0 0 0 1px rgba(45,212,191,0.32), 0 0 22px -4px rgba(34,197,94,0.24);",
      "  --sp-danger: #F87171; --sp-danger-soft: rgba(239, 68, 68, 0.16); --sp-danger-border: rgba(248, 113, 113, 0.45);",
      "  --sp-code-bg: #12151C; --sp-code-border: #2B3140;",
      "  --sp-hl-kw: #F472B6; --sp-hl-str: #86EFAC; --sp-hl-num: #FBBF24; --sp-hl-cmt: #94A3B8; --sp-hl-fn: #93C5FD; --sp-hl-tag: #FDA4AF; --sp-hl-attr: #5EEAD4;",
      "  --sp-shadow: 0 22px 54px -12px rgba(0, 0, 0, 0.65);",
      "}",
      /* Inline Book Triggers */
      ".sensei-trigger {",
      "  display: inline-flex; align-items: center; gap: 5px;",
      "  font-family: inherit; font-size: 0.76rem; font-weight: 700; line-height: 1.2;",
      "  text-decoration: none; cursor: pointer; border-radius: 6px;",
      "  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;",
      "  user-select: none;",
      "}",
      ".sensei-grammar-btn {",
      "  padding: 4px 9px; background: rgba(255, 255, 255, 0.16); color: #FFFFFF;",
      "  border: 1px solid rgba(255, 255, 255, 0.36); margin-left: 8px; flex-shrink: 0;",
      "}",
      ".sensei-grammar-btn:hover { background: rgba(255, 255, 255, 0.28); color: #FFFFFF; }",
      ".sensei-block-bar { display: flex; justify-content: flex-end; margin-top: 8px; }",
      ".sensei-inline-btn {",
      "  padding: 4px 10px; background: var(--surface, #FFFFFF);",
      "  color: var(--primary, var(--accent, #15803D)); border: 1px solid var(--border-strong, #CBD5E1);",
      "}",
      ".sensei-inline-btn:hover {",
      "  background: var(--primary-soft, var(--accent-soft, #DCFCE7));",
      "  border-color: var(--primary, var(--accent, #15803D));",
      "}",
      ".sensei-tango-btn { color: var(--accent, #BE185D); }",
      ".sensei-tango-btn:hover { background: var(--accent-soft, rgba(190, 24, 93, 0.12)); border-color: var(--accent, #BE185D); }",
      ".sensei-bonus-head { display: flex; justify-content: flex-end; margin-bottom: 6px; }",
      /* Floating Trigger Button */
      "#sensei-fab {",
      "  position: fixed; right: 20px; bottom: 20px; z-index: 80;",
      "  display: inline-flex; align-items: center; gap: 8px;",
      "  padding: 9px 14px 9px 10px; border-radius: 999px;",
      "  background: var(--sp-surface); color: var(--sp-ink);",
      "  border: 1px solid var(--sp-border-strong); box-shadow: var(--sp-shadow);",
      "  font-size: 0.84rem; font-weight: 700; cursor: pointer;",
      "  transition: transform 0.16s ease, border-color 0.16s ease, bottom 0.2s ease;",
      "}",
      "#sensei-fab:hover { border-color: var(--sp-mori); box-shadow: var(--sp-shadow), var(--sp-glow); transform: translateY(-2px); }",
      "#sensei-fab.has-backtop-visible { bottom: 74px; }",
      "#sensei-fab[hidden] { display: none !important; }",
      ".sensei-fab-badge {",
      "  width: 24px; height: 24px; border-radius: 50%; overflow: hidden;",
      "  background: var(--sp-mori); color: #FFFFFF;",
      "  display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;",
      "}",
      ".sensei-fab-badge img, .sp-avatar-img { width: 100%; height: 100%; object-fit: cover; display: block; border-radius: 50%; }",
      ".sp-role-avatar { width: 20px; height: 20px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(21,128,61,0.35); flex-shrink: 0; }",
      /* Pop-up Overlay & Drawer */
      "#sensei-popup-backdrop {",
      "  position: fixed; inset: 0; z-index: 89; background: rgba(15, 23, 42, 0.28);",
      "  backdrop-filter: blur(1px);",
      "}",
      "#sensei-popup-backdrop[hidden] { display: none !important; }",
      "#sensei-popup-modal {",
      "  position: fixed; right: 20px; bottom: 20px; z-index: 90;",
      "  width: min(490px, calc(100vw - 24px)); height: min(670px, calc(100dvh - 36px));",
      "  background: var(--sp-bg); color: var(--sp-ink);",
      "  border: 1px solid var(--sp-border-strong); border-radius: 12px;",
      "  box-shadow: var(--sp-shadow); display: flex; flex-direction: column; overflow: hidden;",
      "  user-select: text !important; -webkit-user-select: text !important;",
      "  animation: spModalIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;",
      "}",
      "@keyframes spModalIn { from { opacity: 0; transform: translateY(14px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }",
      "#sensei-popup-modal[hidden] { display: none !important; }",
      "#sensei-popup-modal *, #sensei-popup-modal *::before, #sensei-popup-modal *::after { box-sizing: border-box; }",
      ".sp-head {",
      "  padding: 10px 12px; background: var(--sp-surface); border-bottom: 1px solid var(--sp-border);",
      "  display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-shrink: 0;",
      "}",
      ".sp-head-left { display: flex; align-items: center; gap: 8px; min-width: 0; }",
      ".sp-monogram {",
      "  position: relative; width: 28px; height: 28px; border-radius: 999px; background: var(--sp-bg); border: 1px solid var(--sp-border);",
      "  display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;",
      "}",
      ".sp-monogram img { position: absolute; width: 20px; height: 20px; border-radius: 50%; object-fit: cover; }",
      ".sp-monogram svg { position: relative; z-index: 2; }",
      ".sp-enso-main { fill: none; stroke: var(--sp-mori); stroke-linecap: round; }",
      ".sp-enso-acc { fill: none; stroke: var(--sp-cyan); stroke-linecap: round; opacity: 0.78; }",
      "@keyframes spEnsoBreathe { 0%,100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.06) rotate(10deg); } }",
      "@keyframes spEnsoSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }",
      "@keyframes spEnsoPulse { 0%,100% { transform: scale(0.96); } 50% { transform: scale(1.08); } }",
      "#sensei-popup-modal[data-sp-enso='idle'] .sp-enso-ring { transform-origin: center; animation: spEnsoBreathe 4.8s ease-in-out infinite; }",
      "#sensei-popup-modal[data-sp-enso='waiting'] .sp-enso-ring { transform-origin: center; animation: spEnsoPulse 1.2s ease-in-out infinite; }",
      "#sensei-popup-modal[data-sp-enso='thinking'] .sp-enso-ring, #sensei-popup-modal[data-sp-enso='responding'] .sp-enso-ring { transform-origin: center; animation: spEnsoSpin 2.4s linear infinite; }",
      "#sensei-popup-modal[data-sp-enso='error'] .sp-enso-main { stroke: var(--sp-danger); }",
      ".sp-title { font-size: 0.9rem; font-weight: 800; letter-spacing: -0.01em; }",
      ".sp-head-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }",
      ".sp-btn-sm {",
      "  padding: 4px 8px; border-radius: 5px; border: 1px solid var(--sp-border);",
      "  background: var(--sp-bg); color: var(--sp-ink-sec); font-size: 0.74rem; font-weight: 600;",
      "  cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;",
      "}",
      ".sp-btn-sm[hidden] { display: none !important; }",
      ".sp-btn-sm:hover { border-color: var(--sp-border-strong); color: var(--sp-ink); background: var(--sp-subtle); }",
      ".sp-btn-icon {",
      "  width: 28px; height: 28px; border-radius: 5px; border: 1px solid var(--sp-border);",
      "  background: var(--sp-bg); color: var(--sp-ink-sec); cursor: pointer;",
      "  display: inline-flex; align-items: center; justify-content: center; font-size: 1rem; line-height: 1;",
      "}",
      ".sp-btn-icon:hover { color: var(--sp-ink); background: var(--sp-subtle); }",
      ".sp-alert {",
      "  margin: 8px 12px 0; padding: 8px 10px; border-radius: 6px;",
      "  background: var(--sp-danger-soft); border: 1px solid var(--sp-danger-border); color: var(--sp-danger);",
      "  font-size: 0.79rem; display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;",
      "}",
      ".sp-alert[hidden] { display: none !important; }",
      ".sp-messages {",
      "  flex: 1 1 auto; overflow-y: auto; padding: 14px 14px 10px;",
      "  display: flex; flex-direction: column; gap: 16px;",
      "}",
      ".sp-empty {",
      "  background: var(--sp-surface); border: 1px solid var(--sp-border); border-radius: 8px; padding: 14px;",
      "  font-size: 0.84rem; color: var(--sp-ink-sec);",
      "}",
      ".sp-empty h4 { margin: 0 0 6px; font-size: 0.95rem; color: var(--sp-ink); }",
      ".sp-empty p { margin: 0 0 10px; line-height: 1.5; }",
      ".sp-starter-list { display: flex; flex-direction: column; gap: 6px; }",
      ".sp-starter-btn {",
      "  text-align: left; padding: 8px 10px; border-radius: 6px; border: 1px solid var(--sp-border);",
      "  background: var(--sp-bg); color: var(--sp-ink); font-size: 0.8rem; font-weight: 600; cursor: pointer;",
      "}",
      ".sp-starter-btn:hover { border-color: var(--sp-mori); background: var(--sp-subtle); }",
      ".sp-turn { display: flex; flex-direction: column; gap: 5px; contain: layout style; }",
      ".sp-turn:not(:last-child) { content-visibility: auto; contain-intrinsic-size: auto 160px; }",
      "#sensei-popup-modal .md-committed > *, #sensei-popup-modal .md-tail, #sensei-popup-modal .math-block-wrap { contain: layout style; }",
      ".sp-turn-user { align-items: flex-end; }",
      ".sp-turn-assistant { align-items: flex-start; }",
      ".sp-user-bubble {",
      "  max-width: 90%; background: var(--sp-surface); border: 1px solid var(--sp-border-strong);",
      "  border-radius: 10px; padding: 9px 12px; font-size: 0.91rem; font-weight: 400; line-height: 1.64; letter-spacing: 0.01em; white-space: pre-wrap; word-break: break-word;",
      "}",
      ".sp-user-ctx {",
      "  font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; color: var(--sp-mori-soft-ink);",
      "  background: var(--sp-mori-soft); padding: 2px 6px; border-radius: 4px; margin-bottom: 5px; display: inline-block;",
      "}",
      ".sp-role { display: flex; align-items: center; gap: 6px; font-size: 0.72rem; font-weight: 700; color: var(--sp-ink-muted); }",
      ".sp-role-jp { background: var(--sp-mori-soft); color: var(--sp-mori-soft-ink); padding: 1px 5px; border-radius: 4px; font-family: 'Noto Sans JP', sans-serif; }",
      ".sp-assistant-body { width: 100%; }",
      ".sp-assistant-body.is-error {",
      "  background: var(--sp-danger-soft); border: 1px solid var(--sp-danger-border); border-radius: 8px; padding: 10px 12px;",
      "}",
      "#sensei-popup-modal .think-panel { margin: 0 0 8px; }",
      "#sensei-popup-modal .think-head { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; padding: 3px 9px 3px 7px; border: 0; border-radius: 999px; background: transparent; color: var(--sp-ink-muted); font: inherit; font-size: 0.74rem; font-weight: 600; letter-spacing: 0.01em; cursor: pointer; transition: background 0.18s ease, color 0.18s ease; }",
      "#sensei-popup-modal .think-head:hover, #sensei-popup-modal .think-head:focus-visible { background: var(--sp-subtle); color: var(--sp-ink-sec); }",
      "#sensei-popup-modal .think-icon { display: inline-flex; color: var(--sp-mori); }",
      "#sensei-popup-modal .think-time { font-weight: 500; opacity: 0.85; font-variant-numeric: tabular-nums; }",
      "#sensei-popup-modal .think-time:empty { display: none; }",
      "#sensei-popup-modal .think-chev { flex-shrink: 0; transition: transform 0.26s cubic-bezier(0.2, 0.7, 0.2, 1); }",
      "#sensei-popup-modal .think-panel.is-open .think-chev { transform: rotate(180deg); }",
      "#sensei-popup-modal .think-panel[data-state='thinking'] .think-head { color: var(--sp-mori); background-image: linear-gradient(100deg, transparent 20%, rgba(21,128,61,0.16) 50%, transparent 80%); background-size: 220% 100%; animation: spThinkShimmer 2.4s linear infinite; }",
      "#sensei-popup-modal .think-panel[data-state='thinking'] .think-icon { animation: spThinkBreathe 1.8s ease-in-out infinite; }",
      "@keyframes spThinkShimmer { from { background-position: 120% 0; } to { background-position: -120% 0; } }",
      "@keyframes spThinkBreathe { 0%, 100% { opacity: 0.55; transform: scale(0.92); } 50% { opacity: 1; transform: scale(1.08); } }",
      "#sensei-popup-modal .think-body-wrap { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 0.28s cubic-bezier(0.2, 0.7, 0.2, 1), visibility 0s linear 0.28s; }",
      "#sensei-popup-modal .think-panel.is-open .think-body-wrap { grid-template-rows: 1fr; visibility: visible; transition: grid-template-rows 0.28s cubic-bezier(0.2, 0.7, 0.2, 1), visibility 0s; }",
      "#sensei-popup-modal .think-body-clip { min-height: 0; overflow: hidden; }",
      "#sensei-popup-modal .think-body { margin: 5px 0 2px 9px; padding: 2px 0 2px 10px; border-left: 2px solid var(--sp-border-strong); font-size: 0.8rem; font-weight: 400; line-height: 1.66; letter-spacing: 0.008em; color: var(--sp-ink-sec); white-space: pre-wrap; word-break: break-word; max-height: 170px; overflow-y: auto; overscroll-behavior: contain; }",
      "@media (prefers-reduced-motion: reduce) { #sensei-popup-modal .think-head, #sensei-popup-modal .think-icon, #sensei-popup-modal .think-body-wrap, #sensei-popup-modal .think-chev { animation: none !important; transition: none !important; } }",
      /* Markdown inside popup inherits polished GFM + open typography */
      "#sensei-popup-modal .md-body { font-family: 'Plus Jakarta Sans', 'Noto Sans JP', sans-serif; font-size: 0.935rem; font-weight: 400; line-height: 1.75; letter-spacing: 0.011em; word-spacing: 0.02em; color: var(--sp-ink); word-break: break-word; }",
      "#sensei-popup-modal .md-body > :first-child { margin-top: 0; } #sensei-popup-modal .md-body > :last-child { margin-bottom: 0; }",
      "#sensei-popup-modal .md-body h1, #sensei-popup-modal .md-body h2, #sensei-popup-modal .md-body h3, #sensei-popup-modal .md-body h4 { margin: 14px 0 6px; line-height: 1.35; font-weight: 700; letter-spacing: -0.012em; word-spacing: normal; }",
      "#sensei-popup-modal .md-body h1 { font-size: 1.12rem; } #sensei-popup-modal .md-body h2 { font-size: 1.02rem; border-bottom: 1px solid var(--sp-border); padding-bottom: 4px; } #sensei-popup-modal .md-body h3 { font-size: 0.94rem; }",
      "#sensei-popup-modal .md-body p { margin: 0 0 10px; }",
      "#sensei-popup-modal .md-body ul, #sensei-popup-modal .md-body ol { margin: 6px 0 10px; padding-left: 20px; }",
      "#sensei-popup-modal .md-body li { margin-bottom: 5px; line-height: 1.72; }",
      "#sensei-popup-modal .md-body li.md-task-item { list-style: none; margin-left: -16px; display: flex; align-items: baseline; gap: 6px; }",
      "#sensei-popup-modal .md-body blockquote { margin: 8px 0; padding: 6px 10px; border-left: 3px solid var(--sp-mori); background: var(--sp-subtle); color: var(--sp-ink-sec); }",
      "#sensei-popup-modal .md-body ruby { font-family: 'Noto Sans JP', sans-serif; ruby-align: center; letter-spacing: normal; word-spacing: normal; }",
      "#sensei-popup-modal .md-body rt { font-family: 'Noto Sans JP', sans-serif; font-size: 0.62em; color: var(--sp-ink-muted); }",
      "#sensei-popup-modal .md-body code, #sensei-popup-modal .md-code-wrap pre { font-family: 'JetBrains Mono', monospace; letter-spacing: 0; word-spacing: normal; font-weight: 400; }",
      "#sensei-popup-modal .md-body code { font-size: 0.84em; background: var(--sp-code-bg); border: 1px solid var(--sp-code-border); padding: 1px 4px; border-radius: 4px; }",
      "#sensei-popup-modal .md-code-wrap { margin: 8px 0; border: 1px solid var(--sp-code-border); border-radius: 6px; background: var(--sp-code-bg); overflow: hidden; }",
      "#sensei-popup-modal .md-code-head { display: flex; justify-content: space-between; align-items: center; padding: 4px 9px; border-bottom: 1px solid var(--sp-code-border); font-family: 'JetBrains Mono', monospace; font-size: 0.69rem; color: var(--sp-ink-muted); }",
      "#sensei-popup-modal .md-code-copy { border: 1px solid var(--sp-border); background: var(--sp-surface); color: var(--sp-ink-sec); border-radius: 4px; padding: 1px 6px; font-size: 0.68rem; font-weight: 600; cursor: pointer; }",
      "#sensei-popup-modal .md-code-wrap pre { margin: 0; padding: 9px 10px; overflow-x: auto; font-family: 'JetBrains Mono', monospace; font-size: 0.8rem; line-height: 1.5; }",
      "#sensei-popup-modal .md-code-wrap pre code { background: transparent; border: none; padding: 0; }",
      "#sensei-popup-modal .hl-kw { color: var(--sp-hl-kw); font-weight: 600; } #sensei-popup-modal .hl-str { color: var(--sp-hl-str); } #sensei-popup-modal .hl-num { color: var(--sp-hl-num); } #sensei-popup-modal .hl-cmt { color: var(--sp-hl-cmt); font-style: italic; } #sensei-popup-modal .hl-fn { color: var(--sp-hl-fn); } #sensei-popup-modal .hl-tag { color: var(--sp-hl-tag); } #sensei-popup-modal .hl-attr { color: var(--sp-hl-attr); }",
      "#sensei-popup-modal .md-table-wrap { overflow-x: auto; margin: 8px 0; border: 1px solid var(--sp-border); border-radius: 6px; background: var(--sp-surface); }",
      "#sensei-popup-modal .md-body table { width: 100%; border-collapse: collapse; font-size: 0.83rem; }",
      "#sensei-popup-modal .md-body th, #sensei-popup-modal .md-body td { padding: 6px 8px; border-bottom: 1px solid var(--sp-border); }",
      "#sensei-popup-modal .md-body th { background: var(--sp-subtle); font-weight: 700; white-space: nowrap; }",
      "#sensei-popup-modal .md-body a { color: var(--sp-mori); text-decoration: underline; }",
      "#sensei-popup-modal .md-body img.md-inline-img { display: block; max-width: min(210px, 100%); max-height: 210px; border-radius: 10px; border: 1px solid var(--sp-border); margin: 6px 0; object-fit: cover; }",
      "#sensei-popup-modal .md-body .math-block-wrap { overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch; max-width: 100%; margin: 8px 0; padding: 4px 2px; }",
      "#sensei-popup-modal .md-body .math-block-inner { min-width: max-content; text-align: center; }",
      "#sensei-popup-modal .md-body .math-inline-wrap { display: inline; }",
      "#sensei-popup-modal .md-body .katex, #sensei-popup-modal .md-body .katex * { letter-spacing: normal !important; word-spacing: normal !important; }",
      "#sensei-popup-modal .md-body .math-streaming { display: inline-block; font-family: 'JetBrains Mono', monospace; font-size: 0.76em; color: var(--sp-ink-muted); background: var(--sp-subtle); border: 1px dashed var(--sp-border-strong); border-radius: 4px; padding: 1px 5px; }",
      ".sp-incomplete-note { margin-top: 8px; padding: 6px 9px; border-radius: 5px; border: 1px solid rgba(245,158,11,0.45); background: rgba(245,158,11,0.14); color: #B45309; font-size: 0.72rem; font-weight: 600; }",
      "[data-theme='dark'] .sp-incomplete-note { color: #FBBF24; }",
      ".sp-btn-sm.is-continue { border-color: rgba(21,128,61,0.42); background: var(--sp-mori-soft); color: var(--sp-mori-soft-ink); }",
      "#sensei-popup-modal .ws-cite-group { display: inline-flex; align-items: baseline; gap: 2px; margin: 0 2px; }",
      "#sensei-popup-modal .md-body a.ws-cite { display: inline-flex; align-items: center; justify-content: center; font-family: 'JetBrains Mono', monospace; font-size: 0.68em; font-weight: 700; line-height: 1.1; padding: 2px 5px; margin: 0 2px; border-radius: 4px; vertical-align: 0.14em; text-decoration: none; background: var(--sp-mori-soft); color: var(--sp-mori-soft-ink); border: 1px solid rgba(21,128,61,0.28); letter-spacing: 0; }",
      "#sensei-popup-modal .ws-cite-group a.ws-cite { margin: 0; }",
      "#sensei-popup-modal .md-body a.ws-cite:hover { background: var(--sp-mori); color: #FFFFFF; border-color: var(--sp-mori); box-shadow: var(--sp-glow); }",
      "#sensei-popup-modal .ws-container { margin-top: 9px; }",
      "#sensei-popup-modal .ws-container:empty { display: none; }",
      "#sensei-popup-modal .ws-sources-panel { border: 1px solid var(--sp-border); background: var(--sp-surface); border-radius: 8px; overflow: hidden; }",
      "#sensei-popup-modal .ws-sources-head { padding: 7px 10px; display: flex; align-items: center; justify-content: space-between; gap: 6px; cursor: pointer; list-style: none; background: var(--sp-subtle); font-size: 0.74rem; font-weight: 700; color: var(--sp-ink-sec); }",
      "#sensei-popup-modal .ws-sources-head::-webkit-details-marker { display: none; }",
      "#sensei-popup-modal .ws-sources-head-left { display: inline-flex; align-items: center; gap: 6px; color: var(--sp-ink); }",
      "#sensei-popup-modal .ws-sources-head-left svg { color: var(--sp-mori); flex-shrink: 0; }",
      "#sensei-popup-modal .ws-sources-count { font-family: 'JetBrains Mono', monospace; font-size: 0.64rem; font-weight: 700; padding: 1px 6px; border-radius: 999px; background: var(--sp-mori-soft); color: var(--sp-mori-soft-ink); }",
      "#sensei-popup-modal .ws-sources-chevron::before { content: '▾'; display: inline-block; font-size: 0.78rem; color: var(--sp-ink-muted); transition: transform 0.16s ease; }",
      "#sensei-popup-modal .ws-sources-panel:not([open]) .ws-sources-chevron::before { transform: rotate(-90deg); }",
      "#sensei-popup-modal .ws-sources-grid { padding: 7px 8px; display: grid; grid-template-columns: 1fr; gap: 6px; border-top: 1px solid var(--sp-border); }",
      "#sensei-popup-modal .ws-source-card { display: flex; flex-direction: column; gap: 4px; padding: 7px 9px; border: 1px solid var(--sp-border); border-radius: 6px; background: var(--sp-bg); text-decoration: none; color: var(--sp-ink); min-width: 0; transition: border-color 0.15s, box-shadow 0.16s; }",
      "#sensei-popup-modal .ws-source-card:hover { border-color: var(--sp-mori); box-shadow: var(--sp-glow); }",
      "#sensei-popup-modal .ws-source-top { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 0.68rem; color: var(--sp-ink-muted); }",
      "#sensei-popup-modal .ws-source-badge { font-family: 'JetBrains Mono', monospace; font-size: 0.63rem; font-weight: 700; padding: 1px 5px; border-radius: 4px; background: var(--sp-mori-soft); color: var(--sp-mori-soft-ink); flex-shrink: 0; }",
      "#sensei-popup-modal .ws-source-favicon { width: 13px; height: 13px; border-radius: 3px; object-fit: contain; flex-shrink: 0; }",
      "#sensei-popup-modal .ws-source-favicon-fallback { display: inline-flex; align-items: center; justify-content: center; width: 13px; height: 13px; color: var(--sp-ink-muted); flex-shrink: 0; }",
      "#sensei-popup-modal .ws-source-favicon-fallback[hidden] { display: none !important; }",
      "#sensei-popup-modal .ws-source-domain { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; color: var(--sp-ink-sec); flex: 1 1 auto; }",
      "#sensei-popup-modal .ws-source-date { font-family: 'JetBrains Mono', monospace; font-size: 0.62rem; color: var(--sp-ink-muted); white-space: nowrap; flex-shrink: 0; }",
      "#sensei-popup-modal .ws-source-title { font-size: 0.76rem; font-weight: 600; line-height: 1.38; color: var(--sp-ink); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }",
      "#sensei-popup-modal .ws-status-note { display: flex; align-items: flex-start; gap: 7px; padding: 7px 9px; border-radius: 6px; border: 1px solid var(--sp-border); background: var(--sp-subtle); color: var(--sp-ink-sec); font-size: 0.73rem; line-height: 1.45; }",
      "#sensei-popup-modal .ws-status-note.is-warn { background: rgba(245,158,11,0.14); border-color: rgba(245,158,11,0.45); color: #D97706; }",
      "[data-theme='dark'] #sensei-popup-modal .ws-status-note.is-warn { color: #FBBF24; }",
      "#sensei-popup-modal .ws-status-icon { display: inline-flex; padding-top: 2px; flex-shrink: 0; }",
      "#sensei-popup-modal .ws-status-copy { display: flex; flex-direction: column; gap: 1px; min-width: 0; }",
      "#sensei-popup-modal .ws-status-copy strong { font-size: 0.73rem; font-weight: 700; }",
      "#sensei-popup-modal .ws-status-copy span { font-size: 0.69rem; opacity: 0.9; }",
      ".sp-actions { display: flex; align-items: center; gap: 6px; margin-top: 6px; }",
      ".sp-cursor { display: inline-block; width: 6px; height: 1em; background: var(--sp-mori); vertical-align: text-bottom; margin-left: 2px; opacity: 0.75; }",
      /* Composer inside popup */
      ".sp-composer-wrap { padding: 8px 12px 10px; background: var(--sp-surface); border-top: 1px solid var(--sp-border); display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }",
      ".sp-ctx-banner {",
      "  padding: 6px 9px; border-radius: 6px; border: 1px solid rgba(21,128,61,0.3); background: var(--sp-mori-soft);",
      "  color: var(--sp-mori-soft-ink); font-size: 0.75rem; display: flex; flex-direction: column; gap: 4px;",
      "}",
      ".sp-ctx-banner[hidden] { display: none !important; }",
      ".sp-ctx-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-weight: 700; }",
      ".sp-ctx-chips { display: flex; flex-wrap: wrap; gap: 4px; }",
      ".sp-ctx-chip { padding: 2px 7px; border-radius: 4px; border: 1px solid rgba(21,128,61,0.35); background: var(--sp-surface); color: var(--sp-ink); font-size: 0.71rem; font-weight: 600; cursor: pointer; }",
      ".sp-ctx-chip:hover { border-color: var(--sp-mori); color: var(--sp-mori); }",
      ".sp-img-strip { display: flex; flex-direction: column; gap: 5px; padding: 6px 8px; border: 1px solid var(--sp-border); background: var(--sp-bg); border-radius: 8px; font-size: 0.73rem; }",
      ".sp-img-strip[hidden] { display: none !important; }",
      ".sp-img-strip-head { display: flex; align-items: center; justify-content: space-between; color: var(--sp-ink-muted); }",
      ".sp-img-scroll { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }",
      ".sp-thumb-box { position: relative; width: 46px; height: 46px; border-radius: 6px; overflow: hidden; border: 1px solid var(--sp-border-strong); flex: 0 0 auto; }",
      ".sp-thumb-open { padding: 0; border: none; width: 100%; height: 100%; cursor: zoom-in; display: block; background: transparent; }",
      ".sp-thumb-open img { width: 100%; height: 100%; object-fit: cover; display: block; }",
      ".sp-thumb-rm { position: absolute; top: 2px; right: 2px; width: 16px; height: 16px; border-radius: 50%; border: none; background: rgba(15,23,42,0.78); color: #fff; font-size: 0.68rem; font-weight: 700; cursor: pointer; line-height: 1; padding: 0; }",
      ".sp-msg-imgs { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }",
      ".sp-msg-img-btn { position: relative; width: 72px; height: 58px; padding: 0; border: 1px solid var(--sp-border); border-radius: 6px; overflow: hidden; cursor: zoom-in; background: var(--sp-subtle); }",
      ".sp-msg-img-btn img { width: 100%; height: 100%; object-fit: cover; display: block; }",
      ".sp-box { position: relative; border: 1px solid var(--sp-border-strong); border-radius: 10px; background: var(--sp-bg); padding: 7px 9px; display: flex; flex-direction: column; gap: 6px; transition: border-color 0.16s, box-shadow 0.18s; }",
      ".sp-beam-layer { position: absolute; inset: -1.5px; border-radius: 11px; padding: 1.5px; overflow: hidden; -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); mask-composite: exclude; pointer-events: none; opacity: 0; transition: opacity 0.2s; }",
      ".sp-beam-layer::before { content: ''; position: absolute; top: 50%; left: 50%; width: 720px; height: 720px; margin: -360px 0 0 -360px; background: conic-gradient(from 0deg, transparent 225deg, var(--sp-mori) 285deg, var(--sp-cyan) 335deg, transparent 360deg); }",
      "@keyframes spBeamSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }",
      ".sp-box:focus-within { border-color: var(--sp-mori); box-shadow: var(--sp-glow); }",
      ".sp-box.is-generating .sp-beam-layer { opacity: 1; }",
      ".sp-box.is-generating .sp-beam-layer::before { animation: spBeamSpin 1.85s linear infinite; }",
      ".sp-box.is-generating { border-color: var(--sp-cyan); box-shadow: var(--sp-glow); }",
      ".sp-box.is-dragover { border-color: var(--sp-cyan); background: var(--sp-mori-soft); }",
      ".sp-input { position: relative; z-index: 1; width: 100%; border: none; background: transparent; color: var(--sp-ink); font-family: inherit; font-size: 0.91rem; font-weight: 400; line-height: 1.55; letter-spacing: 0.01em; resize: none; min-height: 36px; max-height: 120px; outline: none; }",
      ".sp-ts-wrap { max-height: 0; overflow: hidden; opacity: 0; transition: max-height 0.16s ease, opacity 0.16s ease; }",
      ".sp-ts-wrap.is-visible { max-height: 130px; opacity: 1; padding-top: 4px; }",
      ".sp-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; padding-top: 5px; border-top: 1px solid var(--sp-border); }",
      ".sp-toolbar-l, .sp-toolbar-r { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }",
      ".sp-mode-group { display: inline-flex; border: 1px solid var(--sp-border); background: var(--sp-surface); border-radius: 4px; padding: 2px; }",
      ".sp-mode-btn { border: none; background: transparent; color: var(--sp-ink-muted); font-size: 0.71rem; font-weight: 700; padding: 3px 7px; border-radius: 3px; cursor: pointer; }",
      ".sp-mode-btn.is-active { background: var(--sp-ink); color: var(--sp-bg); }",
      ".sp-search-wrap { position: relative; display: inline-flex; align-items: center; }",
      ".sp-search-btn { border: 1px solid var(--sp-border); background: var(--sp-surface); color: var(--sp-ink-muted); border-radius: 5px; padding: 3px 7px; font-size: 0.71rem; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }",
      ".sp-search-btn.is-active { border-color: rgba(21,128,61,0.38); background: var(--sp-mori-soft); color: var(--sp-mori-soft-ink); box-shadow: var(--sp-glow); }",
      ".sp-search-btn[data-sp-search='on'].is-active { border-color: var(--sp-mori); }",
      ".sp-search-dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; opacity: 0.35; }",
      ".sp-search-btn.is-active .sp-search-dot { background: var(--sp-mori); opacity: 1; }",
      ".sp-search-menu { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 95; width: min(264px, calc(100vw - 36px)); padding: 5px; border-radius: 8px; border: 1px solid var(--sp-border-strong); background: var(--sp-surface); box-shadow: var(--sp-shadow), var(--sp-glow); display: flex; flex-direction: column; gap: 3px; }",
      ".sp-search-menu[hidden] { display: none !important; }",
      ".sp-search-opt { width: 100%; text-align: left; border: 1px solid transparent; background: transparent; color: var(--sp-ink); border-radius: 5px; padding: 6px 8px; cursor: pointer; display: flex; flex-direction: column; gap: 1px; }",
      ".sp-search-opt:hover { background: var(--sp-subtle); }",
      ".sp-search-opt.is-selected { background: var(--sp-mori-soft); border-color: rgba(21,128,61,0.32); color: var(--sp-mori-soft-ink); }",
      ".sp-search-opt strong { font-size: 0.74rem; }",
      ".sp-search-opt span { font-size: 0.67rem; opacity: 0.85; line-height: 1.35; }",
      ".sp-search-privacy { margin-top: 2px; padding: 6px 7px 2px; border-top: 1px solid var(--sp-border); font-size: 0.66rem; line-height: 1.4; color: var(--sp-ink-muted); }",
      ".sp-ts-pill { font-family: 'JetBrains Mono', monospace; font-size: 0.67rem; color: var(--sp-ink-muted); display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border: 1px solid var(--sp-border); border-radius: 4px; background: var(--sp-surface); }",
      ".sp-ts-pill.is-ready { color: var(--sp-mori); border-color: rgba(21,128,61,0.3); }",
      ".sp-ts-pill.is-error { color: var(--sp-danger); border-color: var(--sp-danger-border); }",
      ".sp-ts-dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }",
      ".sp-send-btn { padding: 5px 11px; border-radius: 5px; border: 1px solid var(--sp-mori); background: var(--sp-mori); color: #FFFFFF; font-size: 0.77rem; font-weight: 700; cursor: pointer; }",
      ".sp-send-btn:disabled { opacity: 0.45; cursor: not-allowed; }",
      ".sp-stop-btn { padding: 5px 11px; border-radius: 5px; border: 1px solid var(--sp-danger); background: var(--sp-danger); color: #FFFFFF; font-size: 0.77rem; font-weight: 700; cursor: pointer; }",
      ".sp-send-btn[hidden], .sp-stop-btn[hidden] { display: none !important; }",
      "@media (max-width: 640px) {",
      "  #sensei-fab { right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); padding: 5px; min-width:44px; min-height:44px; justify-content:center; }",
      "  #sensei-fab > span:last-child { display:none }",
      "  #sensei-fab .sensei-fab-badge { width:32px; height:32px }",
      "  #sensei-fab.has-backtop-visible { bottom: 68px; }",
      "  #sensei-popup-modal { right: 0; bottom: 0; width: 100vw; height: 88dvh; max-height: 88dvh; border-radius: 14px 14px 0 0; }",
      "  .sp-input { font-size: 16px; }",
      "  .sp-composer-wrap { padding-bottom: max(10px, env(safe-area-inset-bottom)); }",
      "}",
      "@media print {",
      "  .sensei-trigger, .sensei-block-bar, .sensei-bonus-head, #sensei-fab, #sensei-popup-modal, #sensei-popup-backdrop { display: none !important; }",
      "}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function cleanRubyText(node) {
    if (!node) return "";
    var clone = node.cloneNode(true);
    clone.querySelectorAll(".sensei-trigger, .sensei-block-bar, .sensei-bonus-head, .inline-quiz-status").forEach(function (el) {
      el.remove();
    });
    clone.querySelectorAll("ruby").forEach(function (ruby) {
      var rtTexts = [];
      ruby.querySelectorAll("rt").forEach(function (rt) {
        var t = rt.textContent.trim();
        if (t) rtTexts.push(t);
        rt.remove();
      });
      ruby.querySelectorAll("rp").forEach(function (rp) { rp.remove(); });
      var base = ruby.textContent.trim();
      var replacement = rtTexts.length ? base + "(" + rtTexts.join("") + ")" : base;
      ruby.replaceWith(document.createTextNode(replacement));
    });
    return String(clone.textContent || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }

  function clamp(str, max) {
    var s = String(str || "").trim();
    return s.length <= max ? s : s.slice(0, max - 12).trimEnd() + "…";
  }

  function makeSvgChatIcon(size) {
    var s = size || 13;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  }

  function savePendingForFullPage(payload) {
    try {
      payload.returnUrl = window.location.href;
      payload.createdAt = Date.now();
      localStorage.setItem(LS_PENDING_CONTEXT, JSON.stringify(payload));
    } catch (_) { }
  }

  // ==================== GLOBAL POP-UP WIDGET ====================
  var popupController = null;

  function createPopupWidget() {
    if (!Core) return null;

    var fab = document.createElement("button");
    fab.type = "button";
    fab.id = "sensei-fab";
    fab.className = "no-print";
    fab.setAttribute("aria-label", "Buka pop-up Tutor AI Ily Sensei");
    fab.innerHTML = '<span class="sensei-fab-badge" aria-hidden="true"><img src="' + AVATAR_URL + '" alt=""></span><span>Tanya Ily Sensei</span>';

    var backdrop = document.createElement("div");
    backdrop.id = "sensei-popup-backdrop";
    backdrop.className = "no-print";
    backdrop.hidden = true;

    var modal = document.createElement("section");
    modal.id = "sensei-popup-modal";
    modal.className = "no-print";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Pop-up Tutor AI Ily Sensei");
    modal.hidden = true;

    var mediaLoadingPromise = null;
    function ensureMediaLoaded() {
      if (window.IlySenseiMedia) return Promise.resolve(window.IlySenseiMedia);
      if (mediaLoadingPromise) return mediaLoadingPromise;
      mediaLoadingPromise = new Promise(function (resolve) {
        var existing = document.querySelector('script[src*="ily-sensei-media.js"]');
        if (existing) {
          var wait = setInterval(function () {
            if (window.IlySenseiMedia) { clearInterval(wait); resolve(window.IlySenseiMedia); }
          }, 40);
          setTimeout(function () { clearInterval(wait); resolve(window.IlySenseiMedia || null); }, 3000);
          return;
        }
        var sc = document.createElement("script");
        sc.src = SCRIPT_DIR + "ily-sensei-media.js?v=20261210a";
        sc.async = true;
        sc.onload = function () { resolve(window.IlySenseiMedia || null); };
        sc.onerror = function () { resolve(null); };
        document.head.appendChild(sc);
      });
      return mediaLoadingPromise;
    }

    modal.innerHTML =
      '<div class="sp-head">' +
        '<div class="sp-head-left">' +
          '<span class="sp-monogram" aria-hidden="true">' +
            '<img src="' + AVATAR_URL + '" alt="">' +
            '<svg width="26" height="26" viewBox="0 0 48 48">' +
              '<g class="sp-enso-ring">' +
                '<path class="sp-enso-main" stroke-width="3.8" d="M 35 12 A 15 15 0 1 0 38 28" />' +
                '<path class="sp-enso-acc" stroke-width="2" d="M 24 8 A 16 16 0 0 1 39 20" />' +
              '</g>' +
            '</svg>' +
          '</span>' +
          '<span class="sp-title">Ily Sensei</span>' +
        "</div>" +
        '<div class="sp-head-actions">' +
          '<button type="button" class="sp-btn-sm" id="sp-new-chat" title="Mulai percakapan baru">+ Baru</button>' +
          '<a href="' + SENSEI_URL + '" class="sp-btn-sm" id="sp-fullpage-link" title="Lanjutkan di halaman chat penuh">Layar Penuh &#8599;</a>' +
          '<button type="button" class="sp-btn-icon" id="sp-close-btn" aria-label="Tutup popup">&times;</button>' +
        "</div>" +
      "</div>" +
      '<div class="sp-alert" id="sp-alert" hidden role="alert"><span id="sp-alert-text"></span><button type="button" id="sp-alert-close" style="background:none;border:none;color:inherit;font-weight:700;cursor:pointer;">&times;</button></div>' +
      '<div class="sp-messages" id="sp-messages"></div>' +
      '<div class="sp-composer-wrap">' +
      '<div class="sp-ctx-banner" id="sp-ctx-banner" hidden>' +
      '<div class="sp-ctx-head"><span id="sp-ctx-title">Konteks</span><button type="button" id="sp-ctx-clear" style="background:none;border:none;color:inherit;font-weight:700;cursor:pointer;" aria-label="Hapus konteks">&times;</button></div>' +
      '<div class="sp-ctx-chips" id="sp-ctx-chips"></div>' +
      "</div>" +
      '<div class="sp-img-strip" id="sp-img-bar" hidden>' +
      '<div class="sp-img-strip-head"><span id="sp-img-meta">0 / 10 gambar</span><button type="button" id="sp-img-clear" style="background:none;border:none;color:var(--sp-danger);font-weight:700;cursor:pointer;font-size:0.71rem;">Hapus Semua</button></div>' +
      '<div class="sp-img-scroll" id="sp-img-scroll"></div>' +
      "</div>" +
      '<div class="sp-box" id="sp-box">' +
      '<span class="sp-beam-layer" aria-hidden="true"></span>' +
      '<textarea id="sp-input" class="sp-input" rows="2" placeholder="Tanyakan apa saja..."></textarea>' +
      '<div class="sp-ts-wrap" id="sp-ts-wrap"><div id="sp-ts-widget"></div></div>' +
      '<div class="sp-toolbar">' +
      '<div class="sp-toolbar-l">' +
      '<div class="sp-mode-group">' +
      '<button type="button" class="sp-mode-btn is-active" id="sp-mode-instant">Instant</button>' +
      '<button type="button" class="sp-mode-btn" id="sp-mode-thinking">Thinking</button>' +
      "</div>" +
      '<div class="sp-search-wrap" id="sp-search-wrap">' +
      '<button type="button" class="sp-search-btn is-active" id="sp-search-btn" data-sp-search="auto" aria-haspopup="menu" aria-expanded="false" title="Pencarian Web: Auto">' +
      '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>' +
      '<span id="sp-search-label">Auto</span><span class="sp-search-dot" aria-hidden="true"></span></button>' +
      '<div class="sp-search-menu" id="sp-search-menu" hidden role="menu" aria-label="Mode Pencarian Web">' +
      '<button type="button" class="sp-search-opt is-selected" data-sp-set-search="auto" role="menuitemradio" aria-checked="true"><strong>Auto Search (Default)</strong><span>Mencari otomatis di web saat info terkini diperlukan.</span></button>' +
      '<button type="button" class="sp-search-opt" data-sp-set-search="on" role="menuitemradio" aria-checked="false"><strong>Search On</strong><span>Selalu mengaktifkan pencarian web untuk teks terbaru.</span></button>' +
      '<button type="button" class="sp-search-opt" data-sp-set-search="off" role="menuitemradio" aria-checked="false"><strong>Search Off</strong><span>Menjawab langsung tanpa mengirim kueri web.</span></button>' +
      '<div class="sp-search-privacy">Pertanyaan, konteks, riwayat relevan, dan lampiran dapat diproses oleh Cloudflare Workers dan penyedia AI (Google Gemini, Groq, OpenRouter, atau Cloudflare Workers AI), tergantung rute model. Cloudflare Turnstile digunakan untuk verifikasi keamanan. Saat pencarian web aktif, kueri dan konteks relevan dapat dikirim ke LangSearch. Hindari memasukkan kata sandi, kredensial, atau data pribadi sensitif; deteksi otomatis tidak menjamin seluruh informasi sensitif teridentifikasi. Jika rute Gemini gratis digunakan, Google dapat menggunakan input dan output untuk meningkatkan produknya, termasuk peninjauan manusia. Jangan masukkan informasi sensitif, rahasia, atau pribadi. Ketentuan: https://ai.google.dev/gemini-api/terms.</div>' +
      "</div></div>" +
      '<input type="file" id="sp-img-file" accept="image/*" multiple hidden>' +
      '<button type="button" class="sp-btn-sm" id="sp-img-btn" title="Unggah hingga 10 gambar">Gambar</button>' +
      "</div>" +
      '<div class="sp-toolbar-r">' +
      '<button type="button" class="sp-send-btn" id="sp-send" disabled>Kirim</button>' +
      '<button type="button" class="sp-stop-btn" id="sp-stop" hidden>Hentikan</button>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    document.body.appendChild(backdrop);
    document.body.appendChild(modal);
    document.body.appendChild(fab);

    // Allow selecting & copying inside popup even on protected book pages
    ["selectstart", "copy", "cut", "contextmenu"].forEach(function (evtName) {
      modal.addEventListener(evtName, function (ev) {
        ev.stopPropagation();
      });
    });

    // Offset FAB cleanly above back-to-top button in Nihongo no Mori when visible
    var backTop = document.getElementById("btn-back-top");
    if (backTop) {
      var syncFabPos = function () {
        fab.classList.toggle("has-backtop-visible", backTop.classList.contains("visible"));
      };
      syncFabPos();
      new MutationObserver(syncFabPos).observe(backTop, { attributes: true, attributeFilter: ["class"] });
    }

    var state = {
      isOpen: false,
      chats: [],
      activeChatId: null,
      attachedContext: null,
      attachedImages: [],
      idbThumbCache: {},
      thinkingMode: false,
      searchMode: Core.normalizeSearchMode((Core.safeParseJson(Core.safeGet(LS_UI_PREFS, ""), {}) || {}).searchMode),
      thinkOpen: {},
      isSending: false,
      streamingChatId: null,
      streamingMsgId: null,
      abortController: null,
      streamFlushTimer: null,
      streamRaf: null,
      userScrolledUp: false,
      ensoState: "idle",
      tsLoaded: false,
      isVerifying: false,
    };

    var msgsEl = modal.querySelector("#sp-messages");
    var boxEl = modal.querySelector("#sp-box");
    var inputEl = modal.querySelector("#sp-input");
    var btnSend = modal.querySelector("#sp-send");
    var btnStop = modal.querySelector("#sp-stop");
    var btnInstant = modal.querySelector("#sp-mode-instant");
    var btnThinking = modal.querySelector("#sp-mode-thinking");
    var searchWrapEl = modal.querySelector("#sp-search-wrap");
    var btnSearch = modal.querySelector("#sp-search-btn");
    var searchLabelEl = modal.querySelector("#sp-search-label");
    var searchMenuEl = modal.querySelector("#sp-search-menu");
    var alertEl = modal.querySelector("#sp-alert");
    var alertTxt = modal.querySelector("#sp-alert-text");
    var ctxBanner = modal.querySelector("#sp-ctx-banner");
    var ctxTitle = modal.querySelector("#sp-ctx-title");
    var ctxChips = modal.querySelector("#sp-ctx-chips");
    var imgBar = modal.querySelector("#sp-img-bar");
    var imgScroll = modal.querySelector("#sp-img-scroll");
    var imgMeta = modal.querySelector("#sp-img-meta");
    var imgFile = modal.querySelector("#sp-img-file");
    var imgBtn = modal.querySelector("#sp-img-btn");
    var tsWrap = modal.querySelector("#sp-ts-wrap");
    var tsWidget = modal.querySelector("#sp-ts-widget");

    function setPopupEnso(st) {
      var next = st || "idle";
      if (state.ensoState === next) return;
      state.ensoState = next;
      modal.setAttribute("data-sp-enso", next);
    }

    function showErr(msg) {
      if (!msg) { alertEl.hidden = true; return; }
      alertTxt.textContent = msg;
      alertEl.hidden = false;
    }

    modal.querySelector("#sp-alert-close").addEventListener("click", function () { alertEl.hidden = true; });

    function syncPopupSearchUI() {
      state.searchMode = Core.normalizeSearchMode(state.searchMode);
      var meta = (Core.SEARCH_MODE_META && Core.SEARCH_MODE_META[state.searchMode]) || { label: "Auto", shortTitle: "Pencarian Web: Auto" };
      var active = state.searchMode !== "off";
      if (btnSearch) {
        btnSearch.classList.toggle("is-active", active);
        btnSearch.setAttribute("data-sp-search", state.searchMode);
        btnSearch.setAttribute("title", meta.shortTitle || meta.longLabel);
      }
      if (searchLabelEl) searchLabelEl.textContent = meta.label || "Auto";
      if (searchMenuEl) {
        searchMenuEl.querySelectorAll("[data-sp-set-search]").forEach(function (opt) {
          var on = opt.getAttribute("data-sp-set-search") === state.searchMode;
          opt.classList.toggle("is-selected", on);
          opt.setAttribute("aria-checked", String(on));
        });
      }
    }

    function setPopupSearchMode(nextMode) {
      state.searchMode = Core.normalizeSearchMode(nextMode);
      var prefs = Core.safeParseJson(Core.safeGet(LS_UI_PREFS, ""), {}) || {};
      prefs.searchMode = state.searchMode;
      Core.safeSet(LS_UI_PREFS, JSON.stringify(prefs));
      syncPopupSearchUI();
    }

    function loadPopupChats() {
      var prefs = Core.safeParseJson(Core.safeGet(LS_UI_PREFS, ""), {}) || {};
      state.searchMode = Core.normalizeSearchMode(prefs.searchMode);
      if ("searchUseContext" in prefs) {
        // Obsolete preference: contextual search is always on whenever web search is enabled
        delete prefs.searchUseContext;
        Core.safeSet(LS_UI_PREFS, JSON.stringify(prefs));
      }
      syncPopupSearchUI();
      var loaded = Core.safeParseJson(Core.safeGet(LS_CHATS, "[]"), []);
      state.chats = Array.isArray(loaded) ? loaded.filter(function (c) { return c && c.id && Array.isArray(c.messages); }) : [];
      state.chats.forEach(function (c) { c.mode = "umum"; });
      if (!state.chats.length) {
        var c = { id: Core.genId("chat"), title: "Percakapan Baru", mode: "umum", updatedAt: Date.now(), messages: [] };
        state.chats = [c];
        state.activeChatId = c.id;
      } else {
        var saved = Core.safeGet(LS_ACTIVE_CHAT, "");
        state.activeChatId = state.chats.some(function (c) { return c.id === saved; }) ? saved : state.chats[0].id;
      }
    }

    function savePopupChats() {
      Core.safeSet(LS_CHATS, JSON.stringify(state.chats));
      if (state.activeChatId) Core.safeSet(LS_ACTIVE_CHAT, state.activeChatId);
    }

    function activeChat() {
      return state.chats.find(function (c) { return c.id === state.activeChatId; }) || state.chats[0];
    }

    function updateSendBtn() {
      var online = typeof navigator.onLine === "boolean" ? navigator.onLine : true;
      var readyContent = Boolean(inputEl.value.trim() || state.attachedImages.length > 0);
      var busy = state.isSending || state.isVerifying;
      btnSend.disabled = busy || !online || !readyContent;
      btnSend.hidden = busy;
      btnStop.hidden = !busy;
      if (boxEl) boxEl.classList.toggle("is-generating", state.isSending);
      if (msgsEl) {
        msgsEl.querySelectorAll(".sp-actions .sp-btn-sm").forEach(function (b) {
          if (b.textContent === "Ulangi" || b.textContent === "Lanjutkan jawaban") {
            b.disabled = busy || !online;
          }
        });
      }
    }

    // Loads the Turnstile script only; no widget is rendered and no challenge runs until a request is submitted.
    function ensureTurnstileLoaded() {
      if (window.turnstile || state.tsLoaded) return;
      state.tsLoaded = true;
      if (!document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')) {
        var sc = document.createElement("script");
        sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        sc.async = true;
        sc.defer = true;
        sc.addEventListener("error", function () { state.tsLoaded = false; sc.remove(); }, { once: true });
        document.head.appendChild(sc);
      }
    }

    var tsGate = Core.createTurnstileGate({
      ensureScript: ensureTurnstileLoaded,
      getContainer: function () { return tsWidget; },
      getTheme: function () { return (document.documentElement.getAttribute("data-theme") || "light") === "dark" ? "dark" : "light"; },
      onUI: function (s) { tsWrap.classList.toggle("is-visible", !!s.visible); }
    });

    function prewarmPopupVerification() {
      var themeNow = (document.documentElement.getAttribute("data-theme") || "light") === "dark" ? "dark" : "light";
      if (state.tsTheme && state.tsTheme !== themeNow) tsGate.invalidateWidget();
      state.tsTheme = themeNow;
      tsGate.prewarm();
    }

    // Resolves with a fresh single-use token or "" when cancelled/failed. isVerifying stays true after success
    // until runPopupRequest takes over, so a second challenge can never start.
    async function acquirePopupToken() {
      if (state.isVerifying || state.isSending) return "";
      var themeNow = (document.documentElement.getAttribute("data-theme") || "light") === "dark" ? "dark" : "light";
      if (state.tsTheme && state.tsTheme !== themeNow) tsGate.invalidateWidget();
      state.tsTheme = themeNow;
      state.isVerifying = true;
      updateSendBtn();
      try {
        return await tsGate.acquire();
      } catch (err) {
        state.isVerifying = false;
        updateSendBtn();
        if (!err || err.code !== "ts_cancelled") {
          showErr((err && err.message) || "Verifikasi keamanan gagal. Coba lagi.");
        }
        return "";
      }
    }

    function cancelPopupVerification() {
      if (state.isVerifying) tsGate.cancel();
    }



    function renderContextBar() {
      if (!state.attachedContext || !state.attachedContext.context) {
        ctxBanner.hidden = true;
        return;
      }
      ctxTitle.textContent = "Materi: " + state.attachedContext.title;
      ctxChips.innerHTML = "";
      (state.attachedContext.quickPrompts || []).slice(0, 3).forEach(function (q) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "sp-ctx-chip";
        b.textContent = q;
        b.addEventListener("click", function () {
          inputEl.value = q;
          autoSizeInput();
          updateSendBtn();
          inputEl.focus();
        });
        ctxChips.appendChild(b);
      });
      ctxBanner.hidden = false;
    }

    modal.querySelector("#sp-ctx-clear").addEventListener("click", function () {
      state.attachedContext = null;
      renderContextBar();
    });

    async function openPopupImagesLightbox(itemsMeta, idx, triggerEl) {
      var Media = await ensureMediaLoaded();
      if (!Media || !itemsMeta || !itemsMeta.length) return;
      var resolved = await Promise.all(itemsMeta.map(async function (m) {
        if (m.dataUrl || m.viewerDataUrl) {
          return { id: m.id, name: m.name, thumbUrl: m.thumbUrl, viewerDataUrl: m.viewerDataUrl || m.dataUrl, dataUrl: m.dataUrl };
        }
        var rec = await Media.getImage(m.id);
        return rec || { id: m.id, name: m.name, thumbUrl: state.idbThumbCache[m.id] || "" };
      }));
      Media.openLightbox(resolved, idx || 0, triggerEl);
    }

    function renderImgBar() {
      var maxImgs = Core.MAX_IMAGES_PER_MESSAGE || 10;
      if (!state.attachedImages.length) {
        imgBar.hidden = true;
        imgScroll.innerHTML = "";
        imgBtn.textContent = "Gambar";
        return;
      }
      imgMeta.textContent = state.attachedImages.length + " / " + maxImgs + " gambar";
      imgBtn.textContent = "Gambar (" + state.attachedImages.length + "/" + maxImgs + ")";
      imgScroll.innerHTML = "";
      state.attachedImages.forEach(function (item, idx) {
        var box = document.createElement("div");
        box.className = "sp-thumb-box";
        var openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "sp-thumb-open";
        openBtn.innerHTML = '<img src="' + (item.thumbUrl || item.dataUrl) + '" alt="' + Core.escapeHtml(item.name) + '">';
        openBtn.addEventListener("click", function () { openPopupImagesLightbox(state.attachedImages, idx, openBtn); });
        var rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "sp-thumb-rm";
        rmBtn.textContent = "×";
        rmBtn.addEventListener("click", function () {
          state.attachedImages.splice(idx, 1);
          renderImgBar();
          updateSendBtn();
        });
        box.appendChild(openBtn);
        box.appendChild(rmBtn);
        imgScroll.appendChild(box);
      });
      imgBar.hidden = false;
    }

    async function handlePopupIncomingFiles(fileList) {
      var maxImgs = Core.MAX_IMAGES_PER_MESSAGE || 10;
      var files = Array.prototype.slice.call(fileList || []).filter(function (f) {
        return f && /^image\//i.test(f.type || "");
      });
      if (!files.length) return;
      var avail = maxImgs - state.attachedImages.length;
      if (avail <= 0) {
        showErr("Maksimal " + maxImgs + " gambar per pesan.");
        return;
      }
      var pick = files.slice(0, avail);
      try {
        var perBudget = Math.max(105000, Math.floor((Core.MAX_TOTAL_IMAGE_CHARS - 20000) / Math.max(1, state.attachedImages.length + pick.length)));
        var resArr = [];
        for (var i = 0; i < pick.length; i++) {
          resArr.push(await Core.compressImageFile(pick[i], perBudget));
        }
        state.attachedImages = await Core.fitImagesUnderTotalBudget(state.attachedImages.concat(resArr), Core.MAX_TOTAL_IMAGE_CHARS);
        showErr("");
        renderImgBar();
        updateSendBtn();
      } catch (e) {
        showErr(e.message || "Gagal memproses gambar.");
      }
    }

    modal.querySelector("#sp-img-btn").addEventListener("click", function () {
      imgFile.value = "";
      imgFile.click();
    });
    imgFile.addEventListener("change", function () {
      if (imgFile.files && imgFile.files.length) handlePopupIncomingFiles(imgFile.files);
    });
    modal.querySelector("#sp-img-clear").addEventListener("click", function () {
      state.attachedImages = [];
      renderImgBar();
      updateSendBtn();
    });
    inputEl.addEventListener("paste", function (ev) {
      var items = ev.clipboardData && ev.clipboardData.items;
      if (!items) return;
      var pasted = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf("image/") === 0) {
          var f = items[i].getAsFile();
          if (f) pasted.push(f);
        }
      }
      if (pasted.length) {
        ev.preventDefault();
        handlePopupIncomingFiles(pasted);
      }
    });
    if (boxEl) {
      boxEl.addEventListener("dragover", function (ev) { ev.preventDefault(); boxEl.classList.add("is-dragover"); });
      boxEl.addEventListener("dragleave", function () { boxEl.classList.remove("is-dragover"); });
      boxEl.addEventListener("drop", function (ev) {
        ev.preventDefault();
        boxEl.classList.remove("is-dragover");
        if (ev.dataTransfer && ev.dataTransfer.files) handlePopupIncomingFiles(ev.dataTransfer.files);
      });
    }

    function buildPopupActions(chat, msg, idx) {
          var act = document.createElement("div");
          act.className = "sp-actions";
          var cp = document.createElement("button");
          cp.type = "button";
          cp.className = "sp-btn-sm";
          cp.textContent = "Salin";
          cp.disabled = !msg.content;
          cp.addEventListener("click", function () { Core.copyToClipboard(msg.content || "", cp, "Tersalin"); });
          act.appendChild(cp);

          if (!state.isSending && (msg.isIncomplete || msg.aborted) && !msg.isError && msg.content) {
            var contBtn = document.createElement("button");
            contBtn.type = "button";
            contBtn.className = "sp-btn-sm is-continue";
            contBtn.textContent = "Lanjutkan jawaban";
            contBtn.disabled = state.isSending || state.isVerifying || navigator.onLine === false;
            contBtn.addEventListener("click", function () { continuePopup(idx); });
            act.appendChild(contBtn);
          }

          if (!state.isSending && idx === chat.messages.length - 1) {
            var rg = document.createElement("button");
            rg.type = "button";
            rg.className = "sp-btn-sm";
            rg.textContent = "Ulangi";
            rg.disabled = state.isSending || state.isVerifying || navigator.onLine === false;
            rg.addEventListener("click", function () { regeneratePopup(idx); });
            act.appendChild(rg);
          }

      return act;
    }

    function renderPopupMessages() {
      var chat = activeChat();
      msgsEl.innerHTML = "";
      if (!chat || !chat.messages.length) {
        var empty = document.createElement("div");
        empty.className = "sp-empty";
        empty.innerHTML =
          "<h4>Ily Sensei · Curiosity has no limits.</h4>" +
          "<p>Tanyakan apa saja mulai dari pengetahuan umum, coding, menulis, analisis gambar, hingga belajar bahasa Jepang atau klik <strong>Tanya Sensei</strong> di materi buku.</p>" +
          '<div class="sp-starter-list">' +
          '<button type="button" class="sp-starter-btn" data-sp-q="Jelaskan sesuatu yang sulit dengan sederhana.">Jelaskan sesuatu yang sulit dengan sederhana</button>' +
          '<button type="button" class="sp-starter-btn" data-sp-q="Bantu aku menulis kode atau menemukan ide kreatif.">Bantu menulis kode atau mencari ide</button>' +
          '<button type="button" class="sp-starter-btn" data-sp-q="Bantu aku belajar bahasa Jepang atau memahami materi JLPT.">Bantu belajar bahasa Jepang</button>' +
          "</div>";
        empty.querySelectorAll("[data-sp-q]").forEach(function (b) {
          b.addEventListener("click", function () {
            inputEl.value = b.getAttribute("data-sp-q") || "";
            autoSizeInput();
            updateSendBtn();
            inputEl.focus();
          });
        });
        msgsEl.appendChild(empty);
        return;
      }

      var missingIds = [];
      chat.messages.forEach(function (msg, idx) {
        var turn = document.createElement("div");
        turn.className = "sp-turn " + (msg.role === "user" ? "sp-turn-user" : "sp-turn-assistant");
        turn.dataset.msgId = msg.id;

        if (msg.role === "user") {
          var ub = document.createElement("div");
          ub.className = "sp-user-bubble";
          if (msg.contextLabel) {
            var c = document.createElement("div");
            c.className = "sp-user-ctx";
            c.textContent = msg.contextLabel;
            ub.appendChild(c);
            ub.appendChild(document.createElement("br"));
          }
          ub.appendChild(document.createTextNode(msg.content || ""));
          if (Array.isArray(msg.images) && msg.images.length) {
            var grid = document.createElement("div");
            grid.className = "sp-msg-imgs";
            msg.images.forEach(function (imgMetaItem, imgIdx) {
              var btn = document.createElement("button");
              btn.type = "button";
              btn.className = "sp-msg-img-btn";
              var imEl = document.createElement("img");
              imEl.alt = imgMetaItem.name || ("Gambar " + (imgIdx + 1));
              imEl.dataset.spMediaId = imgMetaItem.id;
              if (state.idbThumbCache[imgMetaItem.id]) imEl.src = state.idbThumbCache[imgMetaItem.id];
              else missingIds.push(imgMetaItem.id);
              btn.appendChild(imEl);
              btn.addEventListener("click", function () { openPopupImagesLightbox(msg.images, imgIdx, btn); });
              grid.appendChild(btn);
            });
            ub.appendChild(grid);
          }
          turn.appendChild(ub);
        } else {
          var isStream = state.isSending && state.streamingMsgId === msg.id;
          var rl = document.createElement("div");
          rl.className = "sp-role";
          rl.innerHTML = '<img class="sp-role-avatar" src="' + AVATAR_URL + '" alt="" aria-hidden="true"><span>Ily Sensei</span>';
          var bodyWrap = document.createElement("div");
          bodyWrap.className = "sp-assistant-body" + (msg.isError ? " is-error" : "");

          Core.syncThinkPanel(bodyWrap, null, msg, isStream, state.thinkOpen);

          var md = document.createElement("div");
          md.className = "md-body";
          var msgSources = (msg.webSearch && Array.isArray(msg.webSearch.sources)) ? msg.webSearch.sources : null;
          if (isStream && !msg.content) {
            md.innerHTML = '<p><em>Menyusun jawaban…</em><span class="sp-cursor"></span></p>';
          } else {
            Core.renderIncrementalMarkdown(md, msg.content || "", isStream, { sources: msgSources });
          }
          bodyWrap.appendChild(md);

          var wsWrap = document.createElement("div");
          wsWrap.className = "ws-container";
          var wsHtml = Core.buildWebSearchHtml(msg.webSearch);
          if (wsHtml) wsWrap.innerHTML = wsHtml;
          bodyWrap.appendChild(wsWrap);

          if (!isStream && (msg.isIncomplete || msg.aborted) && !msg.isError) {
            var incDiv = document.createElement("div");
            incDiv.className = "sp-incomplete-note";
            incDiv.textContent = msg.incompleteNote || (msg.aborted ? "Generasi dihentikan sebelum selesai." : "Jawaban belum selesai.");
            bodyWrap.appendChild(incDiv);
          }

          var act = buildPopupActions(chat, msg, idx);
          bodyWrap.appendChild(act);
          turn.appendChild(rl);
          turn.appendChild(bodyWrap);
        }
        msgsEl.appendChild(turn);
      });
      if (missingIds.length) {
        ensureMediaLoaded().then(function (Media) {
          if (!Media) return;
          Media.getThumbMap(missingIds).then(function (map) {
            Object.keys(map).forEach(function (id) {
              state.idbThumbCache[id] = map[id];
              var keys = Object.keys(state.idbThumbCache);
              if (keys.length > 50) delete state.idbThumbCache[keys[0]];
              var el = msgsEl.querySelector('img[data-sp-media-id="' + id + '"]');
              if (el && map[id]) el.src = map[id];
            });
          });
        });
      }
    }

    function finalizePopupTurnInPlace(chat, msg) {
      if (state.activeChatId !== chat.id || chat.messages.indexOf(msg) === -1) return false;
      var turn = msgsEl.querySelector('.sp-turn-assistant[data-msg-id="' + msg.id + '"]');
      var body = turn && turn.querySelector('.sp-assistant-body');
      var md = body && body.querySelector('.md-body');
      if (!body || !md) return false;
      body.classList.toggle('is-error', !!msg.isError);
      Core.syncThinkPanel(body, md, msg, false, state.thinkOpen);
      delete md.dataset.spPlaceholder;
      Core.renderIncrementalMarkdown(md, msg.content || '', false, { sources: (msg.webSearch && msg.webSearch.sources) || null });
      var ws = body.querySelector('.ws-container');
      if (ws) { var html = Core.buildWebSearchHtml(msg.webSearch); if (ws.innerHTML !== html) ws.innerHTML = html; }
      var old = body.querySelector('.sp-incomplete-note');
      if (old) old.remove();
      if ((msg.isIncomplete || msg.aborted) && !msg.isError) {
        var note = document.createElement('div'); note.className = 'sp-incomplete-note';
        note.textContent = msg.incompleteNote || (msg.aborted ? 'Generasi dihentikan sebelum selesai.' : 'Jawaban belum selesai.');
        body.insertBefore(note, body.querySelector('.sp-actions'));
      }
      chat.messages.forEach(function (m, idx) {
        if (m.role !== 'assistant') return;
        var t = msgsEl.querySelector('.sp-turn-assistant[data-msg-id="' + m.id + '"]');
        var act = t && t.querySelector('.sp-actions');
        if (act) act.replaceWith(buildPopupActions(chat, m, idx));
      });
      return true;
    }

    function updatePopupStreamingDom(chatId, assistantMsg) {
      if (state.activeChatId !== chatId) return;
      var turn = msgsEl.querySelector('.sp-turn-assistant[data-msg-id="' + assistantMsg.id + '"]');
      if (!turn) {
        renderPopupMessages();
        msgsEl.scrollTop = msgsEl.scrollHeight;
        return;
      }
      var stick = !state.userScrolledUp && (msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 90;
      var bodyWrap = turn.querySelector(".sp-assistant-body");
      var md = turn.querySelector(".md-body");
      if (bodyWrap && ((assistantMsg.reasoning && assistantMsg.reasoning.trim()) || (assistantMsg.thinkingUsed && !assistantMsg.content))) {
        Core.syncThinkPanel(bodyWrap, md, assistantMsg, true, state.thinkOpen);
      }
      var msgSources = (assistantMsg.webSearch && Array.isArray(assistantMsg.webSearch.sources)) ? assistantMsg.webSearch.sources : null;
      var mutated = false;
      if (md) {
        if (!assistantMsg.content) {
          if (!md.dataset.spPlaceholder) {
            md.dataset.spPlaceholder = "1";
            md.innerHTML = '<p><em>Menyusun jawaban…</em><span class="sp-cursor"></span></p>';
            mutated = true;
          }
        } else {
          if (md.dataset.spPlaceholder) delete md.dataset.spPlaceholder;
          mutated = Core.renderIncrementalMarkdown(md, assistantMsg.content, true, { sources: msgSources });
        }
      }
      if (bodyWrap) {
        var wsWrap = bodyWrap.querySelector(".ws-container");
        if (wsWrap) {
          var sig = assistantMsg.webSearch
            ? String(assistantMsg.webSearch.status || "") + ":" + (msgSources ? msgSources.length : 0)
            : "";
          if (wsWrap.dataset.wsSig !== sig) {
            wsWrap.dataset.wsSig = sig;
            wsWrap.innerHTML = Core.buildWebSearchHtml(assistantMsg.webSearch);
            mutated = true;
          }
        }
      }
      if (mutated && stick) msgsEl.scrollTop = msgsEl.scrollHeight;
    }

    msgsEl.addEventListener("scroll", function () {
      if (state.isSending && state.activeChatId === state.streamingChatId) {
        state.userScrolledUp = (msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) >= 90;
      }
    }, { passive: true });

    msgsEl.addEventListener("error", function (ev) {
      var img = ev.target;
      if (img && img.classList && img.classList.contains("ws-source-favicon")) {
        img.hidden = true;
        if (img.nextElementSibling) img.nextElementSibling.hidden = false;
      }
    }, true);

    msgsEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-copy-code]");
      if (!btn) return;
      var code = btn.closest(".md-code-wrap") && btn.closest(".md-code-wrap").querySelector("pre code");
      if (code) Core.copyToClipboard(code.textContent || "", btn, "Disalin");
    });

    async function runPopupRequest(chat, assistantMsg, payload, reqOpts) {
      if (state.isSending) return;
      state.isVerifying = false;
      state.isSending = true;
      state.streamingChatId = chat.id;
      state.streamingMsgId = assistantMsg.id;
      state.userScrolledUp = false;
      state.abortController = new AbortController();
      showErr("");
      setPopupEnso(state.thinkingMode ? "thinking" : "waiting");
      updateSendBtn();
      renderPopupMessages();
      msgsEl.scrollTop = msgsEl.scrollHeight;

      var clearTimers = function () {
        if (state.streamFlushTimer) { clearTimeout(state.streamFlushTimer); state.streamFlushTimer = null; }
        if (state.streamRaf) { cancelAnimationFrame(state.streamRaf); state.streamRaf = null; }
      };

      var networkStarted = false;
        var lastPaintTs = 0;
      var initialAnswer = assistantMsg.content || "", firstAnswerQueued = false;
      var flushTick = function () {
        state.streamFlushTimer = null;
        if (!state.isSending || state.streamingMsgId !== assistantMsg.id) return;
        state.streamRaf = requestAnimationFrame(function () {
          state.streamRaf = null;
          if (!state.isSending || state.streamingMsgId !== assistantMsg.id) return;
          lastPaintTs = performance.now();
          if (assistantMsg.content) setPopupEnso("responding");
          updatePopupStreamingDom(chat.id, assistantMsg);
        });
      };

      var tick = function () {
        if (!state.isSending || state.streamingMsgId !== assistantMsg.id) return;
        if (!firstAnswerQueued && assistantMsg.content && assistantMsg.content !== initialAnswer) {
          firstAnswerQueued = true;
          if (state.streamFlushTimer) { clearTimeout(state.streamFlushTimer); state.streamFlushTimer = null; }
          if (!state.streamRaf) flushTick();
          return;
        }
        if (state.streamFlushTimer || state.streamRaf) return;
        var elapsed = performance.now() - lastPaintTs;
        var waitMs = elapsed >= 36 ? 0 : (36 - elapsed);
        if (!waitMs) flushTick();
        else state.streamFlushTimer = setTimeout(flushTick, waitMs);
      };

      try {
        // The message is already visible. Verify only before the network request.
        var preparationTasks = [];
        if (reqOpts && reqOpts.verifyBeforeSend) {
          preparationTasks.push((async function () {
          var verifySignal = state.abortController.signal;
          var cancelGate = function () { tsGate.cancel(); };
          state.isVerifying = true;
          verifySignal.addEventListener("abort", cancelGate, { once: true });
          try {
            if (verifySignal.aborted) throw new DOMException("Dibatalkan", "AbortError");
            var themeNow = (document.documentElement.getAttribute("data-theme") || "light") === "dark" ? "dark" : "light";
            if (state.tsTheme && state.tsTheme !== themeNow) tsGate.invalidateWidget();
            state.tsTheme = themeNow;
            payload.token = await tsGate.acquire();
            if (verifySignal.aborted) throw new DOMException("Dibatalkan", "AbortError");
            if (!payload.token) throw new Error("Verifikasi keamanan gagal. Tekan Ulangi untuk mencoba lagi.");
          } catch (err) {
            if (verifySignal.aborted || (err && err.code === "ts_cancelled")) {
              throw new DOMException("Dibatalkan", "AbortError");
            }
            throw err;
          } finally {
            state.isVerifying = false;
            verifySignal.removeEventListener("abort", cancelGate);
          }
                  })());
        }
        if (reqOpts && reqOpts.mediaReady) preparationTasks.push(reqOpts.mediaReady);
        if (reqOpts && reqOpts.prepareMedia) preparationTasks.push(Promise.resolve().then(reqOpts.prepareMedia));
        try { await Promise.all(preparationTasks); }
        catch (error) { tsGate.cancel(); await Promise.allSettled(preparationTasks); throw error; }
        if (state.abortController.signal.aborted) throw new DOMException("Dibatalkan", "AbortError");
        networkStarted = true;
        await Core.executeChatRequest({
          payload: payload,
          assistantMsg: assistantMsg,
          appendContinuation: Boolean(reqOpts && reqOpts.appendContinuation),
          signal: state.abortController.signal,
          onProgress: tick
        });
        setPopupEnso("idle");
        if (assistantMsg.isIncomplete && assistantMsg.incompleteNote) {
          showErr(assistantMsg.incompleteNote);
        }
      } catch (err) {
          if (!networkStarted && reqOpts && reqOpts.previousMessages) {
            chat.messages = reqOpts.previousMessages;
            showErr((err && err.message) || "Permintaan dibatalkan."); setPopupEnso("idle");
          } else if (err && err.name === "AbortError") {
          assistantMsg.aborted = true;
          assistantMsg.finishReason = "user";
          if (assistantMsg.content && assistantMsg.content.trim()) {
            assistantMsg.isIncomplete = true;
            assistantMsg.incompleteNote = "Generasi dihentikan sebelum selesai.";
          } else {
            assistantMsg.content = "_Dihentikan._";
            assistantMsg.isIncomplete = false;
          }
          setPopupEnso("idle");
        } else {
          var errMsg = (err && err.message) || "Terjadi gangguan jaringan.";
          if (assistantMsg.content && assistantMsg.content.trim()) {
            assistantMsg.isIncomplete = true;
            assistantMsg.finishReason = assistantMsg.finishReason || "network";
            assistantMsg.incompleteNote = errMsg;
            showErr(errMsg);
            setPopupEnso("idle");
          } else {
            assistantMsg.isError = true;
            assistantMsg.content = errMsg;
            showErr(errMsg);
            setPopupEnso("error");
          }
        }
      } finally {
        clearTimers();
        state.isSending = false;
        state.streamingChatId = null;
        state.streamingMsgId = null;
        state.abortController = null;
        chat.updatedAt = Date.now();
        savePopupChats();
        if (state.activeChatId === chat.id) {
          if (!finalizePopupTurnInPlace(chat, assistantMsg)) renderPopupMessages();
          if (!state.userScrolledUp) msgsEl.scrollTop = msgsEl.scrollHeight;
        }
        updateSendBtn();
      }
    }

    async function sendPopup() {
      if (state.isSending || state.isVerifying) return;
      var q = inputEl.value.trim();
      var pendingImgs = state.attachedImages.slice();
      if (!q && !pendingImgs.length) return;
      if (typeof navigator.onLine === "boolean" && !navigator.onLine) {
        showErr("Anda sedang offline.");
        return;
      }
      showErr("");
      // Capture the message immediately; the request verifies after it is rendered.

      var chat = activeChat();
      var effQ = q || "Tolong analisis dan jelaskan isi lampiran gambar ini.";
      var modeCfg = Core.MODE_CONFIG.umum;
      var ctxParts = [];
      if (modeCfg && modeCfg.ctx) ctxParts.push(modeCfg.ctx);
      if (state.attachedContext && state.attachedContext.context) ctxParts.push(state.attachedContext.context);

      var uMsgId = Core.genId("u");
      var imgMetas = pendingImgs.map(function (im) {
        state.idbThumbCache[im.id] = im.thumbUrl || im.dataUrl;
        return { id: im.id, name: im.name, width: im.width, height: im.height };
      });
      var mediaReady = pendingImgs.length ? Promise.resolve().then(async function () {
        var Media = await ensureMediaLoaded();
        if (Media && Media.putImages) {
          await Media.putImages(pendingImgs.map(function (im) {
            return { id: im.id, chatId: chat.id, msgId: uMsgId, name: im.name, thumbUrl: im.thumbUrl, viewerDataUrl: im.viewerDataUrl || im.dataUrl, dataUrl: im.dataUrl, width: im.width, height: im.height };
          }));
        }
      }).catch(function (err) { console.warn("Ily Sensei: image storage failed", err && err.name); }) : null;

      var uMsg = {
        id: uMsgId,
        role: "user",
        content: effQ,
        contextLabel: state.attachedContext ? state.attachedContext.title : "",
        rawContext: state.attachedContext ? state.attachedContext.context : "",
        images: imgMetas
      };
      var aMsg = {
        id: Core.genId("a"),
        role: "assistant",
        content: "",
        reasoning: "",
        thinkingUsed: state.thinkingMode
      };
      if (!chat.messages.length && !chat.customTitle) {
        chat.title = Core.deriveDeterministicTitle(effQ, uMsg.contextLabel);
      }
      var hist = Core.buildBoundedHistory(chat.messages);
      chat.messages.push(uMsg, aMsg);

      var dataUrls = pendingImgs.map(function (im) { return im.dataUrl; }).filter(Boolean);
      var payload = {
        question: effQ,
        context: Core.clampText(ctxParts.join("\n\n"), Core.MAX_CONTEXT_CHARS),
        history: hist,
        thinking: state.thinkingMode,
        search: state.searchMode,
        stream: true,
        token: ""
      };
      if (dataUrls.length === 1) {
        payload.image = dataUrls[0];
        payload.images = dataUrls;
      } else if (dataUrls.length > 1) {
        payload.images = dataUrls;
      }

      inputEl.value = "";
      state.attachedImages = [];
      autoSizeInput();
      renderImgBar();
      savePopupChats();
      runPopupRequest(chat, aMsg, payload, { verifyBeforeSend: true, mediaReady: mediaReady });
    }

    async function regeneratePopup(idx) {
      if (state.isSending || state.isVerifying) return;
      var chat = activeChat();
      var uMsg = chat && chat.messages[idx - 1];
      if (!uMsg || uMsg.role !== "user") return;
      var previousMessages = chat.messages.slice();
      chat.messages = chat.messages.slice(0, idx);
      var aMsg = { id: Core.genId("a"), role: "assistant", content: "", reasoning: "", thinkingUsed: state.thinkingMode };
      var hist = Core.buildBoundedHistory(chat.messages.slice(0, idx - 1));
      chat.messages.push(aMsg);

      var payload = {
        question: uMsg.content,
        context: Core.clampText(uMsg.rawContext || "", Core.MAX_CONTEXT_CHARS),
        history: hist,
        thinking: state.thinkingMode,
        search: state.searchMode,
        stream: true,
        token: ""
      };

        var prepareMedia = async function () {
      if (Array.isArray(uMsg.images) && uMsg.images.length) {
        var Media = await ensureMediaLoaded();
        if (!Media || !Media.getImage) throw new Error("Lampiran lama tidak dapat dibuka.");
        if (Media && Media.getImage) {
          var loaded = [];
          for (var i = 0; i < uMsg.images.length; i++) {
            var rec = await Media.getImage(uMsg.images[i].id);
            if (rec) {
              var srcUrl = rec.fallbackUrl;
              if (!srcUrl && rec.blob) {
                srcUrl = await new Promise(function (res) {
                  var r = new FileReader();
                  r.onload = function () { res(String(r.result || "")); };
                  r.onerror = function () { res(""); };
                  r.readAsDataURL(rec.blob);
                });
              }
              if (srcUrl) loaded.push(srcUrl);
            }
          }
          if (loaded.length !== uMsg.images.length) throw new Error("Lampiran lama tidak lengkap. Unggah kembali gambar.");
          if (loaded.length === 1) {
            payload.image = loaded[0];
            payload.images = loaded;
          } else if (loaded.length > 1) {
            payload.images = loaded;
          }
        }
      }

        };

      // Persist only after preflight succeeds or the request settles.
      runPopupRequest(chat, aMsg, payload, { verifyBeforeSend: true, prepareMedia: prepareMedia, previousMessages: previousMessages });
    }

    async function continuePopup(idx) {
      if (state.isSending || state.isVerifying) return;
      var chat = activeChat();
      var uMsg = chat && chat.messages[idx - 1];
      var aMsg = chat && chat.messages[idx];
      if (!uMsg || uMsg.role !== "user" || !aMsg || aMsg.role !== "assistant") return;
      if (!aMsg.content || !aMsg.content.trim()) return;


      var maxPerMsg = Core.MAX_HISTORY_MESSAGE_CHARS || 4000;
      var maxMsgs = Core.MAX_HISTORY_MESSAGES || 12;
      var hist = Core.buildBoundedHistory(chat.messages.slice(0, idx - 1), {
        maxMessages: Math.max(1, maxMsgs - 2)
      });
      hist.push({ role: "user", content: Core.clampText(uMsg.content || "", maxPerMsg) });
      hist.push({ role: "assistant", content: String(aMsg.content || "").slice(-maxPerMsg) });

      aMsg.aborted = false;
      aMsg.isIncomplete = false;
      aMsg.incompleteNote = "";
      aMsg.finishReason = "";
      showErr("");

      var payload = {
        question: "Lanjutkan jawaban sebelumnya tepat dari kata atau baris terakhir tanpa mengulang bagian yang sudah ditulis.",
        context: Core.clampText(uMsg.rawContext || "", Core.MAX_CONTEXT_CHARS),
        history: hist,
        thinking: state.thinkingMode,
        search: "off",
        stream: true,
        token: ""
      };

      savePopupChats();
      runPopupRequest(chat, aMsg, payload, { appendContinuation: true, verifyBeforeSend: true });
    }

    var lastSpVal = "";
    function autoSizeInput() {
      var val = inputEl.value || "";
      if (val === lastSpVal) return;
      lastSpVal = val;
      if (!val || (val.indexOf("\n") === -1 && val.length < 36)) {
        inputEl.style.height = "36px";
        return;
      }
      inputEl.style.height = "auto";
      inputEl.style.height = Math.min(120, Math.max(36, inputEl.scrollHeight)) + "px";
    }

    inputEl.addEventListener("focus", prewarmPopupVerification);
    inputEl.addEventListener("input", function () { autoSizeInput(); updateSendBtn(); });
    inputEl.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        if (!btnSend.disabled) sendPopup();
      }
    });
    btnSend.addEventListener("click", sendPopup);
    btnStop.addEventListener("click", function () {
      if (state.isVerifying && !state.isSending) { cancelPopupVerification(); return; }
      if (state.abortController) state.abortController.abort();
    });

    window.addEventListener("pagehide", function () {
      var wasSending = state.isSending;
      if (state.streamFlushTimer) { clearTimeout(state.streamFlushTimer); state.streamFlushTimer = null; }
      if (state.streamRaf) { cancelAnimationFrame(state.streamRaf); state.streamRaf = null; }
      if (state.abortController) {
        try { state.abortController.abort(); } catch (_) {}
        state.abortController = null;
      }
      if (wasSending) savePopupChats();
    });

    btnInstant.addEventListener("click", function () {
      state.thinkingMode = false;
      btnInstant.classList.add("is-active");
      btnThinking.classList.remove("is-active");
    });
    btnThinking.addEventListener("click", function () {
      state.thinkingMode = true;
      btnThinking.classList.add("is-active");
      btnInstant.classList.remove("is-active");
    });

    if (btnSearch && searchMenuEl) {
      btnSearch.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var nextOpen = searchMenuEl.hidden;
        searchMenuEl.hidden = !nextOpen;
        btnSearch.setAttribute("aria-expanded", String(nextOpen));
      });
      searchMenuEl.querySelectorAll("[data-sp-set-search]").forEach(function (opt) {
        opt.addEventListener("click", function () {
          setPopupSearchMode(opt.getAttribute("data-sp-set-search"));
          searchMenuEl.hidden = true;
          btnSearch.setAttribute("aria-expanded", "false");
        });
      });
      modal.addEventListener("click", function (ev) {
        if (!searchMenuEl.hidden && searchWrapEl && !searchWrapEl.contains(ev.target)) {
          searchMenuEl.hidden = true;
          btnSearch.setAttribute("aria-expanded", "false");
        }
      });
    }

    modal.querySelector("#sp-new-chat").addEventListener("click", function () {
      cancelPopupVerification();
      if (state.isSending) return;
      var cur = activeChat();
      if (cur && !cur.messages.length) return;
      var fresh = { id: Core.genId("chat"), title: "Percakapan Baru", mode: "umum", updatedAt: Date.now(), messages: [] };
      state.attachedImages = [];
      state.attachedContext = null;
      state.chats.unshift(fresh);
      state.activeChatId = fresh.id;
      state.thinkOpen = {};
      renderImgBar();
      savePopupChats();
      renderPopupMessages();
    });

    modal.querySelector("#sp-fullpage-link").addEventListener("click", function () {
      savePopupChats();
      if (state.attachedContext) savePendingForFullPage(state.attachedContext);
    });

    function openPopup(opts) {
      if (!state.isSending && !state.isVerifying) loadPopupChats();
      if (opts && opts.contextPayload) {
        var cur = activeChat();
        if (cur && cur.messages.length > 0) {
          var fresh = { id: Core.genId("chat"), title: "Percakapan Baru", mode: opts.contextPayload.mode || "umum", updatedAt: Date.now(), messages: [] };
          state.chats.unshift(fresh);
          state.activeChatId = fresh.id;
          savePopupChats();
        }
        state.attachedContext = opts.contextPayload;
        if (opts.contextPayload.suggestedQuestion && !inputEl.value.trim()) {
          inputEl.value = opts.contextPayload.suggestedQuestion;
        }
      }
      if (opts && opts.prompt) {
        inputEl.value = opts.prompt;
      }
      state.isOpen = true;
      modal.hidden = false;
      backdrop.hidden = false;
      fab.hidden = true;
      renderContextBar();
      renderImgBar();
      renderPopupMessages();
      autoSizeInput();
      ensureMediaLoaded();
      ensureTurnstileLoaded();
      prewarmPopupVerification();
      updateSendBtn();
      setTimeout(function () { inputEl.focus(); }, 30);
    }

    function closePopup() {
      cancelPopupVerification();
      state.isOpen = false;
      modal.hidden = true;
      backdrop.hidden = true;
      fab.hidden = false;
    }

    fab.addEventListener("click", function () { openPopup(); });
    modal.querySelector("#sp-close-btn").addEventListener("click", closePopup);
    backdrop.addEventListener("click", closePopup);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && state.isOpen) closePopup();
    });

    return { openPopup: openPopup, closePopup: closePopup };
  }

  function handleTriggerClick(ev, payload) {
    savePendingForFullPage(payload);
    // Allow Ctrl/Cmd/Shift/Middle click to open full /ily-sensei/ page in new tab
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button === 1) {
      return;
    }
    ev.preventDefault();
    if (popupController) {
      popupController.openPopup({ contextPayload: payload });
    } else {
      window.location.href = SENSEI_URL + "?from=" + encodeURIComponent(payload.sourceBook || "book");
    }
  }

  // ==================== NIHONGO NO MORI N3 ====================
  function enhanceMoriContainer(root) {
    if (!root || !root.querySelectorAll) return;

    root.querySelectorAll(".grammar-card").forEach(function (card) {
      if (card.dataset.senseiBound === "1") return;
      var header = card.querySelector(".grammar-header");
      if (!header) return;
      card.dataset.senseiBound = "1";

      var num = (card.querySelector(".grammar-num") || {}).textContent || "";
      var pattern = cleanRubyText(card.querySelector(".grammar-pattern"));
      var shortId = cleanRubyText(card.querySelector(".grammar-short-id"));

      var link = document.createElement("a");
      link.href = SENSEI_URL + "?from=mori";
      link.className = "sensei-trigger sensei-grammar-btn no-print";
      link.title = "Tanya Ily Sensei tentang pola tata bahasa ini";
      link.innerHTML = makeSvgChatIcon(13) + "<span>Tanya Sensei</span>";
      link.addEventListener("click", function (ev) {
        var metaText = cleanRubyText(card.querySelector(".grammar-meta"));
        var exText = cleanRubyText(card.querySelector(".examples-list"));
        var noteText = cleanRubyText(card.querySelector(".grammar-note"));
        var fullCtx = [
          "Buku: Nihongo no Mori N3 (Tata Bahasa)",
          "Pola " + num.trim() + ": " + pattern + (shortId ? " · " + shortId : ""),
          metaText ? "Detail:\n" + metaText : "",
          exText ? "Contoh Kalimat:\n" + exText : "",
          noteText ? "Catatan:\n" + noteText : ""
        ].filter(Boolean).join("\n\n");

        handleTriggerClick(ev, {
          sourceBook: "mori",
          mode: "umum",
          title: "Grammar " + num.trim() + " " + pattern,
          context: clamp(fullCtx, 3600),
          suggestedQuestion: "Jelaskan pola tata bahasa " + pattern + " secara mendalam, kapan dipakai, dan bedanya dengan pola yang mirip.",
          quickPrompts: [
            "Jelaskan perbedaan dengan pola sinonim yang sering tertukar",
            "Beri 3 contoh kalimat baru level N3 beserta artinya",
            "Buatkan 2 soal pilihan ganda untuk pola " + pattern
          ]
        });
      });
      header.appendChild(link);
    });

    root.querySelectorAll(".question-block, .question-item").forEach(function (qEl) {
      if (qEl.dataset.senseiBound === "1") return;
      qEl.dataset.senseiBound = "1";

      var bar = document.createElement("div");
      bar.className = "sensei-block-bar no-print";
      var link = document.createElement("a");
      link.href = SENSEI_URL + "?from=mori";
      link.className = "sensei-trigger sensei-inline-btn";
      link.title = "Tanya Ily Sensei untuk membahas soal ini";
      link.innerHTML = makeSvgChatIcon(13) + "<span>Jelaskan dengan AI</span>";

      link.addEventListener("click", function (ev) {
        var parentSet = qEl.closest(".exercise-set, .example-box, .sub-section, .chapter-section");
        var setTitle = parentSet ? cleanRubyText(parentSet.querySelector("h2, h3, h4, .set-title")) : "";
        var inst = parentSet ? cleanRubyText(parentSet.querySelector(".q-instruction")) : "";
        var prevPassage = qEl.previousElementSibling && qEl.previousElementSibling.classList && qEl.previousElementSibling.classList.contains("reading-passage")
          ? cleanRubyText(qEl.previousElementSibling)
          : "";
        var qText = cleanRubyText(qEl);
        var fullCtx = [
          "Buku: Nihongo no Mori N3 (Latihan Soal)",
          setTitle ? "Bagian: " + setTitle : "",
          inst ? "Instruksi: " + inst : "",
          prevPassage ? "Teks Bacaan:\n" + prevPassage : "",
          "Soal:\n" + qText
        ].filter(Boolean).join("\n\n");

        handleTriggerClick(ev, {
          sourceBook: "mori",
          mode: "umum",
          title: setTitle ? clamp(setTitle, 48) : "Latihan Soal Nihongo no Mori",
          context: clamp(fullCtx, 3600),
          suggestedQuestion: "Tolong bahas soal ini langkah demi langkah: mengapa jawaban benarnya itu dan mengapa pilihan lain salah?",
          quickPrompts: [
            "Kenapa pilihan jawabannya begitu? Jelaskan tiap opsi",
            "Bedah kosakata & tata bahasa penting di soal ini",
            "Berikan 1 soal latihan tambahan yang sejenis"
          ]
        });
      });
      bar.appendChild(link);
      qEl.appendChild(bar);
    });

    root.querySelectorAll(".reading-passage").forEach(function (passEl) {
      if (passEl.dataset.senseiBound === "1") return;
      passEl.dataset.senseiBound = "1";

      var bar = document.createElement("div");
      bar.className = "sensei-block-bar no-print";
      var link = document.createElement("a");
      link.href = SENSEI_URL + "?from=mori";
      link.className = "sensei-trigger sensei-inline-btn";
      link.title = "Bedah teks bacaan dengan Ily Sensei";
      link.innerHTML = makeSvgChatIcon(13) + "<span>Bedah Teks dengan AI</span>";

      link.addEventListener("click", function (ev) {
        var passageText = cleanRubyText(passEl);
        var nextEl = passEl.nextElementSibling;
        var transText = nextEl && nextEl.classList && nextEl.classList.contains("passage-trans-box")
          ? cleanRubyText(nextEl)
          : "";
        var sec = passEl.closest(".sub-section, .chapter-section");
        var secTitle = sec ? cleanRubyText(sec.querySelector("h2, h3")) : "Pemahaman Bacaan (Dokkai)";
        var fullCtx = [
          "Buku: Nihongo no Mori N3 (Dokkai)",
          "Bagian: " + secTitle,
          "Teks Jepang:\n" + passageText,
          transText ? "Terjemahan:\n" + transText : ""
        ].filter(Boolean).join("\n\n");

        handleTriggerClick(ev, {
          sourceBook: "mori",
          mode: "umum",
          title: clamp("Dokkai: " + secTitle, 48),
          context: clamp(fullCtx, 3600),
          suggestedQuestion: "Tolong bedah struktur kalimat, kata sambung, dan kosakata kunci pada bacaan ini.",
          quickPrompts: [
            "Bedah struktur kalimat & kata penghubung penting",
            "Daftar kosakata & pola N3 penting di teks ini",
            "Apa ide pokok dan poin utama yang ingin disampaikan penulis?"
          ]
        });
      });
      bar.appendChild(link);
      passEl.appendChild(bar);
    });
  }

  function initMori() {
    var bookContent = document.getElementById("book-content") || document.body;
    enhanceMoriContainer(bookContent);
    var timer = null;
    new MutationObserver(function () {
      if (timer) return;
      timer = requestAnimationFrame(function () {
        timer = null;
        enhanceMoriContainer(bookContent);
      });
    }).observe(bookContent, { childList: true, subtree: true });
  }

  // ==================== N3 TANGO 2000 ====================
  function extractTangoCardContext(el) {
    var id = el.getAttribute("data-word-id") || "";
    var wordEl = el.querySelector(".word-jp, .row-jp");
    var readEl = el.querySelector(".word-reading, .row-reading");
    var meanEl = el.querySelector(".word-meaning, .row-col-meaning span");
    var posList = [];
    el.querySelectorAll(".pos-tag").forEach(function (p) { posList.push(p.textContent.trim()); });
    var examples = [];
    el.querySelectorAll(".example-item").forEach(function (ex) {
      var jp = cleanRubyText(ex.querySelector(".example-jp"));
      var idTxt = cleanRubyText(ex.querySelector(".example-id"));
      if (jp) examples.push(jp + (idTxt ? " -> " + idTxt : ""));
    });
    var noteEl = el.querySelector(".note-box");
    var relEl = el.querySelector(".related-list");
    var word = wordEl ? wordEl.textContent.trim() : "";
    var reading = readEl ? readEl.textContent.trim() : "";
    var meaning = meanEl ? meanEl.textContent.trim() : "";

    var fullCtx = [
      "Buku: N3 Tango 2000 Bahasa Indonesia",
      "Entri #" + id + ": " + word + (reading ? " (" + reading + ")" : "") + (posList.length ? " [" + posList.join(", ") + "]" : ""),
      "Arti: " + meaning,
      examples.length ? "Contoh Kalimat:\n" + examples.join("\n") : "",
      relEl ? "Kata Terkait:\n" + cleanRubyText(relEl) : "",
      noteEl ? "Catatan:\n" + cleanRubyText(noteEl) : ""
    ].filter(Boolean).join("\n\n");

    return {
      sourceBook: "tango",
      mode: "kanji",
      title: "#" + id + " " + word + (meaning ? " · " + clamp(meaning, 28) : ""),
      context: clamp(fullCtx, 3600),
      suggestedQuestion: "Jelaskan nuansa penggunaan kata " + word + (reading ? " (" + reading + ")" : "") + ", kolokasi alaminya, dan bedanya dengan sinonim yang mirip.",
      quickPrompts: [
        "Jelaskan nuansa & kolokasi umum kata " + word,
        "Beri 2 contoh kalimat percakapan N3 memakai " + word,
        "Bedah kanji penyusun kata " + word + " dan bacaannya"
      ]
    };
  }

  function enhanceTangoContainer(root) {
    if (!root || !root.querySelectorAll) return;

    root.querySelectorAll(".word-card, .word-row-item").forEach(function (card) {
      if (card.dataset.senseiBound === "1") return;
      var actions = card.querySelector(".word-actions, .row-col-actions");
      if (!actions) return;
      card.dataset.senseiBound = "1";

      var link = document.createElement("a");
      link.href = SENSEI_URL + "?from=tango";
      link.className = "icon-btn-sm sensei-tango-btn no-print";
      link.title = "Tanya Ily Sensei tentang kata ini";
      link.setAttribute("aria-label", "Tanya Ily Sensei tentang kata ini");
      link.innerHTML = makeSvgChatIcon(15);
      link.addEventListener("click", function (ev) {
        ev.stopPropagation();
        handleTriggerClick(ev, extractTangoCardContext(card));
      });

      var expandBtn = actions.querySelector(".btn-expand-row");
      if (expandBtn) actions.insertBefore(link, expandBtn);
      else actions.appendChild(link);
    });

    root.querySelectorAll(".bonus-group").forEach(function (bg) {
      if (bg.dataset.senseiBound === "1") return;
      bg.dataset.senseiBound = "1";

      var title = cleanRubyText(bg.querySelector(".bonus-group-title")) || cleanRubyText(bg.querySelector(".bonus-group-sub")) || "Kolom Tambahan N3";
      var head = document.createElement("div");
      head.className = "sensei-bonus-head no-print";
      var link = document.createElement("a");
      link.href = SENSEI_URL + "?from=tango";
      link.className = "sensei-trigger sensei-inline-btn";
      link.innerHTML = makeSvgChatIcon(13) + "<span>Tanya Sensei</span>";
      link.addEventListener("click", function (ev) {
        var ctxText = "Buku: N3 Tango 2000 (Kolom Tambahan)\n\n" + cleanRubyText(bg);
        handleTriggerClick(ev, {
          sourceBook: "tango",
          mode: "kanji",
          title: clamp("Kolom Tambahan: " + title, 48),
          context: clamp(ctxText, 3600),
          suggestedQuestion: "Jelaskan poin penting dari kelompok kosakata tambahan ini dan cara membedakan pemakaiannya dalam kalimat.",
          quickPrompts: [
            "Ringkas perbedaan fungsi kata di daftar ini",
            "Beri contoh kalimat N3 yang sering keluar di ujian"
          ]
        });
      });

      head.appendChild(link);
      bg.insertBefore(head, bg.firstChild);
    });
  }

  function initTango() {
    var appContent = document.getElementById("app-content") || document.body;
    enhanceTangoContainer(appContent);
    var timer = null;
    new MutationObserver(function () {
      if (timer) return;
      timer = requestAnimationFrame(function () {
        timer = null;
        enhanceTangoContainer(appContent);
      });
    }).observe(appContent, { childList: true, subtree: true });
  }

  function bindGlobalPopupButtons() {
    document.addEventListener("click", function (ev) {
      var openBtn = ev.target.closest("[data-open-sensei-popup]");
      if (openBtn && popupController) {
        ev.preventDefault();
        popupController.openPopup();
        return;
      }
      var promptBtn = ev.target.closest("[data-sensei-popup-prompt]");
      if (promptBtn && popupController) {
        ev.preventDefault();
        popupController.openPopup({ prompt: promptBtn.getAttribute("data-sensei-popup-prompt") || "" });
      }
    });
  }

  function boot() {
    injectStyles();
    popupController = createPopupWidget();
    bindGlobalPopupButtons();
    if (isTango) initTango();
    if (isMori) initMori();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
