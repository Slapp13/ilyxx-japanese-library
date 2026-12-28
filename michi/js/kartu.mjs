// Kartu hafalan: ketuk untuk membalik, geser atau tekan tombol untuk menilai.
import * as store from './store.mjs';
import * as soal from './soal.mjs';
import { plain } from './jp.mjs';
import { $, jp, mixed, icon, num, pick, shuffle, speak, speakBtn, stop, canSpeak } from './ui.mjs';
import { unit, go, btn } from './inti.mjs';
import { masuk, tenang } from './gerak.mjs';
import { KANA, sound } from './kana.mjs';
import { pilihan, babDari, babKini, namaSumber } from './sumber.mjs';

const kataKartu = (u) => soal.words(u).map((g) => ({ id: g.id, jp: soal.showWord(g), arti: g.a, ket: g.n, ex: g.x, ucap: g.w }));
async function ambil(s) {
  if (s === 'ulang') {
    const ids = store.due().slice(0, 20), us = await Promise.all([...new Set(ids.map((i) => +i.split('.')[0]))].map(unit)), semua = us.flatMap(kataKartu), l = ids.map((i) => semua.find((k) => k.id === i));
    ids.forEach((id, i) => { if (!l[i]) delete store.state.kata[id]; }); store.save(); // ejaan yang sudah berubah di materi
    return l.filter(Boolean);
  }
  if (KANA[s]) return pick(KANA[s].grup.flatMap((g) => g.huruf).filter((c) => !/^[っッー]$/.test(c)), 20).map((c) => ({ huruf: c, jp: c, arti: sound(c), ucap: c }));
  const us = await babDari(s); if (!us) return null;
  const l = us.flatMap(kataKartu); return us.length > 1 ? pick(l, 20) : [...l.filter((k) => store.box(k.id) < 0), ...shuffle(l.filter((k) => store.box(k.id) >= 0))].slice(0, 20);
}
export async function kartu(app, daftar, s) {
  if (!s) return menu(app, daftar);
  const l = await ambil(s); if (!l) return go('#/kartu');
  if (!l.length) return go('#/kartu');
  return main(app, s, s.startsWith('bab-') ? l : shuffle(l));
}
function menu(app, daftar) {
  const d = store.due().length, ada = Object.keys(store.state.kata).length, w = ada && !d ? Math.max(1, store.nextDue() - store.dayNo()) : 0, arah = store.state.atur.arah;
  app.innerHTML = `<header class="kepala"><h1 tabindex="-1">Kartu</h1><p>Lihat satu sisi, ingat-ingat, lalu balik. Kata yang kamu tandai hafal muncul lagi makin jarang: besok, lalu 3, 7, 16, 35, dan 90 hari kemudian.</p></header>
    <section class="kartu-ulang"><div><h2>${d ? `${num(d)} kata menunggu diulang` : ada ? 'Tidak ada yang perlu diulang hari ini' : 'Belum ada kata untuk diulang'}</h2><p>${d ? `Sekali duduk ${Math.min(d, 20)} kata.` : ada ? `Kata berikutnya muncul ${w === 1 ? 'besok' : `${w} hari lagi`}.` : 'Kartu yang kamu buka di bawah ini akan masuk ke ulangan besok.'}</p>${d ? '<a class="btn utama besar" href="#/kartu/ulang">Ulang sekarang</a>' : ''}</div></section>
    <form class="atur"><fieldset><legend>${d ? 'Atau buka kartu lain' : 'Pilih kartu'}</legend><label class="pilih-bab"><span class="sr">Isi kartu</span>${pilihan(daftar, `bab-${babKini()}`, '<optgroup label="Huruf"><option value="hiragana">Hiragana</option><option value="katakana">Katakana</option></optgroup>')}</label></fieldset>
    <fieldset><legend>Sisi depan</legend><div class="pilih-satu">${[['jp', 'Bahasa Jepang'], ['id', 'Bahasa Indonesia']].map(([v, t]) => `<label><input type="radio" name="arah" value="${v}"${v === arah ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
    <div class="aksi"><button class="btn${d ? '' : ' utama'} besar">Buka kartu</button></div></form>`;
  const f = $('form', app); f.onchange = () => store.setting('arah', new FormData(f).get('arah')); f.onsubmit = (e) => { e.preventDefault(); go(`#/kartu/${new FormData(f).get('sumber')}`); };
}
function main(app, s, semua) {
  let antre = [...semua], balik = false, baru = true, sibuk = false, seret = null; const total = semua.length, lupa = new Set(), nilai = new Set(), balikArah = store.state.atur.arah === 'id' && !semua[0].huruf;
  document.body.classList.add('dalam-sesi');
  app.innerHTML = `<section class="sesi kartu-sesi"><header class="sesi-atas"><a class="ikon" href="#/kartu" aria-label="Tutup kartu">${icon('tutup')}</a><div class="ukur" role="progressbar" aria-label="Kartu yang sudah hafal" aria-valuemin="0" aria-valuemax="${total}"><i></i></div><span class="hitung"></span></header><h1 class="sr" tabindex="-1">Kartu ${s === 'ulang' ? 'ulangan' : namaSumber(s)}</h1>
    <div class="meja"></div><div class="kaki dua"><button class="btn" type="button" data-n="0">Belum hafal</button><button class="btn utama" type="button" data-n="1">Hafal</button></div><p class="kecil petunjuk">Bisa juga digeser: ke kanan kalau hafal, ke kiri kalau belum.</p></section>`;
  const meja = $('.meja', app), bar = $('.ukur', app);
  const depan = (k) => (balikArah ? `<p class="kartu-arti">${mixed(k.arti)}</p>` : `<p class="kartu-jp tanpa-furi${plain(k.jp).length > 6 ? ' panjang' : ''}">${jp(k.jp)}</p>`);
  const belakang = (k) => `<p class="kartu-jp${plain(k.jp).length > 6 ? ' panjang' : ''}">${jp(k.jp)}</p>${k.huruf ? '' : speakBtn(k.ucap)}<p class="kartu-arti">${mixed(k.arti)}</p>${k.ket ? `<small>${mixed(k.ket)}</small>` : ''}${k.ex ? `<div class="kartu-contoh">${jp(k.ex[0])}<small>${mixed(k.ex[1])}</small></div>` : ''}`;
  function tampil() {
    const n = total - antre.length; bar.setAttribute('aria-valuenow', n); bar.firstElementChild.style.transform = `scaleX(${n / total})`; $('.hitung', app).textContent = `${n}/${total}`;
    if (!antre.length) return tamat(); balik = false; sibuk = false; const k = antre[0];
    const tadi = meja.contains(document.activeElement);
    meja.innerHTML = `${antre[2] ? '<div class="kartu bawah dua" aria-hidden="true"><div class="muka"></div></div>' : ''}${antre[1] ? '<div class="kartu bawah" aria-hidden="true"><div class="muka"></div></div>' : ''}<div class="kartu ${baru ? 'datang' : 'naik'}" role="button" tabindex="0" aria-label="Balik kartu"><div class="putar-kartu"><div class="muka depan"><div class="isi-kartu">${depan(k)}</div><p class="balik-kata">Ketuk untuk melihat ${balikArah ? 'bahasa Jepangnya' : k.huruf ? 'bunyinya' : 'artinya'}</p></div><div class="muka belakang" inert><div class="isi-kartu" aria-live="polite">${belakang(k)}</div></div></div><span class="cap ya" aria-hidden="true">Hafal</span><span class="cap belum" aria-hidden="true">Belum</span></div>`; meja.classList.toggle('dibagikan', baru); baru = false;
    (tadi ? $('.kartu:not(.bawah)', meja) : $('h1', app)).focus({ preventScroll: true });
  }
  const el = () => $('.kartu:not(.bawah)', meja);
  function putar() { if (sibuk || !antre.length) return; balik = !balik; el().classList.toggle('balik', balik); $('.depan', meja).inert = balik; $('.belakang', meja).inert = !balik; if (balik && canSpeak() && !antre[0].huruf) speak(antre[0].ucap); }
  function beri(ok) {
    if (sibuk || !antre.length) return; sibuk = true; stop(); const k = antre.shift(), id = k.id || k.huruf;
    if (!nilai.has(id)) { nilai.add(id); store.tick();
      if (k.huruf) store.state.kana[k.huruf] = Math.max(0, Math.min(5, (store.state.kana[k.huruf] || 0) + (ok ? 1 : -1)));
      else if (store.box(k.id) < 0) store.grade(k.id, false); else if (!ok || store.state.kata[k.id][1] <= store.dayNo()) store.grade(k.id, ok);
      store.save(); }
    if (!ok) { lupa.add(k); antre.splice(Math.min(4, antre.length), 0, k); }
    const e = el(); e.classList.remove('datang', 'naik'); void e.offsetWidth; e.classList.add('pergi'); e.style.setProperty('--tarik', ok ? 1 : -1); e.style.transform = `translateX(${ok ? 115 : -115}%) rotate(${ok ? 9 : -9}deg)`; setTimeout(tampil, tenang() ? 0 : 300);
  }
  function tamat() {
    document.body.classList.remove('dalam-sesi');
    app.innerHTML = `<section class="hasil"><h1 tabindex="-1">Semua kartu sudah hafal</h1><p>${total - lupa.size} dari ${total} kartu langsung hafal.${semua[0].huruf ? '' : ' Yang baru dibuka muncul lagi besok.'}</p><div class="aksi"><button class="btn utama" type="button" data-lagi>${s.startsWith('bab-') ? 'Kartu berikutnya' : 'Buka lagi'}</button>${s.startsWith('bab-') ? btn(`#/kuis/${s}`, 'Lanjut kuis') : ''}${btn('#/kartu', 'Kartu lain')}</div>${lupa.size ? `<h2>Yang tadi belum hafal</h2><ul class="temuan">${[...lupa].map((k) => `<li>${speakBtn(k.ucap)}<div>${jp(k.jp)}<p>${mixed(k.arti)}</p></div></li>`).join('')}</ul>` : ''}</section>`; $('h1', app).focus({ preventScroll: true }); scrollTo(0, 0); masuk(app);
  }
  const klik = (e) => { const b = e.target.closest('[data-n]'); if (b) beri(b.dataset.n === '1'); };
  app.addEventListener('click', klik);
  const turun = (e) => { const k = e.target.closest('.kartu:not(.bawah)'); if (!k || e.target.closest('button') || e.button) return; seret = { x: e.clientX, d: 0, k }; };
  const gerak = (e) => { if (!seret || sibuk) return; seret.d = e.clientX - seret.x; if (Math.abs(seret.d) > 8) { seret.k.classList.remove('datang', 'naik'); seret.k.classList.add('diseret'); seret.k.style.setProperty('--tarik', Math.max(-1, Math.min(1, seret.d / 110)).toFixed(2)); seret.k.style.transform = `translateX(${seret.d}px) rotate(${seret.d * 0.03}deg)`; } };
  const naik = (e) => { if (!seret) return; const { d, k } = seret; seret = null; k.classList.remove('diseret'); if (e.type === 'pointerup' && Math.abs(d) > 90) return beri(d > 0); k.style.transform = ''; k.style.removeProperty('--tarik'); if (e.type === 'pointerup' && Math.abs(d) <= 8 && !e.target.closest?.('button')) putar(); };
  const tombol = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || !antre.length) return; if (e.key === 'ArrowRight') beri(true); else if (e.key === 'ArrowLeft') beri(false); else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button, a')) { e.preventDefault(); putar(); } };
  meja.addEventListener('pointerdown', turun); addEventListener('pointermove', gerak); addEventListener('pointerup', naik); addEventListener('pointercancel', naik); addEventListener('keydown', tombol);
  tampil();
  return () => { app.removeEventListener('click', klik); removeEventListener('pointermove', gerak); removeEventListener('pointerup', naik); removeEventListener('pointercancel', naik); removeEventListener('keydown', tombol); };
}
