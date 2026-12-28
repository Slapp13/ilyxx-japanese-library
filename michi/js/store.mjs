// Kemajuan belajar, disimpan di perangkat ini saja.
import { tokens } from './jp.mjs';

export const KEY = 'ilyxx.michi.v1';
const GAP = [1, 1, 3, 7, 16, 35, 90]; // hari sampai kata ditanyakan lagi, menurut kotak 0-6
export const STEPS = ['kata', 'pola', 'cakap', 'latihan', 'tes'];

const fresh = () => ({
  v: 1, kata: {}, kana: {}, langkah: {}, ujian: {}, hari: {}, akhir: '',
  atur: { furi: 'pintar', romaji: true, spasi: true, laju: 0.9, arah: 'jp', ringkas: false, arti: true },
});
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
function merge(base, saved) {
  const out = { ...base };
  if (isObj(saved)) for (const k of Object.keys(base)) {
    if (!(k in saved) || typeof saved[k] !== typeof base[k] || Array.isArray(saved[k])) continue;
    out[k] = k === 'atur' ? { ...base.atur, ...saved.atur } : saved[k];
  }
  return out;
}
const parse = (t) => { try { return JSON.parse(t); } catch { return null; } };
const read = () => { try { return parse(localStorage.getItem(KEY)); } catch { return null; } };

export let state = merge(fresh(), read());
export let works = true;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); works = true; } catch { works = false; }
}
addEventListener('storage', (e) => { if (e.key === KEY) { state = merge(fresh(), read()); known = null; } });

const p2 = (n) => String(n).padStart(2, '0');
export const today = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/** Nomor hari kalender setempat, supaya "besok" selalu berarti tanggal berikutnya. */
export const dayNo = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

// ---- Kata ----
export const wordId = (no, w) => `${no}.${w}`;
export const box = (id) => state.kata[id]?.[0] ?? -1;
/** Catat hasil satu kata. Benar naik satu kotak, salah kembali ke kotak pertama. */
export function grade(id, ok) {
  const old = box(id);
  const next = ok ? Math.min(GAP.length - 1, old + 1) : 0;
  state.kata[id] = [next, dayNo() + GAP[next]];
  known = null;
}
/** Tandai hafal dengan tangan, atau batalkan. */
export function tandai(id, hafal) { state.kata[id] = hafal ? [3, dayNo() + GAP[3]] : [0, dayNo() + 1]; known = null; save(); }
export const hafal = () => Object.values(state.kata).filter((v) => v[0] >= 3).length;
export const due = (now = dayNo()) => Object.entries(state.kata).filter(([, v]) => v[1] <= now).sort((a, b) => a[1][1] - b[1][1]).map(([id]) => id);
export const nextDue = () => Math.min(...Object.values(state.kata).map((v) => v[1]));

let known = null;
/** Potongan kanji yang bacaannya sudah dihafal, untuk furigana pintar. */
export function knownKanji() {
  if (known) return known;
  known = new Set();
  for (const [id, [b]] of Object.entries(state.kata)) if (b >= 3) for (const t of tokens(id.slice(id.indexOf('.') + 1))) if (t.r) known.add(t.t + t.r);
  return known;
}

// ---- Langkah bab ----
export const step = (no, s) => state.langkah[no]?.[s] || 0;
export function finish(no, s, value = 1) {
  const u = (state.langkah[no] ??= {});
  if (s !== 'tes' || value > (u.tes || 0)) u[s] = value;
  state.akhir = `${no}/${s}`;
  save();
}
export const passed = (no) => step(no, 'tes') >= 80;
export const stepDone = (no, s) => (s === 'tes' ? passed(no) : step(no, s) > 0);
export const countDone = (no) => STEPS.filter((s) => stepDone(no, s)).length;
/** Bab dan langkah berikutnya yang disarankan. */
export function nextUp() {
  const open = Object.keys(state.langkah).map(Number).sort((a, b) => b - a)[0];
  if (!open) return { no: 1, s: 'kata', baru: true };
  for (let no = open; no <= 50; no++) for (const s of STEPS) if (!stepDone(no, s)) return { no, s };
  return null;
}
/** Hitung soal yang dijawab hari ini. */
export function tick(n = 1) { const d = today(); state.hari[d] = (state.hari[d] || 0) + n; }

export function setting(k, v) { state.atur[k] = v; save(); }
export const exportData = () => JSON.stringify(state);
export function importData(text) {
  const d = parse(text);
  if (!isObj(d) || d.v !== 1 || !isObj(d.kata) || !isObj(d.langkah)) throw new Error('Berkas ini bukan cadangan Michi.');
  state = merge(fresh(), d); known = null; save();
}
export function reset() { const { atur } = state; state = fresh(); state.atur = atur; known = null; save(); }
