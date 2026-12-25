// Pembuat bentuk: bentuk dasar bersudut lembut, permukaan bubut, daun, dan pahatan dari fungsi jarak.
import { add, sub, norm, mul, hex, euler, qRot, noise, clamp, mix, len, cross, rng } from "./math.mjs";

export function builder() {
  const out = [];
  let move = [0, 0, 0], turn = [0, 0, 0, 1], size = 1;
  const place = (p) => add(qRot(turn, mul(p, size)), move);
  const color = (c) => (typeof c === "string" ? hex(c) : c);
  function tri(a, b, c, col, mat = 0, w = 1, normals = null) {
    const k = color(col); [a, b, c].forEach((p, i) => { const n = normals ? norm(qRot(turn, normals[i])) : [0, 0, 0]; out.push(...place(p), k[0], k[1], k[2], mat, Array.isArray(w) ? w[i] : w, n[0], n[1], n[2]); }); return self;
  }
  const quad = (a, b, c, d, col, mat = 0, w = 1, n = null) => { const W = Array.isArray(w) ? w : [w, w, w, w]; tri(a, b, c, col, mat, [W[0], W[1], W[2]], n && [n[0], n[1], n[2]]); return tri(a, c, d, col, mat, [W[0], W[2], W[3]], n && [n[0], n[2], n[3]]); };
  const point = (axis, x, y, z, r, a, t) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; return axis === "y" ? [x + c, y + t, z + s] : axis === "x" ? [x + t, y + c, z + s] : [x + c, y + s, z + t]; };
  const self = {
    tri, quad, raw: out,
    at(position, rotation = [0, 0, 0], scale = 1) { move = position; turn = euler(...rotation); size = scale; return self; },
    reset() { return self.at([0, 0, 0]); },
    // Kotak: x, z di tengah; y di alas. taper mengecilkan sisi atas.
    box(x, y, z, w, h, d, col, mat = 0, taper = 1) {
      const a = w / 2, b = d / 2, A = a * taper, B = b * taper, p = [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], [x - A, y + h, z - B], [x + A, y + h, z - B], [x + A, y + h, z + B], [x - A, y + h, z + B]];
      for (const [i, j, k, l] of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) quad(p[i], p[j], p[k], p[l], col, mat);
      return self;
    },
    // Kotak dengan tepi melengkung.
    rbox(x, y, z, w, h, d, r, col, mat = 0, taper = 1) {
      const R = Math.min(r, w / 2.01, h / 2.01, d / 2.01), half = [w / 2, h / 2, d / 2], mid = [x, y + h / 2, z];
      const at = (s, k) => { const p = [0, 1, 2].map((i) => s[i] * (half[i] - (i === k ? 0 : R))), t = mix(1, taper, p[1] / h + 0.5); return [mid[0] + p[0] * t, mid[1] + p[1], mid[2] + p[2] * t]; };
      for (let k = 0; k < 3; k += 1) { const a = (k + 1) % 3, b = (k + 2) % 3; for (const s of [-1, 1]) { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const q = [0, 0, 0]; q[k] = s; q[a] = u; q[b] = v; return at(q, k); }); quad(...c, col, mat); } for (const u of [-1, 1]) for (const v of [-1, 1]) { const q = [0, 0, 0], e = [0, 0, 0]; q[k] = -1; q[a] = u; q[b] = v; e[k] = 1; e[a] = u; e[b] = v; quad(at(q, a), at(e, a), at(e, b), at(q, b), col, mat); } }
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) tri(at([a, b, c], 0), at([a, b, c], 1), at([a, b, c], 2), col, mat);
      return self;
    },
    // Tabung atau kerucut. axis: "y" berdiri, "x" melintang, "z" memanjang.
    cyl(x, y, z, r0, r1, h, n, col, mat = 0, axis = "y") { return self.lathe(x, y, z, [[0, 0], [r0, 0], [r1, h], [0, h]], n, col, mat, axis); },
    // Bubut: profil [jari-jari, tinggi] diputar mengelilingi sumbu.
    lathe(x, y, z, profile, n, col, mat = 0, axis = "y") {
      for (let k = 0; k < profile.length - 1; k += 1) {
        const [r0, t0] = profile[k], [r1, t1] = profile[k + 1], c = typeof col === "function" ? col(k) : col, m = typeof mat === "function" ? mat(k) : mat;
        for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, A = point(axis, x, y, z, r0, a, t0), B = point(axis, x, y, z, r0, b, t0), C = point(axis, x, y, z, r1, b, t1), D = point(axis, x, y, z, r1, a, t1); if (r0 < 1e-4) tri(A, C, D, c, m); else if (r1 < 1e-4) tri(A, B, C, c, m); else quad(A, B, C, D, c, m); }
      }
      return self;
    },
    ball(x, y, z, r, detail, col, mat = 0, stretch = [1, 1, 1], rough = 0) {
      const { points, faces } = sphere(detail);
      const at = points.map((p) => { const k = r * (1 + rough * noise(p[0] * 2.3 + x * 5, p[1] * 2.3 + y, p[2] * 2.3 + z * 5)); return [x + p[0] * k * stretch[0], y + p[1] * k * stretch[1], z + p[2] * k * stretch[2]]; });
      const own = rough ? null : points.map((p) => norm([p[0] / stretch[0], p[1] / stretch[1], p[2] / stretch[2]]));
      for (const f of faces) tri(at[f[0]], at[f[1]], at[f[2]], typeof col === "function" ? col(points[f[0]], points[f[1]], points[f[2]]) : col, mat, 1, own && f.map((i) => own[i]));
      return self;
    },
    // Pipa mengikuti titik-titik; jari-jari boleh berubah sepanjang pipa.
    tube(points, radius, n, col, mat = 0) {
      const r = (i) => (Array.isArray(radius) ? radius[i] : radius); let last = null;
      points.forEach((p, i) => { const f = norm(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)])), a = norm(cross(Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], f)), b = cross(f, a), ring = Array.from({ length: n }, (_, k) => { const t = (k / n) * Math.PI * 2, d = add(mul(a, Math.cos(t)), b, Math.sin(t)); return [add(p, d, r(i)), d]; }); if (last) for (let k = 0; k < n; k += 1) { const j = (k + 1) % n; quad(last[k][0], last[j][0], ring[j][0], ring[k][0], typeof col === "function" ? col(i) : col, mat, 1, [last[k][1], last[j][1], ring[j][1], ring[k][1]]); } last = ring; });
      return self;
    },
    // Atap melengkung memanjang di sumbu z.
    vault(x, y, z, w, h, d, thick, col, mat = 0, n = 10) {
      const arc = (k, e) => { const a = Math.PI * (k / n), q = [Math.cos(a) * (w / 2 + e), Math.sin(a) ** 0.8 * (h + e)]; return [x + q[0], y + q[1]]; };
      for (let k = 0; k < n; k += 1) { const a = arc(k, 0), b = arc(k + 1, 0), A = arc(k, -thick), B = arc(k + 1, -thick), z0 = z - d / 2, z1 = z + d / 2; quad([...a, z0], [...a, z1], [...b, z1], [...b, z0], col, mat); quad([...A, z0], [...B, z0], [...B, z1], [...A, z1], col, mat); for (const q of [z0, z1]) quad([...a, q], [...b, q], [...B, q], [...A, q], col, mat); }
      return self;
    },
    /* Rimbun daun: inti gelap lalu banyak helai daun di permukaannya. Arah cahaya mengikuti bola, jadi rimbunnya terbaca lembut. */
    fluff(x, y, z, r, count, colors, { squash = 0.88, leaf = 0.30, seed = 1, mat = 1, base = null, round = 1 } = {}) {
      const random = rng(seed * 97 + Math.round((x + y * 3 + z * 7) * 100) + 5), low = base ?? y - r * 0.9, shadeAt = (p, n) => clamp(0.34 + 0.40 * (n[1] * 0.5 + 0.5) + 0.36 * clamp((p[1] - low) / (r * 2.2)), 0, 1), { points, faces } = sphere(round), core = r * (round ? 0.84 : 0.94);
      const at = points.map((p) => [x + p[0] * core, y + p[1] * core * squash, z + p[2] * core]); for (const f of faces) tri(at[f[0]], at[f[1]], at[f[2]], colors[0], mat, f.map((i) => shadeAt(at[i], points[i]) * 0.72), f.map((i) => points[i]));
      for (let i = 0; i < count; i += 1) {
        const h = 1 - (2 * (i + 0.5)) / count, a = i * 2.39996 + random() * 0.4, q = Math.sqrt(1 - h * h), d = [Math.cos(a) * q, h, Math.sin(a) * q], k = r * (0.80 + random() * 0.26), p = [x + d[0] * k, y + d[1] * k * squash, z + d[2] * k], s = r * leaf * (0.7 + random() * 0.65);
        const tilt = norm(add(d, [random() - 0.5, random() - 0.35, random() - 0.5], 1.15)), u = norm(cross(tilt, [random() - 0.5, 1, random() - 0.5])), v = cross(tilt, u), col = color(colors[Math.floor(random() * colors.length)]).map((c) => clamp(c * (0.93 + random() * 0.14))), w = shadeAt(p, d) * (0.92 + random() * 0.16), n = norm(add(d, tilt, 0.22));
        const A = add(p, u, s), B = add(p, v, s * 0.56), C = add(p, u, -s), D = add(p, v, -s * 0.56); quad(A, B, C, D, col, mat, w, [n, n, n, n]);
      }
      return self;
    },
    // Memasukkan pahatan (lihat carve).
    put(shape, mat = 0) { for (const f of shape.faces) { out.push(...f.flatMap((i) => { const p = place(shape.points[i]), n = norm(qRot(turn, shape.normals[i])), c = shape.colors[i]; return [p[0], p[1], p[2], c[0], c[1], c[2], c[4] ?? mat, c[3] ?? 1, n[0], n[1], n[2]]; })); } return self; },
    done: () => Float32Array.from(out),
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

/* Fungsi jarak untuk memahat bentuk organik */
export const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return mix(b, a, h) - k * h * (1 - h); };
export const egg = (p, c, r) => { const q = sub(p, c), a = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]), b = Math.hypot(q[0] / (r[0] * r[0]), q[1] / (r[1] * r[1]), q[2] / (r[2] * r[2])); return b < 1e-9 ? -Math.min(...r) : (a * (a - 1)) / b; };
export const limb = (p, a, b, ra, rb = ra) => { const ab = sub(b, a), ap = sub(p, a), t = clamp((ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)); return len(sub(ap, mul(ab, t))) - mix(ra, rb, t); };
export const chain = (p, points, radii, k = 0.03) => { let d = 9; for (let i = 0; i < points.length - 1; i += 1) d = smin(d, limb(p, points[i], points[i + 1], radii[i], radii[i + 1]), k); return d; };
/* Mengubah fungsi jarak menjadi permukaan (surface nets). paint(p, n) mengembalikan [r, g, b, bayangan]. */
export function carve(field, lo, hi, step, paint) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / step) + 1), [nx, ny, nz] = n, stride = [1, nx, nx * ny], v = new Float32Array(nx * ny * nz), at = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z += 1) for (let y = 0; y < ny; y += 1) for (let x = 0; x < nx; x += 1) v[at(x, y, z)] = field([lo[0] + x * step, lo[1] + y * step, lo[2] + z * step]);
  const cell = new Int32Array(v.length).fill(-1), points = [], faces = [], corner = Array.from({ length: 8 }, (_, i) => [i & 1, (i >> 1) & 1, i >> 2]);
  for (let z = 0; z < nz - 1; z += 1) for (let y = 0; y < ny - 1; y += 1) for (let x = 0; x < nx - 1; x += 1) {
    const c = corner.map(([a, b, d]) => v[at(x + a, y + b, z + d)]); if (c.every((q) => q > 0) || c.every((q) => q <= 0)) continue;
    const sum = [0, 0, 0]; let hits = 0;
    for (let i = 0; i < 8; i += 1) for (const bit of [1, 2, 4]) { const j = i | bit; if (j === i || c[i] > 0 === c[j] > 0) continue; const t = c[i] / (c[i] - c[j]); for (let k = 0; k < 3; k += 1) sum[k] += mix(corner[i][k], corner[j][k], t); hits += 1; }
    cell[at(x, y, z)] = points.length; points.push([lo[0] + (x + sum[0] / hits) * step, lo[1] + (y + sum[1] / hits) * step, lo[2] + (z + sum[2] / hits) * step]);
  }
  for (let z = 1; z < nz - 1; z += 1) for (let y = 1; y < ny - 1; y += 1) for (let x = 1; x < nx - 1; x += 1) { const i = at(x, y, z); for (let k = 0; k < 3; k += 1) { if (v[i] > 0 === v[i + stride[k]] > 0) continue; const b = stride[(k + 1) % 3], c = stride[(k + 2) % 3], q = [cell[i], cell[i - b], cell[i - b - c], cell[i - c]]; if (q.some((id) => id < 0)) continue; faces.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); } }
  const e = step * 0.6, normals = points.map((p) => norm([0, 1, 2].map((k) => { const a = p.slice(), b = p.slice(); a[k] += e; b[k] -= e; return field(a) - field(b); })));
  return { points, faces, normals, colors: points.map((p, i) => paint(p, normals[i])) };
}
