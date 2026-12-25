// Kereta, rubah masinis, dan udara (asap, awan, kelopak). Dipakai di planet dan di perjalanan.
import { build, MODELS, LIVERY, FAR } from "./models.mjs";
import { shapeData } from "./gl.mjs";
import { add, mul, qMul, qAxis, qRot, euler, mix, damp, clamp, smooth, rng } from "./math.mjs";
import { state } from "../store.mjs";

/* pack: model yang sudah dirakit sebelumnya (lihat pack.mjs). Kalau tidak ada, model dirakit di perangkat. */
export function createKit(g, { pack = null, lite = false } = {}) {
  const shapes = {}, rough = (name) => build(lite && FAR.has(name) ? `${name}_far` : name);
  const shape = (name) => { const id = name.replace("@", ""); return (shapes[id] ||= g.mesh(pack?.shape(id) || shapeData(rough(id)))); };
  return { shape, pack, lite, scene(moves = false) {
    const items = new Map();
    return { get(name, options) { if (!items.has(name)) items.set(name, g.batch(shape(name), 16, { moves, ...options })); return items.get(name); }, list: () => [...items.values()], clear(names) { names.forEach((name) => items.get(name)?.clear()); }, names: () => [...items.keys()] };
  } };
}
/* Pegas: bergerak ke tujuan, sedikit melewatinya, lalu tenang. */
export const spring = (x = 0) => ({ x, v: 0, to(target, stiff, calm, dt) { this.v += ((target - this.x) * stiff - this.v * calm) * dt; this.x += this.v * dt; return this.x; } });

const CARS = [["loco", 0, []], ["tender", -0.96, [[-0.19, 0.82], [0.19, 0.82]]], ["carriage", -1.90, [[-0.39, 0.8], [-0.20, 0.8], [0.20, 0.8], [0.39, 0.8]]], ["carriage2", -3.02, [[-0.39, 0.8], [-0.20, 0.8], [0.20, 0.8], [0.39, 0.8]]]];
const LOCO_WHEELS = [[0.38, 0.72], [0.115, 1.25], [-0.175, 1.25], [-0.43, 0.8]], RAIL = 0.108;
const FOX = ["foxbody", "foxhead", "foxtail", "foxear", "foxarm", "foxeye", "foxjoy", "foxbrow", "rod", "cube:link"], WEAR = ["scarf", "bow", "glasses", "cap", "beret", "headphones", "toga", "crown"];

/* Satu kereta dengan ingatan geraknya sendiri. pose(jarak) mengembalikan { pos, rot } untuk titik di belakang lokomotif. */
export function createTrain(scene) {
  const nod = CARS.map(() => spring()), rock = CARS.map(() => spring()), lean = spring(), squash = spring(), tail = spring(), head = spring(), tilt = spring(), arm = spring(), ears = spring(); let last = 0, blink = 2, turned = 0, wheels = 0, paint = "";
  return {
    kick(power = 1) { squash.v -= 3.2 * power; rock.forEach((r, i) => { r.v += (i % 2 ? 1 : -1) * 0.5 * power; }); },
    draw(pose, t, dt, { scale = 1, roll = 0, speed = 0, mood = "happy", turn = 0, hop = 0, boost = 0 } = {}) {
      const livery = LIVERY[state.wear?.livery] ? state.wear.livery : "botol"; if (paint && paint !== livery) scene.clear(scene.names().filter((name) => name.endsWith(`:${paint}`))); paint = livery;
      const named = (name) => `${name}:${livery}`; scene.clear([...CARS.map(([name]) => named(name)), named("wheel"), ...FOX, ...WEAR]);
      const push = clamp((speed - last) / Math.max(dt, 0.004), -24, 24); last = speed; const moving = Math.min(1, Math.abs(speed) / 6); wheels = roll;
      let seat, body, frame;
      CARS.forEach(([name, back, axles], index) => {
        const p = pose(back * scale), up = qRot(p.rot, [0, 1, 0]), side = qRot(p.rot, [1, 0, 0]);
        // Badan gerbong mengayun di atas rodanya, bergiliran dari depan ke belakang.
        const pitch = nod[index].to(-push * 0.0042, 90, 7 + index, dt), sway = rock[index].to((p.bank || 0) + Math.sin(t * 7.3 + index * 1.9) * 0.010 * moving, 70, 6, dt), joint = Math.abs(Math.sin(wheels * 0.33 + index * 0.9)) ** 14 * 0.012 * moving;
        const base = add(p.pos, up, RAIL * scale), hull = add(add(base, up, (joint + Math.sin(t * 3.1 + index) * 0.0015) * scale), side, sway * 0.03 * scale), rot = qMul(p.rot, euler(pitch, 0, sway));
        scene.get(named(name)).add(hull, rot, scale, null, -1, index * 0.31);
        for (const [z, s] of index ? axles : LOCO_WHEELS) for (const q of [-1, 1]) { const spin = wheels / s + (q > 0 ? 0 : Math.PI / 2); scene.get(named("wheel"), { shadow: false }).add(add(base, qRot(p.rot, mul([q * 0.155, 0.105 * s, z], scale))), qMul(p.rot, q > 0 ? qAxis([1, 0, 0], spin) : qMul(qAxis([0, 1, 0], Math.PI), qAxis([1, 0, 0], -spin))), scale * s); }
        if (index < 3) { const gap = [-0.62, -0.42, -0.555][index]; scene.get("cube:link").add(add(base, qRot(p.rot, mul([0, 0.085, gap], scale))), p.rot, mul([0.035, 0.03, 0.16], scale), [0.18, 0.2, 0.25, 1]); }
        if (index) return;
        for (const q of [-1, 1]) { const a = wheels / 1.25 + (q > 0 ? 0 : Math.PI / 2), r = 0.0625; scene.get("rod", { shadow: false }).add(add(base, qRot(p.rot, mul([q * 0.223, 0.131 + Math.cos(a) * r, -0.03 + Math.sin(a) * r], scale))), p.rot, scale); }
        seat = add(hull, qRot(rot, mul([0, 0.683, -0.345], scale))); frame = { ...p, rot }; body = rot;
      });
      /* Rubah berdiri di atap kabin dan menoleh ke pemain saat menunggu jawaban. */
      const cheer = mood === "cheer", sad = mood === "sad", size = scale * 1.38, jump = Math.max(0, hop), bodyTurn = turned = damp(turned, turn, 6, dt);
      const fold = squash.to(jump > 0.02 ? 0.10 : 0, 260, 15, dt), bend = lean.to(-push * 0.010 + (sad ? 0.10 : 0), 60, 7, dt), breathe = Math.sin(t * 2.4) * 0.010, chest = qMul(body, euler(bend, bodyTurn * 0.62, Math.sin(t * 1.7) * 0.022 + (cheer ? Math.sin(t * 9) * 0.05 : 0)));
      seat = add(seat, qRot(body, [0, jump * scale, 0])); const tall = [size * (1 - fold * 0.6), size * (1 + fold + breathe), size * (1 - fold * 0.6)], at = (o, q = chest) => add(seat, qRot(q, [o[0] * tall[0], o[1] * tall[1], o[2] * tall[2]]));
      scene.get("foxbody").add(seat, chest, tall);
      const look = head.to(bodyTurn, 75, 11, dt), cock = tilt.to((sad ? 0.10 : cheer ? Math.sin(t * 7) * 0.13 : Math.sin(t * 0.8) * 0.09), 55, 8, dt), face = qMul(body, euler(bend * 0.6 + (sad ? 0.34 : 0) + Math.sin(t * 1.1) * 0.035, look, cock)), crown = at([0, 0.372 - (sad ? 0.018 : 0), 0.022]), on = (o) => add(crown, qRot(face, mul(o, size)));
      scene.get("foxhead").add(crown, face, size);
      const wag = tail.to(Math.sin(t * (cheer ? 12 : 2.6)) * (cheer ? 0.9 : 0.45) + look * 0.12 - push * 0.02, 80, 9, dt); scene.get("foxtail").add(at([0, 0.085, -0.075]), qMul(chest, euler(-0.05 + bend, wag * 0.35, 0)), size, null, -1, wag);
      const perk = ears.to(sad ? 0.55 : cheer ? -0.10 : 0, 120, 9, dt), flick = Math.max(0, Math.sin(t * 0.9 + 2) - 0.985) * 40 * Math.sin(t * 40) * 0.25;
      for (const s of [-1, 1]) scene.get("foxear").add(on([s * 0.092, 0.086, -0.018]), qMul(face, euler(-0.12, s * 0.20, -s * (0.26 + perk) + (s > 0 ? flick : 0) - fold * s * 1.2)), size);
      const raise = arm.to(cheer ? 1 : 0, 110, 11, dt); for (const s of [-1, 1]) { const wave = raise * Math.sin(t * 13 + s) * 0.28; scene.get("foxarm").add(at([s * 0.082, 0.222, 0.018]), qMul(chest, euler(sad ? -0.25 : -0.22 * (1 - raise) + Math.sin(t * 1.9 + s) * 0.04, 0, s * (mix(0.34, 2.45, raise) + wave))), size); }
      blink -= dt; if (blink < -0.15) blink = 1.6 + Math.random() * 3.4; const shut = blink < 0 ? Math.abs(blink + 0.075) / 0.075 : 1;
      if (cheer && raise > 0.3) for (const s of [-1, 1]) scene.get("foxjoy", { shadow: false }).add(on([s * 0.070, 0.014, 0.150]), qMul(face, euler(-0.05, s * 0.38, 0)), size * 1.15);
      else for (const s of [-1, 1]) scene.get("foxeye", { shadow: false }).add(on([s * 0.0705, 0.012 + Math.sin(t * 0.7) * 0.002, 0.1365]), qMul(face, euler(-0.05, s * 0.36, 0)), [size, size * Math.max(0.08, shut * (sad ? 0.82 : 1)), size]);
      if (sad) for (const s of [-1, 1]) scene.get("foxbrow", { shadow: false }).add(on([s * 0.068, 0.062, 0.146]), qMul(face, euler(0, s * 0.36, s * -0.42)), size);
      const { wear } = state; if (wear.head && MODELS[wear.head]) scene.get(wear.head).add(crown, face, size); if (wear.face && MODELS[wear.face]) scene.get(wear.face).add(crown, face, size); if (wear.neck && MODELS[wear.neck]) scene.get(wear.neck).add(at([0, 0.252, 0.012]), chest, size);
      void frame; void boost;
    },
  };
}

/* Udara: kepulan asap, percikan, kelopak, serpihan kayu. */
const TONES = { smoke: [0.97, 0.95, 0.93], star: [1, 0.78, 0.32] };
export function createParticles(scene, air, limit = 320) {
  let list = [];
  return {
    spawn(kind, pos, vel, { life = 1, size = 0.1, tint = null, gravity = 0, grow = 0, glow = 0, drag = 0.6, alpha = 1, flutter = 0 } = {}) { if (list.length < limit) list.push({ kind, pos, vel, life, age: 0, size, tint, gravity, grow, glow, drag, alpha, flutter, spin: Math.random() * 6, seed: Math.random() }); },
    burst(kind, pos, count, power, options = {}) { for (let i = 0; i < count; i += 1) { const a = Math.random() * 6.283, y = Math.random(); this.spawn(kind, pos.slice(), [Math.cos(a) * power * (0.4 + Math.random() * 0.6), y * power * 1.1, Math.sin(a) * power * (0.4 + Math.random() * 0.6)], { ...options, tint: options.tints ? options.tints[i % options.tints.length] : options.tint, life: (options.life || 1) * (0.7 + Math.random() * 0.6) }); } },
    update(dt, upward) {
      scene.clear(["cube"]); air.clear();
      list = list.filter((p) => {
        p.age += dt; if (p.age >= p.life) return false;
        const up = upward ? upward(p.pos) : [0, 1, 0], k = p.age / p.life;
        p.vel = add(mul(p.vel, Math.exp(-p.drag * dt)), up, -p.gravity * dt); if (p.flutter) p.vel = add(p.vel, [Math.sin(p.age * 2.3 + p.spin), 0, Math.cos(p.age * 1.9 + p.spin)], p.flutter * dt); p.pos = add(p.pos, p.vel, dt);
        const tone = p.tint || TONES[p.kind] || [1, 1, 1], grown = p.size + p.grow * (1 - Math.exp(-p.age * 1.4)) / 1.4;
        if (p.kind === "smoke") air.add(p.pos, grown * smooth(0, 0.10, p.age), tone, p.alpha * smooth(1, 0.25, k) * 0.85, 0, p.spin + p.age * 0.35, p.seed, 1);
        else if (p.kind === "star") air.add(p.pos, grown * 1.55 * smooth(0, 0.05, p.age) * smooth(1, 0.55, k), tone, 1, 1, p.spin * 0.15, 0.6 + 0.4 * Math.sin(p.age * 18 + p.spin), 1);
        else if (p.kind === "petal") air.add(p.pos, grown * smooth(0, 0.2, p.age), tone, smooth(1, 0.75, k), 2, p.spin + Math.sin(p.age * 2.1 + p.spin) * 1.6, p.seed, 0.25 + 0.75 * Math.abs(Math.cos(p.age * 3.1 + p.spin)));
        else if (p.kind === "mote") air.add(p.pos, grown, tone, p.alpha * smooth(0, 0.3, k) * smooth(1, 0.7, k) * (p.glow ? 0.45 + 0.55 * Math.sin(p.age * 3 + p.spin) ** 2 : 1), p.glow ? 1 : 3, 0, 0.2, 1);
        else scene.get("cube").add(p.pos, euler(p.spin + p.age * 7, p.spin * 2 + p.age * 5, p.age * 4), grown * smooth(1, 0.6, k), p.tint, -1, 0, 0, p.glow);
        return true;
      });
    },
    get count() { return list.length; }, reset() { list = []; air.clear(); scene.clear(["cube"]); },
  };
}
/* Awan: gugusan kepulan yang bentuknya tetap untuk tiap benih. */
const shapes = new Map();
export function drawCloud(air, pos, size, seed, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], alpha = 0.92, tone = [1, 1, 1], drift = 0) {
  if (!shapes.has(seed)) { const random = rng(seed + 31), n = 9; shapes.set(seed, Array.from({ length: n }, (_, i) => { const x = (i / (n - 1)) * 2 - 1, r = (1 - x * x) * 0.55 + 0.32; return [x * 1.5 + (random() - 0.5) * 0.3, (random() * 0.45) * (1 - x * x) + r * 0.25, (random() - 0.5) * 0.7, r * (0.85 + random() * 0.35), random() * 6.28, random()]; })); }
  for (const [x, y, z, r, turn, id] of shapes.get(seed)) { const p = add(add(add(pos, axes[0], x * size), axes[1], y * size), axes[2], z * size); air.add(p, r * size, tone, alpha, 0, turn + drift, id, 0.9); }
}
export { mix, damp };
