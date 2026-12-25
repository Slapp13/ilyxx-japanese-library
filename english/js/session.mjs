// Pemutar soal: satu layar per soal, umpan balik, dan pengulangan soal yang salah.
import { $, $$, esc, grade, shuffle } from "./util.mjs";
import { fox, icon } from "./art.mjs";
import { sfx, say, hush, canSpeak, listenTo, stopListening, pronunciation, hasRecorder } from "./audio.mjs";
import { state, save, schedule, skill, track } from "./store.mjs";
import { tokens } from "./exercises.mjs";

const PRAISE = ["Tepat!", "Mantap!", "Betul!", "Keren!", "Pas sekali!", "Bagus!"];
const passive = new Set(["learn", "note", "passage"]);
const soundButtons = (text, big = false) => (canSpeak() ? `<div class="sound-row ${big ? "big" : ""}"><button type="button" class="sound" data-say="${esc(text)}" aria-label="Putar audio">${icon("sound", big ? 38 : 22)}</button><button type="button" class="sound slow" data-say="${esc(text)}" data-slow aria-label="Putar pelan">${icon("slow", big ? 26 : 20)}</button></div>` : "");

export function passageHtml(reading) {
  return `<article class="passage"><h2 lang="en">${esc(reading.title)}</h2>${reading.lines.map((line) => `<p>${canSpeak() ? `<button type="button" class="sound tiny" data-say="${esc(line.text)}" aria-label="Putar baris ini">${icon("sound", 16)}</button>` : ""}<span lang="en">${line.who ? `<b>${esc(line.who)}</b> ` : ""}${esc(line.text)}</span></p>`).join("")}</article>`;
}
export function noteHtml(unit) {
  return `<div class="note-card">${unit.notes.map((note) => `<p>${esc(note)}</p>`).join("")}<ul class="examples">${unit.examples.map((item) => `<li>${canSpeak() ? `<button type="button" class="sound tiny" data-say="${esc(item.en)}" aria-label="Putar contoh">${icon("sound", 16)}</button>` : ""}<span><b lang="en">${esc(item.en)}</b><small>${esc(item.id)}</small></span></li>`).join("")}</ul></div>`;
}

// Teks Inggris yang dieja oleh papan jembatan.
function bridge(item, value) {
  if (item.type === "learn") return item.words.map((word) => word.en).join(" ");
  if (item.type === "note") return item.unit.title;
  if (item.type === "passage") return item.unit.reading.title;
  if (item.type === "write") return String(value || "Your own words").split(/\s+/).slice(0, 10).join(" ");
  if (item.pairs) return item.pairs.map((pair) => pair.a).join(" ");
  if (item.type === "gap") return item.text.replace(/\(.*?\)/g, "").replace(/___/g, item.answer).trim();
  return item.after || (item.english || item.passage ? item.answer : item.say || item.audio || item.text);
}
/* options: { items, hearts, retry, onExit, onFinish, onFail, label } */
export function play(root, options) {
  const queue = options.items.slice();
  const scored = queue.filter((item) => !passive.has(item.type)).length;
  const run = { index: 0, skipped: 0, hearts: options.hearts || 0, right: 0, firstTry: 0, wrongKeys: new Set(), combo: 0, bestCombo: 0, started: Date.now(), answered: 0 };
  let current, value = null, checked = false, closed = false;

  root.innerHTML = `<div class="session"><header class="session-top"><button type="button" class="icon-btn" id="quit" aria-label="Keluar dari sesi">${icon("close")}</button><div class="bar" role="progressbar" aria-label="Kemajuan sesi" aria-valuemin="0" aria-valuemax="100"><i></i></div><span class="steam" id="steam" hidden></span>${options.hearts ? `<span class="hearts" id="hearts"></span>` : ""}</header>${options.boss ? `<div class="boss-bar" aria-hidden="true"><b>Hening</b><span><i></i></span></div>` : ""}<div class="panel"><main class="session-main" id="stage" tabindex="-1"></main><footer class="session-foot" id="foot"><div class="foot-inner"><div id="feedback" role="status"></div><div class="foot-actions"><button type="button" class="btn ghost" id="skip"></button><button type="button" class="btn" id="go">Periksa</button></div></div></footer></div><dialog class="sheet" id="quit-dialog"><form method="dialog">${fox("sad", { size: 96 })}<h2>Yakin mau keluar?</h2><p>Kemajuan di sesi ini tidak tersimpan.</p><button class="btn wide" value="stay">Lanjut belajar</button><button class="btn ghost wide" value="leave">Keluar</button></form></dialog></div>`;
  const stage = $("#stage", root), go = $("#go", root), skip = $("#skip", root), foot = $("#foot", root), feedback = $("#feedback", root), dialog = $("#quit-dialog", root);

  const ride = options.ride, panel = $(".panel", root), watch = ride && new ResizeObserver(() => options.cover(innerHeight - panel.getBoundingClientRect().top)); watch?.observe(panel);
  const close = () => { closed = true; watch?.disconnect(); hush(); stopListening(); document.removeEventListener("keydown", keys); };
  const setReady = (ready) => { go.disabled = !ready; };
  const setValue = (next) => { value = next; setReady(Array.isArray(next) ? next.length > 0 : Boolean(next)); };
  const drawBar = () => {
    const percent = Math.round((run.index / queue.length) * 100);
    $(".bar i", root).style.width = `${percent}%`;
    $(".bar", root).setAttribute("aria-valuenow", percent);
    if (options.hearts) $("#hearts", root).innerHTML = `${icon("heart", 22)} <b>${run.hearts}</b>`, $("#hearts", root).setAttribute("aria-label", `Sisa nyawa ${run.hearts}`);
  };

  function show() {
    if (run.index >= queue.length) return finish();
    current = queue[run.index]; value = null; checked = false;
    foot.className = "session-foot"; feedback.innerHTML = ""; skip.hidden = true; go.hidden = false; go.textContent = "Periksa"; setReady(false);
    drawBar();
    const retry = current.retry ? `<p class="retry">${icon("repeat", 16)} Coba lagi soal yang tadi salah</p>` : "";
    const head = (title) => `${retry}<h1 class="ask">${esc(title)}</h1>`;
    stage.innerHTML = VIEWS[current.type](current, head);
    panel.classList.remove("rise", "tuck"); void panel.offsetWidth; panel.classList.add("rise");
    stage.scrollTop = 0; window.scrollTo(0, 0);
    BIND[current.type]?.(current);
    if (passive.has(current.type)) { go.textContent = "Lanjut"; setReady(true); checked = true; }
    const auto = current.audio || (current.type === "pick" && current.say);
    if (auto && state.settings.listen) setTimeout(() => !closed && queue[run.index] === current && say(auto), 250);
    if (!["type", "write"].includes(current.type)) stage.focus({ preventScroll: true });
  }

  const optionList = (item, english) => `<div class="options" role="radiogroup" aria-label="Pilihan jawaban">${item.options.map((option, index) => `<button type="button" class="option" role="radio" aria-checked="false" data-value="${esc(option)}"><kbd>${index + 1}</kbd><span ${english ? 'lang="en"' : ""}>${esc(option)}</span></button>`).join("")}</div>`;
  const VIEWS = {
    learn: (item) => `<h1 class="ask">Kata baru</h1><div class="new-words">${item.words.map((word) => `<div class="new-word">${soundButtons(word.en)}<div><b lang="en">${esc(word.en)}</b><span>${esc(word.id)}</span>${word.def ? `<small lang="en">${esc(word.def)}</small>` : ""}</div></div>`).join("")}</div>`,
    note: (item) => `<p class="eyebrow">Kunci unit ini</p><h1 class="ask">${esc(item.unit.goal)}</h1>${noteHtml(item.unit)}`,
    passage: (item) => `<p class="eyebrow">Baca pelan-pelan, pertanyaannya menyusul</p>${soundButtons(item.unit.reading.lines.map((line) => line.text).join(" "))}${passageHtml(item.unit.reading)}`,
    pick: (item, head) => `${head(item.title)}${item.audio ? soundButtons(item.audio, true) : `<div class="prompt">${item.say ? soundButtons(item.say) : ""}<p ${item.say ? 'lang="en"' : ""}>${esc(item.text)}</p></div>`}${item.passage ? `<details class="passage-again"><summary>Lihat bacaannya lagi</summary>${passageHtml(item.passage)}</details>` : ""}${optionList(item, item.english)}`,
    gap: (item, head) => `${head(item.title)}<div class="prompt gap"><p lang="en">${esc(item.text).replace(/___/g, '<span class="blank">&nbsp;</span>')}</p></div>${optionList(item, true)}`,
    match: (item, head) => `${head(item.title)}<div class="match"><div>${shuffle(item.pairs).map((pair) => `<button type="button" class="option" data-side="a" data-key="${pair.key}"><span lang="en">${esc(pair.a)}</span></button>`).join("")}</div><div>${shuffle(item.pairs).map((pair) => `<button type="button" class="option" data-side="b" data-key="${pair.key}"><span>${esc(pair.b)}</span></button>`).join("")}</div></div>`,
    build: (item, head) => `${head(item.title)}${item.audio ? soundButtons(item.audio, true) : `<div class="prompt talk">${fox("happy", { size: 84 })}<p>${esc(item.text)}</p></div>`}<div class="answer-line" id="line" aria-label="Kalimatmu" aria-live="polite"></div><div class="bank" id="bank">${item.bank.map((word, index) => `<button type="button" class="chip" lang="en" data-index="${index}">${esc(word)}</button>`).join("")}</div>`,
    type: (item, head) => `${head(item.title)}${item.audio ? soundButtons(item.audio, true) : `<div class="prompt"><p>${esc(item.text)}</p>${item.hint ? `<small lang="en">${esc(item.hint)}</small>` : ""}</div>`}<label class="sr" for="reply">Jawabanmu</label>${item.long ? `<textarea id="reply" class="field" rows="2" lang="en" autocomplete="off" autocapitalize="sentences" spellcheck="false" placeholder="Ketik di sini"></textarea>` : `<input id="reply" class="field" lang="en" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(item.accept[0][0])}…">`}`,
    speak: (item, head) => `${head(item.title)}<div class="prompt talk">${fox("happy", { size: 84 })}<div><p lang="en" id="target">${esc(item.text)}</p><small>${esc(item.note)}</small></div></div>${soundButtons(item.text)}<button type="button" class="mic" id="mic">${icon("mic", 30)}<span>${hasRecorder ? "Tekan lalu bicara" : "Sudah kuucapkan"}</span></button><p class="hint" id="mic-note">${hasRecorder ? "Pengenalan suara memakai layanan bawaan browser." : "Browser ini belum bisa mengenali suara. Dengarkan contohnya, tirukan, lalu tekan tombol."}</p>`,
    write: (item) => `<p class="eyebrow">Tugas menulis</p><h1 class="ask">${esc(item.unit.task.prompt)}</h1><label class="sr" for="reply">Tulisanmu</label><textarea id="reply" class="field long" rows="6" lang="en" placeholder="Tulis dalam bahasa Inggris…">${esc(state.writing[item.unit.id] || "")}</textarea><p class="hint" id="count"></p>`,
  };
  const pickable = (item) => $$(".option", stage).forEach((button) => button.addEventListener("click", () => {
    if (checked) return;
    $$(".option", stage).forEach((other) => { const on = other === button; other.classList.toggle("on", on); other.setAttribute("aria-checked", on); });
    if (item.type === "gap") $$(".blank", stage).forEach((blank) => { blank.textContent = button.dataset.value; blank.classList.add("filled"); });
    if (item.english && canSpeak() && state.settings.listen) say(button.dataset.value); else sfx("tap");
    setValue(button.dataset.value);
  }));
  const BIND = {
    pick: (item) => { pickable(item); if (item.audio) offerMute(); }, gap: pickable,
    match: (item) => {
      go.hidden = true;
      let first = null, left = item.pairs.length; const missed = new Set();
      $$(".option", stage).forEach((button) => button.addEventListener("click", () => {
        if (button.disabled) return;
        if (button.dataset.side === "a" && state.settings.listen) say(button.textContent);
        if (!first || first.dataset.side === button.dataset.side) { first?.classList.remove("on"); first = button; button.classList.add("on"); return; }
        const pair = [first, button]; first = null;
        pair.forEach((b) => b.classList.remove("on"));
        if (pair[0].dataset.key === pair[1].dataset.key) {
          pair.forEach((b) => { b.classList.add("good"); b.disabled = true; }); left -= 1;
          if (left === 0) { item.missed = missed; settle(missed.size <= 1, "", { quiet: missed.size > 1 }); } else sfx("match");
        } else {
          pair.forEach((b) => { missed.add(b.dataset.key); b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 450); });
          sfx("wrong");
        }
      }));
    },
    build: (item) => {
      const picked = [], line = $("#line", stage), bank = $("#bank", stage);
      const draw = () => {
        line.innerHTML = picked.map((index, at) => `<button type="button" class="chip" lang="en" data-at="${at}" aria-label="Hapus ${esc(item.bank[index])}">${esc(item.bank[index])}</button>`).join("");
        $$(".chip", bank).forEach((chip) => { const used = picked.includes(Number(chip.dataset.index)); chip.disabled = used; chip.classList.toggle("used", used); });
        setValue(picked.map((index) => item.bank[index]));
      };
      bank.addEventListener("click", (event) => { const chip = event.target.closest(".chip"); if (!chip || chip.disabled || checked) return; picked.push(Number(chip.dataset.index)); if (!item.audio && state.settings.listen) say(chip.textContent); else sfx("tap"); draw(); });
      line.addEventListener("click", (event) => { const chip = event.target.closest(".chip"); if (!chip || checked) return; picked.splice(Number(chip.dataset.at), 1); sfx("tap"); draw(); });
      if (item.audio) offerMute();
    },
    type: (item) => { const field = $("#reply", stage); field.addEventListener("input", () => setValue(field.value.trim())); field.focus({ preventScroll: true }); if (item.audio) offerMute(); },
    write: () => {
      const field = $("#reply", stage), count = $("#count", stage);
      const update = () => { const words = tokens(field.value).length; count.textContent = words < 5 ? `${words} kata. Tulis minimal 5 kata.` : `${words} kata`; value = field.value.trim(); setReady(words >= 5); };
      field.addEventListener("input", update); update();
      go.textContent = "Bandingkan dengan contoh"; skip.hidden = false; skip.textContent = "Lewati"; skip.onclick = () => next();
    },
    speak: (item) => {
      go.hidden = true; skip.hidden = false; skip.textContent = "Belum bisa bicara sekarang"; skip.onclick = () => { stopListening(); run.skipped += 1; next(); };
      let tries = 0; const mic = $("#mic", stage), info = $("#mic-note", stage);
      mic.addEventListener("click", async () => {
        if (checked) return;
        if (!hasRecorder) { state.count.spoken += 1; return settle(true); }
        if (mic.classList.contains("live")) return stopListening();
        mic.classList.add("live"); $("span", mic).textContent = "Mendengarkan…";
        try {
          const heard = await listenTo();
          if (closed || current !== item) return;
          const result = pronunciation(item.text, heard); tries += 1;
          const parts = item.text.split(/\s+/);
          if (parts.length === result.hits.length) $("#target", stage).innerHTML = parts.map((word, i) => `<span class="${result.hits[i] ? "hit" : "miss"}">${esc(word)}</span>`).join(" ");
          if (result.score >= 0.7) { state.count.spoken += 1; settle(true, `Terdengar: "${heard[0]}"`); }
          else if (tries >= 3) settle(false, `Terdengar: "${heard[0]}"`, { gentle: true });
          else info.textContent = `Terdengar: "${heard[0]}". Coba sekali lagi, lebih pelan.`;
        } catch (error) {
          if (closed || current !== item) return;
          info.textContent = ["not-allowed", "service-not-allowed"].includes(error.message) ? "Izin mikrofon belum diberikan. Aktifkan di pengaturan browser, atau lewati soal ini." : "Suaramu belum terdengar. Coba lagi lebih dekat ke mikrofon.";
        } finally { mic.classList.remove("live"); const text = $("span", mic); if (text) text.textContent = "Tekan lalu bicara"; }
      });
    },
  };
  function offerMute() { skip.hidden = false; skip.textContent = "Belum bisa mendengar sekarang"; skip.onclick = () => { state.settings.listen = false; save(); options.onMuted?.(); run.skipped += 1; for (let i = queue.length - 1; i > run.index; i -= 1) if (queue[i].audio) { if (!queue[i].retry) run.skipped += 1; queue.splice(i, 1); } next(); }; }

  function check() {
    const item = current;
    if (item.type === "pick" || item.type === "gap") {
      const ok = value === item.answer;
      $$(".option", stage).forEach((button) => { if (button.dataset.value === item.answer) button.classList.add("good"); else if (button.classList.contains("on")) button.classList.add("bad"); });
      return settle(ok);
    }
    if (item.type === "build") return settle(grade(value.join(" "), item.accept) === "ok");
    if (item.type === "type") { $("#reply", stage).readOnly = true; const result = grade(value, item.accept); return settle(result !== "no", result === "typo" ? "Hampir tepat, ada salah ketik kecil." : ""); }
    if (item.type === "write") {
      const first = !state.writing[item.unit.id];
      state.writing[item.unit.id] = value.slice(0, 4000); track("write"); skill("writing", true); save();
      checked = true; skip.hidden = true; sfx("right"); $("#reply", stage).readOnly = true; run.wrote = true; run.newWriting = first;
      stage.insertAdjacentHTML("beforeend", `<section class="model"><h2>Contoh jawaban</h2><p lang="en">${esc(item.unit.task.model)}</p><p class="hint">Bandingkan: apakah pesannya jelas? Apakah tata bahasa unit ini sudah dipakai? Tulisanmu tersimpan di Profil.</p></section>`);
      $(".model", stage).scrollIntoView({ block: "nearest" }); go.textContent = "Lanjut"; setReady(true);
    }
    return undefined;
  }

  function pop(text, kind = "") { if (!ride) return; const box = document.createElement("p"); box.className = `burst ${kind}`; box.setAttribute("aria-hidden", "true"); box.textContent = text; $(".session", root).append(box); setTimeout(() => box.remove(), 1500); }
  function settle(ok, message = "", { gentle = false } = {}) {
    const item = current; checked = true; run.answered += 1; hush();
    const keys = item.pairs ? item.pairs.map((pair) => [pair.key, !item.missed.has(pair.key)]) : item.key ? [[item.key, ok]] : [];
    if (!item.retry) { keys.forEach(([key, good]) => schedule(key, good)); skill(item.skill, ok); if (ok) run.firstTry += 1; }
    if (ok) {
      run.right += 1; run.combo += 1; run.bestCombo = Math.max(run.bestCombo, run.combo);
      state.count.combo = Math.max(state.count.combo, run.combo); track("combo", run.combo, "max"); if (item.skill === "listening") track("listen");
      sfx("right");
    } else {
      run.combo = 0; if (item.key) run.wrongKeys.add(item.key); sfx("wrong");
      if (options.hearts) run.hearts -= 1;
      if (options.retry && !gentle && !item.pairs && (item.tries || 0) < 3) queue.push({ ...item, retry: true, tries: (item.tries || 0) + 1, options: item.options && shuffle(item.options), bank: item.bank && shuffle(item.bank) });
    }
    const done = run.index === queue.length - 1, lost = options.hearts && run.hearts <= 0;
    ride?.answer(ok, bridge(item, value), { combo: run.combo }); options.onCombo?.(run.combo);
    if (lost) ride?.derail(); else if (done) ride?.arrive();
    const steam = $("#steam", root); steam.hidden = run.combo < 2; steam.innerHTML = `${icon("bolt", 18)}<b>x${run.combo}</b>`; steam.classList.toggle("hot", run.combo >= 5);
    if (options.boss) { $(".boss-bar i", root).style.width = `${Math.max(0, 100 - (run.right / scored) * 100)}%`; if (!ok) root.classList.add("splat"), setTimeout(() => root.classList.remove("splat"), 1300); }
    if (ok) pop(run.combo % 5 === 0 ? `${run.combo} beruntun!` : run.combo > 1 ? `x${run.combo}` : "Tepat!", run.combo % 5 === 0 ? "big" : ""); else pop(options.boss ? "Kena gigit!" : "Awas!", "bad");
    save(); drawBar();
    const solution = item.after || item.answer || "";
    const title = ok ? (run.combo > 0 && run.combo % 5 === 0 ? `${run.combo} benar beruntun!` : PRAISE[Math.floor(Math.random() * PRAISE.length)]) : item.pairs ? "Selesai, tapi masih ada yang tertukar" : gentle ? "Tidak apa-apa, lanjut dulu" : "Belum tepat";
    const reveal = solution && (!ok || message || ["build", "type"].includes(item.type) || item.audio);
    feedback.innerHTML = `<div class="fb">${fox(ok ? "cheer" : "sad", { size: 64 })}<div><b>${title}</b>${message ? `<p>${esc(message)}</p>` : ""}${reveal && item.type !== "gap" && !(ride && item.type === "pick") ? `<p>${ok ? "" : "Jawaban: "}<span ${item.after || item.english ? 'lang="en"' : ""}>${esc(solution)}</span></p>` : ""}${item.note ? `<p class="why">${esc(item.note)}</p>` : ""}</div></div>`;
    // Panel melipat supaya jembatannya terlihat; soal lengkapnya diringkas di umpan balik.
    if (ride) { const full = item.type === "gap" ? [bridge(item)] : item.type === "pick" ? [item.audio || item.text, item.answer] : []; if (full.length) $(".fb b", feedback).insertAdjacentHTML("afterend", `<p class="recap">${full.map((text) => `<span>${esc(text)}</span>`).join(" → ")}</p>`); panel.classList.add("tuck"); }
    foot.classList.add(ok ? "is-good" : "is-bad"); go.hidden = false; skip.hidden = true; go.textContent = "Lanjut"; setReady(true);
    if (item.after && ok && item.type !== "speak" && state.settings.listen) say(item.after);
    go.focus({ preventScroll: true });
  }
  function next() { if (passive.has(current.type) || (current.type === "write" && checked)) { ride?.answer(true, bridge(current, value), { combo: 0 }); if (run.index === queue.length - 1) ride?.arrive(); }
    if (options.hearts && run.hearts <= 0) { close(); return options.onFail(result()); } run.index += 1; hush(); return show(); }
  const result = () => ({ ...run, scored, accuracy: Math.min(100, Math.round((run.firstTry / Math.max(1, scored - run.skipped - (options.items.some((item) => item.type === "write") ? 1 : 0))) * 100)), seconds: Math.round((Date.now() - run.started) / 1000) });
  function finish() { $(".bar i", root).style.width = "100%"; close(); options.onFinish(result()); }

  go.addEventListener("click", () => (checked ? next() : check()));
  $("#quit", root).addEventListener("click", () => { if (run.answered === 0) { close(); options.onExit(); } else dialog.showModal(); });
  dialog.addEventListener("close", () => { if (dialog.returnValue === "leave") { close(); options.onExit(); } });
  function keys(event) {
    if (dialog.open || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const typing = /INPUT|TEXTAREA/.test(event.target.tagName) && !event.target.readOnly;
    if (event.key === "Enter" && !go.hidden && !go.disabled && !(current.type === "write" && !checked) && (typing || event.target === stage || event.target === document.body || event.target.classList?.contains("option") || event.target.readOnly)) { event.preventDefault(); go.click(); }
    else if (!typing && /^[1-4]$/.test(event.key) && !checked && ["pick", "gap"].includes(current.type)) $$(".option", stage)[Number(event.key) - 1]?.click();
  }
  document.addEventListener("keydown", keys);
  show();
  return close;
}
