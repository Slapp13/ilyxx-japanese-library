// Merakit semua model 3D versi HP menjadi data/dunia-ringan.bin supaya HP tidak perlu merakitnya sendiri. Laptop tetap memakai model lengkap.
// Jalankan setiap kali js/world/models.mjs, sculpt.mjs, atau bentuk planet berubah: node english/tools/bake-models.mjs
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { simplify } from "./simplify.mjs";
globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.window = { addEventListener() {} };
const { MODELS, LIVERY, THIN, build } = await import("../js/world/models.mjs"), { shapeData } = await import("../js/world/gl.mjs"), { planetData } = await import("../js/world/planet.mjs");

/* Jatah segitiga versi HP: [dekat, jauh]. Yang tidak disebut memakai angka bawaan. */
const SMOOTH = new Set(["foxhead", "foxbody", "foxtail", "foxear", "foxarm"]);
const BUDGET = {
  foxhead: 1000, foxbody: 460, foxtail: 280, foxear: 130, foxarm: 90, foxeye: 220, foxjoy: 30, foxbrow: 20, rod: 24, loco: 1100, tender: 420, carriage: 620, carriage2: 620, wheel: 90, cube: 12,
  house: [340, 120], house2: [340, 120], house3: [400, 130], house4: [400, 130], cabin: [340, 120], shop: [300, 110], tower: [340, 130], tower2: [380, 130], tower3: [300, 120], station: [320, 130], sheep: [260, 90], mushroom: [240, 90], snowman: [220, 90], bush: [120, 60], rock: [70, 36],
  clocktower: [420, 160], greattree: [460, 200], observatory: [380, 160], lighthouse: [320, 140], skytower: [320, 140], windmill: 340, blades: 90, torii: 160, balloon: 260, cactus: 150, palm: 190, igloo: 160, crane: 180, boat: 170, hush: 1280, husheye: 420, mouth: 360,
  sleeper: 10, rail: 12, post: 24, pole: 90, signal: 90, gate: 90, fence: 60, rope: 90, wire: 32, grass: 70, flowers: 70, flowers2: 60, lamp: 60, hay: 80, tuft: 12, crown: 380, bow: 260, glasses: 260, headphones: 240, cap: 200, scarf: 170, toga: 170, beret: 150,
};
const BITS = 8192, round = (points, keep = BITS) => { const f = new Float32Array(points.buffer, points.byteOffset, points.length); for (let i = 0; i < f.length; i += 6) for (let k = 0; k < 3; k += 1) f[i + k] = Math.round(f[i + k] * keep) / keep; return points; };
const slab = (w, h, d, y, tone) => { const x = w / 2, z = d / 2, p = [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z], [-x, y + h, -z], [x, y + h, -z], [x, y + h, z], [-x, y + h, z]], out = []; for (const [a, b, c, e] of [[7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) for (const i of [a, b, c, a, c, e]) out.push(...p[i], ...tone, 0, 1, 0, 0, 0); return Float32Array.from(out); };
const tone = (data, at) => [data[at * 11 + 3], data[at * 11 + 4], data[at * 11 + 5]];
const few = (data, want) => { const n = data.length / 33, out = []; for (let i = 0; i < want; i += 1) { const t = Math.floor((i * n) / want) * 33; out.push(...data.slice(t, t + 33)); } return Float32Array.from(out); };

function light(name) {
  const base = name.replace(/_far$/, "").split(":")[0], far = name.endsWith("_far"), raw = build(name.replace(/_far$/, ""));
  if (THIN[base]) return THIN[base][far ? 1 : 0]();
  if (base === "sleeper") return slab(0.60, 0.055, 0.105, -0.01, tone(raw, 0)); if (base === "rail") return slab(0.040, 0.055, 1, 0.055, tone(raw, raw.length / 11 - 1));
  const budget = base === "plank" || base === "board" ? 1 : BUDGET[base], count = raw.length / 33, want = Array.isArray(budget) ? budget[far ? 1 : 0] : budget ?? Math.max(24, Math.round(count * 0.3)); if (count <= want) return raw;
  if (base === "tuft") return few(raw, want); if (base === "plank" || base === "board") return raw; // letak huruf tersimpan di warnanya
  return simplify(raw, null, want, { smooth: SMOOTH.has(base), tint: SMOOTH.has(base) ? 0.05 : 0 });
}
function write(file) {
  const names = [...Object.keys(MODELS), "cube:link", ...Object.keys(LIVERY).flatMap((id) => ["loco", "tender", "carriage", "carriage2", "wheel"].map((part) => `${part}:${id}`))], parts = [], head = { shapes: {}, planet: {} }, stats = {}; let at = 0;
  const store = (type, view) => { const bytes = Buffer.from(view.buffer, view.byteOffset, view.byteLength), one = [type, at, view.length]; parts.push(bytes); at += bytes.length; const gap = (4 - (at % 4)) % 4; if (gap) { parts.push(Buffer.alloc(gap)); at += gap; } return one; };
  const shape = ({ points, index, life }, keep) => { round(points, keep); return { p: store("i", points), i: points.length / 6 < 65536 ? store("s", Uint16Array.from(index)) : store("i", index), ...(life ? { l: store("f", life) } : {}) }; };
  for (const name of names) { const ready = shapeData(light(name)); stats[name] = ready.index.length / 3; head.shapes[name] = shape(ready); }
  /* Planet versi HP: segitiga dikumpulkan di dekat rel dan di lereng, dataran jauh dibuat jarang. */
  const slim = (mesh, kind) => {
    const { data, index, life } = mesh, V = 11;
    const kept = simplify(data, index, kind === "soil" ? 15000 : 4200, { keepIndex: true, tint: kind === "soil" ? 0.35 : 0.5, weight: kind === "soil" ? (i) => { const h = Math.hypot(data[i * V], data[i * V + 1], data[i * V + 2]) - 30; return Math.abs(h - 0.42) < 0.004 ? 6 : Math.abs(h) < 0.25 ? 3 : 1; } : (i) => (data[i * V + 7] < 0.6 ? 3 : 1) });
    const map = new Map(), order = kept.map((i) => { if (!map.has(i)) map.set(i, map.size); return map.get(i); }), out = new Float32Array(map.size * V), lives = new Float32Array(map.size * 3);
    for (const [from, to] of map) { out.set(data.subarray(from * V, from * V + V), to * V); lives.set(life.subarray(from * 3, from * 3 + 3), to * 3); } return { data: out, index: order, life: lives };
  };
  const made = planetData({ cuts: 7, small: 7, slim }), ready = (one) => shape({ ...shapeData(one.data, one.index), life: one.life && one.life.map((v) => Math.round(v * 1024) / 1024) }, 2048);
  head.planet = { soil: ready(made.soil), wave: ready(made.wave), rails: ready(made.rails), kinds: made.kinds, props: store("f", made.props.map((v) => Math.round(v * 4096) / 4096)) }; for (const k of ["soil", "wave", "rails"]) stats[k] = made[k].index.length / 3;
  const json = Buffer.from(JSON.stringify(head)), size = Buffer.alloc(4); size.writeUInt32LE(json.length); const zip = gzipSync(Buffer.concat([size, json, Buffer.alloc((4 - (json.length % 4)) % 4), ...parts]), { level: 9 });
  writeFileSync(new URL(`../data/${file}`, import.meta.url), zip); console.log(file, `${Math.round(zip.length / 1024)} KB dari ${Math.round(at / 1024)} KB, benda planet ${made.props.length / 14}`); if (process.argv.includes("--rinci")) console.log(Object.entries(stats).map((one) => one.join(" ")).join("  "));
}
write("dunia-ringan.bin");
