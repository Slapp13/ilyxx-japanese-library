// Gerak halaman: layar memuat, isi yang masuk berurutan, garis tab, dan garis penanda bunpou.
import { $, $$ } from './ui.mjs';
export const tenang = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const HALUS = 'cubic-bezier(.2, .7, .2, 1)';

/** Ganti isi dengan tanda memuat. Selesai setelah garisnya sempat tergambar sekali. */
export function muat(el, ringan) {
  el.innerHTML = `<div class="muat${ringan ? ' ringan' : ''}" role="status"><span class="muat-huruf" lang="ja" aria-hidden="true">道</span><span class="sr">Memuat</span></div>`;
  return new Promise((r) => setTimeout(r, tenang() ? 0 : ringan ? 340 : 480));
}

const BAGIAN = '.kepala > *, .bab-atas > *, .tab, .pembuka-teks > *, .hari-ini, .angka > div, .rak-bab > header, .kotak-bab > li, .dua > section, .pola-daftar > li, .alat, .kosakata h2, .kosakata li, .kanji > li, .isi-pola li, .pola-kepala, .pola-teks > *, .contoh > li, .awas, .coba, .naskah > header, .baris > li, .tanya-teks fieldset, .ajakan, .pilihan > li, .kana-grup > li, .kembar > li, .huruf > li, .petak > li, .temuan > li, .kartu-ulang, .atur fieldset, .cari, .geser, .aksi.akhir, .kosong > *';
/** Bagian yang terlihat di layar masuk satu per satu. Yang di bawah layar dibiarkan. */
export function masuk(root) {
  if (!root) return; const ada = [];
  if (!tenang()) for (const e of $$(BAGIAN, root)) {
    if (ada.length >= 26) break; const q = e.getBoundingClientRect(); if (!q.height || q.top > innerHeight || q.bottom < 0 || ada.some((p) => p.contains(e))) continue; ada.push(e);
  }
  ada.forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: Math.min(i * 32, 420), easing: HALUS, fill: 'backwards' }));
  coret(root);
}

/** Garis di bawah bunpou digambar saat kalimatnya masuk layar. */
let pengamat = null;
function coret(root) {
  pengamat?.disconnect(); const l = $$('.contoh > li, .pola-kepala', root); if (!l.length) return;
  l.forEach((x) => $$('.bunpou', x).forEach((b, i) => b.style.setProperty('--n', i)));
  if (tenang() || !globalThis.IntersectionObserver) return l.forEach((x) => x.classList.add('nyala'));
  pengamat = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('nyala'); pengamat.unobserve(e.target); } }), { threshold: 0.6 });
  l.forEach((x) => pengamat.observe(x));
}

/** Letakkan garis di bawah tab yang aktif. Kalau garisnya sudah ada, ia bergeser. */
export function garisTab() {
  const n = $('#isi .tab'), t = n && $('[aria-current]', n); if (!t) return;
  let g = $('.garis', n); if (!g) { g = document.createElement('i'); g.className = 'garis'; n.append(g); }
  g.style.transform = `translateX(${t.offsetLeft}px) scaleX(${t.offsetWidth})`;
}
/** Tandai menu yang baru diklik sebelum isinya datang, supaya klik langsung terasa. */
export function pilihNav() {
  for (const n of $$('#isi .tab, #isi .isi-pola')) {
    const h = location.hash, a = $$('a', n), t = a.filter((x) => { const y = x.getAttribute('href'); return h === y || h.startsWith(`${y}/`); }).sort((x, y) => y.getAttribute('href').length - x.getAttribute('href').length)[0]; if (!t) continue;
    a.forEach((x) => { if (x === t) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
    n.scrollTo({ left: t.offsetLeft - (n.classList.contains('tab') ? (n.clientWidth - t.offsetWidth) / 2 : n.offsetLeft + 24), behavior: tenang() ? 'auto' : 'smooth' });
  }
  garisTab();
}
addEventListener('resize', garisTab); document.fonts?.ready.then(garisTab);

/** Angka nilai naik dari nol. */
export function naikkan(el, n) {
  if (!el || tenang() || !n) return; const t0 = performance.now();
  const f = (t) => { if (!el.isConnected) return; const p = Math.min(1, (t - t0) / 900); el.textContent = Math.round(n * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(f); }; el.textContent = 0; requestAnimationFrame(f);
}
/** Ganti tampilan dengan lebur halus kalau browsernya bisa. */
export const lebur = (f) => { if (document.startViewTransition && !tenang()) document.startViewTransition(f); else f(); };
