// Kereta, rubah masinis, dan partikel. Dipakai di planet dan di perjalanan.
import { MODELS } from "./models.mjs";
import { add, mul, qMul, qAxis, qRot, euler, mix, damp } from "./math.mjs";
import { state } from "../store.mjs";

export function createKit(g) {
  const shapes = {};
  const shape = (name) => (shapes[name] ||= g.mesh(MODELS[name]()));
  return { shape, scene() {
    const items = new Map();
    return { get(name, options) { if (!items.has(name)) items.set(name, g.batch(shape(name), 16, options)); return items.get(name); }, list: () => [...items.values()], clear(names) { names.forEach((name) => items.get(name)?.clear()); }, names: () => [...items.keys()] };
  } };
}

const CARS = [["loco", 0, [-0.34, 0, 0.3]], ["tender", -0.9, [-0.18, 0.18]], ["carriage", -1.78, [-0.34, 0.34]], ["carriage", -2.86, [-0.34, 0.34]]];
const PARTS = ["loco", "tender", "carriage", "wheel", "foxbody", "foxhead", "foxtail", "scarf", "bow", "glasses", "cap", "beret", "headphones", "toga", "crown"];
const COLORS = [null, null, null, [0.18, 0.44, 0.62, 0.75]];

/* pose(jarak) mengembalikan { pos, rot } untuk titik di belakang lokomotif. */
export function drawTrain(scene, pose, t, look = {}) {
  scene.clear(PARTS);
  const { scale = 1, roll = 0, bounce = 0, mood = "happy", turn = 0, hop = 0 } = look;
  CARS.forEach(([name, back, wheels], index) => {
    const p = pose(back * scale), up = qRot(p.rot, [0, 1, 0]), jig = Math.sin(t * 17 + index * 1.7) * 0.008 * bounce, base = add(p.pos, up, 0.05 * scale + jig);
    scene.get(name).add(base, p.rot, scale, COLORS[index]);
    for (const z of wheels) for (const x of [-0.17, 0.17]) scene.get("wheel").add(add(base, qRot(p.rot, mul([x, 0.1, z], scale))), qMul(p.rot, qAxis([1, 0, 0], roll)), scale);
    if (index) return;
    // Rubah berdiri di atap kabin dan menoleh ke pemain saat menunggu jawaban.
    const size = scale * 1.35, breathe = Math.sin(t * 2.6) * 0.012, jump = Math.max(0, hop), sad = mood === "sad" ? 1 : 0;
    const seat = add(base, qRot(p.rot, mul([0, 0.68 + jump, -0.33], scale))), body = qMul(p.rot, euler(0, turn * 0.55, Math.sin(t * 2.1) * 0.04)), at = (offset) => add(seat, qRot(body, mul(offset, size)));
    const head = qMul(qMul(p.rot, euler(0, turn, 0)), euler(sad * 0.45 + Math.sin(t * 1.3) * 0.05, 0, mood === "cheer" ? Math.sin(t * 11) * 0.16 : Math.sin(t * 0.9) * 0.07));
    scene.get("foxbody").add(seat, body, [size, size * (1 + breathe), size]);
    scene.get("foxtail").add(at([0, 0.02, -0.06]), qMul(body, euler(0, Math.sin(t * (mood === "cheer" ? 13 : 3)) * (mood === "cheer" ? 0.6 : 0.35), 0)), size);
    const crown = at([0, 0.4 - sad * 0.03 + breathe, 0.03]);
    scene.get("foxhead").add(crown, head, size);
    const { wear } = state;
    if (wear.head && PARTS.includes(wear.head)) scene.get(wear.head).add(crown, head, size);
    if (wear.face && PARTS.includes(wear.face)) scene.get(wear.face).add(crown, head, size);
    if (wear.neck && PARTS.includes(wear.neck)) scene.get(wear.neck).add(at([0, 0.235, 0.02]), body, size);
  });
}

export function createParticles(scene, limit = 260) {
  let list = [];
  const KINDS = ["smoke", "cube", "star"];
  return {
    spawn(kind, pos, vel, { life = 1, size = 0.1, tint = null, gravity = 0, grow = 0, glow = 0, drag = 0.6 } = {}) { if (list.length < limit) list.push({ kind, pos, vel, life, age: 0, size, tint, gravity, grow, glow, drag, spin: Math.random() * 6 }); },
    burst(kind, pos, count, power, options = {}) { for (let i = 0; i < count; i += 1) { const a = Math.random() * 6.283, y = Math.random(); this.spawn(kind, pos.slice(), [Math.cos(a) * power * (0.4 + Math.random() * 0.6), y * power * 1.1, Math.sin(a) * power * (0.4 + Math.random() * 0.6)], { ...options, tint: options.tints ? options.tints[i % options.tints.length] : options.tint, life: (options.life || 1) * (0.7 + Math.random() * 0.6) }); } },
    update(dt, upward) {
      scene.clear(KINDS);
      list = list.filter((p) => {
        p.age += dt; if (p.age >= p.life) return false;
        const up = upward ? upward(p.pos) : [0, 1, 0];
        p.vel = add(mul(p.vel, Math.exp(-p.drag * dt)), up, -p.gravity * dt); p.pos = add(p.pos, p.vel, dt);
        const k = p.age / p.life, size = (p.size + p.grow * p.age) * Math.min(1, (1 - k) * 3) * Math.min(1, p.age * 14 + 0.2);
        scene.get(p.kind, { shadow: p.kind !== "smoke" }).add(p.pos, euler(p.spin + p.age * 3, p.spin * 2 + p.age * 4, p.age * 2), size, p.tint, -1, 0, 0, p.glow);
        return true;
      });
    },
    reset() { list = []; scene.clear(KINDS); },
  };
}
export { mix, damp };
