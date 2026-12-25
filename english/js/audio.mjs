import { state } from "./store.mjs";
import { normalize } from "./util.mjs";

// Efek suara dan musik dibuat langsung dengan Web Audio, tanpa berkas rekaman.
let context, noiseBuffer;
export const buses = {};
export function audio() {
  if (!context) {
    context = new (window.AudioContext || window.webkitAudioContext)();
    const limit = context.createDynamicsCompressor(); limit.connect(context.destination);
    for (const [name, volume] of [["sfx", 1], ["music", 0]]) { buses[name] = context.createGain(); buses[name].gain.value = volume; buses[name].connect(limit); }
    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate); const data = noiseBuffer.getChannelData(0); for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    document.addEventListener("visibilitychange", () => { if (document.hidden) context.suspend(); else context.resume(); });
  }
  if (context.state === "suspended" && !document.hidden) context.resume();
  return context;
}
export function tone(frequency, at, length, volume = 0.12, type = "sine", bus = "sfx", slide = 0) {
  const osc = context.createOscillator(), gain = context.createGain();
  osc.type = type; osc.frequency.setValueAtTime(frequency, at); if (slide) osc.frequency.exponentialRampToValueAtTime(slide, at + length);
  gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(volume, at + 0.012); gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(buses[bus]); osc.start(at); osc.stop(at + length + 0.02);
}
export function hiss(at, length, volume, from, to = from, bus = "sfx", q = 0.8) {
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
  source.buffer = noiseBuffer; source.loop = true; filter.type = "bandpass"; filter.Q.value = q; filter.frequency.setValueAtTime(from, at); filter.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(volume, at + length * 0.2); gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(gain).connect(buses[bus]); source.start(at, Math.random() * 0.5); source.stop(at + length + 0.02);
}
const LADDER = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637, 3136];
const SOUNDS = {
  tap: (t) => tone(520, t, 0.05, 0.05, "triangle"),
  right: (t) => { tone(659, t, 0.14); tone(988, t + 0.09, 0.26); },
  wrong: (t) => { tone(233, t, 0.18, 0.1, "triangle"); tone(185, t + 0.12, 0.28, 0.1, "triangle"); },
  match: (t) => tone(784, t, 0.12, 0.09),
  finish: (t) => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.11, i === 4 ? 0.7 : 0.2, 0.1)); },
  prize: (t) => { tone(784, t, 0.12); tone(1175, t + 0.1, 0.35); },
  plank: (t, step = 1) => { tone(LADDER[Math.min(step - 1, LADDER.length - 1)], t, 0.22, 0.07); tone(190, t, 0.07, 0.12, "triangle", "sfx", 90); },
  thud: (t) => { tone(150, t, 0.16, 0.14, "triangle", "sfx", 60); hiss(t, 0.09, 0.05, 500, 200); },
  whistle: (t) => { for (const f of [622, 784, 932]) { tone(f, t, 0.16, 0.035, "sawtooth"); tone(f, t + 0.22, 0.6, 0.035, "sawtooth"); } hiss(t, 0.8, 0.03, 2600, 1800); },
  fly: (t) => { hiss(t, 1.3, 0.14, 300, 3400); [523, 784, 1047, 1568].forEach((f, i) => tone(f, t + i * 0.09, 0.5, 0.05)); },
  hit: (t) => { tone(320, t, 0.3, 0.16, "square", "sfx", 70); hiss(t, 0.25, 0.12, 1400, 200); },
  bite: (t) => { tone(95, t, 0.6, 0.22, "sawtooth", "sfx", 42); hiss(t, 0.5, 0.1, 260, 90); },
  boom: (t) => { tone(130, t, 0.9, 0.24, "sine", "sfx", 32); hiss(t, 1, 0.2, 1800, 120); [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, t + 0.25 + i * 0.08, 0.7, 0.06)); },
  steam: (t) => { hiss(t, 0.5, 0.10, 900, 5200); tone(1320, t + 0.1, 0.4, 0.05, "triangle"); },
  crit: (t) => { tone(196, t, 0.26, 0.2, "square", "sfx", 60); hiss(t, 0.22, 0.16, 3200, 400); tone(1568, t + 0.05, 0.35, 0.07); },
  steal: (t) => { tone(520, t, 0.5, 0.09, "sawtooth", "sfx", 70); hiss(t, 0.4, 0.06, 1200, 150); },
  rescue: (t) => { [659, 880, 1319].forEach((f, i) => tone(f, t + i * 0.07, 0.3, 0.06)); },
  coin: (t) => { tone(1047, t, 0.07, 0.08, "triangle"); tone(1568, t + 0.06, 0.28, 0.08, "triangle"); },
  star: (t, step = 1) => { tone([784, 988, 1319][Math.min(2, step - 1)], t, 0.5, 0.1); tone([784, 988, 1319][Math.min(2, step - 1)] * 2, t + 0.04, 0.4, 0.04); },
  flap: (t) => { for (let i = 0; i < 7; i += 1) hiss(t + i * 0.035, 0.022, 0.05, 2600, 1700, "sfx", 2); },
  grow: (t) => { [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.13, 0.4, 0.05, "triangle")); },
  whoosh: (t) => hiss(t, 0.45, 0.07, 500, 1700),
};
export function sfx(name, detail) {
  if (!state.settings.sound) return;
  try { const ctx = audio(); SOUNDS[name](ctx.currentTime + 0.005, detail); } catch { /* Suara hanya pelengkap. */ }
}
export const duck = { until: 0 };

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
    line.onstart = () => { duck.until = Date.now() + 6000; };
    line.onend = () => { duck.until = 0; done(true); };
    line.onerror = () => { duck.until = 0; done(false); };
    synth.speak(line);
  });
}
export const hush = () => { duck.until = 0; synth?.cancel(); };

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
