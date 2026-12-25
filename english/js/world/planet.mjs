// Planet Kata: 84 stasiun di satu rel spiral. Tiap kata yang dipelajari menghidupkan satu benda.
import { add, sub, mul, dot, cross, norm, len, mix, smooth, clamp, damp, hex, fbm, noise, rng, qBasis, qAxis, qMul, qRot } from "./math.mjs";
import { sphere, builder, BIOMES } from "./models.mjs";
import { drawTrain, createParticles } from "./train.mjs";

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
  let best = 0, gap = 9;
  for (let k = -1; k <= TURNS; k += 1) { const u = clamp((lon + k * Math.PI * 2) / (TURNS * Math.PI * 2)), off = Math.abs(lat - mix(FROM, TO, u)); if (off < gap) { gap = off; best = u; } }
  return { u: best, distance: len(sub(d, dirAt(best))) * R };
}
const HILL = [1.0, 0.9, 0.5, 1.2, 0.35, 2.3, 2.6], SEA = [0.5, 0.45, -0.35, 0.55, 0.7, 0.75, 0.5];
function ground(d) {
  const near = nearest(d), s = sOf(near.u), level = clamp(s / 12, 0, 6.999), a = Math.floor(level), f = smooth(0.85, 1, level - a), b = Math.min(6, a + 1);
  const n = fbm(d[0] * 5.2 + 7, d[1] * 5.2, d[2] * 5.2), rough = mix(HILL[a], HILL[b], f), sea = mix(SEA[a], SEA[b], f);
  let h = n * 1.5 * (0.6 + rough * 0.4) + sea + Math.max(0, n) ** 2 * rough * 2.2;
  h = mix(RAIL, h, smooth(0.7, 2.7, near.distance));
  return { h, s, level: f > noise(d[0] * 30, d[1] * 30, d[2] * 30) * 0.5 + 0.5 ? b : a, distance: near.distance, n };
}
const poseAt = (s) => { const u = uOf(s), d = dirAt(u), ahead = dirAt(clamp(u + 0.0004)), back = dirAt(clamp(u - 0.0004)); return { pos: mul(d, R + RAIL), rot: qBasis(d, sub(ahead, back)), up: d }; };

export function createPlanet(g, kit) {
  const scene = kit.scene(), still = kit.scene(), particles = createParticles(scene, 90);
  /* Permukaan */
  const { points, faces } = sphere(6), info = points.map(ground), data = new Float32Array(faces.length * 21); let o = 0;
  const shades = BIOMES.map((b) => ({ ground: b.ground.map(hex), high: hex(b.high), sand: hex(b.sand) }));
  for (const f of faces) {
    const v = f.map((i) => info[i]), h = (v[0].h + v[1].h + v[2].h) / 3, one = v[0], shade = shades[one.level], p = points[f[0]];
    const pick = Math.floor((noise(p[0] * 24, p[1] * 24, p[2] * 24) * 0.5 + 0.5) * 2.99), col = h < 0.12 ? shade.sand : h > 1.9 + noise(p[0] * 9, p[1] * 9, p[2] * 9) * 0.4 ? (one.level === 5 || one.level === 6 ? shade.high : lift(shade.high)) : shade.ground[pick];
    f.forEach((i, k) => { const q = points[i], r = R + info[i].h; data[o] = q[0] * r; data[o + 1] = q[1] * r; data[o + 2] = q[2] * r; data[o + 3] = col[0]; data[o + 4] = col[1]; data[o + 5] = col[2]; data[o + 6] = 8 + v[k].s / 1000; o += 7; });
  }
  function lift(c) { return c.map((x) => Math.min(1, x * 1.05)); }
  const land = g.batch(g.mesh(data), 1, { shadow: false, dynamic: false }).add([0, 0, 0], [0, 0, 0, 1]);
  const sea = g.batch(g.mesh(water()), 1, { shadow: false, dynamic: false }).add([0, 0, 0], [0, 0, 0, 1]);
  function water() { const w = builder(); w.ball(0, 0, 0, R - 0.02, 5, (a) => hex(BIOMES[Math.min(6, Math.floor(sOf(nearest(a).u) / 12))].water), 4); return w.done(); }
  const rails = g.batch(g.mesh(railMesh()), 1, { shadow: false, dynamic: false }).add([0, 0, 0], [0, 0, 0, 1]);
  function railMesh() {
    const out = [], c = hex("#56636d"), put = (p, s) => out.push(p[0], p[1], p[2], c[0], c[1], c[2], 8 + s / 1000); let last = null;
    for (let i = 0; i <= 84 * 26; i += 1) {
      const s = i / 26, p = poseAt(s), x = qRot(p.rot, [1, 0, 0]), row = [];
      for (const side of [-0.17, 0.17]) for (const [dx, dy] of [[-0.022, 0.05], [-0.022, 0.1], [0.022, 0.1], [0.022, 0.05]]) row.push(add(add(p.pos, x, side + dx), p.up, dy));
      if (last) for (const base of [0, 4]) for (let k = 0; k < 3; k += 1) { const a = last[base + k], b = last[base + k + 1], d = row[base + k], e = row[base + k + 1]; [a, b, e, a, e, d].forEach((q) => put(q, s)); }
      last = row;
    }
    return new Float32Array(out);
  }
  /* Benda: posisi dihitung sekali, digambar hanya yang menghadap kamera */
  const props = [];
  const spot = (s, offset) => {
    const p = poseAt(s), side = qRot(p.rot, [1, 0, 0]); let k = offset;
    for (let i = 0; i < 6; i += 1) { const d = norm(add(p.pos, side, k)), at = ground(d); if (at.h > 0.16) return { d, h: at.h }; k *= 0.72; }
    const d = norm(add(p.pos, side, Math.sign(offset) * 1)); return { d, h: ground(d).h };
  };
  for (let station = 0; station < 84; station += 1) {
    const random = rng(station + 11), biome = BIOMES[Math.floor(station / 12)], level = Math.floor(station / 12);
    for (let j = 0; j < 14; j += 1) {
      const s = station + 0.04 + (j / 14) * 0.92 + random() * 0.03, home = random() < 0.24, kind = home ? biome.homes[Math.floor(random() * biome.homes.length)] : biome.trees[Math.floor(random() * biome.trees.length)];
      const near = Math.abs(s - station - 0.5) < 0.12, side = near || random() < 0.5 ? -1 : 1, { d, h } = spot(s, side * (1.0 + random() * (home ? 1.4 : 3.6)));
      props.push({ kind, station, word: j, d, pos: mul(d, R + h - 0.03), rot: qMul(qBasis(d, [Math.sin(j * 2.4 + 1), 0.3, Math.cos(j * 2.4 + 1)]), qAxis([0, 1, 0], home ? 0 : random() * 6)), size: (home ? 0.95 : 0.85) + random() * 0.4, phase: random(), s });
    }
    for (let j = 0; j < 20; j += 1) {
      const s = station + random(), { d, h } = spot(s, (random() < 0.5 ? -1 : 1) * (0.62 + random() * 5));
      props.push({ kind: biome.small[Math.floor(random() * biome.small.length)], station, d, pos: mul(d, R + h - 0.02), rot: qMul(qBasis(d, [0.3, 0.2, 1]), qAxis([0, 1, 0], random() * 6)), size: 0.7 + random() * 0.5, phase: random(), s });
    }
    const stop = poseAt(station + 0.5); props.push({ kind: "station", station, d: stop.up, pos: add(stop.pos, stop.up, -0.02), rot: stop.rot, size: 1, phase: 0, s: station + 0.5 });
    if (station % 12 === 11) { const { d, h } = spot(station + 0.72, -2.1), face = poseAt(station + 0.72); props.push({ kind: biome.mark, station, mark: level, d, pos: mul(d, R + h - 0.05), rot: qMul(qBasis(d, qRot(face.rot, [0, 0, 1])), qAxis([0, 1, 0], Math.PI / 2)), size: 1.35, phase: 0, s: station + 0.72 }); }
  }
  const sleepers = Array.from({ length: Math.floor(84 * UNIT / 0.26) }, (_, i) => { const s = (i * 0.26) / UNIT, p = poseAt(s); return { s, d: p.up, pos: p.pos, rot: p.rot }; });
  const clouds = Array.from({ length: 26 }, (_, i) => { const random = rng(i + 400); return { d: norm([random() - 0.5, random() - 0.5, random() - 0.5]), size: 0.7 + random() * 1.2, height: 5.5 + random() * 2.5, speed: 0.006 + random() * 0.012 }; });

  let life = new Array(84).fill(0), shown = new Array(84).fill(0), words = {}, strongest = 0, seenFrom = null;
  const cam = { d: dirAt(uOf(0.5)), dist: 78, want: 78, target: null, spin: [0, 0], tilt: 0 };
  let trainS = 0.5, trainTo = 0.5, velocity = 0, now = 0;

  const frameOf = (d) => { const east = norm(cross([0, 1, 0], d)); return { east, north: cross(d, east) }; };
  function stock(eye) {
    // Bangun ulang daftar benda kalau kamera berpindah cukup jauh.
    const view = norm(eye), key = [...view.map((x) => Math.round(x * 14)), Math.round(len(eye) / 6), strongest].join();
    if (key === seenFrom) return; seenFrom = key;
    still.clear(still.names());
    const edge = Math.max(0.05, R / len(eye) - 0.18), far = len(eye) > 62;
    for (const p of props) {
      if (dot(p.d, view) < edge || (far && p.word === undefined && p.mark === undefined)) continue;
      if (p.word === undefined) { still.get(p.kind).add(p.pos, p.rot, p.size, null, p.s, p.phase); continue; }
      const w = words[p.station]?.[p.word]; // { s: kekuatan, due }
      still.get(p.kind).add(p.pos, p.rot, w ? p.size * (0.72 + Math.min(5, w.s) * 0.08) : p.size * 0.72, w?.due ? [0.55, 0.43, 0.28, 0.72] : null, w ? -3 : -2, p.phase);
    }
    if (!far) for (const p of sleepers) if (dot(p.d, view) > edge + 0.04) still.get("sleeper", { shadow: false }).add(p.pos, p.rot, 1, null, p.s);
  }
  return {
    kind: "planet", stationPoint: (i, lift = 1.5) => mul(poseAt(i + 0.5).up, R + RAIL + lift), cam,
    levelPoint: (i) => mul(dirAt(uOf(i * 12 + 6)), R + 2),
    sync({ stations, learned, jump = false }) { life = stations.map((v) => (v <= 0 ? 0 : 0.6 + v * 0.4)); words = learned; strongest += 1; if (jump) shown = life.slice(); g.setLife(shown); },
    focus(station, { dist = 17, jump = false } = {}) { cam.target = dirAt(uOf(station + 0.5)); cam.want = dist; cam.spin = [0, 0]; if (jump) { cam.d = cam.target; cam.dist = dist; cam.target = null; } },
    sendTrain(station, jump = false) { trainTo = station + 0.5; if (jump || Math.abs(trainTo - trainS) > 3) trainS = jump ? trainTo : trainTo - Math.sign(trainTo - trainS) * 1.2; },
    drag(dx, dy, height) { const k = (cam.dist * 0.75) / height / R; cam.target = null; cam.spin = [-dx * k, dy * k]; turnBy(cam.spin); },
    zoom(factor) { cam.want = clamp(cam.want * factor, 9, 84); },
    // Benda kata yang paling dekat dengan titik layar.
    pick(x, y, toScreen) { let best = null, gap = 34; for (const p of props) if (p.word !== undefined && words[p.station]?.[p.word]) { const q = toScreen(add(p.pos, p.d, 0.45), p.d); if (!q) continue; const off = Math.hypot(q[0] - x, q[1] - y); if (off < gap) { gap = off; best = p; } } return best && { station: best.station, word: best.word, point: add(best.pos, best.d, 1.1) }; },
    celebrate(station) { const p = poseAt(station + 0.5); for (let i = 0; i < 40; i += 1) particles.spawn("star", add(p.pos, p.up, 0.8), add(mul(p.up, 2 + Math.random() * 2.5), norm([Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5]), 1.8), { life: 1.8, size: 0.2, gravity: 2.2, glow: 0.3 }); },
    update(dt, t, still_) {
      now = t;
      if (shown.some((v, i) => Math.abs(v - life[i]) > 0.004)) { shown = shown.map((v, i) => (still_ ? life[i] : damp(v, life[i], 1.1, dt))); g.setLife(shown); }
      if (cam.target) { const k = 1 - Math.exp(-(still_ ? 99 : 2.6) * dt); cam.d = norm(add(mul(cam.d, 1 - k), cam.target, k)); if (len(sub(cam.d, cam.target)) < 0.002) cam.target = null; } else if (Math.abs(cam.spin[0]) + Math.abs(cam.spin[1]) > 1e-5) { cam.spin = mul([...cam.spin, 0], Math.exp(-4 * dt)).slice(0, 2); if (!cam.held) turnBy(cam.spin); }
      cam.dist = damp(cam.dist, cam.want, still_ ? 99 : 2.2, dt);
      const distance = trainTo - trainS; velocity = damp(velocity, clamp(distance * 1.6, -0.5, 0.5), 3, dt); trainS += velocity * dt; if (still_) trainS = trainTo;
      drawTrain(scene, (back) => poseAt(trainS + back / UNIT), t, { roll: (trainS * UNIT) / 0.105, bounce: Math.min(1, Math.abs(velocity) * 3), mood: "happy", turn: Math.sin(t * 0.5) * 1.6, hop: Math.max(0, Math.sin(t * 1.4) - 0.9) * 1.2, scale: 1.15 });
      const head = poseAt(trainS + 0.38 / UNIT);
      if (!still_ && Math.random() < dt * (2 + Math.abs(velocity) * 22)) particles.spawn("smoke", add(head.pos, head.up, 1.05), add(mul(head.up, 0.7), [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5], 0.2), { life: 2.2, size: 0.12, grow: 0.17 });
      particles.update(dt, norm);
      scene.clear(["blades", "cloud", "balloon", "bird"]);
      for (const p of props) if (p.kind === "windmill") scene.get("blades").add(add(p.pos, qRot(p.rot, [0, 2.03, 0.76])), qMul(p.rot, qAxis([0, 0, 1], t * 0.8)), 1.35, null, p.s);
      for (const c of clouds) { const d = qRot(qAxis([0, 1, 0], t * c.speed), c.d); scene.get("cloud", { shadow: true }).add(mul(d, R + c.height), qBasis(d, [0, 1, 0.01]), c.size, null, -1, 0, 0, 0.42); }
      for (let i = 0; i < 9; i += 1) { const u = uOf(trainS + 0.6), d = norm(add(dirAt(u), [Math.sin(t * 0.13 + i * 0.5) * 0.12, Math.cos(t * 0.11 + i * 0.9) * 0.1, Math.cos(t * 0.13 + i * 0.5) * 0.12])), next = norm(add(dirAt(u), [Math.sin(t * 0.13 + i * 0.5 + 0.02) * 0.12, Math.cos(t * 0.11 + i * 0.9 + 0.02) * 0.1, Math.cos(t * 0.13 + i * 0.5 + 0.02) * 0.12])); scene.get("bird").add(mul(d, R + 3.4 + (i % 3) * 0.4), qBasis(d, sub(next, d)), [0.9, 0.9 + Math.sin(t * 9 + i) * 2.2, 0.9], null, -1); }
      const b = norm(add(dirAt(uOf(trainS + 0.9)), frameOf(cam.d).north, 0.06)); scene.get("balloon").add(mul(b, R + 3 + Math.sin(t * 0.5) * 0.25), qBasis(b, [0, 1, 0]), 0.8);
    },
    camera(portrait) {
      const { east, north } = frameOf(cam.d), tilt = mix(0.86, 0.0, smooth(16, 60, cam.dist)), dist = cam.dist * (portrait ? mix(1.22, 1.95, smooth(30, 78, cam.dist)) : 1), p = mul(cam.d, R * mix(1, 0, smooth(30, 78, cam.dist)) + 0.4);
      const eye = add(add(p, cam.d, dist * Math.cos(tilt) + R * smooth(30, 78, cam.dist) * 0.25), north, -dist * Math.sin(tilt)); void east;
      stock(eye);
      return { eye, target: p, up: north, fov: 0.72, near: 0.5, far: 260 };
    },
    env(theme) { const { east, north } = frameOf(cam.d); return { uPlanet: 1, uBend: 0, uFront: 0, uSun: norm(add(add(mul(cam.d, 0.75), east, 0.55), north, 0.42)), uFocus: mul(cam.d, R), uFogNear: 400, uFogFar: 500, shadow: { center: mul(cam.d, R), radius: clamp(cam.dist * 0.72, 10, 34) }, sky: { uTop: theme.space[0], uLow: theme.space[1], uStars: theme.spaceStars, uAurora: 0, uRadius: R + 0.5, uHorizon: 0 } }; },
    batches: () => [land, rails, ...still.list(), ...scene.list(), sea],
    get time() { return now; },
  };
  function turnBy([x, y]) { const { east, north } = frameOf(cam.d); const next = norm(add(add(cam.d, east, x), north, y)); if (Math.abs(next[1]) < 0.985) cam.d = next; }
}
