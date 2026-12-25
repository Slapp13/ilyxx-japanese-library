export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const nf = new Intl.NumberFormat("id-ID");

export function shuffle(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export const sample = (list, count) => shuffle(list).slice(0, count);

export function today(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function addDays(day, count) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

const NUMBERS = { 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten", 12: "twelve", 30: "thirty" };
// Menyamakan huruf besar, tanda baca, angka, dan bentuk singkat supaya jawaban yang setara tetap diterima.
export function normalize(text) {
  return String(text).normalize("NFKC").toLowerCase().replace(/[’‘`]/g, "'")
    .replace(/\bim\b/g, "i am").replace(/\bive\b/g, "i have").replace(/\b(do|does|did|is|are|was|were|has|have|had|would|could|should)nt\b/g, "$1 not").replace(/\bcant\b/g, "can not")
    .replace(/\bcan't\b/g, "can not").replace(/\bcannot\b/g, "can not").replace(/\bwon't\b/g, "will not").replace(/\bshan't\b/g, "shall not")
    .replace(/n't\b/g, " not").replace(/'m\b/g, " am").replace(/'re\b/g, " are").replace(/'ve\b/g, " have").replace(/'ll\b/g, " will").replace(/\blet's\b/g, "let us")
    .replace(/'/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()
    .split(" ").map((word) => NUMBERS[word] || word).join(" ");
}
export function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
// "ok" = tepat, "typo" = salah ketik kecil, "no" = salah
export function grade(reply, accepted) {
  const given = normalize(reply);
  if (!given) return "no";
  const answers = accepted.map(normalize);
  if (answers.includes(given)) return "ok";
  return answers.some((answer) => {
    if (answer.length < 6 || distance(given, answer) !== 1) return false;
    const a = answer.split(" "), g = given.split(" ");
    if (a.length !== g.length) return false;
    // Salah ketik hanya dimaafkan pada kata panjang, dan bukan pada akhiran yang mengubah tata bahasa.
    const at = a.findIndex((word, i) => word !== g[i]);
    return a[at].length >= 5 && `${a[at]}s` !== g[at] && a[at] !== `${g[at]}s` && `${a[at]}d` !== g[at] && a[at] !== `${g[at]}d`;
  }) ? "typo" : "no";
}
