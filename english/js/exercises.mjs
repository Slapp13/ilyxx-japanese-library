// Mengubah bank materi menjadi rangkaian soal.
import { shuffle, sample, normalize } from "./util.mjs";
import { canListen, canRecord } from "./audio.mjs";
import { loadLevel } from "./course.mjs";

const PROPER = new Set("I I'm I'd I'll I've English Jakarta Indonesia Everest Bandung Monday Tuesday Wednesday Thursday Friday Saturday Sunday London Japan Singapore French Prague Spain".split(" "));
export const tokens = (text) => text.split(/\s+/).map((word) => word.replace(/^["“(]+|[.,!?;:"”)]+$/g, "")).filter(Boolean);
function bankTokens(text) {
  const list = tokens(text);
  if (list.length && !PROPER.has(list[0])) list[0] = list[0][0].toLowerCase() + list[0].slice(1);
  return list;
}
const overlap = (a, b) => { const words = new Set(normalize(a).split(" ")); return normalize(b).split(" ").filter((word) => words.has(word)).length; };
const others = (list, item, field, count) => {
  const taken = new Set([normalize(item[field])]);
  const pool = shuffle(list).filter((other) => { const text = normalize(other[field]); if (taken.has(text)) return false; taken.add(text); return true; });
  return pool.slice(0, count).map((other) => other[field]);
};
const near = (list, item, field, count) => shuffle(list).filter((other) => other.key !== item.key && normalize(other[field]) !== normalize(item[field]))
  .sort((a, b) => overlap(item[field], b[field]) - overlap(item[field], a[field])).slice(0, count).map((other) => other[field]);

export const make = {
  learn: (words) => ({ type: "learn", words }),
  meaning: (word, unit) => ({ type: "pick", key: word.key, skill: "vocabulary", title: "Apa artinya?", text: word.en, say: word.en, answer: word.id, options: shuffle([word.id, ...others(unit.words, word, "id", 3)]), note: word.def }),
  reverse: (word, unit) => ({ type: "pick", key: word.key, skill: "vocabulary", title: "Pilih bahasa Inggrisnya", text: word.id, english: true, answer: word.en, options: shuffle([word.en, ...others(unit.words, word, "en", 3)]), after: word.en, note: word.def }),
  define: (word, unit) => ({ type: "pick", key: word.key, skill: "vocabulary", title: "Which word matches this definition?", text: word.def, english: true, answer: word.en, options: shuffle([word.en, ...others(unit.words, word, "en", 3)]), after: word.en, note: word.id }),
  hearWord: (word, unit) => (canListen() ? { type: "pick", key: word.key, skill: "listening", title: "Dengarkan, lalu pilih artinya", audio: word.en, answer: word.id, options: shuffle([word.id, ...others(unit.words, word, "id", 3)]), note: `${word.en} = ${word.id}` } : make.meaning(word, unit)),
  spell: (word) => ({ type: "type", key: word.key, skill: "writing", title: "Tulis dalam bahasa Inggris", text: word.id, hint: word.def, accept: [word.en], after: word.en, note: word.def }),
  match: (words) => ({ type: "match", skill: "vocabulary", title: "Pasangkan kata dengan artinya", pairs: sample(words, 5).map((word) => ({ key: word.key, a: word.en, b: word.id })) }),
  translate: (sentence, unit) => ({ type: "pick", key: sentence.key, skill: "reading", title: "Pilih terjemahan yang tepat", text: sentence.en, say: sentence.en, answer: sentence.id, options: shuffle([sentence.id, ...near(unit.sentences, sentence, "id", 2)]) }),
  build: (sentence, unit, extra = 3) => {
    const base = bankTokens(sentence.en), have = new Set(base.map((word) => word.toLowerCase()));
    const spare = [...new Set(unit.sentences.filter((other) => other.key !== sentence.key).flatMap((other) => bankTokens(other.en)))].filter((word) => !have.has(word.toLowerCase()));
    return { type: "build", key: sentence.key, skill: "grammar", title: "Susun kalimat bahasa Inggrisnya", text: sentence.id, bank: shuffle([...base, ...sample(spare, extra)]), accept: [sentence.en, ...sentence.alts], after: sentence.en };
  },
  hearBuild: (sentence, unit) => (canListen() ? { ...make.build(sentence, unit, 4), skill: "listening", title: "Susun kalimat yang kamu dengar", text: "", audio: sentence.en, accept: [sentence.en], note: sentence.id } : make.build(sentence, unit)),
  dictate: (sentence, unit) => (canListen() ? { type: "type", key: sentence.key, skill: "listening", title: "Ketik kalimat yang kamu dengar", audio: sentence.en, accept: [sentence.en], after: sentence.en, note: sentence.id, long: true } : make.build(sentence, unit)),
  speak: (sentence, unit) => (canRecord() ? { type: "speak", key: sentence.key, skill: "speaking", title: "Ucapkan kalimat ini", text: sentence.en, note: sentence.id } : make.translate(sentence, unit)),
  gap: (item) => ({ type: "gap", key: item.key, skill: "grammar", title: "Lengkapi kalimatnya", text: item.text, answer: item.options[0], options: shuffle(item.options), note: item.why }),
  question: (item, unit) => ({ type: "pick", key: item.key, skill: "reading", title: "Jawab berdasarkan bacaan", text: item.text, answer: item.options[0], options: shuffle(item.options), passage: unit.reading }),
};
const advanced = (unit) => ["b2", "c1", "c2"].includes(unit.level);

function words(unit, from) {
  const list = unit.words.slice(from, from + 7), rest = shuffle(list);
  const out = [];
  [[0, 2], [2, 5], [5, 7]].forEach(([a, b]) => {
    const group = list.slice(a, b);
    out.push(make.learn(group), ...shuffle(group).map((word) => (advanced(unit) ? make.define(word, unit) : make.meaning(word, unit))));
  });
  out.push(make.match(list));
  out.push(...rest.slice(0, 3).map((word) => make.hearWord(word, unit)), ...rest.slice(3, 5).map((word) => make.reverse(word, unit)), ...rest.slice(4, 7).map((word) => make.spell(word)));
  return out;
}
function sentences(unit) {
  const s = shuffle(unit.sentences);
  return [
    make.translate(s[0], unit), make.build(s[1], unit), make.hearBuild(s[2], unit), make.translate(s[3], unit), make.build(s[4], unit),
    make.speak(s[0], unit), make.hearBuild(s[5], unit), make.build(s[6], unit), make.translate(s[7], unit), make.dictate(s[8], unit), make.build(s[9], unit), make.speak(s[4], unit), make.dictate(s[1], unit),
  ];
}
function grammar(unit) {
  const g = shuffle(unit.grammar), s = sample(unit.sentences, 3);
  return [{ type: "note", unit }, ...g.slice(0, 3).map(make.gap), make.build(s[0], unit), ...g.slice(3, 6).map(make.gap), make.build(s[1], unit), ...g.slice(6).map(make.gap), make.build(s[2], unit, 4)];
}
function reading(unit) {
  return [{ type: "passage", unit }, ...unit.reading.questions.map((item) => make.question(item, unit)), { type: "write", skill: "writing", unit }];
}
function challenge(unit) {
  const w = shuffle(unit.words), s = shuffle(unit.sentences), g = shuffle(unit.grammar);
  return shuffle([
    make.spell(w[0]), make.spell(w[1]), make.spell(w[2]), advanced(unit) ? make.define(w[3], unit) : make.reverse(w[3], unit), make.hearWord(w[4], unit),
    make.gap(g[0]), make.gap(g[1]), make.gap(g[2]), make.gap(g[3]),
    make.build(s[0], unit, 5), make.build(s[1], unit, 5), make.hearBuild(s[2], unit), make.dictate(s[3], unit), make.dictate(s[4], unit),
  ]);
}
export const lesson = (unit, id) => ({ words1: () => words(unit, 0), words2: () => words(unit, 7), sentences: () => sentences(unit), grammar: () => grammar(unit), reading: () => reading(unit), challenge: () => challenge(unit) })[id]();

// Ekspres Harian: 10 soal campuran. Pemanggilnya mengunci acakannya dengan tanggal.
export function express(units) {
  const pick = sample(units, 6), at = (i) => pick[i % pick.length], word = (i) => sample(at(i).words, 1)[0], line = (i) => sample(at(i).sentences, 1)[0], gap = (i) => sample(at(i).grammar, 1)[0];
  return [make.reverse(word(0), at(0)), make.gap(gap(1)), make.build(line(2), at(2)), make.hearWord(word(3), at(3)), make.translate(line(4), at(4)), make.gap(gap(5)), make.spell(word(1)), make.hearBuild(line(0), at(0)), make.gap(gap(3)), make.build(line(5), at(5), 4)];
}

export const exam = (units) => shuffle(units.flatMap((unit, index) => {
  const word = sample(unit.words, 1)[0], sentence = sample(unit.sentences, 1)[0];
  const second = [() => make.spell(word), () => make.build(sentence, unit, 5), () => make.hearBuild(sentence, unit), () => make.dictate(sentence, unit)][index % 4]();
  return [make.gap(sample(unit.grammar, 1)[0]), second];
}));
export function placement(units) {
  const [a, b, c, d, e] = sample(units, 5);
  return [make.gap(sample(a.grammar, 1)[0]), make.reverse(sample(b.words, 1)[0], b), make.gap(sample(c.grammar, 1)[0]), make.translate(sample(d.sentences, 1)[0], d), make.gap(sample(e.grammar, 1)[0])];
}

export async function find(key) {
  const match = /^((.+)-(\d+)):([wsgq])(\d+)$/.exec(key);
  if (!match) return null;
  const unit = (await loadLevel(match[2]))[Number(match[3]) - 1];
  const item = unit?.[{ w: "words", s: "sentences", g: "grammar" }[match[4]]]?.[Number(match[5])] || (match[4] === "q" ? unit?.reading.questions[Number(match[5])] : null);
  return item ? { kind: match[4], item, unit } : null;
}
export async function review(keys) {
  const out = [];
  for (const [index, key] of keys.entries()) {
    const found = await find(key);
    if (!found) continue;
    const { kind, item, unit } = found;
    if (kind === "w") out.push([make.spell, make.hearWord, make.reverse, make.meaning][index % 4](item, unit));
    else if (kind === "s") out.push([make.build, make.hearBuild, make.translate][index % 3](item, unit));
    else if (kind === "g") out.push(make.gap(item));
    else out.push(make.question(item, unit));
  }
  return out;
}
export const listening = (units) => shuffle(sample(units, 6).flatMap((unit) => { const [a, b] = sample(unit.sentences, 2); return [make.hearBuild(a, unit), make.dictate(b, unit)]; })).slice(0, 10);
export const speaking = (units) => sample(units.flatMap((unit) => unit.sentences.map((sentence) => ({ type: "speak", key: sentence.key, skill: "speaking", title: "Ucapkan kalimat ini", text: sentence.en, note: sentence.id }))), 8);
