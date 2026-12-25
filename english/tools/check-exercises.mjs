// Membuat soal dari semua unit dan memastikan tiap soal bisa dijawab. Jalankan: node english/tools/check-exercises.mjs
import { readFileSync } from "node:fs";
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.window = { addEventListener() {}, speechSynthesis: { getVoices: () => [{ lang: "en-US", name: "Test" }] }, SpeechRecognition: class {} };
const { LEVELS, LESSONS, parseLevel } = await import("../js/course.mjs");
const ex = await import("../js/exercises.mjs");
const { grade } = await import("../js/util.mjs");
const problems = new Set(); let made = 0;
const bad = (unit, why) => problems.add(`${unit.id}: ${why}`);
function check(item, unit) {
  made += 1;
  if (item.options) {
    if (new Set(item.options.map((option) => option.toLowerCase())).size !== item.options.length) bad(unit, `pilihan kembar: ${item.options.join(" | ")}`);
    if (item.options.filter((option) => option === item.answer).length !== 1) bad(unit, `jawaban tidak tunggal: ${item.text}`);
    if (item.options.length < 3) bad(unit, `pilihan kurang: ${item.text || item.audio}`);
  }
  if (item.type === "match" && (new Set(item.pairs.map((p) => p.a)).size !== 5 || new Set(item.pairs.map((p) => p.b)).size !== 5)) bad(unit, "pasangan kembar");
  if (item.accept) {
    if (grade(item.accept[0], item.accept) !== "ok") bad(unit, `jawaban resmi ditolak: ${item.accept[0]}`);
    if (item.type === "build") {
      const pool = item.bank.map((word) => word.toLowerCase());
      for (const word of ex.tokens(item.accept[0])) { const at = pool.indexOf(word.toLowerCase()); if (at < 0) bad(unit, `"${word}" tidak ada di bank kata: ${item.accept[0]}`); else pool.splice(at, 1); }
      if (grade(ex.tokens(item.accept[0]).join(" "), item.accept) !== "ok") bad(unit, `susunan benar ditolak: ${item.accept[0]}`);
    }
  }
}
for (const level of LEVELS) {
  const units = parseLevel(level.id, readFileSync(new URL(`../data/${level.id}.txt`, import.meta.url), "utf8"));
  for (let round = 0; round < 25; round += 1) {
    for (const unit of units) for (const lesson of LESSONS) ex.lesson(unit, lesson.id).forEach((item) => check(item, unit));
    const exam = ex.exam(units); if (exam.length !== 24) bad(units[0], "ujian bukan 24 soal");
    exam.forEach((item) => check(item, units[0])); ex.placement(units).forEach((item) => check(item, units[0]));
  }
}
for (const [reply, answer, want] of [["im fine thank you", "I'm fine, thank you.", "ok"], ["I am fine thank you", "I'm fine, thank you.", "ok"], ["he dont", "He doesn't", "no"], ["she doesnt know", "She doesn't know.", "ok"], ["beautful", "beautiful", "typo"], ["books", "book", "no"], ["she walk", "She walks", "no"]])
  if (grade(reply, [answer]) !== want) problems.add(`penilaian "${reply}" menghasilkan ${grade(reply, [answer])}, seharusnya ${want}`);
console.log(`${made.toLocaleString("id-ID")} soal diperiksa.`);
if (problems.size) { console.error([...problems].slice(0, 60).join("\n")); process.exit(1); }
console.log("Semua soal bisa dijawab.");
