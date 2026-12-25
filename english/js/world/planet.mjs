// Planet Kata: 84 stasiun di satu rel spiral. Tiap kata yang dipelajari menghidupkan satu benda.
import { add, sub, mul, dot, cross, norm, len, mix, lerp3, smooth, clamp, damp, hex, fbm, noise, rng, qBasis, qAxis, qMul, qRot } from "./math.mjs";
import { sphere, BIOMES, FAR } from "./models.mjs";
import { createTrain, createParticles, drawCloud } from "./train.mjs";
import { shapeData } from "./gl.mjs";

const TREE = new Set(["oak", "oak2", "blossom", "autumn", "pine", "pine2", "snowpine"]);
const R = 30, TURNS = 6, FROM = -1.2, TO = 1.31, RAIL = 0.42, STEPS = 6000;
const dirAt = (u) => { const lat = mix(FROM, TO, u), lon = u * TURNS * Math.PI * 2, c = Math.cos(lat); return [Math.sin(lon) * c, Math.sin(lat), Math.cos(lon) * c]; };
// Panjang rel dibagi rata menjadi 84 wilayah stasiun; stasiun i ada di s = i + 0.5.
const arc = new Float32Array(STEPS + 1);
for (let i = 1, last = dirAt(0); i <= STEPS; i += 1) { const now = dirAt(i / STEPS); arc[i] = arc[i - 1] + len(sub(now, last)); last = now; }
const TOTAL = arc[STEPS];
const sOf = (u) => { const x = clamp(u) * STEPS, i = Math.min(STEPS - 1, Math.floor(x)); return (mix(arc[i], arc[i + 1], x - i) / TOTAL) * 84; };
const uOf = (s) => { const want = (clamp(s, 0, 84) / 84) * TOTAL; let a = 0, b = STEPS; while (b - a > 1) { const m = (a + b) >> 1; if (arc[m] < want) a = m; else b = m; } return (a + (want - arc[a]) / (arc[b] - arc[a] || 1)) / STEPS; };
const UNIT = (TOTAL * R) / 84; // jarak antarstasiun dalam satuan dunia

function nearest(d) {
  const lat = Math.asin(clamp(d[1], -1, 1)); let lon = Math.atan2(d[0], d[2]); if (lon < 0) lon += Math.PI * 2;
  let best = 0, gap = 9, other = 0, second = 9;
  for (let k = -1; k <= TURNS; k += 1) { const u = clamp((lon + k * Math.PI * 2) / (TURNS * Math.PI * 2)), off = Math.abs(lat - mix(FROM, TO, u)); if (off < gap) { second = gap; other = best; gap = off; best = u; } else if (off < second) { second = off; other = u; } }
  return { u: best, distance: len(sub(d, dirAt(best))) * R, other, share: second > 8 ? 0 : 0.5 * smooth(0.085, 0, second - gap + noise(d[0] * 7, d[1] * 7, d[2] * 7) * 0.02) };
}
const HILL = [1.0, 0.9, 0.5, 1.2, 0.35, 2.3, 2.6], SEA = [0.5, 0.45, -0.35, 0.55, 0.7, 0.75, 0.5];
function ground(d) {
  const near = nearest(d), s = sOf(near.u), level = clamp(s / 12, 0, 6.999), a = Math.floor(level), f = smooth(0.85, 1, level - a), b = Math.min(6, a + 1);
  const n = fbm(d[0] * 5.2 + 7, d[1] * 5.2, d[2] * 5.2), rough = mix(HILL[a], HILL[b], f), sea = mix(SEA[a], SEA[b], f);
  let h = n * 1.5 * (0.6 + rough * 0.4) + sea + Math.max(0, n) ** 2 * rough * 2.2;
  h = mix(RAIL, h, smooth(0.7, 2.7, near.distance));
  const s2 = sOf(near.other); return { h, s, a, b, f, distance: near.distance, n, s2, c: Math.min(6, Math.floor(clamp(s2 / 12, 0, 6.999))), share: near.share };
}
const poseAt = (s) => { const u = uOf(s), d = dirAt(u), ahead = dirAt(clamp(u + 0.0004)), back = dirAt(clamp(u - 0.0004)); return { pos: mul(d, R + RAIL), rot: qBasis(d, sub(ahead, back)), up: d }; };

/* Warna tanah dan kadar rumputnya. */
const shades = BIOMES.map((b) => ({ ground: b.ground.map(hex), high: hex(b.high), sand: hex(b.sand), water: hex(b.water) })), blend = (one, pick) => lerp3(lerp3(pick(shades[one.a]), pick(shades[one.b]), one.f), pick(shades[one.c]), one.share);
function paint(q, one, steep) {
  const a = noise(q[0] * 11, q[1] * 11, q[2] * 11) * 0.5 + 0.5, b = noise(q[0] * 31, q[1] * 31, q[2] * 31) * 0.5 + 0.5; let c = lerp3(lerp3(blend(one, (s) => s.ground[0]), blend(one, (s) => s.ground[1]), smooth(0.25, 0.75, a)), blend(one, (s) => s.ground[2]), smooth(0.55, 0.9, b) * 0.6);
  const high = Math.max(smooth(1.7, 2.5, one.h + (b - 0.5) * 0.6), smooth(0.30, 0.50, steep)), sand = smooth(0.24, 0.06, one.h + (b - 0.5) * 0.08), bed = smooth(0.62, 0.34, one.distance); c = lerp3(c, blend(one, (s) => s.high), high); c = lerp3(c, blend(one, (s) => s.sand), Math.max(sand, bed * 0.75)); return [...c, (1 - high) * (1 - sand) * (1 - bed)];
}

/* Seluruh bentuk planet. Dihitung sekali oleh tools/bake-models.mjs; perangkat hanya menghitungnya kalau berkas siap pakai gagal dimuat. */
const FIELDS = 14; // angka per benda: jenis, stasiun, kata, penanda level, posisi 3, putaran 4, ukuran, fase, letak di rel
export function planetData({ size = 6, cuts = 26, small = 20, slim = (mesh) => mesh } = {}) {
  /* Permukaan */
  const { points, faces } = sphere(size), info = points.map(ground), index = new Uint32Array(faces.length * 3), normals = points.map(() => [0, 0, 0]), at = points.map((q, i) => mul(q, R + info[i].h));
  faces.forEach((f, i) => { index.set(f, i * 3); let n = cross(sub(at[f[1]], at[f[0]]), sub(at[f[2]], at[f[0]])); if (dot(n, at[f[0]]) < 0) n = mul(n, -1); for (const k of f) { const o = normals[k]; o[0] += n[0]; o[1] += n[1]; o[2] += n[2]; } });
  const data = new Float32Array(points.length * 11);
  points.forEach((q, i) => { const n = norm(normals[i]), c = paint(q, info[i], 1 - dot(n, q)); data.set([...at[i], c[0], c[1], c[2], 8 + info[i].s / 1000, c[3], ...n], i * 11); });
  function water() { const ball = sphere(size), wet = new Float32Array(ball.points.length * 11), keep = []; ball.points.forEach((q, i) => { const p = mul(q, R - 0.02), c = blend(info[i], (s) => s.water); wet.set([...p, ...c, 4 + info[i].s / 1000, clamp((-0.02 - info[i].h) / 0.75), ...q], i * 11); }); for (const f of ball.faces) if (f.some((i) => info[i].h < 0.05)) keep.push(...f); return [wet, Uint32Array.from(keep)]; }
  function railMesh() {
    const out = [], order = [], c = hex("#8d969d"), side = [[-0.026, 0.05], [-0.026, 0.108], [0.026, 0.108], [0.026, 0.05]];
    for (let i = 0; i <= 84 * cuts; i += 1) { const s = i / cuts, p = poseAt(s), x = qRot(p.rot, [1, 0, 0]); for (const q of [-0.17, 0.17]) side.forEach(([dx, dy], k) => { const v = add(add(p.pos, x, q + dx), p.up, dy), n = norm(add(p.up, x, k < 2 ? -0.7 : 0.7)); out.push(...v, ...c, 8 + s / 1000, 0, ...n); }); if (i) for (const base of [0, 4]) for (let k = 0; k < 3; k += 1) { const a = (i - 1) * 8 + base + k, b = a + 8; order.push(a, a + 1, b + 1, a, b + 1, b); } }
    return [Float32Array.from(out), Uint32Array.from(order)];
  }
  /* Benda: posisi dihitung sekali, digambar hanya yang menghadap kamera */
  const props = [], homes = [];
  const spot = (s, offset) => {
    const p = poseAt(s), side = qRot(p.rot, [1, 0, 0]); let k = offset;
    for (let i = 0; i < 6; i += 1) { const d = norm(add(p.pos, side, k)), at = ground(d); if (at.h > 0.16) return { d, h: at.h }; k *= 0.72; }
    const d = norm(add(p.pos, side, Math.sign(offset) * 1)); return { d, h: ground(d).h };
  };
  for (let station = 0; station < 84; station += 1) {
    const random = rng(station + 11), biome = BIOMES[Math.floor(station / 12)], level = Math.floor(station / 12);
    for (let j = 0; j < 14; j += 1) {
      const s = station + 0.04 + (j / 14) * 0.92 + random() * 0.03, home = random() < 0.24, kind = home ? biome.homes[Math.floor(random() * biome.homes.length)] : biome.trees[Math.floor(random() * biome.trees.length)];
      const near = Math.abs(s - station - 0.5) < (home ? 0.36 : 0.12), side = near || random() < 0.5 ? -1 : 1, far_ = random(); let { d, h } = spot(s, side * (1.0 + far_ * (home ? 1.4 : 3.6)));
      // Rumah tidak boleh saling menumpuk; pohon memberi jarak dari rumah.
      for (let k = 0; k < 7 && homes.some((o) => len(sub(o, d)) * R < (home ? 1.55 : 0.95)); k += 1) ({ d, h } = spot(s + (k - 3) * 0.02, (near || k % 2 ? side : -side) * (1.35 + k * 0.75))); if (home) homes.push(d);
      props.push({ kind, station, word: j, d, pos: mul(d, R + h - 0.03), rot: qMul(qBasis(d, [Math.sin(j * 2.4 + 1), 0.3, Math.cos(j * 2.4 + 1)]), qAxis([0, 1, 0], home ? 0 : random() * 6)), size: (home ? 0.95 : 0.85) + random() * 0.4, phase: random(), s });
    }
    for (let j = 0; j < small; j += 1) {
      const s = station + random(), { d, h } = spot(s, (random() < 0.5 ? -1 : 1) * (0.62 + random() * 5));
      props.push({ kind: biome.small[Math.floor(random() * biome.small.length)], station, d, pos: mul(d, R + h - 0.02), rot: qMul(qBasis(d, [0.3, 0.2, 1]), qAxis([0, 1, 0], random() * 6)), size: 0.7 + random() * 0.5, phase: random(), s });
    }
    const stop = poseAt(station + 0.5); props.push({ kind: "station", plain: true, station, d: stop.up, pos: add(stop.pos, stop.up, -0.02), rot: stop.rot, size: 1, phase: 0, s: station + 0.5 });
    if (station % 12 === 11) { const { d, h } = spot(station + 0.72, -2.1), face = poseAt(station + 0.72); props.push({ kind: biome.mark, station, mark: level, d, pos: mul(d, R + h - 0.05), rot: qMul(qBasis(d, qRot(face.rot, [0, 0, 1])), qAxis([0, 1, 0], Math.PI / 2)), size: 1.35, phase: 0, s: station + 0.72 }); }
  }

  const kinds = [...new Set(props.map((one) => one.kind))], list = new Float32Array(props.length * FIELDS);
  props.forEach((one, i) => list.set([kinds.indexOf(one.kind), one.station, one.word ?? -1, one.mark ?? -1, ...one.pos, ...one.rot, one.size, one.phase, one.s], i * FIELDS));
  const life = Float32Array.from(info.flatMap((one) => [one.s, one.s2, one.share]));
  return { soil: slim({ data, index, life }, "soil"), wave: slim(((w) => ({ data: w[0], index: w[1], life }))(water()), "wave"), rails: (([d, i]) => ({ data: d, index: i }))(railMesh()), kinds, props: list };
}

export function createPlanet(g, kit, { detail = 1 } = {}) {
  const { lite } = kit, scene = kit.scene(true), still = kit.scene(), air = g.sprites(), particles = createParticles(scene, air, 140), train = createTrain(scene);
  const made = kit.pack?.planet() || (() => { const raw = planetData(kit.lite ? { size: 5, cuts: 7, small: 7 } : {}), ready = (one) => ({ ...shapeData(one.data, one.index), life: one.life }); return { ...raw, soil: ready(raw.soil), wave: ready(raw.wave), rails: ready(raw.rails) }; })();
  const flat = (shape) => g.batch(shape, 1, { shadow: false, dynamic: false }).add([0, 0, 0], [0, 0, 0, 1]);
  const soil = g.mesh(made.soil, true), wave = g.mesh(made.wave, true), land = flat(soil), sea = flat(wave), rails = flat(g.mesh(made.rails));
  const props = Array.from({ length: made.props.length / FIELDS }, (_, i) => { const v = made.props.subarray(i * FIELDS, (i + 1) * FIELDS), pos = [v[4], v[5], v[6]]; return { kind: made.kinds[v[0]], station: v[1], word: v[2] < 0 ? undefined : v[2], mark: v[3] < 0 ? undefined : v[3], pos, d: norm(pos), rot: [v[7], v[8], v[9], v[10]], size: v[11], phase: v[12], s: v[13] }; });
  const lifeOf = (values, s) => { const x = clamp(s, 0, 83.99), i = Math.floor(x); return mix(values[i], values[Math.min(83, i + 1)], smooth(0.35, 0.65, x - i)); };
  /* Wilayah stasiun yang belum tamat hidup mulai dari stasiunnya lalu melebar keluar sejauh kemajuan pemain. */
  const heart = Array.from({ length: 84 }, (_, i) => poseAt(i + 0.5).pos), partial = (v) => v > 0.004 && v < 0.996;
  const reach = (v) => (v < 0.6 ? (v / 0.6) * 3.6 : mix(3.6, 11, ((v - 0.6) / 0.4) ** 0.85)), grown = (v, away) => clamp(0.5 + (reach(v) - away) / 3.4);
  function setLife(values) {
    g.setLife(values); const whole = values.map((v) => (partial(v) ? 0 : v)), some = values.map((v, i) => i).filter((i) => partial(values[i]));
    const each = (shape) => { const at = new Float32Array(shape.points.buffer, shape.points.byteOffset, shape.points.length), life = shape.life; return (i) => {
      const s = life[i * 3], share = life[i * 3 + 2]; let v = share > 0.001 ? mix(lifeOf(whole, s), lifeOf(whole, life[i * 3 + 1]), share) : lifeOf(whole, s);
      for (const k of some) { const c = heart[k], x = at[i * 6] - c[0], y = at[i * 6 + 1] - c[1], z = at[i * 6 + 2] - c[2], far = x * x + y * y + z * z; if (far < 170) v = Math.max(v, grown(values[k], Math.sqrt(far))); }
      return v; }; };
    soil.setLife(each(made.soil)); wave.setLife(each(made.wave));
  }
  // Nilai hidup satu titik di wilayah stasiun yang baru sebagian terbuka; null berarti ikut nilai stasiunnya.
  const lifeHere = (station, pos) => (partial(life[station]) ? grown(life[station], len(sub(pos, heart[station]))) : null);
  const sleepers = Array.from({ length: Math.floor(84 * UNIT / 0.26) }, (_, i) => { const s = (i * 0.26) / UNIT, p = poseAt(s); return { s, d: p.up, pos: p.pos, rot: p.rot }; });
  /* Rumput per stasiun, dibuat saat pertama kali terlihat */
  const meadows = new Map(), DENSE = [430, 430, 170, 470, 330, 120, 70];
  function meadow(station) {
    if (meadows.has(station)) return meadows.get(station); const random = rng(station + 900), want = Math.round(DENSE[Math.floor(station / 12)] * detail), item = g.batch(kit.shape("tuft"), Math.max(8, want), { shadow: false, dynamic: false, thin: true }); item.visible = false;
    for (let i = 0; i < want; i += 1) { const p = poseAt(station + random()), d = norm(add(p.pos, qRot(p.rot, [1, 0, 0]), (random() < 0.5 ? -1 : 1) * (0.5 + random() ** 1.4 * 5))), one = ground(d); if (one.h < 0.2 || one.h > 2.1) continue; const c = paint(d, one, 0); if (c[3] < 0.55 || (lifeHere(station, p.pos) ?? 1) < 0.62) continue; item.add(mul(d, R + one.h - 0.05), qMul(qBasis(d, [0.3, 0.2, 1]), qAxis([0, 1, 0], random() * 6)), 0.9 + random() * 0.6, [c[0], c[1], c[2], 1], one.s, random(), 1); }
    meadows.set(station, item); return item;
  }
  const clouds = Array.from({ length: lite ? 12 : 22 }, (_, i) => { const random = rng(i + 400); return { d: norm([random() - 0.5, random() - 0.5, random() - 0.5]), size: 1.0 + random() * 1.3, height: 5.6 + random() * 2.4, speed: 0.006 + random() * 0.012 }; });

  let life = new Array(84).fill(0), shown = new Array(84).fill(0), words = {}, strongest = 0, seenFrom = null;
  const cam = { d: dirAt(uOf(0.5)), dist: 78, want: 78, target: null, spin: [0, 0], tilt: 0 };
  const GREET = -1.3; let greeting = 0, trainS = 0.5, trainTo = 0.5, velocity = 0, now = 0;

  const frameOf = (d) => { const east = norm(cross([0, 1, 0], d)); return { east, north: cross(d, east) }; };
  function stock(eye) {
    // Bangun ulang daftar benda kalau kamera berpindah cukup jauh.
    const view = norm(eye), key = [...view.map((x) => Math.round(x * 18)), Math.round(len(eye) / 5), strongest].join();
    if (key === seenFrom) return; seenFrom = key;
    still.clear(still.names());
    const edge = Math.max(0.05, R / len(eye) - 0.18), far = len(eye) > 62, spot_ = mul(cam.d, R), axis = norm(sub(spot_, eye)), cast = lite ? 9 : clamp(cam.dist * 0.72, 10, 34) + 3;
    // Yang di luar pandangan tidak digambar, dan yang jauh dari pusat layar tidak perlu bayangan.
    const seen = (pos) => { if (far) return true; const way = sub(pos, eye), l = len(way); return l < 5 || dot(way, axis) / l > 0.47; }, shade = (pos) => (len(sub(pos, spot_)) < cast ? "" : "@");
    const low = lite && detail < 0.07; let turn = 0; // tingkat terendah: model sederhana dipakai lebih dekat, separuh hiasan di kejauhan dilewati
    for (const p of props) {
      if (dot(p.d, view) < edge || (far && p.word === undefined && p.mark === undefined) || !seen(p.pos)) continue;
      if (lite && far && p.word % 3 && !words[p.station]?.[p.word]) continue; // dari jauh, sepertiga benda yang belum hidup cukup
      const away = len(sub(p.pos, eye)); if (low && p.word === undefined && p.mark === undefined && away > 15 && (turn += 1) % 2) continue;
      const name = FAR.has(p.kind) && (lite ? away > (low ? 9 : 17) : detail < 0.6 || away > (TREE.has(p.kind) ? 19 : 23)) ? `${p.kind}_far` : p.kind, tag = far && (lite || detail < 0.6) ? "@" : shade(p.pos), kind = name + tag, options = { shadow: !tag };
      if (p.word === undefined) { const own = lifeHere(p.station, p.pos); still.get(kind, options).add(p.pos, p.rot, p.size, null, own === null ? p.s : -2 - own, p.phase); continue; }
      const w = words[p.station]?.[p.word]; // { s: kekuatan, due }
      still.get(kind, options).add(p.pos, p.rot, w ? p.size * (0.72 + Math.min(5, w.s) * 0.08) : p.size * 0.72, w?.due ? [0.55, 0.43, 0.28, 0.72] : null, w ? -3 : -2, p.phase);
    }
    for (let i = 0; i < 84; i += 1) { const near = !far && detail > 0.2 && len(sub(poseAt(i + 0.5).pos, eye)) < 25 && seen(poseAt(i + 0.5).pos); if (near) meadow(i).visible = life[i] > 0; else if (meadows.has(i)) meadows.get(i).visible = false; }
    if (!far) for (const p of sleepers) if (dot(p.d, view) > edge + 0.04 && seen(p.pos)) still.get("sleeper", { shadow: false }).add(p.pos, p.rot, 1, null, p.s);
  }
  return {
    kind: "planet", greet: false, quality(next) { if (next !== detail) { detail = next; seenFrom = null; } }, stationPoint: (i, lift = 1.5) => mul(poseAt(i + 0.5).up, R + RAIL + lift), cam,
    levelPoint: (i) => mul(dirAt(uOf(i * 12 + 6)), R + 2),
    sync({ stations, learned, jump = false }) { const before = life; life = stations.map((v) => (v <= 0 ? 0 : 0.6 + v * 0.4)); life.forEach((v, i) => { if (v !== before[i] && meadows.has(i)) { meadows.get(i).free(); meadows.delete(i); } }); words = learned; strongest += 1; if (jump) shown = life.slice(); setLife(shown); },
    focus(station, { dist = 17, jump = false } = {}) { cam.target = dirAt(uOf(station + 0.5)); cam.want = dist; cam.spin = [0, 0]; if (jump) { cam.d = cam.target; cam.dist = dist; cam.target = null; } },
    sendTrain(station, jump = false) { trainTo = station + 0.5; if (jump || Math.abs(trainTo - trainS) > 3) trainS = jump ? trainTo : trainTo - Math.sign(trainTo - trainS) * 1.2; },
    drag(dx, dy, height) { const k = (cam.dist * 0.75) / height / R; cam.target = null; cam.spin = [-dx * k, dy * k]; turnBy(cam.spin); },
    zoom(factor) { cam.want = clamp(cam.want * factor, 9, 84); },
    // Benda kata yang paling dekat dengan titik layar.
    pick(x, y, toScreen) { let best = null, gap = 34; for (const p of props) if (p.word !== undefined && words[p.station]?.[p.word]) { const q = toScreen(add(p.pos, p.d, 0.45), p.d); if (!q) continue; const off = Math.hypot(q[0] - x, q[1] - y); if (off < gap) { gap = off; best = p; } } return best && { station: best.station, word: best.word, point: add(best.pos, best.d, 1.1) }; },
    celebrate(station) { const p = poseAt(station + 0.5); for (let i = 0; i < 40; i += 1) particles.spawn("star", add(p.pos, p.up, 0.8), add(mul(p.up, 2 + Math.random() * 2.5), norm([Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5]), 1.8), { life: 1.8, size: 0.2, gravity: 2.2, glow: 0.3 }); },
    update(dt, t, still_) {
      now = t;
      if (shown.some((v, i) => Math.abs(v - life[i]) > 0.004)) { shown = shown.map((v, i) => (still_ ? life[i] : damp(v, life[i], 1.1, dt))); setLife(shown); }
      if (cam.target) { const k = 1 - Math.exp(-(still_ ? 99 : 2.6) * dt); cam.d = norm(add(mul(cam.d, 1 - k), cam.target, k)); if (len(sub(cam.d, cam.target)) < 0.002) cam.target = null; } else if (Math.abs(cam.spin[0]) + Math.abs(cam.spin[1]) > 1e-5) { cam.spin = mul([...cam.spin, 0], Math.exp(-4 * dt)).slice(0, 2); if (!cam.held) turnBy(cam.spin); }
      cam.dist = damp(cam.dist, cam.want, still_ ? 99 : 2.2, dt);
      const distance = trainTo - trainS; velocity = damp(velocity, clamp(distance * 1.6, -0.5, 0.5), 3, dt); trainS += velocity * dt; if (still_) trainS = trainTo;
      train.draw((back) => poseAt(trainS + back / UNIT), t, dt, { roll: (trainS * UNIT) / 0.105, speed: velocity * UNIT, mood: "happy", turn: (greeting = damp(greeting, this.greet ? 1 : 0, 3, dt)) * GREET + (1 - greeting) * Math.sin(t * 0.5) * 1.6, hop: Math.max(0, Math.sin(t * 1.4) - 0.9) * 1.2, scale: 1.15 });
      const head = poseAt(trainS + 0.49 / UNIT);
      if (!still_ && Math.random() < dt * (3.4 + Math.abs(velocity) * 22)) particles.spawn("smoke", add(head.pos, head.up, 1.04), add(mul(head.up, 0.75), [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5], 0.25), { life: 2.6, size: 0.09, grow: 0.32, alpha: 0.72 });
      particles.update(dt, norm);
      scene.clear(["blades", "cloud", "balloon", "bird"]);
      for (const p of props) if (p.kind === "windmill") scene.get("blades").add(add(p.pos, qRot(p.rot, [0, 2.03, 0.76])), qMul(p.rot, qAxis([0, 0, 1], t * 0.8)), 1.35, null, p.s);
      for (const c of clouds) { const d = qRot(qAxis([0, 1, 0], t * c.speed), c.d); const at = mul(d, R + c.height), fade = smooth(5, 15, len(sub(at, cam.eye || [0, 0, 999]))); if (dot(d, norm(cam.eye || d)) < -0.1 || fade < 0.02) continue; const { east, north } = frameOf(d); if (!lite) scene.get("cloud", { shadow: true, ghost: true }).add(at, qBasis(d, north), c.size); drawCloud(air, at, c.size, Math.round(c.speed * 1e5) % 12, [east, d, north], 0.9 * fade); }
      for (let i = 0; i < 9; i += 1) { const u = uOf(trainS + 0.6), d = norm(add(dirAt(u), [Math.sin(t * 0.13 + i * 0.5) * 0.12, Math.cos(t * 0.11 + i * 0.9) * 0.1, Math.cos(t * 0.13 + i * 0.5) * 0.12])), next = norm(add(dirAt(u), [Math.sin(t * 0.13 + i * 0.5 + 0.02) * 0.12, Math.cos(t * 0.11 + i * 0.9 + 0.02) * 0.1, Math.cos(t * 0.13 + i * 0.5 + 0.02) * 0.12])); scene.get("bird").add(mul(d, R + 3.4 + (i % 3) * 0.4), qBasis(d, sub(next, d)), [0.9, 0.9 + Math.sin(t * 9 + i) * 2.2, 0.9], null, -1); }
      const b = norm(add(dirAt(uOf(trainS + 0.9)), frameOf(cam.d).north, 0.06)); scene.get("balloon").add(mul(b, R + 3 + Math.sin(t * 0.5) * 0.25), qBasis(b, [0, 1, 0]), 0.8);
    },
    camera(portrait) {
      const { east, north } = frameOf(cam.d), tilt = mix(0.86, 0.0, smooth(16, 60, cam.dist)), dist = cam.dist * (portrait ? mix(1.22, 1.95, smooth(30, 78, cam.dist)) : 1), p = mul(cam.d, R * mix(1, 0, smooth(30, 78, cam.dist)) + 0.4);
      const eye = add(add(p, cam.d, dist * Math.cos(tilt) + R * smooth(30, 78, cam.dist) * 0.25), north, -dist * Math.sin(tilt)); void east;
      cam.eye = eye; stock(eye);
      return { eye, target: p, up: north, fov: 0.72, near: 0.5, far: 260 };
    },
    env(theme) { const { east, north } = frameOf(cam.d); return { uPlanet: 1, uBend: 0, uFront: 0, uSun: norm(add(add(mul(cam.d, 0.75), east, 0.55), north, 0.42)), uFocus: mul(cam.d, R), uFogNear: 400, uFogFar: 500, uBlurNear: Math.max(12, cam.dist * 1.22), uBlurFar: Math.max(30, cam.dist * 2.3) + smooth(40, 70, cam.dist) * 200, shadow: { center: mul(cam.d, R), radius: clamp(cam.dist * 0.72, 10, 34) }, sky: { uTop: theme.space[0], uLow: theme.space[1], uStars: theme.spaceStars, uAurora: 0, uRadius: R + 0.5, uHorizon: 0, uPeaks: 0, uRidge: theme.space[1] } }; },
    batches: () => [...scene.list(), ...still.list(), ...[...meadows.values()].filter((item) => item.visible), rails, land, sea], air: () => air,
    get time() { return now; },
  };
  function turnBy([x, y]) { const { east, north } = frameOf(cam.d); const next = norm(add(add(cam.d, east, x), north, y)); if (Math.abs(next[1]) < 0.985) cam.d = next; }
}
