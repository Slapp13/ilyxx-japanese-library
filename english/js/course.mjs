// Bank materi: membaca berkas teks di data/ dan mengubahnya menjadi unit, pelajaran, dan soal.
export const LEVELS = [
  { id: "pre-a1", code: "Pre-A1", name: "Mulai dari nol", place: "Desa Halo", text: "Salam, angka, keluarga, dan benda di sekitar.", color: "#d9573b", scene: "village" },
  { id: "a1", code: "A1", name: "Pemula", place: "Kota Sehari-hari", text: "Rutinitas, belanja, arah jalan, dan cerita kemarin.", color: "#2f7d6b", scene: "town" },
  { id: "a2", code: "A2", name: "Dasar", place: "Pelabuhan Cerita", text: "Perjalanan, perbandingan, saran, dan rencana.", color: "#2d6f9e", scene: "harbor" },
  { id: "b1", code: "B1", name: "Menengah", place: "Hutan Pendapat", text: "Pengalaman, pengandaian, dan menyampaikan pendapat.", color: "#7a5a2e", scene: "forest" },
  { id: "b2", code: "B2", name: "Menengah atas", place: "Kota Gagasan", text: "Berita, argumen, dan cerita yang kaya detail.", color: "#8a3f62", scene: "city" },
  { id: "c1", code: "C1", name: "Mahir", place: "Lereng Nuansa", text: "Gaya formal, idiom, dan bahasa akademik.", color: "#4b5aa3", scene: "ridge" },
  { id: "c2", code: "C2", name: "Puncak", place: "Stasiun Terakhir", text: "Ironi, retorika, sastra, dan penguasaan penuh.", color: "#1f5863", scene: "summit" },
];
export const levelOf = (id) => LEVELS.find((level) => level.id === id);

export const LESSONS = [
  { id: "words1", name: "Kosakata 1", skill: "vocabulary", icon: "book" },
  { id: "words2", name: "Kosakata 2", skill: "vocabulary", icon: "cards" },
  { id: "sentences", name: "Kalimat", skill: "listening", icon: "chat" },
  { id: "grammar", name: "Tata bahasa", skill: "grammar", icon: "pencil" },
  { id: "reading", name: "Bacaan", skill: "reading", icon: "page" },
  { id: "challenge", name: "Tantangan", skill: "mixed", icon: "flag" },
];

const split = (text, mark) => text.split(mark).map((part) => part.trim());
const options = (text) => split(text, " / ");

export function parseLevel(id, source) {
  const units = [];
  let unit = null;
  source.replace(/\r/g, "").split("\n").forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    const fail = (why) => { throw new Error(`${id}.txt:${index + 1} ${why}: ${line}`); };
    if (line.startsWith("== ")) {
      const [title, subtitle] = split(line.slice(3), " | ");
      unit = { id: `${id}-${units.length + 1}`, level: id, index: units.length, title, subtitle, goal: "", notes: [], examples: [], words: [], sentences: [], grammar: [], reading: { title: "", lines: [], questions: [] }, task: null };
      units.push(unit);
      return;
    }
    const match = /^([a-z]+): (.*)$/.exec(line);
    if (!match || !unit) return fail("baris tidak dikenal");
    const [, key, value] = match;
    if (key === "goal") unit.goal = value;
    else if (key === "note") unit.notes.push(value);
    else if (key === "ex") { const [en, tr] = split(value, " = "); unit.examples.push({ en, id: tr }); }
    else if (key === "w") {
      const [en, tr, def] = split(value, " = ");
      if (!tr) fail("kosakata tanpa arti");
      unit.words.push({ key: `${unit.id}:w${unit.words.length}`, en, id: tr, def: def || "" });
    } else if (key === "s") {
      const [main, ...alts] = split(value, " || ");
      const [en, tr] = split(main, " = ");
      if (!tr) fail("kalimat tanpa arti");
      unit.sentences.push({ key: `${unit.id}:s${unit.sentences.length}`, en, id: tr, alts });
    } else if (key === "g") {
      const [text, choices, why] = split(value, " | ");
      if (!why) fail("soal tata bahasa tidak lengkap");
      unit.grammar.push({ key: `${unit.id}:g${unit.grammar.length}`, text, options: options(choices), why });
    } else if (key === "r") unit.reading.title = value;
    else if (key === "l") {
      const speaker = /^([A-Z][\w.', -]{0,60}?): (.*)$/.exec(value);
      unit.reading.lines.push(speaker ? { who: speaker[1], text: speaker[2] } : { who: "", text: value });
    } else if (key === "q") {
      const [text, choices] = split(value, " | ");
      if (!choices) fail("pertanyaan tanpa pilihan");
      unit.reading.questions.push({ key: `${unit.id}:q${unit.reading.questions.length}`, text, options: options(choices) });
    } else if (key === "t") {
      const [prompt, model] = split(value, " | ");
      if (!model) fail("tugas tanpa contoh");
      unit.task = { prompt, model };
    } else fail("kunci tidak dikenal");
  });
  return units;
}

export function parseStories(source) {
  const stories = [];
  source.replace(/\r/g, "").split("\n").forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    if (line.startsWith("== ")) {
      const [level, title, about] = split(line.slice(3), " | ");
      stories.push({ id: `story-${stories.length + 1}`, level, title, about, steps: [] });
      return;
    }
    const story = stories.at(-1);
    if (line.startsWith("? ")) {
      const [text, choices] = split(line.slice(2), " | ");
      story.steps.push({ ask: text, options: options(choices) });
      return;
    }
    const match = /^([^:]{1,24}): (.*) = (.*)$/.exec(line);
    if (!match) throw new Error(`stories.txt:${index + 1} baris tidak dikenal: ${line}`);
    story.steps.push({ who: match[1], en: match[2], id: match[3] });
  });
  return stories;
}

const cache = new Map();
async function fetchText(name) {
  const response = await fetch(new URL(`../data/${name}.txt`, import.meta.url));
  if (!response.ok) throw new Error(`Materi ${name} gagal dimuat (${response.status})`);
  return response.text();
}
const once = (name, parse) => {
  if (!cache.has(name)) cache.set(name, fetchText(name).then(parse).catch((error) => { cache.delete(name); throw error; }));
  return cache.get(name);
};
export const loadLevel = (id) => once(id, (text) => parseLevel(id, text));
export const loadStories = () => once("stories", parseStories);
