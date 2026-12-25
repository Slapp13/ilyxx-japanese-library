// Panggung: satu kanvas di belakang halaman yang menampilkan planet atau perjalanan.
import { createGL } from "./gl.mjs";
import { createKit } from "./train.mjs";
import { createPlanet } from "./planet.mjs";
import { createRide } from "./ride.mjs";
import { mat4Mul, lookAt, perspective, invert, project, hex, norm, sub, dot, damp, clamp } from "./math.mjs";
import { state } from "../store.mjs";

const lin = (c) => hex(c);
const THEMES = {
  light: { uSunCol: [1.42, 1.2, 0.88], uSkyCol: [0.6, 0.74, 0.88], uGroundCol: [0.42, 0.4, 0.34], uFogCol: lin("#dff0ec"), uPaper: lin("#fdf9ee"), uInk: lin("#7f8f98"), uEdge: lin("#f0b64c"), night: 0, stars: 0, sky: [lin("#58afd0"), lin("#dff0ec")], tint: [1, 0.95, 0.8], space: [lin("#a9dbe6"), lin("#f8f1dc")], spaceStars: 0, sun: norm([-0.55, 0.72, -0.35]) },
  paper: { uSunCol: [1.75, 1.05, 0.58], uSkyCol: [0.66, 0.55, 0.6], uGroundCol: [0.42, 0.31, 0.27], uFogCol: lin("#fbdcae"), uPaper: lin("#fbefd6"), uInk: lin("#8d7458"), uEdge: lin("#ed7941"), night: 0.55, stars: 0.12, sky: [lin("#c98a92"), lin("#fbdcae")], tint: [1, 0.72, 0.42], space: [lin("#e6b793"), lin("#fbe9c6")], spaceStars: 0, sun: norm([-0.72, 0.42, 0.45]) },
  dark: { uSunCol: [0.5, 0.62, 0.98], uSkyCol: [0.25, 0.33, 0.55], uGroundCol: [0.13, 0.14, 0.24], uFogCol: lin("#24405a"), uPaper: lin("#5d7387"), uInk: lin("#16212b"), uEdge: lin("#ffcf8a"), night: 1, stars: 1, sky: [lin("#0a1430"), lin("#24405a")], tint: [0.86, 0.92, 1], space: [lin("#0b1226"), lin("#1d3247")], spaceStars: 1, sun: norm([-0.5, 0.7, 0.4]) },
};
const listeners = new Set();
let g = null, kit, planet, ride = null, scene = null, vp = null, eye = [0, 0, 0], failed = false, shift = 0, shiftTo = 0, slide = 0, slideTo = 0, last = 0, time = 0, handle = 0, ratio = 1, frames = 0, shadows = 2048, canvas;
const wanted = () => state.settings.graphics !== "off";
const calm = () => !state.settings.motion || matchMedia("(prefers-reduced-motion: reduce)").matches;

function start() {
  if (g || failed || !wanted()) return Boolean(g) && wanted();
  canvas = document.createElement("canvas"); canvas.id = "world"; canvas.setAttribute("aria-hidden", "true"); document.body.prepend(canvas);
  try { g = createGL(canvas); } catch (error) { console.warn("Mode 3D tidak aktif", error); g = null; }
  if (!g) { failed = true; canvas.remove(); return false; }
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); failed = true; g = null; scene = null; canvas.remove(); cancelAnimationFrame(handle); document.documentElement.classList.remove("has-world"); listeners.forEach((fn) => fn("lost")); });
  kit = createKit(g); shadows = matchMedia("(max-width: 760px)").matches ? 1024 : 2048; g.setShadow(shadows);
  ratio = bestRatio();
  addEventListener("resize", resize); document.addEventListener("visibilitychange", () => { last = 0; if (!document.hidden) loop(); });
  document.documentElement.classList.add("has-world");
  return true;
}
const bestRatio = () => Math.min(devicePixelRatio || 1, state.settings.graphics === "low" ? 0.7 : Math.sqrt(1.7e6 / (innerWidth * innerHeight)));
function resize() { if (!g) return; const w = Math.max(2, Math.round(innerWidth * ratio)), h = Math.max(2, Math.round(innerHeight * ratio)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
// Menurunkan resolusi hanya kalau memang membuat gambar lebih lancar.
const trial = { samples: [], before: 0, from: 0, locked: false };
function tune(ms) {
  if (trial.locked || ms > 120) return; frames += 1; if (frames < 60) return;
  trial.samples.push(ms); if (trial.samples.length < 80) return;
  const middle = trial.samples.sort((a, b) => a - b)[40]; trial.samples = []; frames = 20;
  if (trial.before) { // hasil percobaan sebelumnya
    if (middle > trial.before * 0.88) { ratio = trial.from; trial.locked = true; g.setShadow(ratio < 0.8 ? 1024 : shadows); return resize(); }
    trial.before = 0;
  }
  if (middle > 27 && ratio > 0.55) { trial.before = middle; trial.from = ratio; ratio = Math.max(0.55, ratio * 0.78); g.setShadow(1024); resize(); }
  return undefined;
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
  vp = g.render({ batches: scene.batches(), view, projection, invert: invert(mat4Mul(projection, spin)), shadow: { ...shadow, on: true }, env: { uGloom: 0, ...rest, uSunCol: theme.uSunCol, uSkyCol: theme.uSkyCol, uGroundCol: theme.uGroundCol, uFogCol: theme.uFogCol, uPaper: theme.uPaper, uInk: theme.uInk, uEdge: theme.uEdge, uNight: theme.night, uCam: cam.eye, uTime: time }, skyEnv: { ...sky, uSunTint: theme.tint } });
}
function loop() { if (!handle && g && scene) handle = requestAnimationFrame(draw); }

export const world = {
  get ready() { return Boolean(g) && wanted(); }, get scene() { return scene; }, get planet() { return planet; },
  available() { return start(); },
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  showPlanet() { if (!start()) return null; if (ride) { ride.free(); ride = null; } planet ||= createPlanet(g, kit); scene = planet; last = 0; loop(); return planet; },
  showRide(options) { if (!start()) return null; if (ride) ride.free(); ride = createRide(g, kit, options); scene = ride; last = 0; loop(); return ride; },
  hide() { if (ride) { ride.free(); ride = null; } scene = null; if (canvas) canvas.style.visibility = "hidden"; },
  unhide() { if (canvas) canvas.style.visibility = ""; },
  // Bagian layar yang tertutup panel; fokus kamera naik ke ruang yang tersisa.
  cover(bottom, right = 0) { shiftTo = clamp(bottom / Math.max(1, innerHeight), 0, 0.75); slideTo = -clamp(right / Math.max(1, innerWidth), -0.6, 0.75); },
  toScreen(point, normal) { if (!vp || normal && dot(normal, norm(sub(eye, point))) < 0.12) return null; const p = project(vp, point); return p[2] <= 0 || Math.abs(p[0]) > 1.1 || Math.abs(p[1]) > 1.1 ? null : [(p[0] * 0.5 + 0.5) * innerWidth, (0.5 - p[1] * 0.5) * innerHeight]; },
  graphics(mode) { state.settings.graphics = mode; if (mode === "off") { this.hide(); document.documentElement.classList.remove("has-world"); } else { failed = false; if (start()) { this.unhide(); document.documentElement.classList.add("has-world"); ratio = bestRatio(); frames = 0; trial.locked = false; trial.before = 0; trial.samples = []; } } },
  step(dt = 0.016) { if (g && scene) paint(dt); }, // untuk pengujian
  stats: () => ({ ratio, width: canvas?.width, height: canvas?.height }),
};
