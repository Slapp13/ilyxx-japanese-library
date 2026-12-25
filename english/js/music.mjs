// Musik generatif: nada dan lapisannya berubah mengikuti tempat, combo, dan pertarungan.
import { state } from "./store.mjs";
import { audio, buses, tone, hiss, duck } from "./audio.mjs";

const MAJOR = [0, 2, 4, 7, 9], MINOR = [0, 3, 5, 7, 10];
// Nada dasar, tangga nada, dan akor untuk tiap level.
const PLACES = [
  { root: 60, scale: MAJOR, chords: [0, 5, 7, 5] }, { root: 62, scale: MAJOR, chords: [0, 7, 9, 5] }, { root: 57, scale: MAJOR, chords: [0, 9, 5, 7] }, { root: 58, scale: MINOR, chords: [0, 8, 3, 10] },
  { root: 61, scale: MINOR, chords: [0, 5, 8, 10] }, { root: 55, scale: MINOR, chords: [0, 10, 8, 5] }, { root: 59, scale: MAJOR, chords: [0, 4, 9, 5] },
];
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
let timer = 0, next = 0, step = 0, mode = "", place = PLACES[0], heat = 0, melody = 0;

function beat(at) {
  const bar = Math.floor(step / 16) % 4, sixteenth = step % 16, chord = place.root + place.chords[bar], boss = mode === "boss", dash = mode === "dash", up = mode === "map" ? 0 : heat, pick = (i) => { const n = place.scale.length; return place.root + place.scale[((i % n) + n) % n] + Math.floor(i / n) * 12; };
  if (sixteenth === 0) for (const [i, third] of [0, place.scale === MAJOR && ![9, 4].includes(place.chords[bar]) ? 4 : 3, 7].entries()) tone(hz(chord - 12 + third), at, 2.5, boss ? 0.022 : 0.03, i ? "sine" : "triangle", "music");
  // Bunyi roda di sambungan rel
  if (mode !== "map" && [0, 3, 8, 11].includes(sixteenth)) hiss(at, 0.06, sixteenth % 8 ? 0.05 : 0.09, 900, 500, "music", 1.4);
  if ((mode !== "map" && [0, 6, 8, 14].includes(sixteenth)) || (mode === "map" && sixteenth === 0)) tone(hz(chord - 24 + (sixteenth === 14 ? 7 : 0)), at, 0.32, boss ? 0.16 : 0.11, boss ? "sawtooth" : "triangle", "music");
  if (sixteenth % (dash || up > 2 ? 2 : 4) === 0 && (step * 7) % 5 !== 1) { melody += [1, -1, 2, -2, 1, 0, -1][(step * 13 + bar) % 7]; melody = Math.max(-1, Math.min(8, melody)); tone(hz(pick(melody) + (mode === "map" ? 0 : 12)), at, 0.5, 0.04 + up * 0.004, "sine", "music"); }
  if (up >= 2 || dash || boss) { if (sixteenth % 8 === 0) tone(120, at, 0.16, 0.24, "sine", "music", 44); if (sixteenth % 8 === 4) hiss(at, 0.12, 0.1, 1900, 1300, "music"); }
  if (up >= 4 || dash) { if (sixteenth % 2) hiss(at, 0.03, 0.05, 7500, 7500, "music", 0.6); }
  if (up >= 5 && sixteenth % 4 === 2) tone(hz(pick(melody + 4) + 24), at, 0.35, 0.022, "sine", "music");
  if (boss && [0, 10].includes(sixteenth)) tone(hz(chord - 12 + (sixteenth ? 1 : 0)), at, 0.22, 0.05, "square", "music");
}
function tick() {
  if (!state.settings.music || !mode || document.hidden) return;
  const ctx = audio(); if (ctx.state !== "running") return;
  const quiet = Date.now() < duck.until, volume = (mode === "map" ? 0.42 : 0.5) * (quiet ? 0.12 : 1); buses.music.gain.setTargetAtTime(volume, ctx.currentTime, quiet ? 0.08 : 0.5);
  const length = 60 / (mode === "map" ? 76 : mode === "dash" ? 128 : mode === "boss" ? 118 : 96 + heat * 2) / 4;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.06;
  while (next < ctx.currentTime + 0.28) { beat(next); next += length; step += 1; }
}
let awake = false;
function wake() { awake = true; for (const name of ["pointerdown", "keydown"]) removeEventListener(name, wake, true); run(); }
for (const name of ["pointerdown", "keydown"]) addEventListener(name, wake, true);
function run() { clearInterval(timer); if (!state.settings.music && buses.music) buses.music.gain.setTargetAtTime(0, audio().currentTime, 0.08); if (awake && mode && state.settings.music) { timer = setInterval(tick, 90); tick(); } }
export const music = {
  play(name, level = 0) { if (mode !== name) { step = 0; heat = 0; } mode = name; place = PLACES[level] || PLACES[0]; run(); },
  heat(value) { heat = Math.min(6, value); },
  stop() { mode = ""; clearInterval(timer); if (buses.music) buses.music.gain.setTargetAtTime(0, audio().currentTime, 0.2); },
  refresh: run,
};
