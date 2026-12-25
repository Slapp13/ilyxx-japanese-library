import { state } from "./store.mjs";
import { normalize } from "./util.mjs";

// Semua bunyi di sini rekaman sungguhan. Sumber dan lisensinya ada di audio/CREDITS.md.
const POOLS = { tap: 3, plank: 4, thud: 2, tear: 2, coin: 2, whoosh: 2 };
const CORE = ["tap1", "tap2", "tap3", "plank1", "plank2", "plank3", "plank4", "thud1", "thud2", "bell", "stamp", "whistle", "steam", "flap", "whoosh1", "whoosh2", "coin1", "coin2", "bass40", "bass45", "marimba48", "marimba65", "marimba72", "marimba89"];
// Panjang satu putaran, dalam detik. Berkasnya diberi 0,1 detik cadangan di kedua ujung.
const LOOPS = { rails: 14, chug: 9, sea: 4.3, wind: 14, desert: 14, crickets: 9 };
// Nada asli tiap rekaman instrumen (nomor MIDI).
const NOTES = { piano: [48, 60, 67, 72], bass: [40, 45], marimba: [48, 65, 72, 89], glock: [91, 96], harp: [48, 55, 65, 72, 89] };

let context;
export const buses = {};
export function audio() {
  if (!context) {
    context = new (window.AudioContext || window.webkitAudioContext)();
    const limit = context.createDynamicsCompressor(); limit.threshold.value = -12; limit.ratio.value = 6; limit.attack.value = 0.003; limit.release.value = 0.2; buses.all = context.createGain(); limit.connect(buses.all).connect(context.destination); loudness();
    const bus = (name, volume, into) => { buses[name] = context.createGain(); buses[name].gain.value = volume; buses[name].connect(into); };
    // Musik dan suasana lewat "back", yang mengecil selama ada orang bicara.
    bus("sfx", 1, limit); bus("back", 1, limit); bus("music", 0, buses.back); bus("ambience", 0, buses.back);
    document.addEventListener("visibilitychange", () => { if (document.hidden) context.suspend(); else context.resume(); });
  }
  if (context.state === "suspended" && !document.hidden) context.resume();
  return context;
}
// Telinga mendengar keras-pelan secara logaritmik, jadi angka penggesernya dikuadratkan.
export const loudness = () => buses.all?.gain.setTargetAtTime(Math.min(1, Math.max(0, state.settings.volume)) ** 2, context.currentTime, 0.03);
const files = new Map(), ready = new Map();
const fetched = (name) => { if (!files.has(name)) files.set(name, fetch(new URL(`../audio/${name}.mp3`, import.meta.url)).then((response) => { if (!response.ok) throw new Error(name); return response.arrayBuffer(); }).catch((error) => { files.delete(name); throw error; })); return files.get(name); };
export async function load(name) {
  if (ready.has(name)) return ready.get(name);
  const buffer = await audio().decodeAudioData((await fetched(name)).slice(0));
  // Tiap peramban menambah jeda MP3 yang berbeda, jadi awal bunyinya dicari sendiri.
  const data = buffer.getChannelData(0); let peak = 0, at = 0; for (let i = 0; i < data.length; i += 1) peak = Math.max(peak, Math.abs(data[i])); while (at < data.length && Math.abs(data[at]) < peak * 0.01) at += 1;
  buffer.from = Math.max(0, at / buffer.sampleRate - 0.002); ready.set(name, buffer); files.delete(name); return buffer;
}
export const warm = (names) => Promise.allSettled(names.map(load));
function start(buffer, at, { gain = 1, rate = 1, bus = "sfx", length = 0 }) {
  const source = context.createBufferSource(), volume = context.createGain(); source.buffer = buffer; source.playbackRate.value = rate; volume.gain.setValueAtTime(gain, at);
  if (length) { volume.gain.setValueAtTime(gain, at + length); volume.gain.setTargetAtTime(0, at + length, 0.08); }
  source.connect(volume).connect(buses[bus]); source.start(at, buffer.from); if (length) source.stop(at + length + 0.5);
}
function play(name, wait = 0, options = {}) {
  const buffer = ready.get(name), asked = performance.now();
  if (buffer) return start(buffer, audio().currentTime + wait, options);
  // Belum terunduh: bunyikan hanya kalau masih pas dengan kejadiannya.
  load(name).then((late) => { const lag = (performance.now() - asked) / 1000; if (lag < wait + 0.25) start(late, context.currentTime + Math.max(0, wait - lag), options); }).catch(() => {});
}
// Nada diambil dari rekaman yang paling dekat, lalu digeser seperlunya.
export function note(instrument, midi, at, gain = 1, bus = "sfx", length = 0) {
  const near = NOTES[instrument].reduce((best, item) => (Math.abs(item - midi) < Math.abs(best - midi) ? item : best)), buffer = ready.get(instrument + near);
  if (buffer) start(buffer, Math.max(at, context.currentTime), { gain, rate: 2 ** ((midi - near) / 12), bus, length });
}
export const strike = (name, at, gain, bus = "music") => { const buffer = ready.get(name); if (buffer) start(buffer, Math.max(at, context.currentTime), { gain, bus }); };
export const instruments = (names) => names.flatMap((name) => (NOTES[name] || [""]).map((midi) => name + midi));
const chime = (instrument, midi, wait, gain) => { audio(); warm(instruments([instrument])); note(instrument, midi, context.currentTime + wait, gain); };

const last = {};
// Rekaman yang sama tidak diputar dua kali berturut-turut, dan nadanya sedikit bergeser.
function vary(pool, wait = 0, gain = 1, rate = 1) {
  let pick; do pick = 1 + Math.floor(Math.random() * POOLS[pool]); while (pick === last[pool]);
  last[pool] = pick; play(pool + pick, wait, { gain: gain * (0.86 + Math.random() * 0.24), rate: rate * (0.96 + Math.random() * 0.08) });
}
const LADDER = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91];
const CLIMB = [0, 2, 4, 5, 7, 9, 11, 12]; // bel makin tinggi selama jawaban beruntun
const BUZZ = { right: 14, wrong: [35, 50, 35], plank: 8, hit: 30, crit: [20, 30, 45], bite: 90, boom: [40, 40, 130], steam: 25, coin: 10 };
const SOUNDS = {
  tap: () => vary("tap", 0, 0.7),
  right: (combo = 1) => { const rate = 2 ** (CLIMB[Math.min(combo, CLIMB.length) - 1] / 12); play("bell", 0, { gain: 0.75, rate }); play("bell", 0.13, { gain: 0.9, rate: rate * 1.122 }); },
  wrong: () => { vary("thud", 0, 0.45, 0.9); chime("bass", 46, 0, 0.6); chime("bass", 41, 0.17, 0.7); },
  match: () => play("stamp", 0, { gain: 0.8 }),
  finish: () => { play("gliss", 0, { gain: 0.8 }); play("cymbal", 0.55, { gain: 0.35 }); play("desk", 0.6, { gain: 0.6 }); play("belltree", 0.7, { gain: 0.5 }); },
  lose: () => { play("steam", 0, { gain: 0.5, rate: 0.7 }); chime("bass", 45, 0.1, 0.9); chime("bass", 43, 0.4, 0.9); chime("bass", 38, 0.75, 1); },
  prize: () => { vary("coin", 0, 1); vary("coin", 0.09, 0.8, 1.1); play("belltree", 0.12, { gain: 0.7 }); },
  plank: (step = 1) => { vary("plank", 0, 0.9); chime("marimba", LADDER[Math.min(step - 1, LADDER.length - 1)], 0, 0.5); },
  thud: () => vary("thud", 0, 0.9),
  whistle: () => play("whistle", 0, { gain: 1 }),
  fly: () => { play("whistle2", 0, { gain: 0.45, rate: 1.1 }); vary("whoosh", 0.05, 1.2, 0.6); play("steam", 0, { gain: 0.5, rate: 1.2 }); play("gliss", 0.25, { gain: 0.5 }); },
  hit: () => { play("clang", 0, { gain: 0.6 }); play("drum", 0, { gain: 0.8 }); play("crack", 0.02, { gain: 0.5 }); },
  bite: () => { play("growl", 0, { gain: 0.9, rate: 0.85 }); vary("thud", 0.08, 0.8, 0.8); },
  boom: () => { play("bigdrum", 0, { gain: 0.8 }); play("thunder", 0, { gain: 0.8 }); play("cymbal", 0.05, { gain: 0.4 }); play("gliss", 0.5, { gain: 0.7 }); },
  steam: () => { play("steam", 0, { gain: 0.7 }); play("desk", 0.15, { gain: 0.4 }); },
  crit: () => { play("bigdrum", 0, { gain: 0.8 }); play("anvil", 0, { gain: 0.7 }); play("clang", 0.02, { gain: 0.5, rate: 0.8 }); },
  steal: () => { vary("tear", 0, 0.9); play("growl", 0.1, { gain: 0.4, rate: 1.3 }); },
  rescue: () => [72, 76, 79, 84].forEach((midi, i) => chime("harp", midi, i * 0.07, 0.7)),
  coin: () => vary("coin", 0, 0.9),
  star: (step = 1) => { chime("glock", [91, 95, 98][Math.min(2, step - 1)], 0, 0.8); play("stamp", 0, { gain: 0.35, rate: 1.2 }); },
  flap: () => play("flap", 0, { gain: 0.6, rate: 0.96 + Math.random() * 0.08 }),
  grow: () => { [60, 64, 67, 72, 76].forEach((midi, i) => chime("harp", midi, i * 0.12, 0.7)); play("robin", 0.7, { gain: 0.8 }); },
  whoosh: () => vary("whoosh", 0, 0.8),
};
export function sfx(name, detail) {
  if (BUZZ[name] && state.settings.buzz && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(BUZZ[name]);
  if (!state.settings.sound) return;
  try { audio(); SOUNDS[name](detail); } catch { /* Suara hanya pelengkap. */ }
}

// Suasana: ombak, angin, jangkrik, burung, dan deru kereta yang mengikuti lajunya di layar.
const SCENES = [["", 0, "robin"], ["", 0, "robin"], ["sea", 0.8], ["crickets", 0.5, "thrush"], ["wind", 0.4, "robin"], ["desert", 0.8], ["wind", 0.9]];
const running = new Map();
let scene = "", bird = 0, pace = 0;
async function loop(name, gain) {
  let item = running.get(name);
  if (!item) {
    item = { gain: null, want: gain }; running.set(name, item);
    const buffer = await load(name).catch(() => null); if (!buffer || running.get(name) !== item) { if (running.get(name) === item) running.delete(name); return; }
    item.source = context.createBufferSource(); item.gain = context.createGain(); item.gain.gain.value = 0; Object.assign(item.source, { buffer, loop: true, loopStart: 0.12, loopEnd: 0.12 + LOOPS[name] });
    item.source.connect(item.gain).connect(buses.ambience); item.source.start(0, 0.12 + Math.random() * LOOPS[name]);
  }
  item.want = gain; item.gain?.gain.setTargetAtTime(item.want, context.currentTime, 0.25);
}
function fade(name) { const item = running.get(name); if (!item) return; running.delete(name); if (!item.source) return; item.gain.gain.setTargetAtTime(0, context.currentTime, 0.3); item.source.stop(context.currentTime + 2); }
export const ambience = {
  play(mode, level = 0) {
    scene = mode ? [mode, level] : ""; pace = 0; clearTimeout(bird);
    if (!context) return;
    const on = scene && state.settings.sound, [base, volume, call] = SCENES[level] || SCENES[0], want = on ? [base, ...(mode === "map" ? [] : ["rails", "chug"])].filter(Boolean) : [];
    for (const name of [...running.keys()]) if (!want.includes(name)) fade(name);
    buses.ambience.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, 0.3);
    for (const name of want) loop(name, name === base ? volume * (mode === "map" ? 0.6 : 0.3) : 0);
    if (on && call && mode === "map") { const sing = () => { bird = setTimeout(() => { if (!document.hidden) play(call, 0, { gain: 0.5, bus: "ambience", rate: 0.95 + Math.random() * 0.1 }); sing(); }, 9000 + Math.random() * 14000); }; sing(); }
  },
  // Laju kereta 0–1. Berhenti berarti roda diam dan lokomotif hanya mendesis pelan.
  speed(value) {
    if (Math.abs(value - pace) < 0.04 && (value > 0.02 || pace <= 0.02)) return;
    pace = value <= 0.02 ? 0 : value;
    for (const [name, gain, slow, fast] of [["rails", 0.32, 0.75, 1.15], ["chug", 0.32, 0.6, 1.35]]) { const item = running.get(name); if (!item?.gain) continue; const now = context.currentTime; item.gain.gain.setTargetAtTime(gain * Math.sqrt(pace), now, 0.12); item.source.playbackRate.setTargetAtTime(slow + (fast - slow) * Math.min(1, pace), now, 0.2); }
  },
  refresh() { if (scene) this.play(...scene); else this.play(""); },
};
// Berkas diambil saat peramban senggang, lalu dibaca begitu pemain menyentuh layar.
if (state.settings.sound) (window.requestIdleCallback || ((run) => setTimeout(run, 1200)))(() => { for (const name of CORE) if (!ready.has(name)) fetched(name).catch(() => {}); });
function wake() { for (const name of ["pointerdown", "keydown"]) removeEventListener(name, wake, true); audio(); if (state.settings.sound) warm(CORE).then(() => warm(["clang", "drum", "crack", "growl", "desk", "gliss", "belltree", "cymbal", ...instruments(["harp", "glock"])])); ambience.refresh(); }
for (const name of ["pointerdown", "keydown"]) globalThis.addEventListener?.(name, wake, true);

let quiet = 0;
function duck(on) { clearTimeout(quiet); if (!context) return; buses.back.gain.setTargetAtTime(on ? 0.16 : 1, context.currentTime, on ? 0.06 : 0.35); if (on) quiet = setTimeout(() => duck(false), 8000); }

const synth = window.speechSynthesis;
const english = () => (synth ? synth.getVoices().filter((voice) => /^en([-_]|$)/i.test(voice.lang)) : []);
synth?.addEventListener?.("voiceschanged", () => {});
// Kalau daftar suara sudah ada tetapi tidak ada yang berbahasa Inggris, soal audio dilewati.
export const canSpeak = () => Boolean(synth) && (synth.getVoices().length === 0 || english().length > 0);
export const canListen = () => state.settings.listen && canSpeak();
function voice() {
  const list = english(), want = state.settings.accent.toLowerCase();
  const same = list.filter((item) => item.lang.replace("_", "-").toLowerCase() === want);
  const pool = same.length ? same : list;
  return pool.find((item) => /natural|neural|google|siri|premium|enhanced/i.test(item.name)) || pool[0];
}
export function say(text, slow = false) {
  if (!canSpeak()) return Promise.resolve(false);
  synth.cancel();
  return new Promise((done) => {
    const line = new SpeechSynthesisUtterance(text.replace(/___+/g, ","));
    const chosen = voice();
    if (chosen) line.voice = chosen;
    line.lang = chosen?.lang || state.settings.accent;
    line.rate = slow ? 0.6 : state.settings.speed;
    line.onstart = () => { duck(true); };
    line.onend = () => { duck(false); done(true); };
    line.onerror = () => { duck(false); done(false); };
    synth.speak(line);
  });
}
export const hush = () => { duck(false); synth?.cancel(); };

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canRecord = () => Boolean(Recognition) && state.settings.speak;
export const hasRecorder = Boolean(Recognition);
let recorder;
export function listenTo() {
  hush();
  recorder?.abort();
  return new Promise((resolve, reject) => {
    recorder = new Recognition();
    recorder.lang = state.settings.accent; recorder.interimResults = false; recorder.maxAlternatives = 3;
    let heard = null;
    recorder.onresult = (event) => { heard = [...event.results[0]].map((item) => item.transcript); };
    recorder.onerror = (event) => reject(new Error(event.error));
    recorder.onend = () => (heard ? resolve(heard) : reject(new Error("no-speech")));
    recorder.start();
  });
}
export const stopListening = () => recorder?.abort();
// Bagian kata target yang terdengar, dengan urutan bebas.
export function pronunciation(target, heard) {
  const words = normalize(target).split(" ");
  const best = heard.map((text) => {
    const pool = normalize(text).split(" ");
    return words.map((word) => { const at = pool.indexOf(word); if (at < 0) return false; pool.splice(at, 1); return true; });
  }).sort((a, b) => b.filter(Boolean).length - a.filter(Boolean).length)[0];
  return { score: best.filter(Boolean).length / words.length, hits: best, words };
}
