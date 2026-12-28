// Yang dipakai bersama oleh semua halaman.
import { $ } from './ui.mjs';
export const NAMA = { kata: 'Kosakata', pola: 'Tata bahasa', cakap: 'Percakapan', latihan: 'Latihan', tes: 'Tes' };
export const level = (no) => (no <= 25 ? 'N5' : 'N4');
export const go = (h) => { location.hash = h; };
const cache = new Map();
export const json = (f) => { if (!cache.has(f)) cache.set(f, fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { cache.delete(f); throw e; })); return cache.get(f); };
export const unit = (no) => json(`bab/${String(no).padStart(2, '0')}`);
export const btn = (href, t, main) => `<a class="btn${main ? ' utama' : ''}" href="${href}">${t}</a>`;
export const gagal = () => { $('#isi').innerHTML = '<section class="kosong"><h1 tabindex="-1">Halaman ini gagal dimuat</h1><p>Periksa sambungan internetmu, lalu coba lagi.</p><button class="btn utama" type="button" data-muat>Coba lagi</button></section>'; };
