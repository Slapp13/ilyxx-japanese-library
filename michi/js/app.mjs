// Michi: rute halaman, kana, tabel, pencarian, dan pengaturan.
import { plain, kana, romaji, toHira, ime } from './jp.mjs';
import * as store from './store.mjs';
import { $, $$, esc, jp, mixed, pattern, icon, speakBtn, canSpeak, voiceName, speak, speakAll, stop, shuffle } from './ui.mjs';
import * as soal from './soal.mjs';
import { KANA, TWINS, findGroup, drill, sound } from './kana.mjs';
import { start } from './sesi.mjs';
import { TABLES } from './tabel.mjs';
import { json, unit, go, btn, gagal } from './inti.mjs';
import { beranda } from './beranda.mjs';
import { langkah, NO_VOICE } from './bab.mjs';
import { samping } from './samping.mjs';
import { muat, masuk, garisTab, pilihNav, lebur } from './gerak.mjs';

const app = $('#isi');
const { STEPS } = store;
let daftar = [];

// ---- Kana ----
function kanaHome() {
  const chart = (set) => { const k = KANA[set]; return `<section><h2>${k.nama}</h2><p>${k.ket}</p><ol class="kana-grup">${k.grup.map((g) => { const c = g.huruf.filter((x) => !/^[っッー]$/.test(x)), ok = c.filter((x) => (store.state.kana[x] || 0) >= 2).length; return `<li><a href="#/kana/${set}/${g.id}"><span lang="ja">${g.huruf.slice(0, 5).join(' ')}</span><b>${g.nama}</b><small>${c.length ? (ok ? `${ok} dari ${c.length} huruf hafal` : `${c.length} huruf`) : 'aturan baca'}</small></a></li>`; }).join('')}</ol></section>`; };
  app.innerHTML = `<header class="kepala"><h1 tabindex="-1">Huruf kana</h1><p>Pelajari satu baris, latih, lalu lanjut. Kalau sehari dua atau tiga baris, hiragana selesai dalam seminggu.</p></header>${chart('hiragana')}${chart('katakana')}
    <section><h2>Huruf yang sering tertukar</h2><ul class="kembar">${TWINS.map(([a, b]) => `<li><span lang="ja">${a}</span><p>${mixed(b)}</p></li>`).join('')}</ul></section>`;
}
function kanaGroup(set, id) {
  const list = KANA[set].grup, g = findGroup(set, id); if (!g) return go('#/kana');
  const i = list.indexOf(g), next = list[i + 1];
  app.innerHTML = `<header class="kepala"><a class="kembali" href="#/kana">${icon('kiri', 20)} Semua huruf</a><h1 tabindex="-1">${KANA[set].nama}: ${mixed(g.nama)}</h1>${g.tip ? `<p>${mixed(g.tip)}</p>` : ''}</header>
    <ul class="huruf">${g.huruf.map((c) => `<li><button type="button" class="masu"${/^[っッー]$/.test(c) ? ' disabled' : ` data-ucap="${c}"`}><span lang="ja">${c}</span></button><small>${sound(c)}</small></li>`).join('')}</ul>
    <h2>Kata yang sudah bisa kamu baca</h2><ul class="petak">${g.kata.map(([w, a]) => `<li>${jp(w)}<small>${esc(romaji(w))}, ${mixed(a)}</small>${speakBtn(w)}</li>`).join('')}</ul>
    <div class="aksi akhir"><a class="btn utama" href="#/kana/${set}/${id}/latih">Latih baris ini</a>${next ? `<a class="btn" href="#/kana/${set}/${next.id}">Baris berikutnya</a>` : set === 'hiragana' ? '<a class="btn" href="#/kana/katakana/A">Lanjut ke katakana</a>' : '<a class="btn" href="#/bab/1">Buka bab 1</a>'}</div>`;
}

// ---- Tabel, pencarian, pengaturan ----
function tables(id) {
  const t = TABLES.find((x) => x[0] === id) || TABLES[0];
  app.innerHTML = `<header class="kepala"><a class="kembali" href="#/cari">${icon('kiri', 20)} Cari dan tabel</a><h1 tabindex="-1">${t[1]}</h1></header><nav class="tab" aria-label="Pilih tabel">${TABLES.map((x) => `<a href="#/tabel/${x[0]}"${x === t ? ' aria-current="page"' : ''}>${x[1]}</a>`).join('')}</nav><section class="tabel">${t[2]()}</section>`;
  $('.tab [aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });
}
async function search() {
  app.innerHTML = `<header class="kepala"><h1 tabindex="-1">Cari</h1></header><label class="cari"><span>Kata atau tata bahasa, dalam bahasa Indonesia, Jepang, atau huruf Latin</span><input type="search" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(sessionStorage.getItem('michi.cari') || '')}"></label><div id="hasil-cari" aria-live="polite"></div><section class="rak-tabel"><h2>Tabel rujukan</h2><ul class="pilihan">${TABLES.map((x) => `<li><a href="#/tabel/${x[0]}"><b>${x[1]}</b>${icon('kanan', 20)}</a></li>`).join('')}</ul></section>`;
  const d = await json('kamus'), box = $('.cari input'), out = $('#hasil-cari'); if (!box) return;
  d.siap ??= d.kata.map(([no, w, a]) => ({ no, w, a, p: plain(w), k: toHira(kana(w)).replace(/\s/g, ''), i: a.toLowerCase() }));
  const run = () => {
    const raw = box.value.trim().toLowerCase(); sessionStorage.setItem('michi.cari', box.value);
    if (!raw) { out.innerHTML = '<p class="kecil">Contoh: makan, taberu, 食べます, たら</p>'; return; }
    const h = toHira(ime(raw.replace(/ /g, ''), true)), latin = !/[ぁ-んァ-ヶ\u4e00-\u9fff]/.test(raw), kanaOk = /^[ぁ-んー]+$/.test(h) && h.length > 1;
    const word = (t) => new RegExp(`(^|[^a-z])${raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(t);
    const rank = (x) => (latin && word(x.i) ? (x.i === raw ? 0 : 1) : x.p.includes(raw) || (kanaOk && x.k.startsWith(h)) ? 2 : kanaOk && x.k.includes(h) && h.length > 2 ? 4 : latin && raw.length > 2 && x.i.includes(raw) ? 5 : 9);
    const kata = d.siap.map((x) => [rank(x), x]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].no - b[1].no).map((x) => x[1]);
    const pola = d.pola.filter(([, p, a]) => plain(p).replace(/\s/g, '').includes(latin ? h : raw) || (latin && raw.length > 2 && a.toLowerCase().includes(raw)));
    out.innerHTML = `${kata.length ? `<h2>Kata</h2><ul class="temuan">${kata.slice(0, 40).map((x) => `<li>${speakBtn(x.w)}<div>${jp(x.w)}<p>${mixed(x.a)}</p></div><a href="#/bab/${x.no}/kata">Bab ${x.no}</a></li>`).join('')}</ul>${kata.length > 40 ? `<p class="kecil">Masih ada ${kata.length - 40} kata lain. Tulis lebih lengkap supaya hasilnya lebih sedikit.</p>` : ''}` : ''}${pola.length ? `<h2>Tata bahasa</h2><ul class="temuan">${pola.slice(0, 25).map(([no, p, a, i]) => `<li><div>${pattern(p)}<p>${mixed(a)}</p></div><a href="#/bab/${no}/pola/${i}">Bab ${no}</a></li>`).join('')}</ul>` : ''}${kata.length || pola.length ? '' : '<p>Tidak ketemu. Coba kata lain, atau tulis cara bacanya, misalnya <b>benkyou</b>.</p>'}`;
  };
  box.addEventListener('input', run); run(); box.focus();
}
function settings() {
  const a = store.state.atur, theme = document.documentElement.dataset.theme || 'light';
  const radio = (k, now, l) => `<div class="pilih-satu">${l.map(([v, t]) => `<label><input type="radio" name="${k}" value="${v}"${v === now ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  const check = (k, t, d) => `<label class="sakelar"><span>${t}<small>${d}</small></span><input type="checkbox" name="${k}"${a[k] ? ' checked' : ''}></label>`;
  app.innerHTML = `<header class="kepala"><h1 tabindex="-1">Pengaturan</h1></header><form class="atur" onsubmit="return false">
    <fieldset><legend>Tampilan</legend>${radio('theme', theme, [['light', 'Terang'], ['paper', 'Kertas'], ['dark', 'Gelap']])}</fieldset>
    <fieldset><legend>Furigana</legend><p class="kecil">Pintar berarti cara baca disembunyikan setelah katanya kamu hafal. Ketuk kanjinya untuk melihat lagi.</p>${radio('furi', a.furi, [['selalu', 'Selalu'], ['pintar', 'Pintar'], ['mati', 'Sembunyikan']])}<p class="cuplik">${jp('[毎日|まいにち] [日本語|にほんご]を [勉強|べんきょう]します。')}</p></fieldset>
    <fieldset><legend>Tulisan</legend>${check('romaji', 'Huruf Latin di daftar kosakata', 'Matikan setelah lancar membaca kana.')}${check('spasi', 'Spasi antarkata', 'Tulisan Jepang asli tidak memakai spasi. JLPT N5 masih memakainya di sebagian soal.')}</fieldset>
    <fieldset><legend>Suara</legend>${canSpeak() ? `${radio('laju', String(a.laju), [['0.7', 'Pelan'], ['0.9', 'Sedang'], ['1.05', 'Wajar']])}<button class="btn" type="button" data-ucap="こんにちは。いっしょに 日本語を 勉強しましょう。">${icon('putar', 20)} Coba suara</button>${voiceName() ? `<p class="kecil">Suara yang dipakai: ${esc(voiceName())}</p>` : ''}` : `<p>${NO_VOICE}</p>`}</fieldset>
    <fieldset><legend>Kemajuanmu</legend><p>Tersimpan di browser ini saja. Buat cadangan kalau mau pindah perangkat.</p><div class="aksi"><button class="btn" type="button" data-cadang>Simpan cadangan</button><label class="btn">Buka cadangan<input class="sr" type="file" accept="application/json,.json" data-pulih></label><button class="btn bahaya" type="button" data-hapus>Hapus semua kemajuan</button></div><p id="kabar" role="status"></p></fieldset></form>`;
}

// ---- Sesi ----
let endSession = null;
const session = (o) => { document.body.classList.add('dalam-sesi'); endSession = start(app, o); };
async function runUnit(no, s, kind) {
  const u = await unit(no), back = `#/bab/${no}/${s}`, ws = soal.words(u);
  if (s === 'kata') {
    const baru = ws.filter((g) => store.box(g.id) < 0), batch = baru.slice(0, soal.PER);
    if (!batch.length) return location.replace(back);
    return session({ judul: `Hafalkan kata bab ${no}`, belajar: true, soal: soal.learn(batch, ws), keluar: () => go(back), kepala: () => `${batch.length} kata baru sudah dikenal`,
      selesai: () => { if (baru.length <= soal.PER) store.finish(no, 'kata'); }, akhir: () => { const left = baru.length - batch.length; return `<p>Besok kata-kata ini ditanyakan lagi di halaman Kartu.${left ? ` Masih ada ${left} kata baru di bab ini.` : ''}</p>${left ? `<button class="btn utama" type="button" data-lagi>Hafalkan ${Math.min(soal.PER, left)} kata lagi</button>${btn(back, 'Cukup dulu')}` : btn(`#/bab/${no}/pola`, 'Lanjut ke tata bahasa', 1)}`; } });
  }
  if (s === 'latihan') {
    const list = kind === 'campur' ? soal.mix(u) : soal.DRILLS[kind]?.buat(u); if (!list?.length) return location.replace(back);
    return session({ judul: `Latihan bab ${no}`, soal: list, keluar: () => go(back), selesai: () => { if (kind === 'campur') store.finish(no, 'latihan'); }, akhir: () => (kind === 'campur' ? btn(`#/bab/${no}/tes`, 'Lanjut ke tes', 1) : btn(back, 'Pilih latihan lain', 1)) + '<button class="btn" type="button" data-lagi>Ulangi</button>' });
  }
  const mark = (r) => (r.score === 100 ? 'Sempurna' : r.score >= 80 ? `Lulus bab ${no}` : 'Belum lulus, coba lagi');
  return session({ judul: `Tes bab ${no}`, tes: true, soal: soal.test(u), keluar: () => go(back), kepala: mark, selesai: (r) => store.finish(no, 'tes', r.score),
    akhir: (r) => (r.score >= 80 && no < 50 ? btn(`#/bab/${no + 1}`, `Buka bab ${no + 1}`, 1) : r.score >= 80 ? btn('#/ujian/N4', 'Coba ujian N4', 1) : btn(`#/bab/${no}/latihan`, 'Latihan lagi', 1)) + '<button class="btn" type="button" data-lagi>Ulangi tes</button>' });
}
async function runMock(l) {
  if (!['N5', 'N4'].includes(l)) return go('#/');
  const nos = Array.from({ length: 25 }, (_, i) => i + (l === 'N5' ? 1 : 26)), units = await Promise.all(shuffle(nos).slice(0, 12).map(unit));
  session({ judul: `Ujian coba ${l}`, tes: true, soal: soal.mock(units), keluar: () => go('#/'), kepala: (r) => (r.score === 100 ? 'Sempurna' : `Nilai ujian coba ${l}: ${r.score}`), selesai: (r) => { store.state.ujian[l] = Math.max(store.state.ujian[l] || 0, r.score); store.save(); }, akhir: () => btn('#/', 'Ke daftar bab', 1) + '<button class="btn" type="button" data-lagi>Ujian lagi</button>' });
}
function runKana(set, id) {
  const list = KANA[set]?.grup, i = list?.findIndex((g) => g.id === id); if (!(i >= 0)) return go('#/kana');
  const next = list[i + 1], back = `#/kana/${set}/${id}`;
  session({ judul: `${KANA[set].nama}: ${list[i].nama}`, soal: drill(set, id), keluar: () => go(back), akhir: () => (next ? btn(`#/kana/${set}/${next.id}`, 'Baris berikutnya', 1) : set === 'hiragana' ? btn('#/kana/katakana/A', 'Lanjut ke katakana', 1) : btn('#/bab/1', 'Buka bab 1', 1)) + '<button class="btn" type="button" data-lagi>Ulangi</button>' });
}

// ---- Rute ----
let first = true, turn = 0, tutup = null, tadi = '';
const PASANG = { hafal: 1, mulai: 1 }; let tadiPola = false;
async function route() {
  const me = ++turn, [a = '', b, c, d] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/'), no = +b, diBab = a === 'bab' && no >= 1 && no <= 50;
  endSession?.(); endSession = null; tutup?.(); tutup = null; stop(); document.body.classList.remove('dalam-sesi');
  $$('.menu a').forEach((x) => { const on = (x.dataset.di || '').split(' ').includes(a || 'awal'); if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  samping(daftar, a || 'awal', diBab ? no : 0, diBab && STEPS.includes(c) ? c : '');
  // Di bab atau tabel yang sama, kepala dan tabnya tetap. Hanya isinya yang dimuat ulang.
  const latih = diBab && ((c === 'kata' && PASANG[d]) || ((c === 'latihan' || c === 'tes') && d)), kunci = latih ? '' : diBab ? `bab ${no}` : a === 'tabel' ? a : '', sama = kunci && kunci === tadi;
  const wadah = () => (!sama ? app : a === 'tabel' ? $('.tabel', app) : (c === 'pola' && tadiPola && $('.pola-tata > div', app)) || $('.langkah-isi', app)) || app, isi = wadah(), penuh = isi === app;
  if (!first) scrollTo({ top: 0 }); if (!penuh) pilihNav(); tadi = kunci; const tunggu = muat(isi, !penuh);
  try {
    await Promise.all([diBab || !a ? unit(diBab ? no : store.nextUp()?.no || 50) : 0, tunggu]); if (me !== turn) return;
    if (a === 'ulang') { location.replace('#/kartu'); return; }
    if (diBab) {
      if ((c === 'kata' && PASANG[d]) || (c === 'latihan' && d) || (c === 'tes' && d)) await runUnit(no, c, d);
      else if (STEPS.includes(c)) await langkah(app, no, c, d); else await langkah(app, no);
    } else if (a === 'kana') { if (d) runKana(b, c); else if (KANA[b]) kanaGroup(b, c); else kanaHome(); }
    else if (a === 'kartu') { const m = await import('./kartu.mjs'), t = await m.kartu(app, daftar, b); if (me === turn) tutup = t; else t?.(); }
    else if (a === 'kuis') { const m = await import('./kuis.mjs'); if (b && c) session(await m.kuis(b, c, +d || 10)); else m.pilihKuis(app, daftar, b); }
    else if (a === 'ujian' && b) await runMock(b);
    else if (a === 'tabel') tables(b);
    else if (a === 'cari') await search();
    else if (a === 'atur') settings();
    else await beranda(app, daftar);
  } catch (e) { console.error(e); if (me === turn) gagal(); }
  if (me !== turn) return;
  const h = $('h1', app); document.title = `${h && a ? `${h.textContent.trim()} | ` : ''}Michi, belajar bahasa Jepang N5 dan N4`;
  if (!first && !document.body.classList.contains('dalam-sesi')) { scrollTo({ top: 0 }); if (a !== 'cari') h?.focus({ preventScroll: true }); }
  garisTab(); if (!document.body.classList.contains('dalam-sesi')) masuk(penuh ? app : wadah()); tadiPola = c === 'pola';
  first = false;
}

document.addEventListener('click', (e) => {
  const tertutup = !store.state.atur.arti && e.target.closest('.arti'); if (tertutup && !(tertutup.closest('a') && tertutup.classList.contains('lihat'))) { tertutup.classList.toggle('lihat'); e.preventDefault(); return; }
  const r = e.target.closest('ruby'); if (r && !e.target.closest('button, a, .k')) { r.classList.toggle('lihat'); return; }
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.ucap) { stop(); b.classList.add('sedang'); speak(d.ucap, { who: d.siapa }).then(() => b.classList.remove('sedang')); }
  else if (d.selesai) { const [no, s] = d.selesai.split('/'); store.finish(+no, s); go(`#/bab/${no}/${STEPS[STEPS.indexOf(s) + 1]}`); }
  else if ('alihArti' in d) { store.setting('arti', !store.state.atur.arti); root(); }
  else if ('alihFuri' in d) { const f = store.state.atur.furi; if (f === 'mati') store.setting('furi', furiTadi); else { furiTadi = f; store.setting('furi', 'mati'); } root(); }
  else if ('alihTema' in d) { const l = ['light', 'paper', 'dark']; tema(l[(l.indexOf(document.documentElement.dataset.theme) + 1) % 3]); }
  else if (d.putarSemua) {
    const li = $$(`#${d.putarSemua} .baris li`), t = $('span', b);
    if (b.classList.contains('main')) { stop(); done(); return; }
    b.classList.add('main'); t.textContent = 'Berhenti';
    speakAll(li.map((x) => { const s = $('.suara', x); return { text: s.dataset.ucap, who: s.dataset.siapa }; }), (i) => li.forEach((x, k) => x.classList.toggle('dibaca', k === i))).then(done);
    function done() { b.classList.remove('main'); t.textContent = 'Putar semua'; li.forEach((x) => x.classList.remove('dibaca')); }
  }
  else if (d.jawab) {
    const f = b.closest('fieldset'); if (f.dataset.sudah) return;
    if (d.jawab === '1') { b.classList.add('benar'); f.dataset.sudah = 1; $('.bukti', f).hidden = false; $$('button', f).forEach((x) => { x.disabled = true; }); store.tick(); store.save(); } else { b.classList.add('salah'); b.disabled = true; }
  }
  else if ('lagi' in d || 'muat' in d) { if (daftar.length) route(); else location.reload(); }
  else if ('cadang' in d) { const u = URL.createObjectURL(new Blob([store.exportData()], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = `michi-${store.today()}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); $('#kabar').textContent = 'Cadangan disimpan ke folder unduhan.'; }
  else if ('hapus' in d) { if (d.yakin) { store.reset(); settings(); $('#kabar').textContent = 'Kemajuan sudah dihapus.'; } else { d.yakin = 1; b.textContent = 'Ketuk sekali lagi untuk menghapus'; } }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.closest('.atur') && t.name) {
    if (t.name === 'theme') tema(t.value);
    else store.setting(t.name, t.type === 'checkbox' ? t.checked : t.name === 'laju' ? +t.value : t.value);
    root(); if (['furi', 'spasi'].includes(t.name)) $('.cuplik').innerHTML = jp('[毎日|まいにち] [日本語|にほんご]を [勉強|べんきょう]します。');
  } else if ('pulih' in t.dataset && t.files[0]) {
    try { store.importData(await t.files[0].text()); settings(); $('#kabar').textContent = 'Cadangan sudah dibuka.'; } catch (x) { $('#kabar').textContent = x.message; }
  }
});
let furiTadi = store.state.atur.furi === 'mati' ? 'pintar' : store.state.atur.furi;
const TEMA = { light: 'Terang', paper: 'Kertas', dark: 'Gelap' };
const root = () => { const a = store.state.atur, h = document.documentElement; h.dataset.furi = a.furi; h.classList.toggle('tanpa-arti', !a.arti); $$('.arti.lihat').forEach((x) => x.classList.remove('lihat')); $('[data-alih-furi]').setAttribute('aria-pressed', a.furi !== 'mati'); $('[data-alih-arti]').setAttribute('aria-pressed', a.arti); };
const color = () => { $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--kertas').trim(); $('[data-alih-tema]').setAttribute('aria-label', `Tampilan: ${TEMA[document.documentElement.dataset.theme] || 'Terang'}. Ganti tampilan`); };
function tema(t) { lebur(() => { document.documentElement.dataset.theme = t; color(); }); try { localStorage.setItem('jlpt_n3_theme', t); } catch { /* tema tetap berlaku sampai halaman ditutup */ } }
document.addEventListener('keydown', (e) => { if (document.body.classList.contains('dalam-sesi') || e.target.matches?.('input, select, textarea')) return; if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); if (location.hash === '#/cari') $('.cari input')?.focus(); else go('#/cari'); } });

root(); color();
addEventListener('hashchange', route);
json('daftar').then((d) => { daftar = d; return route(); }).catch((e) => { console.error(e); gagal(); });
