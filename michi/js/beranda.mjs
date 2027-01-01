// Semua bab: lanjutkan belajar, satu kalimat hari ini, dan daftar bab.
import * as store from './store.mjs';
import { $, esc, icon, mixed, num, speakBtn } from './ui.mjs';
import { NAMA, level, unit } from './inti.mjs';
import { kalimat } from './kamus.mjs';

export async function beranda(app, daftar) {
  const next = store.nextUp(), baru = next?.baru, u = daftar[(next?.no || 50) - 1], tunggu = store.due().length, jml = (k) => daftar.reduce((n, x) => n + (k === 'goi' ? x.goi : x[k].length), 0);
  const kanji = new Set(daftar.flatMap((x) => [...x.kanji])).size, ulang = tunggu ? `<a class="btn" href="#/kartu/ulang">Ulang ${num(tunggu)} kata</a>` : '';
  const isi = await unit(u.no), pas = isi.pola.flatMap((p) => p.ex).filter(([a]) => /[。？]$/.test(a) && !/[→…「]/.test(a) && a.split(' ').length > 2 && a.split(' ').length < 8), [k, arti] = pas[store.dayNo() % pas.length] || isi.b[0];
  const kotak = (x) => { const n = store.countDone(x.no), lulus = store.passed(x.no); return `<li><a href="#/bab/${x.no}"${next?.no === x.no && !baru ? ' aria-current="step"' : ''}><span class="kb-atas"><b>Bab ${x.no}</b><span>${x.goi} kata, ${x.pola.length} pola</span></span><span class="kb-kanji" lang="ja" aria-hidden="true">${[...x.kanji].slice(0, 6).join('')}</span><span class="kb-judul">${esc(x.judul)}</span><span class="kb-sub">${mixed(x.sub)}</span>${n ? `<span class="bilah${lulus ? ' penuh' : ''}"><i style="width:${n * 20}%"></i></span>` : ''}<span class="sr">${lulus ? 'Lulus' : `${n} dari 5 langkah selesai`}</span></a></li>`; };
  const rak = (l) => { const d = daftar.filter((x) => level(x.no) === l), n = d.filter((x) => store.passed(x.no)).length, best = store.state.ujian[l]; return `<section class="rak-bab" id="${l}"><header><h2>${l}</h2><p>Bab ${l === 'N5' ? '1 sampai 25' : '26 sampai 50'}. ${n ? `${n} sudah lulus.` : ''}${best ? ` Nilai ujian terbaik ${best}.` : ''}</p><a class="btn" href="#/ujian/${l}">Ujian coba ${l}</a></header><ol class="kotak-bab">${d.map(kotak).join('')}</ol></section>`; };
  app.innerHTML = `<section class="pembuka"><div class="pembuka-teks">${baru
    ? `<h1 tabindex="-1">Bahasa Jepang dari N5 ke N4</h1><p>Pelajari 50 bab dengan panduan bahasa Indonesia. Coba percakapan, baca cerita pendek, lalu uji pemahamanmu.</p><div class="aksi"><a class="btn utama" href="#/bab/1">Mulai dari bab 1</a><a class="btn" href="#/kana">Belajar kana dulu</a></div>`
    : next ? `<p class="remah">Lanjutkan bab ${u.no}</p><h1 tabindex="-1">${esc(u.judul)}</h1><p>${mixed(u.sub)}</p><ol class="langkah-kini">${store.STEPS.map((s) => `<li class="${store.stepDone(u.no, s) ? 'sudah' : s === next.s ? 'kini' : ''}"><a href="#/bab/${u.no}/${s}">${NAMA[s]}</a></li>`).join('')}</ol><div class="aksi"><a class="btn utama" href="#/bab/${next.no}/${next.s}">Lanjut ke ${NAMA[next.s].toLowerCase()}</a>${ulang}</div>`
      : `<h1 tabindex="-1">Semua bab sudah selesai</h1><p>Coba ujian N4, dan ulangi kata yang jatuh tempo.</p><div class="aksi"><a class="btn utama" href="#/ujian/N4">Ujian coba N4</a>${ulang}</div>`}</div>
    <figure class="hari-ini"><figcaption>Kalimat hari ini, dari bab ${u.no}</figcaption>${kalimat(k)}<p class="arti">${mixed(arti)}</p><p class="kecil">Ketuk katanya untuk melihat arti.${speakBtn(k)}</p></figure></section>
    <dl class="angka"><div><dt>Kosakata</dt><dd>${num(jml('goi'))}</dd></div><div><dt>Pola tata bahasa</dt><dd>${num(jml('pola'))}</dd></div><div><dt>Kanji</dt><dd>${num(kanji)}</dd></div><div><dt>Sudah hafal</dt><dd>${num(store.hafal())}</dd></div></dl>
    <div class="cari-bab">
      <label for="bab-query">Daftar bab</label>
      <input id="bab-query" type="search" placeholder="Nomor, judul, atau kanji…" autocomplete="off">
      <span role="status">${daftar.length} bab</span>
    </div>
    ${rak('N5')}${rak('N4')}
    <footer class="lainnya"><h2>Materi lain di ilyxx.dev</h2><ul class="pilihan"><li><a href="../n3-tango/"><b>N3 Tango 2000</b><small>Lanjutan setelah N4: 1.393 kosakata</small>${icon('kanan', 20)}</a></li><li><a href="../nihongo-no-mori/"><b>Nihongo no Mori</b><small>110 pola tata bahasa N3 dan dua simulasi ujian</small>${icon('kanan', 20)}</a></li><li><a href="../ily-sensei/"><b>Ily Sensei</b><small>Tanya apa saja yang masih bingung</small>${icon('kanan', 20)}</a></li></ul></footer>`;
  const search = app.querySelector('#bab-query');
  const shelves = [...app.querySelectorAll('.rak-bab')];
  const normalize = str => str.normalize('NFKC').trim().toLowerCase();
  const entries = [...app.querySelectorAll('.kotak-bab li')].map(node => {
    const no = Number(node.querySelector('a').hash.split('/').pop());
    const item = daftar.find(x => Number(x.no) === no);
    return { node, no, text:normalize([item.judul, item.sub, item.kanji, level(no), 'Bab ' + no].join(' ')) };
  });
  search.addEventListener('input', () => {
    const q = normalize(search.value);
    let count = 0;
    for (const entry of entries) {
      entry.node.hidden = /^[0-9]+$/.test(q) ? entry.no !== Number(q) : !entry.text.includes(q);
      if (!entry.node.hidden) count++;
    }
    shelves.forEach(section => { section.hidden = !section.querySelector('li:not([hidden])'); });
    search.nextElementSibling.textContent = count ? count + ' bab' : 'Tidak ada bab yang cocok';
  });
}
