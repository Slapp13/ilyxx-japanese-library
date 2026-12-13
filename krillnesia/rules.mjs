export const TIERS = {
  plankton: { name: 'Plankton', score: 10, emoji: '🫧', color: '#8fa3c4', blurb: 'Jawaban yang umum terpikir.' },
  tooclever: { name: 'Terlalu Cerdik', score: 15, emoji: '🤡', color: '#ff9f43', blurb: 'Jawaban unik yang ternyata banyak dipikirkan.' },
  schooler: { name: 'Kawanan', score: 30, emoji: '🐟', color: '#4de3ff', blurb: 'Bagus! Berenang bersama kawanan.' },
  rare: { name: 'Langka', score: 60, emoji: '🦑', color: '#ff5252', blurb: 'Jawaban langka. Mantap!' },
  deepcut: { name: 'Laut Dalam', score: 85, emoji: '🏮', color: '#9d7bff', blurb: 'Jarang terpikir. Makin dalam!' },
  krillion: { name: 'Harta Palung', score: 100, emoji: '🌟', color: '#ffd166', blurb: 'Harta karun di dasar palung.' },
};
export const BANDS = [
  { min: 0, max: 150, tier: 'plankton', name: 'Plankton', text: 'Masih banyak laut untuk dijelajahi.' },
  { min: 151, max: 250, tier: 'schooler', name: 'Kawanan', text: 'Berenang bersama kawanan.' },
  { min: 251, max: 350, tier: 'rare', name: 'Langka', text: 'Melewati lapisan termoklin.' },
  { min: 351, max: 449, tier: 'deepcut', name: 'Laut Dalam', text: 'Penyelaman yang sangat dalam.' },
  { min: 450, max: 700, tier: 'krillion', name: 'Harta Palung', text: 'Penghuni palung sejati.' },
];
export const ROUND_MS = 25000;
export const PREVIEW_MS = 3000;
export const ROUNDS = 7;
export const bandFor = score => [...BANDS].reverse().find(b => score >= b.min) || BANDS[0];
export const normalize = value => String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/c\+\+/g,'cplusplus').replace(/c#/g,'csharp').replace(/&/g, 'dan').replace(/[^a-z0-9]/g, '');
export function etDate(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
}
export function resetAt(date) { return Date.parse(date+'T00:00:00+07:00')+86400000; }
export function distance(a, b, limit = Infinity) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > limit) return limit + 1;
    row = next;
  }
  return row[b.length];
}
// Answer matcher V4: exact aliases first, then safe contextual short forms,
// then a unique typo suggestion. All results keep the original answer and tier.
const SHORT_PREFIX = /^(?:taman nasional|bandar udara|rumah adat|alat musik|samudra|laut|selat|teluk|sungai|danau|gunung|pegunungan|pulau|kepulauan|benua|gurun|provinsi|kabupaten|kota|candi|kerajaan|kesultanan|stasiun|pelabuhan|bandara|universitas|institut|museum|suku|aksara|bahasa|tarian|tari|algoritma)\s+/;
const SHORT_SUFFIX = /\s+(?:search|sort|sorting|algorithm)$/;
const GENERIC_SHORT = new Set(('utara selatan barat timur tengah tenggara baratlaut timurlaut besar kecil baru lama utama umum khusus dasar lanjut pertama kedua ketiga satu dua tiga empat lima enam tujuh delapan sembilan sepuluh jenis tipe alat bahan kelas tingkat metode sistem model teknik proses cabang ilmu negara kota pulau laut samudra sungai danau gunung taman nasional bahasa pencarian search sort sorting algorithm algoritma raya indonesia internasional nasional').split(' '));
const SPELLING_EQUIVALENTS = new Map([
  ['samudera','samudra'], ['sumatra','sumatera'],
  ['tiongkok','cina'],
]);
// Curated equivalents are enabled only when their canonical target is in the
// current answer set. They are not independent answers or extra points.
const COMMON_FORMS = [
  ['Samudra Hindia','Indian Ocean','Hindia Ocean'],
  ['Samudra Pasifik','Pacific Ocean','Pacific'],
  ['Samudra Atlantik','Atlantic Ocean','Atlantic'],
  ['Samudra Arktik','Arctic Ocean','Arctic'],
  ['Samudra Selatan','Southern Ocean','Antarctic Ocean','Samudra Antarktika'],
  ['Laut Mediterania','Mediterranean Sea','Mediterania','Mediterranean'],
  ['Laut Cina Selatan','South China Sea','Laut China Selatan'],
  ['Laut Cina Timur','East China Sea','Laut China Timur'],
  ['Laut Merah','Red Sea'], ['Laut Hitam','Black Sea'],
  ['Laut Kuning','Yellow Sea'], ['Laut Arab','Arabian Sea'],
  ['Laut Utara','North Sea'], ['Laut Karibia','Caribbean Sea'],
  ['Laut Jepang','Sea of Japan','Japan Sea'], ['Laut Bering','Bering Sea'],
  ['Laut Baltik','Baltic Sea'], ['Laut Koral','Coral Sea'],
  ['Laut Filipina','Philippine Sea'], ['Laut Jawa','Java Sea'],
  ['Laut Timor','Timor Sea'], ['Laut Andaman','Andaman Sea'],
  ['DKI Jakarta','Jakarta','DKI'], ['DI Yogyakarta','Jogja','Jogjakarta','Yogya','DIY'],
  ['Kepulauan Bangka Belitung','Bangka Belitung','Babel'],
  ['Kepulauan Riau','Kepri'], ['Nusa Tenggara Barat','NTB'], ['Nusa Tenggara Timur','NTT'],
  ['Amerika Serikat','USA','US','United States','United States of America'],
  ['Britania Raya','United Kingdom','UK'], ['Korea Selatan','Korsel','South Korea'],
  ['Korea Utara','Korut','North Korea'], ['Uni Emirat Arab','UEA','UAE'],
  ['Papua Nugini','Papua New Guinea','PNG'], ['Selandia Baru','New Zealand'],
  ['Jawa Barat','Jabar','Provinsi Jawa Barat'], ['Jawa Tengah','Jateng','Provinsi Jawa Tengah'],
  ['Jawa Timur','Jatim','Provinsi Jawa Timur'], ['Sumatera Utara','Sumut','Sumatra Utara'],
  ['Sumatera Barat','Sumbar','Sumatra Barat'], ['Sumatera Selatan','Sumsel','Sumatra Selatan'],
  ['Kalimantan Barat','Kalbar'], ['Kalimantan Timur','Kaltim'], ['Kalimantan Tengah','Kalteng'],
  ['Kalimantan Selatan','Kalsel'], ['Kalimantan Utara','Kaltara'],
  ['Sulawesi Selatan','Sulsel'], ['Sulawesi Utara','Sulut'], ['Sulawesi Tenggara','Sultra'],
  ['Sulawesi Tengah','Sulteng'], ['Sulawesi Barat','Sulbar'],
  ['Vacuum Cleaner','Penyedot Debu','Vakum','Vacuum'],
  ['Tisu','Tissue','Tisyu','Kertas Tisu','Tisu Kering'],
  ['Serokan','Pengki','Cikrak','Dustpan'], ['Spons','Spon','Sponge'],
  ['Kain mikrofiber','Kain microfiber','Lap microfiber','Lap mikrofiber'],
  ['Lap','Kain lap','Kain perca'], ['Pel','Mop','Kain pel'],
  ['Sikat toilet','Sikat WC'], ['Sapu','Sapu lantai','Broom'],
  ['Linear search','Pencarian linear','Linear'], ['Binary search','Pencarian biner','Biner','Binary'],
  ['Depth-first search','DFS'], ['Breadth-first search','BFS'],
  ['A-star search','A star'], ['Bubble sort','Bubble'],
  ['Quick sort','Quicksort'], ['Merge sort','Mergesort'],
];
function answerWords(value) {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/c\+\+/g,'cplusplus').replace(/c#/g,'csharp').replace(/&/g,' dan ')
    .replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
}
function equivalentWords(value) {
  return answerWords(value).split(' ').map(word=>SPELLING_EQUIVALENTS.get(word)||word).join(' ');
}
function unwrapAnswer(value) {
  let s=String(value).trim();
  // Strip only a small set of harmless wrappers, never words like "bukan".
  for(let i=0;i<2;i++) s=s.replace(/^(?:menurut saya|kalau menurut saya|jawaban saya(?: adalah)?|jawabannya(?: adalah)?|saya jawab|saya pilih|yang saya tahu|adalah)\s+/i,'').trim();
  return s.replace(/\s+(?:saja|aja|doang)[.!?]*$/i,'').trim();
}
function safeShort(value) {
  const k=normalize(value);
  return k.length>=4 && !/^\d+$/.test(k) && !GENERIC_SHORT.has(k) && !GENERIC_SHORT.has(value);
}
function insertCandidate(map,key,entry) {
  if(!key)return;
  const prior=map.get(key);
  if(!prior)map.set(key,{...entry,key,ambiguous:!!entry.ambiguous});
  else if(prior.answerKey!==entry.answerKey||entry.ambiguous)prior.ambiguous=true;
}
// Optimal string alignment: one swapped pair counts as one typo, e.g. hindai.
function typoDistance(a,b,limit) {
  if(Math.abs(a.length-b.length)>limit)return limit+1;
  let prevPrev=null,prev=Array.from({length:b.length+1},(_,j)=>j);
  for(let i=1;i<=a.length;i++) {
    const row=[i];
    for(let j=1;j<=b.length;j++) {
      row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],prevPrev[j-2]+1);
    }
    prevPrev=prev;prev=row;
  }
  return prev[b.length];
}
export function matchAnswer(input, answers) {
  const key=normalize(input);
  if(!key||key.length>256||!Array.isArray(answers))return null;
  const exact=new Map();
  for(const answer of answers) {
    const answerKey=normalize(answer.answer);
    if(!answerKey)continue;
    for(const word of [answer.answer,...(answer.aliases||[])]) {
      const k=normalize(word);
      insertCandidate(exact,k,{a:answer,answerKey,ambiguous:false});
    }
  }
  const hit=exact.get(key);
  if(hit)return hit.ambiguous?null:{...hit.a,correction:false};
  // Wrapper removal is conservative; do not convert a sentence mentioning
  // a correct answer, a negated answer, or a list of answers into a hit.
  const clean=unwrapAnswer(input);
  const cleanKey=normalize(clean);
  if(!cleanKey||/^(?:bukan|tidak|jangan|not)\b/i.test(clean))return null;
  const cleanHit=exact.get(cleanKey);
  if(cleanHit)return cleanHit.ambiguous?null:{...cleanHit.a,correction:false};
  const inferred=new Map();
  for(const answer of answers) {
    const answerKey=normalize(answer.answer);
    if(!answerKey)continue;
    const entry={a:answer,answerKey,ambiguous:false};
    for(const word of [answer.answer,...(answer.aliases||[])]) {
      const w=equivalentWords(word);
      if(!w)continue;
      if(normalize(w)!==normalize(word))insertCandidate(inferred,normalize(w),entry);
      const withoutPrefix=w.replace(SHORT_PREFIX,'');
      const withoutSuffix=w.replace(SHORT_SUFFIX,'');
      for(const form of [withoutPrefix,withoutSuffix]) {
        if(form!==w&&safeShort(form))insertCandidate(inferred,normalize(form),entry);
      }
    }
  }
  // Merge curated equivalent groups only if they resolve to one canonical
  // answer in this question. Conflicts are never silently assigned a score.
  for(const group of COMMON_FORMS) {
    const owners=new Map();
    for(const form of group) {
      const candidate=exact.get(normalize(form));
      if(candidate)owners.set(candidate.answerKey,candidate);
    }
    if(owners.size!==1)continue;
    const entry=owners.values().next().value;
    if(entry.ambiguous)continue;
    for(const form of group)if(normalize(form).length>=2)insertCandidate(inferred,normalize(form),entry);
  }
  const equivalentKey=normalize(equivalentWords(clean));
  // Exact registered input always takes priority over inferred shorthand.
  const equivalentHit=exact.get(equivalentKey);
  const inferredHit=inferred.get(equivalentKey);
  if(equivalentHit||inferredHit) {
    if(equivalentHit?.ambiguous||inferredHit?.ambiguous)return null;
    if(equivalentHit&&inferredHit&&equivalentHit.answerKey!==inferredHit.answerKey)return null;
    return {...(equivalentHit||inferredHit).a,correction:false};
  }
  // Numeric answers and very short tokens never use edit distance (e.g. 42
  // must not autocorrect to 43, B12 must not autocorrect to B2).
  const fuzzyKey=equivalentKey;
  if(fuzzyKey.length<4||/\d/.test(fuzzyKey)||GENERIC_SHORT.has(fuzzyKey))return null;
  const allowance=fuzzyKey.length<8?1:fuzzyKey.length<14?2:3;
  const combined=new Map(exact);
  for(const [k,entry] of inferred) {
    if(!combined.has(k))combined.set(k,entry);
    else if(combined.get(k).answerKey!==entry.answerKey||entry.ambiguous)combined.delete(k);
  }
  const best=new Map();
  for(const entry of combined.values()) {
    if(entry.ambiguous||/\d/.test(entry.key)||entry.key.length<4)continue;
    const d=typoDistance(fuzzyKey,entry.key,allowance);
    if(d>allowance||d/Math.max(fuzzyKey.length,entry.key.length)>.26)continue;
    const prior=best.get(entry.answerKey);
    if(!prior||d<prior.d)best.set(entry.answerKey,{...entry,d});
  }
  const candidates=[...best.values()].sort((a,b)=>a.d-b.d);
  if(!candidates.length||candidates[1]?.d===candidates[0].d)return null;
  return {...candidates[0].a,correction:true};
}
export function shareText(day, results) {
  const score = results.reduce((s, r) => s + r.score, 0);
  return `krillnesia. #${day} 🦐\n${score}/700 · ${score * 10}m\n${results.map(r => TIERS[r.tier]?.emoji || '⬛').join('')}\nhttps://ilyxx.dev/krillnesia/`;
}
