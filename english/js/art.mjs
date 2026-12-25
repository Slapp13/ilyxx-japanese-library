// Semua gambar di sini adalah SVG yang ditulis tangan untuk ilyxx.dev.
import { state } from "./store.mjs";

export const OUTFITS = [
  { id: "scarf", slot: "neck", name: "Syal musim dingin", price: 120 },
  { id: "bow", slot: "neck", name: "Dasi kupu-kupu", price: 150 },
  { id: "glasses", slot: "face", name: "Kacamata baca", price: 180 },
  { id: "cap", slot: "head", name: "Topi masinis", price: 250 },
  { id: "beret", slot: "head", name: "Baret pelukis", price: 250 },
  { id: "headphones", slot: "head", name: "Headphone", price: 300 },
  { id: "toga", slot: "head", name: "Topi wisuda", price: 500 },
  { id: "crown", slot: "head", name: "Mahkota emas", price: 900 },
];
/* Cat kereta di bengkel. Dunia 3D membaca id yang dipakai dari state.wear.livery. */
export const LIVERIES = [
  { id: "botol", name: "Hijau botol", price: 0, body: "#17493c", trim: "#d8b25a", car: "#e6e2cf", wheel: "#8f2b22" },
  { id: "merah", name: "Merah ekspres", price: 200, body: "#a32620", trim: "#f1d9a0", car: "#f0e8d6", wheel: "#23282b" },
  { id: "biru", name: "Biru pesisir", price: 200, body: "#1d5488", trim: "#dfe9ee", car: "#eef3f4", wheel: "#23282b" },
  { id: "malam", name: "Kereta malam", price: 350, body: "#1b2140", trim: "#a99af0", car: "#2b3360", wheel: "#a99af0" },
  { id: "emas", name: "Emas perayaan", price: 800, body: "#c8952c", trim: "#3a2a12", car: "#f3dc9a", wheel: "#3a2a12" },
];
export function train(id, width = 132) {
  const c = LIVERIES.find((item) => item.id === id) || LIVERIES[0], wheel = (x, r = 6) => `<circle cx="${x}" cy="${46 - r}" r="${r}" fill="${c.wheel}"/><circle cx="${x}" cy="${46 - r}" r="${r * 0.38}" fill="${c.trim}"/>`;
  return `<svg class="train" width="${width}" height="${Math.round(width * 0.375)}" viewBox="0 0 144 54" aria-hidden="true"><path d="M0 47.500h144" stroke="currentColor" stroke-opacity=".45" stroke-width="2.500"/><path d="M4 14q0-4 4-4h50q4 0 4 4v24H4z" fill="${c.car}"/><path d="M4 27h58v11H4z" fill="${c.body}"/><path d="M4 26h58" stroke="${c.trim}" stroke-width="2"/><g fill="#182a2e"><path d="M10 15h9v8h-9zM23 15h9v8h-9zM36 15h9v8h-9zM49 15h8v8h-8z"/></g>${wheel(15)}${wheel(51)}<path d="M62 36h8" stroke="#23282b" stroke-width="3"/><path d="M70 12h24v26H70z" fill="${c.body}"/><path d="M67 8h30v5H67z" fill="${c.trim}"/><path d="M75 17h13v9H75z" fill="#182a2e"/><path d="M94 20h34q5 0 5 6v12H94z" fill="${c.body}"/><path d="M103 20v18M118 20v18" stroke="${c.trim}" stroke-width="2.500"/><path d="M121 8h8l-1.500 12h-5z" fill="${c.body}"/><path d="M119.500 6h11v4h-11z" fill="${c.trim}"/><path d="M108 20q0-6 4-6t4 6z" fill="${c.trim}"/><path d="M133 36l9 9h-9z" fill="${c.trim}"/>${wheel(79, 8)}${wheel(100, 8)}${wheel(122)}</svg>`;
}
const WEAR = {
  scarf: `<path d="M66 128q34 20 68 0l4 14q-38 20-76 0z" fill="#2d6f9e"/><path d="M116 142l16-4 6 36-17 3z" fill="#235a82"/><path d="M121 169l16-3m-15 7 16-3" stroke="#f7ecd2" stroke-width="2"/>`,
  bow: `<path d="M100 141l-24-12v24zM100 141l24-12v24z" fill="#1f5863"/><circle cx="100" cy="141" r="6" fill="#f0b64c"/>`,
  glasses: `<g fill="#fff" fill-opacity=".35" stroke="#2a2430" stroke-width="4"><circle cx="73" cy="83" r="16"/><circle cx="127" cy="83" r="16"/><path d="M89 82q11-7 22 0" fill="none"/></g>`,
  cap: `<path d="M58 44q4-34 42-34t42 34q-42-16-84 0z" fill="#1f5863"/><path d="M56 46q44-20 88 0l-3 9q-41-17-82 0z" fill="#143f4c"/><circle cx="100" cy="28" r="7" fill="#f0b64c"/>`,
  beret: `<path d="M50 42q6-32 58-32 44 2 42 24-14 12-50 8-30-2-50 0z" fill="#8a3f62"/><path d="M104 11l5-9" stroke="#8a3f62" stroke-width="5" stroke-linecap="round"/>`,
  headphones: `<path d="M42 84Q40 22 100 22t58 62" fill="none" stroke="#2a2430" stroke-width="8"/><rect x="30" y="72" width="18" height="34" rx="9" fill="#f0b64c"/><rect x="152" y="72" width="18" height="34" rx="9" fill="#f0b64c"/>`,
  toga: `<path d="M66 38q34-14 68 0v14q-34-13-68 0z" fill="#22303a"/><path d="M100 4l62 22-62 20-62-20z" fill="#2f434f"/><path d="M152 28v28" stroke="#f0b64c" stroke-width="3"/><path d="M148 54h8l2 14h-12z" fill="#f0b64c"/>`,
  crown: `<path d="M64 42l-6-34 22 16 20-22 20 22 22-16-6 34q-36-14-72 0z" fill="#f0b64c"/><circle cx="100" cy="27" r="5" fill="#b44029"/><circle cx="76" cy="32" r="3.5" fill="#2d6f9e"/><circle cx="124" cy="32" r="3.5" fill="#2d6f9e"/>`,
};
const EYE = {
  open: `<g class="fox-eyes"><ellipse cx="73" cy="83" rx="7" ry="9"/><ellipse cx="127" cy="83" rx="7" ry="9"/><g fill="#fff"><circle cx="76" cy="79" r="2.6"/><circle cx="130" cy="79" r="2.6"/></g></g>`,
  smile: `<path d="M63 86q10-13 20 0M117 86q10-13 20 0" fill="none" stroke="#2a2430" stroke-width="5" stroke-linecap="round"/>`,
  shut: `<path d="M63 82q10 9 20 0M117 82q10 9 20 0" fill="none" stroke="#2a2430" stroke-width="5" stroke-linecap="round"/>`,
  sad: `<g><ellipse cx="73" cy="86" rx="7" ry="8"/><ellipse cx="127" cy="86" rx="7" ry="8"/><g fill="#fff"><circle cx="75" cy="83" r="2.6"/><circle cx="129" cy="83" r="2.6"/></g></g><path d="M60 72l18-7M140 72l-18-7" stroke="#2a2430" stroke-width="4" stroke-linecap="round"/>`,
  think: `<g><ellipse cx="76" cy="80" rx="7" ry="9"/><ellipse cx="130" cy="80" rx="7" ry="9"/><g fill="#fff"><circle cx="79" cy="76" r="2.6"/><circle cx="133" cy="76" r="2.6"/></g></g><path d="M118 62l20 3" stroke="#2a2430" stroke-width="4" stroke-linecap="round"/>`,
};
const MOODS = {
  happy: ["open", `<path d="M90 121q10 9 20 0" />`], cheer: ["smile", `<path d="M88 120q12 16 24 0z" fill="#7c2a22"/>`],
  sad: ["sad", `<path d="M91 126q9-7 18 0"/>`], think: ["think", `<path d="M93 123h14"/>`],
  sleep: ["shut", `<path d="M94 122q6 4 12 0"/>`], read: ["shut", `<path d="M91 121q9 7 18 0"/>`],
};
export function fox(mood = "happy", { size = 120, wear = state.wear, label = "" } = {}) {
  const [eyes, mouth] = MOODS[mood];
  const arms = mood === "cheer"
    ? `<path d="M68 156Q44 140 40 116M132 156q24-16 28-40" class="fox-arm"/>`
    : mood === "read" ? "" : `<path d="M74 152q-8 18 2 34M126 152q8 18-2 34" class="fox-arm"/>`;
  const book = mood === "read" ? `<path d="M100 164q-22-12-44-4v32q22-7 44 4 22-11 44-4v-32q-22-8-44 4z" fill="#fffaf0" stroke="#1f5863" stroke-width="5" stroke-linejoin="round"/><path d="M100 164v32M66 170q12-2 24 3m-24 6q12-2 24 3m20-9q12-5 24-3m-24 12q12-5 24-3" fill="none" stroke="#1f5863" stroke-width="2.5"/>` : "";
  const zzz = mood === "sleep" ? `<g class="fox-zzz" fill="none" stroke="#4b5aa3" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M160 30h14l-14 16h14"/><path d="M180 8h10l-10 12h10"/></g>` : "";
  return `<svg class="fox fox-${mood}" width="${size}" height="${Math.round(size * 1.05)}" viewBox="0 0 200 210" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>
<g class="fox-tail"><path d="M126 194c52 8 82-34 58-92-6 30-30 32-48 50z" fill="#cf4a2e"/><path d="M184 102c10 24 11 44 4 60-10-12-18-16-28-19 14-9 22-22 24-41z" fill="#fff3dc"/></g>
<path d="M60 198c-4-48 12-82 40-82s44 34 40 82z" fill="#d9573b"/><path d="M80 198c-4-38 4-64 20-64s24 26 20 64z" fill="#fff3dc"/>
<g fill="none" stroke="#3b2620" stroke-width="13" stroke-linecap="round">${arms}</g>
<ellipse cx="80" cy="197" rx="17" ry="9" fill="#3b2620"/><ellipse cx="120" cy="197" rx="17" ry="9" fill="#3b2620"/>
<g class="fox-head"><path d="M46 72L38 12q28 6 50 32zM154 72l8-60q-28 6-50 32z" fill="#d9573b"/><path d="M52 58l-5-33q16 5 28 19zM148 58l5-33q-16 5-28 19z" fill="#3b2620"/>
<path d="M100 34c38 0 64 24 64 52 0 28-36 44-64 54-28-10-64-26-64-54 0-28 26-52 64-52z" fill="#e2623f"/>
<path d="M36 86c18-6 42 0 54 20 5 9 8 20 10 34-28-10-64-26-64-54zM164 86c-18-6-42 0-54 20-5 9-8 20-10 34 28-10 64-26 64-54z" fill="#fff3dc"/><path d="M82 116q18-12 36 0l-8 20-10 4-10-4z" fill="#fff3dc"/>
<g fill="#2a2430">${EYE[eyes]}<path d="M90 106q10-6 20 0-2 10-10 12-8-2-10-12z"/></g><g fill="none" stroke="#2a2430" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${mouth}</g>
${WEAR[wear.face] || ""}${WEAR[wear.head] || ""}</g>${WEAR[wear.neck] || ""}${book}${zzz}</svg>`;
}

const ICON = {
  book: `<path d="M12 6Q8 3 3 4v14q5-1 9 2 4-3 9-2V4q-5-1-9 2zm0 0v14"/>`, cards: `<rect x="3" y="7" width="12" height="14" rx="2"/><path d="M8 4h11a2 2 0 0 1 2 2v11"/>`,
  chat: `<path d="M4 4h16v12H11l-5 4v-4H4zM8 8.5h8M8 12h5"/>`, pencil: `<path d="M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4"/>`, page: `<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3"/>`,
  flag: `<path d="M6 21V4M6 5q5-3 9 0t5 0v9q-3 2-6 0t-8 0"/>`, home: `<path d="M3 11l9-7 9 7M6 9v11h12V9M10 20v-6h4v6"/>`, dumbbell: `<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>`,
  target: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>`, bag: `<path d="M5 8h14l1 13H4zM9 8a3 3 0 0 1 6 0"/>`, user: `<circle cx="12" cy="8" r="4"/><path d="M4 21q1-7 8-7t8 7"/>`,
  flame: `<path d="M12 3q1 4 4 7t2 7a6 6 0 0 1-12 0q0-3 2-5 1 2 2 2 1-6 2-11z"/>`, gem: `<path d="M6 4h12l4 6-10 11L2 10zM2 10h20M9 10l3 11 3-11-3-6z"/>`, bolt: `<path d="M13 2L5 14h6l-1 8 9-13h-6z"/>`, heart: `<path d="M12 20S3 14.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 14.5 12 20 12 20z"/>`,
  sound: `<path d="M4 9v6h4l5 4V5L8 9zM16 9q2 3 0 6M18.5 6.5q4 5.5 0 11"/>`, slow: `<path d="M3 16h15q3 0 3-3t-3-3h-1M4 16a6 6 0 0 1 12 0M7 16v3m7-3v3"/>`, mic: `<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>`,
  train: `<path d="M7 17.5V7a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v10.5zM7 11h10M12 3v8M5 21l2.5-3.5M19 21l-2.5-3.5"/><path d="M9.6 14.3h.01M14.4 14.3h.01" stroke-width="2.6"/>`, whistle: `<path d="M3 9h11l7-3v5l-6 1a6 6 0 1 1-10-3M9 5V3M13 5l1-2M5 5L4 3"/>`, brush: `<path d="M14 4l6 6-8 6-4-4zM8 12l4 4q-2 5-8 4 2-2 1-4t3-4z"/>`,
  music: `<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>`, globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3q5 4 5 9t-5 9M12 3Q7 7 7 12t5 9"/>`, list: `<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>`,
  close: `<path d="M5 5l14 14M19 5L5 19"/>`, check: `<path d="M4 13l5 5L20 6"/>`, lock: `<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`, gear: `<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>`,
  star: `<path d="M12 3l2.7 6 6.3.700-4.7 4.3 1.3 6.3L12 17l-5.6 3.3L7.7 14 3 9.7 9.3 9z"/>`, clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`, shield: `<path d="M12 3l8 3v6q0 6-8 9-8-3-8-9V6z"/>`, back: `<path d="M15 5l-7 7 7 7"/>`, repeat: `<path d="M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5"/>`, search: `<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>`,
};
export const icon = (name, size = 24) => `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;

export const stars = (won, all = 3, words = "") => `<span class="stars" role="img" aria-label="${words || `${won} dari ${all} bintang`}">${Array.from({ length: all }, (_, i) => `<svg viewBox="0 0 20 20" class="${i < won ? "on" : ""}" style="--n:${i}"><path d="M10 1.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L10 15.100 4.700 18l1.100-6L1.400 7.800l6-.8z"/></svg>`).join("")}</span>`;
// Pengukur tekanan uap: jarum berputar dari 0 sampai penuh.
export const gauge = () => `<svg class="dial" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" class="rim"/><circle cx="32" cy="32" r="25" class="face"/><path d="M14.700 42A20 20 0 1 1 49.300 42" class="scale"/><path d="M45.300 17.100A20 20 0 0 1 49.300 42" class="hot"/><g class="ticks"><path d="M32 12v4M17.900 17.900l2.800 2.800M46.100 17.900l-2.800 2.800M12 32h4M52 32h-4"/></g><g class="needle"><path d="M32 13l2.200 20h-4.400z"/></g><circle cx="32" cy="32" r="4" class="pin"/></svg>`;

// Pemandangan tiap level.
const tree = (x, y, s, c = "#205562") => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-40l-9 15h4l-9 14h5L-20 6h16v10h8V6h16L9-11h5L5-25h4z" fill="${c}"/>`;
const house = (x, y, w, h, wall, roof) => `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${wall}"/><path d="M${x - 7} ${y}l${w / 2 + 7}-${w * 0.45} ${w / 2 + 7} ${w * 0.45}z" fill="${roof}"/><path d="M${x + w * 0.2} ${y + h * 0.3}h${w * 0.22}v${h * 0.3}h-${w * 0.22}zM${x + w * 0.58} ${y + h * 0.35}h${w * 0.22}v${h * 0.65}h-${w * 0.22}z" fill="#f0b64c"/>`;
const tower = (x, h, w, c) => `<path d="M${x} ${170 - h}h${w}v${h}h-${w}z" fill="${c}"/>` + Array.from({ length: Math.floor((h - 12) / 14) }, (_, i) => `<path d="M${x + 5} ${178 - h + i * 14}h${w - 10}" stroke="#f7d48a" stroke-width="4" stroke-dasharray="4 5"/>`).join("");
const SCENES = {
  village: ["#a9d0d2", "#fbe6bb", `<circle cx="470" cy="62" r="30" fill="#ee6942"/><path d="M0 140q120-50 260-12t340-26v98H0z" fill="#7fae8f"/><path d="M0 162q180-34 340-6t260-16v60H0z" fill="#4b8a72"/>${house(120, 112, 46, 34, "#fff3dc", "#b44029")}${house(186, 122, 36, 28, "#f3dfb8", "#2f5f6e")}${house(392, 116, 44, 32, "#fff3dc", "#8a3f62")}${tree(86, 146, 0.8)}${tree(250, 150, 0.9)}${tree(464, 146, 1)}`],
  town: ["#9cc9cf", "#ffeec4", `<circle cx="120" cy="54" r="26" fill="#ee6942"/><path d="M0 130l110-46 90 34 120-52 130 54 150-38v118H0z" fill="#7db0a8"/>${house(70, 108, 52, 54, "#f3dfb8", "#b44029")}${house(136, 120, 44, 42, "#fff3dc", "#1f5863")}${house(330, 104, 58, 58, "#fff3dc", "#d9573b")}${house(404, 118, 46, 44, "#f3dfb8", "#4b5aa3")}<path d="M0 160h600v40H0z" fill="#2f7d6b"/><path d="M0 178h600" stroke="#fbe6bb" stroke-width="3" stroke-dasharray="22 16"/>${tree(230, 156, 1)}${tree(506, 156, 1.1)}`],
  harbor: ["#8fbfd0", "#fde3b4", `<circle cx="300" cy="96" r="38" fill="#ee6942"/><path d="M0 118l90-26 80 20 70 6H0zM600 112l-110-34-90 34-60 6h260z" fill="#4a8387"/><path d="M0 116h600v84H0z" fill="#3a7d94"/><path d="M262 130h76m-60 12h44m-60 14h70" stroke="#ffd39a" stroke-width="4" stroke-linecap="round"/><path d="M120 150h84l-16 22h-52z" fill="#b44029"/><path d="M160 84v64h-40zM166 96l34 52h-34z" fill="#fff3dc"/><path d="M470 74h18l6 70h-30z" fill="#fff3dc"/><path d="M468 92h22l1 14h-24zM465 122h28l1 12h-30z" fill="#b44029"/><path d="M466 62h26v12h-26z" fill="#f0b64c"/><path d="M430 144h100v56H430z" fill="#205562"/>`],
  forest: ["#b7d3bb", "#f7e6b4", `<circle cx="440" cy="60" r="28" fill="#ee6942"/><path d="M0 130q150-60 300-20t300-20v110H0z" fill="#7fa487"/>${[20, 64, 118, 160, 214, 262, 330, 372, 428, 486, 530, 580].map((x, i) => tree(x, 146 + (i % 3) * 8, 1.1 + (i % 4) * 0.22, i % 2 ? "#2f6b5c" : "#1f5863")).join("")}<path d="M0 172q200-20 600 0v28H0z" fill="#173f45"/>`],
  city: ["#d9a7a0", "#fbe0b4", `<circle cx="200" cy="74" r="34" fill="#d9573b"/>${tower(20, 70, 46, "#6d5273")}${tower(74, 104, 40, "#573f62")}${tower(250, 118, 44, "#573f62")}${tower(304, 80, 50, "#6d5273")}${tower(400, 130, 40, "#4a3556")}${tower(450, 92, 54, "#6d5273")}${tower(520, 110, 42, "#573f62")}<path d="M0 168h600v32H0z" fill="#33263f"/><path d="M0 172h600" stroke="#f0b64c" stroke-width="3"/>`],
  ridge: ["#a9b7dc", "#f5dfc6", `<circle cx="130" cy="58" r="26" fill="#ee6942"/><path d="M0 200V140L120 70l70 50 110-96 90 80 80-44 130 84v56z" fill="#7787bd"/><path d="M300 24l-46 40 26-6 18 14 20-16 30 10zM470 60l-26 14 18 2 14 8 12-8z" fill="#fffaf0"/><path d="M0 200v-32l150-40 130 34 150-38 170 40v36z" fill="#46548f"/>${tree(80, 176, 0.9, "#2b3566")}${tree(520, 178, 1, "#2b3566")}`],
  summit: ["#12303f", "#3c6f7d", `<g fill="#fff3dc"><circle cx="60" cy="40" r="2"/><circle cx="150" cy="24" r="2.5"/><circle cx="240" cy="52" r="1.8"/><circle cx="390" cy="26" r="2.2"/><circle cx="520" cy="58" r="2"/><circle cx="470" cy="22" r="1.5"/></g><circle cx="470" cy="66" r="24" fill="#ffe6ae"/><path d="M60 200L282 38l36-2 222 164z" fill="#2b5a73"/><path d="M282 38l36-2 58 44-34-10 6 18-30-16-14 22-18-28-34 20 8-22-22 8z" fill="#fffaf0"/><path d="M0 178q300-30 600 0v22H0z" fill="#0c2530"/><path d="M226 178v-34h148v34" fill="none" stroke="#b44029" stroke-width="8"/><path d="M210 142q90-16 180 0" stroke="#d9573b" stroke-width="10" fill="none"/>`],
};
export function scene(name) {
  const [top, bottom, body] = SCENES[name];
  return `<svg class="scene" viewBox="0 0 600 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky-${name}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><rect width="600" height="200" fill="url(#sky-${name})"/>${body}</svg>`;
}

/* Ikon berwarna untuk HUD dan hadiah: garis tepi gelap, isi terang, kilau di kiri atas. */
const TOKEN = {
  flame: `<path d="M17 2.500q1 5.500 5.500 9.500T27 20.500A10.700 10.700 0 0 1 5 20.500q0-5 3.500-8.500 1 3 3 3.500Q12 8 17 2.500z" fill="#ff7a1f"/><path d="M16.500 14q.5 3 2.800 5t1.200 5.400a5 5 0 0 1-9.500-1.400q0-2.600 1.800-4.200.8 1.400 1.700 1.400.2-3.700 2-6.200z" fill="#ffd93b" stroke="none"/>`,
  gem: `<path d="M9 5h14l6.500 8.500L16 28.500 2.500 13.500z" fill="#2fb7ff"/><path d="M9 5l3 8.500L16 5l4 8.500L23 5M2.500 13.500h27M12 13.500l4 15 4-15" stroke-width="1.500" stroke="#0a63b8" fill="none"/><path d="M9.500 6.500h4l-2.500 5.500H5.500z" fill="#d6f3ff" stroke="none"/>`,
  bolt: `<path d="M19 2.500L6 18h7.500L11.500 29.500 26 13h-8z" fill="#ffd21f"/><path d="M17 6.500L9.500 16h4" stroke="#fff7c4" stroke-width="2" fill="none"/>`,
  heart: `<path d="M16 28S3 20.500 3 11.800A6.900 6.900 0 0 1 16 8.500a6.900 6.900 0 0 1 13 3.300C29 20.500 16 28 16 28z" fill="#ff3d55"/><path d="M7.500 12.500q0-3.500 3-4" stroke="#ffc2ca" stroke-width="2.600" fill="none"/>`,
  star: `<path d="M16 2.800l4 8.600 9.400 1.100-7 6.400 1.900 9.300L16 23.500l-8.300 4.700 1.900-9.300-7-6.400 9.400-1.100z" fill="#ffc81c"/><path d="M10.500 13.500l2.500-.4 2-4.200" stroke="#fff3b0" stroke-width="2.200" fill="none"/>`,
  globe: `<circle cx="16" cy="16" r="13" fill="#2f9bff"/><path d="M6 8.500q5-1 6 2.500t-2 5 1 5-3 4.500A13 13 0 0 1 6 8.500zM19 3.500q-1 4 2 5t2 4 5 2.500A13 13 0 0 0 19 3.500zM18 19q4-1 6 1.500t-3 6-4-2 1-5.500z" fill="#4bd05b" stroke-width="1.600"/>`,
  train: `<path d="M7 29l3-4h12l3 4" fill="#8a94bd"/><path d="M7 11a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v11a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill="#f0453a"/><path d="M10 11.500a2.500 2.500 0 0 1 2.500-2.500h7a2.500 2.500 0 0 1 2.500 2.500V15H10z" fill="#bfe9ff"/><circle cx="16" cy="20" r="2.700" fill="#ffd21f"/>`,
  target: `<circle cx="15" cy="17" r="12" fill="#fff"/><circle cx="15" cy="17" r="8.300" fill="#ff3d55" stroke-width="0"/><circle cx="15" cy="17" r="4.600" fill="#fff" stroke-width="0"/><circle cx="15" cy="17" r="2" fill="#ff3d55" stroke-width="0"/><path d="M15 17L24 8" stroke-width="2.600"/><path d="M23 9V4.500L26 2l1 3 3 1-2.500 3z" fill="#ffd21f"/>`,
  wrench: `<path d="M27.500 8.500l-4.700 4.200-3.500-.6-.6-3.500L23 4a7.500 7.500 0 0 0-10 9.500L3.800 22.700a3.900 3.900 0 0 0 5.500 5.500L18.500 19a7.500 7.500 0 0 0 9-10.500z" fill="#b9c6ea"/><path d="M7 24.500l8-8" stroke="#fff" stroke-width="2.200"/>`,
  music: `<path d="M11 24V7l16-3.500V20" fill="none" stroke-width="7"/><path d="M11 24V7l16-3.500V20" fill="none" stroke="#fff" stroke-width="2.800"/><circle cx="8" cy="24" r="4" fill="#fff"/><circle cx="24" cy="20.500" r="4" fill="#fff"/>`,
  list: `<path d="M5 8h22M5 16h22M5 24h22" stroke-width="7"/><path d="M5 8h22M5 16h22M5 24h22" stroke="#fff" stroke-width="3"/>`,
  back: `<path d="M20 6L10 16l10 10" fill="none" stroke-width="8.500"/><path d="M20 6L10 16l10 10" fill="none" stroke="#fff" stroke-width="4.200"/>`,
  hush: `<path d="M3 19Q2 5 16 4t13 15q0 4 1 9-4-1-6-3-3 4-6 1.500Q14.500 30 12 26q-3 3-9 2 1.500-4 0-9z" fill="#2a1f4d"/><path d="M8 14l6 2.500M24 14l-6 2.500" stroke="#fff" stroke-width="2"/><ellipse cx="11.300" cy="18" rx="2.500" ry="3" fill="#ffe45c" stroke="none"/><ellipse cx="20.700" cy="18" rx="2.500" ry="3" fill="#ffe45c" stroke="none"/><path d="M12 23.500q4-2 8 0" stroke="#fff" stroke-width="1.800" fill="none"/>`,
  shield: `<path d="M16 2.500l11.500 4v8.500q0 9.500-11.500 14.500Q4.500 24.500 4.500 15V6.500z" fill="#2f9bff"/><path d="M16 6l8 2.800v6.200q0 6.500-8 10.700z" fill="#7cc6ff" stroke="none"/>`,
  medal: `<path d="M9 2h14l-4 10h-6z" fill="#f0453a"/><circle cx="16" cy="20" r="9.500" fill="#ffc81c"/><path d="M16 14l1.800 3.800 4 .5-3 2.800.8 4L16 23l-3.600 2.100.8-4-3-2.800 4-.5z" fill="#fff3b0" stroke="none"/>`,
};
export const token = (name, size = 28) => `<svg class="token" viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" stroke="#0b1436" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TOKEN[name]}</svg>`;
// Kepala rubah saja, untuk lencana pemain.
export const foxFace = (size = 44) => fox("happy", { size }).replace('viewBox="0 0 200 210"', 'viewBox="22 0 156 150"').replace(/height="\d+"/, `height="${size}"`).replace('class="fox ', 'class="fox-face ');
