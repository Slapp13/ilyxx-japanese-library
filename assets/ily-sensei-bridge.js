(function () {
  "use strict";

  var LS_PENDING_CONTEXT = "ily_sensei_pending_context_v1";
  var scriptEl = document.currentScript;
  var baseAttr = (scriptEl && scriptEl.getAttribute("data-sensei-base")) || "../ily-sensei/";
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
      ".sensei-trigger {",
      "  display: inline-flex;",
      "  align-items: center;",
      "  gap: 5px;",
      "  font-family: inherit;",
      "  font-size: 0.76rem;",
      "  font-weight: 700;",
      "  line-height: 1.2;",
      "  text-decoration: none;",
      "  cursor: pointer;",
      "  border-radius: 6px;",
      "  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;",
      "  user-select: none;",
      "}",
      ".sensei-grammar-btn {",
      "  padding: 4px 9px;",
      "  background: rgba(255, 255, 255, 0.16);",
      "  color: #FFFFFF;",
      "  border: 1px solid rgba(255, 255, 255, 0.36);",
      "  margin-left: 8px;",
      "  flex-shrink: 0;",
      "}",
      ".sensei-grammar-btn:hover {",
      "  background: rgba(255, 255, 255, 0.28);",
      "  color: #FFFFFF;",
      "}",
      ".sensei-block-bar {",
      "  display: flex;",
      "  justify-content: flex-end;",
      "  margin-top: 8px;",
      "}",
      ".sensei-inline-btn {",
      "  padding: 4px 10px;",
      "  background: var(--surface, #FFFFFF);",
      "  color: var(--primary, var(--accent, #15803D));",
      "  border: 1px solid var(--border-strong, #CBD5E1);",
      "}",
      ".sensei-inline-btn:hover {",
      "  background: var(--primary-soft, var(--accent-soft, #DCFCE7));",
      "  border-color: var(--primary, var(--accent, #15803D));",
      "}",
      ".sensei-tango-btn {",
      "  color: var(--accent, #BE185D);",
      "}",
      ".sensei-tango-btn:hover {",
      "  background: var(--accent-soft, rgba(190, 24, 93, 0.12));",
      "  border-color: var(--accent, #BE185D);",
      "}",
      ".sensei-bonus-head {",
      "  display: flex;",
      "  justify-content: flex-end;",
      "  margin-bottom: 6px;",
      "}",
      "@media print {",
      "  .sensei-trigger, .sensei-block-bar, .sensei-bonus-head { display: none !important; }",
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
    return String(clone.textContent || "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function clamp(str, max) {
    var s = String(str || "").trim();
    if (s.length <= max) return s;
    return s.slice(0, max - 12).trimEnd() + "…";
  }

  function storeAndNavigate(ev, payload) {
    try {
      payload.returnUrl = window.location.href;
      payload.createdAt = Date.now();
      localStorage.setItem(LS_PENDING_CONTEXT, JSON.stringify(payload));
    } catch (_) {}
    // Allow native Ctrl/Cmd/middle click to open new tab seamlessly
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button === 1) {
      return;
    }
    ev.preventDefault();
    window.location.href = SENSEI_URL + "?from=" + encodeURIComponent(payload.sourceBook || "book");
  }

  function makeSvgChatIcon(size) {
    var s = size || 13;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  }

  // ==================== NIHONGO NO MORI N3 ====================
  function enhanceMoriContainer(root) {
    if (!root || !root.querySelectorAll) return;

    // 1. Grammar Cards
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
          "Pola " + num.trim() + ": " + pattern + (shortId ? " — " + shortId : ""),
          metaText ? "Detail:\n" + metaText : "",
          exText ? "Contoh Kalimat:\n" + exText : "",
          noteText ? "Catatan:\n" + noteText : ""
        ].filter(Boolean).join("\n\n");

        storeAndNavigate(ev, {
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

    // 2. Exercise Question Blocks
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

        storeAndNavigate(ev, {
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

    // 3. Reading Passages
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

        storeAndNavigate(ev, {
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
    var observer = new MutationObserver(function () {
      if (timer) return;
      timer = requestAnimationFrame(function () {
        timer = null;
        enhanceMoriContainer(bookContent);
      });
    });
    observer.observe(bookContent, { childList: true, subtree: true });
  }

  // ==================== N3 TANGO 2000 ====================
  function extractTangoCardContext(el) {
    var id = el.getAttribute("data-word-id") || "";
    var wordEl = el.querySelector(".word-jp, .row-jp");
    var readEl = el.querySelector(".word-reading, .row-reading");
    var meanEl = el.querySelector(".word-meaning, .row-col-meaning span");
    var posEls = el.querySelectorAll(".pos-tag");
    var posList = [];
    posEls.forEach(function (p) { posList.push(p.textContent.trim()); });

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
      title: "#" + id + " " + word + (meaning ? " — " + clamp(meaning, 28) : ""),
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

    // 1. Word cards & list rows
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
        storeAndNavigate(ev, extractTangoCardContext(card));
      });

      var expandBtn = actions.querySelector(".btn-expand-row");
      if (expandBtn) actions.insertBefore(link, expandBtn);
      else actions.appendChild(link);
    });

    // 2. Bonus groups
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
        storeAndNavigate(ev, {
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
    var observer = new MutationObserver(function () {
      if (timer) return;
      timer = requestAnimationFrame(function () {
        timer = null;
        enhanceTangoContainer(appContent);
      });
    });
    observer.observe(appContent, { childList: true, subtree: true });
  }

  // Boot
  injectStyles();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      if (isTango) initTango();
      if (isMori) initMori();
    });
  } else {
    if (isTango) initTango();
    if (isMori) initMori();
  }
})();
