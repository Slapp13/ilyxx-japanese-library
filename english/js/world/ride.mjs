// Perjalanan kereta: jalur tanpa ujung dengan jurang di tiap soal. Jawaban pemain menjadi jembatannya.
import { add, sub, mul, mix, lerp3, smooth, clamp, damp, norm, hex, len, fbm, noise, rng, qBasis, qAxis, qMul, qRot, euler } from "./math.mjs";
import { BIOMES, FAR } from "./models.mjs";
import { shapeData } from "./gl.mjs";
import { createTrain, createParticles, drawCloud, spring } from "./train.mjs";

const LEG = 14, HALF = 1.75, LANE = 1.7, SEA = -1.72, ROWS = 42;
const COLS = [-46, -34, -27, -22, -17.5, -14, -11.2, -9, -7.3, -6, -5, -4.2, -3.5, -2.9, -2.4, -1.95, -1.55, -1.2, -0.85, -0.5, 0, 0.5, 0.85, 1.2, 1.55, 1.95, 2.4, 2.9, 3.5, 4.2, 5, 6, 7.3, 9, 11.2, 14, 17.5, 22, 27, 34, 46];
/* Versi HP: petak tanah lebih lebar, tetapi tetap rapat di tepi jurang. */
const COLS_LITE = [-46, -30, -20, -13, -9, -6.6, -5, -3.8, -2.9, -2.1, -1.4, -0.8, 0, 0.8, 1.4, 2.1, 2.9, 3.8, 5, 6.6, 9, 13, 20, 30, 46], ROWS_LITE = [0, 1.2, 2.4, 3.6, 4.8, 5.8, 6.6, 7.1, 7.5, 8, 9, 10, 10.5, 10.9, 11.4, 12.2, 13.1, 14], ROWS_FULL = Array.from({ length: ROWS + 1 }, (_, i) => (i / ROWS) * LEG);
const gapAt = (k) => k * LEG + 9;
const stopAt = (k) => gapAt(k) - HALF - 0.95; // posisi lokomotif saat menunggu di tepi jurang
const JOY = [[1, 0.76, 0.30], [0.96, 0.42, 0.30], [0.35, 0.72, 0.86], [0.55, 0.84, 0.50], [0.76, 0.56, 0.98]];
const AIR = { petal: { kind: "petal", tints: [[0.98, 0.76, 0.82], [0.99, 0.88, 0.90], [0.93, 0.62, 0.72]], size: 0.045, rate: 5 }, mote: { kind: "mote", tints: [[1, 0.95, 0.78]], size: 0.022, rate: 7, alpha: 0.7 }, firefly: { kind: "mote", tints: [[0.86, 1, 0.45]], size: 0.075, rate: 7, glow: 1 }, snow: { kind: "mote", tints: [[1, 1, 1]], size: 0.038, rate: 26, alpha: 0.95, fall: 1.1 } };

export function createRide(g, kit, { level = 0, seed = 1, gaps = true, lanes = false, boss = 0, detail = 1, onEvent = () => {} } = {}) {
  const { lite } = kit, cols_ = lite ? COLS_LITE : COLS, rows_ = lite ? ROWS_LITE : ROWS_FULL, last = rows_.length - 1, AHEAD = lite ? 4 : 5;
  const scene = kit.scene(true), still = kit.scene(), air = g.sprites(), particles = createParticles(scene, air), train = createTrain(scene), biome = BIOMES[level], tall = [1.0, 0.9, 0.55, 1.25, 0.5, 2.0, 2.3][level];
  const tone = { ground: biome.ground.map(hex), high: hex(biome.high), sand: hex(biome.sand), water: hex(biome.water), bed: lerp3(hex(biome.sand), [0.52, 0.48, 0.44], 0.55) };
  const bendX = lanes ? () => 0 : (z) => 1.7 * Math.sin(z * 0.055 + seed) + 0.8 * Math.sin(z * 0.021 + seed * 2);
  const flat = lanes ? LANE + 0.9 : 0.80;
  function height(x, z) {
    const off = Math.abs(x - bendX(z)), n = fbm(x * 0.13 + seed * 9, seed, z * 0.13);
    let h = mix(0, n * 1.35 * (0.55 + tall * 0.45) + 0.16 + smooth(6, 24, off) * (0.5 + tall * (1.5 + n * 1.9)), smooth(flat, flat + 3.1, off));
    if (gaps) { const k = Math.round((z - 9) / LEG), d = Math.abs(z - gapAt(k) + noise(x * 0.42, k, 3) * 0.5 * smooth(0.9, 3.2, off)); h -= smooth(HALF + 0.16, HALF - 0.85, d) * (2.9 + Math.max(0, h)); }
    return h;
  }
  /* Warna tanah: padang yang bergradasi, tebing di lereng curam, kerikil di bawah rel, pasir di tepi air. Mengembalikan [r, g, b, keRumputan]. */
  function paint(x, z, h, steep) {
    const a = noise(x * 0.33, seed, z * 0.33) * 0.5 + 0.5, b = noise(x * 1.1 + 7, seed, z * 1.1) * 0.5 + 0.5; let c = lerp3(lerp3(tone.ground[0], tone.ground[1], smooth(0.25, 0.75, a)), tone.ground[2], smooth(0.55, 0.9, b) * 0.6), grass = 1;
    const off = lanes ? Math.min(...[-LANE, 0, LANE].map((l) => Math.abs(x - l))) : Math.abs(x - bendX(z)), rock = Math.max(smooth(0.55, 0.95, steep), smooth(-0.22, -0.55, h)), bed = smooth(0.62, 0.42, off + (b - 0.5) * 0.2);
    c = lerp3(c, tone.high, rock); c = lerp3(c, tone.sand, smooth(-1.15, -1.7, h) * 0.8); c = lerp3(c, tone.bed, bed); grass = (1 - rock) * (1 - bed); return [c[0], c[1], c[2], grass];
  }
  const chunks = new Map(), plankSets = new Map(), gates = [], coins = [], waiting = [];
  let window_ = null, finish = null;
  function chunk(k) {
    if (chunks.has(k)) return chunks.get(k);
    const z0 = k * LEG, random = rng(k * 7 + seed * 101 + 3), props = [], cols = cols_.length, grid = [], data = new Float32Array((last + 1) * cols * 11), index = new Uint32Array(last * (cols - 1) * 6);
    for (let r = -1; r <= last + 1; r += 1) { const z = r < 0 ? rows_[last - 1] - LEG : r > last ? LEG + rows_[1] : rows_[r], line = []; for (const c of cols_) { const x = c + bendX(z0 + z) * smooth(28, 9, Math.abs(c)); line.push([x, height(x, z0 + z), z]); } grid.push(line); }
    let o = 0, q = 0;
    for (let r = 0; r <= last; r += 1) for (let c = 0; c < cols; c += 1) {
      const p = grid[r + 1][c], l = grid[r + 1][Math.max(0, c - 1)], e = grid[r + 1][Math.min(cols - 1, c + 1)], a = grid[r][c], b = grid[r + 2][c], gx = (e[1] - l[1]) / (e[0] - l[0]), gz = (b[1] - a[1]) / (b[2] - a[2]), n = norm([-gx, 1, -gz]), col = paint(p[0], z0 + p[2], p[1], Math.hypot(gx, gz));
      data.set([p[0], p[1], p[2], col[0], col[1], col[2], 8, col[3], n[0], n[1], n[2]], o); o += 11;
      if (r < last && c < cols - 1) { const i = r * cols + c; index.set((r + c) % 2 ? [i, i + cols, i + 1, i + 1, i + cols, i + cols + 1] : [i, i + cols, i + cols + 1, i, i + cols + 1, i + 1], q); q += 6; }
    }
    const tracks = lanes ? [-LANE, 0, LANE] : [0], open = (z) => gaps && Math.abs(z - gapAt(k)) < HALF, along = (z) => qBasis([0, 1, 0], [bendX(z + 0.05) - bendX(z - 0.05), 0, 0.1]);
    for (const lane of tracks) { const part = lite ? 0.7 : 0.5, beams = lite ? 32 : 48; for (let i = 0; i < LEG / part - 0.01; i += 1) { const z = z0 + (i + 0.5) * part; if (open(z)) continue; const rot = along(z); for (const s of [-0.17, 0.17]) props.push(["rail", [bendX(z) + lane + s, 0, z], rot, [1, 1, part * 1.01], 0, 0]); } for (let i = 0; i < beams; i += 1) { const z = z0 + i * (LEG / beams); if (!open(z)) props.push(["sleeper", [bendX(z) + lane, 0, z], along(z), 1, 0, 0]); } }
    if (gaps) for (const s of [-1, 1]) for (const e of [-1, 1]) { const z = gapAt(k) + e * (HALF + 0.14); props.push(["post", [bendX(z) + s * 0.66, 0, z], [0, 0, 0, 1], 0.85, 0, 1]); }
    // Ruang kamera saat menunggu di tepi jurang harus kosong.
    const blocks = (x, z, big) => { const d = x - bendX(z); if (!big || lanes) return false; if (!gaps) return d > 0 && d < 7; if (d > 0.6 && d < 4.4) return true; return d > 0 && d < 7 && z > stopAt(k) - 6.5 && z < stopAt(k) + 3.5 || d > -1.7 && d < 4.4 && z > gapAt(k) - 2 && z < gapAt(k) + 3; };
    const taken = [], plant = (kinds, near, far, size) => { const z = z0 + random() * LEG, side = random() < 0.5 ? -1 : 1, x = bendX(z) + side * (near + random() ** 1.5 * (far - near)); if (gaps && Math.abs(z - gapAt(k)) < HALF + 0.75) return; if (blocks(x, z, size > 1.1) || size > 1.1 && taken.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2])) return; const h = height(x, z); if (h < -0.2) return; if (size > 1.1) taken.push([x, z, 0.85]); props.push([kinds[Math.floor(random() * kinds.length)], [x, h - 0.05, z], qAxis([0, 1, 0], random() * 6.28), size * (0.8 + random() * 0.6), random(), 1]); };
    const wide = lanes ? 1.8 : 0;
    for (let i = 0; i < 4; i += 1) { const z = z0 + random() * LEG, side = random() < 0.5 ? -1 : 1, x = bendX(z) + side * (2.7 + wide + random() * 7); if (gaps && Math.abs(z - gapAt(k)) < HALF + 1 || blocks(x, z, true) || taken.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.9)) continue; taken.push([x, z, 1.5]); props.push([biome.homes[Math.floor(random() * biome.homes.length)], [x, Math.max(height(x, z), -0.1) - 0.06, z], qAxis([0, 1, 0], (side > 0 ? -1.57 : 1.57) + (random() - 0.5) * 0.7), 1.35, random(), 1]); }
    for (let i = 0; i < (lite ? 15 : 24); i += 1) plant(biome.trees, 1.8 + wide, 17, 1.35);
    for (let i = 0; i < (lite ? 11 : 22); i += 1) plant(biome.small, 1.05 + wide, 8, 1);
    if (biome.beast && random() < 0.7) { const side = random() < 0.5 ? -1 : 1, z = z0 + 1.5 + random() * 3; for (let i = 0; i < 4; i += 1) { const zz = z + i * 1.05, x = bendX(zz) + side * (1.55 + wide), s = [bendX(zz + 0.1) - bendX(zz - 0.1), 0, 0.2]; props.push(["fence", [x, height(x, zz), zz], qBasis([0, 1, 0], s), 1, 0, 1]); } for (let i = 0; i < 3; i += 1) { const zz = z + random() * 3.4, x = bendX(zz) + side * (2.1 + wide + random() * 1.6); if (!taken.some((p) => Math.hypot(p[0] - x, p[1] - zz) < p[2])) props.push([biome.beast, [x, height(x, zz) - 0.01, zz], qAxis([0, 1, 0], random() * 6.28), 1.15, random(), 1]); } }
    // Tiang telegraf memberi irama saat kereta melaju.
    const pole = (z) => { const x = bendX(z) - 2.15 - wide * 1.2; return [x, height(x, z), z]; };
    for (const z of [z0 + 5, z0 + 12]) { const a = pole(z), b = pole(z + 7), way = sub(b, a); props.push(["pole", a, [0, 0, 0, 1], 1, 0, 1]); for (const [x, y] of [[-0.27, 2.04], [0.27, 2.04], [-0.14, 2.27], [0.14, 2.27]]) props.push(["wire", add(add(a, way, 0.5), [x, y, 0]), qBasis([0, 1, 0], way), [1, 1, len(way)], 0, 1]); }
    if (gaps) props.push(["signal", [bendX(gapAt(k) + 2.9) - 1.05, 0, gapAt(k) + 2.9], [0, 1, 0, 0], 0.95, 0, 1]);
    if (((k % 6) + 6) % 6 === 4) { const z = z0 + 2, x = bendX(z) - 7.2, y = height(x, z) - 0.1; props.push([biome.mark, [x, y, z], qAxis([0, 1, 0], biome.mark === "torii" ? 0.5 : 2.6), 1.9, 0, 1]); if (biome.mark === "windmill") props.push(["blades", add([x, y + 1.5 * 1.9, z], qRot(qAxis([0, 1, 0], 2.6), [0, 0, 0.6 * 1.9])), qAxis([0, 1, 0], 2.6), 1.9, 0, 1]); }
    const mesh = g.mesh(shapeData(data, index)), item = { shapes: [mesh], ground: g.batch(mesh, 1, { shadow: false, dynamic: false }).add([0, 0, z0], [0, 0, 0, 1], 1, null, 0), props, water: null, grass: null };
    if (gaps) { // Sungai di dasar jurang; kedalamannya dipakai untuk buih di tepi.
      const zs = Array.from({ length: 13 }, (_, i) => gapAt(k) - z0 - 3 + i * 0.5), wet = new Float32Array(zs.length * cols * 11), order = []; let w = 0; zs.forEach((z, r) => cols_.forEach((c, i) => { const x = c + bendX(z0 + z) * smooth(28, 9, Math.abs(c)); wet.set([x, SEA, z, ...tone.water, 4, clamp((SEA - height(x, z0 + z)) / 1.15), 0, 1, 0], w); w += 11; if (r < zs.length - 1 && i < cols - 1) { const a = r * cols + i; order.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); } }));
      const shape = g.mesh(shapeData(wet, Uint32Array.from(order))); item.shapes.push(shape); item.water = g.batch(shape, 1, { shadow: false, dynamic: false }).add([0, 0, z0], [0, 0, 0, 1], 1, null, 0);
    }
    const want = Math.round((level === 6 ? 130 : level === 5 ? 260 : level === 2 ? 420 : 1500) * detail);
    if (want) { item.grass = g.batch(kit.shape("tuft"), want, { shadow: false, dynamic: false, thin: true }); for (let i = 0; i < want; i += 1) { const z = z0 + random() * LEG, side = random() < 0.5 ? -1 : 1, x = bendX(z) + side * (0.52 + (lanes ? (random() < 0.4 ? 0.1 : 1.85) : 0) + random() ** 1.7 * 7.5); const h = height(x, z); if (h < -0.15) continue; const e = 0.2, slope = Math.hypot(height(x + e, z) - h, height(x, z + e) - h) / e; if (slope > 0.8) continue; const c = paint(x, z, h, slope); if (c[3] < 0.55) continue; item.grass.add([x, h - 0.01, z], qAxis([0, 1, 0], random() * 6.28), (0.75 + random() * 0.75) * mix(1, 0.75, smooth(1.4, 0.6, Math.abs(x - bendX(z)))), [c[0], c[1], c[2], 1], 0, random(), 1); } }
    chunks.set(k, item); return item;
  }
  const release = (item) => { item.ground.free(); item.water?.free(); item.grass?.free(); item.shapes.forEach((shape) => g.freeMesh(shape)); };

  const run = { z: stopAt(0) - 9, x: 0, v: 0, to: stopAt(0), max: 9, front: stopAt(0) - 6, frontTo: stopAt(0) - 1, leg: 0, combo: 0, mood: "happy", moodUntil: 0, hop: 0, shake: 0, gloom: 0, aurora: 0, auroraTo: 0, flight: null, pendingCross: null, lane: 0, laneTo: 0, look: 0, boost: 0, boostTo: 0, bank: 0, flash: 0, stop: 0, punch: 0 };
  const hush = boss ? { hp: boss, full: boss, pos: [0, 2.6, gapAt(0) + 4.5], hit: 0, bite: 0, dead: 0, phase: 1, size: spring(1), stretch: spring(0), slots: [..."AKSRITNE"].map((c, i) => g.label(c, 120 + i)) } : null;
  const cam = { eye: [3.4, 2.7, run.z - 6], at: [0, 0.8, run.z + 3], fov: 0.86, settle: 0, orbit: 0 };
  const clouds = Array.from({ length: lite ? 6 : 11 }, (_, i) => { const random = rng(i + 77), side = i % 2 ? 1 : -1; return { x: side * (7 + random() * 26), y: 6.6 + random() * 5.5, z: random() * 90, size: 1.5 + random() * 1.9, seed: i }; });
  const slide = spring(0);
  if (lanes || !gaps) { run.front = run.z + 14; run.to = 1e9; run.max = lanes ? 7 : 2.4; }

  const flyY = (z) => { const f = run.flight; if (!f || z <= f.from || z >= f.to) return 0; const k = (z - f.from) / (f.to - f.from); return Math.sin(Math.PI * k) ** 1.5 * f.high; };
  const cars = [0.1, -0.96, -1.9, -3.02];
  const sag = (z) => { let y = 0; for (const set of plankSets.values()) if (set.laid) { const d = Math.abs(z - set.z); if (d < HALF) { const k = 1 - (d / HALF) ** 2, load = cars.reduce((s, c) => s + Math.exp(-(((z - run.z - c) / 0.75) ** 2)), 0); y = Math.min(y, -k * ((set.ok ? 0.035 : 0.24) + Math.min(1, load) * (set.ok ? 0.05 : 0.08))); } } return y; };
  function pose(back) {
    const z = run.z + back, at = (q) => [bendX(q) + run.x + (lanes ? Math.max(0, -back) * run.bank * 0.35 : 0), flyY(q) + sag(q), q], p = at(z), f = norm(sub(at(z + 0.25), at(z - 0.25))), fl = run.flight, curve = (bendX(z + 0.6) - 2 * bendX(z) + bendX(z - 0.6)) * 2.2 * clamp(run.v / 12);
    let rot = qBasis([run.bank + curve, 1, 0], f); if (fl && z > fl.from && z < fl.to) { const k = smooth(fl.from + 1.2, fl.to - 1.6, z); rot = qMul(rot, qAxis([0, 0, 1], fl.spin ? k * Math.PI * 2 : Math.sin(k * Math.PI * 2) * 0.22)); }
    return { pos: p, rot, bank: run.bank * 0.6 };
  }
  function restock() {
    const k = Math.floor(run.z / LEG), key = `${k}|${finish}`; if (key === window_) { if (!chunks.has(k + AHEAD + 1)) chunk(k + AHEAD + 1); return; } window_ = key;
    for (const [id, item] of chunks) if (id < k - 1 || id > k + AHEAD + 2) { release(item); chunks.delete(id); }
    for (const id of plankSets.keys()) if (id < k - 2) plankSets.delete(id);
    still.clear(still.names()); const thin = { ...(detail < 0.6 ? { sheep: 1, fence: 1, pole: 1, post: 1, signal: 1, bush: 1, rock: 1 } : {}), sleeper: 1, grass: 1, rail: 1, wire: 1, flowers: 1, flowers2: 1 };
    for (let i = k - 1; i <= k + AHEAD; i += 1) { const item = chunk(i), far = i > k + 2; if (item.grass) item.grass.visible = i <= k + 2; for (const [kind, pos, rot, size, phase, pop] of item.props) { if (finish && (kind === "wire" || kind === "pole") && pos[2] > finish - 9) continue; if (finish && Math.abs(pos[2] - finish) < 3 && Math.abs(pos[0] - bendX(pos[2])) < 3.4 && kind !== "sleeper" && kind !== "rail") continue; if (far && (kind === "flowers" || kind === "flowers2")) continue; const name = ((lite ? i > k + 1 : far || i > k + 1 || detail < 0.6) && FAR.has(kind) ? `${kind}_far` : kind) + (i > k + 1 || i < k ? "@" : ""); still.get(name, { shadow: !thin[kind] && !name.endsWith("@") }).add(pos, rot, size, null, 0, phase, pop); } }
    if (finish) still.get("station").add([bendX(finish), 0, finish], [0, 0, 0, 1], 1.4, null, 0);
  }
  /* Papan jembatan. Kata pertama ada di ujung jauh, jadi di layar kalimatnya terbaca dari atas ke bawah. */
  function lay(text, ok, from) {
    const k = run.leg, words = text.replace(/[“”"]/g, "").split(/\s+/).filter(Boolean), one = words.length === 1 && words[0].length <= 14, parts = one ? [...words[0]] : [];
    if (!one) { const size = Math.ceil(words.length / 11); for (let i = 0; i < words.length; i += size) parts.push(words.slice(i, i + size).join(" ")); }
    while (parts.length < 3) if (parts.length === 2) parts.push(""); else parts.unshift("");
    const n = parts.length, long = (HALF * 2 + 0.1) / n, start = gapAt(k) - HALF - 0.05;
    plankSets.set(k, { z: gapAt(k), ok, laid: false, rope: 0, planks: parts.map((part, i) => { const z = start + long * (n - 1 - i + 0.5); return { slot: g.label(part || " "), long, to: [bendX(z), 0.075, z], from: add(from, [(Math.random() - 0.5) * 3, Math.random() * 0.6, 0]), delay: i * Math.min(0.085, 0.65 / n), age: 0, spin: [(Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 7], fall: !ok && i % 3 === 1, drop: spring(0), done: false }; }) });
    run.pendingCross = k;
  }
  function cheer(seconds, mood) { run.mood = mood; run.moodUntil = seconds; }
  const place = (extra = 0) => [bendX(run.z + extra) + run.x, flyY(run.z + extra), run.z + extra];
  const chimney = () => { const p = pose(0.43); return add(p.pos, qRot(p.rot, [0, 0.90, 0])); };

  return {
    kind: "ride", run, hush,
    // Jawaban dari layar soal: jadikan jembatan, lalu berangkat.
    answer(ok, text, { combo = 0 } = {}) {
      if (run.pendingCross !== null) this.hurry();
      lay(text, ok, add(add(cam.eye, norm(sub(cam.at, cam.eye)), 3.4), [0, -2.6, 0])); run.combo = combo; train.kick(ok ? 1 : 0.5);
      if (ok) { run.frontTo = gapAt(run.leg + 1) + HALF + 0.6; run.auroraTo = clamp((combo - 2) / 6); cheer(2.6, "cheer"); run.hop = 1; run.flash = 1; } else { run.auroraTo = 0; run.shake = 1; cheer(3.2, "sad"); if (hush) { hush.bite = 1; run.gloom = 1; } }
    },
    // Pemain menjawab lebih cepat dari animasinya: selesaikan jembatan tadi dan percepat kereta.
    hurry() { const set = plankSets.get(run.pendingCross); if (!set) return; set.planks.forEach((p) => { p.age = 9; }); set.laid = true; run.leg = run.pendingCross + 1; run.pendingCross = null; run.to = stopAt(run.leg); run.max = 26; },
    // Setelah soal terakhir: kereta masuk stasiun.
    arrive() { if (run.finish) return; finish = run.pendingCross !== null ? stopAt(run.pendingCross + 1) - 1.2 : run.to; run.finish = true; window_ = null; run.frontTo = finish + 60; run.auroraTo = 1; if (hush && !hush.dead) { hush.dead = 0.001; onEvent("boom"); } },
    derail() { run.gloom = 1; run.gloomHold = true; cheer(99, "sad"); if (hush) hush.eat = 1; },
    // Peluit: uap penuh, kereta melaju dengan jejak cahaya.
    boost(on = true) { run.boostTo = on ? 1 : 0; if (on) { run.flash = 1; train.kick(1.6); const p = chimney(); for (let i = 0; i < 26; i += 1) particles.spawn("smoke", p.slice(), [(Math.random() - 0.5) * 2.6, 2.4 + Math.random() * 2.6, (Math.random() - 0.5) * 2.6], { life: 1.6, size: 0.18, grow: 0.7, drag: 2.2 }); particles.burst("star", p, 18, 3.6, { life: 0.8, size: 0.14, gravity: 2, tints: JOY }); } },
    // Babak bos: makin tinggi, Hening makin gesit.
    phase(n) { if (hush && n !== hush.phase) { hush.phase = n; hush.stretch.v += 9; run.shake = Math.max(run.shake, 0.8); run.gloom = Math.max(run.gloom, 0.7); } },
    // Mode Kilat: tiga rel, gerbang bertulisan, dan huruf yang bisa dipungut.
    steer(lane) { run.laneTo = clamp(lane, -1, 1); }, get laneTo() { return run.laneTo; },
    gate(labels, ahead) { const z = run.z + ahead; gates.push({ z, slots: labels.map((text) => g.label(text)), state: 0, swing: spring(0) }); return z; },
    coins(lane, ahead, count = 3) { for (let i = 0; i < count; i += 1) coins.push({ lane, z: run.z + ahead + i * 1.15, taken: 0, turn: i * 0.5 }); },
    judge(ok, lane) { const gate = gates.find((item) => !item.state); if (gate) { gate.state = ok ? 1 : 2; gate.lane = lane; gate.swing.v = 7; } const p = place(0.8); if (ok) { run.hop = 1; run.flash = 1; cheer(0.8, "cheer"); train.kick(0.8); particles.burst("star", add(p, [0, 1, 0]), 22, 3.8, { life: 0.8, size: 0.16, gravity: 4, tints: JOY }); } else { run.shake = 1; cheer(0.9, "sad"); particles.burst("cube", add(p, [0, 1, 0]), 16, 3.2, { life: 0.9, size: 0.12, gravity: 8, tint: [0.5, 0.35, 0.24, 1] }); } },
    speed(v) { run.max = v; },
    update(dt, t, calm) {
      restock(); this.calm = calm;
      // Jeda sekejap saat pukulan besar; guncangan dan zoom tetap berjalan dengan waktu nyata.
      const real = dt; if (run.stop > 0) { run.stop -= real; if (!calm) dt *= 0.06; } run.shake = Math.max(0, run.shake - real * 1.7); run.punch = damp(run.punch, 0, 9, real);
      scene.clear(["plank", "board", "gate", "rope", "star"]);
      for (const [k, set] of plankSets) {
        let landed = 0;
        for (const p of set.planks) {
          p.age += dt; const a = clamp((p.age - p.delay) / (calm ? 0.05 : 0.58)), e = 1 - (1 - a) ** 3;
          let pos = add(mul(p.from, 1 - e), p.to, e), rot = euler(p.spin[0] * (1 - e), p.spin[1] * (1 - e), p.spin[2] * (1 - e)); pos[1] += Math.sin(a * Math.PI) * 1.7 * (1 - a * 0.35);
          if (a >= 1) { landed += 1; if (!p.done) { p.done = true; p.drop.v = -2.6; onEvent(set.ok ? "plank" : "thud", landed); if (!calm) { particles.burst("cube", p.to, 2, 1.3, { life: 0.5, size: 0.045, gravity: 6, tint: [0.80, 0.64, 0.44, 1] }); if (set.ok) particles.spawn("star", add(p.to, [0.3, 0.1, 0]), [0.5, 1, 0], { life: 0.45, size: 0.10 }); } } p.settle = (p.settle || 0) + dt; pos[1] += sag(p.to[2]) + p.drop.to(0, 520, 17, dt); rot = euler(0, 0, p.drop.x * 1.4); if (p.fall && p.settle > 0.25) { const f = p.settle - 0.25; pos[1] -= f * f * 7; rot = euler(f * 3, 0, f * 2); } else if (!set.ok) rot = euler(0, 0, Math.sin(p.to[2] * 9) * 0.12); }
          if (a > 0 && pos[1] > -5) scene.get("plank").add(pos, rot, [1.16, 1.25, p.long * 0.965], set.ok ? [0.93, 0.76, 0.50, 1] : [0.78, 0.44, 0.36, 1], -1, p.slot, 0, set.ok ? 0.16 * Math.exp(-(p.settle || 0) * 2.4) : 0);
        }
        if (set.laid && set.ok) { set.rope = Math.min(1, set.rope + dt * 3.4); const mid = set.z, grow = 1 - (1 - set.rope) ** 3, rot = qBasis([0, 1, 0], [bendX(mid + 1) - bendX(mid - 1), 0, 2]); for (const s of [-1, 1]) scene.get("rope").add([bendX(mid) + s * 0.66, sag(mid) * 0.7, mid], rot, [1, grow, (HALF + 0.14) * grow]); }
        if (landed === set.planks.length && !set.laid) {
          set.laid = true; run.leg = k + 1; run.pendingCross = null; run.to = run.finish ? finish : stopAt(k + 1); run.max = calm ? 60 : set.ok ? 11.5 + Math.min(run.combo, 8) * 0.9 + run.boost * 6 : 6.5;
          if (set.ok && run.combo && run.combo % 5 === 0 && !calm && !run.finish) { run.flight = { from: gapAt(k) - 2.4, to: gapAt(k) + LEG - 7.4, high: 3.8, spin: run.combo % 10 === 0 }; onEvent("fly"); }
          if (set.ok && hush && !run.finish) { hush.hit = 1; hush.stretch.v -= 8; hush.hp = Math.max(1, hush.hp - 1); for (let i = 0; i < 16; i += 1) particles.spawn("star", add(set.planks[i % set.planks.length].to, [0, 0.4, 0]), mul(norm(sub(hush.pos, set.planks[i % set.planks.length].to)), 9 + i * 0.4), { life: 0.6, size: 0.2, drag: 0.1, tint: JOY[i % 5] }); onEvent("hit"); run.stop = 0.09; run.punch = 0.10; run.shake = Math.max(run.shake, 0.55); }
        }
      }
      if (run.flight && run.z - 3.9 > run.flight.to) run.flight = null;
      /* Gerak kereta: tarikan halus di awal, melambat pelan menjelang berhenti */
      const left = run.to - run.z, want = Math.sign(left) * Math.min(run.max, Math.sqrt(Math.abs(left) * 13), Math.abs(left) * 2.9); run.v = damp(run.v, want, left > 0 && run.v < want ? 2.3 : 9, dt); if (Math.abs(left) < 0.004 || calm && gaps) { run.z = gaps ? run.to : run.z; run.v = gaps ? 0 : run.v; } if (gaps || !calm || lanes) run.z += run.v * dt; onEvent("speed", run.flight ? 1 : Math.abs(run.v) / run.max);
      const before = run.x; run.x = slide.to(-run.laneTo * LANE, 95, 15, dt); run.bank = damp(run.bank, clamp(((run.x - before) / Math.max(dt, 0.001)) * -0.035, -0.32, 0.32), 14, dt);
      if (!gaps) run.frontTo = run.z + (lanes ? 60 : 44);
      run.front = damp(run.front, Math.max(run.frontTo, run.z + 0.8), run.frontTo - run.front > 3 ? 1.55 : 3, dt); run.boost = damp(run.boost, run.boostTo, 3, dt); run.flash = Math.max(0, run.flash - dt * 1.8);
      run.moodUntil -= dt; if (run.moodUntil < 0) run.mood = "happy"; run.hop = Math.max(0, run.hop - dt * 1.15); run.gloom = damp(run.gloom, run.gloomHold ? 1 : hush && hush.phase > 1 && !hush.dead ? 0.10 * hush.phase : 0, 1.5, dt); run.aurora = damp(run.aurora, Math.max(run.auroraTo, run.boost), 1.2, dt);
      const moving = Math.min(1, Math.abs(run.v) / 6); run.look = damp(run.look, run.finish && moving < 0.2 ? -0.75 : moving > 0.15 || run.pendingCross !== null ? 0 : 2.35, 3.4, dt); const leap = run.hop > 0 ? Math.abs(Math.sin(run.hop * Math.PI * 2)) * 0.30 * Math.min(1, run.hop * 2) : 0;
      train.draw(pose, t, dt, { roll: run.z / 0.105, speed: run.v, mood: run.finish && !run.gloomHold ? "cheer" : run.mood, turn: run.look, hop: leap, boost: run.boost });
      if (!calm) {
        const stack = chimney(), puff = 3.2 + moving * 15 + run.boost * 10; if (Math.random() < dt * puff) particles.spawn("smoke", stack, [(Math.random() - 0.5) * 0.35, 1.0 + Math.random() * 0.5 + moving * 0.5, run.v * 0.42], { life: lanes ? 1.0 : 2.1, size: 0.09, grow: lanes ? 0.30 : 0.46, drag: 1.1, alpha: 0.75, tint: run.combo >= 5 || run.boost > 0.4 ? lerp3(JOY[Math.floor(t * 5) % 5], [1, 1, 1], 0.35) : null });
        if (run.v < -0.1 || run.z > run.to - 1.4 && run.v > 0.7) for (const s of [-1, 1]) if (Math.random() < dt * 24) particles.spawn("smoke", add(pose(0.36).pos, [s * 0.28, 0.22, 0]), [s * (1.4 + Math.random()), 0.25, run.v * 0.5], { life: 0.7, size: 0.06, grow: 0.5, drag: 2.4, alpha: 0.55 });
        if ((run.combo >= 3 || run.boost > 0.3) && moving > 0.4 && Math.random() < dt * 46) { const tail = pose(-3.6); particles.spawn("star", add(tail.pos, [(Math.random() - 0.5) * 0.5, 0.35, 0]), [(Math.random() - 0.5) * 1.2, 0.6 + Math.random(), run.v * 0.1], { life: 0.9, size: 0.11, tint: JOY[Math.floor(Math.random() * 5)] }); }
        if (run.finish && run.front > finish && Math.random() < dt * 4.5) particles.burst("star", [bendX(finish) + (Math.random() - 0.5) * 9, 3.6 + Math.random() * 2.6, finish + 2 + Math.random() * 5], 24, 3.4, { life: 1.3, size: 0.15, gravity: 2.2, tints: [JOY[Math.floor(Math.random() * 5)], [1, 0.95, 0.8]] });
        if (run.finish && run.front > finish && Math.random() < dt * 34) particles.spawn("petal", [bendX(run.z) + (Math.random() - 0.5) * 8, 4.4, run.z + Math.random() * 6 - 1], [0, -0.9, 0], { life: 4, size: 0.055, drag: 0.1, flutter: 1.6, tint: JOY[Math.floor(Math.random() * 5)] });
        const w = AIR[biome.air]; if (w && Math.random() < dt * w.rate) particles.spawn(w.kind, [run.x + bendX(run.z) + (Math.random() - 0.5) * 15, w.glow ? 0.3 + Math.random() * 1.8 : 0.8 + Math.random() * 3.6, run.z - 2 + Math.random() * 15], [w.fall ? -0.3 : -0.55, w.glow ? 0.06 : -(w.fall || 0.35), 0.2], { life: 5, size: w.size, drag: 0.02, flutter: 0.6, glow: w.glow || 0, alpha: w.alpha ?? 1, tint: w.tints[Math.floor(Math.random() * w.tints.length)] });
      }
      /* Gerbang dan huruf mode Kilat */
      for (const item of gates) { if (item.z < run.z - 8) continue; const kick = item.swing.to(0, 90, 6, dt); item.slots.forEach((slot, i) => { const lane = i - 1, hit = item.state && lane === item.lane, x = -lane * LANE, up = hit ? smooth(0, 1, (run.z - item.z) * 0.8) * 2.2 : 0, tint = item.state === 1 && hit ? [0.50, 0.80, 0.52, 1] : item.state === 2 && hit ? [0.86, 0.38, 0.30, 1] : [0.96, 0.84, 0.62, 1]; scene.get("gate").add([x, 0, item.z], [0, 0, 0, 1], [0.96, 1.15, 1]); scene.get("board").add([x, 1.98 + up, item.z], euler(up * 2 + (hit ? kick * 0.3 : Math.sin(t * 1.6 + i) * 0.03), 0, 0), [1.6, 0.74, 1], tint, -1, slot, 0, 0.05); }); }
      while (gates.length && gates[0].z < run.z - 8) gates.shift();
      for (const c of coins) { if (!c.taken && Math.abs(c.z - run.z - 0.4) < 0.5 && Math.abs(run.x + c.lane * LANE) < 0.7) { c.taken = 0.001; onEvent("coin"); if (!calm) particles.burst("star", [-c.lane * LANE, 0.9, c.z], 9, 2.4, { life: 0.5, size: 0.12, gravity: 1 }); } if (c.taken) { c.taken += dt; continue; } if (c.z > run.z - 3 && c.z < run.z + 45) scene.get("star").add([-c.lane * LANE, 0.72 + Math.sin(t * 3 + c.turn * 3) * 0.08, c.z], qAxis([0, 1, 0], t * 2.6 + c.turn), 0.52, null, -1, 0, 0, 0.18); }
      while (coins.length && (coins[0].taken || coins[0].z < run.z - 3)) coins.shift();
      /* Hening */
      scene.clear(["hush", "husheye", "mouth", "bird", "balloon"]);
      if (hush) {
        hush.hit = Math.max(0, hush.hit - dt * 1.3); hush.bite = Math.max(0, hush.bite - dt * 0.75); if (hush.dead) hush.dead += dt; if (hush.eat) hush.eat = Math.min(3, hush.eat + dt);
        if (hush.bite > 0 && hush.bite < 0.55 && !hush.bitten) { hush.bitten = true; onEvent("bite"); run.stop = 0.12; run.punch = -0.12; run.shake = 1; } if (hush.bite === 0) hush.bitten = false;
        const lunge = Math.sin(clamp(hush.bite) * Math.PI) ** 1.4, rate = 0.8 + hush.phase * 0.35, goal = Math.max(run.to + HALF + 6.4, run.z + 6), home = [bendX(goal) + Math.sin(t * 0.7 * rate) * (0.6 + hush.phase * 0.3), 1.62 + Math.sin(t * 1.3 * rate) * 0.24, mix(goal, run.z + 2.4, Math.max(lunge, hush.eat ? 0.7 : 0))];
        hush.pos = hush.pos.map((v, i) => damp(v, home[i], hush.hit ? 1.5 : 4, dt)); hush.pos[2] += hush.hit * dt * 9;
        const goalSize = 0.8 + 0.6 * (hush.hp / hush.full) + lunge * 0.7 + (hush.eat || 0) * 0.5, size = hush.size.to(goalSize, 120, 10, dt) * (hush.dead ? Math.max(0, 1.3 - hush.dead * 1.6) : 1), stretch = hush.stretch.to(0, 160, 9, dt), body = [size * (1 - stretch * 0.35), size * (1 + stretch * 0.6 + Math.sin(t * 2.1) * 0.03), size * (1 - stretch * 0.35)], face = Math.atan2(cam.eye[0] - hush.pos[0], cam.eye[2] - hush.pos[2]) * 0.55 + Math.PI * (cam.eye[2] < hush.pos[2] ? (cam.eye[0] > hush.pos[0] ? 0.45 : -0.45) : 0), rot = qMul(qAxis([0, 1, 0], face), euler(0.16 - lunge * 0.2, 0, Math.sin(t * 0.9) * 0.10));
        if (size > 0.02) {
          scene.get("hush").add(hush.pos, rot, body, null, -1, 0, 0, hush.hit); const part = (name, p, s) => scene.get(name).add(add(hush.pos, qRot(rot, [p[0] * body[0], p[1] * body[1], p[2] * body[2]])), rot, s);
          const blink = Math.sin(t * 1.1) > 0.985 ? 0.08 : 1, wide = 1 + lunge * 0.3 + hush.hit * 0.3, squint = hush.hit > 0.3 ? 0.35 : 1; for (const s of [-1, 1]) part("husheye", [s * 0.34, 0.24, 0.88], [size * wide, size * blink * wide * squint, size]); part("mouth", [0, -0.32, 0.90], [size * (0.85 + lunge * 0.9), size * (0.42 + lunge * 0.85 + Math.abs(Math.sin(t * 2)) * 0.2), size]);
          // Huruf-huruf curian mengitari tubuhnya.
          hush.slots.forEach((slot, i) => { const a = t * (0.7 + hush.phase * 0.15) + i * 0.785, r = size * (1.45 + Math.sin(t * 1.4 + i) * 0.12), y = Math.sin(a * 1.0 + i) * 0.45 * size; if (i < 3 + hush.phase * 2) scene.get("board").add(add(hush.pos, [Math.cos(a) * r, y, Math.sin(a) * r]), euler(Math.sin(t + i) * 0.4, t * 0.9 + i, Math.sin(t * 0.8 + i) * 0.5), [0.42, 0.42, 0.9], [0.93, 0.84, 0.70, 1], -1, slot); });
          if (!calm && Math.random() < dt * 14) particles.spawn("smoke", add(hush.pos, [(Math.random() - 0.5) * 1.6 * size, -0.75 * size, (Math.random() - 0.5) * size]), [0, -0.5, 0], { life: 1.3, size: 0.16 * size, grow: 0.25, alpha: 0.75, tint: [0.30, 0.20, 0.42] }); if (!calm && Math.random() < dt * 8) particles.spawn("mote", add(hush.pos, [(Math.random() - 0.5) * 3 * size, (Math.random() - 0.5) * 2 * size, 0.4]), [0, 0.5, 0], { life: 1.4, size: 0.10, glow: 1, tint: [0.72, 0.42, 1] });
        }
        if (hush.dead && hush.dead < 0.8 && !calm) { particles.burst("star", hush.pos, 8, 7, { life: 1.4, size: 0.22, gravity: 3, tints: JOY }); particles.burst("smoke", hush.pos, 2, 4, { life: 1.2, size: 0.4, grow: 1, tint: [0.45, 0.32, 0.62] }); }
      }
      for (let i = 0; i < 7; i += 1) { const a = t * 0.35 + i * 0.22, flap = Math.sin(t * 9 + i) * smooth(-0.3, 0.4, Math.sin(t * 0.8 + i)); scene.get("bird", { shadow: false }).add([bendX(run.z) + Math.sin(a) * 8, 4.6 + (i % 3) * 0.35, run.z + 12 + Math.cos(a) * 6], qAxis([0, 1, 0], a + 1.57), [1.2, 1 + flap * 2.4, 1.2]); }
      scene.get("balloon", { shadow: false }).add([bendX(run.z) - 8, 4.4 + Math.sin(t * 0.4) * 0.4, run.z + 20], qMul(qAxis([0, 1, 0], t * 0.1), euler(0, 0, Math.sin(t * 0.6) * 0.04)), 1.5);
      particles.update(dt);
      for (const c of clouds) { const z = ((((c.z + t * 0.25 - run.z) % 90) + 90) % 90) + run.z - 6; drawCloud(air, [c.x + bendX(run.z) * 0.6, c.y, z], c.size * smooth(-6, 4, z - run.z), c.seed, undefined, 0.88 * smooth(84, 66, z - run.z), [1, 0.99, 0.97], Math.sin(t * 0.05 + c.seed) * 0.2); }
      if (gaps && !calm) for (let i = lite ? 1 : 0; i < (lite ? 2 : 3); i += 1) { const k = run.leg + i - 1, z = gapAt(k); for (let j = -2; j <= 2; j += 1) air.add([bendX(z) + j * 2.6 + Math.sin(t * 0.3 + j + k) * 0.6, SEA + 0.25, z + Math.sin(t * 0.2 + j * 2) * 0.3], 0.9, [0.94, 0.98, 1], 0.16 * smooth(run.front + 2, run.front - 2, z), 0, j + t * 0.05, 0.3 + j * 0.17, 1); }
      /* Kamera: mengamati saat menunggu, mengejar saat melaju, berkeliling saat tiba */
      const me = place(), fast = smooth(0.5, 13, run.v), sky = run.flight ? smooth(0, 3, me[1]) : 0, portrait = this.portrait ? 1 : 0, side = Math.sin(t * 0.22) * (calm ? 0 : 0.35), home = run.finish && Math.abs(left) < 2 ? 1 : 0; cam.orbit = damp(cam.orbit, home, 1.1, dt); const turn = cam.orbit * (calm ? 0 : Math.sin(t * 0.18) * 0.5);
      const offset = lanes ? [0, 2.75 - run.boost * 0.3, -5.6 - portrait * 1.6] : gaps ? [mix(3.25 + side - portrait * 0.55, 1.75, fast) + sky * 3.2 + turn * 1.2 - cam.orbit * 5.9, mix(2.75, 1.95, fast) + sky * 0.6 + portrait * 0.6 + (hush ? 0.5 : 0) - cam.orbit * 1.0, mix(-2.9, -4.5, fast) - portrait * 1.5 + sky * 2 - (hush ? 1.5 : 0) + cam.orbit * (5.6 + portrait)] : [4.5 + side, 1.75, 1.3];
      const target = lanes ? [bendX(me[2]) + run.x * 0.25, 0.9, me[2] + 5.5] : gaps ? [mix(bendX(me[2] + 2.4) + (hush ? 0 : 0.1), me[0], cam.orbit), me[1] * 0.92 + (hush ? 1.25 : 0.2) * (1 - cam.orbit) + cam.orbit * 0.75, me[2] + mix(2.6 - portrait * 1.55, 3.6 - portrait * 0.6, fast) * (1 - cam.orbit) - sky * 2.4 - cam.orbit * 0.7] : [me[0], 0.8, me[2] - 0.8];
      const ideal = [lanes ? bendX(me[2]) + run.x * 0.55 : me[0] + offset[0], me[1] + offset[1], me[2] + offset[2]], floor = height(ideal[0], ideal[2]) + 0.6, rate = calm ? 99 : lanes ? 14 : 4.4; ideal[1] = Math.max(ideal[1], floor);
      cam.eye = [damp(cam.eye[0], ideal[0], rate, dt), damp(cam.eye[1], ideal[1], rate, dt), damp(cam.eye[2], ideal[2], rate + fast * 10, dt)]; cam.at = cam.at.map((v, i) => damp(v, target[i], rate + 1.6 + (i === 2 ? fast * 10 : 0), dt)); cam.fov = damp(cam.fov, 0.82 + fast * 0.22 + run.boost * 0.12 + (run.flight ? 0.12 : 0), 3, dt);
    },
    camera(portrait) { this.portrait = portrait; const k = this.calm ? 0 : run.shake * run.shake * 0.11, w = performance.now() * 0.001, s = (q) => (noise(w * 17, q, 0.5) + noise(w * 31, q, 7.5) * 0.5) * k; return { eye: add(cam.eye, [s(1), s(2), 0]), target: add(cam.at, [s(3), s(4), 0]), up: [clamp(-run.bank * 0.3, -0.1, 0.1) + s(5) * 0.3, 1, 0], fov: (cam.fov - (this.calm ? 0 : run.punch)) * (portrait ? 1.12 : 1), near: 0.15, far: 140 }; },
    env(theme) { const near = gaps ? 13 : 15; return { uPlanet: 0, uBend: 0.0030, uFront: run.front, uSun: theme.sun, uFocus: [bendX(run.z), 0, run.z], uFogNear: 18, uFogFar: 54, uBlurNear: near, uBlurFar: 44, uGloom: run.gloom, shadow: { center: [bendX(run.z + 3), 0, run.z + 3.6], radius: 11 }, sky: { uTop: theme.sky[0], uLow: theme.sky[1], uStars: theme.stars, uAurora: run.aurora * (0.35 + 0.65 * theme.night), uRadius: 1, uHorizon: 0.10, uPeaks: biome.peaks, uRidge: lerp3(hex(biome.ridge), theme.sky[0], theme.night * 0.75) } }; },
    batches: () => { const items = [...chunks.entries()].sort((a, b) => a[0] - b[0]).map(([, item]) => item); return [...scene.list(), ...still.list(), ...items.map((item) => item.grass).filter((item) => item?.visible), ...items.map((item) => item.ground), ...items.map((item) => item.water).filter(Boolean)]; },
    air: () => air,
    where: (extra, lift = 1) => add(place(extra), [0, lift, 0]),
    free() { for (const item of chunks.values()) release(item); [...still.list(), ...scene.list(), air].forEach((item) => item.free()); chunks.clear(); void waiting; },
  };
}
