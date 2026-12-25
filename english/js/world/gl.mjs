// Mesin WebGL2 kecil untuk English Sidequest. Semua benda digambar oleh satu shader dengan instancing.
import { mat4Mul, ortho, lookAt, add, mul } from "./math.mjs";

/* Bahan (aMat): 0 biasa, 1 bergoyang tertiup angin, 2 jendela yang menyala saat gelap, 3 mengilap,
   4 air, 5 papan huruf, 6 tinta Hening, 7 selalu menyala, 8 medan (terrain). */
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform mat4 uVP, uShadowVP; uniform vec3 uCam, uSun, uFocus; uniform float uTime, uBend, uFront, uPlanet, uGloom; uniform sampler2D uLife;`;
const VERTEX = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aCol; layout(location=2) in float aMat;
layout(location=3) in vec3 iPos; layout(location=4) in vec4 iRot; layout(location=5) in vec3 iScl; layout(location=6) in vec4 iTint; layout(location=7) in vec4 iData;
uniform float uDepthPass;
out vec3 vWorld; flat out vec3 vCol; out float vLife; flat out int vMat; out float vAO; out vec3 vLocal; out vec3 vUV; out vec4 vShadow; flat out float vGlow;
vec3 rot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
float lifeAt(float s){ s = clamp(s, 0.0, 83.99); float a = texelFetch(uLife, ivec2(int(s),0), 0).r, b = texelFetch(uLife, ivec2(min(int(s)+1,83),0), 0).r; return mix(a, b, smoothstep(0.35, 0.65, fract(s))); }
/* iData: x koordinat hidup (-1 = selalu hidup, -2 sampai -3 = nilai hidup 0 sampai 1), y fase atau slot huruf, z 1 = muncul dengan memantul, w menyala */
void main(){
  vMat = int(aMat + 0.5); vec3 p = aPos; float s = iData.x;
  if (vMat == 8) s = (aMat - 8.0)*1000.0;
  float life = 1.0; float az = vMat == 8 ? aPos.z + iPos.z : iPos.z, ax = vMat == 8 ? aPos.x : iPos.x;
  if (s > -0.5) life = uPlanet > 0.5 ? lifeAt(s) : smoothstep(-1.5, 2.5, uFront - az + sin(ax*1.7)*0.8);
  else if (s < -1.5) life = -s - 2.0;
  if (iData.z > 0.5) { float t = clamp(life, 0.0, 1.0); p *= t <= 0.0 ? 0.0 : 1.0 + (1.0-t)*sin(t*9.0)*0.7 - pow(1.0-t, 3.0); p.y *= mix(1.6, 1.0, t); }
  vLocal = p; vAO = p.y;
  if (vMat == 1) { float w = sin(uTime*1.6 + iData.y*6.28 + p.y*0.8)*0.05*max(p.y, 0.0); p.x += w; p.z += w*0.6; }
  if (vMat == 6) { p *= 1.0 + 0.10*sin(p.y*7.0 + uTime*3.1)*sin(p.x*6.0 - uTime*2.3)*sin(p.z*6.5 + uTime*2.7) + 0.035*sin(uTime*2.0); }
  vec3 world = iPos + rot(iRot, p * iScl);
  if (vMat == 4) { float w = sin(world.x*1.3 + uTime*1.1)*cos(world.z*1.1 - uTime*0.9)*0.05; world += (uPlanet > 0.5 ? normalize(world) : vec3(0,1,0))*w; }
  vWorld = world; vUV = vec3(aCol.xy, iData.y); vCol = aMat > 4.5 && aMat < 5.5 ? iTint.rgb : mix(aCol, iTint.rgb, iTint.a);
  vLife = life; vGlow = iData.w;
  vShadow = uShadowVP * vec4(world, 1.0);
  if (uDepthPass > 0.5) { gl_Position = vShadow; return; }
  if (uPlanet < 0.5) { float d = world.z - uFocus.z, e = world.x - uFocus.x; world.y -= (d*d + e*e*0.6)*uBend; }
  gl_Position = uVP * vec4(world, 1.0);
}`;
const FRAGMENT = `${COMMON}
in vec3 vWorld; flat in vec3 vCol; in float vLife; flat in int vMat; in float vAO; in vec3 vLocal; in vec3 vUV; in vec4 vShadow; flat in float vGlow;
uniform sampler2DShadow uShadow; uniform sampler2D uAtlas; uniform vec3 uSunCol, uSkyCol, uGroundCol, uFogCol, uPaper, uInk, uEdge; uniform float uNight, uFogNear, uFogFar, uFade;
out vec4 frag;
float shade(vec3 n){ vec3 c = vShadow.xyz*0.5 + 0.5; if (c.x<0.0||c.x>1.0||c.y<0.0||c.y>1.0||c.z>1.0) return 1.0; c.z -= 0.0012 + 0.002*(1.0 - max(dot(n,uSun),0.0)); vec2 t = 1.0/vec2(textureSize(uShadow,0)); float s = 0.0;
  s += texture(uShadow, vec3(c.xy + t*vec2(-0.7,-0.3), c.z)); s += texture(uShadow, vec3(c.xy + t*vec2(0.3,-0.7), c.z)); s += texture(uShadow, vec3(c.xy + t*vec2(0.7,0.3), c.z)); s += texture(uShadow, vec3(c.xy + t*vec2(-0.3,0.7), c.z)); return s*0.25; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld))), v = normalize(uCam - vWorld);
  if (dot(n, v) < 0.0) n = -n;
  vec3 up = uPlanet > 0.5 ? normalize(vWorld) : vec3(0.0,1.0,0.0), col = vCol*vCol; float life = clamp(vLife, 0.0, 1.0), board = 0.0;
  if (vMat == 5) { vec2 cell = vec2(mod(vUV.z, 4.0), floor(vUV.z/4.0)); float a = vUV.x < 0.0 ? 0.0 : texture(uAtlas, (cell + vUV.xy)/vec2(4.0,32.0)).r; board = a; float grain = 0.92 + 0.08*sin(vLocal.z*60.0 + sin(vLocal.x*9.0)*2.0); col = mix(col*grain, vec3(0.035,0.045,0.065), a); }
  if (vMat == 6) { float r = pow(1.0 - max(dot(n,v),0.0), 2.0); frag = vec4(mix(vec3(0.012,0.010,0.022), vec3(0.42,0.22,0.72), r*0.75 + vGlow*0.6), 1.0); frag.rgb = sqrt(frag.rgb); return; }
  if (vMat == 4) { vec3 nn = normalize(n + 0.10*vec3(sin(vWorld.x*5.0+uTime*1.7), 0.0, sin(vWorld.z*6.0-uTime*1.3))); float f = pow(1.0 - max(dot(nn,v),0.0), 3.0); col = mix(col, uSkyCol*0.8, 0.08 + 0.45*f); col += uSunCol*pow(max(dot(reflect(-uSun,nn),v),0.0), 60.0)*0.9; }
  float sun = max(dot(n, uSun), 0.0), sh = sun > 0.0 ? shade(n) : 0.0;
  float ao = vMat == 8 || vMat == 4 ? 1.0 : mix(0.62, 1.0, smoothstep(-0.02, 0.38, vAO));
  vec3 light = mix(uGroundCol, uSkyCol, 0.5 + 0.5*dot(n, up))*ao + uSunCol*(smoothstep(0.0, 0.55, sun)*sh);
  vec3 lit = col*light;
  if (vMat == 1) lit += col*uSunCol*0.22*pow(max(dot(-v, uSun),0.0), 3.0);
  if (vMat == 3) lit += uSunCol*pow(max(dot(normalize(uSun+v), n),0.0), 40.0)*0.7*sh + uSkyCol*0.12;
  if (vMat == 2) lit = mix(lit, vec3(1.0,0.72,0.30)*1.25, uNight*0.95*life);
  if (vMat == 7) lit = col*1.35;
  lit += col*vGlow*1.4*(1.0 - board);
  float dist = length(uCam - vWorld), fog = smoothstep(uFogNear, uFogFar, dist); lit = mix(lit, uFogCol*uFogCol, fog);
  lit *= 0.78; lit = (lit*(2.51*lit + 0.03))/(lit*(2.43*lit + 0.59) + 0.14); lit = mix(vec3(dot(lit, vec3(0.3,0.6,0.1))), lit, 1.16); vec3 show = sqrt(clamp(lit, 0.0, 1.0));
  /* Bagian dunia yang belum tertulis tampil sebagai peta kertas: garis kontur dan arsiran pensil. */
  if (life < 0.999) {
    float d = (dot(n, uSun)*0.5 + 0.5)*mix(0.70, 1.0, sh), h = abs(fract((vWorld.x + vWorld.y*1.3 + vWorld.z*0.8)*3.0) - 0.5)*2.0, ink = 0.30*(1.0 - smoothstep(0.30, 0.52, d))*smoothstep(0.45, 0.6, h);
    if (vMat == 8) { float y = (uPlanet > 0.5 ? length(vWorld) : vWorld.y + dot((vWorld.xz - uFocus.xz)*(vWorld.xz - uFocus.xz), vec2(0.6,1.0))*uBend)*2.6, w = fwidth(y); ink = max(ink, 0.42*(1.0 - smoothstep(0.6*w, 1.7*w, abs(fract(y - 0.5) - 0.5)))*smoothstep(0.55, 0.15, w)); }
    vec3 paper = uPaper*mix(0.80, 1.0, smoothstep(0.15, 0.85, d)); if (vMat == 4) paper = mix(paper, uInk, 0.22 + 0.14*step(0.6, fract(vWorld.z*1.4 + sin(vWorld.x*1.6 + uTime*0.6)*0.35)));
    paper = mix(paper, uInk, ink); paper = mix(paper, uFogCol, fog);
    show = mix(paper, show, smoothstep(0.42, 0.58, life)); show = mix(show, uEdge, 0.85*(1.0 - fog)*smoothstep(0.09, 0.0, abs(life - 0.5)));
  }
  frag = vec4(show*(1.0 - uGloom*0.42), 1.0);
}`;
const SKY_VERTEX = `#version 300 es
precision highp float; const vec2 P[3] = vec2[3](vec2(-1,-1), vec2(3,-1), vec2(-1,3)); uniform mat4 uInv; out vec3 vRay;
void main(){ vec2 p = P[gl_VertexID]; gl_Position = vec4(p, 0.9999, 1.0); vec4 a = uInv*vec4(p, 1.0, 1.0), b = uInv*vec4(p, -1.0, 1.0); vRay = a.xyz/a.w - b.xyz/b.w; }`;
const SKY_FRAGMENT = `#version 300 es
precision highp float; in vec3 vRay; out vec4 frag;
uniform vec3 uCam, uSun, uTop, uLow, uSunTint; uniform float uTime, uStars, uAurora, uPlanet, uRadius, uGloom, uHorizon;
float hash(vec3 p){ p = fract(p*vec3(443.897,441.423,437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x+p.y)*p.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); float a = hash(vec3(i,1.0)), b = hash(vec3(i+vec2(1,0),1.0)), c = hash(vec3(i+vec2(0,1),1.0)), d = hash(vec3(i+vec2(1,1),1.0)); return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
void main(){
  vec3 r = normalize(vRay); float h = uPlanet > 0.5 ? 0.5 + 0.5*r.y : clamp(r.y*1.5 + 0.10 + uHorizon, 0.0, 1.0);
  vec3 c = mix(uLow, uTop, pow(h, 0.75));
  vec3 g = floor(r*110.0); float s = hash(g); vec3 q = fract(r*110.0) - 0.5; c += uStars*step(0.9962, s)*smoothstep(0.30, 0.0, length(q))*(0.6 + 0.4*sin(uTime*2.0 + s*900.0));
  float sd = max(dot(r, uSun), 0.0); c += uSunTint*(pow(sd, 900.0)*2.0 + pow(sd, 12.0)*0.16); c = mix(c, uSunTint*1.05, smoothstep(0.9975, 0.9981, sd));
  if (uPlanet < 0.5) { float a = atan(r.x, r.z); float band = n2(vec2(a*5.0 + uTime*0.012, r.y*16.0)) * smoothstep(0.02, 0.22, r.y) * smoothstep(0.75, 0.25, r.y); c = mix(c, vec3(1.0)*mix(0.35, 1.0, 1.0-uStars), smoothstep(0.52, 0.60, band)*0.55); }
  if (uAurora > 0.01) { float a = atan(r.x, r.z)*3.0, w = n2(vec2(a*1.6 + uTime*0.25, uTime*0.12))*0.35; float y = r.y - 0.16 - w*0.7; float cur = smoothstep(0.0, 0.05, y)*exp(-y*6.5)*(0.55 + 0.45*n2(vec2(a*14.0, uTime*0.6))); c += uAurora*cur*mix(vec3(0.15,0.95,0.62), vec3(0.62,0.30,0.95), clamp(y*2.6,0.0,1.0)); }
  if (uPlanet > 0.5) { float b = dot(-uCam, r); vec3 near = uCam + r*b; float d = length(near)/uRadius; float halo = exp(-max(d - 1.0, 0.0)*7.5)*step(0.0, b); float lit = 0.35 + 0.65*max(dot(normalize(near), uSun)*0.6 + 0.4, 0.0); c += halo*lit*uSunTint*vec3(0.50,0.72,0.95)*mix(0.26, 0.62, uStars); }
  c *= 1.0 - uGloom*0.6; c += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5)/255.0; frag = vec4(c, 1.0);
}`;

export function createGL(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", stencil: false });
  if (!gl) return null;
  const compile = (vs, fs) => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program));
    const u = {}; for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i -= 1) { const info = gl.getActiveUniform(program, i); u[info.name] = [gl.getUniformLocation(program, info.name), info.type]; }
    return { program, u };
  };
  const main = compile(VERTEX, FRAGMENT), sky = compile(SKY_VERTEX, SKY_FRAGMENT);
  function set(shader, values) {
    for (const [name, value] of Object.entries(values)) {
      const slot = shader.u[name]; if (!slot) continue;
      if (slot[1] === gl.FLOAT) gl.uniform1f(slot[0], value);
      else if (slot[1] === gl.FLOAT_VEC3) gl.uniform3fv(slot[0], value);
      else if (slot[1] === gl.FLOAT_MAT4) gl.uniformMatrix4fv(slot[0], false, value);
      else gl.uniform1i(slot[0], value);
    }
  }
  const N = 18; // float per benda: posisi 3, putaran 4, skala 3, warna 4, data 4
  const meshes = new Set();
  function mesh(data) { // data: Float32Array berisi [x y z r g b bahan] per titik
    const buffer = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const item = { buffer, count: data.length / 7 }; meshes.add(item); return item;
  }
  function batch(shape, capacity = 64, { shadow = true, dynamic = true } = {}) {
    const vao = gl.createVertexArray(), buffer = gl.createBuffer(); let data = new Float32Array(capacity * N), count = 0, dirty = true, room = capacity;
    const bind = () => {
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, shape.buffer);
      [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([at, size, offset]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 28, offset); });
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      [[3, 3, 0], [4, 4, 12], [5, 3, 28], [6, 4, 40], [7, 4, 56]].forEach(([at, size, offset]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, N * 4, offset); gl.vertexAttribDivisor(at, 1); });
      gl.bindVertexArray(null);
    };
    bind();
    const self = {
      shadow, visible: true, get count() { return count; },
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
        if (!count || !self.visible) return;
        gl.bindVertexArray(vao);
        if (dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * N); dirty = false; }
        gl.drawArraysInstanced(gl.TRIANGLES, 0, shape.count, count);
      },
      free() { gl.deleteBuffer(buffer); gl.deleteVertexArray(vao); },
    };
    return self;
  }
  const freeMesh = (item) => { gl.deleteBuffer(item.buffer); meshes.delete(item); };

  /* Tekstur huruf: 128 slot, 256 x 64 piksel per slot. */
  const atlas = gl.createTexture(), pad = document.createElement("canvas"); pad.width = 256; pad.height = 64;
  const pen = pad.getContext("2d", { willReadFrequently: true });
  gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 1024, 2048);
  for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  let slot = 0;
  function label(text, fixed) {
    const at = fixed ?? (slot = (slot + 1) % 120);
    pen.fillStyle = "#000"; pen.fillRect(0, 0, 256, 64); pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "middle";
    let size = 50; do { pen.font = `800 ${size}px "Plus Jakarta Sans","Segoe UI",sans-serif`; size -= 3; } while (pen.measureText(text).width > 236 && size > 14);
    if (text.length < 3) { pen.save(); pen.translate(128, 35); pen.scale(2.3, 1); pen.fillText(text, 0, 0); pen.restore(); } else pen.fillText(text, 128, 35);
    const rgba = pen.getImageData(0, 0, 256, 64).data, one = new Uint8Array(256 * 64); for (let i = 0; i < one.length; i += 1) one[i] = rgba[i * 4];
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (at % 4) * 256, Math.floor(at / 4) * 64, 256, 64, gl.RED, gl.UNSIGNED_BYTE, one);
    return at;
  }

  const lifeTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, lifeTexture); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 84, 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  function setLife(values) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, lifeTexture); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 84, 1, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from(values, (v) => Math.round(v * 255))); }

  let shadowSize = 0; const shadowMap = gl.createTexture(), shadowTarget = gl.createFramebuffer();
  function setShadow(size) {
    if (size === shadowSize) return; shadowSize = size;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadowMap); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  setShadow(1024);

  function render({ batches, view, projection, invert, env, skyEnv, shadow }) {
    const center = shadow.center, eye = add(center, mul(env.uSun, 60)), up = Math.abs(env.uSun[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    const shadowVP = mat4Mul(ortho(shadow.radius, 1, 130), lookAt(eye, center, up)), vp = mat4Mul(projection, view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, lifeTexture);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(main.program);
    const values = { ...env, uVP: vp, uShadowVP: shadowVP, uShadow: 0, uAtlas: 1, uLife: 2 };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget); gl.viewport(0, 0, shadowSize, shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT); set(main, { ...values, uDepthPass: 1 });
    if (shadow.on) for (const item of batches) if (item.shadow) item.draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, shadowMap); set(main, { uDepthPass: 0 });
    for (const item of batches) item.draw();
    gl.useProgram(sky.program); gl.depthFunc(gl.LEQUAL); set(sky, { ...skyEnv, uInv: invert, uCam: env.uCam, uSun: env.uSun, uTime: env.uTime, uPlanet: env.uPlanet, uGloom: env.uGloom });
    gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); gl.bindVertexArray(null);
    return vp;
  }
  const emptyVao = gl.createVertexArray();
  return { gl, canvas, mesh, batch, freeMesh, label, setLife, setShadow, render };
}
