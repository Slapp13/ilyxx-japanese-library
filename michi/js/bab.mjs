// Halaman satu bab: ringkasan, kosakata, tata bahasa, percakapan, latihan, dan tes.
import { kana, plain, romaji } from './jp.mjs';
import * as store from './store.mjs';
import * as soal from './soal.mjs';
import { $, $$, esc, jp, mixed, pattern, icon, speakBtn, canSpeak, shuffle } from './ui.mjs';
import { NAMA, level, unit } from './inti.mjs';
import { kalimat, bertanda } from './kamus.mjs';
const { STEPS } = store;
export const NO_VOICE = 'Soal mendengar disembunyikan karena perangkat ini belum punya suara bahasa Jepang. Tambahkan dari pengaturan text-to-speech perangkatmu.';

const kepala = (u, s) => `<header class="bab-atas"><p class="remah"><a href="#/">Semua bab</a> <span aria-hidden="true">/</span> ${level(u.no)} <span aria-hidden="true">/</span> Bab ${u.no}</p>
  <h1 tabindex="-1">${s ? `<span class="sr">${NAMA[s]}, </span>` : ''}${esc(u.judul)}</h1><p class="bab-sub">${mixed(u.sub)}</p></header>
  <nav class="tab" aria-label="Isi bab ${u.no}"><a href="#/bab/${u.no}"${s ? '' : ' aria-current="page"'}>Ringkasan</a>${STEPS.map((x) => `<a href="#/bab/${u.no}/${x}"${x === s ? ' aria-current="page"' : ''}>${NAMA[x]}${store.stepDone(u.no, x) ? `${icon('cek', 15)}<span class="sr"> selesai</span>` : ''}</a>`).join('')}</nav>`;
export async function langkah(app, no, s, ke) {
  const u = await unit(no);
  app.innerHTML = `${kepala(u, s)}<div class="langkah-isi">${s ? { kata: vocab, pola: grammar, cakap: talk, latihan: practice, tes: exam }[s](u, ke) : ringkas(u)}</div>`;
  const t = $('.tab [aria-current]', app), n = t.parentElement; n.scrollLeft = t.offsetLeft - n.clientWidth / 2 + t.offsetWidth / 2;
  if (s === 'pola') { const p = $('.isi-pola [aria-current]', app), w = p.closest('.isi-pola'); w.scrollLeft = p.offsetLeft - w.offsetLeft - 24; coba(app, u, ke); } if (s === 'kata') pasangKata(app, u);
}
const nextBtn = (no, s) => { const n = STEPS[STEPS.indexOf(s) + 1]; return n ? `<button class="btn utama" type="button" data-selesai="${no}/${s}">Selesai, lanjut ke ${NAMA[n].toLowerCase()}</button>` : ''; };

function ringkas(u) {
  const no = u.no, lanjut = STEPS.find((s) => !store.stepDone(no, s)), best = store.step(no, 'tes'), ket = { kata: `${u.goi.length} kata`, pola: `${u.pola.length} pola`, cakap: 'Percakapan dan bacaan pendek', latihan: 'Soal campuran, yang salah diulang', tes: best ? `Nilai terbaikmu ${best}` : 'Lulus dengan nilai 80' };
  return `<div class="dua"><section><h2>Setelah bab ini kamu bisa</h2><ul class="tujuan">${u.goal.map((g) => `<li>${mixed(g)}</li>`).join('')}</ul>
      <div class="aksi mulai"><a class="btn utama" href="#/bab/${no}/${lanjut || 'kata'}">${lanjut ? `${store.countDone(no) ? 'Lanjut ke' : 'Mulai dari'} ${NAMA[lanjut].toLowerCase()}` : 'Baca ulang'}</a><a class="btn" href="#/kartu/bab-${no}">Kartu</a><a class="btn" href="#/kuis/bab-${no}">Kuis</a></div></section>
    <section><h2>Isi bab</h2><ol class="isi-bab">${STEPS.map((s, i) => `<li><a href="#/bab/${no}/${s}"><span class="no">${store.stepDone(no, s) ? icon('cek', 18) : i + 1}</span><b>${NAMA[s]}</b><span>${ket[s]}</span></a></li>`).join('')}</ol></section></div>
    <section><h2>Pola bab ini</h2><ol class="pola-daftar">${u.pola.map((p, i) => `<li><a href="#/bab/${no}/pola/${i}"><span>${pattern(p.p)}</span><small class="arti">${mixed(p.a)}</small></a></li>`).join('')}</ol></section>
    <nav class="tetangga" aria-label="Bab lain">${no > 1 ? `<a href="#/bab/${no - 1}">${icon('kiri', 18)} Bab ${no - 1}</a>` : '<span></span>'}${no < 50 ? `<a href="#/bab/${no + 1}">Bab ${no + 1} ${icon('kanan', 18)}</a>` : ''}</nav>`;
}
const kanjiBab = (u) => `<section><h2>Kanji bab ini</h2><ul class="kanji">${u.kanji.map((k) => `<li><span class="kanji-besar" lang="ja">${k.c}</span><div><b class="arti">${mixed(k.a)}</b><dl>${k.kun ? `<div><dt>Kun</dt><dd lang="ja">${k.kun.replace(/\//g, '、').replace(/\.([ぁ-ん]+)/g, '<i>$1</i>')}</dd></div>` : ''}${k.on ? `<div><dt>On</dt><dd lang="ja">${k.on.replace(/\//g, '、')}</dd></div>` : ''}</dl>${k.k.length ? `<ul>${k.k.map(([w, a]) => `<li>${jp(w)}<span class="arti">${mixed(a)}</span></li>`).join('')}</ul>` : ''}</div></li>`).join('')}</ul>
    <p class="kecil">Kun adalah bacaan asli Jepang. On adalah bacaan yang berasal dari bahasa Tionghoa, biasanya dipakai saat kanji bergabung. Huruf yang lebih pudar adalah akhiran, ditulis dengan hiragana.</p></section>`;

// ---- Kosakata ----
function vocab(u) {
  const ws = soal.words(u), baru = ws.filter((g) => store.box(g.id) < 0), padat = store.state.atur.ringkas, groups = []; let n = 0;
  for (const g of ws) { if (groups.at(-1)?.[0] !== (g.g || '')) groups.push([g.g || '', []]); groups.at(-1)[1].push(g); }
  const baris = (g) => { const hafal = store.box(g.id) >= 3; n++; return `<li data-id="${esc(g.id)}" data-hafal="${hafal ? 1 : 0}"><div class="kt-kata"><p class="kt-jp">${jp(g.w)}${g.na ? '<span class="na" lang="ja">[な]</span>' : ''}</p>${store.state.atur.romaji ? `<p class="kt-latin">${esc(romaji(g.w).replace(/[\[\]]/g, ''))}</p>` : ''}<p class="kt-arti arti">${mixed(g.a)}</p>${g.n ? `<p class="kt-catatan">${mixed(g.n)}</p>` : ''}</div>
    <div class="kt-contoh">${g.x ? `${kalimat(g.x[0], g.x[2])}<p class="arti">${mixed(g.x[1])}</p>` : ''}</div>
    <div class="kt-alat">${speakBtn(g.w, `Dengarkan ${kana(g.w)}`)}<button class="ikon tandai" type="button" title="Tandai hafal" data-tandai aria-pressed="${hafal}" aria-label="Tandai hafal: ${esc(kana(g.w))}">${icon('cek', 20)}</button></div></li>`; };
  return `<div class="alat"><div class="aksi">${baru.length ? `<a class="btn utama" href="#/bab/${u.no}/kata/hafal">Hafalkan ${Math.min(soal.PER, baru.length)} kata</a>` : ''}<a class="btn" href="#/kartu/bab-${u.no}">Buka kartu</a></div>
      <div class="saring" role="group" aria-label="Saring kata"><button type="button" data-saring="semua" aria-pressed="true">Semua <span>${ws.length}</span></button><button type="button" data-saring="0" aria-pressed="false">Belum <span data-n="0"></span></button><button type="button" data-saring="1" aria-pressed="false">Hafal <span data-n="1"></span></button></div>
      <label class="padat"><input type="checkbox"${padat ? ' checked' : ''}> Tanpa contoh kalimat</label></div>
    <div class="kosakata${padat ? ' ringkas' : ''}">${groups.map(([t, l]) => `<section>${t ? `<h2>${mixed(t)}</h2>` : ''}<ul>${l.map(baris).join('')}</ul></section>`).join('')}</div>
    ${kanjiBab(u)}<div class="aksi akhir">${nextBtn(u.no, 'kata')}</div>`;
}
function pasangKata(app) {
  const li = $$('.kosakata li', app), kot = $('.kosakata', app), pakai = () => { const f = $('[data-saring][aria-pressed="true"]', app).dataset.saring; li.forEach((x) => { x.hidden = f !== 'semua' && x.dataset.hafal !== f; }); $$('section', kot).forEach((s) => { s.hidden = !$('li:not([hidden])', s); }); for (const k of ['0', '1']) $(`[data-n="${k}"]`, app).textContent = li.filter((x) => x.dataset.hafal === k).length; };
  $('.saring', app).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $$('[data-saring]', app).forEach((x) => x.setAttribute('aria-pressed', x === b)); pakai(); };
  $('.padat input', app).onchange = (e) => { store.setting('ringkas', e.target.checked); kot.classList.toggle('ringkas', e.target.checked); };
  kot.addEventListener('click', (e) => { const b = e.target.closest('[data-tandai]'); if (!b) return; const x = b.closest('li'), on = x.dataset.hafal !== '1'; x.dataset.hafal = on ? 1 : 0; b.setAttribute('aria-pressed', on); store.tandai(x.dataset.id, on); dispatchEvent(new Event('hafal')); for (const k of ['0', '1']) $(`[data-n="${k}"]`, app).textContent = li.filter((y) => y.dataset.hafal === k).length; });
  pakai();
}

// ---- Tata bahasa: satu pola satu layar. Garis bawah selalu berarti "ini bunpou-nya", di rumus maupun di contoh ----
const BAGIAN = /(?<![A-Za-z])[NVAXY]\d?(?![A-Za-z])(?:\([^)]*\))?|\([^)]*\)|(?:\[[^\]|]+\|[^\]]+\]|[\u3041-\u3096\u30a1-\u30fa\u30fc\u4e00-\u9fff々])(?:[ 、]?(?:\[[^\]|]+\|[^\]]+\]|[\u3041-\u3096\u30a1-\u30fa\u30fc\u4e00-\u9fff々]))*/g;
export function rumus(p) {
  let o = '', i = 0;
  for (const m of p.matchAll(BAGIAN)) { o += pattern(p.slice(i, m.index)); i = m.index + m[0].length; o += /^[NVAXY]/.test(m[0]) ? `<span class="ganti">${mixed(m[0])}</span>` : m[0][0] === '(' ? mixed(m[0]) : jp(m[0], 'bunpou'); }
  return o + pattern(p.slice(i));
}
const exList = (l) => `<ol class="contoh">${l.map(([a, b, t]) => `<li><div>${/→/.test(a) ? bertanda(a, t) : kalimat(a, '', t)}<p class="arti">${mixed(b)}</p></div>${/→/.test(a) ? '' : speakBtn(a)}</li>`).join('')}</ol>`;
const table = (t) => `<div class="geser" tabindex="0" role="region" aria-label="Tabel"><table><thead><tr>${t[0].map((c) => `<th scope="col">${mixed(c)}</th>`).join('')}</tr></thead><tbody>${t.slice(1).map((r) => `<tr>${r.map((c) => `<td>${mixed(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const satuPola = (p) => `<header class="pola-kepala"><h2 tabindex="-1">${rumus(p.p)}</h2><p>${mixed(p.a)}</p></header><div class="pola-teks">${p.j.map((x) => `<p>${mixed(x)}</p>`).join('')}${(p.tb || []).map(table).join('')}</div><h3 class="judul-contoh">Contoh <small><span class="bunpou">Garis bawah</span> menandai bunpou-nya</small></h3>${exList(p.ex)}${p.aw.length ? `<div class="awas"><h3>Perhatikan</h3>${p.aw.map((x) => `<p>${mixed(x)}</p>`).join('')}</div>` : ''}`;
const layak = (p) => p.ex.filter(([a]) => !/[→…「」]/.test(a) && a.split(' ').length >= 3 && a.split(' ').length <= 8 && !/[。？！].+[。？！]/.test(plain(a)));
function grammar(u, ke) {
  const n = u.pola.length, semua = ke === 'semua', i = Math.max(0, Math.min(n - 1, +ke || 0));
  const daftar = `<nav class="isi-pola" aria-label="Pola bab ini"><ol>${u.pola.map((p, k) => `<li><a href="#/bab/${u.no}/pola/${k}"${!semua && k === i ? ' aria-current="page"' : ''}><b>${k + 1}</b><span>${pattern(p.p)}</span></a></li>`).join('')}</ol><a class="semua" href="#/bab/${u.no}/pola/semua"${semua ? ' aria-current="page"' : ''}>Lihat semua sekaligus</a></nav>`;
  if (semua) return `<div class="pola-tata">${daftar}<div>${u.pola.map((p) => `<article class="pola">${satuPola(p)}</article>`).join('')}<div class="aksi akhir">${nextBtn(u.no, 'pola')}</div></div></div>`;
  const p = u.pola[i];
  return `<div class="pola-tata">${daftar}<div><article class="pola">${satuPola(p)}</article>${layak(p).length ? '<section class="coba" aria-live="polite"></section>' : ''}
    ${/(^|[^A-Za-z])[NVA]\d?([^A-Za-z]|$)/.test(p.p) ? '<p class="kecil kunci-warna"><span class="ganti">N</span> kata benda, <span class="ganti">V</span> kata kerja, dan <span class="ganti">A</span> kata sifat bisa kamu ganti dengan kata lain.</p>' : ''}
    <div class="aksi akhir pindah">${i ? `<a class="btn" href="#/bab/${u.no}/pola/${i - 1}">Sebelumnya</a>` : ''}${i < n - 1 ? `<a class="btn utama" href="#/bab/${u.no}/pola/${i + 1}">Pola berikutnya</a>` : nextBtn(u.no, 'pola')}</div></div></div>`;
}
/** Susun ulang satu contoh dari pola ini. Urutan lain tidak disalahkan, hanya ditunjukkan bentuk di contohnya. */
function coba(app, u, ke) {
  const el = $('.coba', app); if (!el) return; const p = u.pola[Math.max(0, Math.min(u.pola.length - 1, +ke || 0))], l = layak(p), [a, arti] = l[Math.floor(Math.random() * l.length)], kep = shuffle(a.split(' ')); let ambil = [];
  const lukis = (akhir) => { const pas = ambil.map((i) => plain(kep[i])).join('') === plain(a).replace(/ /g, '');
    el.innerHTML = `<h3>Coba susun: ${mixed(arti)}</h3>${akhir ? `<div class="coba-hasil${pas ? ' pas' : ''}"><p><b>${pas ? 'Tepat.' : 'Di contohnya seperti ini:'}</b></p><p class="coba-jp">${jp(a)}${speakBtn(a)}</p></div>` : `<div class="jalur">${ambil.map((i) => `<button type="button" data-l="${i}">${jp(kep[i])}</button>`).join('') || '<span class="kecil">Ketuk potongan di bawah.</span>'}</div><div class="kepingan">${kep.map((t, i) => `<button type="button" data-a="${i}"${ambil.includes(i) ? ' disabled' : ''}>${jp(t)}</button>`).join('')}</div>`}`;
    if (akhir && pas) { store.tick(); store.save(); } };
  el.onclick = (e) => { const b = e.target.closest('button'); if (!b || b.dataset.ucap) return; if (b.dataset.a) ambil.push(+b.dataset.a); else if (b.dataset.l) ambil = ambil.filter((i) => i !== +b.dataset.l); else return; lukis(ambil.length === kep.length); };
  lukis();
}

// ---- Percakapan dan bacaan ----
const quiz = (id, list) => `<div class="tanya-teks" id="${id}">${list.map((q, i) => { const o = q.o.map((x, k) => [x, k]).sort((a, b) => ((a[1] * 7 + i * 5 + q.q.length) % 3) - ((b[1] * 7 + i * 5 + q.q.length) % 3)); return `<fieldset data-tanya><legend>${mixed(q.q)}</legend>${o.map(([x, k]) => `<button type="button" data-jawab="${k === 0 ? 1 : 0}">${mixed(x)}</button>`).join('')}<p class="bukti" hidden>Di teks: ${mixed(q.why)}</p></fieldset>`; }).join('')}</div>`;
const putar = (id) => (canSpeak() ? `<button class="btn kecil-btn" type="button" data-putar-semua="${id}">${icon('putar', 18)} <span>Putar semua</span></button>` : '');
function talk(u) {
  return `<section class="naskah" id="cakap"><header><div><h2>Percakapan</h2><p>${mixed(u.adegan)}</p></div>${putar('cakap')}</header>
      <ol class="baris">${u.d.map((d) => `<li><b class="siapa">${mixed(d[3] || d[0])}</b><div>${kalimat(d[1])}<p class="arti">${mixed(d[2])}</p></div>${speakBtn(d[1], 'Dengarkan baris ini', d[0])}</li>`).join('')}</ol></section>
    <section><h2>Sudah mengerti percakapannya?</h2>${quiz('q-cakap', u.q)}</section>
    <section class="naskah" id="baca"><header><div><h2>Bacaan</h2><p>${mixed(u.baca)}</p></div>${putar('baca')}</header><ol class="baris polos">${u.b.map((d) => `<li><div>${kalimat(d[0])}<p class="arti">${mixed(d[1])}</p></div>${speakBtn(d[0], 'Dengarkan kalimat ini')}</li>`).join('')}</ol></section>
    <section><h2>Pertanyaan bacaan</h2>${quiz('q-baca', u.bq)}</section><div class="aksi akhir">${nextBtn(u.no, 'cakap')}</div>`;
}

function practice(u) {
  const d = Object.entries(soal.DRILLS).filter(([, x]) => (!x.dari || u.no >= x.dari) && (!x.perluSuara || canSpeak()));
  return `<section class="ajakan"><h2>Latihan campuran</h2><p>Semua jenis soal bab ini. Yang salah muncul lagi di akhir sampai benar.</p><a class="btn utama" href="#/bab/${u.no}/latihan/campur">Mulai latihan</a></section>
    <section><h2>Latih satu hal saja</h2><ul class="pilihan">${d.map(([k, x]) => `<li><a href="#/bab/${u.no}/latihan/${k}"><b>${x.nama}</b><small>${x.ket}</small>${icon('kanan', 20)}</a></li>`).join('')}</ul></section>${canSpeak() ? '' : `<p class="kecil">${NO_VOICE}</p>`}`;
}
function exam(u) {
  const best = store.step(u.no, 'tes'), n = soal.test(u).length;
  return `<section class="ajakan"><h2>Tes bab ${u.no}</h2><p>${n} soal seperti di JLPT: huruf dan kosakata, tata bahasa, ${canSpeak() ? 'membaca, dan mendengarkan' : 'dan membaca'}. Jawabannya baru diperlihatkan di akhir. Dengan nilai 80 kamu lulus.</p>${best ? `<p>Nilai terbaikmu <b>${best}</b>${best >= 80 ? ', sudah lulus' : ''}.</p>` : ''}<a class="btn utama" href="#/bab/${u.no}/tes/mulai">${best ? 'Ulangi tes' : 'Mulai tes'}</a></section>`;
}
