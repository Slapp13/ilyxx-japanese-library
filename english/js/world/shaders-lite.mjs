/* Shader khusus HP. Kartu grafis HP kewalahan di pewarnaan piksel, bukan di jumlah segitiga, jadi cahaya, kabut, dan warna dasar
   dihitung per titik model. Piksel tinggal mencampur, dan tiap kelompok bahan punya shader kecilnya sendiri:
   PLAIN (rumah, pohon, kereta), RICH (papan huruf dan bulu), FIELD (tanah dan air), GOO (Hening). */
import { VERTEX } from "./shaders.mjs";

const SHARED = `uniform highp vec3 uSunCol, uSkyCol, uGroundCol, uFogCol, uZen, uPaper, uInk, uEdge; uniform highp float uNight, uFogNear, uFogFar, uPix;`;
const PASS = (way) => `${way} highp vec3 vSh; ${way} mediump vec4 vTone, vHaze, vPap; ${way} mediump vec3 vAmb, vSunny; ${way} mediump vec4 vN; ${way} highp vec4 vAtW; ${way} highp vec3 vLoc; ${way} mediump vec3 vLetter; ${way} mediump vec3 vEye; flat ${way} int vKind;`;

/* Bentuk dan gerak titik sama persis dengan versi laptop; yang ditambah hanya cahaya di akhir. */
export const LITE_VERTEX = VERTEX
  .replace(/out vec3 vWorld[^\n]*\n/, `vec3 vWorld, vNor, vCol, vLocal, vUV; vec4 vShadow; float vLife, vW, vGlow, vSeed; int vMat;\n${SHARED}\n${PASS("out")}\n`)
  .replace(/#endif\n\}$/, `#endif
  vec3 to = uCam - vWorld, up = uPlanet > 0.5 ? normalize(vWorld) : vec3(0.0,1.0,0.0), n = vMat == 4 ? up : normalize(vNor); float dist = length(to); vec3 v = to/dist;
  bool leaf = vMat == 1 || vMat == 11, fur = vMat == 9 || vMat == 10; float wrap = vMat == 11 ? 0.4 : vMat == 1 ? 0.30 : fur ? 0.18 : 0.0, ao = 1.0, nv = max(dot(n, v), 0.0);
  if (vMat == 1) ao = mix(0.36, 1.06, vW*vW*(1.6 - 0.6*vW)); else if (fur) ao = vW; else if (vMat == 0 || vMat == 2 || vMat == 3) ao = mix(0.66, 1.0, smoothstep(-0.02, 0.3, vLocal.y))*vW; else if (vMat == 8 && uPlanet < 0.5) ao = mix(0.45, 1.0, smoothstep(-2.6, -0.1, vWorld.y));
  float ndl = dot(n, uSun), sun = max((ndl + wrap)/(1.0 + wrap), 0.0), back = max(dot(-v, uSun), 0.0);
  vTone = vec4(vCol*vCol, vW); if (vMat == 11) vTone.rgb *= mix(0.72, 1.22, vW)*mix(vec3(0.92,1.0,0.95), vec3(1.10,1.03,0.80), fract(vSeed*5.7)*vW);
  vAmb = mix(uGroundCol, uSkyCol, 0.5 + 0.5*dot(n, up))*ao; vSunny = uSunCol*smoothstep(0.0, 0.85, sun)*mix(1.0, ao, 0.45);
  if (leaf) vSunny += uSunCol*(0.42*pow(back, 2.5) + 0.04)*vec3(1.0,1.05,0.45)*ao;
  if (vMat == 7) { vAmb = vec3(1.55); vSunny = vec3(0.0); } vAmb += vGlow*1.3;
  float fog = smoothstep(uFogNear, uFogFar, dist), low = uPlanet > 0.5 ? 0.0 : smoothstep(-0.6, -2.6, vWorld.y)*0.28, f = max(fog, low), rim = uPlanet > 0.5 ? 0.62*pow(1.0 - max(dot(up, v), 0.0), 3.2) : 0.0;
  vHaze = vec4(mix(uFogCol*uFogCol, uSunCol*0.72, 0.30*pow(back, 5.0))*f*(1.0 - rim) + uZen*uZen*1.05*rim, (1.0 - f)*(1.0 - rim));
  vPap = vec4(ndl*0.5 + 0.5, fog, nv, clamp(vLife, 0.0, 1.0));
  // Tajamnya tekstur dihitung dari jarak, jadi piksel tidak perlu mencari turunannya.
  vN = vec4(n, log2(max(256.0*0.31*dist*uPix*1.35, 0.001))); vAtW = vec4(vWorld, uPlanet > 0.5 ? length(vWorld) : vWorld.y); vLoc = vLocal; vEye = v; vKind = vMat;
  vLetter = vMat == 5 ? vUV : vec3(vGlow, ao, vSeed); vSh = vShadow.xyz*0.5 + 0.5; vSh.z -= 0.0012 + 0.0030*(1.0 - max(ndl, 0.0));
}`);

const HEAD = `#version 300 es
precision mediump float; precision highp int; precision highp sampler2DShadow; precision mediump sampler2D;
uniform highp vec3 uSun, uCam; uniform highp float uTime, uPlanet, uGloom; uniform sampler2D uDetail, uAtlas; uniform sampler2DShadow uShadow;
${SHARED}
${PASS("in")}
out vec4 frag;
float shade(){ highp vec2 q = abs(vSh.xy - 0.5); highp float m = max(q.x, q.y); return m > 0.495 || vSh.z > 1.0 ? 1.0 : mix(texture(uShadow, vSh), 1.0, smoothstep(0.42, 0.495, m)); }
vec3 tone(vec3 c){ c = c*vHaze.a + vHaze.rgb; c *= 0.80; return sqrt(clamp((c*(2.51*c + 0.03))/(c*(2.43*c + 0.59) + 0.14), 0.0, 1.0)); }
void done(vec3 c){ c = mix(c, c*c*(3.0 - 2.0*c), 0.16); frag = vec4(uGloom > 0.01 ? mix(c, dot(c, vec3(0.3,0.59,0.11))*vec3(0.50,0.42,0.66), uGloom*0.62) : c, 1.0); }
vec3 around(vec3 r, float h){ return mix(uGroundCol*0.4, mix(uFogCol*uFogCol, uZen*uZen, smoothstep(0.0, 0.7, h)), smoothstep(-0.15, 0.05, h)); }
// Bagian yang belum tertulis: kertas dengan arsiran pensil.
float hatch(float lit, float shift){ highp float s = (vAtW.x + vAtW.y*1.3 + vAtW.z*0.8)*2.6 + shift; return 0.26*(1.0 - smoothstep(0.28, 0.56, lit))*smoothstep(0.35, 0.75, abs(fract(s) - 0.5)*2.0); }
`;

const THING = `${HEAD}
void main(){
  float sh = shade(), life = vPap.w, lit = vPap.x; vec3 show = vec3(0.0), amb = vAmb, sunny = vSunny, n = normalize(vN.xyz), v = normalize(vEye), up = uPlanet > 0.5 ? normalize(vAtW.xyz) : vec3(0.0,1.0,0.0); float nv = dot(n, v);
  // Lembaran tipis (atap, papan) yang terlihat dari sisi baliknya memakai cahaya sisi itu.
  if (nv < 0.0 && vKind != 1 && vKind != 11 && vKind != 7) { n = -n; nv = -nv; lit = 1.0 - lit; float ao = vKind == 5 ? 1.0 : vLetter.y; amb = mix(uGroundCol, uSkyCol, 0.5 + 0.5*dot(n, up))*ao + (vKind == 5 ? 0.0 : vLetter.x*1.3); sunny = uSunCol*(smoothstep(0.0, 0.85, max(lit*2.0 - 1.0, 0.0))*mix(1.0, ao, 0.45)); }
  nv = max(nv, 0.0);
  if (life > 0.38) {
    vec3 base = vTone.rgb, col;
#ifdef RICH
    if (vKind == 9 || vKind == 10) { float hair = texture(uDetail, vec2(vLoc.x*2.6 + vLoc.z*2.2, vLoc.y*1.3 - vLoc.z*0.6)).g, k = 1.0 - nv; base *= mix(0.74, 1.24, hair); amb += (uSkyCol*0.30 + uSunCol*0.45*max(dot(-v, uSun)*0.6 + 0.4, 0.0))*(k*k*k*vTone.a); }
    else if (vKind == 5) { float grain = texture(uDetail, vec2(vLoc.x*0.16 + fract(vLetter.z*0.37), vLoc.z*0.9 + vLoc.y)).g; base *= mix(0.60, 1.18, grain);
      if (vTone.a > 0.5) base = mix(base, vec3(0.020,0.032,0.055), texture(uAtlas, (vec2(mod(vLetter.z, 4.0), floor(vLetter.z/4.0)) + vLetter.xy)/vec2(4.0,32.0)).r*mix(0.80, 1.0, smoothstep(0.25, 0.45, grain))); }
#endif
    col = base*(amb + sunny*sh);
    if (vKind == 3 || vKind == 2) {
      vec3 r = reflect(-v, n), e = around(r, dot(r, up)); float k = 1.0 - nv, k2 = k*k; k = k2*k2*k;
      if (vKind == 3) { vec3 c = sqrt(vTone.rgb); float metal = smoothstep(0.62, 0.8, c.r)*smoothstep(0.75, 0.45, c.b)*smoothstep(0.45, 0.6, c.g); col = mix(col, e*0.62*mix(vec3(1.0), c*1.25, metal), mix(0.07 + 0.70*k, 0.52, metal)); col += uSunCol*pow(max(dot(normalize(uSun + v), n), 0.0), 100.0)*sh*1.8; }
      else { col = mix(vec3(0.045,0.085,0.11), e, 0.28 + 0.6*k); col = mix(col, vec3(1.0,0.60,0.20)*mix(1.0, 1.7, fract(vLetter.z*3.1 + vLoc.y)), uNight*0.92*life); }
    }
    show = tone(col);
  }
  if (life < 0.999) {
    lit *= mix(0.74, 1.0, sh); float ink = max(hatch(lit, 0.0), 0.55*smoothstep(0.42, 0.16, nv));
    vec3 paper = mix(mix(uPaper*mix(0.80, 1.0, smoothstep(0.1, 0.9, lit)), uInk, ink), uFogCol, vPap.y);
    show = mix(paper, show*mix(0.72, 1.0, smoothstep(0.50, 0.72, life)), smoothstep(0.40, 0.60, life)); show = mix(show, uEdge, 0.42*smoothstep(0.10, 0.0, abs(life - 0.47))*(1.0 - vPap.y));
  }
  done(show);
}`;
export const LITE_PLAIN = THING, LITE_RICH = THING.replace("#version 300 es", "#version 300 es\n#define RICH");

export const LITE_FIELD = `${HEAD}
void main(){
  float sh = shade(), life = vPap.w, lod = vN.w; bool water = vKind == 4; vec3 w = abs(vN.xyz), show = vec3(0.0);
  highp vec3 q = vAtW.xyz*0.31; vec4 d = textureLod(uDetail, w.y >= max(w.x, w.z) ? q.xz : w.x > w.z ? q.zy : q.xy, lod);
  // Dari jauh, bercak memakai pola yang lebih besar supaya ubinnya tidak terlihat berulang.
  float spread = life; if (life > 0.0 && life < 1.0) { float blot = d.r; if (uPlanet > 0.5) blot = mix(blot, texture(uDetail, vec2(dot(vAtW.xyz, vec3(0.043,0.017,0.012)), dot(vAtW.xyz, vec3(-0.014,0.022,0.040))) + 0.31).r, smoothstep(22.0, 48.0, length(uCam - vAtW.xyz))); spread += ((blot - 0.5)*0.9 + (d.g - 0.5)*0.16)*smoothstep(0.0, 0.2, life)*smoothstep(1.0, 0.8, life); }
  if (spread > 0.38) {
    vec3 up = uPlanet > 0.5 ? normalize(vAtW.xyz) : vec3(0.0,1.0,0.0), col;
    if (water) {
      highp vec2 a = (uPlanet > 0.5 ? vAtW.xz*0.20 + vAtW.y*0.16 : vAtW.xz*0.25) + vec2(uTime*0.05, uTime*0.02); vec2 s = textureLod(uDetail, a, lod - 0.3).rg - 0.5;
      vec3 n = normalize(up + vec3(s.x, 0.0, s.y)*0.42), v = normalize(vEye), r = reflect(-v, n); float k = 1.0 - max(dot(n, v), 0.0), k2 = k*k, deep = clamp(vTone.a, 0.0, 1.0), reach = uPlanet > 0.5 ? 0.085 : 0.24;
      vec3 light = vAmb + vSunny*sh; col = mix(mix(vTone.rgb, vec3(0.62,0.86,0.74), 0.55), vTone.rgb*0.55, smoothstep(0.0, 0.75, deep))*light;
      col = mix(col, around(r, dot(r, up)), 0.04 + 0.85*k2*k2) + uSunCol*pow(max(dot(r, uSun), 0.0), 90.0)*sh*(uPlanet > 0.5 ? 0.6 : 1.8);
      float foam = max(smoothstep(reach, reach*0.2, deep + (d.b - 0.35)*reach*1.3 + 0.03*sin(uTime*1.3 + vAtW.x*0.7 + vAtW.z*0.5)), smoothstep(0.10, 0.03, d.b)*(uPlanet > 0.5 ? 0.09 : 0.18)*(1.0 - deep*0.5)); col = mix(col, 0.93*light, foam*0.85);
    } else {
      float lawn = vTone.a*smoothstep(0.62, 0.34, 1.0 - dot(normalize(vN.xyz), up)); vec3 grass = vTone.rgb*(mix(0.74, 1.20, d.g)*mix(0.88, 1.10, d.r))*vec3(0.95,0.985,0.92);
      if (lawn < 0.99) { float band = textureLod(uDetail, vec2(vAtW.w*0.42 + d.r*0.12, 0.37), 1.0).r; grass = mix(vTone.rgb*(mix(0.62, 1.24, band)*mix(0.82, 1.14, d.g)), grass, lawn); }
      col = grass*(vAmb + vSunny*sh*mix(0.84, 1.12, d.a));
    }
    show = tone(col);
  }
  if (life < 0.999) {
    float lit = vPap.x*mix(0.74, 1.0, sh), ink = hatch(lit, (d.r - 0.5)*0.5);
    if (!water) { highp float y = vAtW.w*1.7 + (d.r - 0.5)*0.10, wide = fwidth(y); ink = max(ink, 0.30*mix(0.5, 1.0, d.a)*(1.0 - smoothstep(0.5*wide, 1.8*wide, abs(fract(y - 0.5) - 0.5)))*smoothstep(0.45, 0.12, wide)); }
    vec3 paper = uPaper*(mix(0.80, 1.0, smoothstep(0.1, 0.9, lit))*mix(0.955, 1.02, d.a)); if (water) paper = mix(paper, uInk, 0.14 + 0.16*smoothstep(0.55, 0.75, d.g));
    paper = mix(mix(paper, uInk, ink), uFogCol, vPap.y); show = mix(paper, show*mix(0.72, 1.0, smoothstep(0.50, 0.72, spread)), smoothstep(0.40, 0.60, spread));
    show = mix(show, uEdge, 0.42*smoothstep(0.10, 0.0, abs(spread - 0.47))*(1.0 - vPap.y));
  }
  done(show);
}`;

/* Penutup kedalaman: bagian layar di balik panel ditandai sebagai paling dekat, jadi piksel dunia di sana langsung dilewati. */
export const MASK_VERTEX = `#version 300 es
precision highp float; uniform vec4 uBox; const vec2 P[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(1,1), vec2(0,0), vec2(1,1), vec2(0,1)); void main(){ gl_Position = vec4(mix(uBox.xy, uBox.zw, P[gl_VertexID]), -1.0, 1.0); }`;

/* Langit di sekitar planet: hanya warna, matahari, bintang, dan halo. Pegunungan dan awan hanya ada di perjalanan. */
export const LITE_SPACE = `#version 300 es
precision mediump float; in highp vec3 vRay; out vec4 frag; uniform highp vec3 uCam, uSun; uniform vec3 uTop, uLow, uSunTint; uniform highp float uTime, uRadius; uniform float uStars, uGloom;
float hash(highp vec3 p){ p = fract(p*vec3(443.897,441.423,437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x+p.y)*p.z); }
void main(){
  highp vec3 r = normalize(vRay); float h = 0.5 + 0.5*r.y, sd = max(dot(r, uSun), 0.0); vec3 c = mix(uLow, uTop, h*(1.28 - 0.28*h));
  if (uStars > 0.01) { highp vec3 k = r*120.0; float s = hash(floor(k)); if (s > 0.9955) c += uStars*smoothstep(0.32, 0.0, length(fract(k) - 0.5))*(0.55 + 0.45*sin(uTime*2.0 + s*900.0)); }
  if (sd > 0.6) { float a = sd*sd*sd; a *= a; c += uSunTint*(a*0.13 + pow(sd, 40.0)*0.16); c = mix(c, uSunTint*1.08, smoothstep(0.9977, 0.9985, sd)); }
  highp float b = dot(-uCam, r); highp vec3 near = uCam + r*b; float d = length(near)/uRadius; if (d < 1.5 && b > 0.0) c += exp(-max(d - 1.0, 0.0)*11.0)*(0.35 + 0.65*max(dot(near/(d*uRadius), uSun)*0.6 + 0.4, 0.0))*mix(0.42, 0.85, uStars)*vec3(0.34,0.55,0.72);
  frag = vec4(c, 1.0);
}`;

export const LITE_GOO = `${HEAD}
void main(){
  vec3 n = normalize(vN.xyz), v = normalize(vEye); if (dot(n, v) < 0.0) n = -n; float nv = max(dot(n, v), 0.0), k = 1.0 - nv, k2 = k*k; vec3 film = 0.5 + 0.5*cos(6.283*(vec3(0.0,0.33,0.62) + nv*1.4 + vLoc.y*0.35 + fract(uTime*0.05))), r = reflect(-v, n);
  vec3 c = vec3(0.010,0.007,0.020) + film*vec3(0.27,0.12,0.50)*k2 + vec3(0.36,0.13,0.80)*k2*k2 + vec3(0.9,0.85,1.0)*(pow(max(dot(r, uSun), 0.0), 60.0)*0.9 + 0.10*smoothstep(0.45, 0.9, r.y)) + vec3(0.7,0.25,1.0)*vLetter.x*0.7;
  done(sqrt(clamp(c, 0.0, 1.0))*(1.0 - uGloom*0.15));
}`;
