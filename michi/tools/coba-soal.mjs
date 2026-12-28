// Membuat soal otomatis dari semua bab berkali-kali dan mencari yang rusak. Jalankan: node michi/tools/coba-soal.mjs [folder data]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
globalThis.addEventListener ??= () => {}; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.speechSynthesis = { getVoices: () => [{ lang: 'ja-JP', name: 'x' }] };
const S = await import('../js/soal.mjs'); const { plain, kana, ime, toHira } = await import('../js/jp.mjs');
const D = process.argv[2] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');
const U = fs.readdirSync(D + '/bab').sort().map((f) => JSON.parse(fs.readFileSync(`${D}/bab/${f}`)));
const bad = new Map(), note = (w, m) => bad.set(w + ' ' + m, 1); let n = 0;
const cek = (where, q) => {
  n++;
  if (q.jenis === 'pilih') {
    const t = q.opsi.map((o) => o.jp ?? o.id);
    if (q.opsi.filter((o) => o.ok).length !== 1) note(where, 'jawaban benar bukan satu: ' + q.tanya);
    if (new Set(t).size !== t.length) note(where, `pilihan kembar: ${t.join(' | ')}`);
    if (t.length < 3) note(where, `pilihan kurang: ${q.soal || q.soalId} -> ${t.join(' | ')}`);
    if (q.tanya.includes('artinya') && q.kata && !q.opsi.some((o) => o.jp)) { const b = S.senses(q.opsi.find((o) => o.ok).id); for (const o of q.opsi) if (!o.ok && S.senses(o.id).some((x) => b.includes(x))) note(where, `dua arti sama: ${b} | ${o.id}`); }
    if (t.some((x) => !x)) note(where, 'pilihan kosong ' + JSON.stringify(q));
  }
  if (q.jenis === 'ketik') for (const b of q.benar) if (!/^[ぁ-んー]+$/.test(b)) note(where, 'ketikan bukan kana: ' + b);
  if (q.jenis === 'susun' && !q.benar.includes(plain(q.jawab).replace(/\s/g, ''))) note(where, 'susunan tidak cocok ' + q.jawab);
};
const kali = +process.argv[3] || 6;
for (const u of U) {
  const w = S.words(u);
  for (let i = 0; i < kali; i++) {
    S.learn(w.slice(0, 8), w).filter((q) => q.jenis !== 'kenal').forEach((q) => cek(`bab ${u.no} hafal`, q));
    w.forEach((g) => { cek(`bab ${u.no} arti`, S.Q.arti(g, w)); cek(`bab ${u.no} jepang`, S.Q.jepang(g, w)); });
    S.mix(u).forEach((q) => cek(`bab ${u.no} latihan`, q)); S.test(u).forEach((q) => cek(`bab ${u.no} tes`, q));
    for (const [k, d] of Object.entries(S.DRILLS)) if (!d.dari || u.no >= d.dari) { const l = d.buat(u); if (!l.length) note(`bab ${u.no}`, k + ' kosong'); l.forEach((q) => cek(`bab ${u.no} ${k}`, q)); }
  }
}
for (const r of [U.filter((u) => u.no < 26), U.filter((u) => u.no > 25)]) for (let i = 0; i < 10; i++) S.mock(r).forEach((q) => cek('ujian', q));
console.log([...bad.keys()].slice(0, 60).join('\n')); console.log(`${n} soal dibuat, ${bad.size} masalah`);
if (process.argv.includes('--urut')) for (const u of U) for (const s of u.s) { const o = S.orders(s[0]); if (o.length > 1) console.log(u.no, plain(s[0]), '=>', o.length); }
