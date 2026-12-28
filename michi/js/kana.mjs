// Data dan latihan huruf kana.
import { romaji, toHira } from './jp.mjs';
import { shuffle, pick, canSpeak } from './ui.mjs';

const g = (id, nama, huruf, kata, tip = '') => ({ id, nama, huruf: huruf.split(' '), kata: kata.split(', ').map((x) => x.split('=')), tip });
export const KANA = {
  hiragana: { nama: 'Hiragana', ket: 'Untuk kata asli Jepang, partikel, dan akhiran.', grup: [
    g('a', 'Baris a', 'あ い う え お', 'あお=biru, いえ=rumah, うえ=atas, あい=cinta, いう=berkata'),
    g('ka', 'Baris ka', 'か き く け こ', 'えき=stasiun, いけ=kolam, あき=musim gugur, かお=wajah, きく=mendengar, こえ=suara'),
    g('sa', 'Baris sa', 'さ し す せ そ', 'すし=sushi, あさ=pagi, かさ=payung, いす=kursi, しお=garam, せかい=dunia, うそ=bohong', 'し dibaca shi, bukan si.'),
    g('ta', 'Baris ta', 'た ち つ て と', 'て=tangan, くち=mulut, つき=bulan, とけい=jam, ちかてつ=kereta bawah tanah, あした=besok', 'ち dibaca chi, つ dibaca tsu.'),
    g('na', 'Baris na', 'な に ぬ ね の', 'ねこ=kucing, いぬ=anjing, にく=daging, なつ=musim panas, おかね=uang, きのう=kemarin'),
    g('ha', 'Baris ha', 'は ひ ふ へ ほ', 'はな=bunga, ひと=orang, ほし=bintang, ふね=kapal, はし=sumpit, へた=tidak pandai', 'ふ diucapkan di antara fu dan hu, bibir tidak menyentuh gigi. Sebagai partikel, は dibaca wa dan へ dibaca e.'),
    g('ma', 'Baris ma', 'ま み む め も', 'まち=kota kecil, みせ=toko, むし=serangga, あめ=hujan, なまえ=nama, うみ=laut, もも=persik'),
    g('ya', 'Baris ya', 'や ゆ よ', 'やま=gunung, ゆき=salju, へや=kamar, よこ=samping, やすみ=libur, ふゆ=musim dingin'),
    g('ra', 'Baris ra', 'ら り る れ ろ', 'そら=langit, とり=burung, よる=malam, くるま=mobil, さくら=bunga sakura, これ=ini, いろ=warna', 'Bunyinya di antara r dan l, lidah menyentuh langit-langit sekali saja.'),
    g('wa', 'わ, を, dan ん', 'わ を ん', 'わたし=saya, ほん=buku, にほん=Jepang, みかん=jeruk, せんせい=guru, おんな=wanita', 'を hanya dipakai sebagai partikel dan dibaca o. ん tidak pernah di awal kata.'),
    g('ga', 'Baris ga dan za', 'が ぎ ぐ げ ご ざ じ ず ぜ ぞ', 'かぎ=kunci, みず=air, かぜ=angin, かぞく=keluarga, えいが=film, ごご=siang sampai malam, ちず=peta', 'Dua garis kecil mengubah k menjadi g dan s menjadi z.'),
    g('da', 'Baris da, ba, dan pa', 'だ ぢ づ で ど ば び ぶ べ ぼ ぱ ぴ ぷ ぺ ぽ', 'でんわ=telepon, ともだち=teman, かばん=tas, しんぶん=koran, えんぴつ=pensil, くだもの=buah, てがみ=surat', 'ぢ dan づ jarang dipakai dan bunyinya sama dengan じ dan ず. Lingkaran kecil mengubah h menjadi p.'),
    g('kya', 'Gabungan dengan や, ゆ, よ', 'きゃ きゅ きょ しゃ しゅ しょ ちゃ ちゅ ちょ にゃ にゅ にょ ひゃ ひゅ ひょ みゃ みゅ みょ りゃ りゅ りょ ぎゃ ぎゅ ぎょ じゃ じゅ じょ びゃ びゅ びょ ぴゃ ぴゅ ぴょ', 'おちゃ=teh, かいしゃ=perusahaan, きょねん=tahun lalu, しゃしん=foto, でんしゃ=kereta, ひゃく=seratus, かのじょ=pacar perempuan', 'や, ゆ, よ ditulis kecil dan dibaca menyatu, satu ketukan.'),
    g('xtu', 'っ kecil dan bunyi panjang', 'っ', 'きって=prangko, がっこう=sekolah, ざっし=majalah, おかあさん=ibu, おにいさん=kakak laki-laki, とうきょう=Tokyo, きっぷ=tiket, おおきい=besar', 'っ kecil berarti berhenti satu ketukan sebelum bunyi berikutnya: きって kitte. Bunyi panjang dihitung dua ketukan: おばさん bibi, おばあさん nenek.'),
  ] },
  katakana: { nama: 'Katakana', ket: 'Untuk kata serapan, nama asing, dan nama negara.', grup: [
    g('A', 'Baris a dan ka', 'ア イ ウ エ オ カ キ ク ケ コ ー', 'ケーキ=kue, ココア=cokelat panas, キー=kunci, カカオ=kakao, キウイ=buah kiwi', 'Tanda ー memanjangkan bunyi sebelumnya: ケーキ ditulis keeki.'),
    g('SA', 'Baris sa dan ta', 'サ シ ス セ ソ タ チ ツ テ ト', 'スキー=ski, テスト=tes, タクシー=taksi, コート=mantel, アイス=es krim, セーター=sweter, スーツ=jas'),
    g('NA', 'Baris na dan ha', 'ナ ニ ヌ ネ ノ ハ ヒ フ ヘ ホ', 'ノート=buku tulis, テニス=tenis, ナイフ=pisau, ネクタイ=dasi, コーヒー=kopi, ソフト=lembut'),
    g('MA', 'Baris ma dan ya', 'マ ミ ム メ モ ヤ ユ ヨ', 'トマト=tomat, メモ=catatan, ハム=ham, タイヤ=ban, ミニ=mini, マスク=masker'),
    g('RA', 'Baris ra, ワ, ヲ, ン', 'ラ リ ル レ ロ ワ ヲ ン', 'カメラ=kamera, ホテル=hotel, レストラン=restoran, トイレ=toilet, ミルク=susu, ワイン=anggur, ラーメン=ramen, アメリカ=Amerika'),
    g('GA', 'Baris ga, za, da, ba, dan pa', 'ガ ギ グ ゲ ゴ ザ ジ ズ ゼ ゾ ダ デ ド バ ビ ブ ベ ボ パ ピ プ ペ ポ', 'バス=bus, パン=roti, テレビ=TV, ビール=bir, ドア=pintu, ピアノ=piano, ゲーム=permainan, インドネシア=Indonesia, バンドン=Bandung'),
    g('KYA', 'Huruf kecil', 'キャ キュ キョ シャ シュ ショ チャ チュ チョ ニュ ジャ ジュ ジョ ファ フィ フェ フォ ティ ディ シェ ジェ チェ ウィ ウェ ウォ ッ', 'シャツ=kemeja, ジュース=jus, ニュース=berita, チョコレート=cokelat, サッカー=sepak bola, コップ=gelas, フォーク=garpu, パーティー=pesta, カフェ=kafe', 'Huruf vokal kecil dipakai untuk bunyi asing seperti fa, ti, dan we.'),
  ] },
};
/** Huruf yang sering tertukar. */
export const TWINS = [
  ['さ き ち', 'さ satu garis, き dua garis. ち membuka ke kiri.'], ['ね れ わ', 'ね berakhir dengan ikal, れ mengarah keluar, わ menutup ke dalam.'],
  ['ぬ め', 'ぬ punya ikal di ujungnya.'], ['は ほ ま', 'ほ punya dua garis di atas, は satu garis yang ditembus.'], ['る ろ', 'る punya ikal di ujungnya.'], ['い り', 'い sama tinggi, り panjang di kanan.'],
  ['シ ツ', 'Garis kecil シ berjajar menurun, garis panjangnya ditarik ke atas. Garis kecil ツ berjajar mendatar, garis panjangnya ditarik ke bawah.'], ['ソ ン', 'Garis panjang ソ ditarik ke bawah, garis panjang ン ditarik ke atas.'],
  ['ク ケ タ', 'タ punya garis di dalam. ケ garis tengahnya menembus ke kanan.'], ['ウ ワ フ', 'ウ punya garis tegak di atas, ワ punya dinding kiri, フ hanya satu sudut.'], ['コ ユ', 'Garis bawah ユ lebih panjang ke kanan.'], ['ナ メ', 'Garis pendek メ miring memotong.'],
];
const ONE = { っ: 't (kecil)', ッ: 't (kecil)', ー: 'panjang', を: 'o', ヲ: 'o', ぢ: 'ji', づ: 'zu' };
export const sound = (c) => ONE[c] || romaji(c);
/** Samakan bunyi panjang: けーき = けえき, とうきょう tetap apa adanya. */
export const even = (s) => { const h = toHira(s); let o = ''; for (const c of h) { if (c === 'ー') { const r = romaji(o.slice(-1)).slice(-1); o += { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' }[r] || ''; } else o += c; } return o; };

const SMALL = /^[っッー]$/;
export const findGroup = (set, id) => KANA[set]?.grup.find((x) => x.id === id);
export function drill(set, id) {
  const list = KANA[set].grup, at = list.findIndex((x) => x.id === id), me = list[at];
  const before = list.slice(0, at).flatMap((x) => x.huruf), pool = [...new Set([...me.huruf, ...before])].filter((c) => !SMALL.test(c));
  const mine = pick(me.huruf.filter((c) => !SMALL.test(c)), 12);
  const bad = (c, n) => { const twin = TWINS.find(([t]) => t.split(' ').includes(c))?.[0].split(' ').filter((x) => x !== c && pool.includes(x)) || [];
    const same = shuffle(me.huruf.filter((x) => x !== c && !SMALL.test(x)));
    return [...new Set([...twin, ...same, ...shuffle(pool)])].filter((x) => x !== c && sound(x) !== sound(c)).filter((x, i, a) => a.findIndex((y) => sound(y) === sound(x)) === i).slice(0, 3); };
  const opt = (ok, wrong) => shuffle([{ ok: true, ...ok }, ...wrong]);
  const out = [];
  if (mine.length > 2) {
    out.push(...mine.map((c) => ({ jenis: 'pilih', tanya: 'Bagaimana bunyinya?', soal: c, besar: true, huruf: c, suaraAkhir: c, opsi: opt({ id: sound(c) }, bad(c, 3).map((x) => ({ id: sound(x) }))), jawab: c, arti: sound(c) })));
    out.push(...shuffle(mine).map((c, i) => ({ jenis: 'pilih', ...(canSpeak() && i % 2 ? { tanya: 'Dengarkan, lalu pilih hurufnya.', suara: c, dengar: true } : { tanya: 'Pilih hurufnya.', soalId: sound(c) }), huruf: c, kotak: true, opsi: opt({ jp: c }, bad(c, 3).map((x) => ({ jp: x }))), jawab: c, arti: sound(c) })));
  }
  out.push(...pick(me.kata, me.huruf.length > 1 ? 5 : 8).map(([w, a]) => ({ jenis: 'ketik', tanya: 'Baca katanya, lalu ketik dengan huruf Latin.', soal: w, besar: true, kana: true, benar: [even(w)], suaraAkhir: w, jawab: w, arti: a, why: romaji(w) })));
  return out;
}
