// Panggung: satu kanvas di belakang halaman yang menampilkan planet atau perjalanan.
import { createGL } from "./gl.mjs";
import { createKit } from "./train.mjs";
import { createPlanet } from "./planet.mjs";
import { createRide } from "./ride.mjs";
import { mat4Mul, lookAt, perspective, invert, project, hex, norm, sub, dot, damp, clamp } from "./math.mjs";
import { loadPack } from "./pack.mjs";
import { state, motionOn } from "../store.mjs";
import { today } from "../util.mjs";

const lin = (c) => hex(c);
const THEMES = {
  light: { uSunCol: [1.72, 1.46, 1.08], uSkyCol: [0.46, 0.60, 0.84], uGroundCol: [0.31, 0.30, 0.25], uFogCol: lin("#dcebee"), uPaper: lin("#f7f2e6"), uInk: lin("#6d7680"), uEdge: lin("#ffc861"), night: 0, stars: 0, sky: [lin("#3f93cf"), lin("#d8ecf2")], tint: [1, 0.93, 0.74], space: [lin("#7cc3e6"), lin("#eef6ee")], spaceStars: 0, sun: norm([-0.62, 0.62, 0.36]) },
  paper: { uSunCol: [2.35, 1.22, 0.56], uSkyCol: [0.58, 0.50, 0.70], uGroundCol: [0.36, 0.26, 0.24], uFogCol: lin("#f6cfa2"), uPaper: lin("#f8ead0"), uInk: lin("#7d654f"), uEdge: lin("#ff9a4d"), night: 0.5, stars: 0.10, sky: [lin("#7f7fb4"), lin("#fbd3a0")], tint: [1, 0.70, 0.38], space: [lin("#b98fa6"), lin("#fbdcb4")], spaceStars: 0.05, sun: norm([-0.70, 0.34, 0.52]) },
  dark: { uSunCol: [0.62, 0.80, 1.30], uSkyCol: [0.20, 0.29, 0.54], uGroundCol: [0.09, 0.11, 0.20], uFogCol: lin("#21405c"), uPaper: lin("#4d6075"), uInk: lin("#131c28"), uEdge: lin("#ffcf8a"), night: 1, stars: 1, sky: [lin("#071230"), lin("#26496a")], tint: [0.86, 0.92, 1], space: [lin("#070d20"), lin("#17304a")], spaceStars: 1, sun: norm([-0.55, 0.62, 0.42]) },
};
/* Tingkat kualitas. Laptop: resolusi, kehalusan tepi, efek kamera, bayangan, dan lebatnya rumput.
   HP (LITE): jalur gambar ringan; cast berarti benda diam ikut menjatuhkan bayangan. Kalau yang paling ringan pun masih berat, gambarnya dikunci di 30 per detik supaya geraknya rata. */
const TIERS = [{ ratio: 0.62, samples: 2, post: false, shadow: 1024, detail: 0.18 }, { ratio: 0.80, samples: 2, post: true, shadow: 1024, detail: 0.45 }, { ratio: 1, samples: 4, post: true, shadow: 2048, detail: 1 }];
const LITE = [{ sharp: 0.8, shadow: 512, detail: 0.05, cast: false }, { sharp: 1, shadow: 512, detail: 0.08, cast: true }, { sharp: 1.25, shadow: 1024, detail: 0.12, cast: true }, { sharp: 1.5, shadow: 1024, detail: 0.16, cast: true }, { sharp: 1.8, shadow: 1024, detail: 0.2, cast: true }, { sharp: 2.2, shadow: 1024, detail: 0.25, cast: true }];
const listeners = new Set();
let g = null, kit, pack, planet, ride = null, scene = null, vp = null, eye = [0, 0, 0], failed = false, shift = 0, shiftTo = 0, slide = 0, slideTo = 0, last = 0, time = 0, handle = 0, ratio = 1, tier = 2, canvas, lite = false, W = innerWidth, H = innerHeight, moved = true, resting = false, slow = false, lost = 0, masks = [], maskTimer = 0;
const wanted = () => state.settings.graphics !== "off";
const calm = () => !motionOn();
const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } }, keep = (key, value) => { try { localStorage.setItem(key, value); } catch { /* penyimpanan ditutup */ } };
// HP, tablet, dan komputer yang pernah terbukti berat memakai jalur ringan.
const phone = () => matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, screen.width) <= 760 || (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4;
const light = () => { const mode = state.settings.graphics; return mode === "low" || mode === "auto" && (phone() || recall("ilyxx.english.light") === "1"); };

function start() {
  if (g || failed || !wanted()) return Boolean(g) && wanted();
  lite = lost > 0 || light();
  canvas = document.createElement("canvas"); canvas.id = "world"; canvas.setAttribute("aria-hidden", "true"); document.body.prepend(canvas);
  try { g = createGL(canvas, { lite }); } catch (error) { console.warn("Mode 3D tidak aktif", error); g = null; }
  if (!g) { canvas.remove(); if (!lite) { lost += 1; return start(); } failed = true; return false; }
  // HP kadang mengambil kembali memori gambar. Dunia lalu dibangun ulang dalam jalur ringan, bukan dimatikan.
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); if (event.target !== canvas) return; canvas.remove(); cancelAnimationFrame(handle); handle = 0; g = null; scene = null; planet = null; ride = null; vp = null; lost += 1; failed = lost > 3; document.documentElement.classList.remove("has-world"); setTimeout(() => listeners.forEach((fn) => fn("lost")), 400); });
  kit = createKit(g, { pack: lite ? pack : null, lite }); rank();
  document.documentElement.classList.add("has-world");
  return true;
}
addEventListener("resize", () => { W = innerWidth; H = innerHeight; if (g) { apply(tier); resize(); } moved = true; });
document.addEventListener("visibilitychange", () => { last = 0; settle(); if (!document.hidden) loop(); });
function rank() {
  const mode = state.settings.graphics, [day, saved] = (recall("ilyxx.english.tier3") || "").split(":"), known = day === today() && saved ? clamp(Number(saved) || 0, 0, (lite ? LITE : TIERS).length - 1) : null;
  apply(mode === "high" ? 2 : mode === "low" ? 0 : known ?? 2); trial.locked = mode !== "auto"; settle();
}
function apply(next) {
  tier = next; const level = (lite ? LITE : TIERS)[tier]; g.quality({ samples: level.samples, post: level.post, grass: level.detail, cast: level.cast ?? true }); g.setShadow(level.shadow); planet?.quality(level.detail);
  ratio = lite ? Math.min(devicePixelRatio || 1, level.sharp, Math.sqrt(1.6e6 / (W * H))) : Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(1.55e6 / (W * H))) * level.ratio;
}
function resize() { const w = Math.max(2, Math.round(W * ratio)), h = Math.max(2, Math.round(H * ratio)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; moved = true; } }
/* Kualitas otomatis. Sasarannya kecepatan layar perangkat sendiri: 120 gambar per detik di layar 120 Hz, 60 di layar 60 Hz.
   Yang dilihat adalah berapa banyak gambar yang terlambat, sebab nilai tengah bisa tampak bagus padahal gerakannya tersendat. */
const trial = { samples: [], skip: 0, locked: false, calm: 0, roof: 9, beat: 17, goal: 0 };
function settle(frames = 30) { trial.samples = []; trial.skip = frames; }
function tune(ms) {
  if (trial.locked || ms > 1500 || slow) return; if (trial.skip > 0) { trial.skip -= 1; return; }
  trial.samples.push(ms); if (trial.samples.length < 48) return;
  const list = trial.samples.sort((x, y) => x - y), mean = list.reduce((sum, v) => sum + v, 0) / list.length, top = (lite ? LITE : TIERS).length - 1; trial.samples = [];
  trial.beat = clamp(Math.min(trial.beat, list[5]), 6.5, 17); const goal = lite ? Math.max(trial.beat, trial.goal) : 22.4; // laptop mendahulukan gambar yang tajam, seperti sebelumnya
  if (mean > goal * 1.07) {
    trial.calm = 0;
    // Mode hemat daya bisa membatasi layar ke 30 gambar per detik. Kalau gambarnya sendiri ternyata cepat, kualitas tidak perlu turun.
    if (mean > 30 && world.bench(3) < 12) { trial.locked = true; return; }
    if (tier > 0) { trial.roof = tier - 1; change(tier - 1); return; }
    if (lite && goal < 12) { trial.goal = 16.7; trial.roof = 9; change(1); return; } // 120 tidak terkejar: kejar 60 yang rata dengan gambar lebih tajam
    if (lite) { if (mean > 27) slow = true; } else if (mean > 24) { trial.locked = true; keep("ilyxx.english.light", "1"); } // laptop yang tetap berat memakai jalur ringan pada kunjungan berikutnya
    return;
  }
  if (!lite || mean > goal * 1.03 || tier >= Math.min(top, trial.roof)) return;
  trial.calm += 1; if (trial.calm >= 2) { trial.calm = 0; change(tier + 1); }
}
function change(next) { apply(next); settle(24); keep("ilyxx.english.tier3", `${today()}:${next}`); }
function draw(now) {
  handle = 0; if (!g || !scene || document.hidden || !wanted() || resting) return;
  if (slow && last && now - last < 30) return loop();
  const raw = last ? now - last : 16; last = now; tune(raw); const dt = clamp(raw / 1000, 0.001, 0.13); paint(dt); listeners.forEach((fn) => fn("frame")); loop();
}
function paint(dt) {
  resize(); const quiet = calm(), portrait = W < H * 0.95, before = vp; shift = quiet ? shiftTo : damp(shift, shiftTo, 6, dt); slide = quiet ? slideTo : damp(slide, slideTo, 6, dt);
  // Perangkat lambat tetap bergerak dengan kecepatan yang sama lewat beberapa langkah kecil.
  const steps = Math.ceil(dt / 0.034); for (let i = 0; i < steps; i += 1) { time += dt / steps; scene.update(dt / steps, time, quiet); }
  const cam = scene.camera(portrait), theme = THEMES[document.documentElement.dataset.theme] || THEMES.light, env = scene.env(theme), aspect = canvas.width / canvas.height;
  const view = lookAt(cam.eye, cam.target, cam.up), projection = perspective(cam.fov, aspect, cam.near, cam.far, shift, slide); eye = cam.eye;
  const spin = view.slice(); spin[12] = spin[13] = spin[14] = 0;
  const { shadow, sky, ...rest } = env;
  vp = g.render({ masks, batches: scene.batches(), sprite: scene.air(), view, projection, invert: invert(mat4Mul(projection, spin)), shadow, env: { uGloom: 0, ...rest, uSunCol: theme.uSunCol, uSkyCol: theme.uSkyCol, uGroundCol: theme.uGroundCol, uFogCol: theme.uFogCol, uZen: scene === planet ? theme.space[0] : theme.sky[0], uPaper: theme.uPaper, uInk: theme.uInk, uEdge: theme.uEdge, uNight: theme.night, uCam: cam.eye, uTime: time }, skyEnv: { ...sky, uSunTint: theme.tint } });
  if (!before || vp.some((v, i) => Math.abs(v - before[i]) > 1e-4)) moved = true;
}
function loop() { if (!handle && g && scene) handle = requestAnimationFrame(draw); }

export const world = {
  get ready() { return Boolean(g) && wanted(); }, get scene() { return scene; }, get planet() { return planet; },
  available() { return start(); },
  // Dipanggil sekali sebelum layar pertama: mengambil model siap pakai untuk HP.
  async prepare() { if (wanted() && !pack && light()) pack = await loadPack(); },
  // Benar kalau kamera bergerak sejak terakhir ditanya, jadi pin peta tidak dihitung ulang percuma.
  moved() { const was = moved; moved = false; return was; },
  // Di HP, halaman menu menutupi seluruh dunia. Gambarnya dijeda supaya halaman ringan dan baterai awet.
  rest(on) { resting = on; if (!on) { last = 0; settle(); loop(); } },
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  showPlanet() { if (!start()) return null; if (scene !== planet) this.shut(); if (ride) { ride.free(); ride = null; } planet ||= createPlanet(g, kit, { detail: (lite ? LITE : TIERS)[tier].detail }); scene = planet; moved = true; last = 0; settle(); loop(); return planet; },
  showRide(options) { if (!start()) return null; this.shut(); if (ride) ride.free(); ride = createRide(g, kit, { detail: (lite ? LITE : TIERS)[tier].detail, ...options }); scene = ride; resting = false; last = 0; settle(); loop(); return ride; },
  hide() { if (ride) { ride.free(); ride = null; } scene = null; if (canvas) canvas.style.visibility = "hidden"; },
  unhide() { if (canvas) canvas.style.visibility = ""; },
  // Bagian layar yang tertutup panel; fokus kamera naik ke ruang yang tersisa.
  cover(bottom, right = 0) { shiftTo = clamp(bottom / Math.max(1, H), 0, 0.75); slideTo = -clamp(right / Math.max(1, W), -0.6, 0.75); },
  // Panel buram di depan dunia (kotak DOM). Di HP dunia di baliknya tidak digambar. Panel yang baru muncul ditunggu selesai bergerak dulu.
  shut(boxes = []) {
    clearTimeout(maskTimer); if (!lite) return;
    const next = boxes.filter((b) => b && b.width > 40).map((b) => [((b.left + 9) / W) * 2 - 1, 1 - ((Math.min(b.bottom, H + 20) - 9) / H) * 2, ((b.right - 9) / W) * 2 - 1, 1 - ((b.top + 9) / H) * 2]).filter((b) => b[2] > b[0] && b[3] > b[1]);
    const inside = next.length <= masks.length && next.every((b) => masks.some((m) => b[0] >= m[0] - 0.01 && b[1] >= m[1] - 0.01 && b[2] <= m[2] + 0.01 && b[3] <= m[3] + 0.01));
    if (!inside) { const kept = masks.filter((m) => next.some((b) => b[0] <= m[0] + 0.01 && b[1] <= m[1] + 0.01 && b[2] >= m[2] - 0.01 && b[3] >= m[3] - 0.01)); if (kept.length !== masks.length) { masks = kept; this.step(0.001); } maskTimer = setTimeout(() => { masks = next; }, 650); return; }
    if (JSON.stringify(next) !== JSON.stringify(masks)) { masks = next; this.step(0.001); }
  },
  toScreen(point, normal) { if (!vp || normal && dot(normal, norm(sub(eye, point))) < 0.12) return null; const p = project(vp, point); return p[2] <= 0 || Math.abs(p[0]) > 1.1 || Math.abs(p[1]) > 1.1 ? null : [(p[0] * 0.5 + 0.5) * W, (0.5 - p[1] * 0.5) * H]; },
  graphics(mode) { state.settings.graphics = mode; if (mode === "off") { this.hide(); document.documentElement.classList.remove("has-world"); } else { failed = false; if (g && light() !== lite) { location.reload(); return; } if (start()) { this.unhide(); document.documentElement.classList.add("has-world"); rank(); } } },
  step(dt = 0.016) { if (g && scene) paint(dt); },
  stats: () => ({ lite, tier, ratio, width: canvas?.width, height: canvas?.height, triangles: scene ? Math.round(scene.batches().reduce((sum, item) => sum + (item.visible ? item.triangles : 0), 0)) : 0, draws: scene?.batches().length }),
  // Waktu satu gambar penuh termasuk kerja kartu grafis, untuk pengujian.
  bench(count = 12) { const pixel = new Uint8Array(4), sync = () => g.gl.readPixels(0, 0, 1, 1, g.gl.RGBA, g.gl.UNSIGNED_BYTE, pixel); paint(0.016); sync(); const start_ = performance.now(); for (let i = 0; i < count; i += 1) { paint(0.016); sync(); } return +((performance.now() - start_) / count).toFixed(2); },
  tier(next) { if (next !== undefined && g) { apply(next); trial.locked = true; } return tier; },
};
