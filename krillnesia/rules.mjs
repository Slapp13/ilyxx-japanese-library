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
// Smart Answer Matcher V5: contextual equivalence and adaptive typo matching.
export function matchAnswer(input,answers,context={}){
 const raw=String(input??'');const key=normalize(raw);if(!key||raw.length>256||!Array.isArray(answers))return null;
 const words=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const add=(map,s,a)=>{const k=normalize(s);if(!k)return;const id=normalize(a.answer);const old=map.get(k);if(!old)map.set(k,{a,id,k,ambiguous:false});else if(old.id!==id)old.ambiguous=true;};
 const exact=new Map();for(const a of answers)for(const s of [a.answer,...(a.aliases||[])])add(exact,s,a);
 const result=(e,correction=false)=>e&&!e.ambiguous?{...e.a,correction}:null;
 if(exact.has(key))return result(exact.get(key));
 if(/\b(?:bukan|tidak|nggak|enggak|gak|atau|maupun|versus)\b/i.test(raw)||/[,;|/]/.test(raw))return null;
 const cleaned=words(raw).replace(/^(?:(?:jawaban(?:nya| saya| aku| ku)?(?: adalah| yaitu)?|menurut saya|menurutku|kayaknya|mungkin|saya pilih|aku pilih|itu|adalah)\s+)+/,'').replace(/\s+(?:aja|saja|dong|deh|nih|lah|kayaknya|mungkin|banget)$/,'');const k=normalize(cleaned);if(!k)return null;if(exact.has(k))return result(exact.get(k));
 const generic=new Set(('jenis tipe nama macam bentuk ukuran warna bahan alat barang benda sistem metode teknik model proses bagian kelompok kelas tingkat utama umum khusus dasar lanjut kecil besar baru lama muda tua pertama kedua ketiga utara selatan barat timur tengah tenggara raya indonesia nasional internasional dunia asia eropa amerika afrika lokal tradisional modern merah putih hitam kuning hijau biru wangi susu air tanah ikan padi beras nasi ayam sapi daging buah sayur pohon tanaman kota negara pulau laut samudra gunung sungai danau selat teluk provinsi kabupaten bahasa tari tarian musik lagu film buku search sort sorting algorithm algoritma universitas institut sekolah bank kerajaan taman nomor satu dua tiga empat lima enam tujuh delapan sembilan sepuluh').split(' '));
 const descriptors=['taman nasional','bandar udara','rumah adat','alat musik','bahasa pemrograman','satuan ukur','mata uang','samudra','samudera','laut','selat','teluk','sungai','danau','gunung','pegunungan','pulau','kepulauan','benua','gurun','provinsi','kabupaten','kota','candi','kerajaan','kesultanan','stasiun','pelabuhan','bandara','universitas','institut','museum','suku','aksara','bahasa','tarian','tari','algoritma','beras','padi','nasi','soto','ikan','buah','sayur','pohon','tanaman','bunga','burung','lagu','film','buku','novel','vitamin','mineral','planet','satelit','dolar','kereta api','kereta','maskapai','jalan','jembatan','monumen','benteng','pantai','air terjun','alat','kue','roti','kopi','teh','keju','saus','sambal','sup','mie','mi','profesor','jenderal','pangeran','raden ajeng','raden','dokter','presiden'];
 const ctx=' '+words(typeof context==='string'?context:[context?.text,context?.question,context?.prompt,context?.category].filter(x=>typeof x==='string').join(' '))+' ';
 const active=new Set(descriptors.filter(d=>ctx.includes(' '+d+' ')||answers.filter(a=>words(a.answer).startsWith(d+' ')).length>=2));
 for(const group of [['beras','padi'],['samudra','samudera'],['bandar udara','bandara'],['tarian','tari'],['mie','mi']])if(group.some(d=>active.has(d)))for(const d of group)active.add(d);
 const distinct=s=>{const w=words(s);return normalize(w).length>=4&&!/\d/.test(w)&&!generic.has(w)&&!w.split(' ').every(t=>generic.has(t));};
 const inferred=new Map();
 const groups=[
  ['Sapu','Broom'],
  ['Jawa Barat','Provinsi Jawa Barat','Jabar'],
  ['Jawa Timur','Provinsi Jawa Timur','Jatim'],
  ['Jawa Tengah','Provinsi Jawa Tengah','Jateng'],
  ['Binary search','Pencarian biner','Biner'],
  ['Linear search','Pencarian linear'],
  ['Rojolele','Rojo Lele','Raja Lele','Rajalele','Lele','Beras Lele','Beras Rojolele','Beras Raja Lele','Padi Lele','Padi Rojolele','Padi Raja Lele'],['Samudra Hindia','Indian Ocean','Hindia'],['Samudra Pasifik','Pacific Ocean','Pasifik','Pacific'],['Samudra Atlantik','Atlantic Ocean','Atlantik','Atlantic'],['Samudra Arktik','Arctic Ocean','Arktik','Arctic'],['Samudra Selatan','Southern Ocean','Antarctic Ocean','Samudra Antarktika'],['Laut Mediterania','Mediterranean Sea','Mediterania','Mediterranean'],['Laut Cina Selatan','South China Sea','Laut China Selatan','Laut Tiongkok Selatan'],['Laut Cina Timur','East China Sea','Laut China Timur','Laut Tiongkok Timur'],['Tisu','Tissue','Tisyu','Kertas Tisu'],['Sepak Bola','Football','Soccer','Sepakbola'],['Bulu Tangkis','Bulutangkis','Badminton'],['Bola Basket','Basketball','Basket'],['Bola Voli','Volleyball','Voli'],['Tenis Meja','Table Tennis','Ping Pong'],['Singkong','Ubi Kayu','Ketela Pohon','Cassava'],['Jagung','Corn','Maize'],['Kedelai','Soybean','Kacang Kedelai'],['Kelapa Sawit','Oil Palm','Sawit'],['Kakao','Cacao','Cocoa'],['Telepon Genggam','HP','Handphone','Ponsel','Smartphone'],['Komputer Jinjing','Laptop','Notebook'],['Tetikus','Mouse'],['Papan Ketik','Keyboard'],['Mobil','Automobil','Car'],['Sepeda Motor','Motor','Motorcycle'],['Matahari','Sun','Surya'],['Bumi','Earth'],['Bulan','Moon'],['Karbon Dioksida','Carbon Dioxide','CO2'],['Oksigen','Oxygen'],['Hidrogen','Hydrogen'],['Air','Water','H2O'],['Natrium','Sodium'],['Kalium','Potassium'],['Besi','Iron'],['Emas','Gold'],['Perak','Silver'],['Tembaga','Copper'],['Timah','Tin'],['Raksa','Merkuri','Mercury'],['Soekarno','Sukarno','Bung Karno'],['Mohammad Hatta','Mohammed Hatta','Bung Hatta','Muhammad Hatta'],['Raden Ajeng Kartini','RA Kartini','R A Kartini','Kartini'],['Universitas Gadjah Mada','UGM','Gadjah Mada'],['Universitas Indonesia','UI'],['Institut Teknologi Bandung','ITB'],['Universitas Padjadjaran','UNPAD'],['Yogyakarta','Jogjakarta','Jogja','Yogya'],['Tiongkok','Cina','China'],['Amerika Serikat','USA','US','United States','United States of America'],['Britania Raya','United Kingdom','UK'],['Pantai Gading','Ivory Coast'],['Korea Selatan','South Korea','Korsel'],['Korea Utara','North Korea','Korut'],['Papua Nugini','Papua New Guinea','PNG'],['Timor Leste','East Timor'],['Jepang','Japan'],['Jerman','Germany'],['Belanda','Netherlands'],['Prancis','Perancis','France'],['Spanyol','Spain'],['Italia','Italy'],['Mesir','Egypt'],['Brasil','Brazil'],['Rusia','Russia'],['Sumatera','Sumatra'],['Kalimantan','Borneo'],['Mentik Wangi','Menthik Wangi'],['Mentik Susu','Menthik Susu'],['JavaScript','Java Script','JS'],['Kecerdasan Buatan','Artificial Intelligence','AI'],['Realitas Virtual','Virtual Reality','VR'],['Realitas Tertambah','Augmented Reality','AR']];
 for(const group of groups){const matches=new Map();for(const s of group){const e=exact.get(normalize(s));if(e&&!e.ambiguous)matches.set(e.id,e.a);}if(matches.size===1){const a=matches.values().next().value;for(const s of group)add(inferred,s,a);}}
 for(const a of answers)for(const alias of [a.answer,...(a.aliases||[])]){const w=words(alias);if(!w||/\d/.test(w))continue;const tokens=w.split(' ');for(const d of descriptors){if(w.startsWith(d+' ')&&distinct(w.slice(d.length+1)))add(inferred,w.slice(d.length+1),a);if(w.endsWith(' '+d)&&distinct(w.slice(0,-d.length-1)))add(inferred,w.slice(0,-d.length-1),a);}for(const d of active){if(!w.startsWith(d+' ')&&distinct(w)&&!descriptors.some(other=>w.startsWith(other+' ')))add(inferred,d+' '+w,a);}if(tokens.length>=2){for(const t of tokens.filter(distinct))if(t.length>=5||tokens.some(x=>descriptors.includes(x)))add(inferred,t,a);if(tokens.length>=3){for(let i=0;i<tokens.length-1;i++){const pair=tokens.slice(i,i+2).join(' ');if(distinct(pair))add(inferred,pair,a);}}const initials=tokens.map(t=>t[0]).join('');if(initials.length>=3&&initials.length<=6)add(inferred,initials,a);}for(const [from,to] of [['samudera','samudra'],['sumatera','sumatra'],['tiongkok','cina'],['china','cina'],['menthik','mentik'],['dj','j'],['tj','c'],['oe','u']]){if(w.includes(from))add(inferred,w.replaceAll(from,to),a);if(from.length>=4&&w.includes(to))add(inferred,w.replaceAll(to,from),a);}}
 if(inferred.has(k))return result(inferred.get(k));if(k.length<4||/\d/.test(k)||generic.has(cleaned)||/\b(?:dan|and)\b/.test(cleaned))return null;if(descriptors.some(d=>cleaned.startsWith(d+' ')&&!active.has(d)))return null;
 function edit(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let prev=Array.from({length:b.length+1},(_,i)=>i),before=null;for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++){row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],before[j-2]+1);}before=prev;prev=row;}return prev[b.length];}
 const candidates=new Map(exact);for(const [s,e] of inferred)if(!candidates.has(s))candidates.set(s,e);const limit=k.length<7?1:k.length<12?2:k.length<20?3:4;const best=new Map();for(const e of candidates.values()){if(e.k.length<4||/\d/.test(e.k))continue;const d=edit(k,e.k,limit);if(d>limit||d/Math.max(k.length,e.k.length)>.28)continue;const prior=best.get(e.id);if(!prior||d<prior.d||(d===prior.d&&prior.ambiguous&&!e.ambiguous))best.set(e.id,{...e,d});}const ranked=[...best.values()].sort((a,b)=>a.d-b.d);if(!ranked.length||ranked[0].ambiguous||ranked[1]?.d===ranked[0].d)return null;return result(ranked[0],true);
}
export function shareText(day, results) {
  const score = results.reduce((s, r) => s + r.score, 0);
  return `krillnesia. #${day} 🦐\n${score}/700 · ${score * 10}m\n${results.map(r => TIERS[r.tier]?.emoji || '⬛').join('')}\nhttps://ilyxx.dev/krillnesia/`;
}
