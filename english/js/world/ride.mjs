// Perjalanan kereta: jalur tanpa ujung dengan jurang di tiap soal. Jawaban pemain menjadi jembatannya.
import { add, mul, mix, smooth, clamp, damp, norm, hex, fbm, noise, rng, qBasis, qAxis, qMul, qRot, euler } from "./math.mjs";
import { BIOMES } from "./models.mjs";
import { drawTrain, createParticles } from "./train.mjs";

const LEG = 14, HALF = 1.75, LANE = 1.7;
const COLS = [-26, -21, -17, -13.5, -10.8, -8.6, -6.8, -5.4, -4.3, -3.4, -2.7, -2.1, -1.6, -1.1, -0.6, 0, 0.6, 1.1, 1.6, 2.1, 2.7, 3.4, 4.3, 5.4, 6.8, 8.6, 10.8, 13.5, 17, 21, 26];
const gapAt = (k) => k * LEG + 9;
const stopAt = (k) => gapAt(k) - HALF - 0.95; // posisi lokomotif saat menunggu di tepi jurang
const JOY = [[0.95, 0.69, 0.3], [0.85, 0.34, 0.23], [0.18, 0.55, 0.65], [0.45, 0.78, 0.5], [0.6, 0.45, 0.85]].map((c) => [...c, 1]);

export function createRide(g, kit, { level = 0, seed = 1, gaps = true, lanes = false, boss = 0, onEvent = () => {} } = {}) {
  const scene = kit.scene(), still = kit.scene(), particles = createParticles(scene), biome = BIOMES[level], tall = [1.0, 0.9, 0.7, 1.3, 0.45, 2.6, 2.8][level];
  const shade = { ground: biome.ground.map(hex), high: hex(biome.high), sand: hex(biome.sand), water: hex(biome.water) };
  const bendX = lanes ? () => 0 : (z) => 1.7 * Math.sin(z * 0.055 + seed) + 0.8 * Math.sin(z * 0.021 + seed * 2);
  const flat = lanes ? LANE + 0.9 : 0.85;
  function height(x, z) {
    const off = Math.abs(x - bendX(z)), n = fbm(x * 0.16 + seed * 9, seed, z * 0.16);
    let h = mix(0, n * 1.5 * (0.55 + tall * 0.45) + 0.12 + smooth(6, 22, off) * (0.6 + tall * (1.6 + n * 2)), smooth(flat, flat + 2.6, off));
    if (gaps) { const k = Math.round((z - 9) / LEG), d = Math.abs(z - gapAt(k) + noise(x * 0.5, k, 3) * 0.35 * smooth(0.8, 3, off)); h -= smooth(HALF + 0.12, HALF - 0.75, d) * (3.1 + Math.max(0, h)); }
    return h;
  }
  const chunks = new Map(), plankSets = new Map(), gates = [];
  let window_ = null, finish = null;
  function chunk(k) {
    if (chunks.has(k)) return chunks.get(k);
    const z0 = k * LEG, rows = 32, data = [], random = rng(k * 7 + seed * 101 + 3), props = [], points = [];
    for (let r = 0; r <= rows; r += 1) { const z = (r / rows) * LEG; points.push(COLS.map((c) => { const x = c + bendX(z0 + z) * smooth(26, 8, Math.abs(c)); return [x, height(x, z0 + z), z]; })); }
    const put = (a, b, c) => { const h = (a[1] + b[1] + c[1]) / 3, steep = Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]), pick = Math.floor((noise(a[0] * 1.3, seed, (a[2] + z0) * 1.3) * 0.5 + 0.5) * 2.99); const col = h < -0.35 ? mul(shade.sand, 0.72 + pick * 0.05) : steep > 1.05 && h > 0.4 ? shade.high : h > 3.4 * Math.max(1, tall * 0.6) ? shade.high : shade.ground[pick]; for (const p of [a, b, c]) data.push(p[0], p[1], p[2], col[0], col[1], col[2], 8); };
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < COLS.length - 1; c += 1) { const a = points[r][c], b = points[r][c + 1], d = points[r + 1][c], e = points[r + 1][c + 1]; if ((r + c) % 2) { put(a, d, b); put(b, d, e); } else { put(a, d, e); put(a, e, b); } }
    const tracks = lanes ? [-LANE, 0, LANE] : [0], steel = hex("#56636d"), open = (z) => gaps && Math.abs(z - gapAt(k)) < HALF;
    for (const lane of tracks) for (const side of [-0.17, 0.17]) for (let i = 0; i < 28; i += 1) { const a = i / 2, b = a + 0.5; if (open(z0 + a + 0.25)) continue; const xa = bendX(z0 + a) + lane + side, xb = bendX(z0 + b) + lane + side; for (const [p, q] of [[[-0.022, 0.05], [-0.022, 0.11]], [[-0.022, 0.11], [0.022, 0.11]], [[0.022, 0.11], [0.022, 0.05]]]) { const A = [xa + p[0], p[1], a], B = [xa + q[0], q[1], a], C = [xb + q[0], q[1], b], D = [xb + p[0], p[1], b]; for (const v of [A, B, C, A, C, D]) data.push(v[0], v[1], v[2], ...steel, 8); } }
    for (const lane of tracks) for (let i = 0; i < 52; i += 1) { const z = z0 + i * (LEG / 52); if (!open(z)) props.push(["sleeper", [bendX(z) + lane, 0, z], [0, 0, 0, 1], 1, 0]); }
    // Ruang kamera saat menunggu di tepi jurang harus kosong.
    const blocks = (x, z, big) => big && !gaps && !lanes ? x - bendX(z) > 0 && x - bendX(z) < 7 : big && gaps && x - bendX(z) > 0 && x - bendX(z) < 7 && z > stopAt(k) - 6.5 && z < stopAt(k) + 3.5;
    const plant = (kinds, near, far, size) => { const z = z0 + random() * LEG, side = random() < 0.5 ? -1 : 1, x = bendX(z) + side * (near + random() ** 1.5 * (far - near)); if (gaps && Math.abs(z - gapAt(k)) < HALF + 0.7) return; if (blocks(x, z, size > 1.1)) return; const h = height(x, z); if (h < -0.2) return; props.push([kinds[Math.floor(random() * kinds.length)], [x, h - 0.05, z], qAxis([0, 1, 0], random() * 6.28), size * (0.8 + random() * 0.6), random()]); };
    const open_ = lanes ? 1.8 : 0;
    for (let i = 0; i < 24; i += 1) plant(biome.trees, 1.7 + open_, 16, 1.3);
    for (let i = 0; i < 4; i += 1) { const z = z0 + random() * LEG, side = random() < 0.5 ? -1 : 1, x = bendX(z) + side * (2.6 + open_ + random() * 7); if (!(gaps && Math.abs(z - gapAt(k)) < HALF + 1) && !blocks(x, z, true)) props.push([biome.homes[Math.floor(random() * biome.homes.length)], [x, Math.max(height(x, z), -0.1) - 0.08, z], qAxis([0, 1, 0], (side > 0 ? -1.57 : 1.57) + (random() - 0.5) * 0.7), 1.35, 0]); }
    for (let i = 0; i < 26; i += 1) plant(biome.small, 1.05 + open_, 9, 1);
    if (k % 6 === 4) { const z = z0 + 2, x = bendX(z) + (random() < 0.5 ? -1 : 1) * 7.5; props.push([biome.mark, [x, height(x, z) - 0.1, z], [0, 0, 0, 1], 1.9, 0]); if (biome.mark === "windmill") props.push(["blades", [x, height(x, z) - 0.1 + 1.55 * 1.9, z + 0.6 * 1.9], [0, 0, 0, 1], 1.9, 0]); }
    const shape = g.mesh(new Float32Array(data)), item = { shape, ground: g.batch(shape, 1, { shadow: false, dynamic: false }).add([0, 0, z0], [0, 0, 0, 1], 1, null, 0), props };
    chunks.set(k, item); return item;
  }
  const waterShape = g.batch(kitWater(), 1, { shadow: false });
  function kitWater() { const out = [], c = shade.water, n = 26; for (let i = 0; i < n; i += 1) for (let j = 0; j < 24; j += 1) { const x = -30 + (i * 60) / n, X = x + 60 / n, z = j * 4 - 24, Z = z + 4; for (const p of [[x, z], [x, Z], [X, Z], [x, z], [X, Z], [X, z]]) out.push(p[0], 0, p[1], c[0], c[1], c[2], 4); } return g.mesh(new Float32Array(out)); }

  const run = { z: stopAt(0) - 9, x: 0, v: 0, to: stopAt(0), max: 9, front: stopAt(0) - 6, frontTo: stopAt(0) - 1, leg: 0, combo: 0, mood: "happy", moodUntil: 0, hop: 0, shake: 0, gloom: 0, aurora: 0, auroraTo: 0, flight: null, waiting: 0, pendingCross: null, lane: 0, laneTo: 0, crossed: -1, wheel: 0, look: 0 };
  const hush = boss ? { hp: boss, full: boss, pos: [0, 2.6, gapAt(0) + 4.5], hit: 0, bite: 0, dead: 0 } : null;
  const cam = { eye: [3.4, 2.7, run.z - 6], at: [0, 0.8, run.z + 3], fov: 0.86 };
  const clouds = Array.from({ length: 16 }, (_, i) => { const random = rng(i + 77); return [(random() - 0.5) * 60, 7 + random() * 5, random() * 80, 0.9 + random() * 1.8]; });
  if (lanes || !gaps) { run.front = run.z + 14; run.to = 1e9; run.max = lanes ? 7 : 2.4; }

  const flyY = (z) => { const f = run.flight; if (!f || z <= f.from || z >= f.to) return 0; const k = (z - f.from) / (f.to - f.from); return Math.sin(Math.PI * k) ** 1.4 * f.high; };
  const sag = (z) => { let y = 0; for (const set of plankSets.values()) if (!set.ok && set.laid) { const d = Math.abs(z - set.z); if (d < HALF) y = Math.min(y, -0.26 * (1 - (d / HALF) ** 2)); } return y; };
  function pose(back) {
    const z = run.z + back, at = (q) => [bendX(q) + run.x, flyY(q) + sag(q), q], p = at(z), f = norm(add(at(z + 0.25), at(z - 0.25), -1));
    let rot = qBasis(add([0, 1, 0], [run.bank || 0, 0, 0]), f); const fl = run.flight;
    if (fl?.spin && z > fl.from && z < fl.to) rot = qMul(rot, qAxis([0, 0, 1], smooth(fl.from + 2, fl.to - 2, z) * Math.PI * 2));
    return { pos: p, rot };
  }
  function restock() {
    const k = Math.floor(run.z / LEG), key = `${k}|${finish}`; if (key === window_) return; window_ = key;
    for (const [id, item] of chunks) if (id < k - 2 || id > k + 6) { item.ground.free(); g.freeMesh(item.shape); chunks.delete(id); }
    for (const id of plankSets.keys()) if (id < k - 2) plankSets.delete(id);
    still.clear(still.names());
    for (let i = k - 2; i <= k + 5; i += 1) for (const [kind, pos, rot, size, phase] of chunk(i).props) if (!(finish && Math.abs(pos[2] - finish) < 3 && Math.abs(pos[0] - bendX(pos[2])) < 3.4 && kind !== "sleeper")) still.get(kind, { shadow: kind !== "sleeper" && kind !== "grass" }).add(pos, rot, size, null, 0, phase, kind === "sleeper" ? 0 : 1);
    if (finish) still.get("station").add([bendX(finish), 0, finish], [0, 0, 0, 1], 1.4, null, 0);
  }
  /* Papan jembatan */
  function lay(text, ok, from) {
    const k = run.leg, words = text.replace(/[“”"]/g, "").split(/\s+/).filter(Boolean), one = words.length === 1 && words[0].length <= 14, parts = one ? [...words[0]] : [];
    if (!one) { const size = Math.ceil(words.length / 11); for (let i = 0; i < words.length; i += size) parts.push(words.slice(i, i + size).join(" ")); }
    while (parts.length < 3) parts.push("");
    const long = (HALF * 2 + 0.1) / parts.length, start = gapAt(k) - HALF - 0.05;
    plankSets.set(k, { z: gapAt(k), ok, laid: false, planks: parts.map((part, i) => ({ slot: g.label(part || " "), long, to: [bendX(start + long * (i + 0.5)), 0.075, start + long * (i + 0.5)], from: add(from, [(Math.random() - 0.5) * 3, Math.random() * 0.6, 0]), delay: i * Math.min(0.075, 0.6 / parts.length), age: 0, spin: [Math.random() * 6, Math.random() * 6, Math.random() * 6], fall: !ok && i % 3 === 1, done: false })) });
    run.pendingCross = k;
  }
  function cheer(seconds, mood) { run.mood = mood; run.moodUntil = seconds; }
  const place = (extra = 0) => [bendX(run.z + extra) + run.x, flyY(run.z + extra), run.z + extra];

  return {
    kind: "ride", run, hush,
    // Jawaban dari layar soal: jadikan jembatan, lalu berangkat.
    answer(ok, text, { combo = 0 } = {}) {
      if (run.pendingCross !== null) this.hurry();
      lay(text, ok, add(add(cam.eye, norm(add(cam.at, cam.eye, -1)), 3.4), [0, -2.6, 0])); run.combo = combo;
      if (ok) { run.frontTo = gapAt(run.leg + 1) + HALF + 0.6; run.auroraTo = clamp((combo - 2) / 6); cheer(2.6, "cheer"); run.hop = 1; } else { run.auroraTo = 0; run.shake = 1; cheer(3.2, "sad"); if (hush) { hush.bite = 1; run.gloom = 1; } }
    },
    // Pemain menjawab lebih cepat dari animasinya: selesaikan jembatan tadi dan percepat kereta.
    hurry() { const set = plankSets.get(run.pendingCross); if (!set) return; set.planks.forEach((p) => { p.age = 9; }); set.laid = true; run.leg = run.pendingCross + 1; run.pendingCross = null; run.to = stopAt(run.leg); run.max = 26; },
    // Setelah soal terakhir: kereta masuk stasiun.
    arrive() { if (run.finish) return; finish = run.pendingCross !== null ? stopAt(run.pendingCross + 1) - 1.2 : run.to; run.finish = true; window_ = null; run.frontTo = finish + 60; run.auroraTo = 1; if (hush && !hush.dead) { hush.dead = 0.001; onEvent("boom"); } },
    derail() { run.gloom = 1; run.gloomHold = true; cheer(99, "sad"); if (hush) hush.eat = 1; },
    // Mode Kilat: tiga rel dan gerbang bertulisan.
    steer(lane) { run.laneTo = clamp(lane, -1, 1); }, get laneTo() { return run.laneTo; },
    gate(labels, ahead) { const z = run.z + ahead; gates.push({ z, slots: labels.map((text) => g.label(text)), state: 0 }); return z; },
    judge(ok, lane) { const gate = gates.find((item) => !item.state); if (gate) { gate.state = ok ? 1 : 2; gate.lane = lane; } const p = place(0.8); if (ok) { run.hop = 1; cheer(0.8, "cheer"); particles.burst("star", add(p, [0, 1, 0]), 16, 3.4, { life: 0.9, size: 0.17, gravity: 4, glow: 0.3 }); } else { run.shake = 1; cheer(0.9, "sad"); particles.burst("cube", add(p, [0, 1, 0]), 14, 3, { life: 0.8, size: 0.12, gravity: 8, tint: [0.35, 0.24, 0.18, 1] }); } },
    speed(v) { run.max = v; },
    update(dt, t, calm) {
      restock();
      /* Papan terbang ke tempatnya */
      scene.clear(["plank", "board", "gate"]);
      for (const [k, set] of plankSets) {
        let landed = 0;
        for (const p of set.planks) {
          p.age += dt * (set.rush ? 4 : 1); const a = clamp((p.age - p.delay) / (calm ? 0.05 : 0.62)), e = a * a * (3 - 2 * a);
          let pos = add(mul(p.from, 1 - e), p.to, e), rot = euler(p.spin[0] * (1 - e), p.spin[1] * (1 - e), p.spin[2] * (1 - e)); pos[1] += Math.sin(e * Math.PI) * 1.9;
          if (a >= 1) { landed += 1; if (!p.done) { p.done = true; onEvent(set.ok ? "plank" : "thud", landed); particles.burst("cube", p.to, 2, 1.2, { life: 0.5, size: 0.05, gravity: 5, tint: [0.75, 0.6, 0.42, 1] }); } p.settle = (p.settle || 0) + dt; pos[1] += sag(p.to[2]) + Math.abs(Math.sin(p.settle * 14)) * 0.12 * Math.exp(-p.settle * 7); if (p.fall && p.settle > 0.25) { const f = p.settle - 0.25; pos[1] -= f * f * 7; rot = euler(f * 3, 0, f * 2); } else if (!set.ok) rot = euler(0, 0, Math.sin(p.to[2] * 9) * 0.12); }
          if (a > 0 && pos[1] > -6) scene.get("plank").add(pos, rot, [1.12, 1.2, p.long * 0.93], set.ok ? [0.98, 0.86, 0.6, 1] : [0.86, 0.5, 0.4, 1], -1, p.slot, 0, set.ok ? 0.10 * Math.exp(-(p.settle || 0) * 2) : 0);
        }
        if (landed === set.planks.length && !set.laid) {
          set.laid = true; run.leg = k + 1; run.pendingCross = null; run.to = run.finish ? finish : stopAt(k + 1); run.max = calm ? 60 : set.ok ? 12 + Math.min(run.combo, 8) : 7;
          if (set.ok && run.combo && run.combo % 5 === 0 && !calm && !run.finish) { run.flight = { from: gapAt(k) - 2.4, to: gapAt(k) + LEG - 4, high: 4.4, spin: run.combo % 10 === 0 }; onEvent("fly"); }
          if (set.ok && hush && !run.finish) { hush.hit = 1; hush.hp = Math.max(1, hush.hp - 1); for (let i = 0; i < 12; i += 1) particles.spawn("star", add(set.planks[i % set.planks.length].to, [0, 0.4, 0]), mul(norm(add(hush.pos, set.planks[i % set.planks.length].to, -1)), 9 + i * 0.4), { life: 0.6, size: 0.24, glow: 0.4, drag: 0.1 }); onEvent("hit"); }
        }
      }
      if (run.flight && run.z + -3.6 > run.flight.to) run.flight = null;
      /* Gerak kereta */
      const left = run.to - run.z, want = Math.sign(left) * Math.min(run.max, Math.sqrt(Math.max(0, Math.abs(left) - 0.01) * 15)); run.v = damp(run.v, want, left > 0 && run.v < want ? 2.6 : 12, dt); if (Math.abs(left) < 0.02 || calm && gaps) { run.z = gaps ? run.to : run.z; run.v = gaps ? 0 : run.v; } if (gaps || !calm || lanes) run.z += run.v * dt;
      const before = run.x; run.x = damp(run.x, -run.laneTo * LANE, 9, dt); run.bank = clamp((run.x - before) / Math.max(dt, 0.001) * -0.05, -0.35, 0.35);
      if (!gaps) run.frontTo = run.z + (lanes ? 46 : 30);
      run.front = damp(run.front, Math.max(run.frontTo, run.z + 0.8), run.frontTo - run.front > 3 ? 1.7 : 3, dt);
      run.moodUntil -= dt; if (run.moodUntil < 0) run.mood = "happy"; run.hop = Math.max(0, run.hop - dt * 1.1); run.shake = Math.max(0, run.shake - dt * 1.6); run.gloom = damp(run.gloom, run.gloomHold ? 1 : 0, 1.5, dt); run.aurora = damp(run.aurora, run.auroraTo, 1.2, dt);
      const moving = Math.min(1, Math.abs(run.v) / 6); run.look = damp(run.look, moving > 0.15 || run.pendingCross !== null ? 0 : 2.45, 4, dt);
      drawTrain(scene, pose, t, { roll: run.z / 0.105, bounce: moving, mood: run.mood, turn: run.look, hop: Math.abs(Math.sin(run.hop * Math.PI * 2)) * 0.32 * Math.min(1, run.hop * 2) });
      if (!calm) {
        const stack = pose(0.34); if (Math.random() < dt * (3 + moving * 26)) particles.spawn("smoke", add(stack.pos, qRot(stack.rot, [0, 0.88, 0])), [(Math.random() - 0.5) * 0.4, 1.1 + Math.random() * 0.5, run.v * 0.25], { life: lanes ? 0.7 : 1.5, size: 0.14, grow: lanes ? 0.12 : 0.42, tint: run.combo >= 5 ? JOY[Math.floor(t * 6) % 5] : null });
        if (run.combo >= 3 && moving > 0.4 && Math.random() < dt * 40) { const tail = pose(-3.2); particles.spawn("star", add(tail.pos, [(Math.random() - 0.5) * 0.4, 0.3, 0]), [(Math.random() - 0.5) * 1.2, 0.8 + Math.random(), run.v * 0.1], { life: 0.9, size: 0.14, tint: JOY[Math.floor(Math.random() * 5)], glow: 0.3 }); }
        if (run.finish && run.front > finish && Math.random() < dt * 5) particles.burst("star", [bendX(finish) + (Math.random() - 0.5) * 9, 4 + Math.random() * 3, finish + 2 + Math.random() * 5], 16, 3.2, { life: 1.2, size: 0.17, gravity: 2.5, glow: 0.35, tints: JOY });
        if (!lanes && Math.random() < dt * 3) particles.spawn("cube", [run.x + bendX(run.z) + (Math.random() - 0.5) * 12, 3.5, run.z + Math.random() * 12], [-0.6, -0.5, 0.3], { life: 4, size: 0.055, drag: 0, tint: JOY[Math.floor(Math.random() * 5)] });
      }
      /* Gerbang mode Kilat */
      for (const item of gates) { if (item.z < run.z - 8) continue; item.slots.forEach((slot, i) => { const lane = i - 1, hit = item.state && lane === item.lane; const x = -lane * LANE, up = hit ? smooth(0, 1, (run.z - item.z) * 0.8) * 2 : 0, tint = item.state === 1 && hit ? [0.55, 0.85, 0.6, 1] : item.state === 2 && hit ? [0.9, 0.45, 0.35, 1] : [1, 0.95, 0.82, 1]; scene.get("gate").add([x, 0, item.z], [0, 0, 0, 1], [0.96, 1.15, 1]); scene.get("board").add([x, 1.95 + up, item.z], euler(up * 2, 0, 0), [1.66, 0.72, 1], tint, -1, slot, 0, 0.06); }); }
      while (gates.length && gates[0].z < run.z - 8) gates.shift();
      /* Hening */
      scene.clear(["hush", "husheye", "mouth", "cloud", "bird", "balloon"]);
      if (hush) {
        hush.hit = Math.max(0, hush.hit - dt * 1.3); hush.bite = Math.max(0, hush.bite - dt * 0.75); if (hush.dead) hush.dead += dt; if (hush.eat) hush.eat = Math.min(3, hush.eat + dt);
        const lunge = Math.sin(clamp(hush.bite) * Math.PI), goal = Math.max(run.to + HALF + 6.4, run.z + 6), home = [bendX(goal) + Math.sin(t * 0.7) * 0.8, 1.55 + Math.sin(t * 1.3) * 0.22, mix(goal, run.z + 2.4, Math.max(lunge, hush.eat ? 0.7 : 0))];
        hush.pos = hush.pos.map((v, i) => damp(v, home[i], hush.hit ? 1.5 : 4, dt)); hush.pos[2] += hush.hit * dt * 9;
        const size = (0.8 + 0.6 * (hush.hp / hush.full) + lunge * 0.7 + (hush.eat || 0) * 0.5) * (1 + hush.hit * 0.25 * Math.sin(t * 60)) * (hush.dead ? Math.max(0, 1.3 - hush.dead * 1.6) : 1), rot = qMul(qAxis([0, 1, 0], Math.PI + Math.sin(t * 0.9) * 0.2), qAxis([1, 0, 0], 0.16));
        if (size > 0.02) {
          scene.get("hush").add(hush.pos, rot, size, null, -1, 0, 0, hush.hit); const part = (name, p, s) => scene.get(name).add(add(hush.pos, qRot(rot, mul(p, size))), rot, s);
          const blink = Math.sin(t * 1.1) > 0.985 ? 0.1 : 1, angry = lunge > 0.1 ? 1.25 : 1; part("husheye", [-0.33, 0.24, 0.86], [size * angry, size * blink * angry, size]); part("husheye", [0.33, 0.24, 0.86], [size * angry, size * blink * angry, size]); part("mouth", [0, -0.3, 0.84], [size * (0.8 + lunge), size * (0.35 + lunge * 1.5 + Math.abs(Math.sin(t * 2)) * 0.2), size]);
          if (!calm && Math.random() < dt * 22) particles.spawn("cube", add(hush.pos, [(Math.random() - 0.5) * 2 * size, -0.6 * size, 0]), [0, -0.8, 0], { life: 1, size: 0.13, tint: [0.1, 0.08, 0.14, 1] });
        }
        if (hush.dead && hush.dead < 0.8 && !calm) particles.burst("star", hush.pos, 6, 7, { life: 1.4, size: 0.26, gravity: 3, glow: 0.4, tints: JOY });
      }
      for (const c of clouds) { const z = ((((c[2] + t * 0.3 - run.z) % 80) + 80) % 80) + run.z - 8; scene.get("cloud", { shadow: false }).add([c[0] + (c[0] < 0 ? -9 : 9), c[1] + 1.5, z], [0, 0, 0, 1], c[3], null, -1, 0, 0, 0.35); }
      for (let i = 0; i < 7; i += 1) { const a = t * 0.35 + i * 0.22; scene.get("bird", { shadow: false }).add([bendX(run.z) + Math.sin(a) * 8, 4.6 + (i % 3) * 0.35, run.z + 11 + Math.cos(a) * 6], qAxis([0, 1, 0], a + 1.57), [1.3, 1 + Math.sin(t * 9 + i) * 2.4, 1.3]); }
      scene.get("balloon").add([bendX(run.z) - 7.5, 4.6 + Math.sin(t * 0.4) * 0.4, run.z + 19], qAxis([0, 1, 0], t * 0.1), 1.5);
      particles.update(dt);
      waterShape.clear().add([0, -1.75, Math.round(run.z / 4) * 4], [0, 0, 0, 1], 1, null, 0);
      /* Kamera: mengamati saat menunggu, mengejar saat melaju */
      const me = place(), fast = clamp(run.v / 14), sky = run.flight ? smooth(0, 3, me[1]) : 0, portrait = this.portrait ? 1 : 0, side = Math.sin(t * 0.22) * (calm ? 0 : 0.35);
      const offset = lanes ? [0, 2.75, -5.6 - portrait * 1.6] : gaps ? [mix(3.3 + side, 1.9, fast) + sky * 3.4, mix(2.9, 2.0, fast) + sky * 0.6 + portrait * 0.6 + (hush ? 0.5 : 0), mix(-3.0, -4.7, fast) - portrait * 1.5 + sky * 2 - (hush ? 1.5 : 0)] : [4.6 + side, 1.9, 1.2];
      const target = lanes ? [bendX(me[2]), 0.9, me[2] + 5.5] : gaps ? [bendX(me[2] + 2.4) + (hush ? 0 : 0.1), me[1] * 0.92 + (hush ? 1.25 : 0.15), me[2] + mix(2.7, 3.6, fast) - sky * 2.4] : [me[0], 0.8, me[2] - 0.8];
      const ideal = [lanes ? bendX(me[2]) + run.x * 0.55 : me[0] + offset[0], me[1] + offset[1], me[2] + offset[2]], rate = calm ? 99 : lanes ? 14 : 5.2;
      cam.eye = [damp(cam.eye[0], ideal[0], rate, dt), damp(cam.eye[1], ideal[1], rate, dt), damp(cam.eye[2], ideal[2], rate + fast * 9, dt)]; cam.at = cam.at.map((v, i) => damp(v, target[i], rate + 1.5 + fast * 8, dt)); cam.fov = damp(cam.fov, 0.84 + fast * 0.24 + (run.flight ? 0.12 : 0), 3, dt);
    },
    camera(portrait) { this.portrait = portrait; const k = run.shake * run.shake * 0.12, s = () => (Math.random() - 0.5) * k; return { eye: add(cam.eye, [s(), s(), 0]), target: add(cam.at, [s(), s(), 0]), up: [clamp(-run.bank * 0.25, -0.1, 0.1), 1, 0], fov: cam.fov * (portrait ? 1.12 : 1), near: 0.15, far: 130 }; },
    env(theme) { return { uPlanet: 0, uBend: 0.0034, uFront: run.front, uSun: theme.sun, uFocus: [bendX(run.z), 0, run.z], uFogNear: 22, uFogFar: 58, uGloom: run.gloom, shadow: { center: [bendX(run.z + 3), 0, run.z + 4], radius: 11.5 }, sky: { uTop: theme.sky[0], uLow: theme.sky[1], uStars: theme.stars, uAurora: run.aurora * (0.45 + 0.55 * theme.night), uRadius: 1, uHorizon: 0.14 } }; },
    batches: () => [...[...chunks.values()].map((item) => item.ground), ...still.list(), ...scene.list(), waterShape],
    where: (extra, lift = 1) => add(place(extra), [0, lift, 0]),
    free() { for (const item of chunks.values()) { item.ground.free(); g.freeMesh(item.shape); } [...still.list(), ...scene.list(), waterShape].forEach((item) => item.free()); chunks.clear(); },
  };
}
