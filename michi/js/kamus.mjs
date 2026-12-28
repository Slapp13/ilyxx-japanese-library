// Ketuk satu kata di dalam kalimat untuk melihat cara baca dan artinya.
import { plain, kana, KANJI } from './jp.mjs';
import { jp, mixed, speakBtn, esc } from './ui.mjs';
import { json } from './inti.mjs';
import { state } from './store.mjs';

/** Satu potong tulisan yang mulai di posisi `dari`, bagian bunpou-nya dibungkus supaya bisa digarisi. */
function potong(s, dari, t) {
  let o = '', i = 0;
  for (let k = 0; k < t.length; k += 2) { const a = Math.max(i, t[k] - dari), b = Math.min(s.length, t[k + 1] - dari); if (b <= a) continue; o += (a > i ? jp(s.slice(i, a)) : '') + jp(s.slice(a, b), 'bunpou'); i = b; }
  return o + (i < s.length ? jp(s.slice(i)) : '');
}
/** Kalimat yang tiap katanya bisa diketuk. t: batas bagian bunpou, [awal, akhir, ...]. */
export function kalimat(s, sorot = '', t = []) {
  let p = 0;
  return `<span class="kalimat" lang="ja">${s.split(' ').map((x, i) => {
    const sela = i ? `<i${t.some((a, k) => !(k % 2) && a < p && t[k + 1] > p + 1) ? ' class="bunpou"' : ''}>${state.atur.spasi ? ' ' : ''}</i>` : ''; if (i) p++;
    return sela + x.split(/(?<=[。、！？」])(?=[^。、！？」])/).map((w) => { const h = `<span class="k${sorot && w.includes(sorot) ? ' sorot' : ''}" data-k="${esc(w)}">${potong(w, p, t)}</span>`; p += w.length; return h; }).join('');
  }).join('')}</span>`;
}
/** Seperti kalimat(), untuk perubahan bentuk seperti 食べます → 食べて yang tidak perlu diketuk. */
export const bertanda = (s, t = []) => potong(s, 0, t);

const BUANG = /[「」『』、。？！?!～〜…\[\]・\s]/g, AKHIR = /(からは|までに|には|では|とは|へは|にも|でも|から|まで|より|です|でした|だった|じゃ|は|が|を|に|で|へ|と|も|の|か|や|ね|よ|な|だ)$/;
// Kata bantu dan nama tokoh yang tidak punya baris sendiri di daftar kosakata.
const KECIL = { ください: 'tolong, silakan', ございます: 'ada (sangat sopan)', とき: 'ketika, waktu', ほう: 'yang lebih (dalam perbandingan)', ため: 'demi, karena', よう: 'seperti, supaya', つもり: 'berniat', はず: 'seharusnya', とおり: 'sesuai, seperti', ばかり: 'baru saja', いう: 'bernama, disebut', いただけませんか: 'bolehkah saya minta tolong', ありがとう: 'terima kasih', よかった: 'syukurlah, bagus', いけません: 'tidak boleh', しれません: 'かもしれません berarti mungkin', リン: 'Lin, nama orang', ディマス: 'Dimas, nama orang', コタロウ: 'Kotaro, nama kucing', 森: 'Mori, nama keluarga', 水野: 'Mizuno, nama keluarga', 青木: 'Aoki, nama keluarga', 長野: 'Nagano, nama daerah' };
let daftar = null;
export const siapkan = (kata) => { daftar = kata.map(([no, w, a]) => { const t = plain(w).replace(BUANG, ''), k = /^[\u4e00-\u9fff々]+/.exec(t)?.[0] || ''; return { no, w, a, t, k, ubah: /ます$/.test(t) || (/い$/.test(t) && k && k.length < t.length) }; }).filter((x) => x.t); };
/** Cari arti satu potongan. Bisa lebih dari satu kalau bentuknya sama. */
export function cari(raw) {
  const baca = /^[^\[]{0,2}\[([^|\]]+)\|([^\]]+)\]/.exec(raw), r = temukan(raw), cocok = baca ? r.filter((d) => { const m = /\[([^|\]]+)\|([^\]]+)\]/.exec(d.w); return !m || m[1] !== baca[1] || m[2] === baca[2]; }) : r;
  return cocok.length ? cocok : r;
}
function temukan(raw) {
  const t = plain(raw).replace(BUANG, ''), pas = (x) => daftar.filter((d) => d.t === x);
  for (let x = t, n = 0; x && n < 4; n++) { const r = pas(x); if (r.length) return rapikan(r); const y = x.replace(AKHIR, ''); if (y === x) break; x = y; }
  for (let x = t.replace(/(さん|君|先生)(?=$|は|が|を|に|で|へ|と|も|の|か|から|まで|です)/, ''), n = 0; x && n < 4; n++) { if (KECIL[x]) return [{ w: x === '森' ? '[森|もり]' : x === '水野' ? '[水野|みずの]' : x === '青木' ? '[青木|あおき]' : x === '長野' ? '[長野|ながの]' : x, a: KECIL[x] }]; const y = x.replace(AKHIR, ''); if (y === x) break; x = y; }
  if (/^い(る|た|て|ない|ません|ました|なかった)/.test(t)) return pas('います');
  if (/^(し(た|て|ま|な|よう|$)|する|すれ)/.test(t)) return pas('します').slice(0, 1);
  if (!KANJI.test(t[0] || '')) { const v = daftar.filter((d) => !d.k && /ます$/.test(d.t) && d.t.length > 3 && t.startsWith(d.t.slice(0, -2)) && /^(ま|な|た|て|ち|る|れ|ら)/.test(t.slice(d.t.length - 2))); return rapikan(v.sort((a, b) => b.t.length - a.t.length).slice(0, 1)); }
  const bagian = /^[^\[]{0,2}\[([^|\]]+)\|/.exec(raw)?.[1] || ''; let best = 0, r = [];
  for (const d of daftar) {
    if (!d.k || !t.startsWith(d.k)) continue; const next = t[d.k.length] || '';
    if (d.ubah && (!next || KANJI.test(next) || /[ァ-ヶ]/.test(next))) continue;
    if (!d.ubah && !t.startsWith(d.t)) continue; if (d.k.length < bagian.length && t.startsWith(bagian)) continue; // jangan memotong nama atau kata majemuk
    let L = 0; while (L < d.t.length && d.t[L] === t[L]) L++; if (L > best) { best = L; r = [d]; } else if (L === best) r.push(d);
  }
  return rapikan(r);
}
const rapikan = (r) => { const m = new Map(); for (const d of r) if (!m.has(d.a)) m.set(d.a, d); return [...m.values()].slice(0, 4); };

let kotak = null, asal = null;
export function tutup() { asal?.classList.remove('buka'); asal = null; if (kotak) kotak.hidden = true; }
async function buka(el) {
  if (asal === el) return tutup(); tutup(); asal = el; el.classList.add('buka');
  if (!daftar) siapkan((await json('kamus')).kata); if (asal !== el) return;
  if (!kotak) { kotak = document.createElement('div'); kotak.className = 'arti-kata'; kotak.setAttribute('role', 'status'); document.body.append(kotak); }
  const raw = el.dataset.k, r = cari(raw), baca = kana(raw).replace(BUANG, '');
  kotak.innerHTML = r.length ? r.map((d) => `<div><p class="ak-kata">${jp(d.w)}${speakBtn(d.w)}</p><p>${mixed(d.a)}</p>${d.no ? `<a href="#/bab/${d.no}/kata">Bab ${d.no}</a>` : ''}</div>`).join('') : `<div><p class="ak-kata"><span lang="ja">${esc(baca)}</span>${speakBtn(raw)}</p><p>Tidak ada di daftar kosakata. Mungkin nama orang, tempat, atau partikel.</p></div>`;
  kotak.hidden = false; const q = el.getBoundingClientRect(), w = kotak.offsetWidth, h = kotak.offsetHeight, atas = q.bottom + h + 16 > innerHeight - 70 && q.top - h > 70;
  kotak.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, q.left)) + scrollX}px`; kotak.style.top = `${(atas ? q.top - h - 8 : q.bottom + 8) + scrollY}px`;
}
document.addEventListener('click', (e) => { const k = e.target.closest('.k'); if (k) buka(k); else if (!e.target.closest('.arti-kata') || e.target.closest('a')) tutup(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); });
addEventListener('hashchange', tutup);
