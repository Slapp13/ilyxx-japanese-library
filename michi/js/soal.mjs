// Menyusun soal dari materi bab. Setiap soal: { jenis, tanya, soal, ... } dan dijalankan oleh sesi.mjs.
import { plain, kana, tokens, KANJI, toHira, conj, FORM_NAMES } from './jp.mjs';
import { wordId } from './store.mjs';
import { shuffle, pick, canSpeak } from './ui.mjs';

const uniq = (a, f) => { const s = new Set(); return a.filter((x) => { const k = f(x); return s.has(k) ? false : s.add(k); }); };
const hasKanji = (w) => KANJI.test(plain(w));
const reading = (w) => toHira(kana(w)).replace(/[～…。？！、\s\[\]]/g, '');
export const showWord = (g) => g.w + (g.na ? '[な]' : '');

/** Kata satu bab, lengkap dengan id untuk ulangan. */
export const words = (u) => u.goi.map((g) => ({ ...g, no: u.no, id: wordId(u.no, g.w) }));

/** "beliau, orang itu" punya dua arti. Kata lain yang berbagi salah satunya tidak boleh menjadi pilihan salah. */
export const senses = (a) => a.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\*\*|["“”~.?!…]/g, '').split(/[,;/]| atau /).map((x) => x.replace(/\s+/g, ' ').trim().replace(/^(sudah|sedang) /, '')).filter(Boolean);
const shares = (a, b) => { const s = senses(a); return senses(b).some((x) => s.includes(x)); };

/** Pilihan salah: didahulukan kata sejenis supaya tidak mudah ditebak. */
function others(g, pool, n, key) {
  const mine = key(g);
  const same = (x) => (x.c === g.c ? 2 : 0) + (x.g === g.g && x.no === g.no ? 1 : 0) + Math.random();
  return uniq(pool.filter((x) => key(x) !== mine && !shares(x.a, g.a) && reading(x.w) !== reading(g.w)), key)
    .map((x) => [same(x), x]).sort((a, b) => b[0] - a[0]).slice(0, n).map((x) => x[1]);
}
const options = (good, bad) => shuffle([{ ok: true, ...good }, ...bad]);

export const Q = {
  arti: (g, pool) => ({ jenis: 'pilih', tanya: 'Apa artinya?', soal: showWord(g), besar: true, suara: g.w, kata: g.id,
    opsi: options({ id: g.a }, others(g, pool, 3, (x) => x.a).map((x) => ({ id: x.a }))), jawab: `${showWord(g)}`, arti: g.a, why: g.n }),
  jepang: (g, pool) => ({ jenis: 'pilih', tanya: 'Apa bahasa Jepangnya?', soalId: g.a, kata: g.id, suaraAkhir: g.w,
    opsi: options({ jp: showWord(g) }, others(g, pool, 3, (x) => x.w).map((x) => ({ jp: showWord(x) }))), jawab: showWord(g), arti: g.a, why: g.n }),
  dengar: (g, pool) => ({ jenis: 'pilih', tanya: 'Dengarkan, lalu pilih artinya.', suara: g.w, dengar: true, kata: g.id,
    opsi: options({ id: g.a }, others(g, pool, 3, (x) => x.a).map((x) => ({ id: x.a }))), jawab: showWord(g), arti: g.a, why: g.n }),
  ketik: (g) => ({ jenis: 'ketik', tanya: hasKanji(g.w) ? 'Ketik cara bacanya.' : 'Ketik dalam huruf Jepang.', soal: hasKanji(g.w) ? plain(g.w) : '', soalId: g.a, kata: g.id,
    benar: g.na ? [reading(g.w), reading(g.w) + 'な'] : [reading(g.w)], suaraAkhir: g.w, jawab: showWord(g), arti: g.a, why: g.n }),
  // Gaya JLPT: cara baca kanji.
  baca: (g, pool) => {
    const good = reading(g.w), tail = tailOf(g.w);
    const near = pool.filter((x) => x !== g && hasKanji(x.w));
    const real = near.map((x) => reading(x.w)).filter((r) => r.endsWith(tail) && Math.abs(r.length - good.length) < 2);
    const swap = near.flatMap((x) => tokens(x.w).filter((t) => t.r).map((t) => t.r + tail)).filter((r) => Math.abs(r.length - good.length) < 2);
    const bad = uniq([...twist(good.slice(0, good.length - tail.length)).map((x) => x + tail), ...shuffle(real), ...shuffle(swap), ...shuffle(pool.map((x) => reading(x.w)))], (x) => x)
      .filter((x) => x && x !== good && x.length < 9);
    return { jenis: 'pilih', tanya: 'Bagaimana cara membacanya?', soal: plain(g.w), besar: true, kata: g.id, suaraAkhir: g.w,
      opsi: options({ jp: good }, bad.slice(0, 3).map((x) => ({ jp: x }))), jawab: g.w, arti: g.a };
  },
  // Gaya JLPT: tulisan kanji yang tepat.
  tulis: (g, pool) => ({ jenis: 'pilih', tanya: 'Bagaimana tulisan kanjinya?', soal: kana(g.w), besar: true, soalId: g.a, kata: g.id,
    opsi: options({ jp: plain(g.w) }, others(g, pool.filter((x) => hasKanji(x.w)), 3, (x) => plain(x.w)).map((x) => ({ jp: plain(x.w) }))), jawab: g.w, arti: g.a }),
};
/** Bacaan salah yang mirip: bunyi panjang hilang atau bertambah, dakuten berubah, っ hilang. */
const tailOf = (w) => { const t = tokens(w).at(-1); return t.r ? '' : reading(t.t); };
function twist(r) {
  const out = [];
  const D = 'かがきぎくぐけげこごさざしじすずせぜそぞただちぢつづてでとど', sw = (c) => { const i = D.indexOf(c); return i < 0 ? c : D[i ^ 1]; };
  if (/っ/.test(r)) out.push(r.replace('っ', ''), r.replace('っ', 'つ'));
  if (/[おこそとのほもよろごぞどょゅうくすつぬふむゆる]う/.test(r)) out.push(r.replace(/([ょゅおこそとのほもよろごぞどくすつぬふむゆる])う/, '$1'));
  else if (/[ょゅ]/.test(r)) out.push(r.replace(/([ょゅ])/, '$1う'));
  for (let i = 1; i < r.length && out.length < 4; i++) if (D.includes(r[i]) && !(r[i - 1] === 'っ')) { out.push(r.slice(0, i) + sw(r[i]) + r.slice(i + 1)); break; }
  return shuffle(out).slice(0, 2);
}
const kanjiWords = (ws) => ws.filter((g) => hasKanji(g.w) && plain(g.w).length <= 6 && !/[～…。]/.test(g.w));
const typable = (ws) => ws.filter((g) => { const r = reading(g.w); return /^[ぁ-んー]+$/.test(r) && r.length > 1 && r.length <= 8 && !/[～…。、]/.test(g.w); });

// ---- Isian dan pilihan tertulis ----
export const written = (g, tanya = 'Lengkapi kalimatnya.') => ({ jenis: 'pilih', tanya, soal: g.q, isian: g.q.includes('___'),
  opsi: options({ jp: g.o[0] }, g.o.slice(1).map((x) => ({ jp: x }))), jawab: g.q.replace('___', g.o[0]), arti: g.a, why: g.why, sebaris: true });
const JA = /[\u3041-\u30ff\u4e00-\u9fff]/;
/** Soal tentang teks: percakapan atau bacaan. */
export const about = (q, teks) => ({ jenis: 'pilih', tanya: 'Jawab menurut teksnya.', teks, ...(JA.test(plain(q.q)) ? { soal: q.q } : { soalId: q.q }),
  opsi: options(JA.test(plain(q.o[0])) ? { jp: q.o[0] } : { id: q.o[0] }, q.o.slice(1).map((x) => (JA.test(plain(x)) ? { jp: x } : { id: x }))), jawab: q.o[0], bukti: q.why });

// ---- Susun kalimat ----
const strip = (s) => plain(s).replace(/[\s/]/g, '');
const chunksOf = (s) => s.split('/').map((x) => x.trim()).filter(Boolean);
const tilesOf = (s) => s.split(/[\s/]+/).filter(Boolean);
const TIME = /^(きのう|きょう|あした|あさって|おととい|けさ|ゆうべ|今|今晩|今夜|毎[日朝晩週月年]|[先今来][週月年]|去年|今年|いつも)$/;
const ADVERB = /^(とても|どうも|もっと|きっと|ずっと|ちょっと|やっと|ほんとうに|本当に|特に|すぐに|自由に|絶対に|非常に|もっとも)$/;
/** Urutan lain yang tetap benar: frasa berpartikel boleh bertukar tempat, predikat tetap di akhir. */
export function orders(s) {
  const groups = [[]];
  for (const t of tilesOf(s)) { groups.at(-1).push(t); const w = plain(t); if (TIME.test(w) || (/(は|が|を|に|で|へ|と|も|から|まで|、)$/.test(w) && !ADVERB.test(w))) groups.push([]); }
  if (!groups.at(-1).length) groups.pop();
  const main = strip(s), last = groups.pop();
  if (groups.length < 2 || groups.length > 5) return [main];
  const verbish = (t) => /(た|だ|る|て|ない|ます|う|く|つ|ぶ|む|ば|ら|れ|ろ|かも|なの|[るすくぐつぬぶむうい]の|[るすくぐつぬぶむう]な|ので|のに|とおり|よう|ため|まえ|とき)$/.test(plain(t).replace(/(は|が|を|に|で|へ|と|から|まで|、)$/, '')) || /[\u4e00-\u9fff]んで$/.test(plain(t)) || /[、」「]/.test(t);
  if (groups.flat().some((t) => !TIME.test(plain(t).replace(/(は|も|から|まで)$/, '')) && verbish(t))) return [main];
  const perm = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));
  return [main, ...perm(groups).map((g) => strip([...g, last].flat().join(''))).filter((x) => x !== main)];
}
/** Urutan wajar lain yang tidak bisa ditebak dari partikelnya ditulis di materi/urutan.txt dan ikut sebagai unsur ketiga. */
export const allOrders = ([s, , more = []]) => [...new Set([...orders(s), ...more])];
export const order = ([s, a, more], listen = false) => ({ jenis: 'susun', tanya: listen ? 'Dengarkan, lalu susun kalimatnya.' : 'Susun menjadi kalimat.', soalId: listen ? '' : a, suara: listen ? s.replace(/\//g, '') : '', dengar: listen,
  kepingan: shuffle(tilesOf(s)), benar: listen ? [strip(s)] : allOrders([s, a, more]), jawab: s.replace(/ ?\/ ?/g, ' '), arti: a, suaraAkhir: s.replace(/\//g, '') });
/** Soal ★ gaya JLPT, hanya kalau urutannya tidak bisa ditafsirkan dua cara. */
export function star([s, a, more]) {
  const c = chunksOf(s);
  if (c.length < 4 || allOrders([s, a, more]).length > 1) return null;
  const from = Math.floor(Math.random() * (c.length - 3)), four = c.slice(from, from + 4);
  if (new Set(four.map(plain)).size < 4) return null;
  const at = 1 + Math.floor(Math.random() * 2);
  return { jenis: 'pilih', tanya: 'Susun keempat potongan. Mana yang masuk ke tempat ★?', bintang: true,
    soal: [...c.slice(0, from), ...four.map((_, i) => (i === at ? '＿★＿' : '＿＿＿')), ...c.slice(from + 4)].join(' '),
    opsi: options({ jp: four[at] }, four.filter((_, i) => i !== at).map((x) => ({ jp: x }))), jawab: c.join(' '), arti: a };
}

// ---- Mendengar kalimat ----
export const hear = ([s, a], pool) => ({ jenis: 'pilih', tanya: 'Dengarkan, lalu pilih artinya.', suara: s, dengar: true,
  opsi: options({ id: a }, pick(uniq(pool.filter((x) => x[1] !== a), (x) => x[1]), 3).map((x) => ({ id: x[1] }))), jawab: s, arti: a });

// ---- Perubahan kata kerja ----
const FORM_FROM = { te: 14, nai: 17, jisho: 18, ta: 19, nakatta: 20, kanou: 27, ikou: 31, meirei: 33, kinshi: 33, ba: 35, ukemi: 37, shieki: 48 };
export const formsUpTo = (no) => Object.keys(FORM_FROM).filter((f) => FORM_FROM[f] <= no);
export const formsAt = (no) => Object.keys(FORM_FROM).filter((f) => FORM_FROM[f] === no);
const VOWEL = { い: 'わいうえお', き: 'かきくけこ', ぎ: 'がぎぐげご', し: 'さしすせそ', ち: 'たちつてと', に: 'なにぬねの', び: 'ばびぶべぼ', み: 'まみむめも', り: 'らりるれろ' };
const TAIL1 = { nai: 'ない', nakatta: 'なかった', kanou: 'ます', ikou: 'う', ba: 'ば', ukemi: 'れます', shieki: 'せます', jisho: '', meirei: '', kinshi: 'な' };
/** Bentuk salah yang biasa dibuat pelajar. */
function wrongForms(w, k, f, right) {
  const stem = w.slice(0, -2), b = stem.slice(0, -1), last = stem.slice(-1), out = [];
  if (f === 'te' || f === 'ta') {
    const e = f === 'te' ? ['て', 'で'] : ['た', 'だ'], base = k === 2 ? stem : b;
    out.push(`${base}っ${e[0]}`, `${base}ん${e[1]}`, `${base}い${e[0]}`, `${base}し${e[0]}`, stem + e[0]);
  } else {
    const other = conj(w, k === 2 ? 1 : 2, f); if (other) out.push(other);
    if (k === 1 && VOWEL[last]) for (const v of VOWEL[last]) out.push(b + v + TAIL1[f]);
    else if (k === 2) for (const v of 'らりるれ') out.push(stem + v + TAIL1[f]);
    else for (const g of ['ukemi', 'shieki', 'kanou', 'ikou', 'nai', 'ba', 'jisho', 'te']) if (g !== f) { const x = conj(w, k, g); if (x) out.push(x); }
  }
  const real = new Set(['kanou', 'ukemi'].includes(f) ? [conj(w, k, 'kanou'), conj(w, k, 'ukemi')].filter((x) => x && plain(x) === plain(right)).map(plain) : [plain(right)]);
  return uniq(shuffle(out.filter((x) => x && !real.has(plain(x)) && plain(x) !== plain(w))), plain).slice(0, 3);
}
const POLITE = /召し上がり|いらっしゃい|おっしゃい|なさい|くださいます|ご覧|(^|て )おります|参り|^申します|いたします|拝見|存じ|伺い|目に かかり|いただき/;
/** Kejadian yang tidak dikendalikan kemauan, jadi tidak punya bentuk bisa, perintah, dan sejenisnya. */
const HAPPENS = /^(できます|わかります|あります|要ります|かかります|なります|降ります|晴れます|曇ります|吹きます|咲きます|変わります|治ります|直ります|困ります|足ります|違います|似ます|増えます|減ります|上がります|下がります|続きます|乾きます|ぬれます|慣れます|疲れます|太ります|やせます|落ちます|倒れます|燃えます|消えます|つきます|開きます|閉まります|込みます|すきます|外れます|止まります|売れます|切れます|とれます|生まれます|鳴ります|届きます|焼けます|壊れます|割れます|折れます|破れます|汚れます|見えます|聞こえます|滑ります|転びます|沸きます|冷えます|育ちます|決まります|見つかります|掛かります|始まります|終わります|かないます|間に 合います|亡くなります|成功します|失敗します|故障します|びっくりします|がっかりします|安心します|緊張します|します)$|なくなります|になります|に なります|しています|て います$/;
const WILL = new Set(['kanou', 'ikou', 'meirei', 'kinshi', 'ukemi', 'shieki']);
export const conjugable = (ws) => ws.filter((g) => ['1', '2', '3'].includes(g.c) && g.w.endsWith('ます') && !/[～…。]/.test(g.w) && !POLITE.test(plain(g.w)));
export function verb(g, f, typed = false) {
  const right = conj(g.w, +g.c, f);
  if (!right) return null;
  const base = { tanya: `Ubah ke ${FORM_NAMES[f][1].toLowerCase()}.`.replace('て', ' て').replace(/ {2,}/g, ' '), soal: g.w, besar: true, jawab: right, arti: g.a, suaraAkhir: right, why: /^(\S+ )?あります$/.test(g.w) && /^naka|^nai/.test(f) ? 'あります tidak beraturan di bentuk ini.' : `Golongan ${g.c}.` };
  if (typed) return { ...base, jenis: 'ketik', benar: [reading(right)] };
  const bad = wrongForms(g.w, +g.c, f, right);
  return bad.length < 3 ? null : { ...base, jenis: 'pilih', opsi: options({ jp: right }, bad.map((x) => ({ jp: x }))) };
}
/** Beberapa soal bentuk kata kerja, bentuk bab ini didahulukan. */
export function verbs(ws, no, n, typed = false) {
  const now = formsAt(no), all = formsUpTo(no);
  if (!all.length) return [];
  const list = shuffle(conjugable(ws)), out = [];
  for (let i = 0; out.length < n && i < list.length * 2; i++) {
    const f = (now.length ? now : all)[Math.floor(Math.random() * (now.length || all.length))];
    if (WILL.has(f) && HAPPENS.test(plain(list[i % list.length].w))) continue;
    const q = verb(list[i % list.length], f, typed);
    if (q && !out.some((x) => plain(x.jawab) === plain(q.jawab))) out.push(q);
  }
  return out;
}

// ---- Rangkaian soal ----
export const PER = 8; // banyak kata baru sekali duduk
/** Mengenal kata baru: lihat dulu, lalu tiga putaran yang makin sulit. */
export function learn(batch, pool) {
  const out = [], half = Math.ceil(batch.length / 2);
  for (const part of [batch.slice(0, half), batch.slice(half)]) {
    if (!part.length) continue;
    out.push({ jenis: 'kenal', tanya: 'Kata baru', kata: part });
    out.push(...shuffle(part).map((g) => Q.arti(g, pool)));
  }
  const ears = canSpeak(), t = new Set(typable(batch).map((g) => g.id));
  out.push(...shuffle(batch).map((g, i) => (ears && i % 3 === 0 ? Q.dengar(g, pool) : Q.jepang(g, pool))));
  out.push(...pick(batch.filter((g) => t.has(g.id)), 4).map((g) => Q.ketik(g)));
  return out;
}
/** Ulangan: makin hafal, makin sulit soalnya. */
export function review(list, pool, boxOf) {
  return shuffle(list).map((g) => {
    const b = boxOf(g.id);
    if (b <= 0) return Q.arti(g, pool);
    if (b === 1) return canSpeak() ? Q.dengar(g, pool) : Q.jepang(g, pool);
    if (b === 2 || !typable([g]).length) return Q.jepang(g, pool);
    return Q.ketik(g);
  });
}
const examples = (u) => u.pola.flatMap((p) => p.ex).filter((x) => !/→|……/.test(x[0]));
export const DRILLS = {
  isi: { nama: 'Isi kalimat', ket: 'Pilih kata atau bentuk yang tepat', buat: (u) => u.g.map((g) => written(g)) },
  susun: { nama: 'Susun kalimat', ket: 'Urutkan potongan menjadi kalimat', buat: (u) => u.s.map((s) => order(s)) },
  dengar: { nama: 'Dengar', ket: 'Pahami dan tulis kalimat yang diucapkan', perluSuara: true, buat: (u) => [...pick(examples(u), 5).map((e) => hear(e, examples(u))), ...pick(u.s, 3).map((s) => order(s, true))] },
  bentuk: { nama: 'Ubah kata kerja', ket: 'Ketik bentuk yang diminta', dari: 14, buat: (u) => verbs(words(u), u.no, 10, true) },
  tulis: { nama: 'Baca dan tulis kanji', ket: 'Cara baca, tulisan, dan ketikan', buat: (u) => { const w = words(u), k = kanjiWords(w); return [...pick(k, 4).map((g) => Q.baca(g, w)), ...pick(k, 4).map((g) => Q.tulis(g, k)), ...pick(typable(k), 4).map((g) => Q.ketik(g))]; } },
};
export function mix(u) {
  const w = words(u), ex = examples(u), out = [...DRILLS.isi.buat(u)];
  out.push(...verbs(w, u.no, formsAt(u.no).length ? 4 : 2));
  out.push(...DRILLS.susun.buat(u));
  if (canSpeak() && ex.length > 3) out.push(...pick(ex, 3).map((e) => hear(e, ex)));
  out.push(...pick(typable(kanjiWords(w)), 2).map((g) => Q.ketik(g)));
  return out;
}
const part = (bagian, list) => list.filter(Boolean).map((q) => ({ ...q, bagian }));
export const talk = (u) => ({ judul: u.adegan, baris: u.d });
export const read = (u) => ({ judul: u.baca, baris: u.b });
export function test(u) {
  const w = words(u), k = kanjiWords(w), ex = examples(u);
  return [
    ...part('Huruf dan kosakata', [...pick(k, 3).map((g) => Q.baca(g, w)), ...pick(k, 2).map((g) => Q.tulis(g, k)), ...pick(w, 3).map((g) => Q.jepang(g, w))]),
    ...part('Tata bahasa', [...u.t.map((t) => written(t, 'Pilih yang paling tepat.')), ...pick(u.s.map(star).filter(Boolean), 2)]),
    ...part('Membaca', u.bq.map((q) => about(q, read(u)))),
    ...(canSpeak() && ex.length > 3 ? part('Mendengarkan', pick(ex, 3).map((e) => hear(e, ex))) : []),
  ];
}
/** Ujian coba satu tingkat, dibuat dari beberapa bab sekaligus. */
export function mock(units) {
  const w = units.flatMap(words), k = kanjiWords(w), ex = units.flatMap(examples);
  const reads = pick(units, 3), talks = pick(units.filter((u) => !reads.includes(u)), 3);
  return [
    ...part('Huruf dan kosakata', [...pick(k, 6).map((g) => Q.baca(g, k)), ...pick(k, 5).map((g) => Q.tulis(g, k)), ...pick(w, 5).map((g) => Q.jepang(g, w))]),
    ...part('Tata bahasa', [...pick(units.flatMap((u) => u.t), 10).map((t) => written(t, 'Pilih yang paling tepat.')), ...pick(units.flatMap((u) => u.s).map(star).filter(Boolean), 4)]),
    ...part('Membaca', reads.flatMap((u) => u.bq.map((q) => about(q, read(u))))),
    ...(canSpeak() ? part('Mendengarkan', [...pick(ex, 5).map((e) => hear(e, ex)), ...talks.flatMap((u) => u.q.slice(0, 1).map((q) => ({ ...about(q), tanya: 'Dengarkan percakapannya, lalu jawab.', percakapan: u.d, adegan: u.adegan })))]) : []),
  ];
}
