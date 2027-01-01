import { $, $$, esc, nf, today, addDays, shuffle, sample, flap, withSeed } from "./util.mjs";
import { LEVELS, LESSONS, levelOf, loadLevel, loadStories } from "./course.mjs";
import * as store from "./store.mjs";
import { fox, icon, scene, stars, train, OUTFITS, LIVERIES, token, foxFace } from "./art.mjs";
import { sfx, say, hush, canSpeak, hasRecorder, ambience, loudness } from "./audio.mjs";
import * as ex from "./exercises.mjs";
import { play, noteHtml, passageHtml } from "./session.mjs";
import { music } from "./music.mjs";
import { world } from "./world/stage.mjs";
import { showMap, snapshot, stationOf } from "./map.mjs";

const app = $("#app");
const S = () => store.state;
let stopSession = null, closeMap = null;
const TABS = [["home", "Peta", "globe"], ["practice", "Latihan", "train"], ["quests", "Misi", "target"], ["shop", "Bengkel", "wrench"], ["profile", "Profil", ""]];
const go = (hash) => { if (location.hash === `#${hash}`) route(); else location.hash = hash; };
const name = () => window.IlyxxID?.get?.()?.name || "";
const percent = (part, whole) => (whole ? Math.min(100, Math.round((part / whole) * 100)) : 0);
const bar = (value, label = "") => `<div class="bar" role="progressbar" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100" ${label ? `aria-label="${label}"` : ""}><i style="transform:scaleX(${value / 100})"></i></div>`;
const order = (key) => LEVELS.findIndex((level) => level.id === key);

function toast(text) {
  const box = $("#toast");
  box.textContent = text; box.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => box.classList.remove("show"), 3200);
}
function sheet(html) {
  const dialog = $("#sheet");
  dialog.innerHTML = `<button type="button" class="icon-btn sheet-close" aria-label="Tutup">${icon("close")}</button>${html}`;
  if (!dialog.open) dialog.showModal();
  $(".sheet-close", dialog).onclick = () => dialog.close();
  dialog.onclick = (event) => { if (event.target === dialog) dialog.close(); };
  return dialog;
}
const closeSheet = () => { const dialog = $("#sheet"); if (dialog.open) dialog.close(); };

function stats() {
  const { streak, gems } = S(), alive = streak.last === today();
  return `<div class="stats"><span class="stat flame ${alive ? "" : "off"}" title="Streak">${token("flame", 30)}<b>${flap(streak.count, "streak")}</b><span class="sr"> hari streak</span></span><span class="stat gem" title="Permata">${token("gem", 28)}<b>${flap(nf.format(gems), "gems")}</b><span class="sr"> permata</span></span></div>`;
}
const dock = (tab) => `<nav class="dock" aria-label="Menu utama">${TABS.map(([id, label, ic]) => `<a class="tab" href="#${id}" ${id === tab ? 'aria-current="page"' : ""}>${ic ? token(ic, 34) : foxFace(34)}<span>${label}</span></a>`).join("")}</nav>`;
// Lencana pemain: wajah rubah, pangkat, dan XP menuju pangkat berikutnya.
function player() { const me = store.rank(); return `<a class="player" href="#profile" aria-label="Pangkat ${me.level}, ${me.title}. ${me.got} dari ${me.need} XP"><span class="face-ring">${foxFace(46)}</span><span class="who"><b>${me.title}</b><span class="xp"><i style="transform:scaleX(${me.got / me.need})"></i><em>${nf.format(me.got)}/${nf.format(me.need)}</em></span></span><span class="lv">${me.level}</span></a>`; }
const hud = (extra = "") => `<header class="hud"><div class="hud-main"><a class="brand" href="../" aria-label="Kembali ke ilyxx.dev">${token("back", 24)}</a>${player()}${stats()}</div><div class="tools">${extra}<button type="button" class="tool" data-music aria-pressed="${S().settings.music}" aria-label="Musik">${token("music", 26)}</button></div></header>`;
// Jalur level sebagai peta rute: hijau berarti sudah lulus, kuning berarti sedang dibuka.
function levelLine(current, tag) {
  return `<div class="levels" role="group" aria-label="Pilih level">${LEVELS.map((item, i) => { const won = S().passed[item.id], open = store.isOpen(item.id), word = won ? ", lulus" : open ? "" : ", terkunci", inside = `<i>${!won && !open ? icon("lock", 11) : ""}</i><span>${item.code}</span><span class="sr">${word}</span>`, kind = won ? "done" : open ? "open" : "locked"; return tag === "link" ? `<a class="${kind}" href="#grammar/${item.id}" ${item.id === current ? 'aria-current="true"' : ""}>${inside}</a>` : `<button type="button" class="${kind}" data-${tag}="${tag === "jump" ? i : item.id}" aria-pressed="${item.id === current}">${inside}</button>`; }).join("")}</div>`;
}
const warning = () => (store.storageWorks ? "" : `<p class="warn" role="alert">Browser ini tidak mau menyimpan data, jadi progresmu hilang begitu halaman ditutup.</p>`);
// Halaman menu: panel di sisi kanan, planet tetap hidup di sisi kiri.
function frame(tab, main) {
  document.body.className = "on-page"; closeMap?.(); closeMap = null;
  // Di HP halaman menu menutupi planet, jadi planetnya diistirahatkan.
  const covered = innerWidth < 1000; world.rest(covered);
  const planet = S().onboarded && !covered && world.available() ? world.showPlanet() : null;
  if (planet) { planet.greet = tab === "shop"; const at = LEVELS.findIndex((level) => level.id === S().level) * 12, open = frame.station ?? at; planet.sync({ ...snapshot(), jump: true }); planet.sendTrain(open, true); planet.focus(open, { dist: tab === "shop" ? 6.5 : 17 }); if (planet.cam.dist > 40) planet.cam.dist = 40; music.play("map", Math.floor(open / 12)); }
  app.innerHTML = `<div class="screen">${hud()}${dock(tab)}<div class="page">${warning()}<main id="main" tabindex="-1">${main}</main></div></div>`;
  const page = $(".page"); if (planet) world.cover(0, innerWidth >= 1000 ? page.offsetWidth + 24 : 0);
}
// Papan keberangkatan: target, ekspres, dan misi hari ini.
function side() {
  const done = S().days[today()] || 0, goal = S().settings.goal, ready = store.expressReady();
  return `<section class="board"><h2>Hari ini</h2><div class="board-row"><span>Target XP</span><b class="${done >= goal ? "go" : ""}">${done}/${goal}</b></div><a class="board-row" href="#express"><span>Ekspres Harian</span><b class="${ready ? "now" : "go"}">${ready ? "Siap" : "Tiba"}</b></a>${store.dailyQuests().map((quest) => `<div class="board-row"><span>${quest.text}</span>${quest.claimed ? `<b class="go">Lunas</b>` : quest.now >= quest.goal ? `<button type="button" data-claim="${quest.id}" aria-label="Ambil ${quest.gems} permata">+${quest.gems} ${token("gem", 18)}</button>` : `<b>${quest.now}/${quest.goal}</b>`}</div>`).join("")}</section>`;
}
function week() {
  const names = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const days = Array.from({ length: 7 }, (_, index) => { const day = addDays(today(), index - 6); return { day, xp: S().days[day] || 0, label: names[new Date(`${day}T12:00:00`).getDay()] }; });
  const max = Math.max(S().settings.goal, ...days.map((item) => item.xp));
  return `<section class="card"><div class="card-head"><h2>Tujuh hari ini</h2><b>${days.reduce((sum, item) => sum + item.xp, 0)} XP</b></div><div class="week">${days.map((item) => `<div class="${item.day === today() ? "now" : ""}"><span>${item.xp || ""}</span><i style="height:${Math.max(4, Math.round((item.xp / max) * 72))}px" class="${item.xp ? "" : "none"}"></i><small>${item.label}</small></div>`).join("")}</div></section>`;
}
const questRow = (quest) => `<div class="quest ${quest.claimed ? "claimed" : ""}">${token("target", 38)}<div><b>${quest.text}</b>${bar(percent(quest.now, quest.goal), quest.text)}</div>${quest.claimed ? `<span class="tag go">Diambil</span>` : quest.now >= quest.goal ? `<button type="button" class="btn small" data-claim="${quest.id}">+${quest.gems} ${token("gem", 20)}</button>` : `<small>${quest.now}/${quest.goal}</small>`}</div>`;

/* ---------- Jalur belajar ---------- */
const freeLevel = (id) => S().passed[id] || order(id) < Math.max(...S().open.map(order));
function unitOpen(unit) { return store.isOpen(unit.level) && (unit.index === 0 || freeLevel(unit.level) || store.isDone(`${unit.level}-${unit.index}`, "challenge")); }
function lessonOpen(unit, index) {
  if (!unitOpen(unit)) return false;
  return index === 0 || LESSONS[index].id === "challenge" || freeLevel(unit.level) || store.isDone(unit.id, LESSONS[index - 1].id) || store.isDone(unit.id, LESSONS[index].id);
}
function nextLesson(units) {
  for (const unit of units) {
    if (!unitOpen(unit) || store.isDone(unit.id, "challenge")) continue;
    const index = LESSONS.findIndex((item) => !store.isDone(unit.id, item.id));
    return { unit, index };
  }
  for (const unit of units) { const index = LESSONS.findIndex((item) => !store.isDone(unit.id, item.id)); if (index >= 0 && unitOpen(unit)) return { unit, index }; }
  return null;
}
const WAVE = [0, 46, 74, 46, 0, -46, -74, -46];
function pathHtml(unit, offset, next) {
  const step = 104, points = LESSONS.map((_, index) => ({ x: 180 + WAVE[(offset + index) % WAVE.length], y: 52 + index * step }));
  const curve = points.map((p, i) => (i ? `C${points[i - 1].x} ${points[i - 1].y + 52} ${p.x} ${p.y - 52} ${p.x} ${p.y}` : `M${p.x} ${p.y}`)).join("");
  return `<div class="path" style="height:${step * LESSONS.length + 12}px"><svg class="rail" viewBox="0 0 360 ${step * LESSONS.length + 12}" aria-hidden="true"><path class="ties" d="${curve}"/><path class="steel" d="${curve}"/><path class="gap-line" d="${curve}"/></svg>${LESSONS.map((lesson, index) => {
    const done = store.isDone(unit.id, lesson.id), open = lessonOpen(unit, index), now = next && next.unit.id === unit.id && next.index === index;
    const p = points[index], left = p.x < 180 || (p.x === 180 && index % 2);
    return `<div class="stop ${done ? "done" : open ? "open" : "locked"} ${now ? "now" : ""} ${lesson.id}" style="left:${(p.x / 360) * 100}%;top:${p.y}px"><button type="button" data-lesson="${unit.id}/${lesson.id}" aria-label="${lesson.name}, stasiun ${unit.index + 1}${done ? ", selesai" : open ? "" : ", terkunci"}">${icon(!done && !open ? "lock" : lesson.icon, 26)}</button>${done ? stars(store.starsOf(`${unit.id}/${lesson.id}`)) : ""}<span class="stop-name ${left ? "to-right" : "to-left"}">${lesson.name}</span>${now ? `<span class="here ${left ? "at-left" : "at-right"}">${fox("happy", { size: 70 })}</span>` : ""}</div>`;
  }).join("")}</div>`;
}
async function home() {
  if (!S().onboarded) return welcome();
  if (S().settings.view === "list" || !world.available()) return listHome();
  closeMap?.(); closeMap = null; document.body.className = "on-map";
  app.innerHTML = `<div class="screen" id="map">${hud(`<button type="button" class="tool" id="globe" aria-label="Lihat seluruh planet">${token("globe", 30)}</button><button type="button" class="tool" data-view="list" aria-label="Tampilkan sebagai daftar">${token("list", 24)}</button>`)}${warning()}${levelLine(S().level, "jump")}<div id="pins"></div><div id="word-bubble" class="word-bubble" hidden></div><aside class="side-card">${side()}</aside><main id="main" tabindex="-1"><section class="ticket" id="ticket" aria-live="polite"><p class="loading">Menyiapkan peron</p></section></main>${dock("home")}</div>`;
  const stop = await showMap({ lessonOpen, unitOpen, nextLesson, start: (path) => depart(path), askExam, stillHere: () => currentRoute() === "home" && Boolean($("#map")) });
  if (currentRoute() === "home" && $("#map")) { closeMap = stop; askMotion(); } else stop();
  return undefined;
}
/* HP dalam mode hemat baterai sering mematikan semua animasi. Pemain ditanya sekali, bukan dibiarkan mengira gamenya rusak. */
function askMotion() {
  const set = S().settings; if (!store.systemStill() || !set.motion || set.forceMotion || set.askedMotion) return;
  set.askedMotion = true; store.save();
  const dialog = sheet(`${fox("think", { size: 120 })}<h2>Animasinya lagi mati</h2><p>HP-mu sedang mematikan animasi, biasanya karena mode hemat baterai atau skala animasi di Opsi pengembang. Mau keretanya tetap jalan di game ini?</p><div class="row"><button type="button" class="btn" id="move">Nyalakan animasi</button><button type="button" class="btn ghost" id="still">Biarkan mati</button></div>`);
  $("#move", dialog).onclick = () => { set.forceMotion = true; store.save(); applyMotion(); dialog.close(); }; $("#still", dialog).onclick = () => dialog.close();
}
function depart(path) { frame.station = stationOf(path.split("/")[0]); sfx("whistle"); setTimeout(() => go(`lesson/${path}`), store.motionOn() ? 650 : 0); }
async function listHome() {
  const level = levelOf(S().level) || LEVELS[0];
  frame("home", `<p class="loading">Menyiapkan jalur</p>`);
  const units = await loadLevel(level.id);
  if (currentRoute() !== "home") return undefined;
  const next = nextLesson(units), done = store.levelDone(level.id), total = units.length * LESSONS.length, passed = S().passed[level.id], isLast = level.id === "c2";
  $("#main").innerHTML = `${world.available() ? `<button type="button" class="btn small ghost to-map" data-view="map">${icon("globe", 18)} Buka peta planet</button>` : ""}${levelLine(level.id, "level")}
  <section class="hero" style="--tone:${level.color}">${scene(level.scene)}<div class="hero-text"><p>${level.code} · ${level.name}</p><h1>${level.place}</h1><span>${level.text}</span></div></section>
  <div class="level-progress"><div>${bar(percent(done, total), `Kemajuan level ${level.code}`)}<small>${done} dari ${total} pelajaran · ${store.levelStars(level.id)} dari ${total * 3} bintang</small></div>${next && store.isOpen(level.id) ? `<button type="button" class="btn" data-lesson="${next.unit.id}/${LESSONS[next.index].id}">${done ? "Lanjutkan" : "Mulai"}</button>` : ""}</div>
  ${store.isOpen(level.id) ? "" : `<section class="card locked-level"><div><h2>Level ${level.code} masih terkunci</h2><p>Kalahkan Hening di ${LEVELS[order(level.id) - 1].code} dulu. Merasa sudah bisa? Langsung tantang saja.</p></div><button type="button" class="btn" data-exam="${LEVELS[order(level.id) - 1].id}">Tantang ${LEVELS[order(level.id) - 1].code}</button></section>`}
  ${units.map((unit) => `<section class="unit ${unitOpen(unit) ? "" : "is-locked"}" id="unit-${unit.id}" style="--tone:${level.color}"><header><div><p>Stasiun ${unit.index + 1}</p><h2 lang="en">${esc(unit.title)}</h2><span>${esc(unit.subtitle)}</span></div><button type="button" class="guide" data-guide="${unit.id}">${icon("book", 20)}<span>Panduan</span></button></header>${pathHtml(unit, unit.index * 6, next)}</section>`).join("")}
  <section class="terminal" style="--tone:${level.color}">${fox(passed ? "cheer" : "think", { size: 104 })}<h2>${passed ? `Level ${level.code} lulus!` : `Ujian level ${level.code}`}</h2><p>${passed ? `Nilaimu ${passed.score}%. ${isLast ? "Kamu sudah sampai di ujung rel." : `Level ${LEVELS[order(level.id) + 1].code} sudah terbuka.`}` : `24 soal, 5 nyawa. Menang berarti ${isLast ? "seluruh jalur tamat" : `${LEVELS[order(level.id) + 1].code} terbuka`}.`}</p><div class="row">${passed ? `<button type="button" class="btn ghost" data-certificate="${level.id}">Lihat sertifikat</button>${isLast ? "" : `<button type="button" class="btn" data-level="${LEVELS[order(level.id) + 1].id}">Ke level ${LEVELS[order(level.id) + 1].code}</button>`}` : store.isOpen(level.id) ? `<button type="button" class="btn" data-exam="${level.id}">Mulai ujian</button>` : ""}</div></section>`;
  if (home.jump) { const target = next && done ? $(`#unit-${next.unit.id}`) : null; home.jump = false; if (target && next.unit.index > 0) target.scrollIntoView({ block: "start" }); else window.scrollTo(0, 0); }
  return undefined;
}
home.jump = true;

async function lessonSheet(path) {
  const [unitId, lessonId] = path.split("/"), units = await loadLevel(unitId.replace(/-\d+$/, "")), unit = units.find((item) => item.id === unitId);
  const index = LESSONS.findIndex((item) => item.id === lessonId), lesson = LESSONS[index], open = lessonOpen(unit, index), best = S().done[path];
  const skip = lessonId === "challenge" && store.unitDone(unitId) < 5 && best === undefined;
  const about = { words1: "7 kata baru, lengkap dengan suara dan ejaannya.", words2: "7 kata berikutnya dari stasiun ini.", sentences: "Terjemahkan, susun, dan simak 10 kalimat.", grammar: "Catatan singkat, lalu 11 soal.", reading: "Satu bacaan, 4 pertanyaan, satu tulisan pendek.", challenge: "14 soal, 3 nyawa, tiga fase melawan Hening. Menang berarti stasiun berikutnya terbuka." }[lessonId], won = store.starsOf(path);
  const dialog = sheet(`<p class="eyebrow">Stasiun ${unit.index + 1} · ${esc(unit.title)}</p><h2>${lesson.name}</h2><p>${open ? about : "Selesaikan pelajaran sebelumnya dulu, ya."}</p>${skip && open ? `<p class="tip">Sudah hafal isi stasiun ini? Boleh langsung tantang Hening.</p>` : ""}${open ? `<ul class="aims"><li class="${won > 0 ? "on" : ""}">Sampai di stasiun</li><li class="${best >= store.STAR_ACCURACY ? "on" : ""}">Akurasi ${store.STAR_ACCURACY}%${best === undefined ? "" : ` (terbaikmu ${best}%)`}</li><li class="${won > 2 || won === 2 && best < store.STAR_ACCURACY ? "on" : ""}">${store.comboGoal(lessonId)} benar beruntun</li></ul><button type="button" class="btn wide" id="start-lesson">${best !== undefined ? "Jalan lagi" : "Berangkat"} · +${reward(lessonId, best !== undefined)} XP</button>` : `<button type="button" class="btn wide" disabled>${icon("lock", 18)} Terkunci</button>`}`);
  $("#start-lesson", dialog)?.addEventListener("click", () => { closeSheet(); depart(path); });
}
const reward = (lessonId, again) => (again ? 5 : lessonId === "challenge" ? 20 : lessonId === "reading" ? 15 : 10);

function askExam(id) {
  const level = levelOf(id), dialog = sheet(`<p class="eyebrow stop">Sarang Hening · ${level.code}</p><h2>Dia menunggu di ujung rel</h2><p>24 soal dari 12 stasiun, 5 nyawa, tiga fase. Mulai fase dua Hening mencuri kata dari soalmu. Jawab beruntun supaya seranganmu kritis.</p><button type="button" class="btn wide" id="start-exam">Hadapi Hening</button>`);
  $("#start-exam", dialog).onclick = () => { dialog.close(); sfx("whistle"); frame.station = order(id) * 12 + 11; go(`exam/${id}`); };
}

/* ---------- Sesi ---------- */
// Pintu geser stasiun saat pindah dari planet ke perjalanan.
function curtain() { if (!store.motionOn() || !world.ready) return; const veil = document.createElement("div"); veil.className = "curtain"; veil.setAttribute("aria-hidden", "true"); document.body.append(veil); setTimeout(() => veil.remove(), 900); }
function rideOf(level, options = {}) {
  if (!world.available()) return null;
  curtain(); closeMap?.(); closeMap = null;
  return world.showRide({ level: Math.max(0, order(level)), seed: 1 + Math.floor(Math.random() * 60), onEvent: (name, detail) => { if (name === "speed") ambience.speed(detail); else if (name === "coin") options.onCoin?.(detail); else sfx(name, detail); }, ...options });
}
function session(options) {
  closeSheet();
  document.body.className = "in-session";
  const level = options.level || S().level, ride = rideOf(level, { boss: options.boss ? options.items.length : 0 });
  if (ride) { world.cover(innerHeight * 0.45); music.play(options.boss ? "boss" : "ride", order(level)); }
  stopSession = play(app, { retry: true, ride, scenery: levelOf(level)?.scene, stage: { boost: (on) => world.scene?.boost?.(on), phase: (n) => world.scene?.phase?.(n) }, cover: (pixels, box) => { world.cover(pixels); world.shut([box]); }, onCombo: (combo) => music.heat(combo), onExit: () => go(options.back || "home"), onMuted: () => toast("Soal suara dimatikan. Nyalakan lagi di Pengaturan."), ...options, onFinish: (result) => { stopSession = null; options.onFinish(result); }, onFail: (result) => { stopSession = null; (options.onFail || (() => {}))(result); } });
}
const settleView = () => { const box = $(".result .card-box"); if (world.scene?.kind === "ride" && box) world.cover(box.offsetHeight); };
const lone = (mood, size = 130) => (world.ready ? "" : fox(mood, { size })); // rubah 3D sudah ada di layar, jadi gambar ini hanya untuk tampilan daftar
const bonusXP = (base, result) => result.boosted * Math.max(1, Math.round(base / Math.max(1, result.scored)));
function complete({ xp, result, accuracy = result?.accuracy, seconds = result?.seconds, combo = result?.bestCombo || 0, title, text, back = "home", extra = "", buttons = "", won = 0, aims = [], gifts = [] }) {
  const bonus = result ? bonusXP(xp, result) : 0, gained = store.addXP(xp + bonus), badges = store.newBadges();
  sfx("finish"); if (won) for (let i = 1; i <= won; i += 1) setTimeout(() => sfx("star", i), 350 + i * 260);
  document.body.className = "in-session";
  const cell = (value, label) => `<div><b>${value}</b><span>${label}</span></div>`, from = Math.max(0, (me => me.got - xp - bonus)(store.rank())), gain = (name, words) => `<p class="gain">${token(name, 26)} ${words}</p>`, me = store.rank();
  app.innerHTML = `<main class="result" id="main" tabindex="-1">${store.motionOn() ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.12}s;--c:var(--c${i % 4})"></i>`).join("")}</div>` : ""}<div class="rays" aria-hidden="true"></div><div class="card-box">${lone("cheer")}<h1>${title}</h1>${won ? stars(won) : ""}<p>${text}</p>${aims.length ? `<ul class="aims">${aims.map(([words, ok]) => `<li class="${ok ? "on" : ""}">${words}<span class="sr">${ok ? ", tercapai" : ", belum"}</span></li>`).join("")}</ul>` : ""}<div class="score">${cell(`+${xp + bonus}`, bonus ? `XP, ${bonus} dari peluit` : "XP")}${accuracy === undefined ? "" : cell(`${accuracy}%`, "Akurasi")}${combo > 2 ? cell(combo, "Beruntun") : ""}${seconds === undefined ? "" : cell(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`, "Waktu")}</div><div class="rank"><span class="lv">${me.level}</span><div><b>${gained.rankUp ? `Naik ke pangkat ${me.level}! ${me.title}` : me.title}</b><span class="xp"><i style="--from:${from / me.need};transform:scaleX(${me.got / me.need})"></i><em>${nf.format(me.got)}/${nf.format(me.need)} XP</em></span></div></div><div class="gains">${gained.rankUp ? gain("medal", `Pangkat ${me.level}, +${store.RANK_GEMS} permata`) : ""}${gained.streakUp ? gain("flame", `Streak ${S().streak.count} hari`) : ""}${gained.goalMet ? gain("gem", "Target harian tercapai, +10 permata") : ""}${result?.rescued ? gain("hush", `${result.rescued} kata direbut dari Hening`) : ""}${gifts.map((gift) => gain("gem", `${gift.need} bintang di level ini, +${gift.gems} permata`)).join("")}${badges.map((badge) => gain("star", `Lencana ${badge.name}, +25 permata`)).join("")}${extra}</div><div class="row">${buttons}<button type="button" class="btn" id="continue">Lanjut</button></div></div></main>`; settleView();
  const next = $("#continue"); next.onclick = () => go(back); next.focus({ preventScroll: true });
}
function failed({ title, text, again, back = "home" }) {
  sfx("lose");
  document.body.className = "in-session";
  app.innerHTML = `<main class="result" id="main" tabindex="-1"><div class="card-box lost">${lone("sad")}<h1>${title}</h1><p>${text}</p><div class="row"><button type="button" class="btn ghost" id="leave">Kembali ke peta</button><button type="button" class="btn" id="again">Coba lagi</button></div></div></main>`; settleView();
  $("#leave").onclick = () => go(back); $("#again").onclick = again; $("#again").focus({ preventScroll: true });
}

async function runLesson(unitId, lessonId) {
  const units = await loadLevel(unitId.replace(/-\d+$/, "")), unit = units.find((item) => item.id === unitId), index = LESSONS.findIndex((item) => item.id === lessonId);
  if (!unit || index < 0 || !lessonOpen(unit, index)) return go("home");
  const hard = lessonId === "challenge";
  return session({
    items: ex.lesson(unit, lessonId), hearts: hard ? 3 : 0, retry: !hard, level: unit.level, boss: hard,
    onFinish(result) {
      const path = `${unitId}/${lessonId}`, goal = store.comboGoal(lessonId), first = store.finishLesson(unitId, lessonId, result.accuracy), won = store.countStars(lessonId, result.accuracy, result.bestCombo), gifts = store.giveStars(path, won);
      S().count.lessons += 1; store.track("lessons");
      if (result.accuracy === 100) S().count.perfect += 1;
      if (result.accuracy >= 90) store.track("sharp");
      if (hard && first) { S().count.challenges += 1; S().gems += 15; }
      store.save();
      const last = hard && unit.index === units.length - 1;
      complete({ xp: reward(lessonId, !first) + (result.accuracy === 100 ? 5 : 0), result, won, gifts, aims: [["Sampai di stasiun", true], [`Akurasi ${store.STAR_ACCURACY}%`, result.accuracy >= store.STAR_ACCURACY], [`${goal} benar beruntun`, result.bestCombo >= goal]], title: hard ? "Hening mundur!" : result.accuracy === 100 ? "Tanpa salah!" : "Kereta sampai!", text: hard ? (last ? "Semua stasiun di level ini sudah hidup lagi. Tinggal Hening di ujung rel." : first ? `Stasiun ${unit.index + 2} terbuka, dan kamu dapat 15 permata.` : "Dia kabur lagi. Stasiun ini aman.") : result.accuracy >= 80 ? "Kata-katanya sudah tumbuh di planet. Nanti muncul lagi di Review." : "Yang tadi meleset akan muncul lagi di Review." });
      home.jump = true;
    },
    onFail: () => failed({ title: "Kata-katamu dimakan Hening", text: "Nyawamu habis. Ulangi satu pelajaran di stasiun ini, lalu tantang dia lagi.", again: () => runLesson(unitId, lessonId) }),
  });
}
async function runExam(levelId) {
  const level = levelOf(levelId);
  if (!level) return go("home");
  const units = await loadLevel(levelId);
  return session({
    items: ex.exam(units), hearts: 5, retry: false, level: levelId, boss: true,
    onFinish(result) {
      const first = !S().passed[levelId], next = LEVELS[order(levelId) + 1];
      S().passed[levelId] = { date: today(), score: Math.max(result.accuracy, S().passed[levelId]?.score || 0) };
      LEVELS.slice(0, order(levelId) + 1).forEach((item) => store.openLevel(item.id));
      if (next) { store.openLevel(next.id); if (first) S().level = next.id; }
      if (first) S().gems += 100;
      store.save(); home.jump = true;
      complete({ xp: first ? 60 : 20, result, title: next ? `Lulus ${level.code}!` : "Kamu sampai di puncak!", text: next ? `${next.place} menunggu. Level ${next.code} sekarang terbuka.` : "Dari Pre-A1 sampai C2, seluruh planet ini kamu yang menghidupkan.", buttons: `<a class="btn ghost" href="#certificate/${levelId}">Lihat sertifikat</a>` });
    },
    onFail: (result) => failed({ title: "Belum lulus kali ini", text: `${result.right} soal sudah benar. Yang salah kusimpan di Review. Latih itu dulu, baru coba lagi.`, again: () => runExam(levelId) }),
  });
}

/* Tes penempatan: naik level selama 4 dari 5 jawaban benar. */
async function placement(index = 0) {
  const level = LEVELS[index], units = await loadLevel(level.id);
  session({
    items: ex.placement(units), retry: false, steam: false, level: level.id,
    onExit: () => (index ? placed(index) : go("home")),
    onFinish(result) {
      if (result.firstTry >= 4 && index < LEVELS.length - 1) {
        app.innerHTML = `<main class="result" id="main" tabindex="-1"><div class="card-box">${lone("cheer")}<h1>${level.code} terlewati</h1><p>Berikutnya ${LEVELS[index + 1].code}. Soalnya makin susah, jadi wajar kalau ada yang belum kamu tahu.</p><div class="row"><button type="button" class="btn ghost" id="stop">Cukup sampai sini</button><button type="button" class="btn" id="more">Lanjut</button></div></div></main>`; settleView();
        $("#stop").onclick = () => placed(index + 1); $("#more").onclick = () => placement(index + 1); $("#more").focus({ preventScroll: true });
      } else placed(index);
    },
  });
}
function placed(index) {
  const state = S(), level = LEVELS[index];
  LEVELS.slice(0, index + 1).forEach((item) => { if (!state.open.includes(item.id)) state.open.push(item.id); });
  state.level = level.id; state.onboarded = true; store.save(); home.jump = true;
  document.body.className = "in-session";
  app.innerHTML = `<main class="result" id="main" tabindex="-1"><div class="card-box">${lone("happy")}<h1>Kamu naik dari ${level.code}</h1><p>${level.text} ${index ? "Level di bawahnya juga terbuka kalau mau mengulang." : ""}</p><div class="row"><button type="button" class="btn" id="continue">Buka peta</button></div></div></main>`; settleView();
  $("#continue").onclick = () => go("home"); $("#continue").focus({ preventScroll: true });
}
function welcome() {
  document.body.className = "in-session";
  world.rest(false); const planet = world.available() ? world.showPlanet() : null, wide = innerWidth >= 1000;
  if (planet) { planet.sync({ stations: new Array(84).fill(0), learned: {}, jump: true }); planet.sendTrain(0, true); planet.focus(8, { dist: 76, jump: true }); world.cover(wide ? 0 : innerHeight * 0.5, wide ? innerWidth * -0.46 : 0); music.play("map", 4); }
  const who = name(), scenes = [
    [`${who ? `Halo, ${esc(who)}.` : "Halo, Masinis."} Planet ini dulu penuh kata.`, "Setiap pohon, rumah, dan kota tumbuh dari kata yang masih diingat orang."],
    ["Lalu Hening datang dan memakannya habis.", "Dunia memudar jadi kertas kosong. Tinggal satu kereta yang masih jalan, dan sekarang kamu masinisnya."],
    ["Relnya putus di mana-mana.", "Jawabanmu jadi papan jembatannya. Kata bahasa Inggris yang kamu kuasai tumbuh lagi jadi pohon, rumah, dan lampu kota."],
  ];
  let at = 0;
  const show = () => {
    const last = at === scenes.length;
    app.innerHTML = `<main class="welcome" id="main" tabindex="-1"><a class="brand" href="../">${token("back", 22)}<span>ilyxx.dev</span></a><div class="intro">${planet && !last ? "" : fox("cheer", { size: 120, label: "Rubah merah, masinis kereta kata" })}${last ? `<h1>Pilih target harianmu</h1><p>Selesaikan latihan untuk mengumpulkan XP. Pilih target yang sesuai dengan waktumu.</p><fieldset><legend class="sr">Target harian</legend><div class="goals">${[[15, "Santai"], [30, "Rutin"], [50, "Serius"], [100, "Ngebut"]].map(([xp, label]) => `<label><input type="radio" name="goal" value="${xp}" ${xp === S().settings.goal ? "checked" : ""}><span><b>${label}</b>${xp} XP</span></label>`).join("")}</div></fieldset><div class="row start"><button type="button" class="btn" id="from-zero">Mulai dari nol</button><button type="button" class="btn ghost" id="test-me">Cek levelku dulu</button></div>` : `<span class="story-step">Prolog · ${at + 1} dari ${scenes.length}</span><h1>${scenes[at][0]}</h1><p>${scenes[at][1]}</p><div class="row start"><button type="button" class="btn" id="onward">${at === scenes.length - 1 ? "Pilih target" : "Lanjut"}</button><button type="button" class="btn ghost" id="skip-intro">Lewati cerita</button></div>`}<ol class="dots" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<li class="${i === at ? "on" : ""}"></li>`).join("")}</ol></div></main>`;
    if (planet) { if (at === 1) planet.focus(30, { dist: 58 }); if (at === 2) planet.focus(0, { dist: 11 }); if (last) planet.focus(0, { dist: 15 }); }
    if (!last) { $("#onward").onclick = () => { at += 1; sfx("whoosh"); show(); }; $("#skip-intro").onclick = () => { at = scenes.length; show(); }; $("#onward").focus({ preventScroll: true }); return; }
    $(".welcome input:checked")?.focus({ preventScroll: true });
    const goal = () => { S().settings.goal = Number($("input[name=goal]:checked").value); store.save(); };
    $("#from-zero").onclick = () => { goal(); S().onboarded = true; store.save(); home.jump = true; depart("pre-a1-1/words1"); };
    $("#test-me").onclick = () => { goal(); go("placement"); };
  };
  show();
}

/* ---------- Latihan ---------- */
const openUnits = async () => {
  const list = (await Promise.all(LEVELS.filter((level) => store.isOpen(level.id)).map((level) => loadLevel(level.id)))).flat();
  const seen = list.filter((unit) => store.unitDone(unit.id) > 0);
  return seen.length >= 3 ? seen : list.filter((unit) => unit.level === S().level).slice(0, Math.max(3, seen.length + 2));
};
function practice() {
  const due = store.dueKeys().length;
  const ready = store.expressReady(), cards = [
    ["review", "repeat", "Review", due ? "Siram kata yang mulai layu" : "Belum ada kata yang layu", due],
    ["sprint", "bolt", "Kilat 60 Detik", S().count.sprint ? `Pilih arti yang benar sambil jalan. Rekormu ${S().count.sprint}` : "Pilih arti yang benar sambil kereta jalan"],
    ["stories", "page", "Cerita", `${Object.keys(S().stories).length} dari 14 cerita tamat`],
    ["listening", "sound", "Menyimak", canSpeak() ? "10 soal suara dari stasiun yang sudah terbuka" : "Browser ini tidak punya suara bahasa Inggris"],
    ["speaking", "mic", "Berbicara", hasRecorder ? "Ucapkan 8 kalimat, langsung dinilai" : "Dengarkan dan tirukan 8 kalimat"],
    ["words", "search", "Kamus", "1.176 kata dan artinya"],
    ["grammar", "book", "Buku tata bahasa", "84 catatan, buka kapan saja"],
  ];
  frame("practice", `<h1>Latihan</h1><a class="express ${ready ? "" : "gone"}" href="#express"><span class="express-art">${train(S().wear.livery, 150)}</span><span><small>Ekspres Harian · ${new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</small><b>${ready ? "Siap berangkat" : "Sudah tiba hari ini"}</b><em>${ready ? "10 soal campuran, +20 XP dan 25 permata" : `Nilai terbaikmu ${S().express.best}%. Berangkat lagi besok.`}</em></span></a><div class="tiles">${cards.map(([id, ic, title, text, mark]) => `<a class="tile" href="#${id}"><span class="tile-icon">${icon(ic, 24)}</span><span><b>${title}</b><small>${text}</small></span>${mark ? `<em>${mark}<span class="sr"> soal</span></em>` : ""}</a>`).join("")}</div>`);
}
async function express() {
  if (!store.expressReady()) { frame("practice", `<section class="empty">${fox("sleep", { size: 140 })}<h1>Ekspres sudah tiba</h1><p>Nilai terbaikmu ${S().express.best}%. Kereta berikutnya berangkat besok dengan soal baru.</p><a class="btn" href="#practice">Kembali ke Latihan</a></section>`); return undefined; }
  const units = await openUnits(), day = today();
  return session({ items: withSeed(`ekspres ${day}`, () => ex.express(units)), back: "practice", onFinish(result) {
    if (!result.answered) return go("practice");
    const first = store.finishExpress(result.accuracy);
    return complete({ xp: first ? 20 : 5, result, back: "practice", title: "Ekspres tiba!", text: "Soal hari ini beres. Besok soalnya ganti.", extra: first ? `<p class="gain">${icon("gem", 18)} Hadiah ekspres, +25 permata</p>` : "" });
  } });
}
async function review() {
  const items = await ex.review(store.dueKeys().slice(0, 15));
  if (!items.length) { frame("practice", `<section class="empty">${fox("sleep", { size: 160 })}<h1>Semua masih segar</h1><p>Kata dan kalimatmu akan muncul lagi di sini tepat sebelum kamu lupa.</p><a class="btn" href="#home">Jalan ke stasiun baru</a></section>`); return; }
  session({ items: shuffle(items), back: "practice", level: LEVELS.find((level) => items[0].key?.startsWith(`${level.id}-`))?.id, onFinish(result) {
    if (!result.answered) return go("practice");
    S().count.reviews += 1; store.track("review");
    return complete({ xp: 10, result, back: "practice", title: "Segar lagi!", text: store.dueKeys().length ? `Masih ada ${store.dueKeys().length} yang layu kalau mau lanjut.` : "Semua kata sudah disiram untuk hari ini." });
  } });
}
async function drill(kind) {
  if (kind === "listening" && !canSpeak()) { toast("Browser ini tidak punya suara bahasa Inggris."); return go("practice"); }
  if (kind === "listening" && !S().settings.listen) { S().settings.listen = true; store.save(); }
  const units = await openUnits();
  return session({ items: ex[kind](units), back: "practice", onFinish(result) {
    if (!result.answered) return go("practice");
    return complete({ xp: 10, result, back: "practice", title: kind === "listening" ? "Latihan menyimak selesai!" : "Latihan bicara selesai!", text: "Kalimatnya diambil dari stasiun yang sudah kamu buka." });
  } });
}
async function sprint() {
  const pool = (await openUnits()).flatMap((unit) => unit.words), short = pool.filter((word) => /^[a-z]{3,6}$/.test(word.en));
  document.body.className = "in-session";
  let timer, points = 0, streak = 0, over = false, choice = 1, now = null, swipe = null, bonus = null, extra = 0;
  const ride = rideOf(S().level, { gaps: false, lanes: true, onCoin: () => letter() }); if (ride) { world.cover(130); music.play("ride", order(S().level)); }
  app.innerHTML = `<div class="session dash"><header class="session-top"><a class="icon-btn" href="#practice" aria-label="Keluar">${icon("close")}</a><b class="clock" id="left">60</b><div class="bar"><i></i></div><span class="hearts">${icon("bolt", 20)} <b id="points">0</b></span></header><p class="dash-word" id="word" lang="en" aria-live="assertive"></p><div class="spell" id="spell" hidden></div><div class="panel"><main class="session-main" id="stage"><section class="intro-dash"><h1>Kilat 60 Detik</h1><p>Belok ke gerbang dengan arti yang benar. Pakai panah, geser layar, atau ketuk pilihannya. ${ride?.coins ? "Ambil huruf di rel" : "Tiap jawaban benar memberi satu huruf"}: satu kata utuh menambah 5 detik, salah gerbang memotong 3.</p><button type="button" class="btn" id="begin">Jalan!</button></section></main></div></div>`;
  const end = { at: 0 }, stage = $("#stage");
  /* Kata bonus: huruf demi huruf, lalu waktunya bertambah. */
  const drawBonus = () => { const box = $("#spell"); if (!box || !bonus) return; box.hidden = false; box.classList.toggle("full", bonus.done); box.innerHTML = `<span class="sr">Kata bonus, ${bonus.got} dari ${bonus.word.en.length} huruf</span>${[...bonus.word.en].map((c, i) => `<i aria-hidden="true" class="${i < bonus.got ? "on" : ""}">${i < bonus.got ? c : ""}</i>`).join("")}${bonus.done ? `<b>+5 detik · ${esc(bonus.word.id)}</b>` : ""}`; };
  const newBonus = () => { if (over || !short.length) return; let word; do { word = sample(short, 1)[0]; } while (short.length > 1 && word === bonus?.word); bonus = { word, got: 0, done: false }; drawBonus(); };
  function letter() {
    if (over || !bonus || bonus.done) return; bonus.got += 1; S().count.letters += 1; sfx("coin");
    if (bonus.got === bonus.word.en.length) { bonus.done = true; end.at += 5000; extra += 1; sfx("prize"); setTimeout(newBonus, 1500); }
    drawBonus();
  }
  const steer = (lane) => { choice = Math.max(0, Math.min(2, lane)); ride?.steer(choice - 1); $$(".lane", stage).forEach((button, i) => button.setAttribute("aria-pressed", i === choice)); sfx("tap"); };
  const keys = (event) => { if (!now || event.target.closest?.("a")) return; const lane = { ArrowLeft: choice - 1, ArrowRight: choice + 1, a: choice - 1, d: choice + 1, 1: 0, 2: 1, 3: 2 }[event.key]; if (lane !== undefined) { event.preventDefault(); steer(lane); } };
  const down = (event) => { swipe = event.clientX; }, up = (event) => { if (swipe !== null && now && Math.abs(event.clientX - swipe) > 36) steer(choice + Math.sign(event.clientX - swipe)); swipe = null; };
  document.addEventListener("keydown", keys); app.addEventListener("pointerdown", down); app.addEventListener("pointerup", up);
  const off = world.on((what) => { if (what === "frame" && now?.z && !now.done && ride && ride.run.z + 0.5 >= now.z) judge(); });
  stopSession = () => { over = true; clearInterval(timer); clearTimeout(now?.timer); off(); document.removeEventListener("keydown", keys); app.removeEventListener("pointerdown", down); app.removeEventListener("pointerup", up); };
  const draw = () => {
    if (over) return; let word; do { word = sample(pool, 1)[0]; } while (word === now?.word);
    const options = shuffle([word, ...sample(pool.filter((other) => other.id !== word.id && other.en !== word.en), 2)]), pace = 7 + Math.min(6, streak * 0.45), gap = pace * 2.1 + 3;
    now = { word, options, done: false, z: 0 }; ride?.speed(pace); if (ride) now.z = ride.gate(options.map((item) => item.id), gap);
    if (ride?.coins && bonus && !bonus.done) { const near = [-1, 0, 1].filter((lane) => lane !== choice - 1); ride.coins(near[Math.floor(Math.random() * near.length)], gap * 0.42, 1); }
    $("#word").innerHTML = flap(word.en); if (S().settings.listen) say(word.en); else sfx("flap");
    stage.innerHTML = `<div class="lanes" role="group" aria-label="Pilih gerbang">${options.map((item, i) => `<button type="button" class="option lane" aria-pressed="${i === choice}">${esc(item.id)}</button>`).join("")}</div>`;
    $$(".lane", stage).forEach((button, i) => { button.onclick = () => { steer(i); if (!ride) judge(); }; });
  };
  const judge = () => {
    if (now.done || over) return; now.done = true; const ok = now.options[choice].id === now.word.id; ride?.judge(ok, choice - 1);
    if (ok) { points += 1; streak += 1; $("#points").textContent = points; if (!ride?.coins) letter(); } else { streak = 0; end.at -= 3000; } music.heat(Math.min(6, streak)); sfx(ok ? "right" : "wrong", streak);
    $$(".lane", stage).forEach((button, i) => button.classList.add(...(now.options[i].id === now.word.id ? ["good"] : i === choice ? ["bad"] : ["dim"]))); setTimeout(draw, ok ? 260 : 700);
  };
  $("#begin").onclick = () => {
    end.at = Date.now() + 60000; sfx("whistle"); music.play("dash", order(S().level)); newBonus(); draw();
    timer = setInterval(() => {
      const left = end.at - Date.now(); $(".session-top .bar i").style.transform = `scaleX(${Math.max(0, Math.min(1, left / 60000))})`; $("#left").textContent = Math.max(0, Math.ceil(left / 1000)); $("#left").classList.toggle("low", left < 10000); if (left > 0 || over) return;
      stopSession(); stopSession = null; ride?.speed(2);
      const best = points > S().count.sprint; S().count.sprint = Math.max(points, S().count.sprint); store.track("sprint", points, "max");
      if (points) complete({ xp: Math.min(15, Math.ceil(points / 2)), title: best ? "Rekor baru!" : "Waktu habis!", text: `${points} gerbang benar${extra ? ` dan ${extra} kata bonus` : ""}. ${best ? "Ini rekor barumu." : `Rekormu masih ${S().count.sprint}.`}`, back: "practice", buttons: `<button type="button" class="btn ghost" data-again>Main lagi</button>` });
      else failed({ title: "Waktu habis!", text: "Belum ada gerbang yang kena. Coba sekali lagi, dan baca artinya dulu sebelum belok.", again: sprint, back: "practice" });
    }, 100);
  };
}

/* ---------- Cerita ---------- */
async function stories() {
  const list = await loadStories();
  frame("practice", `<a class="crumb" href="#practice">${icon("back", 18)} Latihan</a><h1>Cerita</h1><div class="story-list">${list.map((story) => { const level = levelOf(story.level), open = store.isOpen(story.level), best = S().stories[story.id]; return `<${open ? `a href="#story/${story.id}"` : "div"} class="story ${open ? "" : "is-locked"}" style="--tone:${level.color}"><span class="story-art">${scene(level.scene)}</span><span><small>${level.code}</small><b lang="en">${esc(story.title)}</b><em>${esc(story.about)}</em></span>${best !== undefined ? `<span class="tag go">Tamat ${best}%</span>` : open ? "" : icon("lock", 20)}</${open ? "a" : "div"}>`; }).join("")}</div>`);
}
async function story(id) {
  const item = (await loadStories()).find((entry) => entry.id === id);
  if (!item || !store.isOpen(item.level)) return go("stories");
  const level = levelOf(item.level), cast = [...new Set(item.steps.filter((step) => step.who).map((step) => step.who))], asks = item.steps.filter((step) => step.ask).length;
  document.body.className = "in-session";
  app.innerHTML = `<div class="session"><header class="session-top"><a class="icon-btn" href="#stories" aria-label="Keluar dari cerita">${icon("close")}</a><div class="bar"><i></i></div></header><div class="panel"><main class="session-main story-main" id="stage" tabindex="-1"><div class="story-cover" style="--tone:${level.color}">${scene(level.scene)}<h1 lang="en">${esc(item.title)}</h1><p>${esc(item.about)}</p></div><div id="lines"></div></main><footer class="session-foot"><div class="foot-inner"><span class="hint">Ketuk kalimat untuk lihat artinya</span><button type="button" class="btn" id="go">Lanjut</button></div></footer></div></div>`;
  const ride = rideOf(item.level, { gaps: false }); if (ride) { music.play("ride", order(item.level)); world.cover(innerHeight * 0.56); }
  let at = 0, right = 0; const lines = $("#lines"), button = $("#go");
  const step = () => {
    $(".bar i").style.transform = `scaleX(${at / item.steps.length})`;
    if (at >= item.steps.length) {
      const accuracy = percent(right, asks), first = !(id in S().stories);
      S().stories[id] = Math.max(accuracy, S().stories[id] || 0); store.track("story"); store.save();
      return complete({ xp: first ? 15 : 5, accuracy, title: "The end!", text: `"${esc(item.title)}" tamat. Tokoh-tokohnya titip salam.`, back: "stories" });
    }
    const now = item.steps[at]; at += 1;
    if (now.ask) {
      button.hidden = true;
      lines.insertAdjacentHTML("beforeend", `<div class="story-ask"><h2>${esc(now.ask)}</h2>${shuffle(now.options).map((text) => `<button type="button" class="option">${esc(text)}</button>`).join("")}</div>`);
      const box = lines.lastElementChild; let missed = false;
      $$(".option", box).forEach((option) => { option.onclick = () => {
        if (option.textContent === now.options[0]) { option.classList.add("good"); $$(".option", box).forEach((other) => { other.disabled = true; }); if (!missed) right += 1; store.skill("reading", !missed); sfx("right"); button.hidden = false; button.focus({ preventScroll: true }); }
        else { missed = true; option.classList.add("bad"); option.disabled = true; sfx("wrong"); }
      }; });
    } else {
      const side = cast.indexOf(now.who) % 2;
      lines.insertAdjacentHTML("beforeend", `<div class="bubble-row ${side ? "right" : ""}"><span class="face f${cast.indexOf(now.who) % 4}" aria-hidden="true">${esc(now.who[0])}</span><button type="button" class="bubble" aria-expanded="false"><small>${esc(now.who)}</small><span lang="en">${esc(now.en)}</span><em hidden>${esc(now.id)}</em></button></div>`);
      const bubble = $(".bubble", lines.lastElementChild);
      bubble.onclick = () => { const text = $("em", bubble); text.hidden = !text.hidden; bubble.setAttribute("aria-expanded", !text.hidden); say(now.en); };
      if (S().settings.listen) say(now.en);
    }
    lines.lastElementChild.scrollIntoView({ block: "center", behavior: store.motionOn() ? "smooth" : "auto" });
    return undefined;
  };
  button.onclick = step; step(); window.scrollTo(0, 0);
}

/* ---------- Kamus dan tata bahasa ---------- */
async function words() {
  frame("practice", `<a class="crumb" href="#practice">${icon("back", 18)} Latihan</a><h1>Kamus</h1><p class="loading">Membuka kamus</p>`);
  const units = (await Promise.all(LEVELS.map((level) => loadLevel(level.id)))).flat();
  const list = units.flatMap((unit) => unit.words.map((word) => ({ ...word, unit })));
  if (currentRoute() !== "words") return;
  $("#main").innerHTML = `<a class="crumb" href="#practice">${icon("back", 18)} Latihan</a><h1>Kamus</h1><div class="filters"><label class="search">${icon("search", 20)}<span class="sr">Cari kata</span><input id="query" type="search" placeholder="Cari kata Inggris atau Indonesia" autocomplete="off"></label><label><span class="sr">Level</span><select id="level">${LEVELS.map((level) => `<option value="${level.id}" ${level.id === S().level ? "selected" : ""}>${level.code}</option>`).join("")}<option value="">Semua level</option></select></label></div><p class="hint" id="found"></p><ul class="word-list" id="list"></ul>`;
  const draw = () => {
    const query = $("#query").value.trim().toLowerCase(), level = $("#level").value;
    const hits = list.filter((word) => (query ? `${word.en} ${word.id}`.toLowerCase().includes(query) : !level || word.unit.level === level));
    $("#found").textContent = `${nf.format(hits.length)} kata${hits.length > 200 ? ", menampilkan 200 pertama" : ""}`;
    $("#list").innerHTML = hits.slice(0, 200).map((word) => { const step = S().review[word.key]?.s; return `<li>${canSpeak() ? `<button type="button" class="sound tiny" data-say="${esc(word.en)}" aria-label="Putar ${esc(word.en)}">${icon("sound", 16)}</button>` : ""}<div><b lang="en">${esc(word.en)}</b><span>${esc(word.id)}</span>${word.def ? `<small lang="en">${esc(word.def)}</small>` : ""}</div><span class="strength" title="Kekuatan ingatan" aria-label="Kekuatan ingatan ${step === undefined ? 0 : Math.min(4, step + 1)} dari 4">${[0, 1, 2, 3].map((i) => `<i class="${step !== undefined && i <= step ? "on" : ""}"></i>`).join("")}</span></li>`; }).join("") || `<li class="none">Kata itu belum ada di kamus ini.</li>`;
  };
  $("#query").oninput = draw; $("#level").onchange = () => { $("#query").value = ""; draw(); }; draw();
}
async function grammar(levelId) {
  const level = levelOf(levelId) || levelOf(S().level), units = await loadLevel(level.id);
  frame("practice", `<a class="crumb" href="#practice">${icon("back", 18)} Latihan</a><h1>Buku tata bahasa</h1>${levelLine(level.id, "link")}${units.map((unit) => `<details class="card chapter"><summary><b lang="en">${esc(unit.title)}</b><small>${esc(unit.goal)}</small></summary>${noteHtml(unit)}${passageHtml(unit.reading)}</details>`).join("")}`);
}
async function guide(unitId) {
  const unit = (await loadLevel(unitId.replace(/-\d+$/, ""))).find((item) => item.id === unitId);
  sheet(`<p class="eyebrow">Buku saku · Stasiun ${unit.index + 1}</p><h2 lang="en">${esc(unit.title)}</h2><p>${esc(unit.goal)}</p>${noteHtml(unit)}<h3>Kosakata</h3><ul class="mini-words">${unit.words.map((word) => `<li><b lang="en">${esc(word.en)}</b> ${esc(word.id)}</li>`).join("")}</ul>`);
}

/* ---------- Misi, toko, profil ---------- */
function quests() {
  const list = store.dailyQuests();
  frame("quests", `<h1>Misi</h1><section class="card quests"><div class="card-head"><h2>Misi hari ini</h2><small>Ganti tiap tengah malam</small></div>${list.map(questRow).join("")}</section><section class="card"><div class="card-head"><h2>Lencana</h2><b>${Object.keys(S().badges).length} / ${store.BADGES.length}</b></div><div class="badges">${store.BADGES.map((badge) => { const now = Math.min(badge.goal, badge.now()), won = S().badges[badge.id]; return `<div class="badge ${won ? "won" : ""}"><span>${token("medal", 40)}</span><div><b>${badge.name}</b><small>${badge.text}</small>${won ? "" : bar(percent(now, badge.goal), badge.name)}</div></div>`; }).join("")}</div></section>${week()}`);
}
function shop() {
  const { gems, outfits, wear, streak, liveries } = S(), buy = (own, on, price, attr) => `<button type="button" class="btn small ${own ? "ghost" : ""}" ${attr} ${on && attr.startsWith("data-livery") || !own && gems < price ? "disabled" : ""}>${own ? (on ? (attr.startsWith("data-livery") ? "Terpasang" : "Lepas") : "Pakai") : `${price} ${token("gem", 20)}`}</button>`;
  frame("shop", `<h1>Bengkel</h1><p class="hint">Permata datang dari misi, bintang, lencana, dan ujian. Tidak ada yang dijual pakai uang.</p><h2 class="part">Cat kereta</h2><div class="liveries">${LIVERIES.map((item) => { const own = liveries.includes(item.id), on = wear.livery === item.id; return `<div class="livery ${on ? "on" : ""}">${train(item.id, 148)}<b>${item.name}</b>${buy(own, on, item.price, `data-livery="${item.id}"`)}</div>`; }).join("")}</div><h2 class="part">Seragam masinis</h2><div class="outfits">${OUTFITS.map((item) => { const own = outfits.includes(item.id), on = wear[item.slot] === item.id; return `<div class="outfit ${on ? "on" : ""}">${fox("happy", { size: 92, wear: { head: "", face: "", neck: "", [item.slot]: item.id } })}<b>${item.name}</b>${buy(own, on, item.price, `data-outfit="${item.id}"`)}</div>`; }).join("")}</div><h2 class="part">Perlengkapan</h2><section class="card item-row"><span class="tile-icon">${token("shield", 34)}</span><div><b>Pelindung streak</b><small>Menjaga streak kalau kamu libur sehari. Punya ${streak.freezes} dari 2.</small></div><button type="button" class="btn small" data-freeze ${gems < 200 || streak.freezes >= 2 ? "disabled" : ""}>200 ${token("gem", 20)}</button></section>`);
}
const SKILLS = { vocabulary: "Kosakata", grammar: "Tata bahasa", listening: "Menyimak", reading: "Membaca", writing: "Menulis", speaking: "Berbicara" };
async function profile() {
  const state = S(), lessons = Object.keys(state.done).length, who = name();
  const writing = Object.entries(state.writing), levels = [...new Set(writing.map(([id]) => id.replace(/-\d+$/, "")))];
  const units = (await Promise.all(levels.map(loadLevel))).flat();
  if (currentRoute() !== "profile") return;
  frame("profile", `<section class="card me">${fox("happy", { size: 120 })}<div><h1>${who ? esc(who) : "Tamu"}</h1><p>${levelOf(state.level).code} · ${levelOf(state.level).name}</p><button type="button" class="btn small ghost" id="identity">${who ? "Ubah Ilyxx ID" : "Buat Ilyxx ID"}</button></div><a class="icon-btn" href="#settings" aria-label="Pengaturan">${icon("gear")}</a></section>
  <div class="numbers">${[[state.streak.best, "Streak terbaik"], [lessons, "dari 504 pelajaran"], [store.allStars(), "Bintang"], [store.wordsLearned(), "Kata tumbuh"], [state.count.rescued, "Kata direbut"]].map(([value, label]) => `<div class="card"><b>${nf.format(value)}</b><small>${label}</small></div>`).join("")}</div>
  <section class="card"><h2>Kemampuan</h2><div class="skills">${Object.entries(SKILLS).map(([id, label]) => { const item = state.skills[id]; const value = item ? percent(item.c, item.t) : 0; return `<div><span>${label}</span>${bar(value, label)}<small>${item ? `${value}% dari ${nf.format(item.t)} soal` : "Belum mulai"}</small></div>`; }).join("")}</div></section>
  <section class="card"><h2>Level</h2><div class="passport">${LEVELS.map((level) => `<${state.passed[level.id] ? `a href="#certificate/${level.id}"` : "div"} class="stamp ${state.passed[level.id] ? "won" : ""}"><b>${level.code}</b><small>${state.passed[level.id] ? "Sertifikat" : `${percent(store.levelDone(level.id), 72)}%`}</small></${state.passed[level.id] ? "a" : "div"}>`).join("")}</div></section>
  <section class="card"><h2>Tulisanku</h2>${writing.length ? writing.map(([id, text]) => { const unit = units.find((entry) => entry.id === id); return `<details class="essay"><summary><b>${levelOf(unit.level).code}</b> ${esc(unit.task.prompt)}</summary><p lang="en">${esc(text)}</p></details>`; }).join("") : `<p class="hint">Tulisanmu dari pelajaran Bacaan terkumpul di sini.</p>`}</section>${week()}`);
  $("#identity").onclick = () => { if (window.IlyxxID) window.IlyxxID.open(); else toast("Ilyxx ID belum mau terbuka. Coba muat ulang halamannya."); };
}
function settings() {
  const { settings: set } = S(), theme = document.documentElement.dataset.theme;
  const toggle = (key, label, text) => `<label class="setting"><span><b>${label}</b><small>${text}</small></span><input type="checkbox" role="switch" data-set="${key}" ${(key === "motion" ? store.motionOn() : set[key]) ? "checked" : ""}></label>`;
  const select = (key, label, list) => `<label class="setting"><span><b>${label}</b></span><select data-set="${key}">${list.map(([value, text]) => `<option value="${value}" ${String(set[key]) === String(value) ? "selected" : ""}>${text}</option>`).join("")}</select></label>`;
  frame("profile", `<a class="crumb" href="#profile">${icon("back", 18)} Profil</a><h1>Pengaturan</h1><section class="card"><h2>Belajar</h2>${select("goal", "Target harian", [[15, "Santai, 15 XP"], [30, "Rutin, 30 XP"], [50, "Serius, 50 XP"], [100, "Ngebut, 100 XP"]])}<div class="setting"><span><b>Tes penempatan</b><small>Langsung naik di level yang pas</small></span><a class="btn small ghost" href="#placement">Mulai tes</a></div></section>
  <section class="card"><h2>Suara</h2><label class="setting"><span><b>Volume</b></span><input type="range" min="0" max="1" step="0.05" data-set="volume" value="${set.volume}"></label>${toggle("music", "Musik", "Makin panas saat kamu benar beruntun")}${toggle("sound", "Efek suara", "Kereta, ombak, burung, dan bunyi jawaban")}${navigator.vibrate && matchMedia("(pointer:coarse)").matches ? toggle("buzz", "Getaran", "HP bergetar pelan saat kamu menjawab") : ""}${toggle("listen", "Soal menyimak", "Matikan kalau lagi nggak bisa dengar")}${toggle("speak", "Soal berbicara", "Perlu mikrofon. Suaramu diproses layanan bawaan browser")}${select("accent", "Aksen", [["en-US", "Amerika"], ["en-GB", "Inggris"], ["en-AU", "Australia"]])}${select("speed", "Kecepatan bicara", [[0.8, "Pelan"], [0.95, "Normal"], [1.1, "Cepat"]])}<p class="hint">Peluit, uap, dan deru keretanya rekaman lokomotif sungguhan. <a href="./audio/CREDITS.md" target="_blank" rel="noopener">Lihat sumber suara</a></p></section>
  <section class="card"><h2>Tampilan</h2><label class="setting"><span><b>Tema</b><small>Berlaku di seluruh ilyxx.dev</small></span><select id="theme">${[["light", "Terang"], ["paper", "Kertas"], ["dark", "Gelap"]].map(([value, text]) => `<option value="${value}" ${value === theme ? "selected" : ""}>${text}</option>`).join("")}</select></label>${toggle("motion", "Animasi", "Gerak kamera, kereta, dan papan")}${select("graphics", "Dunia 3D", [["auto", "Otomatis"], ["high", "Paling bagus, lebih berat"], ["low", "Paling ringan"], ["off", "Mati"]])}</section>
  <section class="card"><h2>Data</h2><p class="hint">Progresmu cuma ada di browser ini. Simpan cadangan sebelum ganti perangkat.</p><div class="row start"><button type="button" class="btn small ghost" id="export">Unduh cadangan</button><button type="button" class="btn small ghost" id="import">Pulihkan cadangan</button><input type="file" id="file" accept="application/json,.json" hidden><button type="button" class="btn small danger" id="wipe">Hapus progres</button></div></section>`);
  $$("[data-set]").forEach((field) => { field.onchange = () => { const key = field.dataset.set; set[key] = field.type === "checkbox" ? field.checked : typeof set[key] === "number" ? Number(field.value) : field.value; if (key === "motion") set.forceMotion = field.checked; store.save(); applyMotion(); if (key === "music") music.refresh(); if (key === "volume") { loudness(); sfx("right"); } if (key === "sound") { ambience.refresh(); sfx("right"); } if (key === "graphics") { world.graphics(field.value); settings(); } if (key === "accent" || key === "speed") say("Hello! Nice to meet you."); }; });
  $("#theme").onchange = (event) => { document.documentElement.dataset.theme = event.target.value; try { localStorage.setItem("jlpt_n3_theme", event.target.value); } catch { /* Tema tetap berlaku untuk sesi ini. */ } themeColor(); };
  $("#export").onclick = () => download(new Blob([store.exportData()], { type: "application/json" }), `english-sidequest-${today()}.json`);
  $("#import").onclick = () => $("#file").click();
  $("#file").onchange = async (event) => { const file = event.target.files[0]; if (!file) return; try { store.importData(await file.text()); toast("Cadangan sudah dipasang."); go("profile"); } catch (error) { toast(error instanceof SyntaxError ? "Berkas ini rusak atau bukan cadangan." : error.message); } };
  $("#wipe").onclick = () => { const dialog = sheet(`${fox("sad", { size: 110 })}<h2>Hapus semua progres English?</h2><p>XP, streak, bintang, permata, dan tulisanmu di browser ini hilang selamanya. Tidak bisa dibatalkan.</p><button type="button" class="btn danger wide" id="sure">Hapus progres</button>`); $("#sure", dialog).onclick = () => { store.reset(); frame.station = undefined; dialog.close(); home.jump = true; go("home"); }; };
}
function download(blob, file) { const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = file; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 2000); }

function certificate(levelId) {
  const level = levelOf(levelId), pass = S().passed[levelId];
  if (!level || !pass) return go("profile");
  const date = new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(`${pass.date}T12:00:00`)), who = name() || "Pelajar English Sidequest";
  const size = who.length > 18 ? 58 : 78, sign = "'Lilita One','Arial Black',Arial,sans-serif", plain = "Nunito,'Segoe UI',Arial,sans-serif";
  const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" width="1200" height="800"><rect width="1200" height="800" fill="#1d3fa8"/><svg x="0" y="560" width="1200" height="240" viewBox="0 0 600 200" preserveAspectRatio="xMidYMax slice">${scene(level.scene).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg><path d="M0 552h1200v10H0z" fill="#f6b21b"/><rect x="24" y="24" width="1152" height="752" rx="14" fill="none" stroke="#ffc81c" stroke-width="6"/><g fill="#ffc81c"><circle cx="50" cy="50" r="7"/><circle cx="1150" cy="50" r="7"/><circle cx="50" cy="750" r="7"/><circle cx="1150" cy="750" r="7"/></g><g font-family="${sign}" fill="#f4faf6"><text x="90" y="126" font-size="30" fill="#cfdcff">ilyxx.dev · English Sidequest</text><text x="90" y="208" font-size="76">Tiket tamat level ${level.code}</text><text x="90" y="338" font-size="${size}" fill="#f6b21b">${esc(who)}</text></g><g font-family="${plain}" fill="#f4faf6"><text x="90" y="398" font-size="28">mengalahkan Hening di ${level.place} dengan nilai ${pass.score}%</text><text x="90" y="452" font-size="24" fill="#cfdcff">${date}</text><text x="90" y="512" font-size="17" fill="#cfdcff">Catatan belajar pribadi, bukan sertifikat bahasa resmi.</text></g><g transform="translate(930 150)">${fox("cheer", { size: 210 }).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')}</g></svg>`;
  frame("profile", `<a class="crumb" href="#profile">${icon("back", 18)} Profil</a><h1>Sertifikat ${level.code}</h1><div class="certificate">${art}</div><div class="row start"><button type="button" class="btn" id="save-cert">Simpan gambar</button></div>`);
  $("#save-cert").onclick = () => {
    const image = new Image(), url = URL.createObjectURL(new Blob([art], { type: "image/svg+xml" }));
    image.onload = () => { const canvas = document.createElement("canvas"); canvas.width = 1200; canvas.height = 800; canvas.getContext("2d").drawImage(image, 0, 0); URL.revokeObjectURL(url); canvas.toBlob((blob) => (blob ? download(blob, `sertifikat-${level.code}.png`) : toast("Gambar gagal dibuat."))); };
    image.onerror = () => toast("Gambar gagal dibuat."); image.src = url;
  };
  return undefined;
}

/* ---------- Router ---------- */
const ROUTES = { home, practice, express, review, stories, story, listening: () => drill("listening"), speaking: () => drill("speaking"), sprint, words, grammar, quests, shop, profile, settings, certificate, placement: () => placement(0), lesson: runLesson, exam: runExam };
const TITLES = { home: "Peta", practice: "Latihan", express: "Ekspres Harian", stories: "Cerita", words: "Kamus", grammar: "Buku tata bahasa", quests: "Misi", shop: "Bengkel", profile: "Profil", settings: "Pengaturan" };
const currentRoute = () => location.hash.slice(1).split("/")[0] || "home";
async function route() {
  stopSession?.(); stopSession = null; closeMap?.(); closeMap = null; hush(); closeSheet();
  const [id, ...args] = location.hash.slice(1).split("/");
  const page = ROUTES[id || "home"] || home;
  document.title = `${TITLES[id || "home"] ? `${TITLES[id || "home"]} · ` : ""}English Sidequest | ilyxx.dev`;
  store.checkStreak();
  try { await page(...args); if (page !== home) window.scrollTo(0, 0); } catch (error) {
    console.error(error);
    frame("home", `<section class="empty">${fox("sad", { size: 150 })}<h1>Halaman ini gagal dimuat</h1><p>Cek koneksi internetmu, lalu coba lagi.</p><button type="button" class="btn" id="reload">Coba lagi</button></section>`);
    $("#reload").onclick = route;
  }
}
const applyMotion = () => document.documentElement.classList.toggle("still", !store.motionOn());
const themeColor = () => { $('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue("--p2").trim(); };

document.addEventListener("click", (event) => {
  const hit = (selector) => event.target.closest(selector);
  let button;
  if ((button = hit("[data-say]"))) { event.preventDefault(); say(button.dataset.say, "slow" in button.dataset); }
  else if ((button = hit("[data-lesson]"))) lessonSheet(button.dataset.lesson);
  else if ((button = hit("[data-guide]"))) guide(button.dataset.guide);
  else if ((button = hit("[data-level]"))) { S().level = button.dataset.level; store.save(); home.jump = true; home(); window.scrollTo(0, 0); }
  else if ((button = hit("[data-exam]"))) askExam(button.dataset.exam);
  else if ((button = hit("[data-view]"))) { S().settings.view = button.dataset.view; store.save(); home.jump = true; home(); }
  else if ((button = hit("[data-music]"))) { S().settings.music = !S().settings.music; store.save(); button.setAttribute("aria-pressed", S().settings.music); music.refresh(); }
  else if ((button = hit("[data-certificate]"))) go(`certificate/${button.dataset.certificate}`);
  else if ((button = hit("[data-claim]"))) { const gems = store.claimQuest(button.dataset.claim); if (gems) { sfx("prize"); toast(`+${gems} permata`); route(); } }
  else if ((button = hit("[data-freeze]"))) { if (S().gems >= 200 && S().streak.freezes < 2) { S().gems -= 200; S().streak.freezes += 1; store.save(); sfx("prize"); shop(); toast("Pelindung streak terpasang."); } }
  else if (hit("[data-again]")) sprint();
  else if ((button = hit("[data-livery]"))) {
    const item = LIVERIES.find((entry) => entry.id === button.dataset.livery), state = S();
    if (!state.liveries.includes(item.id)) { if (state.gems < item.price) return; state.gems -= item.price; state.liveries.push(item.id); sfx("prize"); } else sfx("tap");
    state.wear.livery = item.id; store.save(); shop();
  }
  else if ((button = hit("[data-outfit]"))) {
    const item = OUTFITS.find((entry) => entry.id === button.dataset.outfit), state = S();
    if (!state.outfits.includes(item.id)) { if (state.gems < item.price) return; state.gems -= item.price; state.outfits.push(item.id); state.wear[item.slot] = item.id; sfx("prize"); }
    else { state.wear[item.slot] = state.wear[item.slot] === item.id ? "" : item.id; sfx("tap"); }
    store.save(); shop();
  }
});
window.addEventListener("hashchange", route);
window.addEventListener("ilyxx:profile", () => { if (currentRoute() === "profile") route(); });
world.on((what) => { if (what === "lost") route(); });
/* Layar pembuka baru pergi setelah layar pertama benar-benar tergambar: keretanya melaju keluar, dunianya sudah menunggu di belakang. */
async function depart2D() {
  const boot = $("#boot"); if (!boot) return;
  if (world.ready && world.scene) await new Promise((done) => { let left = 3; const off = world.on((what) => { if (what === "frame" && (left -= 1) === 0) { off(); done(); } }); setTimeout(() => { off(); done(); }, 900); });
  if (!store.motionOn()) { boot.remove(); return; }
  boot.classList.add("go"); setTimeout(() => boot.remove(), 700);
}
applyMotion(); themeColor(); try { await world.prepare(); await route(); } finally { depart2D(); }
