import { today, addDays } from "./util.mjs";
export const KEY = "ilyxx.english.v3";
const INTERVALS = [1, 3, 7, 16, 35, 90];

const fresh = () => ({
  v: 1, onboarded: false, level: "pre-a1", xp: 0, gems: 50, days: {}, streak: { count: 0, best: 0, last: "", freezes: 0 },
  done: {}, passed: {}, open: ["pre-a1"], review: {}, skills: {}, stories: {}, writing: {}, badges: {},
  quests: { day: "", n: {}, claimed: [] }, count: { lessons: 0, perfect: 0, challenges: 0, reviews: 0, spoken: 0, sprint: 0, combo: 0, whistles: 0, letters: 0, rescued: 0 },
  outfits: [], wear: { head: "", face: "", neck: "", livery: "botol" }, liveries: ["botol"],
  stars: {}, gifts: {}, express: { day: "", best: 0, runs: 0 },
  settings: { goal: 30, sound: true, accent: "en-US", speed: 0.95, listen: true, speak: true, motion: true, forceMotion: false, askedMotion: false, graphics: "auto", music: true, volume: 1, buzz: true, view: "map" },
});

const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
function merge(base, saved) {
  if (!isObject(saved)) return base;
  const out = { ...base };
  for (const [key, value] of Object.entries(saved)) {
    if (isObject(base[key])) out[key] = isObject(value) ? { ...base[key], ...value } : base[key];
    else if (Array.isArray(base[key])) out[key] = Array.isArray(value) ? value : base[key];
    else if (key in base && typeof value === typeof base[key]) out[key] = value;
  }
  return out;
}
/* Animasi. HP bisa mematikan semua gerakan (mode hemat baterai atau "hapus animasi"); pilihan pemain di dalam game lebih diutamakan. */
const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
export const systemStill = () => Boolean(reduce?.matches);
export const motionOn = () => state.settings.motion && (state.settings.forceMotion || !systemStill());
const parse = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

// Membawa streak, XP, dan permata dari dua versi English sebelumnya.
function migrate(state) {
  const sessions = parse("ilyxx.english-sidequest.v1.studySessions");
  const economy = parse("ilyxx.english-sidequest.v1.economy");
  const bonus = Number(parse("ilyxx.english-sidequest.v1.dailyBonusXP")) || 0;
  const port = parse("duo-port-local-v2");
  if (isObject(sessions)) {
    for (const [day, list] of Object.entries(sessions)) if (/^\d{4}-\d\d-\d\d$/.test(day) && Array.isArray(list) && list.length) state.days[day] = list.length * 10;
    let cursor = state.days[today()] ? today() : addDays(today(), -1);
    if (state.days[cursor]) state.streak.last = cursor;
    while (state.days[cursor]) { state.streak.count += 1; cursor = addDays(cursor, -1); }
    state.streak.best = state.streak.count;
  }
  state.xp = Object.values(state.days).reduce((sum, value) => sum + value, 0) + bonus + Math.max(0, Number(port?.xp) || 0);
  state.gems += Math.max(0, Math.min(2000, Number(economy?.gems) || 0));
  return state;
}

export let storageWorks = true;
const saved = parse(KEY);
export let state = saved ? merge(fresh(), saved) : migrate(fresh());
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageWorks = true; } catch { storageWorks = false; }
}
window.addEventListener("storage", (event) => { if (event.key === KEY && event.newValue) state = merge(fresh(), parse(KEY)); });

export function reset() { const settings = state.settings; state = fresh(); state.settings = settings; save(); }
export const exportData = () => JSON.stringify(state);
export function importData(text) {
  const data = JSON.parse(text);
  if (!isObject(data) || data.v !== 1 || !isObject(data.done) || !isObject(data.streak)) throw new Error("Berkas ini bukan cadangan English Sidequest.");
  state = merge(fresh(), data);
  save();
}

// Streak: putus kalau melewatkan sehari, kecuali ada pelindung streak.
export function checkStreak() {
  const { streak } = state;
  if (!streak.last || streak.last >= addDays(today(), -1)) return;
  let missed = addDays(streak.last, 1);
  while (missed < today() && streak.freezes > 0) { streak.freezes -= 1; streak.last = missed; missed = addDays(missed, 1); }
  if (streak.last < addDays(today(), -1)) streak.count = 0;
  save();
}
// Pangkat masinis: tiap pangkat butuh 50 XP lebih banyak daripada pangkat sebelumnya.
const RANKS = [[50, "Legenda Rel"], [35, "Masinis Kepala"], [20, "Masinis"], [10, "Masinis Muda"], [5, "Juru Api"], [1, "Kernet"]];
export const RANK_GEMS = 20;
export function rank(xp = state.xp) {
  const level = Math.floor((1 + Math.sqrt(1 + xp * 4 / 25)) / 2), from = 25 * level * (level - 1);
  return { level, title: RANKS.find(([at]) => level >= at)[1], got: xp - from, need: 50 * level };
}
export function addXP(amount) {
  const was = rank().level;
  const day = today();
  const before = state.days[day] || 0;
  state.xp += amount;
  state.days[day] = before + amount;
  const result = { streakUp: false, goalMet: before < state.settings.goal && before + amount >= state.settings.goal };
  if (state.streak.last !== day) {
    checkStreak();
    state.streak.count = state.streak.last === addDays(day, -1) ? state.streak.count + 1 : 1;
    state.streak.last = day;
    state.streak.best = Math.max(state.streak.best, state.streak.count);
    result.streakUp = true;
  }
  if (result.goalMet) state.gems += 10;
  const up = rank().level - was; if (up > 0) { result.rankUp = rank(); state.gems += up * RANK_GEMS; }
  track("xp", amount);
  save();
  return result;
}

export const isDone = (unitId, lesson) => `${unitId}/${lesson}` in state.done;
export function finishLesson(unitId, lesson, accuracy) {
  const key = `${unitId}/${lesson}`;
  const first = !(key in state.done);
  state.done[key] = Math.max(state.done[key] || 0, accuracy);
  save();
  return first;
}
/* Bintang: 1 sampai tujuan, 1 untuk akurasi, 1 untuk jawaban beruntun. */
export const STAR_ACCURACY = 85;
export const comboGoal = (lesson) => ({ words1: 10, words2: 10, reading: 4 })[lesson] || 8;
export const countStars = (lesson, accuracy, combo) => 1 + (accuracy >= STAR_ACCURACY ? 1 : 0) + (combo >= comboGoal(lesson) ? 1 : 0);
// Pelajaran yang selesai sebelum ada bintang tetap dihitung dari nilainya.
export const starsOf = (path) => state.stars[path] || (path in state.done ? 1 + (state.done[path] >= STAR_ACCURACY ? 1 : 0) : 0);
const sumStars = (match) => Object.keys(state.done).reduce((sum, path) => sum + (match(path) ? starsOf(path) : 0), 0);
export const unitStars = (unitId) => sumStars((path) => path.startsWith(`${unitId}/`));
export const levelStars = (levelId) => sumStars((path) => path.replace(/-\d+\/.*$/, "") === levelId);
export const allStars = () => sumStars(() => true);
export const GIFTS = [[40, 30], [90, 50], [150, 80], [216, 150]]; // jumlah bintang per level, hadiah permata
export function giveStars(path, stars) {
  const before = starsOf(path); state.stars[path] = Math.max(before, stars); if (stars > before) track("stars", stars - before);
  const level = path.replace(/-\d+\/.*$/, ""), total = levelStars(level), won = GIFTS.filter(([need]) => total >= need && !state.gifts[`${level}/${need}`]);
  won.forEach(([need, gems]) => { state.gifts[`${level}/${need}`] = today(); state.gems += gems; });
  save(); return won.map(([need, gems]) => ({ need, gems }));
}
export const expressReady = () => state.express.day !== today();
export function finishExpress(accuracy) {
  const first = expressReady(); state.express = { day: today(), best: Math.max(state.express.best, accuracy), runs: state.express.runs + (first ? 1 : 0) };
  if (first) state.gems += 25; track("express"); save(); return first;
}
export const unitDone = (unitId) => Object.keys(state.done).filter((key) => key.startsWith(`${unitId}/`)).length;
export const levelDone = (levelId) => Object.keys(state.done).filter((key) => key.replace(/-\d+\/.*$/, "") === levelId).length;
export const isOpen = (levelId) => state.open.includes(levelId);
export function openLevel(levelId) { if (!state.open.includes(levelId)) state.open.push(levelId); save(); }

export function schedule(key, correct) {
  const old = state.review[key];
  const step = correct ? Math.min(INTERVALS.length - 1, (old?.s ?? -1) + 1) : 0;
  state.review[key] = { s: step, n: correct ? addDays(today(), INTERVALS[step]) : today() };
}
export const dueKeys = () => Object.entries(state.review).filter(([, item]) => item.n <= today()).sort((a, b) => a[1].s - b[1].s || a[1].n.localeCompare(b[1].n)).map(([key]) => key);
export const wordsLearned = () => Object.keys(state.review).filter((key) => /:w\d+$/.test(key)).length;
export function skill(name, correct) {
  const item = state.skills[name] || { t: 0, c: 0 };
  item.t += 1; if (correct) item.c += 1;
  state.skills[name] = item;
}

export const QUESTS = [
  { id: "xp", goal: 50, text: "Kumpulkan 50 XP", gems: 15 },
  { id: "lessons", goal: 3, text: "Tuntaskan 3 pelajaran", gems: 20 },
  { id: "sharp", goal: 2, text: "Akurasi 90% di 2 pelajaran", gems: 20 },
  { id: "review", goal: 1, text: "Siram kata sekali di Review", gems: 15 },
  { id: "combo", goal: 10, text: "10 jawaban benar beruntun", gems: 20 },
  { id: "story", goal: 1, text: "Tamatkan 1 cerita", gems: 20 },
  { id: "listen", goal: 6, text: "6 soal menyimak benar", gems: 15 },
  { id: "sprint", goal: 12, text: "Skor 12 di Kilat 60 Detik", gems: 20 },
  { id: "write", goal: 1, text: "Kirim 1 tulisan", gems: 20 },
  { id: "steam", goal: 2, text: "Tarik peluit 2 kali", gems: 15 },
  { id: "stars", goal: 5, text: "Kumpulkan 5 bintang baru", gems: 20 },
  { id: "express", goal: 1, text: "Jalankan Ekspres Harian", gems: 15 },
];
export function dailyQuests() {
  const day = today();
  if (state.quests.day !== day) { state.quests = { day, n: {}, claimed: [] }; save(); }
  const seed = [...day].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rest = QUESTS.slice(1);
  const a = seed % rest.length, b = (a + 1 + (Math.floor(seed / 11) % (rest.length - 1))) % rest.length;
  return [QUESTS[0], rest[a], rest[b]].map((quest) => ({ ...quest, now: Math.min(quest.goal, state.quests.n[quest.id] || 0), claimed: state.quests.claimed.includes(quest.id) }));
}
export function track(id, amount = 1, mode = "add") {
  dailyQuests();
  const old = state.quests.n[id] || 0;
  state.quests.n[id] = mode === "max" ? Math.max(old, amount) : old + amount;
}
export function claimQuest(id) {
  const quest = dailyQuests().find((item) => item.id === id);
  if (!quest || quest.claimed || quest.now < quest.goal) return 0;
  state.quests.claimed.push(id);
  state.gems += quest.gems;
  save();
  return quest.gems;
}

const passed = (id) => () => (state.passed[id] ? 1 : 0);
export const BADGES = [
  { id: "first", name: "Langkah pertama", text: "Selesaikan 1 pelajaran", goal: 1, now: () => state.count.lessons },
  { id: "ten", name: "Hafal jalur", text: "Selesaikan 25 pelajaran", goal: 25, now: () => state.count.lessons },
  { id: "hundred", name: "Pengelana", text: "Selesaikan 150 pelajaran", goal: 150, now: () => state.count.lessons },
  { id: "perfect", name: "Tanpa cela", text: "Raih akurasi 100% di 10 pelajaran", goal: 10, now: () => state.count.perfect },
  { id: "week", name: "Seminggu penuh", text: "Capai streak 7 hari", goal: 7, now: () => state.streak.best },
  { id: "month", name: "Sebulan setia", text: "Capai streak 30 hari", goal: 30, now: () => state.streak.best },
  { id: "words", name: "Kolektor kata", text: "Pelajari 200 kosakata", goal: 200, now: wordsLearned },
  { id: "words2", name: "Kamus berjalan", text: "Pelajari 1.000 kosakata", goal: 1000, now: wordsLearned },
  { id: "stories", name: "Kutu buku", text: "Selesaikan 14 cerita", goal: 14, now: () => Object.keys(state.stories).length },
  { id: "writer", name: "Penulis muda", text: "Selesaikan 12 tugas menulis", goal: 12, now: () => Object.keys(state.writing).length },
  { id: "voice", name: "Berani bicara", text: "Ucapkan 25 kalimat", goal: 25, now: () => state.count.spoken },
  { id: "combo", name: "Tak terhentikan", text: "25 jawaban benar beruntun", goal: 25, now: () => state.count.combo },
  { id: "sprint", name: "Secepat kilat", text: "Raih skor 25 di Kilat 60 Detik", goal: 25, now: () => state.count.sprint },
  { id: "stars", name: "Langit penuh", text: "Kumpulkan 200 bintang", goal: 200, now: allStars },
  { id: "express", name: "Tepat waktu", text: "Jalankan Ekspres Harian 7 kali", goal: 7, now: () => state.express.runs },
  { id: "rescue", name: "Penyelamat kata", text: "Rebut 25 kata dari Hening", goal: 25, now: () => state.count.rescued },
  { id: "a1", name: "Lulus A1", text: "Lulus ujian level A1", goal: 1, now: passed("a1") },
  { id: "b1", name: "Lulus B1", text: "Lulus ujian level B1", goal: 1, now: passed("b1") },
  { id: "c2", name: "Stasiun terakhir", text: "Lulus ujian level C2", goal: 1, now: passed("c2") },
];
export function newBadges() {
  const won = BADGES.filter((badge) => !state.badges[badge.id] && badge.now() >= badge.goal);
  won.forEach((badge) => { state.badges[badge.id] = today(); state.gems += 25; });
  if (won.length) save();
  return won;
}
