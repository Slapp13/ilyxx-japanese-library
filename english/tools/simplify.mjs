// Mengurangi segitiga sebuah model tanpa mengubah siluetnya (penyederhanaan dengan galat bidang).
const V = 11;
/* data: V angka per titik. index opsional. smooth: warna bergradasi (bulu, tanah), jadi titik baru mengambil warna tetangganya.
   lock(i): bobot tambahan untuk titik yang harus bertahan. Mengembalikan data segitiga lepas atau, dengan keepIndex, titik yang sama dan index baru. */
export function simplify(data, index, target, { smooth = false, keepIndex = false, tint = 0, weight = () => 1, limit = Infinity } = {}) {
  const corners = index || Uint32Array.from({ length: data.length / V }, (_, i) => i), n = corners.length / 3;
  const ids = new Map(), P = [], pos = new Uint32Array(data.length / V), wedges = [];
  for (let i = 0; i < pos.length; i += 1) { const o = i * V, key = keepIndex ? i : `${Math.round(data[o] * 8000)},${Math.round(data[o + 1] * 8000)},${Math.round(data[o + 2] * 8000)}`; let id = ids.get(key); if (id === undefined) { id = P.length; ids.set(key, id); P.push([data[o], data[o + 1], data[o + 2]]); wedges.push([]); } pos[i] = id; wedges[id].push(i); }
  const T = [], tris = P.map(() => new Set()); // T: [posisi abc, sudut abc]
  for (let t = 0; t < n; t += 1) { const c = [corners[t * 3], corners[t * 3 + 1], corners[t * 3 + 2]], p = c.map((i) => pos[i]); if (p[0] === p[1] || p[1] === p[2] || p[0] === p[2]) { T.push(null); continue; } T.push([p, c]); p.forEach((id) => tris[id].add(t)); }
  let alive = T.filter(Boolean).length;
  const cross = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  const Q = P.map(() => new Float64Array(10)), plane = (q, nx, ny, nz, d, w) => { const v = [nx, ny, nz, d]; let k = 0; for (let i = 0; i < 4; i += 1) for (let j = i; j < 4; j += 1) q[k++] += v[i] * v[j] * w; };
  const edges = new Map();
  T.forEach((one) => { if (!one) return; const [a, b, c] = one[0], m = cross(P[a], P[b], P[c]), l = Math.hypot(...m) || 1e-12, u = m.map((v) => v / l), d = -(u[0] * P[a][0] + u[1] * P[a][1] + u[2] * P[a][2]); for (const id of one[0]) plane(Q[id], ...u, d, l * 0.5); for (const [p, q] of [[a, b], [b, c], [c, a]]) { const key = p < q ? p * 4194304 + q : q * 4194304 + p; edges.set(key, edges.has(key) ? null : [p, q, u]); } });
  for (const one of edges.values()) if (one) { const [p, q, u] = one, e = [0, 1, 2].map((k) => P[q][k] - P[p][k]), m = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], l = Math.hypot(...m) || 1e-12, w = m.map((v) => v / l), d = -(w[0] * P[p][0] + w[1] * P[p][1] + w[2] * P[p][2]), s = (e[0] ** 2 + e[1] ** 2 + e[2] ** 2) * 0.6; plane(Q[p], ...w, d, s); plane(Q[q], ...w, d, s); }
  const err = (q, [x, y, z]) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const tone = (a, b) => { const i = wedges[a][0] * V, j = wedges[b][0] * V; let s = 0; for (let k = 3; k < 6; k += 1) s += (data[i + k] - data[j + k]) ** 2; return s + (data[i + 7] - data[j + 7]) ** 2 * 0.3 + (Math.floor(data[i + 6] + 0.5) === Math.floor(data[j + 6] + 0.5) ? 0 : 1); };
  const cost = (a, b) => { const p = P[b], len = (P[a][0] - p[0]) ** 2 + (P[a][1] - p[1]) ** 2 + (P[a][2] - p[2]) ** 2; return (Math.max(0, err(Q[a], p) + err(Q[b], p)) + len * len * 0.002 + (tint ? tone(a, b) * len * tint : 0)) * weight(wedges[a][0]); };
  const heap = [], up = (i) => { while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, push = (one) => { heap.push(one); up(heap.length - 1); };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k += 1; if (heap[i][0] <= heap[k][0]) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } } return top; };
  // stamp naik hanya saat bentuk di sekitar titik berubah; turn menandai tawaran terbaru, jadi dua titik tidak saling membatalkan terus.
  const stamp = new Uint32Array(P.length), turn = new Uint32Array(P.length), dead = new Uint8Array(P.length), near = (a) => { const s = new Set(); for (const t of tris[a]) for (const id of T[t][0]) if (id !== a) s.add(id); return s; };
  const offer = (a, skip = 0) => { const list = [...near(a)].map((b) => [cost(a, b), a, b, 0, stamp[b], skip]).sort((x, y) => x[0] - y[0]), one = list[skip]; turn[a] += 1; if (one) { one[3] = turn[a]; push(one); } };
  for (let i = 0; i < P.length; i += 1) offer(i);
  while (alive > target && heap.length) {
    const [c, a, b, sa, sb, skip] = pop(); if (c > limit) break; if (dead[a] || turn[a] !== sa) continue; if (dead[b] || stamp[b] !== sb) { offer(a); continue; }
    let flips = false; for (const t of tris[a]) { const p = T[t][0]; if (p.includes(b)) continue; const m = cross(...p.map((id) => P[id])), k = cross(...p.map((id) => P[id === a ? b : id])), l = Math.hypot(...m) * Math.hypot(...k); if (m[0] * k[0] + m[1] * k[1] + m[2] * k[2] < l * 0.2) { flips = true; break; } }
    if (flips) { offer(a, skip + 1); continue; }
    dead[a] = 1; for (let i = 0; i < 10; i += 1) Q[b][i] += Q[a][i];
    for (const t of tris[a]) { const [p, k] = T[t]; if (p.includes(b)) { p.forEach((id) => { if (id !== a) tris[id].delete(t); }); T[t] = null; alive -= 1; continue; } const at = p.indexOf(a), own = k[at]; p[at] = b; tris[b].add(t);
      if (smooth || keepIndex) k[at] = wedges[b].reduce((best, w) => { let s = 0; for (let q = 3; q < 8; q += 1) s += Math.abs(data[w * V + q] - data[own * V + q]); return s < best[1] ? [w, s] : best; }, [wedges[b][0], 1e9])[0]; }
    stamp[b] += 1; offer(b); for (const id of near(b)) { stamp[id] += 1; offer(id); }
  }
  const left = T.filter(Boolean); if (keepIndex) return Uint32Array.from(left.flatMap(([p]) => p));
  const out = []; for (const [p, k] of left) k.forEach((c, i) => { const o = c * V; out.push(...P[p[i]], data[o + 3], data[o + 4], data[o + 5], data[o + 6], data[o + 7], 0, 0, 0); });
  return Float32Array.from(out);
}
