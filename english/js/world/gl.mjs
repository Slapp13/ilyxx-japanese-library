// Mesin WebGL2 kecil untuk English Sidequest. Semua benda digambar oleh satu shader dengan instancing.
import { mat4Mul, ortho, lookAt, add, mul, sub, cross, norm, dot } from "./math.mjs";
import * as S from "./shaders.mjs";
import * as L from "./shaders-lite.mjs";

const V = 11; // angka per titik dari pembuat model: posisi 3, warna 3, bahan, w, arah permukaan 3 (nol = dihitung)
/* Arah permukaan yang halus: sisi yang hampir searah dibaurkan, sudut tajam tetap tajam. */
function smoothNormals(data) {
  const count = data.length / V, near = new Map(), keys = new Array(count), limit = Math.cos((56 * Math.PI) / 180);
  const normal = [];
  for (let i = 0; i < count; i += 3) {
    const p = (k) => [data[(i + k) * V], data[(i + k) * V + 1], data[(i + k) * V + 2]], a = p(0), n = cross(sub(p(1), a), sub(p(2), a));
    normal.push(n);
    if (data[i * V + 8] || data[i * V + 9] || data[i * V + 10]) continue;
    for (let k = 0; k < 3; k += 1) { const q = p(k), key = `${Math.round(q[0] * 1500)},${Math.round(q[1] * 1500)},${Math.round(q[2] * 1500)}`; keys[i + k] = key; if (!near.has(key)) near.set(key, []); near.get(key).push(n); }
  }
  for (let i = 0; i < count; i += 1) {
    if (!keys[i]) continue;
    const own = norm(normal[Math.floor(i / 3)]); let sum = [0, 0, 0];
    for (const n of near.get(keys[i])) { const d = dot(norm(n), own); if (Math.abs(d) > limit) sum = add(sum, n, Math.sign(d)); }
    const n = norm(sum); data[i * V + 8] = n[0]; data[i * V + 9] = n[1]; data[i * V + 10] = n[2];
  }
  return data;
}
function pack(data) { // 24 byte per titik
  const count = data.length / V, bytes = new ArrayBuffer(count * 24), f = new Float32Array(bytes), s = new Int8Array(bytes), u = new Uint8Array(bytes), byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < count; i += 1) { const a = i * V, b = i * 24; f[i * 6] = data[a]; f[i * 6 + 1] = data[a + 1]; f[i * 6 + 2] = data[a + 2]; for (let k = 0; k < 3; k += 1) { s[b + 12 + k] = Math.round(data[a + 8 + k] * 127); u[b + 16 + k] = byte(data[a + 3 + k]); } s[b + 15] = -127; u[b + 19] = byte(data[a + 7]); f[i * 6 + 5] = data[a + 6]; }
  return bytes;
}
/* Titik yang sama persis dipakai bersama, sehingga kartu grafis bekerja jauh lebih sedikit. */
function weld(bytes) {
  const words = new Uint32Array(bytes), count = words.length / 6, size = 2 ** Math.ceil(Math.log2(count * 2 + 2)), table = new Int32Array(size).fill(-1), index = new Uint32Array(count), out = new Uint32Array(words.length); let used = 0;
  for (let i = 0; i < count; i += 1) {
    const o = i * 6; let h = 2166136261; for (let k = 0; k < 6; k += 1) h = Math.imul(h ^ words[o + k], 16777619) ^ (h >>> 13); let at = (h >>> 0) & (size - 1);
    for (;;) { const id = table[at]; if (id < 0) { table[at] = used; out.set(words.subarray(o, o + 6), used * 6); index[i] = used; used += 1; break; } const q = id * 6; if (out[q] === words[o] && out[q + 1] === words[o + 1] && out[q + 2] === words[o + 2] && out[q + 3] === words[o + 3] && out[q + 4] === words[o + 4] && out[q + 5] === words[o + 5]) { index[i] = id; break; } at = (at + 1) & (size - 1); }
  }
  return { points: out.slice(0, used * 6), index };
}
/* Bentuk siap unggah: 24 byte per titik dan daftar segitiga. Dipakai di perangkat dan oleh tools/bake-models.mjs. */
export function shapeData(data, index) { if (index) return { points: new Uint32Array(pack(data)), index }; return weld(pack(smoothNormals(data))); }

/* lite: jalur HP. Gambar langsung ke layar (tepi dihaluskan oleh perangkat sendiri), tanpa kanvas antara dan efek kamera. */
export function createGL(canvas, { lite = false } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: lite, alpha: false, depth: lite, powerPreference: "high-performance", stencil: false });
  if (!gl) return null;
  // Semua shader dikirim dulu, baru hasilnya diperiksa, supaya perangkat bisa menyusunnya bersamaan.
  const send = (vs, fs) => { const program = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, source]) => { const shader = gl.createShader(type); gl.shaderSource(shader, lite ? source.replace("#version 300 es", "#version 300 es\n#define LITE") : source); gl.compileShader(shader); gl.attachShader(program, shader); return shader; }); gl.linkProgram(program); return { program, parts }; };
  const settle = ({ program, parts }) => {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(parts.map((shader) => gl.getShaderInfoLog(shader)).join("\n") || gl.getProgramInfoLog(program));
    const u = {}; for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i -= 1) { const info = gl.getActiveUniform(program, i); u[info.name] = [gl.getUniformLocation(program, info.name), info.type]; }
    return { program, u };
  };
  const [main, depth, sky, sprite, maker, ...extra] = [lite ? [L.LITE_VERTEX, L.LITE_PLAIN] : [S.VERTEX, S.FRAGMENT], [S.VERTEX.replace("#version 300 es", "#version 300 es\n#define DEPTH"), S.DEPTH_FRAGMENT], [S.SCREEN, S.SKY], [S.SPRITE_VERTEX, S.SPRITE_FRAGMENT], [S.SCREEN, S.DETAIL], ...(lite ? [[L.LITE_VERTEX, L.LITE_RICH], [L.LITE_VERTEX, L.LITE_GOO], [L.LITE_VERTEX, L.LITE_FIELD], [L.MASK_VERTEX, S.DEPTH_FRAGMENT], [S.SCREEN, L.LITE_SPACE]] : [[S.SCREEN, S.BLUR], [S.SCREEN, S.BRIGHT], [S.SCREEN, S.SMEAR], [S.SCREEN, S.FINAL]])].map((pair) => send(...pair)).map(settle);
  const [blur, bright, smear, final] = extra, family = lite ? [main, ...extra.slice(0, 3)] : [main], mask = lite ? extra[3] : null, space = lite ? extra[4] : null; // urutan gambar di HP: benda dulu, tanah paling akhir, supaya piksel yang tertutup tidak dihitung
  function use(shader, values) {
    gl.useProgram(shader.program);
    for (const [name, value] of Object.entries(values)) {
      const slot = shader.u[name]; if (!slot) continue;
      if (slot[1] === gl.FLOAT) gl.uniform1f(slot[0], value);
      else if (slot[1] === gl.FLOAT_VEC2) gl.uniform2fv(slot[0], value);
      else if (slot[1] === gl.FLOAT_VEC3) gl.uniform3fv(slot[0], value);
      else if (slot[1] === gl.FLOAT_VEC4) gl.uniform4fv(slot[0], value);
      else if (slot[1] === gl.FLOAT_MAT4) gl.uniformMatrix4fv(slot[0], false, value);
      else gl.uniform1i(slot[0], value);
    }
  }
  const empty = gl.createVertexArray();
  const screen = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const bindTexture = (unit, texture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); };
  const options = (filter, wrap) => { for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? filter : gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, key, value); };

  const look = { samples: 4, post: true, grass: 1, cast: true }; // cast: benda diam ikut menjatuhkan bayangan
  const N = 18; // float per benda: posisi 3, putaran 4, skala 3, warna 4, data 4
  function mesh(shape, keep) { // shape: hasil shapeData
    const { points, index } = shape, buffer = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); const raw = keep ? new Int8Array(points.slice().buffer) : null; gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    // Kelompok bahan: 0 biasa, 1 papan huruf dan bulu, 2 Hening, 3 tanah dan air.
    let group = 0; if (lite) { const mats = new Float32Array(points.buffer, points.byteOffset, points.length), first = Math.floor(mats[5] + 0.5); if (first === 8 || first === 4) group = 3; else for (let i = 5; i < mats.length; i += 6) { const mat = Math.floor(mats[i] + 0.5); if (mat === 6) { group = 2; break; } if (mat === 5 || mat === 9 || mat === 10) group = 1; } }
    const item = { group, buffer, count: index.length, index: null, type: index instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT };
    // Nilai hidup per titik (0 sampai 1) bisa diperbarui untuk medan planet.
    if (keep) item.setLife = (value) => { for (let i = 0; i < raw.length / 24; i += 1) raw[i * 24 + 15] = Math.round(value(i) * 127); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, raw); };
    { item.index = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, item.index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); }
    return item;
  }
  // ghost: benda yang hanya menjatuhkan bayangan (misalnya awan).
  function batch(shape, capacity = 64, { shadow = true, dynamic = true, ghost = false, thin = false, moves = false } = {}) {
    const made = look.grass;
    const vao = gl.createVertexArray(), buffer = gl.createBuffer(); let data = new Float32Array(capacity * N), count = 0, dirty = true, room = capacity;
    const bind = () => {
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, shape.buffer);
      for (let i = 0; i < 9; i += 1) gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 24, 20);
      if (shape.index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, shape.index);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      [[4, 3, 0], [5, 4, 12], [6, 3, 28], [7, 4, 40], [8, 4, 56]].forEach(([at, size, offset]) => { gl.vertexAttribPointer(at, size, gl.FLOAT, false, N * 4, offset); gl.vertexAttribDivisor(at, 1); });
      gl.bindVertexArray(null);
    };
    bind();
    const self = {
      shadow, ghost, moves, group: shape.group, visible: true, get count() { return count; }, get triangles() { return (shape.count / 3) * (thin ? Math.floor(count * Math.min(1, look.grass / made)) : count); },
      clear() { count = 0; dirty = true; return self; },
      add(pos, rot, scale = 1, tint = null, life = -1, phase = 0, pop = 0, glow = 0) {
        if (count >= room) { room *= 2; const bigger = new Float32Array(room * N); bigger.set(data); data = bigger; bind(); }
        const o = count * N; count += 1; dirty = true;
        data[o] = pos[0]; data[o + 1] = pos[1]; data[o + 2] = pos[2];
        data[o + 3] = rot[0]; data[o + 4] = rot[1]; data[o + 5] = rot[2]; data[o + 6] = rot[3];
        if (typeof scale === "number") { data[o + 7] = scale; data[o + 8] = scale; data[o + 9] = scale; } else { data[o + 7] = scale[0]; data[o + 8] = scale[1]; data[o + 9] = scale[2]; }
        if (tint) { data[o + 10] = tint[0]; data[o + 11] = tint[1]; data[o + 12] = tint[2]; data[o + 13] = tint[3] ?? 1; } else data[o + 13] = 0;
        data[o + 14] = life; data[o + 15] = phase; data[o + 16] = pop; data[o + 17] = glow;
        return self;
      },
      draw() {
        const show = thin ? Math.floor(count * Math.min(1, look.grass / made)) : count; if (!show || !self.visible) return;
        gl.bindVertexArray(vao);
        if (dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * N); dirty = false; }
        if (shape.index) gl.drawElementsInstanced(gl.TRIANGLES, shape.count, shape.type, 0, show); else gl.drawArraysInstanced(gl.TRIANGLES, 0, shape.count, show);
      },
      free() { gl.deleteBuffer(buffer); gl.deleteVertexArray(vao); },
    };
    return self;
  }
  const freeMesh = (item) => { gl.deleteBuffer(item.buffer); if (item.index) gl.deleteBuffer(item.index); };

  /* Kepulan dan percikan: posisi 3 + ukuran, warna 3 + alfa, jenis, putaran, acak, lebar */
  function sprites() {
    const vao = gl.createVertexArray(), buffer = gl.createBuffer(), room = 900, data = new Float32Array(room * 12); let list = [];
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i += 1) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    return {
      clear() { list = []; },
      add(pos, size, tone, alpha, kind = 0, turn = 0, seed = 0, wide = 1) { if (list.length < room) list.push([pos[0], pos[1], pos[2], size, tone[0], tone[1], tone[2], alpha, kind, turn, seed, wide]); },
      draw(eye) {
        if (!list.length) return;
        for (const s of list) s.far = (s[0] - eye[0]) ** 2 + (s[1] - eye[1]) ** 2 + (s[2] - eye[2]) ** 2;
        list.sort((a, b) => b.far - a.far); list.forEach((s, i) => { for (let k = 0; k < 12; k += 1) data[i * 12 + k] = s[k]; });
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, list.length * 12); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, list.length);
      },
      free() { gl.deleteBuffer(buffer); gl.deleteVertexArray(vao); },
    };
  }

  /* Tekstur huruf: 128 slot, 256 x 64 piksel per slot. Slot 120 ke atas tetap. */
  const atlas = gl.createTexture(), pad = document.createElement("canvas"); pad.width = 256; pad.height = 64;
  const pen = pad.getContext("2d", { willReadFrequently: true });
  gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 1024, 2048); options(gl.LINEAR, gl.CLAMP_TO_EDGE);
  let slot = 0; const written = new Map(), FACE = '"Lilita One"';
  function label(text, fixed) { const at = fixed ?? (slot = (slot + 1) % 120); written.set(at, text); write(text, at); return at; }
  // Font bisa selesai diunduh setelah papan pertama tertulis, jadi papan itu ditulis ulang.
  document.fonts?.load?.(`400 50px ${FACE}`).then((faces) => { if (faces.length && !gl.isContextLost()) written.forEach(write); }).catch(() => {});
  function write(text, at) {
    pen.fillStyle = "#000"; pen.fillRect(0, 0, 256, 64); pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "middle";
    let size = 58; do { pen.font = `400 ${size}px ${FACE},"Arial Black","Segoe UI",sans-serif`; size -= 3; } while (pen.measureText(text).width > 236 && size > 14);
    if (text.length < 3) { pen.save(); pen.translate(128, 35); pen.scale(2.3, 1); pen.fillText(text, 0, 0); pen.restore(); } else pen.fillText(text, 128, 35);
    const rgba = pen.getImageData(0, 0, 256, 64).data, one = new Uint8Array(256 * 64); for (let i = 0; i < one.length; i += 1) one[i] = rgba[i * 4];
    bindTexture(1, atlas); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, (at % 4) * 256, Math.floor(at / 4) * 64, 256, 64, gl.RED, gl.UNSIGNED_BYTE, one);
  }

  const lifeTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, lifeTexture); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 84, 1); options(gl.NEAREST, gl.CLAMP_TO_EDGE);
  function setLife(values) { bindTexture(2, lifeTexture); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 84, 1, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from(values, (v) => Math.round(v * 255))); }

  /* Tekstur detail digambar sekali oleh kartu grafis, jadi tidak ada berkas gambar yang diunduh. */
  const detail = gl.createTexture(), brush = gl.createFramebuffer();
  { const size = lite ? 256 : 512; bindTexture(3, detail); gl.texStorage2D(gl.TEXTURE_2D, lite ? 9 : 10, gl.RGBA8, size, size); options(gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
    const sharp = !lite && gl.getExtension("EXT_texture_filter_anisotropic"); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, brush); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, detail, 0); gl.viewport(0, 0, size, size); gl.disable(gl.DEPTH_TEST); use(maker, {}); screen(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteProgram(maker.program); }

  let shadowSize = 0; const shadowMap = gl.createTexture(), shadowTarget = gl.createFramebuffer();
  function setShadow(size) {
    if (size === shadowSize) return; shadowSize = size;
    bindTexture(0, shadowMap); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); options(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  setShadow(1024);

  /* Kanvas antara: gambar halus (MSAA) lalu versi kabur dan pendar yang lebih kecil. */
  const target = () => lite ? null : ({ texture: gl.createTexture(), frame: gl.createFramebuffer(), w: 0, h: 0 }), scene = target(), soft = target(), glowA = target(), glowB = target();
  const rough = { frame: gl.createFramebuffer(), color: gl.createRenderbuffer(), depth: gl.createRenderbuffer(), key: "" };
  function fit(item, w, h) { if (item.w === w && item.h === h) return; item.w = w; item.h = h; bindTexture(4, item.texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); options(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, item.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, item.texture, 0); }
  function prepare(w, h) {
    const samples = Math.min(look.samples, gl.getParameter(gl.MAX_SAMPLES)), key = [w, h, samples].join(); fit(scene, w, h); if (look.post) { fit(soft, Math.max(1, w >> 1), Math.max(1, h >> 1)); fit(glowA, Math.max(1, w >> 2), Math.max(1, h >> 2)); fit(glowB, Math.max(1, w >> 2), Math.max(1, h >> 2)); }
    if (rough.key === key) return; rough.key = key; gl.bindFramebuffer(gl.FRAMEBUFFER, rough.frame);
    for (const [buffer, format, slot_] of [[rough.color, gl.RGBA8, gl.COLOR_ATTACHMENT0], [rough.depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, buffer); if (samples > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot_, gl.RENDERBUFFER, buffer); }
  }
  const pass = (shader, from, to, values) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame); gl.viewport(0, 0, to.w, to.h); bindTexture(4, from.texture); use(shader, { uScene: 4, ...values }); screen(); };

  function render({ masks = [], batches, sprite: air, view, projection, invert, env, skyEnv, shadow }) {
    // Pusat bayangan mengikuti kisi piksel supaya tepinya tidak bergetar saat kamera bergerak.
    const up = Math.abs(env.uSun[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], side = norm(cross(up, env.uSun)), top = cross(env.uSun, side), texel = (shadow.radius * 2) / shadowSize, snap = (axis) => Math.round(dot(shadow.center, axis) / texel) * texel - dot(shadow.center, axis);
    const center = add(add(shadow.center, side, snap(side)), top, snap(top)), eye = add(center, mul(env.uSun, 60)), shadowVP = mat4Mul(ortho(shadow.radius, 1, 130), lookAt(eye, center, up)), vp = mat4Mul(projection, view), w = canvas.width, h = canvas.height;
    if (!lite) prepare(w, h);
    const values = { ...env, uVP: vp, uShadowVP: shadowVP, uFine: look.grass > 0.6 ? 1 : 0, uShadow: 0, uAtlas: 1, uLife: 2, uDetail: 3 };
    bindTexture(1, atlas); bindTexture(2, lifeTexture); bindTexture(3, detail); bindTexture(4, null); bindTexture(5, null); bindTexture(6, null); bindTexture(0, null);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget); gl.viewport(0, 0, shadowSize, shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT); use(depth, values);
    for (const item of batches) if (item.shadow && (look.cast || item.moves)) item.draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, lite ? null : rough.frame); gl.viewport(0, 0, w, h); if (lite) gl.clearColor(...env.uFogCol, 1); gl.clear(gl.DEPTH_BUFFER_BIT | (lite ? gl.COLOR_BUFFER_BIT : 0)); bindTexture(0, shadowMap);
    if (lite) { values.uPix = 2 / (projection[5] * h); if (masks.length) { gl.colorMask(false, false, false, false); gl.bindVertexArray(empty); for (const box of masks) { use(mask, { uBox: box }); gl.drawArrays(gl.TRIANGLES, 0, 6); } gl.colorMask(true, true, true, true); } family.forEach((shader, group) => { let ready = false; for (const item of batches) if (item.group === group && !item.ghost && item.visible && item.count) { if (!ready) { use(shader, values); ready = true; } item.draw(); } }); }
    else { use(main, values); for (const item of batches) if (!item.ghost) item.draw(); }
    gl.depthFunc(gl.LEQUAL); use(lite && env.uPlanet > 0.5 ? space : sky, { ...skyEnv, uGloom: env.uGloom, uInv: invert, uCam: env.uCam, uSun: env.uSun, uTime: env.uTime, uPlanet: env.uPlanet, uDetail: 3 }); screen(); gl.depthFunc(gl.LESS);
    if (air) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); use(sprite, { ...values, uRight: [view[0], view[4], view[8]], uUp: [view[1], view[5], view[9]] }); air.draw(env.uCam); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (lite) { gl.bindVertexArray(null); return vp; }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rough.frame); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.frame); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST);
    if (look.post) { pass(blur, scene, soft, { uStep: [1.5 / w * (h / 760), 1.5 / h * (h / 760)] }); pass(bright, scene, glowA, { uStep: [1 / w, 1 / h] }); for (let i = 0; i < 2; i += 1) { pass(smear, glowA, glowB, { uStep: [(1 + i * 1.6) / glowA.w, 0] }); pass(smear, glowB, glowA, { uStep: [0, (1 + i * 1.6) / glowA.h] }); } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); bindTexture(4, scene.texture); bindTexture(5, soft.texture); bindTexture(6, glowA.texture);
    use(final, { uScene: 4, uSoft: 5, uBloom: 6, uPost: look.post ? 1 : 0, uGloom: env.uGloom, uNight: env.uNight, uAspect: w / h }); screen(); gl.bindVertexArray(null);
    return vp;
  }
  return { gl, lite, canvas, mesh, batch, sprites, freeMesh, label, setLife, setShadow, render, quality(next) { Object.assign(look, next); rough.key = ""; }, look };
}
