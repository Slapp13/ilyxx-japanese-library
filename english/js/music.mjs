// Musik dimainkan dari rekaman piano, harpa, marimba, glockenspiel, kontrabas, dan perkusi (VSCO 2 CE).
// Motifnya tetap; susunan lapisannya mengikuti tempat, jawaban beruntun, dan pertarungan.
import { state } from "./store.mjs";
import { audio, buses, note, strike, warm, instruments, ambience } from "./audio.mjs";

const MAJOR = [0, 2, 4, 7, 9], MINOR = [0, 3, 5, 7, 10];
// Nada dasar, tangga nada, dan akor untuk tiap level.
const PLACES = [
  { root: 60, scale: MAJOR, chords: [0, 5, 7, 5] }, { root: 62, scale: MAJOR, chords: [0, 7, 9, 5] }, { root: 57, scale: MAJOR, chords: [0, 9, 5, 7] }, { root: 58, scale: MINOR, chords: [0, 8, 3, 10] },
  { root: 61, scale: MINOR, chords: [0, 5, 8, 10] }, { root: 55, scale: MINOR, chords: [0, 10, 8, 5] }, { root: 59, scale: MAJOR, chords: [0, 4, 9, 5] },
];
// Satu baris = satu birama 16 ketukan kecil. Angka = urutan nada di tangga nada, titik = diam.
const line = (text) => text.split(" ").map((item) => (item === "." ? null : Number(item)));
const TUNES = {
  map: ["2 . . . 4 . . . 5 . . 4 . . . .", "3 . . . 2 . . . 0 . . . . . . .", "2 . . . 4 . . . 7 . . 5 . . . .", "4 . . 3 . . 2 . 0 . . . . . . ."],
  ride: ["0 . 2 . 4 . . 2 5 . 4 . 2 . . .", "3 . . 2 0 . . . 2 . 3 . 4 . . .", "0 . 2 . 4 . . 5 7 . 5 . 4 . . .", "5 . 4 . 3 . 2 . 0 . . . . . . ."],
  dash: ["0 . 2 4 . 2 5 . 4 . 2 4 . 2 0 .", "3 . 5 3 . 2 0 . 2 . 3 4 . 2 3 .", "0 . 2 4 . 5 7 . 9 . 7 5 . 4 5 .", "7 . 5 4 . 5 2 . 4 . 3 2 . 0 . ."],
  boss: ["0 . . 0 . . 1 . 0 . . . 3 . 2 .", "0 . . 0 . . 1 . 4 . 3 . 1 . . .", "5 . . 5 . . 4 . 3 . . . 1 . 2 .", "3 . 2 . 1 . 0 . 0 . . . . . . ."],
};
for (const name of Object.keys(TUNES)) TUNES[name] = TUNES[name].map(line);
const LEAD = { map: ["harp", 0, 0.55], ride: ["marimba", 12, 0.5], dash: ["marimba", 12, 0.5], boss: ["piano", 0, 0.5] };
const NEEDS = { map: ["harp", "piano", "bass"], ride: ["marimba", "piano", "bass", "glock", "snare", "shaker", "drum"], dash: ["marimba", "piano", "bass", "glock", "snare", "shaker", "drum"], boss: ["piano", "bass", "timpani", "drum", "snare", "clang", "shaker"] };
const TEMPO = { map: 74, ride: 96, dash: 126, boss: 112 };
let timer = 0, next = 0, step = 0, mode = "", place = PLACES[0], heat = 0;
const loose = (value) => value * (0.84 + Math.random() * 0.24);

function beat(at, sixteenth, bar, length) {
  const chord = place.root + place.chords[bar % 4], n = place.scale.length, pitch = (i) => place.root + place.scale[((i % n) + n) % n] + Math.floor(i / n) * 12;
  const boss = mode === "boss", dash = mode === "dash", map = mode === "map", up = map ? 0 : heat, on = (...list) => list.includes(sixteenth);
  const hit = (instrument, midi, gain, long = 0) => note(instrument, midi, at + Math.random() * 0.008, loose(gain), "music", long);
  // Akor, satu nada demi satu nada
  const third = place.scale === MAJOR && ![9, 4].includes(place.chords[bar % 4]) ? 4 : 3;
  if (sixteenth === 0) [0, 7, 12 + third].forEach((add, i) => note("piano", chord - 12 + add, at + i * (map ? 0.09 : 0.02), loose(boss ? 0.34 : 0.26), "music", length * 14));
  if (!map && !boss && on(6, 11)) [third, 7].forEach((add) => hit("piano", chord + add, 0.14, length * 2));
  if (map ? sixteenth === 0 : boss ? on(0, 3, 6, 8, 11, 14) : on(0, 6, 8, 14)) hit("bass", chord - 12 - (chord > 62 ? 12 : 0) + (sixteenth === 14 ? 7 : 0), boss ? 0.75 : 0.6, length * 5);
  // Melodi diam satu putaran dari empat supaya tidak melelahkan
  const [lead, octave, gain] = LEAD[mode], tune = TUNES[mode][bar % 4][sixteenth], round = Math.floor(bar / 4) % 4;
  if (tune !== null && (round !== 3 || dash || boss)) hit(lead, pitch(tune) + octave, gain);
  if (up >= 5 && tune !== null && sixteenth % 4 === 0) hit("glock", pitch(tune) + 36, 0.16);
  if (up >= 2 || dash || boss) { if (on(0, 8)) strike("drum", at, loose(0.5)); if (on(4, 12)) strike("snare", at, loose(0.35)); }
  if (up >= 4 || dash || boss) { if (sixteenth % 2 === 0) strike("shaker", at, loose(sixteenth % 4 ? 0.35 : 0.2)); }
  if (boss && sixteenth === 0 && bar % 2 === 0) strike("timpani", at, 0.7);
  if (boss && on(12)) strike("clang", at, loose(0.14));
}
function tick() {
  if (!state.settings.music || !mode || document.hidden) return;
  const ctx = audio(); if (ctx.state !== "running") return;
  buses.music.gain.setTargetAtTime(mode === "map" ? 0.55 : 0.6, ctx.currentTime, 0.5);
  const length = 60 / (TEMPO[mode] + (mode === "ride" ? heat * 2 : 0)) / 4;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.06;
  while (next < ctx.currentTime + 0.28) { beat(next, step % 16, Math.floor(step / 16), length); next += length; step += 1; }
}
let awake = false;
function wake() { awake = true; for (const name of ["pointerdown", "keydown"]) removeEventListener(name, wake, true); run(); }
for (const name of ["pointerdown", "keydown"]) addEventListener(name, wake, true);
async function run() {
  clearInterval(timer); timer = 0;
  if (!awake) return;
  if (!state.settings.music || !mode) { if (buses.music) buses.music.gain.setTargetAtTime(0, audio().currentTime, 0.1); return; }
  const asked = mode; await warm(instruments(NEEDS[mode]));
  if (asked !== mode || timer || !state.settings.music) return;
  timer = setInterval(tick, 90); tick();
}
export const music = {
  play(name, level = 0) { const same = mode === name && place === (PLACES[level] || PLACES[0]); if (mode !== name) { step = 0; heat = 0; } mode = name; place = PLACES[level] || PLACES[0]; if (!same || name !== "map") ambience.play(name, level); if (!same || !timer) run(); },
  heat(value) { heat = Math.min(6, value); },
  stop() { mode = ""; ambience.play(""); run(); },
  refresh: run,
};
