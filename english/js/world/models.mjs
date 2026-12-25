// Semua model dibangun dari bentuk dasar lewat kode. Satuan: gerbong kira-kira sepanjang 1.
import { add, sub, norm, mul, hex, euler, qRot, noise } from "./math.mjs";

export function builder() {
  const out = [];
  let move = [0, 0, 0], turn = [0, 0, 0, 1], size = 1;
  const place = (p) => add(qRot(turn, mul(p, size)), move);
  const color = (c) => (typeof c === "string" ? hex(c) : c);
  function tri(a, b, c, col, mat = 0) { const k = color(col); for (const p of [a, b, c]) out.push(...place(p), k[0], k[1], k[2], mat); return self; }
  const quad = (a, b, c, d, col, mat) => { tri(a, b, c, col, mat); return tri(a, c, d, col, mat); };
  const self = {
    tri, quad,
    at(position, rotation = [0, 0, 0], scale = 1) { move = position; turn = euler(...rotation); size = scale; return self; },
    reset() { return self.at([0, 0, 0]); },
    // Kotak: x, z di tengah; y di alas. taper mengecilkan sisi atas.
    box(x, y, z, w, h, d, col, mat = 0, taper = 1) {
      const a = w / 2, b = d / 2, A = a * taper, B = b * taper, p = [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], [x - A, y + h, z - B], [x + A, y + h, z - B], [x + A, y + h, z + B], [x - A, y + h, z + B]];
      for (const [i, j, k, l] of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) quad(p[i], p[j], p[k], p[l], col, mat);
      return self;
    },
    // Tabung atau kerucut. axis: "y" berdiri, "x" melintang, "z" memanjang.
    cyl(x, y, z, r0, r1, h, n, col, mat = 0, axis = "y") {
      const ring = (r, t) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; return axis === "y" ? [x + c, y + t, z + s] : axis === "x" ? [x + t, y + c, z + s] : [x + c, y + s, z + t]; });
      const a = ring(r0, 0), b = ring(r1, h), ca = axis === "y" ? [x, y, z] : [x, y, z], cb = axis === "y" ? [x, y + h, z] : axis === "x" ? [x + h, y, z] : [x, y, z + h];
      for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; if (r1 > 0.001) quad(a[i], b[i], b[j], a[j], col, mat); else tri(a[i], cb, a[j], col, mat); if (r0 > 0.001) tri(ca, a[i], a[j], col, mat); if (r1 > 0.001) tri(cb, b[j], b[i], col, mat); }
      return self;
    },
    ball(x, y, z, r, detail, col, mat = 0, stretch = [1, 1, 1], rough = 0) {
      const { points, faces } = sphere(detail);
      const at = points.map((p) => { const k = r * (1 + rough * noise(p[0] * 2.3 + x * 5, p[1] * 2.3 + y, p[2] * 2.3 + z * 5)); return [x + p[0] * k * stretch[0], y + p[1] * k * stretch[1], z + p[2] * k * stretch[2]]; });
      for (const f of faces) tri(at[f[0]], at[f[1]], at[f[2]], typeof col === "function" ? col(points[f[0]], points[f[1]], points[f[2]]) : col, mat);
      return self;
    },
    // Atap pelana memanjang di sumbu z.
    roof(x, y, z, w, h, d, col, wall) {
      const a = w / 2, b = d / 2, p = [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], [x, y + h, z - b], [x, y + h, z + b]];
      quad(p[0], p[3], p[5], p[4], col); quad(p[1], p[4], p[5], p[2], col); tri(p[0], p[4], p[1], wall || col); tri(p[3], p[2], p[5], wall || col); return self;
    },
    done: () => new Float32Array(out),
  };
  return self;
}
const spheres = [];
export function sphere(detail) {
  if (spheres[detail]) return spheres[detail];
  if (detail === 0) {
    const t = (1 + Math.sqrt(5)) / 2, points = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
    const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    return (spheres[0] = { points, faces });
  }
  const base = sphere(detail - 1), points = base.points.slice(), seen = new Map(), faces = [];
  const middle = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; if (!seen.has(key)) { seen.set(key, points.length); points.push(norm(add(points[a], points[b]))); } return seen.get(key); };
  for (const [a, b, c] of base.faces) { const d = middle(a, b), e = middle(b, c), f = middle(c, a); faces.push([a, d, f], [b, e, d], [c, f, e], [d, e, f]); }
  return (spheres[detail] = { points, faces });
}

const INK = "#2a2430", CREAM = "#fff3dc", FOX = "#e2623f", FOX_DARK = "#cf4a2e", SOCK = "#3b2620", GOLD = "#f0b64c", TEAL = "#1f5863", WINDOW = "#8fc7d6";
const make = (paint) => () => { const b = builder(); paint(b); return b.done(); };
const house = (wall, roof, tall = 1) => make((b) => {
  b.box(0, 0, 0, 0.7, 0.55 * tall, 0.8, wall).roof(0, 0.55 * tall, 0, 0.9, 0.42, 0.98, roof, wall).box(0, 0, 0.405, 0.18, 0.32, 0.03, "#6b3f2a").box(-0.22, 0.24, 0.405, 0.14, 0.16, 0.02, WINDOW, 2).box(0.22, 0.24, 0.405, 0.14, 0.16, 0.02, WINDOW, 2).box(0.355, 0.24, 0.05, 0.02, 0.17, 0.24, WINDOW, 2).box(-0.355, 0.24, 0.05, 0.02, 0.17, 0.24, WINDOW, 2).box(0.2, 0.62 * tall + 0.02, -0.2, 0.13, 0.42, 0.13, "#8d5a48");
  if (tall > 1.3) b.box(-0.2, 0.62, 0.405, 0.14, 0.18, 0.02, WINDOW, 2).box(0.2, 0.62, 0.405, 0.14, 0.18, 0.02, WINDOW, 2);
});
const tree = (a, b2, trunk = "#7a5136") => make((b) => { b.cyl(0, 0, 0, 0.075, 0.05, 0.5, 5, trunk).ball(0, 0.74, 0, 0.36, 1, a, 1, [1, 0.95, 1], 0.28).ball(0.2, 0.6, 0.12, 0.23, 1, b2, 1, [1, 0.9, 1], 0.3).ball(-0.18, 0.93, -0.06, 0.23, 1, b2, 1, [1, 0.9, 1], 0.3); });
const pine = (a, b2) => make((b) => { b.cyl(0, 0, 0, 0.07, 0.05, 0.3, 5, "#6b4630").cyl(0, 0.24, 0, 0.36, 0.13, 0.4, 7, a, 1).cyl(0, 0.52, 0, 0.28, 0.09, 0.36, 7, b2, 1).cyl(0, 0.78, 0, 0.19, 0, 0.42, 7, a, 1); });
const flowers = (...tints) => make((b) => { tints.forEach((c, i) => { const a = i * 2.1, x = Math.cos(a) * 0.17, z = Math.sin(a) * 0.17, h = 0.2 + (i % 3) * 0.06; b.cyl(x, 0, z, 0.014, 0.01, h, 3, "#4f8a52", 1).ball(x, h, z, 0.065, 0, c, 1, [1, 0.7, 1]).ball(x, h + 0.04, z, 0.025, 0, GOLD, 1); }); });
const tower = (w, h, wall, trim) => make((b) => { b.box(0, 0, 0, w, h, w, wall).box(0, h, 0, w * 1.08, 0.05, w * 1.08, trim); for (let y = 0.16; y < h - 0.12; y += 0.24) for (const s of [-1, 1]) for (const o of [-0.24, 0, 0.24]) if ((Math.round(y * 50) + Math.round(o * 10) * 3 + s) % 4) { const a = o * w - w * 0.08, c = a + w * 0.16, f = s * (w / 2 + 0.008); b.quad([a, y, f], [c, y, f], [c, y + 0.12, f], [a, y + 0.12, f], WINDOW, 2).quad([f, y, a], [f, y, c], [f, y + 0.12, c], [f, y + 0.12, a], WINDOW, 2); } b.box(w * 0.2, h, 0, 0.03, 0.28, 0.03, "#7f8a95").ball(w * 0.2, h + 0.3, 0, 0.03, 0, "#ff5d46", 7); });

export const MODELS = {
  // Pohon dan benda alam
  oak: tree("#6fa95b", "#89bd68"), oak2: tree("#4f9468", "#69ab73"), blossom: tree("#f2a7b8", "#f8c5cd"), autumn: tree("#e08a3c", "#efb04e"), pine: pine("#2f6f5c", "#3b8068"), pine2: pine("#24584f", "#2f6a5a"), snowpine: pine("#dfe9ee", "#f7fbfd"), flowers: flowers("#f26d5b", "#fff3dc", "#f0b64c", "#e88bb0", "#8fb8f0"), flowers2: flowers("#8f7be0", "#fff3dc", "#66b7e8", "#f0b64c"),
  bush: make((b) => { b.ball(0, 0.12, 0, 0.2, 1, "#5f9d58", 1, [1.1, 0.8, 1], 0.3).ball(0.2, 0.09, 0.05, 0.13, 1, "#79b063", 1, [1, 0.8, 1], 0.3); }),
  rock: make((b) => { b.ball(0, 0.08, 0, 0.22, 1, "#9aa3a6", 0, [1.1, 0.75, 0.9], 0.55).ball(0.24, 0.04, 0.1, 0.11, 0, "#858f93", 0, [1, 0.8, 1], 0.5); }), redrock: make((b) => { b.cyl(0, 0, 0, 0.42, 0.33, 0.35, 7, "#b9623f").cyl(0, 0.35, 0, 0.35, 0.3, 0.22, 7, "#d98554").cyl(0, 0.57, 0, 0.29, 0.22, 0.4, 7, "#c26f46").cyl(0, 0.97, 0, 0.24, 0.17, 0.14, 7, "#e39d66"); }),
  cactus: make((b) => { b.cyl(0, 0, 0, 0.09, 0.08, 0.7, 7, "#4f8f63").ball(0, 0.7, 0, 0.085, 1, "#5a9c6d").cyl(0.08, 0.32, 0, 0.04, 0.04, 0.14, 5, "#4f8f63", 0, "x").cyl(0.22, 0.3, 0, 0.045, 0.045, 0.22, 6, "#5a9c6d").cyl(-0.2, 0.45, 0, 0.04, 0.04, 0.13, 5, "#4f8f63", 0, "x").cyl(-0.2, 0.43, 0, 0.045, 0.045, 0.18, 6, "#5a9c6d").ball(0, 0.79, 0, 0.04, 0, "#f07f9b"); }),
  mushroom: make((b) => { b.cyl(0, 0, 0, 0.06, 0.045, 0.24, 7, CREAM).cyl(0, 0.2, 0, 0.21, 0.13, 0.09, 9, "#c8452f").cyl(0, 0.29, 0, 0.13, 0, 0.08, 9, "#d9573b").ball(0.1, 0.3, 0.07, 0.03, 0, CREAM).ball(-0.09, 0.28, 0.1, 0.035, 0, CREAM).cyl(0.2, 0, 0.12, 0.03, 0.025, 0.13, 6, CREAM).cyl(0.2, 0.11, 0.12, 0.1, 0, 0.09, 8, "#d9573b"); }),
  palm: make((b) => { for (let i = 0; i < 5; i += 1) b.cyl(i * i * 0.012, i * 0.19, 0, 0.06 - i * 0.004, 0.05 - i * 0.004, 0.2, 6, i % 2 ? "#a67c52" : "#94693f"); for (let i = 0; i < 7; i += 1) { const a = (i / 7) * 6.283, c = Math.cos(a), s = Math.sin(a), o = [0.19, 0.96, 0], m = [0.19 + c * 0.3, 1.06, s * 0.3], e = [0.19 + c * 0.58, 0.84, s * 0.58], w = [-s * 0.09, 0, c * 0.09]; b.tri(o, add(m, w), sub(m, w), "#4fa06a", 1); b.tri(add(m, w), e, sub(m, w), "#66b577", 1); } b.ball(0.24, 0.92, 0.06, 0.05, 0, "#6d4a2f").ball(0.15, 0.92, -0.06, 0.05, 0, "#6d4a2f"); }),
  crystal: make((b) => { b.cyl(0, 0, 0, 0.11, 0.13, 0.42, 6, "#9fd8ee", 3).cyl(0, 0.42, 0, 0.13, 0, 0.2, 6, "#c9eefb", 3); b.at([0.16, 0, 0.05], [0, 0, -0.45]).cyl(0, 0, 0, 0.07, 0.08, 0.25, 6, "#7fc3e4", 3).cyl(0, 0.25, 0, 0.08, 0, 0.14, 6, "#b6e6f7", 3).reset(); }),
  grass: make((b) => { for (let i = 0; i < 5; i += 1) { const a = i * 2.4, x = Math.cos(a) * 0.07, z = Math.sin(a) * 0.07; b.tri([x - 0.025, 0, z], [x + 0.025, 0, z], [x + Math.cos(a) * 0.05, 0.17 + (i % 3) * 0.04, z + Math.sin(a) * 0.05], i % 2 ? "#7fb765" : "#5f9d58", 1); } }),
  snowman: make((b) => { b.ball(0, 0.16, 0, 0.2, 1, "#f7fbfd").ball(0, 0.43, 0, 0.14, 1, "#f7fbfd").ball(0, 0.62, 0, 0.1, 1, "#f7fbfd").cyl(0, 0.62, 0.09, 0.025, 0, 0.12, 5, "#e8843c", 0, "z").ball(-0.035, 0.66, 0.09, 0.014, 0, INK).ball(0.035, 0.66, 0.09, 0.014, 0, INK).cyl(0, 0.51, 0, 0.115, 0.115, 0.05, 9, "#b44029").cyl(0, 0.69, 0, 0.12, 0.12, 0.02, 9, INK).cyl(0, 0.71, 0, 0.075, 0.075, 0.12, 9, INK); }),
  // Bangunan
  house: house("#f7e7c8", "#c4512f"), house2: house("#f2d3a2", "#2d6f7a"), house3: house("#fbf1dc", "#8a3f62", 1.6), house4: house("#e8b48a", "#5a4a7a", 1.7), cabin: house("#a8744a", "#3f6b4f"), igloo: make((b) => { b.ball(0, 0, 0, 0.42, 2, "#e9f3f8", 0, [1, 0.85, 1]).cyl(0, 0.12, 0.3, 0.17, 0.17, 0.25, 8, "#d3e4ee", 0, "z").cyl(0, 0.12, 0.555, 0.11, 0.11, 0.01, 8, "#31485a", 0, "z"); }),
  shop: make((b) => { b.box(0, 0, 0, 0.9, 0.62, 0.7, "#fbeed3").box(0, 0.62, 0, 0.98, 0.08, 0.78, "#7b5a48").box(-0.2, 0.06, 0.355, 0.36, 0.3, 0.02, WINDOW, 2).box(0.24, 0, 0.355, 0.2, 0.38, 0.03, "#6b3f2a"); for (let i = 0; i < 6; i += 1) { const x = -0.45 + i * 0.15; b.quad([x, 0.52, 0.35], [x, 0.4, 0.6], [x + 0.15, 0.4, 0.6], [x + 0.15, 0.52, 0.35], i % 2 ? CREAM : "#d9573b"); } b.box(0.3, 0.7, 0, 0.12, 0.2, 0.12, "#8d5a48"); }),
  tower: tower(0.6, 1.9, "#3d4a72", "#f07f9b"), tower2: tower(0.5, 2.6, "#2d3a5e", "#66d3e8"), tower3: tower(0.75, 1.25, "#5a4a7a", "#f0b64c"),
  lamp: make((b) => { b.cyl(0, 0, 0, 0.045, 0.02, 0.62, 6, "#2f434f").box(0.07, 0.6, 0, 0.18, 0.025, 0.03, "#2f434f").ball(0.14, 0.56, 0, 0.05, 1, "#ffd78a", 7); }),
  boat: make((b) => { b.box(0, 0.02, 0, 0.36, 0.17, 0.9, "#b44029", 0, 1.15).box(0, 0.19, 0, 0.36, 0.03, 0.9, CREAM).box(0, 0.2, -0.15, 0.22, 0.2, 0.26, "#fbf1dc").box(0, 0.4, -0.15, 0.28, 0.03, 0.32, TEAL).cyl(0, 0.2, 0.18, 0.015, 0.01, 0.75, 5, "#7a5136").tri([0, 0.3, 0.2], [0, 0.92, 0.18], [0, 0.32, 0.55], "#fffaf0").tri([0, 0.3, 0.15], [0, 0.3, -0.1], [0, 0.85, 0.16], "#f0b64c"); }),
  crane: make((b) => { b.box(0, 0, 0, 0.4, 0.12, 0.4, "#56636d").box(0, 0.12, 0, 0.1, 1.5, 0.1, "#e8a13c").box(0, 1.55, 0.25, 0.09, 0.09, 1.3, "#e8a13c").box(0, 1.35, 0, 0.18, 0.2, 0.2, "#2f434f").box(0, 1.5, -0.35, 0.14, 0.2, 0.18, "#56636d").cyl(0, 1, 0.75, 0.008, 0.008, 0.56, 3, INK).box(0, 0.8, 0.75, 0.22, 0.2, 0.22, "#2d6f9e"); }),
  // Penanda tiap level
  windmill: make((b) => { b.cyl(0, 0, 0, 0.55, 0.34, 1.6, 9, "#fbeed3").cyl(0, 1.6, 0, 0.42, 0, 0.5, 9, "#c4512f").box(0, 0, 0.52, 0.24, 0.42, 0.06, "#6b3f2a").box(0, 0.85, 0.42, 0.15, 0.2, 0.04, WINDOW, 2).cyl(0, 1.5, 0.3, 0.05, 0.05, 0.25, 6, "#6b3f2a", 0, "z"); }),
  blades: make((b) => { for (let i = 0; i < 4; i += 1) { b.at([0, 0, 0], [0, 0, (i * Math.PI) / 2]).box(0, 0, 0, 0.04, 1.1, 0.03, "#7a5136").box(0.11, 0.25, 0, 0.2, 0.82, 0.015, "#fffaf0"); } b.reset().ball(0, 0, 0.02, 0.08, 1, GOLD); }),
  clocktower: make((b) => { b.box(0, 0, 0, 0.8, 0.3, 0.8, "#d8c39c").box(0, 0.3, 0, 0.6, 1.7, 0.6, "#f2dfb8").box(0, 2, 0, 0.74, 0.08, 0.74, "#2f7d6b").cyl(0, 2.08, 0, 0.46, 0, 0.8, 4, "#2f7d6b"); for (const s of [-1, 1]) { b.cyl(0, 1.65, s * 0.3, 0.21, 0.21, s * 0.02, 14, "#fffaf0", 0, "z").box(0, 1.65, s * 0.325, 0.025, 0.16, 0.01, INK).box(0.05, 1.64, s * 0.325, 0.12, 0.025, 0.01, INK).box(0, 0.8, s * 0.305, 0.16, 0.34, 0.02, WINDOW, 2); } }),
  lighthouse: make((b) => { for (let i = 0; i < 5; i += 1) b.cyl(0, i * 0.42, 0, 0.42 - i * 0.04, 0.38 - i * 0.04, 0.42, 10, i % 2 ? "#d9573b" : "#fff6e2"); b.cyl(0, 2.1, 0, 0.32, 0.32, 0.06, 10, "#2f434f").cyl(0, 2.16, 0, 0.16, 0.16, 0.26, 8, "#ffe08f", 7).cyl(0, 2.42, 0, 0.26, 0, 0.26, 10, "#b44029"); }),
  greattree: make((b) => { b.cyl(0, 0, 0, 0.5, 0.26, 1.4, 8, "#6b4630").cyl(0, 1.3, 0, 0.26, 0.16, 0.6, 7, "#7a5136"); for (let i = 0; i < 5; i += 1) { const a = i * 1.256; b.cyl(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34, 0.2, 0.05, 0.4, 5, "#6b4630").ball(Math.cos(a) * 0.62, 1.9 + (i % 2) * 0.24, Math.sin(a) * 0.62, 0.55, 2, i % 2 ? "#3d8060" : "#4f9468", 1, [1, 0.8, 1], 0.35).ball(Math.cos(a + 0.6) * 0.75, 1.42, Math.sin(a + 0.6) * 0.75, 0.05, 1, "#ffd78a", 7); } b.ball(0, 2.4, 0, 0.72, 2, "#69ab73", 1, [1, 0.8, 1], 0.35).box(0, 0, 0.47, 0.26, 0.46, 0.08, "#4a2f20").box(0, 0.75, 0.38, 0.14, 0.16, 0.05, WINDOW, 2); }),
  skytower: make((b) => { b.cyl(0, 0, 0, 0.5, 0.18, 2.3, 8, "#4a5786").cyl(0, 2.3, 0, 0.42, 0.52, 0.16, 12, "#f07f9b").cyl(0, 2.46, 0, 0.5, 0.5, 0.16, 12, WINDOW, 2).cyl(0, 2.62, 0, 0.52, 0.2, 0.2, 12, "#5a4a7a").cyl(0, 2.82, 0, 0.05, 0.02, 0.95, 5, "#dfe3ef").ball(0, 3.8, 0, 0.06, 1, "#ff5d46", 7); }),
  observatory: make((b) => { b.cyl(0, 0, 0, 0.75, 0.68, 0.7, 12, "#e8c9a0").ball(0, 0.7, 0, 0.68, 2, "#5566a8", 3, [1, 0.9, 1]).box(0, 0, 0.72, 0.24, 0.42, 0.06, "#6b3f2a").at([0, 1.05, 0.2], [-0.75, 0, 0]).cyl(0, 0, 0, 0.13, 0.17, 0.95, 9, "#2f434f").cyl(0, 0.95, 0, 0.15, 0.15, 0.02, 9, "#bfe6f5", 7).reset(); }),
  torii: make((b) => { for (const s of [-1, 1]) b.cyl(s * 0.85, 0, 0, 0.13, 0.1, 1.9, 9, "#d2472c").cyl(s * 0.85, 0, 0, 0.17, 0.17, 0.2, 9, INK); b.box(0, 1.42, 0, 2.05, 0.13, 0.13, "#d2472c").box(0, 1.85, 0, 2.5, 0.14, 0.2, "#d2472c").box(0, 1.99, 0, 2.75, 0.1, 0.27, INK).box(0, 1.55, 0, 0.2, 0.3, 0.07, GOLD); }),
  // Rel dan stasiun
  sleeper: make((b) => { b.box(0, 0, 0, 0.62, 0.05, 0.1, "#7a5136"); }),
  station: make((b) => { b.box(0.85, 0, 0, 0.75, 0.16, 1.9, "#cdbb98").box(0.5, 0.16, 0, 0.05, 0.012, 1.9, GOLD); for (const z of [-0.6, 0.6]) b.box(1, 0.16, z, 0.05, 0.75, 0.05, "#7a5136"); b.roof(0.92, 0.9, 0, 0.85, 0.24, 1.8, "#b44029").box(1.08, 0.3, 0, 0.18, 0.05, 0.7, "#8d5a48"); }),
  gate: make((b) => { for (const s of [-1, 1]) b.box(s * 0.8, 0, 0, 0.12, 1.45, 0.12, "#7a5136"); b.box(0, 1.4, 0, 1.85, 0.09, 0.2, "#b44029"); }),
  smoke: make((b) => { b.ball(0, 0, 0, 0.5, 1, "#fffaf0", 0, [1, 1, 1], 0.2); }), cube: make((b) => { b.box(0, -0.5, 0, 1, 1, 1, CREAM); }), star: make((b) => { const p = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283 + Math.PI / 2, r = i % 2 ? 0.22 : 0.5; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }); p.forEach((q, i) => { b.tri([0, 0, 0.14], q, p[(i + 1) % 10], GOLD, 7); b.tri([0, 0, -0.14], p[(i + 1) % 10], q, GOLD, 7); }); }),
  cloud: make((b) => { b.ball(0, 0, 0, 0.6, 1, "#fffdf6", 0, [1.2, 0.7, 1], 0.15).ball(0.65, -0.08, 0.1, 0.42, 1, "#fffdf6", 0, [1.1, 0.7, 1], 0.15).ball(-0.62, -0.1, -0.05, 0.45, 1, "#fffdf6", 0, [1.1, 0.65, 1], 0.15); }),
  bird: make((b) => { b.tri([0, 0, 0.16], [0.03, 0, -0.1], [-0.03, 0, -0.1], INK).tri([0, 0, 0.05], [0.26, 0.09, -0.04], [0, 0, -0.06], INK, 1); b.tri([0, 0, 0.05], [0, 0, -0.06], [-0.26, 0.09, -0.04], INK, 1); }),
  balloon: make((b) => { b.ball(0, 1.05, 0, 0.55, 2, (p) => (Math.floor((Math.atan2(p[0], p[2]) / 6.283 + 0.5) * 8) % 2 ? "#d9573b" : CREAM), 0, [1, 1.12, 1]).box(0, 0, 0, 0.24, 0.2, 0.24, "#a8744a"); for (const x of [-0.1, 0.1]) for (const z of [-0.1, 0.1]) b.cyl(x, 0.18, z, 0.008, 0.008, 0.5, 3, "#7a5136"); }),
  // Kereta
  loco: make((b) => {
    b.box(0, 0.1, 0, 0.42, 0.09, 1.02, "#2f434f").cyl(0, 0.36, -0.08, 0.19, 0.19, 0.56, 12, TEAL, 3, "z").cyl(0, 0.36, 0.48, 0.2, 0.17, 0.05, 12, GOLD, 3, "z").cyl(0, 0.36, 0.53, 0.09, 0.07, 0.02, 10, "#ffe9ae", 7, "z");
    for (const z of [0, 0.2, 0.38]) b.cyl(0, 0.36, z, 0.197, 0.197, 0.025, 12, GOLD, 3, "z");
    b.cyl(0, 0.52, 0.34, 0.055, 0.05, 0.2, 9, "#22303a").cyl(0, 0.7, 0.34, 0.065, 0.1, 0.09, 9, "#d9573b").ball(0, 0.56, 0.1, 0.075, 2, GOLD, 3)
      .box(0, 0.19, -0.33, 0.44, 0.2, 0.36, TEAL).box(-0.2, 0.39, -0.33, 0.035, 0.26, 0.36, TEAL).box(0.2, 0.39, -0.33, 0.035, 0.26, 0.36, TEAL).box(0, 0.64, -0.33, 0.54, 0.045, 0.46, "#d9573b").box(0, 0.12, 0.56, 0.4, 0.05, 0.05, "#b44029").tri([-0.2, 0.12, 0.56], [0.2, 0.12, 0.56], [0, 0.03, 0.72], GOLD).tri([-0.2, 0.12, 0.56], [0, 0.03, 0.72], [-0.2, 0.02, 0.56], "#d99a34").tri([0.2, 0.12, 0.56], [0.2, 0.02, 0.56], [0, 0.03, 0.72], "#d99a34");
  }),
  tender: make((b) => { b.box(0, 0.1, 0, 0.4, 0.08, 0.6, "#2f434f").box(0, 0.18, 0, 0.42, 0.22, 0.58, TEAL).box(0, 0.4, 0, 0.45, 0.025, 0.61, GOLD).ball(0, 0.42, 0, 0.17, 1, "#22303a", 0, [1, 0.5, 1.4], 0.5); }),
  carriage: make((b) => { b.box(0, 0.1, 0, 0.42, 0.07, 0.98, "#2f434f").box(0, 0.17, 0, 0.44, 0.17, 0.96, "#c4512f").box(0, 0.34, 0, 0.41, 0.17, 0.93, CREAM).box(0, 0.51, 0, 0.48, 0.045, 1.02, TEAL).box(0, 0.555, 0, 0.3, 0.03, 0.9, "#2a6e7b"); for (const s of [-1, 1]) for (const z of [-0.32, -0.11, 0.11, 0.32]) b.box(s * 0.207, 0.36, z, 0.012, 0.12, 0.14, WINDOW, 2); }),
  wheel: make((b) => { b.cyl(-0.02, 0, 0, 0.105, 0.105, 0.04, 12, "#22303a", 0, "x").cyl(-0.026, 0, 0, 0.07, 0.07, 0.052, 12, "#d9573b", 0, "x"); for (let i = 0; i < 2; i += 1) b.at([0, 0, 0], [(i * Math.PI) / 2, 0, 0]).box(0, -0.066, 0, 0.056, 0.132, 0.018, GOLD); b.reset().cyl(-0.032, 0, 0, 0.022, 0.022, 0.064, 7, GOLD, 0, "x"); }),
  // Rubah, dibagi supaya kepala dan ekornya bisa bergerak
  foxbody: make((b) => { b.ball(0, 0.15, 0, 0.13, 2, (p) => (p[2] > 0.45 && Math.abs(p[0]) < 0.55 ? CREAM : FOX), 0, [0.95, 1.2, 0.9]).cyl(-0.06, 0, 0.07, 0.035, 0.03, 0.12, 7, SOCK).cyl(0.06, 0, 0.07, 0.035, 0.03, 0.12, 7, SOCK).ball(-0.09, 0.03, -0.02, 0.055, 1, FOX_DARK).ball(0.09, 0.03, -0.02, 0.055, 1, FOX_DARK); }),
  foxhead: make((b) => { b.ball(0, 0, 0, 0.165, 3, (p) => (p[2] > 0.05 && p[1] < 0.02 + Math.abs(p[0]) * 0.35 - (Math.abs(p[0]) < 0.2 ? 0.25 : 0) ? CREAM : FOX), 0, [1.12, 0.92, 0.95]).cyl(0, -0.05, 0.1, 0.075, 0.025, 0.13, 8, CREAM, 0, "z").ball(0, -0.035, 0.235, 0.026, 1, INK); for (const s of [-1, 1]) { b.at([s * 0.105, 0.09, -0.01], [0, 0, -s * 0.25]).cyl(0, 0, 0, 0.07, 0, 0.17, 4, FOX).cyl(0, 0.012, 0.022, 0.042, 0, 0.12, 4, SOCK); b.reset().ball(s * 0.075, 0.015, 0.143, 0.024, 2, INK, 3, [0.9, 1.25, 0.6]).ball(s * 0.075 + 0.009, 0.03, 0.158, 0.008, 0, "#ffffff", 7); } }),
  foxtail: make((b) => { b.ball(0, 0.07, -0.09, 0.075, 2, FOX_DARK, 0, [0.9, 1, 1.4]).ball(0, 0.17, -0.18, 0.09, 2, FOX, 0, [0.95, 1.2, 1]).ball(0, 0.29, -0.2, 0.062, 2, CREAM, 0, [0.95, 1.3, 1]); }),
  scarf: make((b) => { b.cyl(0, 0, 0, 0.115, 0.1, 0.055, 12, "#2d6f9e").box(0.08, -0.12, 0.09, 0.05, 0.14, 0.025, "#235a82"); }), bow: make((b) => { b.tri([0, 0.02, 0.12], [-0.08, 0.065, 0.12], [-0.08, -0.025, 0.12], "#2d8294").tri([0, 0.02, 0.12], [0.08, -0.025, 0.12], [0.08, 0.065, 0.12], "#2d8294"); b.ball(0, 0.02, 0.125, 0.02, 1, GOLD); }),
  glasses: make((b) => { for (const s of [-1, 1]) for (let i = 0; i < 12; i += 1) { const a = (i / 12) * 6.283; b.box(s * 0.075 + Math.cos(a) * 0.05, 0.01 + Math.sin(a) * 0.05, 0.172, 0.018, 0.018, 0.014, INK); } b.box(0, 0.015, 0.175, 0.05, 0.012, 0.012, INK); }),
  cap: make((b) => { b.cyl(0, 0.12, -0.01, 0.13, 0.15, 0.08, 12, TEAL).cyl(0, 0.115, 0, 0.135, 0.135, 0.025, 12, "#143f4c").box(0, 0.115, 0.13, 0.17, 0.014, 0.09, INK).ball(0, 0.165, 0.14, 0.022, 1, GOLD); }), beret: make((b) => { b.ball(0.03, 0.15, -0.01, 0.16, 2, "#8a3f62", 0, [1.1, 0.38, 1]).cyl(0.03, 0.2, 0, 0.01, 0.008, 0.045, 5, "#8a3f62"); }),
  headphones: make((b) => { for (let i = 0; i <= 10; i += 1) { const a = (i / 10) * Math.PI; b.box(Math.cos(a) * 0.195, Math.sin(a) * 0.185 - 0.01, 0, 0.04, 0.03, 0.035, INK); } for (const s of [-1, 1]) b.cyl(s * 0.18 - 0.025, -0.01, 0, 0.06, 0.06, 0.05, 10, GOLD, 0, "x"); }),
  toga: make((b) => { b.cyl(0, 0.1, 0, 0.125, 0.12, 0.07, 10, "#22303a").box(0, 0.17, 0, 0.32, 0.018, 0.32, "#2f434f").box(0.14, 0.08, 0.14, 0.01, 0.1, 0.01, GOLD).cyl(0.14, 0.04, 0.14, 0.02, 0.01, 0.05, 6, GOLD); }), crown: make((b) => { b.cyl(0, 0.11, 0, 0.115, 0.12, 0.05, 10, GOLD, 3); for (let i = 0; i < 5; i += 1) { const a = i * 1.2566 + 0.314; b.cyl(Math.sin(a) * 0.105, 0.155, Math.cos(a) * 0.105, 0.032, 0, 0.085, 5, GOLD, 3).ball(Math.sin(a) * 0.105, 0.245, Math.cos(a) * 0.105, 0.014, 1, i % 2 ? "#d9573b" : "#66b7e8", 7); } }),
  // Hening, si pemakan kata
  hush: make((b) => { b.ball(0, 0, 0, 1, 4, INK, 6, [1, 0.92, 0.9]); }), husheye: make((b) => { b.ball(0, 0, 0, 0.2, 2, "#fffdf6", 7, [1, 1.25, 0.5]).ball(0, 0, 0.09, 0.075, 2, INK, 0, [1, 1.3, 0.5]); }), mouth: make((b) => { b.cyl(0, 0, 0, 0.3, 0.3, 0.05, 14, "#5b2a86", 7, "z"); for (let i = 0; i < 7; i += 1) { const a = (i / 7) * 6.283; b.at([Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0.06], [0, 0, a + Math.PI / 2]).cyl(0, 0, 0, 0.06, 0, 0.14, 4, "#fffdf6"); } b.reset(); }),
};
// Papan dengan tulisan di sisi atas (plank) atau sisi depan (board).
function lettered(paint) { const b = builder(), extra = []; paint(b, extra); return new Float32Array([...b.done(), ...extra]); }
const face = (extra, a, b2, c, d) => { const put = (p, u, v) => extra.push(...p, u, v, 0, 5); put(a, 0, 1); put(b2, 1, 1); put(c, 1, 0); put(a, 0, 1); put(c, 1, 0); put(d, 0, 0); };
const blank = (b, x, y, z, w, h, d) => b.box(x, y, z, w, h, d, [-1, 0, 0], 5);
MODELS.plank = () => lettered((b, extra) => { blank(b, 0, -0.03, 0, 1, 0.06, 1); face(extra, [0.48, 0.033, -0.5], [-0.48, 0.033, -0.5], [-0.48, 0.033, 0.5], [0.48, 0.033, 0.5]); });
MODELS.board = () => lettered((b, extra) => { blank(b, 0, -0.5, 0, 1, 1, 0.08); face(extra, [0.47, -0.5, -0.043], [-0.47, -0.5, -0.043], [-0.47, 0.5, -0.043], [0.47, 0.5, -0.043]); face(extra, [-0.47, -0.5, 0.043], [0.47, -0.5, 0.043], [0.47, 0.5, 0.043], [-0.47, 0.5, 0.043]); });

export const BIOMES = [
  { ground: ["#8fc06a", "#a5cd75", "#7db565"], high: "#c9b98a", sand: "#e8d6a4", water: "#4fa3bf", trees: ["oak", "blossom", "oak2"], homes: ["house", "house2", "cabin"], small: ["flowers", "bush", "grass", "grass", "rock"], mark: "windmill" },
  { ground: ["#9cc474", "#b4cf84", "#86b66f"], high: "#bfae86", sand: "#e3d3a8", water: "#4c9db8", trees: ["oak2", "autumn", "oak"], homes: ["house3", "shop", "house4"], small: ["flowers2", "lamp", "bush", "grass", "flowers"], mark: "clocktower" },
  { ground: ["#ecd8a0", "#f1e0b0", "#c9cf8c"], high: "#d2b980", sand: "#f5e6bd", water: "#2f93b8", trees: ["palm", "palm", "oak2"], homes: ["house2", "boat", "shop", "crane"], small: ["rock", "flowers", "bush", "grass"], mark: "lighthouse" },
  { ground: ["#5f9a62", "#4e8a5b", "#71a869"], high: "#7f8f74", sand: "#b9b27e", water: "#3a8a93", trees: ["pine", "pine2", "oak2", "pine"], homes: ["cabin", "mushroom"], small: ["mushroom", "bush", "grass", "grass", "rock"], mark: "greattree" },
  { ground: ["#8d88b8", "#7d7aae", "#9d96c4"], high: "#6e6a9a", sand: "#b9aed2", water: "#3d5fa8", trees: ["blossom", "autumn"], homes: ["tower", "tower2", "tower3", "tower"], small: ["lamp", "lamp", "bush", "flowers2"], mark: "skytower" },
  { ground: ["#dd9a63", "#cf8752", "#e8ae76"], high: "#b9623f", sand: "#efc792", water: "#3f9aa0", trees: ["redrock", "cactus", "autumn", "redrock"], homes: ["house4", "cabin"], small: ["cactus", "rock", "rock", "grass"], mark: "observatory" },
  { ground: ["#f1f6f9", "#e3edf3", "#d5e4ee"], high: "#ffffff", sand: "#cfdde6", water: "#7fb8d8", trees: ["snowpine", "snowpine", "crystal", "pine2"], homes: ["igloo", "cabin", "snowman"], small: ["crystal", "rock", "snowman"], mark: "torii" },
];
