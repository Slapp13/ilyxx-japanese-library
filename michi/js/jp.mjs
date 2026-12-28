// Alat bantu teks Jepang: penanda furigana [漢字|かな], romaji, dan perubahan kata kerja.
// Dipakai di browser dan juga oleh tools/build.mjs.

export const KANJI = /[\u4e00-\u9fff々]/;
const TOKEN = /\[([^\[\]|]+)\|([^\[\]|]+)\]/g;

/** Pecah teks bertanda menjadi [{t, r}] dengan r = bacaan kalau ada. */
export function tokens(s) {
  const out = [];
  let last = 0;
  for (const m of s.matchAll(TOKEN)) {
    if (m.index > last) out.push({ t: s.slice(last, m.index) });
    out.push({ t: m[1], r: m[2] });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ t: s.slice(last) });
  return out;
}

/** Teks dengan kanji, tanpa penanda. */
export const plain = (s) => s.replace(TOKEN, '$1');
/** Teks dalam kana. */
export const kana = (s) => s.replace(TOKEN, '$2');

const hira = (s) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const toHira = hira;

/** Bentuk baku untuk membandingkan jawaban ketikan. */
export function normal(s) {
  return hira(kana(s)).replace(/[\s　。、．，・！？!?「」『』（）()…～~\-]/g, '').replace(/ー/g, 'ー');
}

const ROMA = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', しゃ: 'sha', しゅ: 'shu', しょ: 'sho', ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo', ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo', みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo', ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo', じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo', ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', てぃ: 'ti', でぃ: 'di', でゅ: 'dyu', うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  しぇ: 'she', じぇ: 'je', ちぇ: 'che', ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo', とぅ: 'tu', どぅ: 'du', つぁ: 'tsa',
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so', た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo', ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'o', ん: 'n', が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do', ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po', ゔ: 'vu', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
};

/** Romaji gaya Hepburn, vokal panjang ditulis apa adanya (おう = ou). Partikel は/へ dibaca wa/e bila berdiri sendiri. */
export function romaji(s) {
  const src = hira(kana(s));
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === 'っ') {
      const n = ROMA[src.slice(i + 1, i + 3)] || ROMA[src[i + 1]] || '';
      out += n.startsWith('ch') ? 't' : n[0] || '';
      continue;
    }
    if (c === 'ー') { out += out.slice(-1); continue; }
    if (c === 'ん') {
      const n = ROMA[src.slice(i + 1, i + 3)] || ROMA[src[i + 1]] || '';
      out += /^[aiueoy]/.test(n) ? "n'" : 'n';
      continue;
    }
    if (c === 'は' && (src[i + 1] === ' ' || src[i + 1] === undefined || src[i + 1] === '？') && i > 0) { out += 'wa'; continue; }
    if (c === 'へ' && src[i + 1] === ' ' && i > 0) { out += 'e'; continue; }
    const two = ROMA[src.slice(i, i + 2)];
    if (two) { out += two; i++; continue; }
    out += ROMA[c] ?? ({ '。': '.', '、': ',', '？': '?', '～': '~', '　': ' ' }[c] ?? c);
  }
  return out;
}

const IME = (() => {
  const m = {};
  for (const [k, v] of Object.entries(ROMA)) if (!/^[ぁぃぅぇぉぢづを]$/.test(k)) m[v] = k;
  Object.assign(m, {
    si: 'し', ti: 'ち', tu: 'つ', hu: 'ふ', zi: 'じ', di: 'ぢ', du: 'づ', dzu: 'づ', wo: 'を', nn: 'ん', "n'": 'ん', xn: 'ん',
    sya: 'しゃ', syu: 'しゅ', syo: 'しょ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ', cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
    zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ', jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ', dya: 'ぢゃ', dyu: 'でゅ',
    xtu: 'っ', ltu: 'っ', xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ', thi: 'てぃ', dhi: 'でぃ', '-': 'ー',
  });
  return m;
})();

/** Ubah ketikan romaji menjadi hiragana sambil diketik. final=true menutup "n" di akhir. */
export function ime(input, final = false) {
  let s = input.toLowerCase();
  let out = '';
  while (s) {
    if (/^([bcdfghjkmpqrstvwyz])\1/.test(s)) { out += 'っ'; s = s.slice(1); continue; }
    if (/^tch/.test(s)) { out += 'っ'; s = s.slice(1); continue; }
    if (/^n(?![aiueoyn'])/.test(s) && s.length > 1) { out += 'ん'; s = s.slice(1); continue; }
    let hit = '';
    for (let n = Math.min(4, s.length); n > 0; n--) if (IME[s.slice(0, n)]) { hit = s.slice(0, n); break; }
    if (hit === 'nn' && /^nn[aiueoy]/.test(s)) { out += 'ん'; s = s.slice(1); continue; }
    if (hit) { out += IME[hit]; s = s.slice(hit.length); continue; }
    if (final && s === 'n') { out += 'ん'; break; }
    out += s[0];
    s = s.slice(1);
  }
  return out;
}

// ---- Perubahan kata kerja ----

const ROW = {
  い: 'わいうえお', き: 'かきくけこ', ぎ: 'がぎぐげご', し: 'さしすせそ', ち: 'たちつてと', に: 'なにぬねの',
  び: 'ばびぶべぼ', み: 'まみむめも', り: 'らりるれろ',
};
const TE = { い: 'って', ち: 'って', り: 'って', み: 'んで', び: 'んで', に: 'んで', き: 'いて', ぎ: 'いで', し: 'して' };

const FORMS2 = {
  te: 'て', ta: 'た', nai: 'ない', jisho: 'る', nakatta: 'なかった', kanou: 'られます', ikou: 'よう', meirei: 'ろ',
  kinshi: 'るな', ba: 'れば', ukemi: 'られます', shieki: 'させます',
};

export const FORM_NAMES = {
  te: ['て', 'Bentuk て'], nai: ['ない', 'Bentuk ない'], jisho: ['辞書形', 'Bentuk kamus'], ta: ['た', 'Bentuk た'],
  nakatta: ['なかった', 'Lampau negatif biasa'], kanou: ['可能', 'Bentuk bisa'], ikou: ['意向', 'Bentuk maksud'],
  meirei: ['命令', 'Bentuk perintah'], kinshi: ['禁止', 'Bentuk larangan'], ba: ['ば', 'Bentuk ば'],
  ukemi: ['受身', 'Bentuk pasif'], shieki: ['使役', 'Bentuk kausatif'],
};

/** Ubah kata kerja bentuk ます (boleh bertanda furigana) ke bentuk lain. k = golongan 1, 2, atau 3. */
export function conj(masu, k, form) {
  if (!masu.endsWith('ます')) return null;
  const stem = masu.slice(0, -2);
  if (k === 2) return stem + FORMS2[form];
  if (k === 3) {
    if (stem.endsWith('し')) {
      const b = stem.slice(0, -1);
      return b + {
        te: 'して', ta: 'した', nai: 'しない', jisho: 'する', nakatta: 'しなかった', kanou: 'できます', ikou: 'しよう',
        meirei: 'しろ', kinshi: 'するな', ba: 'すれば', ukemi: 'されます', shieki: 'させます',
      }[form];
    }
    const b = stem.replace(/\[来\|き\]$|き$/, '');
    if (b === stem) return null;
    const w = (r) => `[来|${r}]`;
    return b + {
      te: w('き') + 'て', ta: w('き') + 'た', nai: w('こ') + 'ない', jisho: w('く') + 'る', nakatta: w('こ') + 'なかった',
      kanou: w('こ') + 'られます', ikou: w('こ') + 'よう', meirei: w('こ') + 'い', kinshi: w('く') + 'るな',
      ba: w('く') + 'れば', ukemi: w('こ') + 'られます', shieki: w('こ') + 'させます',
    }[form];
  }
  const last = stem.slice(-1);
  const row = ROW[last];
  if (!row) return null;
  const b = stem.slice(0, -1);
  const pl = plain(stem);
  if (/(くださ|いらっしゃ|なさ|おっしゃ)い$/.test(pl)) {
    const x = { te: 'って', ta: 'った', nai: 'らない', jisho: 'る', nakatta: 'らなかった', ba: 'れば' }[form];
    return x ? b + x : null;
  }
  const ari = pl === 'あり';
  const iki = /(^|[^\u4e00-\u9fff])行き$/.test(pl) || pl.endsWith('て行き') || pl === 'いき';
  const te = iki ? 'って' : TE[last];
  switch (form) {
    case 'te': return b + te;
    case 'ta': return b + te.replace('て', 'た').replace('で', 'だ');
    case 'nai': return ari ? 'ない' : b + row[0] + 'ない';
    case 'nakatta': return ari ? 'なかった' : b + row[0] + 'なかった';
    case 'jisho': return b + row[2];
    case 'kanou': return b + row[3] + 'ます';
    case 'ikou': return b + row[4] + 'う';
    case 'meirei': return b + row[3];
    case 'kinshi': return b + row[2] + 'な';
    case 'ba': return b + row[3] + 'ば';
    case 'ukemi': return b + row[0] + 'れます';
    case 'shieki': return b + row[0] + 'せます';
  }
  return null;
}
