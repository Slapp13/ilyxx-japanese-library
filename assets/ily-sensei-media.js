(function (global) {
  "use strict";

  var DB_NAME = "ily_sensei_media_v1";
  var DB_VERSION = 1;
  var STORE_NAME = "images";
  var dbPromise = null;
  var activeObjectUrls = [];

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      if (!global.indexedDB) {
        resolve(null);
        return;
      }
      try {
        var req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (ev) {
          var db = ev.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            var store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
            store.createIndex("by_chat", "chatId", { unique: false });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (_) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function dataUrlToBlob(dataUrl) {
    try {
      var parts = String(dataUrl || "").split(",");
      if (parts.length < 2) return null;
      var mimeMatch = parts[0].match(/data:([^;]+)/i);
      var mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
      var bin = atob(parts[1]);
      var len = bin.length;
      var bytes = new Uint8Array(len);
      for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    } catch (_) {
      return null;
    }
  }

  async function putImages(records) {
    var db = await openDb();
    if (!db || !records || !records.length) return false;
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(STORE_NAME, "readwrite");
        var store = tx.objectStore(STORE_NAME);
        records.forEach(function (rec) {
          var blob = dataUrlToBlob(rec.viewerDataUrl || rec.dataUrl);
          store.put({
            id: rec.id,
            chatId: rec.chatId,
            msgId: rec.msgId,
            name: rec.name || "gambar.jpg",
            thumbUrl: rec.thumbUrl || "",
            blob: blob || null,
            fallbackUrl: blob ? "" : (rec.viewerDataUrl || rec.dataUrl || ""),
            width: rec.width || 0,
            height: rec.height || 0,
            createdAt: Date.now()
          });
        });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
        tx.onabort = function () { resolve(false); };
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function getImage(id) {
    var db = await openDb();
    if (!db || !id) return null;
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(STORE_NAME, "readonly");
        var req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function getThumbMap(ids) {
    var out = {};
    if (!ids || !ids.length) return out;
    var db = await openDb();
    if (!db) return out;
    await Promise.all(ids.map(function (id) {
      return getImage(id).then(function (rec) {
        if (rec) {
          out[id] = rec.thumbUrl || rec.fallbackUrl || (rec.blob ? createTrackedUrl(rec.blob) : "");
        }
      });
    }));
    return out;
  }

  async function deleteImagesForChat(chatId) {
    var db = await openDb();
    if (!db || !chatId) return;
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(STORE_NAME, "readwrite");
        var store = tx.objectStore(STORE_NAME);
        var idx = store.index("by_chat");
        var req = idx.openCursor(global.IDBKeyRange.only(chatId));
        req.onsuccess = function (ev) {
          var cursor = ev.target.result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          }
        };
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      } catch (_) {
        resolve();
      }
    });
  }

  async function clearAllImages() {
    var db = await openDb();
    if (!db) return;
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      } catch (_) {
        resolve();
      }
    });
  }

  function createTrackedUrl(blobOrDataUrl) {
    if (!blobOrDataUrl) return "";
    if (typeof blobOrDataUrl === "string") return blobOrDataUrl;
    try {
      var u = URL.createObjectURL(blobOrDataUrl);
      activeObjectUrls.push(u);
      return u;
    } catch (_) {
      return "";
    }
  }

  function releaseTrackedUrls() {
    while (activeObjectUrls.length) {
      var u = activeObjectUrls.pop();
      try { URL.revokeObjectURL(u); } catch (_) {}
    }
  }

  // ==================== INTERACTIVE FULLSCREEN LIGHTBOX ====================
  var viewer = null;

  function ensureViewerDom() {
    if (viewer) return viewer;

    if (!document.getElementById("ily-lightbox-styles")) {
      var st = document.createElement("style");
      st.id = "ily-lightbox-styles";
      st.textContent = [
        ".ily-lb-overlay {",
        "  position: fixed; inset: 0; z-index: 220;",
        "  background: rgba(7, 10, 12, 0.95);",
        "  display: flex; flex-direction: column;",
        "  opacity: 0; transition: opacity 0.2s cubic-bezier(0.22, 1, 0.36, 1);",
        "  user-select: none; touch-action: none;",
        "}",
        ".ily-lb-overlay.is-open { opacity: 1; }",
        ".ily-lb-overlay[hidden] { display: none !important; }",
        ".ily-lb-top {",
        "  display: flex; align-items: center; justify-content: space-between; gap: 12px;",
        "  padding: 12px 16px; color: #F1F5F9; z-index: 2;",
        "}",
        ".ily-lb-meta { display: flex; align-items: center; gap: 10px; min-width: 0; }",
        ".ily-lb-counter { font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; padding: 3px 9px; border-radius: 999px; background: rgba(16, 185, 129, 0.16); color: #86EFAC; border: 1px solid rgba(34, 197, 94, 0.36); white-space: nowrap; }",
        ".ily-lb-name { font-size: 0.84rem; font-weight: 600; color: #CBD5E1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 44vw; }",
        ".ily-lb-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }",
        ".ily-lb-btn {",
        "  height: 36px; padding: 0 12px; border-radius: 8px;",
        "  border: 1px solid rgba(255,255,255,0.16); background: rgba(24, 28, 36, 0.85);",
        "  color: #F8FAFC; font-family: inherit; font-size: 0.8rem; font-weight: 600;",
        "  display: inline-flex; align-items: center; justify-content: center; gap: 6px;",
        "  cursor: pointer; transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;",
        "}",
        ".ily-lb-btn:hover, .ily-lb-btn:focus-visible { border-color: rgba(34,197,94,0.65); box-shadow: 0 0 14px rgba(34,197,94,0.28); outline: none; }",
        ".ily-lb-stage {",
        "  position: relative; flex: 1 1 auto; min-height: 0;",
        "  display: flex; align-items: center; justify-content: center; overflow: hidden;",
        "  transform: scale(0.95); transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);",
        "}",
        ".ily-lb-overlay.is-open .ily-lb-stage { transform: scale(1); }",
        ".ily-lb-img {",
        "  max-width: 92vw; max-height: 78dvh; object-fit: contain;",
        "  border-radius: 6px; will-change: transform;",
        "  transform-origin: center center; transition: transform 0.14s ease-out;",
        "  cursor: grab;",
        "}",
        ".ily-lb-img.is-dragging { transition: none; cursor: grabbing; }",
        ".ily-lb-nav {",
        "  position: absolute; top: 50%; transform: translateY(-50%); z-index: 3;",
        "  width: 42px; height: 42px; border-radius: 999px;",
        "  border: 1px solid rgba(255,255,255,0.2); background: rgba(15, 20, 26, 0.8);",
        "  color: #F8FAFC; font-size: 1.25rem; cursor: pointer;",
        "  display: inline-flex; align-items: center; justify-content: center;",
        "}",
        ".ily-lb-nav:hover { border-color: #22C55E; box-shadow: 0 0 16px rgba(34,197,94,0.35); }",
        ".ily-lb-prev { left: 16px; }",
        ".ily-lb-next { right: 16px; }",
        ".ily-lb-nav[hidden] { display: none !important; }",
        ".ily-lb-bottom {",
        "  display: flex; justify-content: center; padding: 12px 16px max(14px, env(safe-area-inset-bottom)); z-index: 2;",
        "}",
        ".ily-lb-pill {",
        "  display: inline-flex; align-items: center; gap: 6px; padding: 5px 8px; border-radius: 999px;",
        "  background: rgba(20, 24, 30, 0.9); border: 1px solid rgba(255,255,255,0.14);",
        "}",
        ".ily-lb-pill .ily-lb-btn { height: 30px; padding: 0 10px; font-size: 0.76rem; border-radius: 999px; border-color: transparent; background: transparent; }",
        ".ily-lb-zoom-val { font-family: 'JetBrains Mono', monospace; font-size: 0.76rem; color: #E2E8F0; min-width: 46px; text-align: center; }",
        "@media (max-width: 640px) {",
        "  .ily-lb-nav { width: 36px; height: 36px; }",
        "  .ily-lb-prev { left: 8px; } .ily-lb-next { right: 8px; }",
        "  .ily-lb-name { display: none; }",
        "}"
      ].join("\n");
      document.head.appendChild(st);
    }

    var el = document.createElement("div");
    el.className = "ily-lb-overlay";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Penampil Gambar Layar Penuh");
    el.hidden = true;
    el.innerHTML =
      '<div class="ily-lb-top">' +
        '<div class="ily-lb-meta">' +
          '<span class="ily-lb-counter" id="ily-lb-counter">1 / 1</span>' +
          '<span class="ily-lb-name" id="ily-lb-name">gambar.jpg</span>' +
        "</div>" +
        '<div class="ily-lb-actions">' +
          '<button type="button" class="ily-lb-btn" id="ily-lb-download">Unduh</button>' +
          '<button type="button" class="ily-lb-btn" id="ily-lb-close" aria-label="Tutup penampil">&times; Tutup</button>' +
        "</div>" +
      "</div>" +
      '<div class="ily-lb-stage" id="ily-lb-stage">' +
        '<button type="button" class="ily-lb-nav ily-lb-prev" id="ily-lb-prev" aria-label="Gambar sebelumnya">&lsaquo;</button>' +
        '<img class="ily-lb-img" id="ily-lb-img" alt="Pratinjau gambar penuh">' +
        '<button type="button" class="ily-lb-nav ily-lb-next" id="ily-lb-next" aria-label="Gambar berikutnya">&rsaquo;</button>' +
      "</div>" +
      '<div class="ily-lb-bottom">' +
        '<div class="ily-lb-pill">' +
          '<button type="button" class="ily-lb-btn" id="ily-lb-out" aria-label="Perkecil">&minus;</button>' +
          '<span class="ily-lb-zoom-val" id="ily-lb-zoom-val">100%</span>' +
          '<button type="button" class="ily-lb-btn" id="ily-lb-in" aria-label="Perbesar">+</button>' +
          '<button type="button" class="ily-lb-btn" id="ily-lb-reset">Reset</button>' +
        "</div>" +
      "</div>";

    document.body.appendChild(el);

    var state = {
      items: [],
      index: 0,
      scale: 1,
      tx: 0,
      ty: 0,
      restoreEl: null,
      viewerUrls: [],
      dragging: false,
      startX: 0,
      startY: 0,
      pinchDist: 0,
      pinchStartScale: 1,
      swipeStartX: 0,
      swipeStartY: 0,
      lastTap: 0
    };

    var imgEl = el.querySelector("#ily-lb-img");
    var stageEl = el.querySelector("#ily-lb-stage");
    var counterEl = el.querySelector("#ily-lb-counter");
    var nameEl = el.querySelector("#ily-lb-name");
    var zoomValEl = el.querySelector("#ily-lb-zoom-val");
    var prevBtn = el.querySelector("#ily-lb-prev");
    var nextBtn = el.querySelector("#ily-lb-next");
    var closeBtn = el.querySelector("#ily-lb-close");

    function applyTransform() {
      imgEl.style.transform = "translate3d(" + state.tx.toFixed(1) + "px, " + state.ty.toFixed(1) + "px, 0) scale(" + state.scale.toFixed(3) + ")";
      zoomValEl.textContent = Math.round(state.scale * 100) + "%";
    }

    function resetZoom() {
      state.scale = 1;
      state.tx = 0;
      state.ty = 0;
      applyTransform();
    }

    function setZoom(nextScale) {
      state.scale = Math.min(5, Math.max(0.5, nextScale));
      if (state.scale <= 1.01) {
        state.tx = 0;
        state.ty = 0;
      }
      applyTransform();
    }

    async function showAt(index) {
      if (!state.items.length) return;
      state.index = (index + state.items.length) % state.items.length;
      resetZoom();

      var item = state.items[state.index];
      counterEl.textContent = (state.index + 1) + " / " + state.items.length;
      nameEl.textContent = item.name || "gambar.jpg";
      prevBtn.hidden = state.items.length <= 1;
      nextBtn.hidden = state.items.length <= 1;

      // Immediately show thumbnail or memory copy, then lazily resolve higher-res IndexedDB copy if present
      var resolvedSrc = item.viewerDataUrl || item.dataUrl || item.fallbackUrl || item.thumbUrl || "";
      imgEl.src = resolvedSrc;

      if (item.id && !item.viewerDataUrl && !item.dataUrl) {
        var rec = await getImage(item.id);
        if (rec) {
          var srcUrl = rec.blob ? URL.createObjectURL(rec.blob) : (rec.fallbackUrl || rec.thumbUrl || "");
          if (rec.blob && srcUrl) state.viewerUrls.push(srcUrl);
          if (srcUrl && state.items[state.index] === item) {
            item._resolvedDownloadUrl = srcUrl;
            imgEl.src = srcUrl;
          }
        }
      }
    }

    function close() {
      if (el.hidden) return;
      el.classList.remove("is-open");
      setTimeout(function () {
        el.hidden = true;
        imgEl.removeAttribute("src");
        while (state.viewerUrls.length) {
          try { URL.revokeObjectURL(state.viewerUrls.pop()); } catch (_) {}
        }
        if (state.restoreEl && typeof state.restoreEl.focus === "function") {
          try { state.restoreEl.focus(); } catch (_) {}
        }
      }, 150);
    }

    function open(items, startIndex, restoreEl) {
      if (!items || !items.length) return;
      state.items = items.slice();
      state.restoreEl = restoreEl || document.activeElement;
      el.hidden = false;
      requestAnimationFrame(function () { el.classList.add("is-open"); });
      showAt(startIndex || 0);
      setTimeout(function () { closeBtn.focus(); }, 20);
    }

    closeBtn.addEventListener("click", close);
    prevBtn.addEventListener("click", function () { showAt(state.index - 1); });
    nextBtn.addEventListener("click", function () { showAt(state.index + 1); });
    el.querySelector("#ily-lb-in").addEventListener("click", function () { setZoom(state.scale + 0.45); });
    el.querySelector("#ily-lb-out").addEventListener("click", function () { setZoom(state.scale - 0.45); });
    el.querySelector("#ily-lb-reset").addEventListener("click", resetZoom);

    el.querySelector("#ily-lb-download").addEventListener("click", function () {
      var cur = state.items[state.index];
      if (!cur) return;
      var href = cur._resolvedDownloadUrl || cur.viewerDataUrl || cur.dataUrl || imgEl.src;
      if (!href) return;
      var a = document.createElement("a");
      a.href = href;
      a.download = cur.name || ("ily-sensei-" + (state.index + 1) + ".jpg");
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });

    stageEl.addEventListener("click", function (ev) {
      if (ev.target === stageEl) close();
    });

    stageEl.addEventListener("wheel", function (ev) {
      ev.preventDefault();
      var delta = ev.deltaY < 0 ? 0.25 : -0.25;
      setZoom(state.scale + delta);
    }, { passive: false });

    imgEl.addEventListener("dblclick", function (ev) {
      ev.preventDefault();
      setZoom(state.scale > 1.2 ? 1 : 2.25);
    });

    // Mouse pan
    imgEl.addEventListener("mousedown", function (ev) {
      if (state.scale <= 1.05 || ev.button !== 0) return;
      ev.preventDefault();
      state.dragging = true;
      state.startX = ev.clientX - state.tx;
      state.startY = ev.clientY - state.ty;
      imgEl.classList.add("is-dragging");
    });

    global.addEventListener("mousemove", function (ev) {
      if (!state.dragging || el.hidden) return;
      state.tx = ev.clientX - state.startX;
      state.ty = ev.clientY - state.startY;
      applyTransform();
    });

    global.addEventListener("mouseup", function () {
      if (!state.dragging) return;
      state.dragging = false;
      imgEl.classList.remove("is-dragging");
    });

    // Touch pinch-to-zoom, pan & horizontal gallery swipe
    stageEl.addEventListener("touchstart", function (ev) {
      if (ev.touches.length === 2) {
        var dx = ev.touches[0].clientX - ev.touches[1].clientX;
        var dy = ev.touches[0].clientY - ev.touches[1].clientY;
        state.pinchDist = Math.hypot(dx, dy);
        state.pinchStartScale = state.scale;
      } else if (ev.touches.length === 1) {
        var t = ev.touches[0];
        var now = Date.now();
        if (now - state.lastTap < 280) {
          setZoom(state.scale > 1.2 ? 1 : 2.2);
          state.lastTap = 0;
          return;
        }
        state.lastTap = now;
        state.swipeStartX = t.clientX;
        state.swipeStartY = t.clientY;
        if (state.scale > 1.05) {
          state.dragging = true;
          state.startX = t.clientX - state.tx;
          state.startY = t.clientY - state.ty;
          imgEl.classList.add("is-dragging");
        }
      }
    }, { passive: true });

    stageEl.addEventListener("touchmove", function (ev) {
      if (ev.touches.length === 2 && state.pinchDist > 0) {
        ev.preventDefault();
        var dx = ev.touches[0].clientX - ev.touches[1].clientX;
        var dy = ev.touches[0].clientY - ev.touches[1].clientY;
        var dist = Math.hypot(dx, dy);
        setZoom(state.pinchStartScale * (dist / state.pinchDist));
      } else if (ev.touches.length === 1 && state.dragging && state.scale > 1.05) {
        ev.preventDefault();
        state.tx = ev.touches[0].clientX - state.startX;
        state.ty = ev.touches[0].clientY - state.startY;
        applyTransform();
      }
    }, { passive: false });

    stageEl.addEventListener("touchend", function (ev) {
      if (ev.touches.length === 0) {
        if (state.dragging) {
          state.dragging = false;
          imgEl.classList.remove("is-dragging");
        } else if (state.scale <= 1.05 && ev.changedTouches && ev.changedTouches[0] && state.items.length > 1) {
          var dx = ev.changedTouches[0].clientX - state.swipeStartX;
          var dy = ev.changedTouches[0].clientY - state.swipeStartY;
          if (Math.abs(dx) > 55 && Math.abs(dy) < 60) {
            showAt(dx < 0 ? state.index + 1 : state.index - 1);
          }
        }
        state.pinchDist = 0;
      }
    }, { passive: true });

    // Keyboard navigation & focus trap helper
    document.addEventListener("keydown", function (ev) {
      if (el.hidden) return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        close();
      } else if (ev.key === "ArrowLeft" && state.items.length > 1) {
        ev.preventDefault();
        showAt(state.index - 1);
      } else if (ev.key === "ArrowRight" && state.items.length > 1) {
        ev.preventDefault();
        showAt(state.index + 1);
      } else if (ev.key === "+" || ev.key === "=") {
        setZoom(state.scale + 0.3);
      } else if (ev.key === "-") {
        setZoom(state.scale - 0.3);
      }
    });

    viewer = { open: open, close: close };
    return viewer;
  }

  function openLightbox(items, startIndex, triggerEl) {
    ensureViewerDom().open(items, startIndex, triggerEl);
  }

  global.IlySenseiMedia = {
    putImages: putImages,
    getImage: getImage,
    getThumbMap: getThumbMap,
    deleteImagesForChat: deleteImagesForChat,
    clearAllImages: clearAllImages,
    createTrackedUrl: createTrackedUrl,
    releaseTrackedUrls: releaseTrackedUrls,
    openLightbox: openLightbox
  };
})(window);
