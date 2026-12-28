// Menu samping: kemajuan, halaman utama, dan 50 bab. Di HP menjadi laci.
import * as store from './store.mjs';
import { $, $$, esc, icon, num } from './ui.mjs';
import { NAMA, level } from './inti.mjs';
const el = $('#samping'), tombol = $('#buka-samping');
let kini = '', semua = 1;
addEventListener('hafal', () => { const n = store.hafal(); $('.kemajuan b', el).textContent = `${num(n)} / ${num(semua)}`; $('.kemajuan i', el).style.width = `${(n / semua) * 100}%`; });
export function laci(buka) { document.body.classList.toggle('laci', buka); tombol.setAttribute('aria-expanded', buka); if (buka) $('a', el)?.focus({ preventScroll: true }); }
tombol.onclick = () => laci(!document.body.classList.contains('laci'));
$('#tirai').onclick = () => laci(false);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('laci')) { laci(false); tombol.focus(); } });
const UTAMA = [['#/', 'Semua bab', ''], ['#/kana', 'Huruf kana', 'kana'], ['#/kartu', 'Kartu', 'kartu'], ['#/kuis', 'Kuis', 'kuis'], ['#/tabel', 'Tabel rujukan', 'tabel'], ['#/cari', 'Cari', 'cari'], ['#/atur', 'Pengaturan', 'atur']];
export function samping(daftar, a, no, s) {
  const total = daftar.reduce((n, u) => n + u.goi, 0), hafal = store.hafal(), tunggu = store.due().length, bab = (u) => { const di = no === u.no; return `<li><a href="#/bab/${u.no}"${di && !s ? ' aria-current="page"' : di ? ' class="di"' : ''}><span class="no">${u.no}</span><span>${esc(u.judul)}</span>${store.passed(u.no) ? '<span class="tanda lulus" title="Lulus"></span>' : store.countDone(u.no) ? '<span class="tanda" title="Sedang dipelajari"></span>' : ''}</a>${di ? `<ul>${store.STEPS.map((x) => `<li><a href="#/bab/${no}/${x}"${x === s ? ' aria-current="page"' : ''}>${NAMA[x]}${store.stepDone(no, x) ? '<span class="tanda lulus" title="Selesai"></span>' : ''}</a></li>`).join('')}</ul>` : ''}</li>`; };
  semua = total;
  const buka = Object.fromEntries($$('details', el).map((d) => [d.dataset.l, d.open])), bk = (l) => (no ? level(no) === l : buka[l] ?? l === level(store.nextUp()?.no || 26));
  el.innerHTML = `<div class="kemajuan"><a class="pulang" href="../">${icon('kiri', 18)} ilyxx.dev</a><p>Kata hafal <b>${num(hafal)} / ${num(total)}</b></p><span class="bilah"><i style="width:${(hafal / total) * 100}%"></i></span></div>
    <ul class="utama">${UTAMA.map(([h, t, k]) => `<li><a href="${h}"${a === k || (a === 'awal' && !k) ? ' aria-current="page"' : ''}>${t}${k === 'kartu' && tunggu ? `<span class="hitung-ulang">${num(tunggu)}</span>` : ''}</a></li>`).join('')}</ul>
    ${['N5', 'N4'].map((l) => `<details data-l="${l}"${bk(l) ? ' open' : ''}><summary>${l} <span>bab ${l === 'N5' ? '1 sampai 25' : '26 sampai 50'}</span></summary><ol>${daftar.filter((u) => level(u.no) === l).map(bab).join('')}<li><a href="#/ujian/${l}">Ujian coba ${l}</a></li></ol></details>`).join('')}
    <h2>Buku lain</h2><ul class="utama"><li><a href="../n3-tango/">N3 Tango 2000</a></li><li><a href="../nihongo-no-mori/">Nihongo no Mori N3</a></li><li><a href="../ily-sensei/">Ily Sensei</a></li></ul>`;
  const kunci = `${a}/${no}`; if (kunci !== kini) { const x = $('details [aria-current], details .di', el); el.scrollTop = x ? Math.max(0, x.offsetTop - 160) : 0; } kini = kunci; laci(false);
}
