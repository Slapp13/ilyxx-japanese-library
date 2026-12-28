// Halaman rujukan: angka, waktu, penghitung, dan perubahan kata.
import { conj, FORM_NAMES } from './jp.mjs';
import { jp, mixed, speakBtn } from './ui.mjs';

const T = (head, rows, first = true) => `<div class="geser" tabindex="0" role="region" aria-label="Tabel, bisa digeser"><table${first ? ' class="kepala-kiri"' : ''}><thead><tr>${head.map((h) => `<th scope="col">${mixed(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 && first ? `<th scope="row">${mixed(c)}</th>` : `<td>${mixed(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
const L = (list) => `<ul class="petak">${list.split(', ').map((x) => { const [w, a] = x.split('='); return `<li>${jp(w)}<small>${mixed(a)}</small>${speakBtn(w)}</li>`; }).join('')}</ul>`;
const row = (name, s) => [name, ...s.split(' ')];

const COUNT = [
  row('1', 'ひとつ ひとり いちまい いちだい いっかい いっこ いっぽん いっぱい いっさつ いっぴき いっかい いっさい'),
  row('2', 'ふたつ ふたり にまい にだい にかい にこ にほん にはい にさつ にひき にかい にさい'),
  row('3', 'みっつ さんにん さんまい さんだい さんかい さんこ さんぼん さんばい さんさつ さんびき さんがい さんさい'),
  row('4', 'よっつ よにん よんまい よんだい よんかい よんこ よんほん よんはい よんさつ よんひき よんかい よんさい'),
  row('5', 'いつつ ごにん ごまい ごだい ごかい ごこ ごほん ごはい ごさつ ごひき ごかい ごさい'),
  row('6', 'むっつ ろくにん ろくまい ろくだい ろっかい ろっこ ろっぽん ろっぱい ろくさつ ろっぴき ろっかい ろくさい'),
  row('7', 'ななつ ななにん ななまい ななだい ななかい ななこ ななほん ななはい ななさつ ななひき ななかい ななさい'),
  row('8', 'やっつ はちにん はちまい はちだい はっかい はっこ はっぽん はっぱい はっさつ はっぴき はっかい はっさい'),
  row('9', 'ここのつ きゅうにん きゅうまい きゅうだい きゅうかい きゅうこ きゅうほん きゅうはい きゅうさつ きゅうひき きゅうかい きゅうさい'),
  row('10', 'とお じゅうにん じゅうまい じゅうだい じゅっかい じゅっこ じゅっぽん じゅっぱい じゅっさつ じゅっぴき じゅっかい じゅっさい'),
  row('?', 'いくつ なんにん なんまい なんだい なんかい なんこ なんぼん なんばい なんさつ なんびき なんがい なんさい'),
];
const VERBS = [['[書|か]きます', 1], ['[泳|およ]ぎます', 1], ['[話|はな]します', 1], ['[待|ま]ちます', 1], ['[遊|あそ]びます', 1], ['[読|よ]みます', 1], ['[取|と]ります', 1], ['[買|か]います', 1], ['[行|い]きます', 1], ['[食|た]べます', 2], ['[見|み]ます', 2], ['します', 3], ['[来|き]ます', 3]];
const FORMS = ['jisho', 'te', 'ta', 'nai', 'kanou', 'ikou', 'ba', 'meirei', 'kinshi', 'ukemi', 'shieki'];
const forms = (w, k) => FORMS.map((f) => conj(w, k, f));

export const TABLES = [
  ['angka', 'Angka', () => `${L('[一|いち]=1, [二|に]=2, [三|さん]=3, [四|よん]=4 (juga し), [五|ご]=5, [六|ろく]=6, [七|なな]=7 (juga しち), [八|はち]=8, [九|きゅう]=9 (juga く), [十|じゅう]=10')}
    <p>Angka belasan dan puluhan tinggal dirangkai: 11 ${jp('じゅう いち')}, 20 ${jp('に じゅう')}, 45 ${jp('よん じゅう ご')}.</p>
    ${T(['', '100 百', '1.000 千', '10.000 万'], [['1', 'ひゃく', 'せん', 'いちまん'], ['2', 'にひゃく', 'にせん', 'にまん'], ['3', '**さんびゃく**', '**さんぜん**', 'さんまん'], ['4', 'よんひゃく', 'よんせん', 'よんまん'], ['5', 'ごひゃく', 'ごせん', 'ごまん'], ['6', '**ろっぴゃく**', 'ろくせん', 'ろくまん'], ['7', 'ななひゃく', 'ななせん', 'ななまん'], ['8', '**はっぴゃく**', '**はっせん**', 'はちまん'], ['9', 'きゅうひゃく', 'きゅうせん', 'きゅうまん']])}
    <p>Yang tebal berubah bunyinya. Bahasa Jepang mengelompokkan angka per empat nol: 100.000 adalah ${jp('じゅう まん')}, 1.000.000 adalah ${jp('ひゃく まん')}.</p>`],
  ['jam', 'Jam dan lama waktu', () => `${T(['', 'Jam 時', 'Menit 分', 'Lama jam 時間'], [['1', 'いちじ', 'いっぷん', 'いちじかん'], ['2', 'にじ', 'にふん', 'にじかん'], ['3', 'さんじ', 'さんぷん', 'さんじかん'], ['4', '**よじ**', 'よんぷん', '**よじかん**'], ['5', 'ごじ', 'ごふん', 'ごじかん'], ['6', 'ろくじ', 'ろっぷん', 'ろくじかん'], ['7', '**しちじ**', 'ななふん', 'しちじかん'], ['8', 'はちじ', 'はっぷん', 'はちじかん'], ['9', '**くじ**', 'きゅうふん', '**くじかん**'], ['10', 'じゅうじ', 'じゅっぷん', 'じゅうじかん'], ['?', 'なんじ', 'なんぷん', 'なんじかん']])}
    <p>Setengah jam cukup ${jp('[半|はん]')}: ${jp('[7時|しちじ][半|はん]')} berarti 7.30. Pagi memakai ${jp('[午前|ごぜん]')}, siang sampai malam ${jp('[午後|ごご]')}, ditaruh sebelum jamnya.</p>`],
  ['tanggal', 'Tanggal, bulan, dan hari', () => `<h3>Tanggal</h3>${L('[1日|ついたち]=1, [2日|ふつか]=2, [3日|みっか]=3, [4日|よっか]=4, [5日|いつか]=5, [6日|むいか]=6, [7日|なのか]=7, [8日|ようか]=8, [9日|ここのか]=9, [10日|とおか]=10, [14日|じゅうよっか]=14, [20日|はつか]=20, [24日|にじゅうよっか]=24')}<p>Tanggal lainnya memakai angka biasa + にち: 11 ${jp('じゅういちにち')}, 15 ${jp('じゅうごにち')}.</p>
    <h3>Bulan</h3>${L('[1月|いちがつ]=Januari, [2月|にがつ]=Februari, [3月|さんがつ]=Maret, [4月|しがつ]=April, [5月|ごがつ]=Mei, [6月|ろくがつ]=Juni, [7月|しちがつ]=Juli, [8月|はちがつ]=Agustus, [9月|くがつ]=September, [10月|じゅうがつ]=Oktober, [11月|じゅういちがつ]=November, [12月|じゅうにがつ]=Desember')}
    <h3>Hari</h3>${L('[月曜日|げつようび]=Senin, [火曜日|かようび]=Selasa, [水曜日|すいようび]=Rabu, [木曜日|もくようび]=Kamis, [金曜日|きんようび]=Jumat, [土曜日|どようび]=Sabtu, [日曜日|にちようび]=Minggu')}
    <h3>Lalu, sekarang, nanti</h3>${T(['', 'Lalu', 'Sekarang', 'Nanti', 'Setiap'], [['Hari', 'きのう', 'きょう', 'あした', '[毎日|まいにち]'], ['Dua hari', 'おととい', '', 'あさって', ''], ['Pagi', 'きのうの [朝|あさ]', 'けさ', 'あしたの [朝|あさ]', '[毎朝|まいあさ]'], ['Malam', 'ゆうべ', '[今晩|こんばん]', 'あしたの [晩|ばん]', '[毎晩|まいばん]'], ['Minggu', '[先週|せんしゅう]', '[今週|こんしゅう]', '[来週|らいしゅう]', '[毎週|まいしゅう]'], ['Bulan', '[先月|せんげつ]', '[今月|こんげつ]', '[来月|らいげつ]', '[毎月|まいつき]'], ['Tahun', '[去年|きょねん]', '[今年|ことし]', '[来年|らいねん]', '[毎年|まいとし]']])}`],
  ['hitung', 'Penghitung benda', () => `<p>Dalam bahasa Jepang, bentuk atau jenis benda menentukan penghitungnya, mirip "ekor", "lembar", dan "buah".</p>${T(['', '～つ benda umum', '～人 orang', '～枚 tipis, datar', '～台 mesin, kendaraan', '～回 kali', '～個 benda kecil', '～本 panjang', '～杯 gelas, mangkuk', '～冊 buku', '～匹 hewan kecil', '～階 lantai', '～歳 umur'], COUNT)}<p>Umur 20 tahun punya kata sendiri: ${jp('[二十歳|はたち]')}. Untuk 10, bunyi じっ (じっこ, じっぽん) juga dipakai.</p>`],
  ['tunjuk', 'Kata penunjuk dan kata tanya', () => `${T(['', 'Dekat saya', 'Dekat kamu', 'Jauh dari keduanya', 'Kata tanya'], [['Benda', 'これ', 'それ', 'あれ', 'どれ'], ['+ kata benda', 'この [本|ほん]', 'その [本|ほん]', 'あの [本|ほん]', 'どの [本|ほん]'], ['Tempat', 'ここ', 'そこ', 'あそこ', 'どこ'], ['Arah, sopan', 'こちら', 'そちら', 'あちら', 'どちら'], ['Seperti', 'こんな', 'そんな', 'あんな', 'どんな'], ['Cara', 'こう', 'そう', 'ああ', 'どう']])}${L('[何|なに]=apa, だれ=siapa, どなた=siapa (sopan), いつ=kapan, どこ=di mana, どうして=mengapa, どうやって=bagaimana caranya, いくら=berapa harganya, いくつ=berapa buah, どのくらい=berapa lama, どれ=yang mana, どちら=yang mana dari dua')}`],
  ['kerja', 'Perubahan kata kerja', () => `<p>Angka di bawah nama bentuk menunjukkan bab yang mengajarkannya.</p>${T(['Bentuk ます', 'Gol.', ...FORMS.map((f) => `${FORM_NAMES[f][1].replace('Bentuk ', '').replace(/^./, (c) => c.toUpperCase())} (${{ jisho: 18, te: 14, ta: 19, nai: 17, kanou: 27, ikou: 31, ba: 35, meirei: 33, kinshi: 33, ukemi: 37, shieki: 48 }[f]})`)], VERBS.map(([w, k]) => [w, String(k), ...forms(w, k)]))}`],
  ['sifat', 'Perubahan kata sifat dan kata benda', () => T(['', 'Kata sifat い', 'Kata sifat な', 'Kata benda'], [['Sekarang', '[高|たか]いです', '[静|しず]かです', '[雨|あめ]です'], ['Tidak', '[高|たか]くないです', '[静|しず]かじゃ ありません', '[雨|あめ]じゃ ありません'], ['Lampau', '[高|たか]かったです', '[静|しず]かでした', '[雨|あめ]でした'], ['Lampau, tidak', '[高|たか]くなかったです', '[静|しず]かじゃ ありませんでした', '[雨|あめ]じゃ ありませんでした'], ['Biasa', '[高|たか]い', '[静|しず]かだ', '[雨|あめ]だ'], ['Biasa, tidak', '[高|たか]くない', '[静|しず]かじゃ ない', '[雨|あめ]じゃ ない'], ['Menyambung', '[高|たか]くて', '[静|しず]かで', '[雨|あめ]で'], ['Kalau (たら)', '[高|たか]かったら', '[静|しず]かだったら', '[雨|あめ]だったら'], ['Kalau (ば, なら)', '[高|たか]ければ', '[静|しず]かなら', '[雨|あめ]なら'], ['Di depan kata benda', '[高|たか]い [山|やま]', '[静|しず]かな [町|まち]', '[雨|あめ]の [日|ひ]'], ['Menjadi', '[高|たか]く なります', '[静|しず]かに なります', '[雨|あめ]に なります'], ['Pengecualian', 'いい menjadi よくないです, よかったです, よくて, よければ', '', '']]) ],
];
