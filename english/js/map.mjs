// Peta planet: memutar dunia, memilih stasiun, dan membuka tiket pelajaran.
import { $, $$, esc, today, flap } from "./util.mjs";
import { token, icon, stars } from "./art.mjs";
import { sfx, say, canSpeak } from "./audio.mjs";
import { music } from "./music.mjs";
import { world } from "./world/stage.mjs";
import { LEVELS, LESSONS, loadLevel } from "./course.mjs";
import * as store from "./store.mjs";

const SHORT = ["Kata 1", "Kata 2", "Kalimat", "Grammar", "Bacaan", "Hening"];
let last = null; // keadaan planet saat terakhir dilihat, untuk menganimasikan yang baru tumbuh
const exam = (i) => i >= 84;
export const snapshot = () => {
  const stations = Array.from({ length: 84 }, (_, i) => store.unitDone(`${LEVELS[Math.floor(i / 12)].id}-${(i % 12) + 1}`) / 6), learned = {}, day = today();
  for (const [key, item] of Object.entries(store.state.review)) { const hit = /^(.+)-(\d+):w(\d+)$/.exec(key); if (!hit) continue; const level = LEVELS.findIndex((entry) => entry.id === hit[1]); if (level < 0) continue; (learned[level * 12 + Number(hit[2]) - 1] ||= {})[hit[3]] = { s: item.s, due: item.n <= day }; }
  return { stations, learned };
};
export const stationOf = (unitId) => { const hit = /^(.+)-(\d+)$/.exec(unitId); return LEVELS.findIndex((level) => level.id === hit[1]) * 12 + Number(hit[2]) - 1; };

/* tools: { frame, lessonOpen, unitOpen, nextLesson, start, askExam, toast } */
export async function showMap(tools) {
  world.rest(false); const planet = world.showPlanet(); planet.greet = false; const levelIndex = LEVELS.findIndex((level) => level.id === store.state.level), home = await loadLevel(LEVELS[levelIndex].id), next = tools.nextLesson(home);
  if (!tools.stillHere()) return () => {};
  const root = $("#map"), pins = $("#pins"), ticket = $("#ticket"), bubble = $("#word-bubble");
  let selected = next ? levelIndex * 12 + next.unit.index : levelIndex * 12 + 11, word = null, closed = false, far = false;
  const now = snapshot(), first = !last; planet.sync({ ...(last || now), jump: true }); planet.sendTrain(selected, true);
  planet.focus(selected, { dist: 15, jump: !first && !store.motionOn() }); if (!first && planet.cam.dist > 40) planet.cam.dist = 26; if (first) planet.cam.dist = 78;
  const grown = last ? now.stations.findIndex((value, i) => value > last.stations[i]) : -1; last = now;
  if (grown >= 0) setTimeout(() => { if (closed) return; planet.sync(now); planet.celebrate(grown); sfx("grow"); }, 700); else planet.sync(now);
  music.play("map", levelIndex);

  pins.innerHTML = Array.from({ length: 91 }, (_, i) => { const level = Math.floor(exam(i) ? i - 84 : i / 12), id = LEVELS[level].id, open = store.isOpen(id), done = exam(i) ? store.state.passed[id] : store.isDone(`${id}-${(i % 12) + 1}`, "challenge"); const here = i === selected, unit = { id: `${id}-${(i % 12) + 1}`, level: id, index: i % 12 }, can = exam(i) ? open : tools.unitOpen(unit); return `<button type="button" class="pin ${done ? "done" : can ? "open" : "locked"} ${here ? "now" : ""} ${exam(i) ? "boss" : ""}" data-pin="${i}" hidden aria-label="${exam(i) ? `Ujian level ${LEVELS[level].code}` : `Stasiun ${(i % 12) + 1}, level ${LEVELS[level].code}`}${done ? ", selesai" : can ? "" : ", terkunci"}">${exam(i) ? token(done ? "star" : "hush", 30) : can ? `<b>${(i % 12) + 1}</b>${store.unitStars(unit.id) ? `<small aria-hidden="true">★${store.unitStars(unit.id)}</small>` : ""}` : icon("lock", 14)}</button>`; }).join("") + LEVELS.map((level, i) => `<button type="button" class="region ${store.state.passed[level.id] ? "done" : store.isOpen(level.id) ? "" : "locked"}" data-region="${i}" hidden>${store.isOpen(level.id) ? "" : `${icon("lock", 17)}<span class="sr">Terkunci: </span>`}<b>${level.code}</b> ${level.place}</button>`).join("");
  const buttons = $$(".pin", pins), regions = $$(".region", pins);

  async function choose(index, move = true) {
    selected = index; const levelAt = Math.floor(exam(index) ? index - 84 : index / 12), level = LEVELS[levelAt], station = exam(index) ? levelAt * 12 + 11 : index; hideWord();
    buttons.forEach((button, i) => button.classList.toggle("picked", i === index));
    if (move) { planet.focus(station + (exam(index) ? 0.5 : 0), { dist: 15 }); sfx("flap"); zoomOut(false); }
    $$("[data-jump]", root).forEach((button) => button.setAttribute("aria-pressed", Number(button.dataset.jump) === levelAt));
    if (exam(index)) {
      const pass = store.state.passed[level.id], open = store.isOpen(level.id);
      ticket.innerHTML = `<header><div><p><b class="ribbon">Boss</b><span class="where">${level.code} · ${level.place}</span></p><h1>${flap(pass ? "Hening sudah kalah" : "Sarang Hening", "sign")}</h1><span>${pass ? `Nilai terbaikmu ${pass.score}%` : "24 soal, 5 nyawa, tiga fase. Menang berarti level ini bebas."}</span></div></header><div class="ticket-go"><button type="button" class="step" data-step="-1" aria-label="Stasiun sebelumnya">${icon("back", 22)}</button><button type="button" class="btn" id="depart" ${open ? "" : "disabled"}>${open ? (pass ? "Tanding ulang" : "Hadapi Hening") : "Terkunci"}</button>${pass ? `<button type="button" class="btn ghost" data-certificate="${level.id}">Sertifikat</button>` : ""}<button type="button" class="step flip" data-step="1" aria-label="Stasiun berikutnya" ${levelAt === 6 ? "disabled" : ""}>${icon("back", 22)}</button></div>`;
      $("#depart").onclick = () => tools.askExam(level.id); measure(); return;
    }
    const units = await loadLevel(level.id); if (closed || selected !== index) return;
    const unit = units[index % 12], open = tools.unitOpen(unit), done = store.unitDone(unit.id), at = LESSONS.findIndex((lesson, i) => !store.isDone(unit.id, lesson.id) && tools.lessonOpen(unit, i));
    ticket.innerHTML = `<header><div><p><b class="ribbon">Stasiun ${unit.index + 1}</b><span class="where">${level.code} · ${level.place}</span><span class="tally">${stars(1, 1, `${store.unitStars(unit.id)} dari 18 bintang di stasiun ini`)}${store.unitStars(unit.id)}/18</span></p><h1 lang="en">${flap(unit.title, "sign")}</h1><span>${esc(unit.subtitle)}</span></div><button type="button" class="guide" data-guide="${unit.id}" aria-label="Buku saku stasiun ini">${icon("book", 20)}</button></header><div class="legs">${LESSONS.map((lesson, i) => { const ok = store.isDone(unit.id, lesson.id), can = tools.lessonOpen(unit, i); return `<button type="button" class="leg ${ok ? "done" : can ? "open" : "locked"} ${i === at ? "now" : ""}" data-lesson="${unit.id}/${lesson.id}" aria-label="${lesson.name}${ok ? ", selesai" : can ? "" : ", terkunci"}"><i>${icon(can || ok ? lesson.icon : "lock", 18)}</i><span>${SHORT[i]}</span>${stars(store.starsOf(`${unit.id}/${lesson.id}`))}</button>`; }).join("")}</div><div class="ticket-go"><button type="button" class="step" data-step="-1" aria-label="Stasiun sebelumnya" ${index === 0 ? "disabled" : ""}>${icon("back", 22)}</button>${open ? `<button type="button" class="btn" id="depart">${done === 6 ? "Ulangi tantangan" : `Berangkat ke ${LESSONS[at].name}`}</button>` : `<button type="button" class="btn" disabled>${icon("lock", 18)} Lewati stasiun sebelumnya dulu</button>`}<button type="button" class="step flip" data-step="1" aria-label="Stasiun berikutnya">${icon("back", 22)}</button></div>`;
    if (open) $("#depart").onclick = () => { planet.sendTrain(index); planet.focus(index, { dist: 8 }); tools.start(`${unit.id}/${LESSONS[done === 6 ? 5 : at].id}`); };
    measure();
  }
  const stepTo = (delta) => { const line = Array.from({ length: 91 }, (_, i) => (i % 13 === 12 ? 84 + Math.floor(i / 13) : Math.floor(i / 13) * 12 + (i % 13))), at = line.indexOf(selected) + delta; if (line[at] !== undefined) choose(line[at]); };
  // Area yang tertutup menu, supaya pin tidak menumpuk di atasnya.
  let walls = [];
  let dirty = true; // pin perlu diletakkan ulang walau kamera diam
  const measure = () => { if (closed) return; dirty = true; walls = [".hud-main", ".tools", ".levels", ...(far ? [] : [".ticket", ".board"]), ".dock"].map((name) => $(name, root)?.getBoundingClientRect()).filter((box) => box?.width); world.cover(far ? 0 : Math.max(0, innerHeight - ticket.offsetTop - $(".levels", root).getBoundingClientRect().bottom - 24), 0); world.shut([far ? null : ticket.getBoundingClientRect(), $(".dock", root)?.getBoundingClientRect()]); };
  const clear = (p, w, h) => walls.every((box) => p[0] + w < box.left || p[0] - w > box.right || p[1] < box.top || p[1] - h > box.bottom);
  const zoomOut = (on) => { hideWord(); far = on; root.classList.toggle("far", on); measure(); };
  function hideWord() { word = null; bubble.hidden = true; }
  async function showWord(hit) {
    const level = LEVELS[Math.floor(hit.station / 12)], unit = (await loadLevel(level.id))[hit.station % 12], entry = unit.words[hit.word]; if (closed || !entry) return;
    const due = store.state.review[entry.key]?.n <= today(); word = hit; dirty = true;
    bubble.innerHTML = `${canSpeak() ? `<button type="button" class="sound tiny" data-say="${esc(entry.en)}" aria-label="Putar ${esc(entry.en)}">${icon("sound", 18)}</button>` : ""}<div><b lang="en">${esc(entry.en)}</b><span>${esc(entry.id)}</span>${due ? `<a href="#review">Mulai layu, siram di Review</a>` : ""}</div>`; bubble.hidden = false; say(entry.en);
  }
  /* Jari dan tetikus */
  const touches = new Map(); let moved = 0, pinch = 0;
  root.addEventListener("pointerdown", (event) => { if (event.target !== root && event.target !== pins) return; root.setPointerCapture(event.pointerId); touches.set(event.pointerId, [event.clientX, event.clientY]); moved = 0; planet.cam.held = true; });
  root.addEventListener("pointermove", (event) => {
    const from = touches.get(event.pointerId); if (!from) return; const dx = event.clientX - from[0], dy = event.clientY - from[1]; touches.set(event.pointerId, [event.clientX, event.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (touches.size === 2) { const [a, b] = [...touches.values()], size = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) planet.zoom(pinch / size); pinch = size; } else if (moved > 6) planet.drag(dx, dy, innerHeight);
  });
  const lift = (event) => { if (!touches.delete(event.pointerId)) return; pinch = 0; planet.cam.held = touches.size > 0; if (event.type === "pointerup" && moved <= 6) { const hit = planet.pick(event.clientX, event.clientY, world.toScreen); if (hit) showWord(hit); else hideWord(); } };
  root.addEventListener("pointerup", lift); root.addEventListener("pointercancel", lift);
  root.addEventListener("wheel", (event) => { if (event.target.closest(".ticket, .hud, .board, .dock")) return; event.preventDefault(); planet.zoom(Math.exp(event.deltaY * 0.0012)); }, { passive: false });
  root.addEventListener("click", (event) => {
    const hit = (name) => event.target.closest(`[data-${name}]`); let button;
    if ((button = hit("pin"))) choose(Number(button.dataset.pin));
    else if ((button = hit("region")) || (button = hit("jump"))) { const i = Number(button.dataset.region ?? button.dataset.jump); store.state.level = LEVELS[i].id; store.save(); music.play("map", i); const done = store.isOpen(LEVELS[i].id) ? now.stations.slice(i * 12, i * 12 + 12).findIndex((_, k) => !store.isDone(`${LEVELS[i].id}-${k + 1}`, "challenge")) : 0; choose(done < 0 ? 84 + i : i * 12 + done); }
    else if ((button = hit("step"))) stepTo(Number(button.dataset.step));
    else if (event.target.closest("#globe")) { zoomOut(!far); planet.focus(exam(selected) ? (selected - 84) * 12 + 11 : selected, { dist: far ? 78 : 15 }); sfx("whoosh"); }
  });
  const keys = (event) => { if (event.target.closest?.("input, select, textarea, dialog, .leg") || document.querySelector("dialog[open]")) return; if (event.key === "ArrowRight") stepTo(1); else if (event.key === "ArrowLeft") stepTo(-1); };
  addEventListener("keydown", keys); addEventListener("resize", measure);
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, spotOf = (at, top) => ({ top, foot: planet.stationPoint(at, 0.2), up: norm(planet.stationPoint(at, 0)) });
  const spots = buttons.map((_, i) => { const at = exam(i) ? (i - 84) * 12 + 11.22 : i; return spotOf(at, planet.stationPoint(at, exam(i) ? 3.6 : 1.75)); }), areas = regions.map((_, i) => spotOf(i * 12 + 5.5, planet.levelPoint(i))), put = new Map(), wide = new Map();
  function place(button, p, lift) {
    const was = put.get(button); if (!p) { if (was !== null) { put.set(button, null); button.style.visibility = "hidden"; } return; }
    if (was && Math.abs(was[0] - p[0]) + Math.abs(was[1] - p[1]) < 0.35) return; if (!was) { button.style.visibility = ""; button.hidden = false; }
    put.set(button, p); button.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,${lift})`;
  }
  const off = world.on((what) => {
    if (what !== "frame" || closed || !world.moved() && !dirty) return; dirty = false; const near = planet.cam.dist < 34;
    // Puluhan pin bergerak bersama kamera. Yang geserannya tak terlihat dilewati, dan disembunyikan tanpa menyusun ulang halaman.
    buttons.forEach((button, i) => { const spot = spots[i], p = world.toScreen(spot.top), seen = p && (near ? i === selected || clear(p, 24, 56) : clear(p, 13, 26)) && world.toScreen(spot.foot, spot.up) !== null; place(button, seen ? p : null, "-100%"); });
    regions.forEach((button, i) => { const p = near ? null : world.toScreen(areas[i].top); if (!p || !clear([p[0], p[1] + 32], 90, 66) || world.toScreen(areas[i].foot, areas[i].up) === null) { place(button, null); return; } if (!wide.has(button)) { button.hidden = false; wide.set(button, button.offsetWidth / 2 + 8); } const half = wide.get(button); place(button, [Math.max(half, Math.min(innerWidth - half, p[0])), Math.min(p[1], innerHeight - 38)], "-50%"); });
    if (word) { const p = world.toScreen(word.point); bubble.hidden = !p; if (p) bubble.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`; }
  });
  await choose(selected, false);
  return () => { closed = true; off(); removeEventListener("keydown", keys); removeEventListener("resize", measure); };
}
