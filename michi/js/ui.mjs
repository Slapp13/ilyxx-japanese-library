// Bagian kecil yang dipakai di semua halaman: furigana, ikon, dan suara.
import { tokens, plain, kana, KANJI } from './jp.mjs';
import { state, knownKanji } from './store.mjs';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const pick = (a, n) => shuffle(a).slice(0, n);
export const num = (n) => n.toLocaleString('id-ID');

const bold = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const ruby = (t) => `<ruby${state.atur.furi === 'pintar' && knownKanji().has(t.t + t.r) ? ' class="hafal"' : ''}>${esc(t.t)}<rp>(</rp><rt>${esc(t.r)}</rt><rp>)</rp></ruby>`;

/** Kalimat Jepang dengan furigana. */
export function jp(s, cls = '') {
  const html = bold(tokens(s).map((t) => (t.r ? ruby(t) : esc(t.t))).join(''));
  return `<span lang="ja"${cls ? ` class="${cls}"` : ''}>${state.atur.spasi ? html : html.replace(/ (?![^<]*>)/g, '')}</span>`;
}
/** Teks Indonesia yang memuat potongan Jepang. */
export function mixed(s) {
  const JA = /[～〜]?[\u3001-\u30ff\u4e00-\u9fff々…！？～]+(?:[ ][\u3041-\u30ff\u4e00-\u9fff]+)*/g;
  return bold(tokens(s).map((t) => (t.r ? `<span lang="ja">${ruby(t)}</span>` : esc(t.t).replace(JA, (m) => `<span lang="ja">${m}</span>`))).join(''));
}
/** Pola tata bahasa: huruf V, N, A tetap huruf biasa, sisanya Jepang. */
export const pattern = (s) => mixed(s);

const P = {
  putar: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  tutup: '<path d="m6 6 12 12M18 6 6 18"/>', kiri: '<path d="m14 6-6 6 6 6"/>', kanan: '<path d="m10 6 6 6-6 6"/>',
  cari: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  atur: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  bab: '<path d="M12 6.5C9.5 5 6.5 4.7 4 5.200v13c2.5-.5 5.5-.2 8 1.3 2.5-1.5 5.5-1.8 8-1.300v-13c-2.5-.5-5.5-.2-8 1.300zM12 6.500v13"/>',
  ulang: '<path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5"/>',
  tabel: '<path d="M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14"/>',
  cek: '<path d="m5 12.5 4.5 4.500L19 7.5"/>', hapus: '<path d="M9 5h11v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/>', berhenti: '<path d="M7 7h10v10H7z" fill="currentColor"/>',
};
export const icon = (n, size = 24) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

export const speakBtn = (text, label = 'Dengarkan', who = '') => (canSpeak() ? `<button class="ikon suara" type="button" data-ucap="${esc(text)}"${who ? ` data-siapa="${esc(who)}"` : ''} aria-label="${label}">${icon('putar')}</button>` : '');

// ---- Suara: memakai suara Jepang bawaan perangkat ----
const synth = globalThis.speechSynthesis;
let voices = [], loaded = false;
const loadVoices = () => { const v = synth?.getVoices() || []; if (v.length) { loaded = true; voices = v.filter((x) => /^ja/i.test(x.lang)).sort((a, b) => /natural|neural|google|online/i.test(b.name) - /natural|neural|google|online/i.test(a.name)); } };
if (synth) { loadVoices(); synth.addEventListener?.('voiceschanged', loadVoices); }
/** Sebagian HP Android baru memberi daftar suara setelah dipakai, jadi daftar kosong dianggap bisa. */
export const canSpeak = () => Boolean(synth) && (!loaded || voices.length > 0);
export const voiceName = () => voices[0]?.name || '';

const PITCH = { ディマス: 0.8, リン: 1.25, 森: 1.12, 青木: 0.68, 水野: 0.98 };
let run = 0;
export function stop() { run++; synth?.cancel(); $$('.sedang').forEach((e) => e.classList.remove('sedang')); }
/** Teks yang dibacakan: kanji supaya nadanya wajar, kana kalau katanya satu kanji saja. */
function speech(s) {
  const p = plain(s).replace(/[\[\]～〜…]/g, '').replace(/ /g, '');
  return p.length <= 2 && KANJI.test(p) && !/[ぁ-ん]/.test(p) ? kana(s).replace(/[～…]/g, '') : p;
}
export function speak(text, { who = '', rate } = {}) {
  if (!canSpeak()) return Promise.resolve();
  synth.cancel();
  const u = new SpeechSynthesisUtterance(speech(text));
  u.lang = 'ja-JP';
  if (voices[0]) u.voice = voices[0];
  u.rate = rate || state.atur.laju;
  u.pitch = PITCH[who] || (who ? 0.9 : 1);
  return new Promise((done) => {
    const t = setTimeout(done, 2500 + u.text.length * 420);
    u.onend = u.onerror = () => { clearTimeout(t); done(); };
    synth.speak(u);
  });
}
/** Putar beberapa baris berurutan. onLine dipanggil dengan nomor baris yang sedang dibaca. */
export async function speakAll(lines, onLine) {
  stop();
  const me = run;
  for (let i = 0; i < lines.length; i++) {
    if (me !== run) return false;
    onLine?.(i);
    await speak(lines[i].text, { who: lines[i].who });
    if (me !== run) return false;
    await new Promise((r) => setTimeout(r, 260));
  }
  onLine?.(-1);
  return true;
}
