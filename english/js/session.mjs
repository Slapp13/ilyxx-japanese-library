// Pemutar soal: satu layar per soal, umpan balik, dan pengulangan soal yang salah.
import { $, $$, esc, grade, shuffle, glide } from "./util.mjs";
import { scene as scenery, train as engine, fox, icon, gauge, token } from "./art.mjs";
import { sfx, say, hush, canSpeak, listenTo, stopListening, pronunciation, hasRecorder } from "./audio.mjs";
import { state, save, schedule, skill, track } from "./store.mjs";
import { tokens } from "./exercises.mjs";

const PRAISE = ["Tepat!", "Mantap!", "Betul!", "Rel aman!", "Pas sekali!", "Lancar!"];
const FULL = 100, BOOST = 3, CRIT = 3; // tekanan penuh, jawaban ber-XP ganda, combo untuk serangan kritis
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
// Hening mencuri satu kata: hurufnya tertutup tinta, tapi huruf pertamanya masih kelihatan.
const inked = (word) => `<span class="real">${esc(word)}</span><span class="ink" data-mask="${esc(word[0])}${"•".repeat(Math.max(2, word.length - 1))}"></span>`;
function steal(item, stage) {
  if (item.type === "build") {
    const wanted = tokens(item.accept[0]).map((word) => word.toLowerCase()), chips = $$("#bank .chip", stage).filter((chip) => chip.textContent.length > 2 && wanted.includes(chip.textContent.toLowerCase()));
    if (wanted.length < 4 || !chips.length) return null;
    const chip = shuffle(chips)[0]; chip.innerHTML = inked(chip.textContent); chip.classList.add("stolen"); chip.setAttribute("aria-label", `Kata tertutup tinta, huruf pertamanya ${chip.textContent[0]}`); return chip;
  }
  const box = $(".prompt p", stage); if (!box || item.audio) return null;
  const spots = []; let words = 0;
  for (const node of [...box.childNodes].filter((child) => child.nodeType === 3)) for (const hit of node.data.matchAll(/[\p{L}']+/gu)) { words += 1; if (hit[0].length > 2) spots.push([node, hit]); }
  if (words < 4 || !spots.length) return null;
  const [node, hit] = shuffle(spots)[0], rest = node.splitText(hit.index), button = document.createElement("button"); rest.data = rest.data.slice(hit[0].length);
  button.type = "button"; button.className = "stolen"; button.innerHTML = inked(hit[0]); button.setAttribute("aria-label", `Kata tertutup tinta, huruf pertamanya ${hit[0][0]}. Ketuk untuk mengintip.`);
  button.onclick = () => { button.classList.add("back", "peeked"); button.removeAttribute("aria-label"); }; rest.before(button); return button;
}
/* options: { items, hearts, retry, boss, steam, stage: { boost, phase }, onExit, onFinish, onFail } */
/* Tanpa dunia 3D, kereta tetap berjalan: pemandangan gambar yang digeser perangkat, hampir tanpa beban. */
const strip = (place) => `<div class="strip" aria-hidden="true"><div class="strip-land">${place ? scenery(place).repeat(2) : ""}</div><div class="strip-rail"></div><div class="strip-train">${engine(state.wear.livery, 210)}</div></div>`;
export function play(root, options) {
  const queue = options.items.slice();
  const scored = queue.filter((item) => !passive.has(item.type)).length;
  const run = { index: 0, skipped: 0, hearts: options.hearts || 0, right: 0, firstTry: 0, wrongKeys: new Set(), combo: 0, bestCombo: 0, started: Date.now(), answered: 0, boosted: 0, whistles: 0, rescued: 0 };
  const boss = options.boss ? { full: Math.round(scored * 1.5), hp: Math.round(scored * 1.5), phase: 1 } : null, usesSteam = options.steam !== false && scored > 0;
  let current, value = null, checked = false, closed = false, steam = 0, boost = 0, stolen = null;

  root.innerHTML = `<div class="session">${options.ride ? "" : strip(options.scenery)}<header class="session-top"><button type="button" class="icon-btn" id="quit" aria-label="Keluar dari sesi">${icon("close")}</button><div class="bar track" role="progressbar" aria-label="Kemajuan pelajaran" aria-valuemin="0" aria-valuemax="100"><i></i><span class="runner" aria-hidden="true">${token("train", 34)}</span></div><span class="combo" id="combo" hidden></span>${options.hearts ? `<span class="hearts" id="hearts"></span>` : ""}${usesSteam ? `<button type="button" class="steam" id="steam" disabled>${gauge()}<span>Peluit</span></button>` : ""}</header>${boss ? `<div class="boss-bar" data-phase="1"><span class="boss-face" aria-hidden="true">${token("hush", 50)}</span><b>Hening</b><span class="hp" aria-hidden="true"><u></u><i></i></span><small id="phase">Fase 1 dari 3</small></div>` : ""}<div class="panel"><main class="session-main" id="stage" tabindex="-1"></main><footer class="session-foot" id="foot"><div class="foot-inner"><div id="feedback" role="status"></div><div class="foot-actions"><button type="button" class="btn ghost" id="skip"></button><button type="button" class="btn" id="go">Periksa</button></div></div></footer></div><dialog class="sheet" id="quit-dialog"><form method="dialog">${fox("sad", { size: 96 })}<h2>Turun di sini?</h2><p>Pelajaran ini belum selesai, jadi belum tercatat. Kata yang sudah kamu jawab tetap tersimpan.</p><button class="btn wide" value="stay">Lanjut jalan</button><button class="btn ghost wide" value="leave">Turun</button></form></dialog></div>`;
  const stage = $("#stage", root), go = $("#go", root), skip = $("#skip", root), foot = $("#foot", root), feedback = $("#feedback", root), dialog = $("#quit-dialog", root);

  const ride = options.ride, panel = $(".panel", root), watch = ride && new ResizeObserver(() => options.cover(panel.offsetHeight, panel.getBoundingClientRect())); watch?.observe(panel);
  const close = () => { closed = true; if (boost) options.stage?.boost(false); watch?.disconnect(); hush(); stopListening(); document.removeEventListener("keydown", keys); };
  const setReady = (ready) => { go.disabled = !ready; };
  const setValue = (next) => { value = next; setReady(Array.isArray(next) ? next.length > 0 : Boolean(next)); };
  const drawBar = () => {
    const percent = Math.round((run.index / queue.length) * 100);
    $(".track i", root).style.transform = `scaleX(${percent / 100})`; $(".runner", root).style.transform = `translateX(${percent}%)`;
    $(".bar", root).setAttribute("aria-valuenow", percent);
    if (options.hearts) $("#hearts", root).innerHTML = Array.from({ length: options.hearts }, (_, i) => `<span class="${i < run.hearts ? "" : "gone"}">${token("heart", 26)}</span>`).join(""), $("#hearts", root).setAttribute("aria-label", `Sisa nyawa ${run.hearts}`);
  };

  /* Tekanan uap: naik dari jawaban benar, lalu ditukar dengan tarikan peluit. */
  const drawSteam = () => {
    const button = $("#steam", root); if (!button) return; const ready = steam >= FULL && !boost;
    button.disabled = !ready; button.classList.toggle("ready", ready); button.classList.toggle("boost", boost > 0); $(".needle", button).style.transform = `rotate(${-120 + (boost ? boost / BOOST : steam / FULL) * 240}deg)`;
    $("span", button).textContent = boost ? `XP x2 · ${boost}` : ready ? "Tarik!" : `${steam}%`; button.setAttribute("aria-label", boost ? `XP ganda, tersisa ${boost} jawaban` : ready ? "Tekanan penuh. Tarik peluit untuk XP ganda" : `Tekanan uap ${steam} persen`); button.title = ready ? "Tarik peluit (W)" : "Tekanan uap";
  };
  function pull() { if (steam < FULL || boost || closed) return; steam = 0; boost = BOOST; run.whistles += 1; state.count.whistles += 1; track("steam"); save(); sfx("whistle"); options.stage?.boost(true); pop("Uap penuh!", "big"); drawSteam(); }
  const drawBoss = (hurt = "") => {
    const box = $(".boss-bar", root), share = boss.hp / boss.full; $("i", box).style.transform = $("u", box).style.transform = `scaleX(${share})`; if (!hurt) return; box.classList.remove("hurt", "crit"); void box.offsetWidth; box.classList.add(hurt);
  };
  function strike(last) {
    const crit = run.combo >= CRIT; boss.hp = last ? 0 : Math.max(1, boss.hp - (crit ? 2 : 1)); drawBoss(crit ? "crit" : "hurt"); if (crit) sfx("crit");
    const share = boss.hp / boss.full, road = run.index / queue.length, phase = share < 0.36 || road > 0.72 ? 3 : share < 0.7 || road > 0.4 ? 2 : 1;
    if (phase > boss.phase && !last) { boss.phase = phase; $(".boss-bar", root).dataset.phase = phase; $("#phase", root).textContent = `Fase ${phase} dari 3`; options.stage?.phase(phase); setTimeout(() => !closed && pop(phase === 2 ? "Hening mulai mencuri kata!" : "Hening terdesak!", "dark"), 900); }
    return crit;
  }

  function show() {
    if (run.index >= queue.length) return finish();
    if (ride && stage.innerHTML) glide(panel, render); else render();
    return undefined;
  }
  function render() {
    current = queue[run.index]; value = null; checked = false;
    foot.className = "session-foot"; feedback.innerHTML = ""; panel.classList.remove("tuck"); stolen = null; skip.hidden = true; go.hidden = false; go.textContent = "Periksa"; setReady(false);
    drawBar();
    const retry = current.retry ? `<p class="retry">${icon("repeat", 16)} Jembatan ini tadi putus. Sambung lagi.</p>` : "";
    const head = (title) => `${retry}<h1 class="ask">${esc(title)}</h1>`;
    stage.innerHTML = VIEWS[current.type](current, head);
    stage.classList.remove("enter"); void stage.offsetWidth; stage.classList.add("enter");
    stage.scrollTop = 0; window.scrollTo(0, 0);
    BIND[current.type]?.(current);
    if (boss && (boss.phase === 3 || boss.phase === 2 && run.index % 2)) { stolen = steal(current, stage); if (stolen) sfx("steal"); }
    if (passive.has(current.type)) { go.textContent = "Lanjut"; setReady(true); checked = true; }
    const auto = current.audio || (current.type === "pick" && current.say);
    if (auto && state.settings.listen) setTimeout(() => !closed && queue[run.index] === current && say(auto), 250);
    if (!["type", "write"].includes(current.type)) stage.focus({ preventScroll: true });
  }

  const optionList = (item, english) => `<div class="options" role="radiogroup" aria-label="Pilihan jawaban">${item.options.map((option, index) => `<button type="button" class="option" role="radio" aria-checked="false" data-value="${esc(option)}"><kbd>${index + 1}</kbd><span ${english ? 'lang="en"' : ""}>${esc(option)}</span></button>`).join("")}</div>`;
  const VIEWS = {
    learn: (item) => `<h1 class="ask">Muat kata baru</h1><div class="new-words">${item.words.map((word) => `<div class="new-word">${soundButtons(word.en)}<div><b lang="en">${esc(word.en)}</b><span>${esc(word.id)}</span>${word.def ? `<small lang="en">${esc(word.def)}</small>` : ""}</div></div>`).join("")}</div>`,
    note: (item) => `<p class="eyebrow">Buku saku masinis</p><h1 class="ask">${esc(item.unit.goal)}</h1>${noteHtml(item.unit)}`,
    passage: (item) => `<p class="eyebrow">Baca dulu, soalnya menyusul</p>${soundButtons(item.unit.reading.lines.map((line) => line.text).join(" "))}${passageHtml(item.unit.reading)}`,
    pick: (item, head) => `${head(item.title)}${item.audio ? soundButtons(item.audio, true) : `<div class="prompt">${item.say ? soundButtons(item.say) : ""}<p ${item.say ? 'lang="en"' : ""}>${esc(item.text)}</p></div>`}${item.passage ? `<details class="passage-again"><summary>Buka lagi bacaannya</summary>${passageHtml(item.passage)}</details>` : ""}${optionList(item, item.english)}`,
    gap: (item, head) => `${head(item.title)}<div class="prompt gap"><p lang="en">${esc(item.text).replace(/___/g, '<span class="blank">&nbsp;</span>')}</p></div>${optionList(item, true)}`,
    match: (item, head) => `${head(item.title)}<div class="match"><div>${shuffle(item.pairs).map((pair) => `<button type="button" class="option" data-side="a" data-key="${pair.key}"><span lang="en">${esc(pair.a)}</span></button>`).join("")}</div><div>${shuffle(item.pairs).map((pair) => `<button type="button" class="option" data-side="b" data-key="${pair.key}"><span>${esc(pair.b)}</span></button>`).join("")}</div></div>`,
    build: (item, head) => `${head(item.title)}${item.audio ? soundButtons(item.audio, true) : `<div class="prompt"><p>${esc(item.text)}</p></div>`}<div class="answer-line" id="line" aria-label="Kalimatmu" aria-live="polite"></div><div class="bank" id="bank">${item.bank.map((word, index) => `<button type="button" class="chip" lang="en" data-index="${index}">${esc(word)}</button>`).join("")}</div>`,
    type: (item, head) => `${head(item.title)}${item.audio ? soundButtons(item.audio, true) : `<div class="prompt"><p>${esc(item.text)}</p>${item.hint ? `<small lang="en">${esc(item.hint)}</small>` : ""}</div>`}<label class="sr" for="reply">Jawabanmu</label>${item.long ? `<textarea id="reply" class="field" rows="2" lang="en" autocomplete="off" autocapitalize="sentences" spellcheck="false" placeholder="Ketik di sini"></textarea>` : `<input id="reply" class="field" lang="en" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(item.accept[0][0])}…">`}`,
    speak: (item, head) => `${head(item.title)}<div class="prompt"><p lang="en" id="target">${esc(item.text)}</p><small>${esc(item.note)}</small></div>${soundButtons(item.text)}<button type="button" class="mic" id="mic">${icon("mic", 30)}<span>${hasRecorder ? "Tekan lalu bicara" : "Sudah kuucapkan"}</span></button><p class="hint" id="mic-note">${hasRecorder ? "Suaramu dikenali oleh layanan bawaan browser." : "Browser ini belum bisa mengenali suara. Dengarkan, tirukan, lalu tekan tombolnya."}</p>`,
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
      const update = () => { const words = tokens(field.value).length; count.textContent = words < 5 ? `${words} dari minimal 5 kata` : `${words} kata`; value = field.value.trim(); setReady(words >= 5); };
      field.addEventListener("input", update); update();
      go.textContent = "Lihat contohnya"; skip.hidden = false; skip.textContent = "Lewati"; skip.onclick = () => next();
    },
    speak: (item) => {
      go.hidden = true; skip.hidden = false; skip.textContent = "Lagi nggak bisa bicara"; skip.onclick = () => { stopListening(); run.skipped += 1; next(); };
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
          info.textContent = ["not-allowed", "service-not-allowed"].includes(error.message) ? "Mikrofon belum diizinkan. Nyalakan di pengaturan browser, atau lewati soal ini." : "Suaramu belum terdengar. Coba sekali lagi, lebih dekat.";
        } finally { mic.classList.remove("live"); const text = $("span", mic); if (text) text.textContent = "Tekan lalu bicara"; }
      });
    },
  };
  function offerMute() { skip.hidden = false; skip.textContent = "Lagi nggak bisa dengar"; skip.onclick = () => { state.settings.listen = false; save(); options.onMuted?.(); run.skipped += 1; for (let i = queue.length - 1; i > run.index; i -= 1) if (queue[i].audio) { if (!queue[i].retry) run.skipped += 1; queue.splice(i, 1); } next(); }; }

  function check() {
    const item = current;
    if (item.type === "pick" || item.type === "gap") {
      const ok = value === item.answer;
      $$(".option", stage).forEach((button) => { if (button.dataset.value === item.answer) button.classList.add("good"); else if (button.classList.contains("on")) button.classList.add("bad"); });
      return settle(ok);
    }
    if (item.type === "build") return settle(grade(value.join(" "), item.accept) === "ok");
    if (item.type === "type") { $("#reply", stage).readOnly = true; const result = grade(value, item.accept); return settle(result !== "no", result === "typo" ? "Ada salah ketik kecil, tapi keretanya tetap lewat." : ""); }
    if (item.type === "write") {
      const first = !state.writing[item.unit.id];
      state.writing[item.unit.id] = value.slice(0, 4000); track("write"); skill("writing", true); save();
      checked = true; skip.hidden = true; sfx("right"); $("#reply", stage).readOnly = true; run.wrote = true; run.newWriting = first;
      stage.insertAdjacentHTML("beforeend", `<section class="model"><h2>Contoh jawaban</h2><p lang="en">${esc(item.unit.task.model)}</p><p class="hint">Bandingkan dengan punyamu. Pesannya jelas? Tata bahasa stasiun ini sudah terpakai? Tulisanmu tersimpan di Profil.</p></section>`);
      $(".model", stage).scrollIntoView({ block: "nearest" }); go.textContent = "Lanjut"; setReady(true);
    }
    return undefined;
  }

  function pop(text, kind = "") { if (!ride || closed) return; $$(".burst", root).forEach((old) => old.remove()); const box = document.createElement("p"); box.className = `burst ${kind}`; box.setAttribute("aria-hidden", "true"); box.textContent = text; $(".session", root).append(box); setTimeout(() => box.remove(), 1500); }
  function settle(ok, message = "", { gentle = false } = {}) {
    const item = current; checked = true; run.answered += 1; hush(); let crit = false, doubled = false, saved = false, full = false;
    const keys = item.pairs ? item.pairs.map((pair) => [pair.key, !item.missed.has(pair.key)]) : item.key ? [[item.key, ok]] : [];
    if (!item.retry) { keys.forEach(([key, good]) => schedule(key, good)); skill(item.skill, ok); if (ok) run.firstTry += 1; }
    if (ok) {
      run.right += 1; run.combo += 1; run.bestCombo = Math.max(run.bestCombo, run.combo);
      state.count.combo = Math.max(state.count.combo, run.combo); track("combo", run.combo, "max"); if (item.skill === "listening") track("listen");
      sfx("right", run.combo);
      if (boost) { boost -= 1; run.boosted += 1; doubled = true; if (!boost) options.stage?.boost(false); } else if (usesSteam) { full = steam < FULL; steam = Math.min(FULL, steam + (run.combo >= 3 ? 25 : 20)); full &&= steam === FULL; }
      if (stolen && !stolen.classList.contains("peeked")) { saved = true; run.rescued += 1; state.count.rescued += 1; setTimeout(() => sfx("rescue"), 180); }
    } else {
      steam = Math.max(0, steam - 10); run.combo = 0; if (item.key) run.wrongKeys.add(item.key); sfx("wrong");
      if (options.hearts) run.hearts -= 1;
      if (options.retry && !gentle && !item.pairs && (item.tries || 0) < 3) queue.push({ ...item, retry: true, tries: (item.tries || 0) + 1, options: item.options && shuffle(item.options), bank: item.bank && shuffle(item.bank) });
    }
    stolen?.classList.add("back"); stolen?.removeAttribute("aria-label");
    const done = run.index === queue.length - 1, lost = options.hearts && run.hearts <= 0;
    ride?.answer(ok, bridge(item, value), { combo: run.combo }); options.onCombo?.(run.combo);
    if (lost) ride?.derail(); else if (done) ride?.arrive();
    const combo = $("#combo", root); combo.hidden = run.combo < 2; combo.textContent = `x${run.combo}`; combo.classList.toggle("hot", run.combo >= 5); drawSteam(); if (full) setTimeout(() => sfx("steam"), 350);
    if (boss) { if (ok) crit = strike(done); else { root.classList.add("splat"); setTimeout(() => root.classList.remove("splat"), 1300); } }
    if (ok) pop(run.combo % 5 === 0 ? `${run.combo} beruntun!` : crit ? "Serangan kritis!" : saved ? "Kata direbut!" : doubled ? "XP ganda!" : run.combo > 1 ? `x${run.combo}` : "Tepat!", run.combo % 5 === 0 || crit ? "big" : ""); else pop(boss ? "Kena gigit!" : "Awas, putus!", "bad");
    save(); drawBar();
    const solution = item.after || item.answer || "";
    const title = ok ? (run.combo > 0 && run.combo % 5 === 0 ? `${run.combo} benar beruntun!` : PRAISE[Math.floor(Math.random() * PRAISE.length)]) : item.pairs ? "Selesai, tapi ada yang sempat tertukar" : gentle ? "Nggak apa-apa, lanjut dulu" : "Belum tepat";
    const reveal = solution && (!ok || message || ["build", "type"].includes(item.type) || item.audio);
    const answerBack = () => {
    feedback.innerHTML = `<div class="fb"><span class="lamp" aria-hidden="true"></span><div><b>${title}</b>${message ? `<p>${esc(message)}</p>` : ""}${reveal && item.type !== "gap" && !(ride && item.type === "pick") ? `<p>${ok ? "" : "Yang benar: "}<span ${item.after || item.english ? 'lang="en"' : ""}>${esc(solution)}</span></p>` : ""}${item.note ? `<p class="why">${esc(item.note)}</p>` : ""}</div></div>`;
    // Panel melipat supaya jembatannya terlihat; soal lengkapnya diringkas di umpan balik.
    if (ride) { const full = item.type === "gap" ? [bridge(item)] : item.type === "pick" ? [item.audio || item.text, item.answer] : []; if (full.length) $(".fb b", feedback).insertAdjacentHTML("afterend", `<p class="recap">${full.map((text) => `<span>${esc(text)}</span>`).join(" → ")}</p>`); panel.classList.add("tuck"); }
    foot.classList.add(ok ? "is-good" : "is-bad"); go.hidden = false; skip.hidden = true; go.textContent = "Lanjut"; setReady(true);
    };
    if (ride) glide(panel, answerBack); else answerBack();
    if (item.after && ok && item.type !== "speak" && state.settings.listen) say(item.after);
    go.focus({ preventScroll: true });
  }
  function next() { if (passive.has(current.type) || (current.type === "write" && checked)) { ride?.answer(true, bridge(current, value), { combo: 0 }); if (run.index === queue.length - 1) ride?.arrive(); }
    if (options.hearts && run.hearts <= 0) { close(); return options.onFail(result()); } run.index += 1; hush(); return show(); }
  const result = () => ({ ...run, scored, accuracy: Math.min(100, Math.round((run.firstTry / Math.max(1, scored - run.skipped - (options.items.some((item) => item.type === "write") ? 1 : 0))) * 100)), seconds: Math.round((Date.now() - run.started) / 1000) });
  function finish() { close(); options.onFinish(result()); }

  go.addEventListener("click", () => (checked ? next() : check()));
  $("#quit", root).addEventListener("click", () => { if (run.answered === 0) { close(); options.onExit(); } else dialog.showModal(); });
  dialog.addEventListener("close", () => { if (dialog.returnValue === "leave") { close(); options.onExit(); } });
  function keys(event) {
    if (dialog.open || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const typing = /INPUT|TEXTAREA/.test(event.target.tagName) && !event.target.readOnly;
    if (!typing && event.key.toLowerCase() === "w" && steam >= FULL) { event.preventDefault(); pull(); return; }
    if (event.key === "Enter" && !go.hidden && !go.disabled && !(current.type === "write" && !checked) && (typing || event.target === stage || event.target === document.body || event.target.classList?.contains("option") || event.target.readOnly)) { event.preventDefault(); go.click(); }
    else if (!typing && /^[1-4]$/.test(event.key) && !checked && ["pick", "gap"].includes(current.type)) $$(".option", stage)[Number(event.key) - 1]?.click();
  }
  $("#steam", root)?.addEventListener("click", pull);
  document.addEventListener("keydown", keys);
  drawSteam(); if (boss) options.stage?.phase(1);
  show();
  return close;
}
