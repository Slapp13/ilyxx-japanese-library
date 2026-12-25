// Panggung: satu kanvas di belakang halaman yang menampilkan planet atau perjalanan.
import { createGL } from "./gl.mjs";
import { createKit } from "./train.mjs";
import { createPlanet } from "./planet.mjs";
import { createRide } from "./ride.mjs";
import { mat4Mul, lookAt, perspective, invert, project, hex, norm, sub, dot, damp, clamp } from "./math.mjs";
import { state } from "../store.mjs";

const lin = (c) => hex(c);
const THEMES = {
  light: { uSunCol: [1.72, 1.46, 1.08], uSkyCol: [0.46, 0.60, 0.84], uGroundCol: [0.31, 0.30, 0.25], uFogCol: lin("#dcebee"), uPaper: lin("#f7f2e6"), uInk: lin("#6d7680"), uEdge: lin("#ffc861"), night: 0, stars: 0, sky: [lin("#3f93cf"), lin("#d8ecf2")], tint: [1, 0.93, 0.74], space: [lin("#7cc3e6"), lin("#eef6ee")], spaceStars: 0, sun: norm([-0.62, 0.62, 0.36]) },
  paper: { uSunCol: [2.35, 1.22, 0.56], uSkyCol: [0.58, 0.50, 0.70], uGroundCol: [0.36, 0.26, 0.24], uFogCol: lin("#f6cfa2"), uPaper: lin("#f8ead0"), uInk: lin("#7d654f"), uEdge: lin("#ff9a4d"), night: 0.5, stars: 0.10, sky: [lin("#7f7fb4"), lin("#fbd3a0")], tint: [1, 0.70, 0.38], space: [lin("#b98fa6"), lin("#fbdcb4")], spaceStars: 0.05, sun: norm([-0.70, 0.34, 0.52]) },
  dark: { uSunCol: [0.62, 0.80, 1.30], uSkyCol: [0.20, 0.29, 0.54], uGroundCol: [0.09, 0.11, 0.20], uFogCol: lin("#21405c"), uPaper: lin("#4d6075"), uInk: lin("#131c28"), uEdge: lin("#ffcf8a"), night: 1, stars: 1, sky: [lin("#071230"), lin("#26496a")], tint: [0.86, 0.92, 1], space: [lin("#070d20"), lin("#17304a")], spaceStars: 1, sun: norm([-0.55, 0.62, 0.42]) },
};
/* Tingkat kualitas: resolusi, kehalusan tepi, efek kamera, bayangan, dan lebatnya rumput. */
const TIERS = [{ ratio: 0.62, samples: 2, post: false, shadow: 1024, detail: 0.18 }, { ratio: 0.80, samples: 2, post: true, shadow: 1024, detail: 0.45 }, { ratio: 1, samples: 4, post: true, shadow: 2048, detail: 1 }];
const listeners = new Set();
let g = null, kit, planet, ride = null, scene = null, vp = null, eye = [0, 0, 0], failed = false, shift = 0, shiftTo = 0, slide = 0, slideTo = 0, last = 0, time = 0, handle = 0, ratio = 1, frames = 0, tier = 2, canvas;
const wanted = () => state.settings.graphics !== "off";
const calm = () => !state.settings.motion || matchMedia("(prefers-reduced-motion: reduce)").matches;

function start() {
  if (g || failed || !wanted()) return Boolean(g) && wanted();
  canvas = document.createElement("canvas"); canvas.id = "world"; canvas.setAttribute("aria-hidden", "true"); document.body.prepend(canvas);
  try { g = createGL(canvas); } catch (error) { console.warn("Mode 3D tidak aktif", error); g = null; }
  if (!g) { failed = true; canvas.remove(); return false; }
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); failed = true; g = null; scene = null; canvas.remove(); cancelAnimationFrame(handle); document.documentElement.classList.remove("has-world"); listeners.forEach((fn) => fn("lost")); });
  kit = createKit(g); rank();
  addEventListener("resize", resize); document.addEventListener("visibilitychange", () => { last = 0; if (!document.hidden) loop(); });
  document.documentElement.classList.add("has-world");
  return true;
}
// Tebakan awal dari ukuran layar dan perangkat; sisanya diukur saat berjalan.
function rank() { const mode = state.settings.graphics, small = matchMedia("(max-width: 760px)").matches, weak = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4; let kept = null; try { kept = localStorage.getItem("ilyxx.english.tier"); } catch { /* penyimpanan ditutup */ } apply(mode === "low" ? 0 : mode === "high" ? 2 : kept !== null ? clamp(Number(kept) || 0, 0, 2) : small || weak ? 1 : 2); }
function apply(next) { tier = next; const level = TIERS[tier]; g.quality({ samples: level.samples, post: level.post, grass: level.detail }); g.setShadow(level.shadow); planet?.quality(level.detail); ratio = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(1.55e6 / (innerWidth * innerHeight))) * level.ratio; }
function resize() { if (!g) return; const w = Math.max(2, Math.round(innerWidth * ratio)), h = Math.max(2, Math.round(innerHeight * ratio)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
// Menurunkan kualitas hanya kalau memang membuat gambar lebih lancar, lalu mengingatnya untuk kunjungan berikutnya.
const trial = { samples: [], before: 0, from: 2, locked: false };
function tune(ms) {
  if (trial.locked || ms > 160 || state.settings.graphics !== "auto") return; frames += 1; if (frames < 50) return;
  trial.samples.push(ms); if (trial.samples.length < 60) return;
  const middle = trial.samples.sort((a, b) => a - b)[30]; trial.samples = []; frames = 15;
  if (trial.before) { if (middle > trial.before * 0.86) { apply(trial.from); trial.locked = true; return; } trial.before = 0; }
  if (middle > 20 && tier > 0) { trial.before = middle; trial.from = tier; apply(tier - 1); }
  try { localStorage.setItem("ilyxx.english.tier", String(tier)); } catch { /* penyimpanan ditutup */ }
}
function draw(now) {
  handle = 0; if (!g || !scene || document.hidden || !wanted()) return;
  const raw = last ? now - last : 16; last = now; tune(raw); const dt = clamp(raw / 1000, 0.001, 0.13); paint(dt); listeners.forEach((fn) => fn("frame")); loop();
}
function paint(dt) {
  resize(); const quiet = calm(), portrait = innerWidth < innerHeight * 0.95; shift = quiet ? shiftTo : damp(shift, shiftTo, 6, dt); slide = quiet ? slideTo : damp(slide, slideTo, 6, dt);
  // Perangkat lambat tetap bergerak dengan kecepatan yang sama lewat beberapa langkah kecil.
  const steps = Math.ceil(dt / 0.034); for (let i = 0; i < steps; i += 1) { time += dt / steps; scene.update(dt / steps, time, quiet); }
  const cam = scene.camera(portrait), theme = THEMES[document.documentElement.dataset.theme] || THEMES.light, env = scene.env(theme), aspect = canvas.width / canvas.height;
  const view = lookAt(cam.eye, cam.target, cam.up), projection = perspective(cam.fov, aspect, cam.near, cam.far, shift, slide); eye = cam.eye;
  const spin = view.slice(); spin[12] = spin[13] = spin[14] = 0;
  const { shadow, sky, ...rest } = env;
  vp = g.render({ batches: scene.batches(), sprite: scene.air(), view, projection, invert: invert(mat4Mul(projection, spin)), shadow, env: { uGloom: 0, ...rest, uSunCol: theme.uSunCol, uSkyCol: theme.uSkyCol, uGroundCol: theme.uGroundCol, uFogCol: theme.uFogCol, uZen: scene === planet ? theme.space[0] : theme.sky[0], uPaper: theme.uPaper, uInk: theme.uInk, uEdge: theme.uEdge, uNight: theme.night, uCam: cam.eye, uTime: time }, skyEnv: { ...sky, uSunTint: theme.tint } });
}
function loop() { if (!handle && g && scene) handle = requestAnimationFrame(draw); }

export const world = {
  get ready() { return Boolean(g) && wanted(); }, get scene() { return scene; }, get planet() { return planet; },
  available() { return start(); },
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  showPlanet() { if (!start()) return null; if (ride) { ride.free(); ride = null; } planet ||= createPlanet(g, kit, { detail: TIERS[tier].detail }); scene = planet; last = 0; loop(); return planet; },
  showRide(options) { if (!start()) return null; if (ride) ride.free(); ride = createRide(g, kit, { detail: TIERS[tier].detail, ...options }); scene = ride; last = 0; loop(); return ride; },
  hide() { if (ride) { ride.free(); ride = null; } scene = null; if (canvas) canvas.style.visibility = "hidden"; },
  unhide() { if (canvas) canvas.style.visibility = ""; },
  // Bagian layar yang tertutup panel; fokus kamera naik ke ruang yang tersisa.
  cover(bottom, right = 0) { shiftTo = clamp(bottom / Math.max(1, innerHeight), 0, 0.75); slideTo = -clamp(right / Math.max(1, innerWidth), -0.6, 0.75); },
  toScreen(point, normal) { if (!vp || normal && dot(normal, norm(sub(eye, point))) < 0.12) return null; const p = project(vp, point); return p[2] <= 0 || Math.abs(p[0]) > 1.1 || Math.abs(p[1]) > 1.1 ? null : [(p[0] * 0.5 + 0.5) * innerWidth, (0.5 - p[1] * 0.5) * innerHeight]; },
  graphics(mode) { state.settings.graphics = mode; if (mode === "off") { this.hide(); document.documentElement.classList.remove("has-world"); } else { failed = false; if (start()) { this.unhide(); document.documentElement.classList.add("has-world"); rank(); frames = 0; trial.locked = false; trial.before = 0; trial.samples = []; } } },
  step(dt = 0.016) { if (g && scene) paint(dt); }, // untuk pengujian
  stats: () => ({ tier, ratio, width: canvas?.width, height: canvas?.height, triangles: scene ? Math.round(scene.batches().reduce((sum, item) => sum + (item.visible ? item.triangles : 0), 0)) : 0, draws: scene?.batches().length }),
  // Waktu satu gambar penuh termasuk kerja kartu grafis, untuk pengujian.
  bench(count = 12) { const pixel = new Uint8Array(4), sync = () => g.gl.readPixels(0, 0, 1, 1, g.gl.RGBA, g.gl.UNSIGNED_BYTE, pixel); paint(0.016); sync(); const start_ = performance.now(); for (let i = 0; i < count; i += 1) { paint(0.016); sync(); } return +((performance.now() - start_) / count).toFixed(2); },
  tier(next) { if (next !== undefined && g) { apply(next); trial.locked = true; } return tier; },
};
