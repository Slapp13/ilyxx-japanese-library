import { state } from "./store.mjs";
import { normalize } from "./util.mjs";

// Efek suara dibuat langsung dengan Web Audio, tanpa berkas rekaman.
let context;
function tone(frequency, start, length, volume = 0.12, type = "sine") {
  const osc = context.createOscillator(), gain = context.createGain();
  const at = context.currentTime + start;
  osc.type = type; osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(context.destination);
  osc.start(at); osc.stop(at + length + 0.02);
}
const SOUNDS = {
  tap: [[520, 0, 0.05, 0.05, "triangle"]],
  right: [[659, 0, 0.14], [988, 0.09, 0.26]],
  wrong: [[233, 0, 0.18, 0.1, "triangle"], [185, 0.12, 0.28, 0.1, "triangle"]],
  match: [[784, 0, 0.12, 0.09]],
  finish: [[523, 0, 0.18], [659, 0.12, 0.18], [784, 0.24, 0.18], [1047, 0.36, 0.5]],
  prize: [[784, 0, 0.12], [1175, 0.1, 0.35]],
};
export function sfx(name) {
  if (!state.settings.sound) return;
  try {
    context ||= new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === "suspended") context.resume();
    SOUNDS[name].forEach((args) => tone(...args));
  } catch { /* Suara hanya pelengkap. */ }
}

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
    line.onend = () => done(true);
    line.onerror = () => done(false);
    synth.speak(line);
  });
}
export const hush = () => synth?.cancel();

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
