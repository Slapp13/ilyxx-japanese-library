// Kuis: pilih bahan, jenis, dan banyaknya soal, lalu kerjakan.
import * as soal from './soal.mjs';
import { $, shuffle, pick } from './ui.mjs';
import { KANJI, plain } from './jp.mjs';
import { go, btn } from './inti.mjs';
import { pilihan, babDari, babKini, namaSumber } from './sumber.mjs';

const JENIS = { kata: ['Kosakata', 'Arti, bahasa Jepangnya, dan cara baca kanji'], kalimat: ['Tata bahasa', 'Lengkapi kalimat dengan bentuk yang tepat'], campur: ['Campuran', 'Kosakata dan tata bahasa'] };
const satu = (nama, kini, l) => `<div class="pilih-satu${l[0][2] ? ' tegak' : ''}">${l.map(([v, t, k]) => `<label><input type="radio" name="${nama}" value="${v}"${v === kini ? ' checked' : ''}><span>${t}${k ? `<small>${k}</small>` : ''}</span></label>`).join('')}</div>`;
export function pilihKuis(app, daftar, s) {
  app.innerHTML = `<header class="kepala"><h1 tabindex="-1">Kuis</h1><p>Jawabannya langsung diperiksa. Soal yang salah ditanyakan lagi di akhir.</p></header>
    <form class="atur"><fieldset><legend>Bahan</legend><label class="pilih-bab"><span class="sr">Bahan kuis</span>${pilihan(daftar, s || `bab-${babKini()}`)}</label></fieldset>
    <fieldset><legend>Jenis soal</legend>${satu('jenis', 'campur', Object.entries(JENIS).map(([k, [n, d]]) => [k, n, d]))}</fieldset>
    <fieldset><legend>Banyaknya</legend>${satu('n', '10', [['10', '10 soal'], ['20', '20 soal']])}</fieldset>
    <div class="aksi"><button class="btn utama besar">Mulai kuis</button></div></form>`;
  $('form', app).onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); go(`#/kuis/${f.get('sumber')}/${f.get('jenis')}/${f.get('n')}`); };
}
export async function kuis(s, jenis, n) {
  const us = await babDari(s); if (!us || !JENIS[jenis]) { go('#/kuis'); throw new Error('Kuis tidak dikenal'); }
  const ws = us.flatMap(soal.words), kata = (k) => pick(ws, k).map((g, i) => (i % 3 === 2 && KANJI.test(plain(g.w)) && !/[～…。]/.test(g.w) ? soal.Q.baca(g, ws) : i % 3 === 1 ? soal.Q.jepang(g, ws) : soal.Q.arti(g, ws)));
  const kalimat = (k) => pick(us.flatMap((u) => [...u.g, ...u.t]), k).map((g) => soal.written(g)), k = jenis === 'kata' ? 0 : jenis === 'kalimat' ? n : n / 2, isi = kalimat(k);
  return { judul: `Kuis ${namaSumber(s)}`, soal: shuffle([...isi, ...(jenis === 'kalimat' ? [] : kata(n - isi.length))]), keluar: () => go(`#/kuis/${s}`), kepala: (r) => (r.score === 100 ? 'Sempurna' : 'Kuis selesai'), akhir: () => `<button class="btn utama" type="button" data-lagi>Kuis lagi</button>${btn(`#/kuis/${s}`, 'Ganti pilihan')}` };
}
