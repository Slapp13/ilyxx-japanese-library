(function (global) {
  "use strict";

  var API_ENDPOINT = "https://ily-sensei.ilyasbayanulhaq130207.workers.dev/api/chat";
  var TURNSTILE_SITE_KEY = "0x4AAAAAAGmb3NfnPSSaudfn";
  var TURNSTILE_ACTION = "ai_chat";
  var MODEL_ID = "@cf/google/gemma-4-26b-a4b-it";
  var KATEX_CSS_URL = "https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css";
  var KATEX_JS_URL = "https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.js";
  var CONNECT_TIMEOUT_MS = 300000;
  var STREAM_IDLE_TIMEOUT_MS = 600000;
  var FINISH_GRACE_MS = 450;
  var MAX_KATEX_CACHE = 450;
  var MAX_IMAGES_PER_MESSAGE = 10;
  var MAX_TOTAL_IMAGE_CHARS = 1320000;
  var MAX_CONTEXT_CHARS = 3800;
  var MAX_HISTORY_MESSAGES = 12;
  var MAX_HISTORY_MESSAGE_CHARS = 4000;
  var MAX_HISTORY_TOTAL_CHARS = 16000;

  var LS_KEYS = {
    THEME: "jlpt_n3_theme",
    CHATS: "ily_sensei_chats_v1",
    ACTIVE_CHAT: "ily_sensei_active_chat_v1",
    PENDING_CONTEXT: "ily_sensei_pending_context_v1",
    UI_PREFS: "ily_sensei_ui_prefs_v1",
    SAVED_VOCAB: "ily_sensei_saved_vocab_v1"
  };

  // Concise system-level Humanizer guidance appended only when mode/context benefits (no extra API call)
  var HUMANIZER_NOTE = "Gaya tulisan: jawab alami, lugas, langsung ke inti tanpa basa-basi pembuka/penutup klise atau pujian berlebihan. Hindari tanda pisah panjang (--, em dash, en dash) pada kalimat biasa; gunakan koma, titik, titik dua, atau tanda kurung secara wajar. Tetap gunakan pemformatan Markdown bila memperjelas struktur.";

  var SEARCH_MODE_META = {
    auto: {
      id: "auto",
      label: "Auto",
      longLabel: "Auto Search",
      shortTitle: "Pencarian Web: Auto",
      desc: "Mencari informasi terkini di internet secara otomatis saat diperlukan."
    },
    on: {
      id: "on",
      label: "Aktif",
      longLabel: "Search On",
      shortTitle: "Pencarian Web: Aktif",
      desc: "Mengaktifkan pencarian web untuk pertanyaan teks terbaru."
    },
    off: {
      id: "off",
      label: "Nonaktif",
      longLabel: "Search Off",
      shortTitle: "Pencarian Web: Nonaktif",
      desc: "Menjawab tanpa mengirim kueri ke pencarian web eksternal."
    }
  };

  var WEB_STATUS_INFO = {
    ok: {
      kind: "ok",
      label: "Sumber Web Terverifikasi",
      note: ""
    },
    rate_limited: {
      kind: "warn",
      label: "Batas pencarian web sementara penuh",
      note: "Permintaan pencarian web sedang dibatasi. Jawaban disusun dari pengetahuan model."
    },
    unavailable: {
      kind: "warn",
      label: "Pencarian web sedang tidak tersedia",
      note: "Layanan pencarian gagal dijangkau sementara. Jawaban disusun tanpa rujukan web baru."
    },
    empty: {
      kind: "muted",
      label: "Tidak ditemukan hasil web yang cocok",
      note: "Pencarian tidak menemukan sumber yang relevan untuk kueri ini."
    },
    not_configured: {
      kind: "muted",
      label: "Pencarian web belum aktif di server",
      note: "Layanan pencarian eksternal belum dikonfigurasi pada server."
    },
    needs_query: {
      kind: "muted",
      label: "Memerlukan pertanyaan teks untuk mencari",
      note: "Tambahkan kata kunci atau pertanyaan teks agar pencarian web dapat dijalankan."
    },
    skipped_private: {
      kind: "muted",
      label: "Pencarian web dilewati demi privasi",
      note: "Permintaan dijawab langsung tanpa mengirim data ke layanan pencarian eksternal."
    }
  };

  function normalizeSearchMode(mode) {
    var m = String(mode || "").trim().toLowerCase();
    return (m === "on" || m === "off" || m === "auto") ? m : "auto";
  }

  // General-purpose assistant: a single permanent default. Legacy category keys are ignored on load.
  var MODE_CONFIG = {
    umum: { label: "Umum", ctx: HUMANIZER_NOTE }
  };

  function safeGet(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v !== null ? v : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (_) {
      return false;
    }
  }

  function safeParseJson(str, fallback) {
    try {
      return str ? JSON.parse(str) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function genId(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clampText(text, maxChars) {
    var str = String(text || "").trim();
    if (str.length <= maxChars) return str;
    return str.slice(0, maxChars - 14).trimEnd() + "\n[...dipotong]";
  }

  function sanitizeUrl(url) {
    var clean = String(url || "").trim();
    if (/^https?:\/\//i.test(clean)) return clean;
    return "";
  }

  function sanitizeExternalUrl(url) {
    var clean = String(url || "").trim();
    if (!clean || !/^https?:\/\//i.test(clean)) return "";
    try {
      var parsed = new URL(clean);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
      if (parsed.username || parsed.password) return "";
      var host = String(parsed.hostname || "").toLowerCase();
      if (!host || host.indexOf(".") === -1) return "";
      if (
        host === "localhost" ||
        /\.local$/i.test(host) ||
        /^127\./.test(host) ||
        /^10\./.test(host) ||
        /^192\.168\./.test(host) ||
        /^169\.254\./.test(host) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
        /^0\./.test(host) ||
        host === "[::1]"
      ) {
        return "";
      }
      return parsed.href;
    } catch (_) {
      return "";
    }
  }

  function formatSourceDate(rawDate) {
    var raw = String(rawDate || "").replace(/\s+/g, " ").trim();
    if (!raw) return "";
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
      var ts = Date.parse(raw);
      if (!isNaN(ts)) {
        try {
          return new Intl.DateTimeFormat("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric"
          }).format(new Date(ts));
        } catch (_) {}
      }
    }
    return raw.length > 32 ? raw.slice(0, 32).trimEnd() : raw;
  }

  function normalizeWebSources(rawList) {
    if (!Array.isArray(rawList) || !rawList.length) return [];
    var out = [];
    var seenUrls = {};
    for (var i = 0; i < rawList.length; i++) {
      var item = rawList[i];
      if (!item || typeof item !== "object") continue;
      var safeUrl = sanitizeExternalUrl(item.url || item.href || item.link || "");
      if (!safeUrl || seenUrls[safeUrl]) continue;
      seenUrls[safeUrl] = true;

      var hostname = "";
      try {
        hostname = new URL(safeUrl).hostname.replace(/^www\./i, "");
      } catch (_) {}

      var rawId = String(item.id || item.ref || item.tag || item.index || "").trim();
      var idMatch = rawId.match(/^s?(\d+)$/i);
      var idLabel = idMatch ? ("S" + Number(idMatch[1])) : ("S" + (out.length + 1));

      var title = String(item.title || item.name || hostname || "Sumber Web").replace(/\s+/g, " ").trim();
      if (title.length > 140) title = title.slice(0, 137).trimEnd() + "...";

      var domain = String(item.siteName || item.domain || item.source || hostname || "").replace(/^www\./i, "").trim();
      var pubDate = formatSourceDate(item.publishedDate || item.publishedAt || item.datePublished || item.date || "");
      var favicon = sanitizeExternalUrl(item.favicon || item.icon || item.faviconUrl || "");
      if (!favicon && hostname) {
        favicon = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(hostname) + "&sz=32";
      }

      out.push({
        id: idLabel,
        url: safeUrl,
        title: title,
        domain: domain,
        date: pubDate,
        favicon: favicon
      });
    }
    return out;
  }

  function buildSourceMap(sources) {
    if (!Array.isArray(sources) || !sources.length) return null;
    var map = {};
    var count = 0;
    for (var i = 0; i < sources.length; i++) {
      var s = sources[i];
      if (!s || !s.id || !s.url) continue;
      var safe = sanitizeExternalUrl(s.url);
      if (!safe) continue;
      var key = String(s.id).trim().toUpperCase().replace(/^S0+(\d+)$/, "S$1");
      map[key] = {
        id: key,
        url: safe,
        title: s.title || s.domain || safe,
        domain: s.domain || "",
        date: s.date || ""
      };
      count++;
    }
    return count > 0 ? map : null;
  }

  function makeCitationHtml(src) {
    var titleTip = escapeHtml(src.title + (src.domain ? " (" + src.domain + ")" : ""));
    return '<a class="ws-cite" href="' + escapeHtml(src.url) + '" target="_blank" rel="noopener noreferrer" data-cite-id="' + escapeHtml(src.id) + '" title="' + titleTip + '">' + escapeHtml(src.id) + "</a>";
  }

  function parseWebSearchHeaders(response) {
    var status = "";
    var rawSources = [];
    if (response && response.headers) {
      status = String(response.headers.get("X-Ily-Web-Status") || "").trim().toLowerCase();
      var headerVal = response.headers.get("X-Ily-Web-Sources") || "%5B%5D";
      try {
        rawSources = JSON.parse(decodeURIComponent(headerVal));
      } catch (_) {
        try {
          rawSources = JSON.parse(headerVal);
        } catch (__) {
          rawSources = [];
        }
      }
    }
    return {
      status: status,
      sources: normalizeWebSources(rawSources)
    };
  }

  function mergeWebSearchMeta(baseMeta, wsObj) {
    var next = {
      requestedMode: baseMeta && baseMeta.requestedMode ? baseMeta.requestedMode : "auto",
      status: baseMeta && baseMeta.status ? baseMeta.status : "",
      sources: (baseMeta && Array.isArray(baseMeta.sources)) ? baseMeta.sources : []
    };
    if (!wsObj || typeof wsObj !== "object") return next;
    if (wsObj.status || wsObj.webStatus) {
      next.status = String(wsObj.status || wsObj.webStatus || "").trim().toLowerCase();
    }
    var list = Array.isArray(wsObj.sources) ? wsObj.sources
      : (Array.isArray(wsObj.results) ? wsObj.results
      : (Array.isArray(wsObj.items) ? wsObj.items : null));
    if (list) {
      next.sources = normalizeWebSources(list);
    }
    return next;
  }

  function getWebStatusInfo(status) {
    var key = String(status || "").trim().toLowerCase();
    return WEB_STATUS_INFO[key] || null;
  }

  var WS_GLOBE_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>';

  function buildWebSearchHtml(webSearch) {
    if (!webSearch || !webSearch.status) return "";
    var status = String(webSearch.status || "").trim().toLowerCase();
    if (!status || status === "off" || status === "skipped") return "";

    var sources = normalizeWebSources(webSearch.sources || []);
    if (status === "ok") {
      if (!sources.length) {
        return '<div class="ws-status-note is-muted" data-web-status="ok">' +
          '<span class="ws-status-icon">' + WS_GLOBE_SVG + "</span>" +
          '<div class="ws-status-copy"><strong>Pencarian web selesai</strong><span>Tidak ada sumber eksternal terverifikasi untuk ditampilkan.</span></div>' +
          "</div>";
      }
      var cards = sources.map(function (src) {
        var faviconHtml = src.favicon
          ? '<img class="ws-source-favicon" src="' + escapeHtml(src.favicon) + '" alt="" width="14" height="14" loading="lazy" referrerpolicy="no-referrer">' +
            '<span class="ws-source-favicon-fallback" hidden aria-hidden="true">' + WS_GLOBE_SVG + "</span>"
          : '<span class="ws-source-favicon-fallback" aria-hidden="true">' + WS_GLOBE_SVG + "</span>";
        var dateHtml = src.date
          ? '<span class="ws-source-date">' + escapeHtml(src.date) + "</span>"
          : "";
        return '<a class="ws-source-card" href="' + escapeHtml(src.url) + '" target="_blank" rel="noopener noreferrer" data-source-id="' + escapeHtml(src.id) + '">' +
          '<div class="ws-source-top">' +
            '<span class="ws-source-badge">' + escapeHtml(src.id) + "</span>" +
            faviconHtml +
            '<span class="ws-source-domain">' + escapeHtml(src.domain || "web") + "</span>" +
            dateHtml +
          "</div>" +
          '<div class="ws-source-title">' + escapeHtml(src.title) + "</div>" +
        "</a>";
      }).join("");

      return '<details class="ws-sources-panel" open data-web-status="ok">' +
        '<summary class="ws-sources-head">' +
          '<span class="ws-sources-head-left">' + WS_GLOBE_SVG + "<span>Sumber Web</span>" +
          '<span class="ws-sources-count">' + sources.length + " terverifikasi</span></span>" +
          '<span class="ws-sources-chevron" aria-hidden="true"></span>' +
        "</summary>" +
        '<div class="ws-sources-grid">' + cards + "</div>" +
      "</details>";
    }

    var info = getWebStatusInfo(status);
    if (!info) return "";
    return '<div class="ws-status-note is-' + escapeHtml(info.kind) + '" data-web-status="' + escapeHtml(status) + '">' +
      '<span class="ws-status-icon">' + WS_GLOBE_SVG + "</span>" +
      '<div class="ws-status-copy"><strong>' + escapeHtml(info.label) + "</strong><span>" + escapeHtml(info.note) + "</span></div>" +
    "</div>";
  }

  function highlightCodeSafe(code, lang) {
    var raw = String(code || "");
    var l = String(lang || "").toLowerCase();
    if (!raw) return "";

    var isMarkup = /^(html|xml|svg|vue)$/.test(l);
    var isCss = /^(css|scss|less)$/.test(l);
    var isJson = l === "json";
    var isHashComment = /^(py|python|bash|sh|zsh|yaml|yml|toml|ruby|rb)$/.test(l);
    var isSql = l === "sql";

    if (isJson) {
      var jsonRe = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
      var outJ = "";
      var lastJ = 0;
      var mJ;
      while ((mJ = jsonRe.exec(raw)) !== null) {
        if (mJ.index > lastJ) outJ += escapeHtml(raw.slice(lastJ, mJ.index));
        if (mJ[1]) {
          outJ += '<span class="' + (mJ[2] ? "hl-attr" : "hl-str") + '">' + escapeHtml(mJ[1]) + "</span>" + escapeHtml(mJ[2] || "");
        } else if (mJ[3]) {
          outJ += '<span class="hl-kw">' + escapeHtml(mJ[3]) + "</span>";
        } else {
          outJ += '<span class="hl-num">' + escapeHtml(mJ[0]) + "</span>";
        }
        lastJ = jsonRe.lastIndex;
        if (jsonRe.lastIndex === mJ.index) jsonRe.lastIndex++;
      }
      return outJ + escapeHtml(raw.slice(lastJ));
    }

    if (isMarkup) {
      var htmlRe = /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][a-zA-Z0-9-]*)|(\s+[a-zA-Z_:.-]+)(?==)|(=)("[^"]*"|'[^']*')|(\/?>)/g;
      var outH = "";
      var lastH = 0;
      var mH;
      while ((mH = htmlRe.exec(raw)) !== null) {
        if (mH.index > lastH) outH += escapeHtml(raw.slice(lastH, mH.index));
        if (mH[1]) outH += '<span class="hl-cmt">' + escapeHtml(mH[1]) + "</span>";
        else if (mH[2]) outH += '<span class="hl-tag">' + escapeHtml(mH[2]) + "</span>";
        else if (mH[3]) outH += '<span class="hl-attr">' + escapeHtml(mH[3]) + "</span>";
        else if (mH[4] && mH[5]) outH += escapeHtml(mH[4]) + '<span class="hl-str">' + escapeHtml(mH[5]) + "</span>";
        else if (mH[6]) outH += '<span class="hl-tag">' + escapeHtml(mH[6]) + "</span>";
        lastH = htmlRe.lastIndex;
        if (htmlRe.lastIndex === mH.index) htmlRe.lastIndex++;
      }
      return outH + escapeHtml(raw.slice(lastH));
    }

    var tokenRe = isHashComment
      ? /(#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(def|class|return|import|from|as|if|elif|else|for|while|in|not|and|or|try|except|finally|with|async|await|lambda|pass|break|continue|True|False|None|function|echo|fi|then|do|done|export|local)\b|\b\d+(?:\.\d+)?\b/g
      : isSql
        ? /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\])*')|\b(SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|ON|GROUP|BY|ORDER|LIMIT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|AS|AND|OR|NOT|NULL|DISTINCT|COUNT|select|from|where|join|on|group|by|order|limit|insert|into|values|update|set|delete|create|table|as|and|or|not|null)\b|\b\d+(?:\.\d+)?\b/g
        : isCss
          ? /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|([a-z-]+(?=\s*:))|(#[0-9a-fA-F]{3,8}\b|-?\d+(?:\.\d+)?(?:px|rem|em|vh|vw|dvh|%|ms|s)?\b)/g
          : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|switch|case|break|continue|try|catch|finally|throw|async|await|import|export|from|default|class|extends|new|typeof|instanceof|true|false|null|undefined|this|void)\b|\b([A-Za-z_$][\w$]*)(?=\s*\()|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b/g;

    var outG = "";
    var lastG = 0;
    var mG;
    while ((mG = tokenRe.exec(raw)) !== null) {
      if (mG.index > lastG) outG += escapeHtml(raw.slice(lastG, mG.index));
      if (mG[1]) {
        outG += '<span class="hl-cmt">' + escapeHtml(mG[1]) + "</span>";
      } else if (mG[2]) {
        outG += '<span class="hl-str">' + escapeHtml(mG[2]) + "</span>";
      } else if (isCss && mG[3]) {
        outG += '<span class="hl-attr">' + escapeHtml(mG[3]) + "</span>";
      } else if (isCss && mG[4]) {
        outG += '<span class="hl-num">' + escapeHtml(mG[4]) + "</span>";
      } else if (mG[3]) {
        outG += '<span class="hl-kw">' + escapeHtml(mG[3]) + "</span>";
      } else if (!isHashComment && !isSql && !isCss && mG[4]) {
        outG += '<span class="hl-fn">' + escapeHtml(mG[4]) + "</span>";
      } else {
        outG += '<span class="hl-num">' + escapeHtml(mG[0]) + "</span>";
      }
      lastG = tokenRe.lastIndex;
      if (tokenRe.lastIndex === mG.index) tokenRe.lastIndex++;
    }
    return outG + escapeHtml(raw.slice(lastG));
  }

  function sanitizeRubyHtml(innerRaw) {
    var tokens = [];
    var work = String(innerRaw || "")
      .replace(/<rt>([\s\S]*?)<\/rt>/gi, function (_, rtText) {
        var idx = tokens.length;
        tokens.push("<rt>" + escapeHtml(rtText) + "</rt>");
        return "\u0003RT" + idx + "\u0003";
      })
      .replace(/<rp>([\s\S]*?)<\/rp>/gi, function (_, rpText) {
        var idx = tokens.length;
        tokens.push("<rp>" + escapeHtml(rpText) + "</rp>");
        return "\u0003RT" + idx + "\u0003";
      });
    var escaped = escapeHtml(work).replace(/\u0003RT(\d+)\u0003/g, function (_, idx) {
      return tokens[Number(idx)] || "";
    });
    return "<ruby>" + escaped + "</ruby>";
  }

  function renderInlineMarkdown(rawLine, rubyTokens, isStreaming, sourceMap, depth) {
    var inlineDepth = depth || 0;
    var tokens = [];
    function hold(html) {
      var idx = tokens.length;
      tokens.push(html);
      return "\u0000TOK" + idx + "\u0000";
    }

    var work = String(rawLine || "");

    // Stabilize incomplete markdown at the very tail during active streaming without discarding readable text
    if (isStreaming) {
      work = work.replace(/\[([^\]\n]+)\]\([^)\n]*$/, "$1");
      work = work.replace(/(\*\*|__|\*)([ \t]*)$/, "$2");
    }

    work = work.replace(/\\([\\`*_{}[\]()#+\-.!|>$])/g, function (_, ch) {
      return hold(escapeHtml(ch));
    });

    work = work.replace(/`([^`\n]+)`/g, function (_, code) {
      return hold("<code>" + escapeHtml(code) + "</code>");
    });

    if (isStreaming) {
      var strayBacktick = work.lastIndexOf("`");
      if (strayBacktick !== -1) {
        work = work.slice(0, strayBacktick) + hold("&#96;") + work.slice(strayBacktick + 1);
      }
      var boldMatches = work.match(/\*\*/g);
      if (boldMatches && boldMatches.length % 2 === 1) {
        var lastBold = work.lastIndexOf("**");
        if (lastBold !== -1) {
          var tailAfterBold = work.slice(lastBold + 2);
          if (tailAfterBold.trim()) {
            work = work.slice(0, lastBold) + "**" + tailAfterBold + "**";
          } else {
            work = work.slice(0, lastBold);
          }
        }
      }
    }

    work = work.replace(/<(https?:\/\/[^\s>]+)>/gi, function (_, url) {
      var safe = sanitizeUrl(url);
      if (!safe) return escapeHtml("<" + url + ">");
      var esc = escapeHtml(safe);
      return hold('<a href="' + esc + '" target="_blank" rel="noopener noreferrer">' + esc + "</a>");
    });

    work = work.replace(/!\[([^\]\n]*)\]\(([^)\n]+)\)/g, function (_, altText, hrefPart) {
      var hrefToken = hrefPart.trim().split(/\s+/)[0];
      var safe = sanitizeUrl(hrefToken);
      var altClean = escapeHtml(String(altText || "Gambar"));
      if (!safe) return altClean;
      return hold('<img class="md-inline-img" src="' + escapeHtml(safe) + '" alt="' + altClean + '" loading="lazy">');
    });

    work = work.replace(/\[([^\]]+)\]\(([^)\n]+)\)/g, function (_, label, hrefPart) {
      var hrefToken = hrefPart.trim().split(/\s+/)[0];
      var safe = sanitizeUrl(hrefToken);
      var renderedLabel = inlineDepth < 4
        ? renderInlineMarkdown(label, rubyTokens, false, null, inlineDepth + 1)
        : escapeHtml(label);
      if (!safe) return renderedLabel + " (" + escapeHtml(hrefPart) + ")";
      return hold('<a href="' + escapeHtml(safe) + '" target="_blank" rel="noopener noreferrer">' + renderedLabel + "</a>");
    });

    var out = escapeHtml(work);

    out = out.replace(/(^|[\s(>])(https?:\/\/[^\s<)]+)/gi, function (_, lead, url) {
      var cleaned = url.replace(/[.,;:!?]+$/, "");
      var trail = url.slice(cleaned.length);
      var safe = sanitizeUrl(cleaned.replace(/&amp;/g, "&"));
      if (!safe) return lead + url;
      return lead + hold('<a href="' + escapeHtml(safe) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(safe) + "</a>") + trail;
    });

    out = out.replace(/\*\*\*([^*\n]+)\*\*\*/g, "<strong><em>$1</em></strong>");
    out = out.replace(/___([^_\n]+)___/g, "<strong><em>$1</em></strong>");
    out = out.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
    out = out.replace(/(^|[\s(\["'>])\*([^*\n]+)\*(?=[\s).,!?:;\]"'<]|$)/g, "$1<em>$2</em>");
    out = out.replace(/(^|[\s(\["'>])_([^_\n]+)_(?=[\s).,!?:;\]"'<]|$)/g, "$1<em>$2</em>");
    out = out.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");

    if (sourceMap) {
      out = out.replace(/\[((?:S\d{1,2}\s*,\s*)+S\d{1,2})\]/gi, function (fullMatch, innerList) {
        var parts = innerList.split(/\s*,\s*/);
        var validBadges = [];
        for (var pIdx = 0; pIdx < parts.length; pIdx++) {
          var key = parts[pIdx].trim().toUpperCase().replace(/^S0+(\d+)$/, "S$1");
          var srcItem = sourceMap[key];
          if (!srcItem || !srcItem.url) return fullMatch;
          validBadges.push(makeCitationHtml(srcItem));
        }
        return hold('<span class="ws-cite-group">' + validBadges.join("") + "</span>");
      });

      out = out.replace(/\[S(\d{1,2})\]/gi, function (fullMatch, numStr) {
        var key = "S" + Number(numStr);
        var src = sourceMap[key];
        if (!src || !src.url) return fullMatch;
        return hold(makeCitationHtml(src));
      });
    }

    out = out.replace(/\u0000TOK(\d+)\u0000/g, function (_, idx) {
      return tokens[Number(idx)] || "";
    });
    if (rubyTokens) {
      out = out.replace(/\u0002RUBY_(\d+)\u0002/g, function (_, idx) {
        return rubyTokens[Number(idx)] || "";
      });
    }
    return out;
  }

  function splitTableRowCells(rowStr) {
    var s = String(rowStr || "").trim();
    if (s.charAt(0) === "|") s = s.slice(1);
    if (s.length && s.charAt(s.length - 1) === "|" && (s.length < 2 || s.charAt(s.length - 2) !== "\\")) {
      s = s.slice(0, -1);
    }
    var cells = [];
    var cur = "";
    var inCode = false;
    for (var idx = 0; idx < s.length; idx++) {
      var ch = s.charAt(idx);
      if (ch === "\\" && idx + 1 < s.length && s.charAt(idx + 1) === "|") {
        cur += "|";
        idx++;
      } else if (ch === "`") {
        inCode = !inCode;
        cur += ch;
      } else if (ch === "|" && !inCode) {
        cells.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  }

  function isTableSeparatorLine(lineStr) {
    return /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(lineStr) ||
      /^\s*\|?\s*:?-{3,}:?\s*\|\s*:?-{3,}:?\s*\|?\s*$/.test(lineStr);
  }

  function parseTableAlignments(sepStr) {
    return splitTableRowCells(sepStr).map(function (c) {
      var left = c.charAt(0) === ":";
      var right = c.charAt(c.length - 1) === ":";
      if (left && right) return "center";
      if (right) return "right";
      return "left";
    });
  }

  function matchListLine(lineStr) {
    var ul = lineStr.match(/^(\s*)([-*+])\s+(.*)$/);
    if (ul) {
      return { indent: ul[1].replace(/\t/g, "  ").length, ordered: false, start: 1, content: ul[3] };
    }
    var ol = lineStr.match(/^(\s*)(\d+)\.\s+(.*)$/);
    if (ol) {
      return { indent: ol[1].replace(/\t/g, "  ").length, ordered: true, start: Number(ol[2]), content: ol[3] };
    }
    return null;
  }

  // Lazy-load KaTeX on demand when mathematical syntax appears
  var katexLoadPromise = null;
  var katexRenderCache = new Map();

  function containsMathSyntax(text) {
    var src = String(text || "");
    if (!src) return false;
    var stripped = src.replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/`[^`\n]+`/g, " ");
    return /\$\$|\\\[|\\\(/.test(stripped) || /(?:^|[\s(])\$(?![\s$])[^\n$]+?(?<![\s\\])\$(?![0-9a-zA-Z])/m.test(stripped);
  }

  function ensureKatexLoaded() {
    if (typeof window === "undefined" || typeof document === "undefined") return Promise.resolve(null);
    if (window.katex && typeof window.katex.renderToString === "function") return Promise.resolve(window.katex);
    if (katexLoadPromise) return katexLoadPromise;

    katexLoadPromise = new Promise(function (resolve) {
      if (!document.querySelector('link[data-ily-katex-css="1"]')) {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = KATEX_CSS_URL;
        link.setAttribute("data-ily-katex-css", "1");
        document.head.appendChild(link);
      }

      var existingScript = document.querySelector('script[data-ily-katex-js="1"]');
      if (existingScript) {
        var waitPoll = setInterval(function () {
          if (window.katex && window.katex.renderToString) {
            clearInterval(waitPoll);
            resolve(window.katex);
          }
        }, 50);
        setTimeout(function () {
          clearInterval(waitPoll);
          resolve(window.katex || null);
        }, 7000);
        return;
      }

      var sc = document.createElement("script");
      sc.src = KATEX_JS_URL;
      sc.async = true;
      sc.setAttribute("data-ily-katex-js", "1");
      sc.onload = function () { resolve(window.katex || null); };
      sc.onerror = function () { resolve(null); };
      document.head.appendChild(sc);
    });
    return katexLoadPromise;
  }

  function renderTexToHtml(tex, isDisplay) {
    var cleanTex = String(tex || "").trim();
    if (!cleanTex) return "";
    var cacheKey = (isDisplay ? "D:" : "I:") + cleanTex;
    if (katexRenderCache.has(cacheKey)) {
      return katexRenderCache.get(cacheKey);
    }

    if (typeof window !== "undefined" && window.katex && typeof window.katex.renderToString === "function") {
      try {
        var katexOut = window.katex.renderToString(cleanTex, {
          displayMode: !!isDisplay,
          throwOnError: false,
          strict: false,
          trust: false
        });
        var wrapped = isDisplay
          ? '<div class="math-block-wrap"><div class="math-block-inner">' + katexOut + "</div></div>"
          : '<span class="math-inline-wrap">' + katexOut + "</span>";
        if (katexRenderCache.size >= MAX_KATEX_CACHE) {
          var firstKey = katexRenderCache.keys().next().value;
          if (firstKey !== undefined) katexRenderCache.delete(firstKey);
        }
        katexRenderCache.set(cacheKey, wrapped);
        return wrapped;
      } catch (_) {}
    }

    ensureKatexLoaded();
    if (isDisplay) {
      return '<div class="math-block-wrap math-pending" data-math-display="1" data-math-tex="' + escapeHtml(cleanTex) + '"><code>' + escapeHtml(cleanTex) + "</code></div>";
    }
    return '<span class="math-pending math-inline-wrap" data-math-display="0" data-math-tex="' + escapeHtml(cleanTex) + '"><code>' + escapeHtml(cleanTex) + "</code></span>";
  }

  function hydrateMathElements(rootEl) {
    if (!rootEl || typeof window === "undefined" || !window.katex || !window.katex.renderToString) return;
    var pending = rootEl.querySelectorAll(".math-pending[data-math-tex]");
    if (!pending || !pending.length) return;
    pending.forEach(function (el) {
      var tex = el.getAttribute("data-math-tex") || "";
      var disp = el.getAttribute("data-math-display") === "1";
      var rendered = renderTexToHtml(tex, disp);
      if (rendered && rendered.indexOf("math-pending") === -1) {
        var tmp = document.createElement("div");
        tmp.innerHTML = rendered;
        if (tmp.firstElementChild) {
          el.replaceWith(tmp.firstElementChild);
        }
      }
    });
  }

  function isStandaloneLineAt(str, startIdx) {
    var lineStart = str.lastIndexOf("\n", startIdx - 1) + 1;
    var before = str.slice(lineStart, startIdx);
    return /^[ \t]*$/.test(before);
  }

  function isLikelyCurrencyBody(inner) {
    var s = String(inner || "").trim();
    if (!s) return true;
    return /^(?:\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)(?:\s*(?:usd|idr|eur|jpy|sgd|myr|k|rb|jt|m|b))?$/i.test(s);
  }

  function extractMathExpressions(raw, isStreaming) {
    var mathTokens = [];
    var out = "";
    var n = raw.length;
    var i = 0;

    while (i < n) {
      var iterStartI = i;
      var ch = raw.charAt(i);

      // Protect inline code spans verbatim so `$` or `\(` inside backticks is never parsed as math
      if (ch === "`") {
        var tickRun = 1;
        while (i + tickRun < n && raw.charAt(i + tickRun) === "`") tickRun++;
        var closer = raw.indexOf(raw.slice(i, i + tickRun), i + tickRun);
        var lineBreak = raw.indexOf("\n", i + tickRun);
        if (closer !== -1 && (lineBreak === -1 || closer < lineBreak)) {
          out += raw.slice(i, closer + tickRun);
          i = closer + tickRun;
          continue;
        }
        out += raw.slice(i, i + tickRun);
        i += tickRun;
        continue;
      }

      // Skip already-extracted codeblock or ruby tokens
      if (ch === "\u0001" || ch === "\u0002") {
        var endTok = raw.indexOf(ch, i + 1);
        if (endTok !== -1) {
          out += raw.slice(i, endTok + 1);
          i = endTok + 1;
          continue;
        }
      }

      // Escaped dollar \$ stays literal currency/text
      if (ch === "\\" && i + 1 < n && raw.charAt(i + 1) === "$") {
        out += "\\$";
        i += 2;
        continue;
      }

      // Block math: $$...$$
      if (ch === "$" && i + 1 < n && raw.charAt(i + 1) === "$") {
        var closeD = -1;
        var searchD = i + 2;
        while (searchD < n - 1) {
          if (raw.charAt(searchD) === "\\" && searchD + 1 < n) { searchD += 2; continue; }
          if (raw.charAt(searchD) === "$" && raw.charAt(searchD + 1) === "$") { closeD = searchD; break; }
          searchD++;
        }
        if (closeD !== -1) {
          var innerD = raw.slice(i + 2, closeD).trim();
          var standaloneD = isStandaloneLineAt(raw, i);
          var idD = mathTokens.length;
          mathTokens.push({ display: true, tex: innerD, blockLevel: standaloneD });
          out += standaloneD ? ("\n\u0004DMATH" + idD + "\u0004\n") : ("\u0004IMATH" + idD + "\u0004");
          i = closeD + 2;
          continue;
        }
        if (isStreaming) {
          var holdD = mathTokens.length;
          mathTokens.push({ streamingPending: true });
          out += "\u0004IMATH" + holdD + "\u0004";
          i = n;
          continue;
        }
      }

      // Display math: \[...\]
      if (ch === "\\" && i + 1 < n && raw.charAt(i + 1) === "[") {
        var closeBr = -1;
        var sBr = i + 2;
        while (sBr < n - 1) {
          if (raw.charAt(sBr) === "\\" && raw.charAt(sBr + 1) === "]") { closeBr = sBr; break; }
          sBr++;
        }
        if (closeBr !== -1) {
          var innerBr = raw.slice(i + 2, closeBr).trim();
          var standaloneBr = isStandaloneLineAt(raw, i);
          var idBr = mathTokens.length;
          mathTokens.push({ display: true, tex: innerBr, blockLevel: standaloneBr });
          out += standaloneBr ? ("\n\u0004DMATH" + idBr + "\u0004\n") : ("\u0004IMATH" + idBr + "\u0004");
          i = closeBr + 2;
          continue;
        }
        if (isStreaming) {
          var holdBr = mathTokens.length;
          mathTokens.push({ streamingPending: true });
          out += "\u0004IMATH" + holdBr + "\u0004";
          i = n;
          continue;
        }
      }

      // Inline math: \(...\)
      if (ch === "\\" && i + 1 < n && raw.charAt(i + 1) === "(") {
        var closePr = -1;
        var sPr = i + 2;
        while (sPr < n - 1) {
          if (raw.charAt(sPr) === "\n") break;
          if (raw.charAt(sPr) === "\\" && raw.charAt(sPr + 1) === ")") { closePr = sPr; break; }
          sPr++;
        }
        if (closePr !== -1) {
          var innerPr = raw.slice(i + 2, closePr).trim();
          if (innerPr) {
            var idPr = mathTokens.length;
            mathTokens.push({ display: false, tex: innerPr, blockLevel: false });
            out += "\u0004IMATH" + idPr + "\u0004";
            i = closePr + 2;
            continue;
          }
        } else if (isStreaming && raw.indexOf("\n", i + 2) === -1) {
          var holdPr = mathTokens.length;
          mathTokens.push({ streamingPending: true });
          out += "\u0004IMATH" + holdPr + "\u0004";
          i = n;
          continue;
        }
      }

      // Inline math: $...$ with strict currency guard
      if (ch === "$") {
        var prevChar = i > 0 ? raw.charAt(i - 1) : "";
        var afterOpen = i + 1 < n ? raw.charAt(i + 1) : "";
        if (!/\d/.test(prevChar) && afterOpen && !/[\s$]/.test(afterOpen)) {
          var closeI = -1;
          var sI = i + 1;
          while (sI < n) {
            var cI = raw.charAt(sI);
            if (cI === "\n") break;
            if (cI === "\\" && sI + 1 < n) { sI += 2; continue; }
            if (cI === "$") {
              var beforeClose = raw.charAt(sI - 1);
              var afterClose = sI + 1 < n ? raw.charAt(sI + 1) : "";
              if (!/\s/.test(beforeClose) && !/\d/.test(afterClose)) {
                closeI = sI;
              }
              break;
            }
            sI++;
          }
          if (closeI !== -1) {
            var innerI = raw.slice(i + 1, closeI);
            if (!isLikelyCurrencyBody(innerI)) {
              var idI = mathTokens.length;
              mathTokens.push({ display: false, tex: innerI.trim(), blockLevel: false });
              out += "\u0004IMATH" + idI + "\u0004";
              i = closeI + 1;
              continue;
            }
          }
        }
      }

      out += ch;
      i = i <= iterStartI ? iterStartI + 1 : i + 1;
    }
    return { text: out, mathTokens: mathTokens };
  }

  function restoreMathPlaceholders(html, mathTokens) {
    if (!mathTokens || !mathTokens.length) return html;
    return html.replace(/(?:<p>\s*)?\u0004(DMATH|IMATH)(\d+)\u0004(?:\s*<\/p>)?/g, function (full, kind, idxStr) {
      var tok = mathTokens[Number(idxStr)];
      if (!tok) return "";
      if (tok.streamingPending) {
        return '<span class="math-streaming">Menulis persamaan…</span>';
      }
      var rendered = renderTexToHtml(tok.tex, tok.display);
      if (kind === "DMATH" || (full.indexOf("<p>") !== -1 && tok.blockLevel)) {
        return rendered;
      }
      return rendered;
    });
  }

  function renderMarkdownBlocks(lines, codeBlocks, rubyTokens, isStreaming, sourceMap, depth) {
    var htmlParts = [];
    var blockDepth = depth || 0;
    var i = 0;
    var loopGuard = 0;
    var maxLoopGuard = ((lines ? lines.length : 0) * 4) + 64;

    while (i < lines.length) {
      if (++loopGuard > maxLoopGuard) {
        while (i < lines.length) {
          if (lines[i]) htmlParts.push("<p>" + escapeHtml(lines[i]) + "</p>");
          i++;
        }
        break;
      }

      var iterStart = i;
      var line = lines[i];

      if (isStreaming && i === lines.length - 1 && /^[ \t]*\|[\s:\-|]*$/.test(line)) {
        i++;
        continue;
      }

      var dmMatch = line.match(/^\s*\u0004DMATH(\d+)\u0004\s*$/);
      if (dmMatch) {
        htmlParts.push("\u0004DMATH" + dmMatch[1] + "\u0004");
        i++;
        continue;
      }

      var cbMatch = line.match(/^\u0001CODEBLOCK_(\d+)\u0001$/);
      if (cbMatch) {
        var cb = codeBlocks[Number(cbMatch[1])];
        htmlParts.push(
          '<div class="md-code-wrap">' +
            '<div class="md-code-head">' +
              "<span>" + escapeHtml((cb && cb.lang) || "teks") + "</span>" +
              '<button type="button" class="md-code-copy" data-copy-code="1">Salin kode</button>' +
            "</div>" +
            "<pre><code>" + highlightCodeSafe(cb ? cb.code : "", cb ? cb.lang : "") + "</code></pre>" +
          "</div>"
        );
        i++;
        continue;
      }

      if (!line.trim()) {
        i++;
        continue;
      }

      if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
        htmlParts.push("<hr>");
        i++;
        continue;
      }

      var hMatch = line.match(/^\s{0,3}(#{1,6})(?:[ \t]+(.*))?$/);
      if (hMatch) {
        var level = hMatch[1].length;
        var headingBody = (hMatch[2] || "").replace(/(?:^|[ \t]+)#+[ \t]*$/, "").trim();
        if (headingBody) {
          htmlParts.push("<h" + level + ">" + renderInlineMarkdown(headingBody, rubyTokens, isStreaming, sourceMap, 0) + "</h" + level + ">");
        } else if (!(isStreaming && i === lines.length - 1)) {
          htmlParts.push("<p>" + escapeHtml(line) + "</p>");
        }
        i++;
        continue;
      }

      if (i + 1 < lines.length && /^\s{0,3}(=+|-+)\s*$/.test(lines[i + 1]) && !/^\s*([-*+>]|#{1,6}(?:[ \t]|$)|\d+\.)/.test(line)) {
        var sLevel = lines[i + 1].trim().charAt(0) === "=" ? 1 : 2;
        htmlParts.push("<h" + sLevel + ">" + renderInlineMarkdown(line.trim(), rubyTokens, isStreaming, sourceMap, 0) + "</h" + sLevel + ">");
        i += 2;
        continue;
      }

      if (/^\s*>\s?/.test(line)) {
        var bqInner = [];
        while (i < lines.length && (/^\s*>\s?/.test(lines[i]) || (lines[i].trim() && bqInner.length > 0 && /^\s*>/.test(lines[i])))) {
          bqInner.push(lines[i].replace(/^\s*>\s?/, ""));
          i++;
        }
        var bqRendered = blockDepth < 16
          ? renderMarkdownBlocks(bqInner, codeBlocks, rubyTokens, isStreaming, sourceMap, blockDepth + 1)
          : bqInner.map(function (bl) { return bl ? "<p>" + escapeHtml(bl) + "</p>" : ""; }).join("");
        htmlParts.push("<blockquote>" + bqRendered + "</blockquote>");
        continue;
      }

      if (line.indexOf("|") !== -1 && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
        var headers = splitTableRowCells(line);
        var aligns = parseTableAlignments(lines[i + 1]);
        i += 2;
        var rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].indexOf("|") !== -1 && !/^\u0001CODEBLOCK_/.test(lines[i])) {
          rows.push(splitTableRowCells(lines[i]));
          i++;
        }
        var tHtml = '<div class="md-table-wrap"><table><thead><tr>' +
          headers.map(function (h, idx) {
            var al = aligns[idx] || "left";
            return '<th style="text-align:' + al + '">' + renderInlineMarkdown(h, rubyTokens, isStreaming, sourceMap, 0) + "</th>";
          }).join("") +
          "</tr></thead><tbody>" +
          rows.map(function (r) {
            return "<tr>" + headers.map(function (_, idx) {
              var al = aligns[idx] || "left";
              return '<td style="text-align:' + al + '">' + renderInlineMarkdown(r[idx] || "", rubyTokens, isStreaming, sourceMap, 0) + "</td>";
            }).join("") + "</tr>";
          }).join("") +
          "</tbody></table></div>";
        htmlParts.push(tHtml);
        continue;
      }

      var firstList = matchListLine(line);
      if (firstList) {
        var parseListAt = function (minIndent, listDepth) {
          var startItem = matchListLine(lines[i]);
          if (!startItem) return "";
          if (listDepth > 24) {
            var flatItem = renderInlineMarkdown(startItem.content, rubyTokens, isStreaming, sourceMap, 0);
            i++;
            return "<ul><li>" + flatItem + "</li></ul>";
          }
          var tag = startItem.ordered ? "ol" : "ul";
          var startAttr = (startItem.ordered && startItem.start !== 1) ? ' start="' + startItem.start + '"' : "";
          var baseIndent = startItem.indent;
          var liHtml = [];

          while (i < lines.length) {
            var listIterStart = i;
            var lm = matchListLine(lines[i]);
            if (!lm || lm.indent < minIndent || lm.indent < baseIndent || (lm.indent === baseIndent && lm.ordered !== startItem.ordered)) {
              break;
            }
            if (lm.indent > baseIndent) {
              var nestedHtml = parseListAt(lm.indent, listDepth + 1);
              if (nestedHtml) {
                if (liHtml.length > 0) {
                  liHtml[liHtml.length - 1] = liHtml[liHtml.length - 1].replace(/<\/li>$/, nestedHtml + "</li>");
                } else {
                  liHtml.push("<li>" + nestedHtml + "</li>");
                }
              }
              if (i <= listIterStart) i = listIterStart + 1;
              continue;
            }

            var itemText = lm.content;
            var taskMatch = !lm.ordered ? itemText.match(/^\[([ xX])\]\s+(.*)$/) : null;
            var isTask = !!taskMatch;
            var isChecked = isTask && taskMatch[1].toLowerCase() === "x";
            if (isTask) itemText = taskMatch[2];
            i++;

            while (
              i < lines.length &&
              lines[i].trim() &&
              !matchListLine(lines[i]) &&
              !/^\u0001CODEBLOCK_/.test(lines[i]) &&
              !/^\s*\u0004DMATH\d+\u0004\s*$/.test(lines[i]) &&
              !/^\s{0,3}(#{1,6}(?:[ \t]|$)|>\s?|([-*_])(?:\s*\2){2,}\s*$)/.test(lines[i])
            ) {
              if (/^\s{2,}/.test(lines[i])) {
                itemText += "\n" + lines[i].trim();
                i++;
              } else {
                break;
              }
            }

            var itemRendered = itemText.split("\n").map(function (seg) {
              return renderInlineMarkdown(seg, rubyTokens, isStreaming, sourceMap, 0);
            }).join("<br>");

            if (isTask) {
              liHtml.push(
                '<li class="md-task-item">' +
                  '<input type="checkbox" class="md-task-box" disabled' + (isChecked ? " checked" : "") + ' aria-label="Task item">' +
                  "<span>" + itemRendered + "</span>" +
                "</li>"
              );
            } else {
              liHtml.push("<li>" + itemRendered + "</li>");
            }
            if (i <= listIterStart) i = listIterStart + 1;
          }

          return "<" + tag + startAttr + ">" + liHtml.join("") + "</" + tag + ">";
        };

        var parsedListHtml = parseListAt(firstList.indent, 0);
        if (parsedListHtml) htmlParts.push(parsedListHtml);
        if (i <= iterStart) {
          htmlParts.push("<p>" + escapeHtml(lines[iterStart]) + "</p>");
          i = iterStart + 1;
        }
        continue;
      }

      var pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^\u0001CODEBLOCK_/.test(lines[i]) &&
        !/^\s*\u0004DMATH\d+\u0004\s*$/.test(lines[i]) &&
        !/^\s{0,3}#{1,6}(?:[ \t]|$)/.test(lines[i]) &&
        !/^\s*>\s?/.test(lines[i]) &&
        !matchListLine(lines[i]) &&
        !/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(lines[i])
      ) {
        if (pLines.length > 0 && lines[i].indexOf("|") !== -1 && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
          break;
        }
        if (pLines.length > 0 && i + 1 < lines.length && /^\s{0,3}(=+|-+)\s*$/.test(lines[i + 1])) {
          break;
        }
        pLines.push(renderInlineMarkdown(lines[i], rubyTokens, isStreaming, sourceMap, 0));
        i++;
      }
      if (pLines.length) {
        htmlParts.push("<p>" + pLines.join("<br>") + "</p>");
      }

      // Defensive progress guard: if no branch consumed lines[iterStart], render escaped plain text and advance cursor
      if (i <= iterStart) {
        htmlParts.push("<p>" + escapeHtml(lines[iterStart]) + "</p>");
        i = iterStart + 1;
      }
    }

    return htmlParts.join("");
  }

  function renderMarkdownSafe(sourceText, isStreaming, options) {
    var raw = String(sourceText || "").replace(/\r\n?/g, "\n");
    if (!raw.trim()) return "";

    var sourceMap = (options && Array.isArray(options.sources)) ? buildSourceMap(options.sources) : null;

    var codeBlocks = [];
    var withPlaceholders = raw.replace(/```([a-zA-Z0-9_+-]*)[ \t]*\n([\s\S]*?)```/g, function (_, lang, code) {
      var idx = codeBlocks.length;
      codeBlocks.push({
        lang: (lang || "teks").slice(0, 24),
        code: code.replace(/\n$/, "")
      });
      return "\n\u0001CODEBLOCK_" + idx + "\u0001\n";
    });

    withPlaceholders = withPlaceholders.replace(/```([a-zA-Z0-9_+-]*)[ \t]*\n([\s\S]*)$/, function (_, lang, code) {
      var idx = codeBlocks.length;
      codeBlocks.push({
        lang: (lang || "teks").slice(0, 24),
        code: code
      });
      return "\n\u0001CODEBLOCK_" + idx + "\u0001\n";
    });

    if (isStreaming) {
      var lastRubyOpen = withPlaceholders.lastIndexOf("<ruby");
      var lastRubyClose = withPlaceholders.lastIndexOf("</ruby>");
      if (lastRubyOpen !== -1 && lastRubyOpen > lastRubyClose) {
        withPlaceholders = withPlaceholders.slice(0, lastRubyOpen);
      }
    }

    var rubyTokens = [];
    withPlaceholders = withPlaceholders.replace(/<ruby>([\s\S]*?)<\/ruby>/gi, function (_, inner) {
      if (/<(?!\/?(?:rt|rp)>)[a-z!/]/i.test(inner)) {
        return inner;
      }
      var idx = rubyTokens.length;
      rubyTokens.push(sanitizeRubyHtml(inner));
      return "\u0002RUBY_" + idx + "\u0002";
    });

    var mathExtracted = extractMathExpressions(withPlaceholders, !!isStreaming);
    var html = renderMarkdownBlocks(mathExtracted.text.split("\n"), codeBlocks, rubyTokens, !!isStreaming, sourceMap);
    return restoreMathPlaceholders(html, mathExtracted.mathTokens);
  }

  // Incremental cached streaming renderer: freezes completed top-level blocks and list items cleanly
  function findSafeCommitBoundary(text) {
    var s = String(text || "").replace(/\r\n?/g, "\n");
    if (s.length < 220) return 0;

    var inFence = false;
    var inDisplayDollar = false;
    var inDisplayBracket = false;
    var lastCandidate = 0;
    var prevCandidate = 0;
    var lineStart = 0;
    var idx = 0;

    while (idx <= s.length) {
      var nl = s.indexOf("\n", idx);
      var endOfLine = nl === -1 ? s.length : nl;
      var line = s.slice(lineStart, endOfLine);

      if (/^\s*```/.test(line)) {
        inFence = !inFence;
      } else if (!inFence) {
        var countDD = (line.match(/\$\$/g) || []).length;
        if (countDD % 2 === 1) inDisplayDollar = !inDisplayDollar;
        if (line.indexOf("\\[") !== -1 && line.indexOf("\\]") === -1) inDisplayBracket = true;
        if (line.indexOf("\\]") !== -1) inDisplayBracket = false;

        if (!inDisplayDollar && !inDisplayBracket && nl !== -1) {
          var nextNl = s.indexOf("\n", nl + 1);
          var nextLine = nextNl === -1 ? s.slice(nl + 1) : s.slice(nl + 1, nextNl);
          var isBlankBoundary = line.trim() === "";
          var isNewTopListItem = !isBlankBoundary && /^([-*+]|\d+\.)\s+\S/.test(nextLine) && /^([-*+]|\d+\.)\s+/.test(line.trimStart() === line ? line : "");

          if (isBlankBoundary || isNewTopListItem) {
            var soFar = s.slice(0, nl + 1);
            var lastRubyOpen = soFar.lastIndexOf("<ruby>");
            var lastRubyClose = soFar.lastIndexOf("</ruby>");
            if (lastRubyOpen === -1 || lastRubyClose > lastRubyOpen) {
              prevCandidate = lastCandidate;
              lastCandidate = nl + 1;
            }
          }
        }
      }

      if (nl === -1) break;
      lineStart = nl + 1;
      idx = nl + 1;
    }

    return prevCandidate;
  }

  function buildSourcesSignature(options) {
    var arr = options && Array.isArray(options.sources) ? options.sources : null;
    if (!arr || !arr.length) return "";
    return arr.map(function (s) { return (s.id || "") + "|" + (s.url || ""); }).join(";");
  }

  function scheduleMathHydrationForEl(mdEl, text) {
    if (!mdEl || !containsMathSyntax(text)) return;
    if (window.katex && window.katex.renderToString) {
      hydrateMathElements(mdEl);
      return;
    }
    if (mdEl._ilyKatexWaiting) return;
    mdEl._ilyKatexWaiting = true;
    ensureKatexLoaded().then(function () {
      mdEl._ilyKatexWaiting = false;
      if (mdEl.isConnected) hydrateMathElements(mdEl);
    });
  }

  function renderIncrementalMarkdown(mdEl, fullText, isStreaming, options) {
    if (!mdEl) return false;
    var text = String(fullText || "");
    var sig = buildSourcesSignature(options);
    var st = mdEl._ilyStreamState;

    if (!isStreaming) {
      if (st && st.finalRendered && st.lastText === text && st.lastSig === sig) {
        return false;
      }
      // Preserve already-committed DOM & KaTeX equations at end of stream instead of rebuilding the entire message
      if (st && !st.finalRendered && st.lastSig === sig && st.committedEl && st.tailEl && text.indexOf(st.committedPrefix || "") === 0) {
        var finalTail = text.slice(st.committedEnd);
        st.tailEl.innerHTML = finalTail ? renderMarkdownSafe(finalTail, false, options) : "";
        st.finalRendered = true;
        st.lastText = text;
        scheduleMathHydrationForEl(mdEl, text);
        return true;
      }
      mdEl.innerHTML = renderMarkdownSafe(text, false, options);
      mdEl._ilyStreamState = {
        finalRendered: true,
        lastText: text,
        lastSig: sig,
        committedEnd: text.length
      };
      scheduleMathHydrationForEl(mdEl, text);
      return true;
    }

    if (st && !st.finalRendered && st.lastText === text && st.lastSig === sig) {
      return false;
    }

    // Initialize committed + tail containers once
    if (!st || st.finalRendered || st.lastSig !== sig || text.indexOf(st.committedPrefix || "") !== 0) {
      mdEl.innerHTML = '<div class="md-committed"></div><div class="md-tail"></div>';
      st = {
        finalRendered: false,
        lastText: "",
        lastSig: sig,
        committedEnd: 0,
        committedPrefix: "",
        committedEl: mdEl.firstElementChild,
        tailEl: mdEl.lastElementChild
      };
      mdEl._ilyStreamState = st;
    }

    var safeEnd = findSafeCommitBoundary(text);
    if (safeEnd > st.committedEnd) {
      var newlyDoneSlice = text.slice(st.committedEnd, safeEnd);
      if (newlyDoneSlice.trim()) {
        var noLeadingBlank = st.committedPrefix && !/\n[ \t]*\n$/.test(st.committedPrefix);
        var fragWrap = document.createElement("div");
        fragWrap.innerHTML = renderMarkdownSafe(newlyDoneSlice, false, options);

        // Merge consecutive committed list items cleanly into the preceding committed <ol>/<ul>
        if (noLeadingBlank && fragWrap.firstElementChild && st.committedEl.lastElementChild) {
          var firstNew = fragWrap.firstElementChild;
          var prevLast = st.committedEl.lastElementChild;
          if ((firstNew.tagName === "OL" || firstNew.tagName === "UL") && prevLast.tagName === firstNew.tagName) {
            while (firstNew.firstChild) prevLast.appendChild(firstNew.firstChild);
            fragWrap.removeChild(firstNew);
          }
        }

        var frag = document.createDocumentFragment();
        while (fragWrap.firstChild) {
          frag.appendChild(fragWrap.firstChild);
        }
        if (frag.childNodes.length) st.committedEl.appendChild(frag);
      }
      st.committedEnd = safeEnd;
      st.committedPrefix = text.slice(0, safeEnd);
    }

    var tailSlice = text.slice(st.committedEnd);
    st.tailEl.innerHTML = tailSlice
      ? renderMarkdownSafe(tailSlice, true, options) + '<span class="stream-cursor" aria-hidden="true"></span>'
      : '<span class="stream-cursor" aria-hidden="true"></span>';

    st.lastText = text;
    scheduleMathHydrationForEl(mdEl, text);
    return true;
  }

  // Adaptive image compression supporting single & multi-image payloads strictly under total budget
  function encodeCompressedVariant(img, maxDim, quality) {
    var origW = img.naturalWidth || img.width || 1000;
    var origH = img.naturalHeight || img.height || 1000;
    var scale = Math.min(1, maxDim / Math.max(origW, origH));
    var outW = Math.max(1, Math.round(origW * scale));
    var outH = Math.max(1, Math.round(origH * scale));
    var canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, 0, 0, outW, outH);
    var dataUrl = canvas.toDataURL("image/jpeg", quality);
    return { dataUrl: dataUrl, width: outW, height: outH };
  }

  function compressImageFile(file, targetBudgetChars) {
    var budget = Math.max(90000, Number(targetBudgetChars || MAX_TOTAL_IMAGE_CHARS));
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//i.test(file.type || "")) {
        reject(new Error("File harus berupa gambar (PNG, JPG, WebP, atau GIF)."));
        return;
      }
      var objUrl = URL.createObjectURL(file);
      var img = new Image();
      img.onerror = function () {
        URL.revokeObjectURL(objUrl);
        reject(new Error("Format gambar tidak didukung oleh browser."));
      };
      img.onload = function () {
        try {
          var origW = img.naturalWidth || img.width || 1000;
          var origH = img.naturalHeight || img.height || 1000;
          var maxDims = [1600, 1280, 1024, 800, 640, 480];
          var qualities = [0.85, 0.74, 0.62, 0.5, 0.38];
          var chosen = null;

          // Keep a high-resolution local copy (<= 2048px) for interactive lightbox zoom & download
          var viewerCopy = encodeCompressedVariant(img, 2048, 0.9);

          outer:
          for (var d = 0; d < maxDims.length; d++) {
            for (var q = 0; q < qualities.length; q++) {
              var attempt = encodeCompressedVariant(img, maxDims[d], qualities[q]);
              if (attempt.dataUrl.length <= budget) {
                chosen = attempt;
                break outer;
              }
            }
          }

          if (!chosen || chosen.dataUrl.length > budget) {
            reject(new Error("Ukuran gambar melebihi batas kompresi yang diizinkan server."));
            return;
          }

          var thumb = encodeCompressedVariant(img, 240, 0.68);
          resolve({
            id: genId("img"),
            name: file.name || "gambar.jpg",
            dataUrl: chosen.dataUrl,
            viewerDataUrl: viewerCopy.dataUrl.length <= 2400000 ? viewerCopy.dataUrl : chosen.dataUrl,
            thumbUrl: thumb.dataUrl,
            width: chosen.width,
            height: chosen.height,
            chars: chosen.dataUrl.length
          });
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      };
      img.src = objUrl;
    });
  }

  // Re-balance array of attached images so combined chars always stay under MAX_TOTAL_IMAGE_CHARS
  async function fitImagesUnderTotalBudget(imagesList, maxTotalChars) {
    var cap = Number(maxTotalChars || MAX_TOTAL_IMAGE_CHARS);
    var total = imagesList.reduce(function (sum, item) {
      return sum + (item && item.dataUrl ? item.dataUrl.length : 0);
    }, 0);
    if (total <= cap) return imagesList;

    var perBudget = Math.max(95000, Math.floor((cap - 15000) / Math.max(1, imagesList.length)));
    var resized = [];
    for (var i = 0; i < imagesList.length; i++) {
      var item = imagesList[i];
      if (!item || !item.dataUrl || item.dataUrl.length <= perBudget) {
        resized.push(item);
        continue;
      }
      var res = await new Promise(function (resolve, reject) {
        var img = new Image();
        img.onerror = function () { reject(new Error("Gagal mengoptimalkan salah satu gambar.")); };
        img.onload = function () {
          var maxDims = [1280, 1024, 800, 640, 480, 360];
          var qualities = [0.76, 0.62, 0.5, 0.38, 0.3];
          var picked = null;
          outer:
          for (var d = 0; d < maxDims.length; d++) {
            for (var q = 0; q < qualities.length; q++) {
              var a = encodeCompressedVariant(img, maxDims[d], qualities[q]);
              if (a.dataUrl.length <= perBudget) {
                picked = a;
                break outer;
              }
            }
          }
          if (!picked) {
            reject(new Error("Total ukuran " + imagesList.length + " gambar melebihi batas kirim server."));
            return;
          }
          resolve({
            id: item.id,
            name: item.name,
            dataUrl: picked.dataUrl,
            viewerDataUrl: item.viewerDataUrl || item.dataUrl,
            thumbUrl: item.thumbUrl,
            width: picked.width,
            height: picked.height,
            chars: picked.dataUrl.length
          });
        };
        img.src = item.viewerDataUrl || item.dataUrl;
      });
      resized.push(res);
    }
    return resized;
  }

  // ---- Collapsible Thinking panel (lazy body, no Markdown parsing, no fake timing) ----
  var THINK_ICON_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/></svg>';
  var THINK_CHEV_SVG = '<svg class="think-chev" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  function stampReasoningTime(msg, force) {
    if (!msg || !msg._rStart || typeof msg.reasoningMs === "number") return;
    if (force || (msg.content && String(msg.content).length > 0)) {
      msg.reasoningMs = Math.max(0, Date.now() - msg._rStart);
    }
  }

  function formatThinkDuration(ms) {
    if (typeof ms !== "number" || !isFinite(ms) || ms < 0) return "";
    var s = ms / 1000;
    if (s < 10) return s.toFixed(1).replace(".", ",") + " dtk";
    if (s < 60) return Math.round(s) + " dtk";
    var m = Math.floor(s / 60);
    var r = Math.round(s - m * 60);
    return m + " mnt" + (r ? " " + r + " dtk" : "");
  }

  function shouldShowThinkPanel(msg, isStreaming) {
    if (!msg) return false;
    if (msg.reasoning && String(msg.reasoning).trim()) return true;
    return Boolean(isStreaming && msg.thinkingUsed && !msg.content);
  }

  function renderThinkBody(panel) {
    if (!panel || !panel.classList.contains("is-open")) return;
    var body = panel.querySelector(".think-body");
    var msg = panel._ilyMsg;
    if (!body || !msg) return;
    var txt = String(msg.reasoning || "");
    if (panel._bodyLen === txt.length && panel._bodyOpenRendered) return;
    var stick = !panel._bodyOpenRendered || (body.scrollHeight - body.scrollTop - body.clientHeight) < 24;
    body.textContent = txt || (panel.getAttribute("data-state") === "thinking" ? "Menunggu ringkasan penalaran..." : "Ringkasan penalaran tidak tersedia.");
    panel._bodyLen = txt.length;
    panel._bodyOpenRendered = true;
    if (stick) body.scrollTop = body.scrollHeight;
  }

  function setThinkPanelOpen(panel, open, silent) {
    var head = panel.querySelector(".think-head");
    panel.classList.toggle("is-open", open);
    if (head) head.setAttribute("aria-expanded", String(open));
    var wrap = panel.querySelector(".think-body-wrap");
    if (wrap) wrap.setAttribute("aria-hidden", String(!open));
    var map = panel._openMap;
    var msg = panel._ilyMsg;
    if (!silent && map && msg && msg.id) {
      if (open) map[msg.id] = true; else delete map[msg.id];
    }
    if (panel._closeTimer) { clearTimeout(panel._closeTimer); panel._closeTimer = null; }
    if (open) {
      renderThinkBody(panel);
    } else {
      // Free hidden reasoning text from the DOM once the collapse animation has finished
      panel._closeTimer = setTimeout(function () {
        panel._closeTimer = null;
        if (!panel.classList.contains("is-open")) {
          var b = panel.querySelector(".think-body");
          if (b) b.textContent = "";
          panel._bodyLen = -1;
          panel._bodyOpenRendered = false;
        }
      }, 320);
    }
  }

  function createThinkPanel(msg, openMap) {
    var el = document.createElement("div");
    el.className = "think-panel";
    el.innerHTML =
      '<button type="button" class="think-head" aria-expanded="false">' +
        '<span class="think-icon">' + THINK_ICON_SVG + "</span>" +
        '<span class="think-label"></span>' +
        '<span class="think-time"></span>' +
        THINK_CHEV_SVG +
      "</button>" +
      '<div class="think-body-wrap" aria-hidden="true"><div class="think-body-clip"><div class="think-body"></div></div></div>';
    el._ilyMsg = msg;
    el._openMap = openMap || null;
    el._bodyLen = -1;
    el.querySelector(".think-head").addEventListener("click", function () {
      setThinkPanelOpen(el, !el.classList.contains("is-open"), false);
    });
    if (openMap && msg && msg.id && openMap[msg.id]) setThinkPanelOpen(el, true, true);
    return el;
  }

  // Creates/updates/removes the panel inside host. Never changes the open state by itself.
  function syncThinkPanel(host, beforeEl, msg, isStreaming, openMap) {
    if (!host) return null;
    var panel = host.querySelector(".think-panel");
    if (!shouldShowThinkPanel(msg, isStreaming)) {
      if (panel) panel.remove();
      return null;
    }
    if (!panel) {
      panel = createThinkPanel(msg, openMap);
      host.insertBefore(panel, (beforeEl && beforeEl.parentNode === host) ? beforeEl : host.firstChild);
    }
    panel._ilyMsg = msg;
    var thinking = Boolean(isStreaming && !msg.content);
    var state = thinking ? "thinking" : "done";
    var dur = thinking ? "" : formatThinkDuration(msg.reasoningMs);
    var sig = state + "|" + dur;
    if (panel._sig !== sig) {
      panel._sig = sig;
      panel.setAttribute("data-state", state);
      panel.querySelector(".think-label").textContent = thinking ? "Sedang berpikir..." : "Selesai berpikir";
      panel.querySelector(".think-time").textContent = dur ? "\u00B7 " + dur : "";
    }
    renderThinkBody(panel);
    return panel;
  }

  function buildBoundedHistory(messagesSlice, opts) {
    var clean = [];
    var total = 0;
    var o = opts || {};
    var maxMsgs = (typeof o.maxMessages === "number" && o.maxMessages > 0) ? o.maxMessages : MAX_HISTORY_MESSAGES;
    var maxPerMsg = (typeof o.maxPerMessage === "number" && o.maxPerMessage > 0) ? o.maxPerMessage : MAX_HISTORY_MESSAGE_CHARS;
    var maxTotal = (typeof o.maxTotalChars === "number" && o.maxTotalChars > 0) ? o.maxTotalChars : MAX_HISTORY_TOTAL_CHARS;
    var arr = Array.isArray(messagesSlice) ? messagesSlice : [];
    for (var i = arr.length - 1; i >= 0; i--) {
      var m = arr[i];
      if (!m || m.isError) continue;
      if (m.role !== "user" && m.role !== "assistant") continue;
      if (m.role === "assistant" && m.aborted && !m.isIncomplete) continue;
      var rawTxt = typeof m.content === "string" ? m.content : "";
      var txt = clampText(rawTxt, maxPerMsg);
      if (!txt) continue;
      if (m.role === "assistant" && txt === "_Dihentikan._") continue;
      if (total + txt.length > maxTotal && clean.length > 0) break;
      total += txt.length;
      clean.unshift({ role: m.role, content: txt });
      if (clean.length >= maxMsgs) break;
    }
    return clean;
  }

  function normalizeFinishReason(rawReason) {
    var r = String(rawReason || "").trim().toLowerCase();
    if (!r) return "";
    if (r === "max_tokens" || r === "length" || r === "max_output_tokens") return "length";
    if (r === "stop" || r === "eos" || r === "end_turn") return "stop";
    if (r === "content_filter" || r === "safety") return "content_filter";
    return r;
  }

  function extractChunkFields(obj) {
    var answerDelta = "";
    var reasoningDelta = "";
    var fullAnswer = "";
    var fullReasoning = "";
    var model = obj.model || "";
    var usage = obj.usage || null;
    var errorMsg = obj.error || "";
    var finishReason = "";

    if (obj.choices && Array.isArray(obj.choices) && obj.choices[0]) {
      var ch = obj.choices[0];
      if (ch.delta) {
        if (typeof ch.delta.content === "string") answerDelta += ch.delta.content;
        if (typeof ch.delta.reasoning_content === "string") reasoningDelta += ch.delta.reasoning_content;
        if (typeof ch.delta.reasoning === "string") reasoningDelta += ch.delta.reasoning;
      }
      if (ch.message) {
        if (typeof ch.message.content === "string") fullAnswer = ch.message.content;
        if (typeof ch.message.reasoning_content === "string") fullReasoning = ch.message.reasoning_content;
        if (typeof ch.message.reasoning === "string") fullReasoning = ch.message.reasoning;
      }
      if (ch.finish_reason) {
        finishReason = normalizeFinishReason(ch.finish_reason);
      }
    }

    if (!finishReason && obj.finish_reason) {
      finishReason = normalizeFinishReason(obj.finish_reason);
    }
    if (!finishReason && obj.done === true) {
      finishReason = "stop";
    }

    if (typeof obj.delta === "string") answerDelta += obj.delta;
    if (typeof obj.text === "string") answerDelta += obj.text;
    if (typeof obj.token === "string") answerDelta += obj.token;
    if (typeof obj.response === "string") answerDelta += obj.response;
    if (typeof obj.answer_delta === "string") answerDelta += obj.answer_delta;
    if (typeof obj.reasoning_delta === "string") reasoningDelta += obj.reasoning_delta;

    if (typeof obj.answer === "string") fullAnswer = obj.answer;
    if (typeof obj.reasoning === "string") fullReasoning = obj.reasoning;

    return {
      answerDelta: answerDelta,
      reasoningDelta: reasoningDelta,
      fullAnswer: fullAnswer,
      fullReasoning: fullReasoning,
      finishReason: finishReason,
      model: model,
      usage: usage,
      errorMsg: errorMsg
    };
  }

  function applyMergedText(currentBuf, deltaText, fullText) {
    var next = currentBuf;
    if (deltaText) {
      next += deltaText;
    } else if (fullText) {
      if (!next) next = fullText;
      else if (fullText.length >= next.length && fullText.indexOf(next) === 0) next = fullText;
    }
    return next;
  }

  function mergeContinuationText(baseText, continuationText) {
    var existing = String(baseText || "");
    var cont = String(continuationText || "");
    if (!existing) return cont;
    if (!cont) return existing;

    // Strip any overlapping repeated suffix up to 140 chars from continuation start
    var maxCheck = Math.min(140, existing.length, cont.length);
    var overlap = 0;
    for (var len = maxCheck; len >= 6; len--) {
      if (existing.slice(existing.length - len) === cont.slice(0, len)) {
        overlap = len;
        break;
      }
    }
    var trimmedCont = cont.slice(overlap);
    if (!trimmedCont) return existing;
    return existing + trimmedCont;
  }

  async function executeChatRequest(options) {
    var payload = options.payload;
    var assistantMsg = options.assistantMsg;
    var parentSignal = options.signal;
    var onNetworkSent = options.onNetworkSent;
    var onProgress = options.onProgress;
    var appendContinuation = !!options.appendContinuation;
    var baseContent = appendContinuation ? String(assistantMsg.content || "") : "";
    var baseReasoning = appendContinuation ? String(assistantMsg.reasoning || "") : "";
    var contContentBuf = "";
    var contReasoningBuf = "";

    var connectTimeoutMs = Number(options.connectTimeoutMs || CONNECT_TIMEOUT_MS);
    var idleTimeoutMs = Number(options.idleTimeoutMs || STREAM_IDLE_TIMEOUT_MS);
    var reqCtrl = new AbortController();
    var activeReader = null;
    var abortedByUser = false;
    var timeoutKind = "";
    var connectTimer = null;
    var idleTimer = null;

    var clearTimers = function () {
      if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    };

    var abortActiveStream = function () {
      try { reqCtrl.abort(); } catch (_) {}
      if (activeReader) {
        try { activeReader.cancel().catch(function () {}); } catch (_) {}
      }
    };

    var onParentAbort = function () {
      abortedByUser = true;
      clearTimers();
      abortActiveStream();
    };

    if (parentSignal) {
      if (parentSignal.aborted) {
        onParentAbort();
        var earlyAbort = new Error("Aborted");
        earlyAbort.name = "AbortError";
        throw earlyAbort;
      }
      parentSignal.addEventListener("abort", onParentAbort, { once: true });
    }

    var armIdleTimer = function (customMs) {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(function () {
        timeoutKind = "idle";
        abortActiveStream();
      }, customMs || idleTimeoutMs);
    };

    connectTimer = setTimeout(function () {
      timeoutKind = "connect";
      abortActiveStream();
    }, connectTimeoutMs);

    var response;
    try {
      response = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: reqCtrl.signal
      });
    } catch (fetchErr) {
      clearTimers();
      if (parentSignal) parentSignal.removeEventListener("abort", onParentAbort);
      if (abortedByUser) {
        var userErr = new Error("Aborted");
        userErr.name = "AbortError";
        throw userErr;
      }
      if (timeoutKind === "connect") {
        throw new Error("Koneksi ke server melebihi batas waktu. Silakan coba lagi.");
      }
      throw new Error("Koneksi jaringan ke server gagal atau terputus.");
    } finally {
      if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
    }

    if (onNetworkSent) onNetworkSent();

    if (!response.ok) {
      clearTimers();
      if (parentSignal) parentSignal.removeEventListener("abort", onParentAbort);
      var errText = "";
      var errJson = null;
      try {
        errText = await response.text();
        errJson = JSON.parse(errText);
      } catch (_) {}

      var rawMsg = (errJson && (errJson.error || errJson.message)) || errText || ("HTTP " + response.status);
      var lower = String(rawMsg).toLowerCase();

      var errorCode = String((errJson && errJson.code) || '').toUpperCase();
      if (response.status === 429 || errorCode === 'PROVIDER_DAILY_QUOTA' || errorCode === 'PROVIDER_RATE_LIMIT' || errorCode === 'REQUEST_BUSY' || errorCode === 'PROVIDER_UNAVAILABLE') {
        var retryRaw = response.headers.get('Retry-After') || (errJson && errJson.retryAfter);
        var seconds = Number(retryRaw);
        if (retryRaw && !Number.isFinite(seconds)) seconds = Math.ceil((Date.parse(retryRaw) - Date.now()) / 1000);
        var wait = retryRaw && Number.isFinite(seconds) && seconds > 0 ? ' Coba lagi dalam ' + Math.ceil(seconds) + ' detik.' : ' Coba lagi sebentar.';
        var friendly;
        if (errorCode === 'USER_RATE_LIMIT') friendly = 'Batas 10 pesan per menit tercapai.' + wait;
        else if (errorCode === 'PROVIDER_DAILY_QUOTA' || (errJson && errJson.daily === true)) friendly = 'Kuota harian layanan AI yang tersedia telah tercapai. Coba lagi setelah reset.';
        else if (errorCode === 'REQUEST_BUSY') friendly = 'Permintaan lain masih diproses.' + wait;
        else friendly = 'Layanan AI sedang sibuk atau mencapai batas sementara.' + wait;
        var rateErr = new Error(friendly);
        rateErr.code = errorCode || 'RATE_LIMIT_UNKNOWN';
        rateErr.status = response.status;
        throw rateErr;
      }

      if (response.status === 403) {
        throw new Error("Permintaan ditolak (" + rawMsg + "). Pastikan halaman dibuka dari domain ilyxx.dev dan verifikasi Turnstile sudah selesai.");
      }

      if (response.status === 413) {
        throw new Error("Ukuran permintaan terlalu besar. Kurangi jumlah lampiran gambar atau mulai percakapan baru.");
      }

      throw new Error("Server merespons error (" + response.status + "): " + rawMsg);
    }

    var headerModel = response.headers.get("X-Ily-Model") || "";
    if (headerModel) assistantMsg.model = headerModel;
    var finishGraceMs = response.headers.get("X-Ily-Stream-Contract") === "terminal-v2" ? FINISH_GRACE_MS : 1500;
    var headerMeta = parseWebSearchHeaders(response);
    if (!appendContinuation || headerMeta.status) {
      assistantMsg.webSearch = {
        requestedMode: normalizeSearchMode(payload && payload.search),
        status: headerMeta.status || (assistantMsg.webSearch && assistantMsg.webSearch.status) || "",
        sources: headerMeta.sources.length ? headerMeta.sources : ((assistantMsg.webSearch && assistantMsg.webSearch.sources) || [])
      };
      if (headerMeta.status && onProgress) onProgress();
    }

    var ctype = (response.headers.get("content-type") || "").toLowerCase();
    var sawDone = false;
    var finishReason = "";

    var applyContentUpdate = function (ansDelta, ansFull, rsnDelta, rsnFull) {
      if (appendContinuation) {
        contReasoningBuf = applyMergedText(contReasoningBuf, rsnDelta, rsnFull);
        contContentBuf = applyMergedText(contContentBuf, ansDelta, ansFull);
        assistantMsg.reasoning = mergeContinuationText(baseReasoning, contReasoningBuf);
        assistantMsg.content = mergeContinuationText(baseContent, contContentBuf);
      } else {
        assistantMsg.reasoning = applyMergedText(assistantMsg.reasoning || "", rsnDelta, rsnFull);
        assistantMsg.content = applyMergedText(assistantMsg.content || "", ansDelta, ansFull);
      }
      // Real reasoning clock: first reasoning token until first answer token (measured, never simulated)
      if (!appendContinuation) {
        if (assistantMsg.reasoning && !assistantMsg._rStart) assistantMsg._rStart = Date.now();
        stampReasoningTime(assistantMsg, false);
      }
    };

    try {
      if (ctype.indexOf("application/json") !== -1 && ctype.indexOf("text/event-stream") === -1) {
        armIdleTimer(idleTimeoutMs);
        var json = await response.json();
        clearTimers();
        applyContentUpdate("", json.answer || "", "", json.reasoning || "");
        assistantMsg.model = headerModel || (json.meta && json.meta.model) || json.model || MODEL_ID;
        assistantMsg.usage = json.usage || null;
        if (json.finish_reason || (json.choices && json.choices[0] && json.choices[0].finish_reason)) {
          finishReason = normalizeFinishReason(json.finish_reason || json.choices[0].finish_reason);
        } else {
          finishReason = "stop";
        }
        sawDone = true;
        if (json.webSearch) {
          assistantMsg.webSearch = mergeWebSearchMeta(assistantMsg.webSearch, json.webSearch);
        }
        if (onProgress) onProgress();
      } else if (response.body && response.body.getReader) {
        var reader = response.body.getReader();
        activeReader = reader;
        var decoder = new TextDecoder("utf-8");
        var buffer = "";
        var currentEvent = "";
        var dataLines = [];
        var stopReading = false;

        var flushSseEvent = function () {
          if (!dataLines.length) {
            currentEvent = "";
            return;
          }
          var payloadStr = dataLines.join("\n").trim();
          dataLines = [];
          var evtName = currentEvent;
          currentEvent = "";

          if (!payloadStr) return;
          if (payloadStr === "[DONE]") {
            sawDone = true;
            stopReading = true;
            return;
          }

          var parsed = null;
          try {
            parsed = JSON.parse(payloadStr);
          } catch (_) {
            // Never leak malformed JSON or partial SSE metadata into visible text
            return;
          }

          var extracted = extractChunkFields(parsed);
          if (extracted.errorMsg) {
            throw new Error(typeof extracted.errorMsg === "string" ? extracted.errorMsg : (extracted.errorMsg.message || "Provider mengembalikan error streaming."));
          }
          if (evtName === "reasoning" && typeof parsed.delta === "string") {
            applyContentUpdate("", "", parsed.delta, "");
          } else {
            applyContentUpdate(
              extracted.answerDelta,
              extracted.fullAnswer,
              extracted.reasoningDelta,
              extracted.fullReasoning
            );
          }
          if (extracted.finishReason) {
            finishReason = extracted.finishReason;
            // Shorten wait after valid completion signal so idle sockets never stall UI
            armIdleTimer(finishGraceMs);
          }
          if (extracted.model && !headerModel) assistantMsg.model = extracted.model;
          if (extracted.usage) assistantMsg.usage = extracted.usage;
          if (onProgress) onProgress();
        };

        var processBufferLines = function (isFinalFlush) {
          var pos = 0;
          while (pos < buffer.length) {
            var nlIdx = buffer.indexOf("\n", pos);
            if (nlIdx === -1) {
              if (!isFinalFlush) break;
              nlIdx = buffer.length;
            }
            var rawLine = buffer.slice(pos, nlIdx).replace(/\r$/, "");
            pos = nlIdx + 1;

            if (rawLine === "") {
              flushSseEvent();
              if (stopReading) break;
            } else if (rawLine.charAt(0) === ":") {
              // SSE keepalive/comment line; timer already reset
            } else if (rawLine.indexOf("event:") === 0) {
              currentEvent = rawLine.slice(6).trim();
            } else if (rawLine.indexOf("data:") === 0) {
              dataLines.push(rawLine.slice(5).trimStart());
            }
          }
          buffer = pos < buffer.length ? buffer.slice(pos) : "";
        };

        armIdleTimer(idleTimeoutMs);
        try {
          while (!stopReading) {
            var step = await reader.read();
            if (step.done) break;
            armIdleTimer(finishReason ? finishGraceMs : idleTimeoutMs);
            buffer += decoder.decode(step.value, { stream: true });
            processBufferLines(false);
          }
          if (stopReading) {
            try { reader.cancel().catch(function () {}); } catch (_) {}
          }
          buffer += decoder.decode();
          if (buffer && !stopReading && !abortedByUser && !timeoutKind) {
            processBufferLines(true);
          }
          if (!stopReading && !abortedByUser && !timeoutKind) flushSseEvent();
        } finally {
          activeReader = null;
          try { reader.releaseLock(); } catch (_) {}
        }
        if (abortedByUser) {
          var abortedErr = new Error("Aborted");
          abortedErr.name = "AbortError";
          throw abortedErr;
        }
        if (timeoutKind === "idle") {
          var idleErr = new Error("Aliran jawaban melebihi batas waktu tanpa aktivitas baru.");
          idleErr.name = "TimeoutError";
          throw idleErr;
        }
      } else {
        armIdleTimer(idleTimeoutMs);
        var fallbackRaw = await response.text();
        clearTimers();
        try {
          var fbJson = JSON.parse(fallbackRaw);
          applyContentUpdate("", fbJson.answer || "", "", fbJson.reasoning || "");
          assistantMsg.model = headerModel || (fbJson.meta && fbJson.meta.model) || fbJson.model || MODEL_ID;
          assistantMsg.usage = fbJson.usage || null;
          finishReason = normalizeFinishReason(fbJson.finish_reason) || "stop";
          if (fbJson.webSearch) {
            assistantMsg.webSearch = mergeWebSearchMeta(assistantMsg.webSearch, fbJson.webSearch);
          }
        } catch (_) {
          applyContentUpdate("", fallbackRaw, "", "");
          finishReason = "stop";
        }
        sawDone = true;
        if (onProgress) onProgress();
      }
    } catch (streamErr) {
      clearTimers();
      var hasPartial = Boolean((assistantMsg.content || "").trim() || (assistantMsg.reasoning || "").trim());
      if (abortedByUser) {
        assistantMsg.aborted = true;
        assistantMsg.finishReason = "user";
        assistantMsg.isIncomplete = hasPartial;
        var cancelErr = new Error("Aborted");
        cancelErr.name = "AbortError";
        throw cancelErr;
      }
      if (timeoutKind === "idle") {
        assistantMsg.finishReason = "timeout";
        assistantMsg.isIncomplete = true;
        assistantMsg.incompleteNote = "Aliran jawaban melebihi batas waktu tanpa aktivitas baru.";
        if (hasPartial) {
          if (onProgress) onProgress();
          return;
        }
        throw new Error("Koneksi streaming terhenti terlalu lama. Silakan kirim ulang.");
      }
      if (hasPartial) {
        assistantMsg.finishReason = "network";
        assistantMsg.isIncomplete = true;
        assistantMsg.incompleteNote = (streamErr && streamErr.message) ? streamErr.message : "Koneksi terputus saat menerima jawaban.";
        if (onProgress) onProgress();
        return;
      }
      throw streamErr;
    } finally {
      clearTimers();
      stampReasoningTime(assistantMsg, true);
      if (parentSignal) parentSignal.removeEventListener("abort", onParentAbort);
    }

    // Classify terminal completion status honestly
    var finalReason = finishReason || (sawDone ? "stop" : "");
    var isSseLike = ctype.indexOf("text/event-stream") !== -1 || (!ctype && Boolean(response.body));
    if (!finalReason && isSseLike) {
      finalReason = "stream_incomplete";
    }
    assistantMsg.finishReason = finalReason || "stop";
    if (finalReason === "length" || finalReason === "stream_incomplete") {
      assistantMsg.isIncomplete = Boolean((assistantMsg.content || "").trim());
      assistantMsg.incompleteNote = finalReason === "length"
        ? "Batas panjang respons model tercapai."
        : "Aliran jawaban berakhir sebelum sinyal selesai diterima.";
    } else if (finalReason === "content_filter") {
      assistantMsg.isIncomplete = Boolean((assistantMsg.content || "").trim());
      assistantMsg.incompleteNote = "Sebagian jawaban dibatasi oleh filter keamanan.";
    } else {
      assistantMsg.isIncomplete = false;
      assistantMsg.incompleteNote = "";
    }

    if (!assistantMsg.content && !assistantMsg.isError) {
      assistantMsg.content = "_Tidak ada teks jawaban yang dikembalikan oleh server._";
    }
  }

  // ---- On-demand Cloudflare Turnstile gate (single widget, single in-flight verification) ----
  // Verification runs only when the caller asks for a token (send / regenerate / continue).
  // Tokens are never cached, reused, or refreshed in the background.
  var TURNSTILE_ACQUIRE_TIMEOUT_MS = 120000;

  function createTurnstileGate(cfg) {
    var widgetId = null;
    var pending = null;
    var needsReset = false;
    var scriptWait = null;
    var emitUI = (cfg && cfg.onUI) || function () {};

    function makeErr(code, message) {
      var e = new Error(message);
      e.code = code;
      return e;
    }

    function waitForScript() {
      if (typeof window !== "undefined" && window.turnstile) return Promise.resolve(true);
      if (scriptWait) return scriptWait;
      scriptWait = new Promise(function (resolve) {
        if (cfg && cfg.ensureScript) { try { cfg.ensureScript(); } catch (_) {} }
        var tries = 0;
        var poll = setInterval(function () {
          tries++;
          if (window.turnstile) { clearInterval(poll); scriptWait = null; resolve(true); }
          else if (tries >= 60) { clearInterval(poll); scriptWait = null; resolve(false); }
        }, 150);
      });
      return scriptWait;
    }

    function removeWidget() {
      if (widgetId !== null && typeof window !== "undefined" && window.turnstile) {
        try { window.turnstile.remove(widgetId); } catch (_) {}
      }
      widgetId = null;
      needsReset = false;
    }

    function settle(ok, value) {
      if (!pending) return;
      var p = pending;
      pending = null;
      clearTimeout(p.timer);
      emitUI({ visible: false });
      if (ok) p.resolve(value); else p.reject(value);
    }

    function renderWidget() {
      var container = cfg.getContainer && cfg.getContainer();
      if (!container) throw makeErr("ts_unavailable", "Wadah verifikasi keamanan tidak tersedia.");
      widgetId = window.turnstile.render(container, {
        sitekey: TURNSTILE_SITE_KEY,
        action: TURNSTILE_ACTION,
        theme: cfg.getTheme ? cfg.getTheme() : "auto",
        appearance: "interaction-only",
        execution: "execute",
        size: "flexible",
        retry: "never",
        "refresh-expired": "never",
        "refresh-timeout": "never",
        callback: function (token) {
          if (!token) return;
          needsReset = true;
          settle(true, String(token));
        },
        "before-interactive-callback": function () {
          if (pending) emitUI({ visible: true, message: "Selesaikan pemeriksaan keamanan untuk melanjutkan." });
        },
        "after-interactive-callback": function () {
          emitUI({ visible: false });
        },
        "expired-callback": function () {
          // Silent: tokens are consumed immediately and never stored, so there is nothing to refresh.
        },
        "error-callback": function (code) {
          needsReset = true;
          settle(false, makeErr("ts_failed", "Verifikasi keamanan gagal" + (code ? " (" + code + ")" : "") + ". Pesan Anda tetap tersimpan, kirim ulang untuk mencoba lagi."));
          return true;
        },
        "timeout-callback": function () {
          needsReset = true;
          settle(false, makeErr("ts_timeout", "Verifikasi keamanan kedaluwarsa. Pesan Anda tetap tersimpan, kirim ulang untuk mencoba lagi."));
        }
      });
    }

    // Pre-render only. No challenge execution or reusable token is generated.
    function prewarm() {
      if (widgetId !== null || pending) return Promise.resolve(false);
      return waitForScript().then(function (ok) {
        if (!ok || widgetId !== null || pending) return false;
        try { renderWidget(); return true; }
        catch (_) { removeWidget(); return false; }
      }).catch(function () { return false; });
    }

    function acquire() {
      if (pending) return pending.promise;
      var p = {};
      p.promise = new Promise(function (resolve, reject) { p.resolve = resolve; p.reject = reject; });
      pending = p;
      p.timer = setTimeout(function () {
        if (pending !== p) return;
        removeWidget();
        settle(false, makeErr("ts_timeout", "Verifikasi keamanan terlalu lama. Pesan Anda tetap tersimpan, kirim ulang untuk mencoba lagi."));
      }, TURNSTILE_ACQUIRE_TIMEOUT_MS);

      waitForScript().then(function (ok) {
        if (pending !== p) return;
        if (!ok) {
          settle(false, makeErr("ts_unavailable", "Skrip keamanan Cloudflare gagal dimuat. Periksa koneksi lalu coba lagi."));
          return;
        }
        try {
          if (widgetId === null) {
            renderWidget();
          } else if (needsReset) {
            window.turnstile.reset(widgetId);
            needsReset = false;
          }
          window.turnstile.execute(widgetId);
        } catch (e) {
          removeWidget();
          settle(false, (e && e.code) ? e : makeErr("ts_failed", "Verifikasi keamanan tidak dapat dijalankan. Coba lagi."));
        }
      });
      return p.promise;
    }

    function cancel() {
      if (!pending) return;
      removeWidget();
      settle(false, makeErr("ts_cancelled", "Verifikasi dibatalkan."));
    }

    // Drops an idle widget (e.g. after a theme change). Never starts a challenge.
    function invalidateWidget() {
      if (!pending) removeWidget();
    }

    return {
      prewarm: prewarm,
      acquire: acquire,
      cancel: cancel,
      invalidateWidget: invalidateWidget,
      isPending: function () { return pending !== null; }
    };
  }

  function deriveDeterministicTitle(question, fallbackCtxTitle) {
    var raw = String(question || "").replace(/\s+/g, " ").trim();
    if (!raw && fallbackCtxTitle) raw = fallbackCtxTitle;
    if (!raw) return "Percakapan Baru";
    return raw.length > 44 ? raw.slice(0, 42).trimEnd() + "..." : raw;
  }

  function copyToClipboard(text, btn, doneLabel) {
    if (!text) return;
    var prev = btn ? btn.textContent : "";
    var finish = function () {
      if (!btn) return;
      btn.textContent = doneLabel || "Tersalin";
      btn.classList.add("is-copied");
      setTimeout(function () {
        btn.textContent = prev;
        btn.classList.remove("is-copied");
      }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(finish).catch(function () {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (_) {}
        document.body.removeChild(ta);
        finish();
      });
    } else {
      finish();
    }
  }

  global.IlySenseiCore = {
    API_ENDPOINT: API_ENDPOINT,
    TURNSTILE_SITE_KEY: TURNSTILE_SITE_KEY,
    TURNSTILE_ACTION: TURNSTILE_ACTION,
    createTurnstileGate: createTurnstileGate,
    MODEL_ID: MODEL_ID,
    MAX_IMAGES_PER_MESSAGE: MAX_IMAGES_PER_MESSAGE,
    MAX_IMAGE_DATA_URL_CHARS: MAX_TOTAL_IMAGE_CHARS,
    MAX_TOTAL_IMAGE_CHARS: MAX_TOTAL_IMAGE_CHARS,
    MAX_CONTEXT_CHARS: MAX_CONTEXT_CHARS,
    MAX_HISTORY_MESSAGES: MAX_HISTORY_MESSAGES,
    MAX_HISTORY_MESSAGE_CHARS: MAX_HISTORY_MESSAGE_CHARS,
    MAX_HISTORY_TOTAL_CHARS: MAX_HISTORY_TOTAL_CHARS,
    LS_KEYS: LS_KEYS,
    MODE_CONFIG: MODE_CONFIG,
    syncThinkPanel: syncThinkPanel,
    formatThinkDuration: formatThinkDuration,
    HUMANIZER_NOTE: HUMANIZER_NOTE,
    SEARCH_MODE_META: SEARCH_MODE_META,
    normalizeSearchMode: normalizeSearchMode,
    safeGet: safeGet,
    safeSet: safeSet,
    safeParseJson: safeParseJson,
    genId: genId,
    escapeHtml: escapeHtml,
    clampText: clampText,
    sanitizeUrl: sanitizeUrl,
    sanitizeExternalUrl: sanitizeExternalUrl,
    normalizeWebSources: normalizeWebSources,
    parseWebSearchHeaders: parseWebSearchHeaders,
    mergeWebSearchMeta: mergeWebSearchMeta,
    getWebStatusInfo: getWebStatusInfo,
    buildWebSearchHtml: buildWebSearchHtml,
    containsMathSyntax: containsMathSyntax,
    ensureKatexLoaded: ensureKatexLoaded,
    hydrateMathElements: hydrateMathElements,
    renderMarkdownSafe: renderMarkdownSafe,
    renderIncrementalMarkdown: renderIncrementalMarkdown,
    mergeContinuationText: mergeContinuationText,
    compressImageFile: compressImageFile,
    fitImagesUnderTotalBudget: fitImagesUnderTotalBudget,
    buildBoundedHistory: buildBoundedHistory,
    executeChatRequest: executeChatRequest,
    deriveDeterministicTitle: deriveDeterministicTitle,
    copyToClipboard: copyToClipboard
  };
})(window);
