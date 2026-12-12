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
export function matchAnswer(input, answers) {
  const key = normalize(input);
  if (!key || key.length > 256) return null;

  // Keep one candidate per normalized spelling. If a spelling belongs to
  // different canonical answers, reject it rather than awarding the wrong one.
  const byKey = new Map();
  for (const answer of answers) {
    const answerKey = normalize(answer.answer);
    for (const word of [answer.answer, ...(answer.aliases || [])]) {
      const wordKey = normalize(word);
      if (!wordKey) continue;
      const prior = byKey.get(wordKey);
      if (!prior) byKey.set(wordKey, { a: answer, key: wordKey, answerKey, ambiguous: false });
      else if (prior.answerKey !== answerKey) prior.ambiguous = true;
    }
  }

  const exact = byKey.get(key);
  if (exact) return exact.ambiguous ? null : { ...exact.a, correction: false };

  // One- to three-character inputs (C, Go, A, K, etc.) are exact-only.
  const allowance = key.length < 4 ? 0 : key.length < 8 ? 1 : 2;
  if (!allowance) return null;

  // Deduplicate fuzzy candidates by canonical answer so several aliases for
  // the same answer cannot create an artificial tie.
  const bestByAnswer = new Map();
  for (const entry of byKey.values()) {
    if (entry.ambiguous) continue;
    const d = distance(key, entry.key, allowance);
    if (d > allowance) continue;
    const prior = bestByAnswer.get(entry.answerKey);
    if (!prior || d < prior.d) bestByAnswer.set(entry.answerKey, { ...entry, d });
  }
  const candidates = [...bestByAnswer.values()].sort((a, b) => a.d - b.d);
  if (!candidates.length) return null;
  if (candidates[1] && candidates[0].d === candidates[1].d) return null;
  return { ...candidates[0].a, correction: true };
}
export function shareText(day, results) {
  const score = results.reduce((s, r) => s + r.score, 0);
  return `krillnesia. #${day} 🦐\n${score}/700 · ${score * 10}m\n${results.map(r => TIERS[r.tier]?.emoji || '⬛').join('')}\nhttps://ilyxx.dev/krillnesia/`;
}
