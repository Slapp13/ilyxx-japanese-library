// Pemeriksa bank materi. Jalankan: node english/tools/check-content.mjs
import { readFileSync } from "node:fs";
import { LEVELS, parseLevel, parseStories } from "../js/course.mjs";
const read = (name) => readFileSync(new URL(`../data/${name}.txt`, import.meta.url), "utf8");
const problems = [], total = { unit: 0, kosakata: 0, kalimat: 0, "tata bahasa": 0, bacaan: 0, pertanyaan: 0, tugas: 0 };
const bad = (where, why) => problems.push(`${where}: ${why}`);
const dup = (list) => list.filter((item, index) => list.indexOf(item) !== index);
const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const allWords = new Map();
for (const level of LEVELS) {
  const units = parseLevel(level.id, read(level.id));
  if (units.length !== 12) bad(level.id, `${units.length} unit, seharusnya 12`);
  for (const unit of units) {
    const at = `${unit.id} (${unit.title})`;
    total.unit += 1; total.kosakata += unit.words.length; total.kalimat += unit.sentences.length; total["tata bahasa"] += unit.grammar.length;
    total.bacaan += 1; total.pertanyaan += unit.reading.questions.length; total.tugas += unit.task ? 1 : 0;
    if (unit.words.length !== 14) bad(at, `${unit.words.length} kosakata`);
    if (unit.sentences.length !== 10) bad(at, `${unit.sentences.length} kalimat`);
    if (unit.grammar.length !== 8) bad(at, `${unit.grammar.length} soal tata bahasa`);
    if (unit.reading.questions.length !== 4) bad(at, `${unit.reading.questions.length} pertanyaan bacaan`);
    if (!unit.goal || !unit.notes.length || unit.examples.length < 2 || !unit.task || !unit.reading.title || !unit.reading.lines.length) bad(at, "bagian belum lengkap");
    dup(unit.words.map((w) => plain(w.en))).forEach((w) => bad(at, `kata ganda "${w}"`));
    dup(unit.words.map((w) => plain(w.id))).forEach((w) => bad(at, `arti ganda "${w}"`));
    if (["b2", "c1", "c2"].includes(level.id)) unit.words.filter((w) => !w.def).forEach((w) => bad(at, `"${w.en}" tanpa definisi`));
    dup(unit.sentences.map((s) => plain(s.id))).forEach((s) => bad(at, `terjemahan ganda "${s}"`));
    for (const word of unit.words) {
      const seen = allWords.get(plain(word.en));
      if (seen) console.log(`info: "${word.en}" ada di ${seen} dan ${unit.id}`);
      allWords.set(plain(word.en), unit.id);
    }
    for (const g of unit.grammar) {
      if (g.options.length !== 3 || dup(g.options.map((o) => o.trim())).length) bad(at, `pilihan bermasalah: ${g.text}`);
      if (!g.text.includes("___")) bad(at, `tanpa bagian kosong: ${g.text}`);
    }
    for (const q of unit.reading.questions) if (q.options.length !== 3 || dup(q.options).length) bad(at, `pilihan bermasalah: ${q.text}`);
    for (const s of unit.sentences) {
      if (/[—–]/.test(s.en + s.id)) bad(at, `tanda pisah panjang: ${s.en}`);
      if (s.en.split(" ").length < 2) bad(at, `kalimat terlalu pendek: ${s.en}`);
    }
  }
}
const stories = parseStories(read("stories"));
for (const story of stories) {
  if (!LEVELS.some((level) => level.id === story.level)) bad(story.title, "level tidak dikenal");
  const asks = story.steps.filter((step) => step.ask);
  if (asks.length < 4) bad(story.title, "pertanyaan kurang dari 4");
  asks.filter((a) => a.options.length !== 3 || dup(a.options).length).forEach((a) => bad(story.title, `pilihan bermasalah: ${a.ask}`));
}
console.log(total, "cerita:", stories.length);
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log("Semua materi lolos pemeriksaan.");
