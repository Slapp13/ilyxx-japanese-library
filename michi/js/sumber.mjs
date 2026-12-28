// Pilihan bahan yang dipakai kartu dan kuis: satu bab, satu tingkat, atau yang jatuh tempo.
import * as store from './store.mjs';
import { esc, pick } from './ui.mjs';
import { unit } from './inti.mjs';
export const babKini = () => Math.max(1, ...Object.keys(store.state.langkah).map(Number));
export const pilihan = (daftar, kini, lain = '') => `<select name="sumber">${lain}<optgroup label="Satu tingkat"><option value="n5"${kini === 'n5' ? ' selected' : ''}>N5, diambil acak</option><option value="n4"${kini === 'n4' ? ' selected' : ''}>N4, diambil acak</option></optgroup><optgroup label="Satu bab">${daftar.map((u) => `<option value="bab-${u.no}"${kini === `bab-${u.no}` ? ' selected' : ''}>${u.no}. ${esc(u.judul)}</option>`).join('')}</optgroup></select>`;
/** Bab-bab untuk satu sumber. Satu tingkat memakai lima bab acak supaya cepat dimuat. */
export async function babDari(s) {
  const m = /^bab-(\d+)$/.exec(s), no = m && +m[1]; if (no >= 1 && no <= 50) return [await unit(no)];
  const awal = { n5: 1, n4: 26 }[s]; if (!awal) return null;
  return Promise.all(pick(Array.from({ length: 25 }, (_, i) => i + awal), 5).map(unit));
}
const KANA_NAMA = { hiragana: 'hiragana', katakana: 'katakana', ulang: 'ulangan' };
export const namaSumber = (s) => (/^bab-/.test(s) ? `bab ${s.slice(4)}` : KANA_NAMA[s] || s.toUpperCase());
