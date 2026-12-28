// Menyusun materi dari materi/*.txt menjadi data/bab/NN.json dan data/daftar.json.
// Jalankan: node michi/tools/build.mjs
//   --baca        semua bacaan otomatis          --kata   kata yang muncul sebelum babnya
//   --bab 26-30   laporan untuk bab itu saja     --lihat  semua teks bab itu beserta furigananya
//   --ke FOLDER   tulis hasil ke folder lain (bawaan: data)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tokens, plain, KANJI, conj } from '../js/jp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = path.join(ROOT, 'materi');
const opt = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const OUT = opt('--ke') ? path.resolve(opt('--ke')) : path.join(ROOT, 'data');
const [dari, sampai] = (opt('--bab') || '1-50').split('-').map(Number);
const dalam = (l) => { const m = l.match(/bab (\d+)/); return !m || (+m[1] >= dari && +m[1] <= (sampai || dari)); };
const errors = [];
const err = (w, m) => errors.push(`${w}: ${m}`);

const read = (f) => fs.readFileSync(path.join(M, f), 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('//'));

// ---------- Kosakata ----------
const units = {};
for (const f of ['n5-goi.txt', 'n4-goi.txt']) {
  let u = null, group = '';
  for (const l of read(f)) {
    if (l.startsWith('==')) { u = +l.slice(2); units[u] = { no: u, goi: [] }; group = ''; continue; }
    if (l.startsWith('#')) { group = l.slice(1).trim(); continue; }
    const m = l.match(/^(.+?) = (.+)$/);
    if (!m) { err(f, 'baris tidak terbaca: ' + l); continue; }
    let [arti, ...cat] = m[2].split(' | ');
    let note = cat.join(' | ');
    let cls = '';
    const pick = (s) => s.replace(/\s*@(1|2|3|i|na)\b/, (_, c) => { cls = c; return ''; }).trim();
    arti = pick(arti); note = pick(note);
    units[u].goi.push({ w: m[1].replace(/\[な\]$/, ''), a: arti, n: note, c: cls, g: group, na: /\[な\]$/.test(m[1]) });
  }
}

// ---------- Kamus bacaan dari kosakata ----------
let unitNow = 0;
const intro = new Map(); // kanji+bacaan atau kata katakana -> bab pertama
const dict = new Map(); // kanji -> [{r, next}] ; next = kumpulan kana lanjutan yang cocok, null = bebas
const add = (k, r, next, pri) => {
  if (!dict.has(k)) dict.set(k, []);
  const list = dict.get(k);
  const id = k + r;
  if (unitNow && !(intro.get(id) <= unitNow)) intro.set(id, unitNow);
  const key = next ? [...next].sort().join('') : '';
  if (pri || !list.some((e) => e.r === r && e.key === key)) list.push({ r, next: next ? new Set(next) : null, key, pri });
};
const ROWS = ['わいうえおっ', 'かきくけこい', 'がぎぐげごい', 'さしすせそ', 'たちつてとっ', 'なにぬねのん', 'ばびぶべぼん', 'まみむめもん', 'らりるれろっ'];
for (const u of Object.values(units)) for (const g of u.goi) {
  unitNow = u.no;
  for (const w of plain(g.w).match(/[ァ-ヶー]{2,}/g) || []) if (!intro.has(w)) intro.set(w, unitNow);
  const tk = tokens(g.w);
  tk.forEach((t, i) => {
    if (!t.r) return;
    const after = tk[i + 1] && !tk[i + 1].r ? tk[i + 1].t : '';
    const verb = ['1', '2', '3'].includes(g.c) && i === tk.length - 2;
    if (verb && g.c === '1' && /^.ます$/.test(after)) add(t.t, t.r, ROWS.find((r) => r.includes(after[0]) && !(after[0] === 'い' && r[0] !== 'わ')) || after[0]);
    else if (verb && /^ます$/.test(after)) { if (t.t !== '来') add(t.t, t.r, 'まてたなるよろれらさ'); }
    else if (g.c === 'i' && after === 'い' && i === tk.length - 2) add(t.t, t.r, 'いくかけさそすみ');
    else if (g.c === '3' && after === 'します') add(t.t, t.r, null);
    else if (after && /^[ぁ-ん]/.test(after)) add(t.t, t.r, after[0]);
    else add(t.t, t.r, null);
  });
}
unitNow = 0;
add('来', 'き', 'まてたそ'); add('来', 'こ', 'なさよらい'); add('来', 'く', 'るれ');
for (const l of read('bacaan.txt')) {
  const m = l.match(/^(\S+) = (\S+?)(?: \/ (\S+))?$/);
  if (!m) { err('bacaan.txt', l); continue; }
  if (m[3]) add(m[1], m[2], m[3], true); else dict.set(m[1], [{ r: m[2], next: null, key: '!' }]);
}

const NAMA = new Set((fs.readFileSync(path.join(M, 'nama.txt'), 'utf8').match(/[ァ-ヶー]{2,}/g)) || []);
const early = [];
const used = new Map();
/** Beri furigana pada semua kanji yang belum bertanda. */
function ruby(s, where) {
  let out = '';
  const at = /^bab \d+ (ex|g|s|t|d|b|bq)$/.test(where) ? +where.split(' ')[1] : 0;
  const late = (id, show) => { if (at && intro.get(id) > at) early.push(`${where}: ${show} baru di bab ${intro.get(id)} | ${plain(s)}`); };
  if (at) for (const w of plain(s).match(/[ァ-ヶー]{2,}/g) || []) { if (!intro.has(w) && !NAMA.has(w)) early.push(`${where}: ${w} tidak ada di kosakata | ${plain(s)}`); else late(w, w); }
  for (const t of tokens(s)) {
    if (t.r) { late(t.t + t.r, t.t); out += `[${t.t}|${t.r}]`; continue; }
    let i = 0;
    const x = t.t;
    while (i < x.length) {
      if (!KANJI.test(x[i])) { out += x[i++]; continue; }
      let run = i;
      while (run < x.length && KANJI.test(x[run])) run++;
      let done = false;
      for (let e = run; e > i && !done; e--) {
        const k = x.slice(i, e), list = dict.get(k);
        if (!list) continue;
        const nx = x[e] || '';
        const ctx = list.filter((r) => r.next && r.next.has(nx));
        const free = list.filter((r) => !r.next);
        const cand = ctx.some((c) => c.pri) ? ctx.filter((c) => c.pri) : ctx.length ? ctx : free;
        let rs = [...new Set(cand.map((c) => c.r))];
        if (!rs.length && e === i + 1) { const all = [...new Set(list.map((c) => c.r))]; if (all.length === 1) rs = all; }
        if (!rs.length) continue;
        if (rs.length > 1) err(where, `bacaan ganda ${k}(${nx}) = ${rs.join('/')} di: ${x}`);
        if (k === '人' && /[ァ-ヶー]$/.test(x.slice(0, i))) rs[0] = 'じん';
        if (/[0-9]$/.test(x.slice(0, i))) rs[0] = { 人: 'にん', 月: 'がつ', 日: 'にち' }[k] || rs[0];
        if (k === '月' && x[i - 1] === 'か') rs[0] = 'げつ';
        late(k + rs[0], k);
        out += `[${k}|${rs[0]}]`;
        const key = `${k}${nx && /[ぁ-ん]/.test(nx) ? nx : ''} ${rs[0]}`;
        used.set(key, (used.get(key) || 0) + 1);
        i = e; done = true;
      }
      if (!done) { err(where, `belum ada bacaan: ${x.slice(i, run)}${x[run] || ''} di: ${x}`); out += x.slice(i, run); i = run; }
    }
  }
  return out;
}

const peran = Object.fromEntries(read('peran.txt').map((l) => l.split(' = ')));

// ---------- Materi ----------
const split = (s, d) => s.split(d).map((x) => x.trim());
const files = fs.readdirSync(M).filter((f) => /^materi-\d+\.txt$/.test(f)).sort();
for (const f of files) {
  let u = null, p = null;
  for (const l of read(f)) {
    if (l.startsWith('==')) {
      const [no, judul, sub] = split(l.slice(2), '|');
      u = Object.assign(units[+no], { judul, sub, goal: [], kanji: [], pola: [], g: [], s: [], t: [], d: [], q: [], b: [], bq: [], adegan: '', baca: '' });
      p = null; continue;
    }
    const m = l.match(/^\s*([a-z]+):\s*(.*)$/);
    if (!m) { err(f, 'baris tidak terbaca: ' + l); continue; }
    const [, k, v] = m, W = `bab ${u.no} ${k}`;
    const R = (s) => ruby(s, W);
    const pair = (s) => { const i = s.indexOf(' = '); if (i < 0) err(W, 'tanpa terjemahan: ' + s); return [R(s.slice(0, i).trim()), s.slice(i + 3).trim()]; };
    const quiz = (s, withArti) => {
      const [q, o, why = '', arti = ''] = split(s, '|');
      const opts = o ? split(o, ' / ').map(R) : [];
      if (opts.length < 2) err(W, 'pilihan kurang: ' + s);
      if (new Set(opts).size !== opts.length) err(W, 'pilihan kembar: ' + s);
      if (withArti && !arti) err(W, 'tanpa terjemahan: ' + s);
      return { q: R(q), o: opts, why: R(why), a: arti };
    };
    const qs = v.replace(/\[([^\[\]|]+)\|([^\[\]|]+)\]/g, '[$1\u0001$2]');
    const un = (x) => x.replace(/\u0001/g, '|');
    const Q = (withArti) => {
      const parts = split(qs, '|').map(un);
      const [q, o = '', why = '', arti = ''] = parts;
      const opts = split(o, ' / ').map(R);
      if (opts.length < 2) err(W, 'pilihan kurang: ' + v);
      if (new Set(opts).size !== opts.length) err(W, 'pilihan kembar: ' + v);
      if (withArti && !arti) err(W, 'tanpa terjemahan: ' + v);
      return { q: R(q), o: opts, why: R(why), a: arti };
    };
    switch (k) {
      case 'goal': u.goal.push(v); break;
      case 'kanji': {
        for (const e of split(v, ' ; ')) {
          const [c, a, kun, on] = split(e, ',');
          if (!on) err(W, 'data kanji kurang: ' + e);
          u.kanji.push({ c, a, kun: kun.replaceAll('/', '、'), on: on.replaceAll('/', '、') });
        }
        break;
      }
      case 'pola': { const [a, b] = split(qs, '|').map(un); p = { p: R(a), a: b || '', j: [], ex: [], aw: [], tb: null, urai: '' }; u.pola.push(p); break; }
      case 'jelas': p.j.push(R(v)); break;
      case 'ex': p.ex.push(pair(v)); break;
      case 'awas': p.aw.push(R(v)); break;
      case 'tabel': (p.tb ??= []).push(split(qs, ' ; ').map((r) => split(r, '|').map((c) => R(un(c))))); break;
      case 'g': { const x = Q(true); if (!x.q.includes('___')) err(W, 'tanpa ___: ' + v); u.g.push(x); break; }
      case 't': { const x = Q(false); if (x.o.length !== 4) err(W, 'tes harus 4 pilihan: ' + v); u.t.push(x); break; }
      case 's': { const [a, b] = pair(v); if (plain(a).split(/[ /]/).length < 3) err(W, 'terlalu pendek: ' + v); u.s.push([a, b]); break; }
      case 'adegan': u.adegan = v; break;
      case 'd': { const mm = v.match(/^([^:]+?): (.*)$/); if (!mm) { err(W, v); break; } if (!peran[mm[1]]) err(W, 'peran belum ada: ' + mm[1]); u.d.push([ruby(mm[1], 'peran'), ...pair(mm[2]), peran[mm[1]]]); break; }
      case 'q': u.q.push(Q(false)); break;
      case 'baca': u.baca = v; break;
      case 'b': u.b.push(pair(v)); break;
      case 'bq': u.bq.push(Q(false)); break;
      default: err(f, 'kunci tidak dikenal: ' + k);
    }
  }
}

// ---------- Pemeriksaan ----------
for (const u of Object.values(units)) {
  if (!u.judul) continue;
  const w = 'bab ' + u.no;
  if (!u.pola.length) err(w, 'tanpa pola');
  for (const p of u.pola) { if (!p.ex.length) err(w, 'pola tanpa contoh: ' + plain(p.p)); if (!p.j.length) err(w, 'pola tanpa penjelasan: ' + plain(p.p)); }
  if (u.g.length < 5) err(w, 'isian kurang: ' + u.g.length);
  if (u.s.length < 4) err(w, 'susun kalimat kurang: ' + u.s.length);
  if (u.t.length < 3) err(w, 'tes kurang: ' + u.t.length);
  if (u.d.length < 5 || !u.q.length) err(w, 'percakapan kurang');
  if (u.b.length < 3 || !u.bq.length) err(w, 'bacaan kurang');
  if (!u.goal.length || !u.kanji.length) err(w, 'tujuan atau kanji kosong');
  for (const g of u.goi) if (['1', '2', '3'].includes(g.c) && g.w.endsWith('ます') && !conj(g.w, +g.c, 'te')) err(w, 'tidak bisa diubah: ' + g.w);
}

// Urutan kalimat lain yang juga benar, dicocokkan dengan potongan soalnya.
const rapat = (x) => plain(x).replace(/[\s/]/g, ''), lain = new Map(read('urutan.txt').map((l) => { const [a, b] = l.split(' = '); return [a.trim(), b.split('|').map((x) => x.trim())]; }));
for (const u of Object.values(units)) for (const s of u.s || []) {
  const k = rapat(s[0]), more = lain.get(k);
  if (!more) continue;
  lain.delete(k);
  for (const m of more) if ([...m].sort().join('') !== [...k].sort().join('')) err('bab ' + u.no, 'urutan.txt tidak cocok: ' + m);
  s[2] = more;
}
for (const k of lain.keys()) err('urutan.txt', 'kalimatnya tidak ada di materi: ' + k);

if (process.argv.includes('--baca')) console.log([...used].sort((a, b) => a[0].localeCompare(b[0], 'ja')).map(([k, n]) => k + (n > 1 ? '×' + n : '')).join('  '));
if (process.argv.includes('--kata')) { const e = early.filter(dalam); console.log(e.join('\n') + `\n${e.length} kata terlalu cepat`); }
if (process.argv.includes('--lihat')) for (const u of Object.values(units).filter((x) => x.judul && dalam('bab ' + x.no))) {
  const cari = (o) => typeof o === 'string' ? (KANJI.test(o) ? console.log(`${u.no} ${o}`) : 0) : o && typeof o === 'object' ? Object.values(o).forEach(cari) : 0;
  for (const k of ['pola', 'g', 's', 't', 'd', 'q', 'b', 'bq']) cari(u[k]);
}
// Tanda bunpou di contoh kalimat: [awal, akhir, ...] dihitung pada tulisan yang sudah berfurigana.
const tanda = new Map(read('tanda.txt').map((l) => { const [k, ...x] = l.split('|').map((y) => y.trim()); return [k, x]; }));
for (const u of Object.values(units).filter((x) => x.judul)) u.pola.forEach((p, k) => {
  const id = `${u.no}.${k}`, W = `bab ${u.no} tanda`, kol = tanda.get(id); tanda.delete(id); if (!kol) return err(W, `belum ada tanda untuk ${id}`);
  if (kol.length > 1 && kol.length !== p.ex.length) err(W, `${id}: ${kol.length} kolom untuk ${p.ex.length} contoh`);
  p.ex.forEach((e, n) => {
    const isi = kol.length > 1 ? kol[n] : kol[0]; if (!isi || isi === '-') return;
    const peta = [], polos = []; // posisi tiap huruf polos di tulisan asli; kanji berfurigana tidak boleh terbelah
    for (const m of e[0].matchAll(/\[([^|\]]+)\|[^\]]+\]|[^]/g)) { const h = m[1] || m[0]; [...h].forEach((c, i) => { polos.push(c); peta.push([m.index, m.index + m[0].length, i === 0, i === [...h].length - 1]); }); }
    const t = polos.join(''), r = []; let dari = 0;
    for (const x of isi.split(';')) {
      const q = x.trim(), g = q.replace(/[{}]/g, ''), a = Math.max(0, q.indexOf('{')), b = q.includes('}') ? q.indexOf('}') - 1 : g.replace(/、$/, '').length, i = t.indexOf(g, dari);
      if (i < 0) { err(W, `${id} contoh ${n + 1}: "${q}" tidak ada di: ${t}`); continue; }
      if (!peta[i + a][2] || !peta[i + b - 1][3]) err(W, `${id} contoh ${n + 1}: "${q}" membelah furigana di: ${e[0]}`);
      r.push(peta[i + a][0], peta[i + b - 1][1]); dari = i + b;
    }
    e[2] = r;
  });
});
for (const k of tanda.keys()) err('tanda', `${k} tidak ada polanya`);

const lapor = errors.filter(dalam);
console.log(lapor.length ? lapor.join('\n') + `\n${lapor.length} masalah` : 'Materi bersih');

const done = Object.values(units).filter((u) => u.judul);
fs.mkdirSync(path.join(OUT, 'bab'), { recursive: true });
const daftar = [];
// Tiga contoh kata tiap kanji: dari bab ini dulu, lalu bab sebelumnya, lalu bab sesudahnya.
const semua = done.flatMap((u) => u.goi.filter((g) => plain(g.w).length < 9 && !/[～…。]/.test(g.w)).map((g) => [u.no, g.w, g.a]));
for (const u of done) for (const k of u.kanji) k.k = semua.filter((g) => plain(g[1]).includes(k.c)).map((g) => [g[0] === u.no ? 0 : g[0] < u.no ? 1 : 2, Math.abs(g[0] - u.no), g]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).slice(0, 3).map((x) => [x[2][1], x[2][2]]);
// Satu contoh kalimat tiap kata: dari bab ini dulu, lalu bab sebelumnya, lalu bab sesudahnya yang paling dekat.
const kalimat = done.flatMap((u) => [...u.pola.flatMap((p) => p.ex).filter((x) => !/→/.test(x[0]) && /[。？！]$/.test(x[0])), ...u.b, ...u.s.map((x) => [x[0].replace(/ ?\/ ?/g, ' '), x[1]]), ...u.g.filter((x) => x.q.includes('___') && x.a).map((x) => [x.q.replace('___', x.o[0]), x.a]), ...u.d.map((d) => [d[1], d[2]])].map(([j, i], n) => ({ no: u.no, j, i, n, p: plain(j).length, k: j.split(' ').flatMap((x) => x.split(/(?<=[。、！？」])/)).map((x) => x.replace(/[「」。、！？…]/g, '')) })));
const BARIS = { い: 'わいうえおっ', き: 'かきくけこい', ぎ: 'がぎぐげごい', し: 'さしすせそ', ち: 'たちつてとっ', に: 'なにぬねのん', び: 'ばびぶべぼん', み: 'まみむめもん', り: 'らりるれろっ' };
const AKHIRAN = /^(からは|までに|には|では|とは|にも|でも|から|まで|より|です|でした|だった|じゃ|は|が|を|に|で|へ|と|も|の|か|や|ね|よ|な|だ|さん)*$/;
const aman = (x) => x.replace(/[[\]|]/g, '\\$&');
/** Pola untuk mengenali kata ini di dalam kalimat, termasuk bentuk kata kerja dan sifatnya. */
function pengenal(g) {
  const w = g.w.replace(/[～…。]/g, '').trim(); if (!w || w.includes('/') || (plain(w).length < 2 && !KANJI.test(plain(w)))) return null;
  const v = ['1', '2', '3'].includes(g.c) && w.endsWith('ます') && w.slice(0, -2);
  if (w.includes(' ')) { const akhir = w.split(' ').at(-1); return { teks: v ? w.slice(0, w.length - akhir.length) + (/^(\[[^\]]+\])?/.exec(akhir)[0] || akhir.slice(0, -2)) : w }; }
  if (v) { if (/\[来\|き\]$/.test(v)) return { re: /^\[来\|[きくこ]\]/ }; if (g.c === '3') return { re: new RegExp(`^${aman(v.slice(0, -1))}(し|す|せ|さ|$)`) };
    if (g.c === '2') return { re: new RegExp(`^${aman(v)}(ま|な|た|て|る|ら|れ|よ|ろ|ず|$)`) }; return { re: new RegExp(`^${aman(v.slice(0, -1))}[${BARIS[v.at(-1)] || v.at(-1)}]`) }; }
  if (/い$/.test(w) && w.includes('[') && !w.endsWith(']') && !g.na) return { re: new RegExp(`^${aman(w.slice(0, -1))}[いくかさそ]`) };
  return { re: new RegExp(`^お?${aman(w)}(.*)$`), nama: true };
}
const kembar = new Map(); for (const u of done) for (const g of u.goi) kembar.set(g.w, (kembar.get(g.w) || 0) + 1);
let adaContoh = 0;
for (const u of done) for (const g of u.goi) {
  const p = pengenal(g); if (!p) continue; let best = null, skor = 1e9;
  for (const k of kalimat) {
    if (kembar.get(g.w) > 1 && k.no !== u.no) continue;
    const n = (k.no === u.no ? 0 : k.no < u.no ? 100 + (u.no - k.no) : 300 + (k.no - u.no) * 4) + Math.abs(k.p - 16); if (n >= skor) continue;
    const t = p.teks ? (k.j.includes(p.teks) ? p.teks : '') : k.k.find((x) => { const m = p.re.exec(x); return m && (!p.nama || AKHIRAN.test(m[1])); }); if (!t) continue;
    best = [k.j, k.i, t]; skor = n;
  }
  if (best) { g.x = best; adaContoh++; }
}
console.log(`${adaContoh} kata punya contoh kalimat`);
for (const u of done) {
  for (const g of u.goi) for (const k of ['n', 'c', 'g']) if (!g[k]) delete g[k];
  for (const g of u.goi) if (!g.na) delete g.na;
  fs.writeFileSync(path.join(OUT, 'bab', String(u.no).padStart(2, '0') + '.json'), JSON.stringify(u));
  daftar.push({ no: u.no, judul: u.judul, sub: u.sub, goi: u.goi.length, pola: u.pola.map((p) => plain(p.p)), kanji: u.kanji.map((k) => k.c).join('') });
}
fs.writeFileSync(path.join(OUT, 'daftar.json'), JSON.stringify(daftar));
// Berkas kecil untuk pencarian: semua kata dan pola tanpa membuka 50 bab.
fs.writeFileSync(path.join(OUT, 'kamus.json'), JSON.stringify({
  kata: done.flatMap((u) => u.goi.map((g) => [u.no, g.w, g.a])),
  pola: done.flatMap((u) => u.pola.map((p, i) => [u.no, p.p, p.a, i])),
}));
const sum = (f) => done.reduce((n, u) => n + f(u), 0);
console.log(`${done.length} bab, ${sum((u) => u.goi.length)} kata, ${sum((u) => u.pola.length)} pola, ${sum((u) => u.pola.reduce((n, p) => n + p.ex.length, 0))} contoh, ${sum((u) => u.g.length + u.s.length + u.t.length + u.q.length + u.bq.length)} soal tertulis, ${new Set(done.flatMap((u) => u.kanji.map((k) => k.c))).size} kanji`);
process.exitCode = errors.length ? 1 : 0;
