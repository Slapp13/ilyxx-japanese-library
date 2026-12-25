// Semua shader dunia 3D: benda, langit, asap dan awan, serta efek kamera.
// LITE adalah versi HP: satu contoh tekstur per permukaan, satu contoh bayangan, dan pewarnaan akhir langsung di sini.
/* Bahan (aMat): 0 biasa, 1 daun, 2 jendela, 3 mengilap, 4 air, 5 papan huruf, 6 tinta Hening, 7 menyala,
   8 medan, 9 bulu, 10 bulu ekor yang melengkung, 11 rumput. aCol.a (w) dipakai sebagai bayangan sudut, tinggi rumput, atau kedalaman air. */
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform mat4 uVP, uShadowVP; uniform vec3 uCam, uSun, uFocus; uniform float uTime, uBend, uFront, uPlanet, uGloom; uniform sampler2D uLife, uDetail;`;

export const VERTEX = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aSide; layout(location=2) in vec4 aCol; layout(location=3) in float aMat;
layout(location=4) in vec3 iPos; layout(location=5) in vec4 iRot; layout(location=6) in vec3 iScl; layout(location=7) in vec4 iTint; layout(location=8) in vec4 iData;
out vec3 vWorld, vNor, vCol, vLocal, vUV; out vec4 vShadow; out float vLife, vW; flat out int vMat; flat out float vGlow, vSeed;
vec3 rot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
float lifeAt(float s){ s = clamp(s, 0.0, 83.99); float a = texelFetch(uLife, ivec2(int(s),0), 0).r, b = texelFetch(uLife, ivec2(min(int(s)+1,83),0), 0).r; return mix(a, b, smoothstep(0.35, 0.65, fract(s))); }
float blob(vec3 p){ return 0.085*sin(p.y*6.0 + uTime*2.6)*sin(p.x*5.0 - uTime*1.9)*sin(p.z*5.5 + uTime*2.2) + 0.05*sin(p.x*9.0 + p.y*4.0 + uTime*3.4)*sin(p.z*8.0 - uTime*2.0) + 0.03*sin(uTime*2.0); }
/* iData: x koordinat hidup (-1 = selalu hidup, -2 sampai -3 = nilai hidup 0 sampai 1), y fase, slot huruf, atau lengkung ekor, z 1 = tumbuh memantul, w menyala */
void main(){
  vMat = int(aMat + 0.5); vec3 aNor = aSide.xyz, p = aPos, nor = aNor; float s = iData.x;
  if (vMat == 8 || vMat == 4) s = max(0.0, (aMat - float(vMat))*1000.0);
  bool field = vMat == 8 || vMat == 4;
  float life = 1.0, az = field ? aPos.z + iPos.z : iPos.z, ax = field ? aPos.x : iPos.x;
  if (s > -0.5) life = uPlanet > 0.5 ? (aSide.w < -0.5 ? lifeAt(s) : aSide.w) : smoothstep(-1.5, 2.5, uFront - az + sin(ax*0.9)*0.9 + sin(ax*2.3 + az)*0.4);
  else if (s < -1.5) life = -s - 2.0;
  if (iData.z > 0.5) { float t = clamp(life*1.15 - fract(iData.y*7.3)*0.15, 0.0, 1.0), k = t <= 0.0 ? 0.0 : 1.0 - exp(-5.5*t)*cos(t*11.0); k = mix(k, 1.0, smoothstep(0.85, 1.0, t)); p *= vec3(mix(k*k, k, t), k, mix(k*k, k, t)); }
  vLocal = aPos; vW = aCol.a; vSeed = iData.y;
  if (vMat == 1 || vMat == 11) {
    vec2 at = uPlanet > 0.5 ? vec2(dot(iPos, vec3(0.5,0.3,0.2)), dot(iPos, vec3(-0.2,0.4,0.5))) : iPos.xz*0.32;
    float gust = 0.55 + 0.45*sin(at.x*1.3 + at.y - uTime*1.25), h = vMat == 11 ? aCol.a*aCol.a*0.16 : max(p.y, 0.0)*0.055;
    p.x += h*(gust*0.9 + 0.35*sin(uTime*2.7 + iData.y*6.28 + p.y*2.0)); p.z += h*0.6*sin(uTime*2.1 + iData.y*9.0 + p.x*2.0);
    if (vMat == 1) p += aNor*0.012*sin(uTime*5.0 + aPos.x*23.0 + aPos.z*31.0 + aPos.y*17.0)*gust;
  }
  if (vMat == 10) { float k = clamp(p.y*2.9, 0.0, 1.0); p.x += iData.y*k*k*0.24; p.y -= iData.y*iData.y*k*k*0.05; nor.y -= iData.y*nor.x*0.5; }
  if (vMat == 6) { float e = 0.06, d = blob(aPos); vec3 g = vec3(blob(aPos + vec3(e,0,0)), blob(aPos + vec3(0,e,0)), blob(aPos + vec3(0,0,e))) - d; nor = normalize(aNor - (g - aNor*dot(g, aNor))/e*0.9); p = aPos*(1.0 + d); p.y -= smoothstep(-0.35, -1.0, aPos.y)*(0.10 + 0.12*max(0.0, sin(aPos.x*11.0 + uTime*1.3)*sin(aPos.z*9.0))); }
  vec3 world = iPos + rot(iRot, p * iScl);
  if (vMat == 4) world += (uPlanet > 0.5 ? normalize(world) : vec3(0,1,0))*sin(world.x*1.1 + uTime*1.0)*cos(world.z*0.9 - uTime*0.8)*0.025;
  vWorld = world; vNor = rot(iRot, nor / max(abs(iScl), vec3(0.001))); if (vMat == 11) vNor = rot(iRot, vec3(0.0,1.0,0.0));
  vUV = vec3(aCol.xy, iData.y); vCol = vMat == 5 ? iTint.rgb : mix(aCol.rgb, iTint.rgb, iTint.a);
  vLife = life; vGlow = iData.w; vShadow = uShadowVP * vec4(world, 1.0);
#ifdef DEPTH
  gl_Position = vShadow;
#else
  if (uPlanet < 0.5) { float d = world.z - uFocus.z, e = world.x - uFocus.x; world.y -= (d*d + e*e*0.6)*uBend; }
  gl_Position = uVP * vec4(world, 1.0);
#endif
}`;
export const DEPTH_FRAGMENT = `#version 300 es
precision mediump float; void main(){}`;

export const FRAGMENT = `${COMMON}
in vec3 vWorld, vNor, vCol, vLocal, vUV; in vec4 vShadow; in float vLife, vW; flat in int vMat; flat in float vGlow, vSeed;
uniform sampler2DShadow uShadow; uniform sampler2D uAtlas; uniform vec3 uSunCol, uSkyCol, uGroundCol, uFogCol, uZen, uPaper, uInk, uEdge; uniform float uFine, uNight, uFogNear, uFogFar, uBlurNear, uBlurFar;
out vec4 frag;
#ifdef LITE
float shade(vec3 n){ vec3 c = vShadow.xyz*0.5 + 0.5; vec2 q = abs(c.xy - 0.5); float rim = smoothstep(0.42, 0.495, max(q.x, q.y)); if (rim >= 1.0 || c.z > 1.0) return 1.0; c.z -= 0.0012 + 0.0030*(1.0 - max(dot(n,uSun),0.0)); return mix(texture(uShadow, c), 1.0, rim); }
#else
const vec2 TAP[6] = vec2[6](vec2(-0.9,-0.35), vec2(0.35,-0.95), vec2(0.95,0.3), vec2(-0.3,0.9), vec2(0.15,0.1), vec2(-0.45,-1.4));
float shade(vec3 n){ vec3 c = vShadow.xyz*0.5 + 0.5; vec2 q = abs(c.xy - 0.5); float rim = smoothstep(0.42, 0.495, max(q.x, q.y)); if (rim >= 1.0 || c.z > 1.0) return 1.0; c.z -= 0.0009 + 0.0022*(1.0 - max(dot(n,uSun),0.0)); vec2 t = 1.35/vec2(textureSize(uShadow,0)); float s = 0.0;
  int taps = uFine > 0.5 ? 6 : 3; for (int i = 0; i < taps; i++) s += texture(uShadow, vec3(c.xy + t*TAP[i], c.z)); return mix(s/float(taps), 1.0, rim); }
#endif
// Tiga arah proyeksi, tetapi arah yang pengaruhnya kecil dilewati. Turunan dihitung sekali di awal main().
vec3 gX, gY;
#ifdef LITE
vec4 tri(vec3 p, vec3 w, float k){ vec3 x = gX*k, y = gY*k; return w.y >= max(w.x, w.z) ? textureGrad(uDetail, p.xz, x.xz, y.xz) : w.x > w.z ? textureGrad(uDetail, p.zy, x.zy, y.zy) : textureGrad(uDetail, p.xy, x.xy, y.xy); }
#else
vec4 tri(vec3 p, vec3 w, float k){ vec3 x = gX*k, y = gY*k; vec4 c = vec4(0.0); if (w.x > 0.0) c += textureGrad(uDetail, p.zy, x.zy, y.zy)*w.x; if (w.y > 0.0) c += textureGrad(uDetail, p.xz, x.xz, y.xz)*w.y; if (w.z > 0.0) c += textureGrad(uDetail, p.xy, x.xy, y.xy)*w.z; return c; }
#endif
vec3 grade(vec3 c){
#ifdef LITE
  float l = dot(c, vec3(0.3,0.59,0.11)); c = mix(c, c*c*(3.0 - 2.0*c), 0.16); c = mix(c, vec3(l)*vec3(0.50,0.42,0.66), uGloom*0.62);
#endif
  return c; }
vec3 around(vec3 r, vec3 up){ float h = dot(r, up); vec3 c = mix(uFogCol*uFogCol, uZen*uZen, smoothstep(0.0, 0.7, h)); return mix(uGroundCol*0.4, c, smoothstep(-0.15, 0.05, h)); }
void main(){
  gX = dFdx(vWorld); gY = dFdy(vWorld); vec3 ng = normalize(cross(gX, gY)), v = normalize(uCam - vWorld), n = normalize(vNor); if (dot(ng, v) < 0.0) ng = -ng;
  if (vMat != 1 && vMat != 11 && vMat != 6 && dot(n, ng) < 0.0) n = -n;
  vec3 up = uPlanet > 0.5 ? normalize(vWorld) : vec3(0.0,1.0,0.0), col = vCol*vCol; float life = clamp(vLife, 0.0, 1.0), glow = 0.0, dist = length(uCam - vWorld), nv = max(dot(n, v), 0.0), gloss = 0.0, ao = 1.0, wrap = 0.0; vec4 d = vec4(0.5);
  vec3 w8 = vec3(0.0); if (vMat == 8 || vMat == 4) { vec3 w = pow(abs(vMat == 4 ? up : n), vec3(5.0)); w /= w.x + w.y + w.z; w = max(w - 0.06, 0.0); w /= w.x + w.y + w.z; w8 = w; float k = vMat == 4 ? 0.16 : 0.31; d = tri(vWorld*k, w, k); }
  if (vMat == 8) {
    vec3 q = vWorld*0.045; float macro = 
#ifdef LITE
      0.5
#else
      texture(uDetail, vec2(q.x + q.y*0.7, q.z + q.y*0.6)).r
#endif
      , steep = 1.0 - dot(n, up);
    vec3 grass = col*mix(0.80, 1.16, d.g)*mix(0.90, 1.08, d.r)*mix(vec3(1.10,1.02,0.86), vec3(0.80,0.95,0.98), smoothstep(0.3, 0.7, macro));
    float lawn = vW*smoothstep(0.62, 0.34, steep); vec3 rock = grass; if (lawn < 0.99) { float h = uPlanet > 0.5 ? length(vWorld) : vWorld.y, band = textureLod(uDetail, vec2(h*0.42 + d.r*0.12, 0.37), 1.0).r, crack = 
#ifdef LITE
      0.2
#else
      tri(vWorld*0.17 + d.r*0.10, w8, 0.17).b
#endif
      ; rock = col*mix(0.62, 1.24, band)*mix(0.84, 1.05, smoothstep(0.02, 0.20, crack))*mix(0.86, 1.12, d.g); }
    col = mix(rock, grass, lawn); n = normalize(n + (vec3(d.r, d.a, d.g) - 0.5)*mix(0.55, 0.22, vW)); if (uPlanet < 0.5) ao = mix(0.45, 1.0, smoothstep(-2.6, -0.1, vWorld.y));
  } else if (vMat == 11) { col *= mix(0.72, 1.22, vW)*mix(vec3(0.92,1.0,0.95), vec3(1.10,1.03,0.80), fract(vSeed*5.7)*vW); wrap = 0.4; }
  else if (vMat == 1) { ao = mix(0.36, 1.06, vW*vW*(1.6 - 0.6*vW)); wrap = 0.30; }
  else if (vMat == 9 || vMat == 10) { float fur = texture(uDetail, vec2(vLocal.x*2.6 + vLocal.z*2.2, vLocal.y*1.3 - vLocal.z*0.6)).g; col *= mix(0.80, 1.20, fur); n = normalize(n + (fur - 0.5)*0.35*vec3(0.3,1.0,0.3)); ao = vW; wrap = 0.18; }
  else if (vMat == 5) { float grain = texture(uDetail, vec2(vLocal.x*0.16 + fract(vSeed*0.37), vLocal.z*0.9 + vLocal.y)).g, knots = texture(uDetail, vLocal.xz*vec2(0.22,0.5) + vSeed*0.17).r; col *= mix(0.62, 1.22, grain)*mix(0.82, 1.1, knots);
    if (vW > 0.5) { float a = texture(uAtlas, (vec2(mod(vUV.z, 4.0), floor(vUV.z/4.0)) + vUV.xy)/vec2(4.0,32.0)).r*mix(0.80, 1.0, smoothstep(0.25, 0.45, grain)); col = mix(col, vec3(0.020,0.032,0.055), a); } }
  else if (vMat == 6) {
    float r = pow(1.0 - nv, 2.2); vec3 film = 0.5 + 0.5*cos(6.283*(vec3(0.0,0.33,0.62) + nv*1.4 + vLocal.y*0.35 + uTime*0.05)), refl = reflect(-v, n);
    vec3 c = vec3(0.010,0.007,0.020) + film*vec3(0.30,0.13,0.55)*r*0.9 + vec3(0.36,0.13,0.80)*pow(1.0 - nv, 4.0) + vec3(0.9,0.85,1.0)*(pow(max(dot(refl, uSun), 0.0), 60.0)*0.9 + 0.10*smoothstep(0.45, 0.9, refl.y)) + vec3(0.7,0.25,1.0)*vGlow*0.7;
    frag = vec4(grade(sqrt(clamp(c, 0.0, 1.0))*(1.0 - uGloom*0.15)), 0.5 + 0.35*r); return;
  } else if (vMat == 0 || vMat == 3 || vMat == 2) ao = mix(0.66, 1.0, smoothstep(-0.02, 0.3, vLocal.y))*vW;
  float foam = 0.0;
  if (vMat == 4) {
    vec2 q = uPlanet > 0.5 ? vWorld.xz*0.5 + vWorld.y*0.4 : vWorld.xz*0.5; float t = uTime*0.05; vec3 a, b;
#ifdef LITE
    a = texture(uDetail, (uPlanet > 0.5 ? q*0.4 : q*0.5) + vec2(t*2.0, t*0.4)).rga; b = vec3(0.5) + (a.gbr - 0.5)*0.4;
#else
    if (uPlanet > 0.5) { a = tri(vWorld*0.21 + t*0.8, w8, 0.21).rga; b = tri(vWorld*0.37 - t*0.6, w8, 0.37).rga; } else { a = texture(uDetail, q*0.5 + vec2(t*2.0, t*0.4)).rga; b = texture(uDetail, q*0.83 - vec2(t*1.3, -t*0.7)).rga; }
#endif
    vec2 slope = a.xy + b.xy - 1.0;
    vec3 side = normalize(cross(up, vec3(0.31,0.2,0.93))); n = normalize(up + (side*slope.x + cross(up, side)*slope.y)*0.34); nv = max(dot(n, v), 0.0);
    float deep = clamp(vW, 0.0, 1.0); col = mix(mix(col, vec3(0.62,0.86,0.74), 0.55), col*0.55, smoothstep(0.0, 0.75, deep));
    float cell = 
#ifdef LITE
      d.b;
    float
#else
      uPlanet > 0.5 ? tri(vWorld*0.30 + vec3(slope, slope.x)*0.05 + t*0.3, w8, 0.30).b : texture(uDetail, q*0.7 + slope*0.09 + t*0.5).b,
#endif
      reach = uPlanet > 0.5 ? 0.085 : 0.24; foam = smoothstep(reach, reach*0.2, deep + (cell - 0.35)*reach*1.3 + 0.03*sin(uTime*1.3 + vWorld.x*0.7 + vWorld.z*0.5)); foam = max(foam, smoothstep(0.10, 0.03, cell)*(uPlanet > 0.5 ? 0.09 : 0.18)*(1.0 - deep*0.5)); gloss = 1.0;
  }
  float ndl = dot(n, uSun), sun = max((ndl + wrap)/(1.0 + wrap), 0.0), sh = sun > 0.0 ? shade(n) : 0.0;
  vec3 light = mix(uGroundCol, uSkyCol, 0.5 + 0.5*dot(n, up))*ao + uSunCol*(smoothstep(0.0, 0.85, sun)*sh*mix(1.0, ao, 0.45));
  if (vMat == 4) { vec3 r = reflect(-v, n); float f = 0.04 + 0.85*pow(1.0 - nv, 4.0); col = mix(col*light, around(r, up), f); float s = pow(max(dot(r, uSun), 0.0), uPlanet > 0.5 ? 90.0 : 180.0)*sh; col += uSunCol*s*(uPlanet > 0.5 ? 0.6 : 2.2); col = mix(col, vec3(0.93)*light, foam*0.85); glow = min(1.0, s*1.5); }
  else col *= light;
  if (vMat == 1 || vMat == 11) col += vCol*vCol*uSunCol*(0.42*pow(max(dot(-v, uSun), 0.0), 2.5) + 0.04)*sh*vec3(1.0,1.05,0.45)*ao;
  if (vMat == 9 || vMat == 10) col += (uSkyCol*0.30 + uSunCol*0.45*max(dot(-v, uSun)*0.6 + 0.4, 0.0))*pow(1.0 - nv, 3.0)*ao*(vCol + 0.15);
  if (vMat == 3) { vec3 r = reflect(-v, n); float f = 0.07 + 0.70*pow(1.0 - nv, 5.0), hot = pow(max(dot(normalize(uSun + v), n), 0.0), 130.0)*sh; vec3 e = around(r, up)*0.62; float metal = smoothstep(0.62, 0.8, vCol.r)*smoothstep(0.75, 0.45, vCol.b)*smoothstep(0.45, 0.6, vCol.g); col = mix(col, e*mix(vec3(1.0), vCol*1.25, metal), mix(f, 0.52, metal)); col += uSunCol*hot*1.8; glow = hot*0.8; }
  if (vMat == 2) { vec3 r = reflect(-v, n); col = mix(vec3(0.045,0.085,0.11), around(r, up), 0.28 + 0.6*pow(1.0 - nv, 4.0)); col = mix(col, vec3(1.0,0.60,0.20)*mix(1.0, 1.7, fract(vSeed*3.1 + vLocal.y)), uNight*0.92*life); glow = uNight*0.75*life; }
  if (vMat == 7) { col = vCol*vCol*1.55; glow = 0.75; }
  col += vCol*vCol*vGlow*1.3; glow = max(glow, min(0.7, vGlow));
  float fog = smoothstep(uFogNear, uFogFar, dist), low = uPlanet > 0.5 ? 0.0 : smoothstep(-0.6, -2.6, vWorld.y)*0.28; vec3 haze = mix(uFogCol*uFogCol, uSunCol*0.72, 0.30*pow(max(dot(-v, uSun), 0.0), 5.0)); col = mix(col, haze, max(fog, low));
  if (uPlanet > 0.5) col = mix(col, uZen*uZen*1.05, 0.62*pow(1.0 - max(dot(up, v), 0.0), 3.2));
  col *= 0.80; col = (col*(2.51*col + 0.03))/(col*(2.43*col + 0.59) + 0.14); vec3 show = sqrt(clamp(col, 0.0, 1.0));
  /* Bagian yang belum tertulis: kertas gambar dengan arsiran pensil. Warna merembes masuk seperti cat air. */
  if (life < 0.999) {
    // Dari jauh, bercak memakai pola yang lebih besar supaya ubinnya tidak terlihat berulang.
    float blot = d.r; if (uPlanet > 0.5) blot = mix(blot, texture(uDetail, vec2(dot(vWorld, vec3(0.043,0.017,0.012)), dot(vWorld, vec3(-0.014,0.022,0.040))) + 0.31).r, smoothstep(22.0, 48.0, dist));
    float spread = life + (vMat == 8 || vMat == 4 ? (blot - 0.5)*0.9 + (d.g - 0.5)*0.16 : 0.0)*smoothstep(0.0, 0.2, life)*smoothstep(1.0, 0.8, life);
    float lit = (dot(normalize(vNor), uSun)*0.5 + 0.5)*mix(0.74, 1.0, sh), hatch = abs(fract((vWorld.x + vWorld.y*1.3 + vWorld.z*0.8)*2.6 + (d.r - 0.5)*0.5) - 0.5)*2.0, ink = 0.26*(1.0 - smoothstep(0.28, 0.56, lit))*smoothstep(0.35, 0.75, hatch);
    if (vMat == 8) { float y = (uPlanet > 0.5 ? length(vWorld) : vWorld.y)*1.7 + (d.r - 0.5)*0.10, w = fwidth(y); ink = max(ink, 0.30*mix(0.5, 1.0, d.a)*(1.0 - smoothstep(0.5*w, 1.8*w, abs(fract(y - 0.5) - 0.5)))*smoothstep(0.45, 0.12, w)); }
    vec3 paper = uPaper*mix(0.80, 1.0, smoothstep(0.1, 0.9, lit))*mix(0.955, 1.02, d.a); if (vMat == 4) paper = mix(paper, uInk, 0.14 + 0.16*smoothstep(0.55, 0.75, d.g));
    if (vMat != 8 && vMat != 4) ink = max(ink, 0.55*smoothstep(0.42, 0.16, nv));
    paper = mix(mix(paper, uInk, ink), uFogCol, fog); float wet = smoothstep(0.40, 0.60, spread);
    show = mix(paper, show*mix(0.72, 1.0, smoothstep(0.50, 0.72, spread)), wet); float rim = smoothstep(0.10, 0.0, abs(spread - 0.47))*(1.0 - fog); show = mix(show, uEdge, 0.42*rim); glow *= wet; glow = max(glow, rim*0.22);
  }
  show = grade(show); frag = vec4(show, glow > 0.02 ? 0.5 + 0.5*min(glow, 1.0) : 0.5 - 0.5*smoothstep(uBlurNear, uBlurFar, dist));
}`;

export const SCREEN = `#version 300 es
precision highp float; const vec2 P[3] = vec2[3](vec2(-1,-1), vec2(3,-1), vec2(-1,3)); uniform mat4 uInv; out vec3 vRay; out vec2 vAt;
void main(){ vec2 p = P[gl_VertexID]; vAt = p*0.5 + 0.5; gl_Position = vec4(p, 0.9999, 1.0); vec4 a = uInv*vec4(p, 1.0, 1.0), b = uInv*vec4(p, -1.0, 1.0); vRay = a.xyz/a.w - b.xyz/b.w; }`;
export const SKY = `#version 300 es
precision highp float; in vec3 vRay; out vec4 frag;
uniform vec3 uCam, uSun, uTop, uLow, uSunTint, uRidge; uniform float uTime, uStars, uAurora, uPlanet, uRadius, uHorizon, uPeaks, uGloom; uniform sampler2D uDetail;
float hash(vec3 p){ p = fract(p*vec3(443.897,441.423,437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x+p.y)*p.z); }
void main(){
  vec3 r = normalize(vRay); float h = uPlanet > 0.5 ? 0.5 + 0.5*r.y : clamp(r.y*1.35 + 0.06 + uHorizon, 0.0, 1.0), sd = max(dot(r, uSun), 0.0), a = atan(r.x, r.z), glow = 0.0;
  vec3 c = mix(uLow, uTop, pow(h, 0.72));
  if (uStars > 0.01) { vec3 g = floor(r*120.0), q = fract(r*120.0) - 0.5; float s = hash(g), star = uStars*step(0.9955, s)*smoothstep(0.32, 0.0, length(q))*(0.55 + 0.45*sin(uTime*2.0 + s*900.0)); c += star; glow = star*0.6; c += uStars*vec3(0.10,0.08,0.20)*pow(texture(uDetail, vec2(a*0.35 + r.y*0.4, r.y*0.8)).r, 3.0); }
  c += uSunTint*(pow(sd, 700.0)*1.4 + pow(sd, 40.0)*0.16 + pow(sd, 6.0)*0.13); float disc = smoothstep(0.9977, 0.9985, sd); c = mix(c, uSunTint*1.08, disc); glow = max(glow, disc);
  if (uPlanet < 0.5) {
    vec2 q = r.xz/(r.y + 0.22); float w = texture(uDetail, q*vec2(0.10,0.045) + uTime*0.0016).r*0.65 + texture(uDetail, q*vec2(0.31,0.12) - uTime*0.002).r*0.35; c = mix(c, mix(uLow, vec3(1.0), 0.55*(1.0 - uStars))*mix(1.0, 1.05, sd), smoothstep(0.50, 0.78, w)*smoothstep(0.02, 0.35, r.y)*0.60);
    /* Pegunungan berlapis di cakrawala */
    for (int i = 0; i < 3; i++) { float k = float(i), y = r.y - (0.115 - k*0.035)*uPeaks, x = a*(0.16 + k*0.07) + k*0.37; float top = (texture(uDetail, vec2(x, 0.13 + k*0.21)).r - 0.5)*(0.42 - k*0.08)*uPeaks + (texture(uDetail, vec2(x*4.3, 0.61)).r - 0.5)*0.05*uPeaks; float m = smoothstep(0.004, -0.004, y - top); vec3 tone = mix(uRidge, uLow, 0.70 - k*0.17); tone = mix(tone, uLow, smoothstep(top, top - 0.20, y)*0.75); c = mix(c, tone, m); glow *= 1.0 - m; }
  }
  if (uAurora > 0.01) { float x = a*3.0, w = texture(uDetail, vec2(x*0.09 + uTime*0.012, uTime*0.006)).r*0.35, y = r.y - 0.16 - w*0.7, cur = smoothstep(0.0, 0.05, y)*exp(-y*6.0)*(0.45 + 0.75*texture(uDetail, vec2(x*0.7, uTime*0.02)).r); c += uAurora*cur*mix(vec3(0.15,0.95,0.62), vec3(0.62,0.30,0.95), clamp(y*2.6,0.0,1.0)); glow = max(glow, uAurora*cur*0.35); }
  if (uPlanet > 0.5) { float b = dot(-uCam, r); vec3 near = uCam + r*b; float d = length(near)/uRadius, halo = exp(-max(d - 1.0, 0.0)*11.0)*step(0.0, b), lit = 0.35 + 0.65*max(dot(normalize(near), uSun)*0.6 + 0.4, 0.0); c += halo*lit*vec3(0.34,0.55,0.72)*mix(0.42, 0.85, uStars); }
#ifdef LITE
  c = mix(c, vec3(dot(c, vec3(0.3,0.59,0.11)))*vec3(0.50,0.42,0.66), uGloom*0.62);
#endif
  c += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5)/255.0; frag = vec4(c, 0.5 + 0.5*min(glow, 1.0));
}`;

/* Kepulan (asap, awan), percikan cahaya, kelopak, dan titik halus. Selalu menghadap kamera. */
export const SPRITE_VERTEX = `#version 300 es
precision highp float; layout(location=0) in vec4 aAt; layout(location=1) in vec4 aTone; layout(location=2) in vec4 aKind;
uniform mat4 uVP; uniform vec3 uRight, uUp, uCam, uFocus; uniform float uBend, uPlanet, uFogNear, uFogFar; out vec2 vP; out vec4 vTone; flat out vec4 vKind; out float vFog;
const vec2 Q[6] = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(1,1), vec2(-1,-1), vec2(1,1), vec2(-1,1));
void main(){ vec2 q = Q[gl_VertexID]; vP = q; vTone = aTone; vKind = aKind; float c = cos(aKind.y), s = sin(aKind.y); vec2 k = aKind.x > 1.5 && aKind.x < 2.5 ? vec2(q.x*aKind.w, q.y) : q; k = vec2(k.x*c - k.y*s, k.x*s + k.y*c);
  vec3 w = aAt.xyz + (uRight*k.x + uUp*k.y)*aAt.w*(aKind.x < 0.5 ? 1.0 : smoothstep(0.5, 3.4, length(uCam - aAt.xyz))); vFog = smoothstep(uFogNear, uFogFar*1.15, length(uCam - aAt.xyz)); if (uPlanet < 0.5) { float d = aAt.z - uFocus.z, e = aAt.x - uFocus.x; w.y -= (d*d + e*e*0.6)*uBend; } gl_Position = uVP*vec4(w, 1.0); }`;
export const SPRITE_FRAGMENT = `#version 300 es
precision highp float; in vec2 vP; in vec4 vTone; flat in vec4 vKind; in float vFog; out vec4 frag;
uniform sampler2D uDetail; uniform vec3 uRight, uUp, uSun, uSunCol, uSkyCol, uFogCol;
void main(){ float d = dot(vP, vP); if (d > 1.0) discard; int kind = int(vKind.x + 0.5);
  if (kind == 0) { float c = cos(vKind.y), s = sin(vKind.y); vec2 q = vec2(vP.x*c - vP.y*s, vP.x*s + vP.y*c); float n = texture(uDetail, vP*0.21 + vKind.z).r, a = smoothstep(1.0, 0.25, sqrt(d) + (n - 0.5)*0.95)*smoothstep(1.0, 0.62, sqrt(d))*vTone.a; vec3 w = normalize(uRight*q.x + uUp*q.y + cross(uRight, uUp)*sqrt(1.0 - d) + (n - 0.5)*0.8);
    float l = dot(w, uSun)*0.5 + 0.5; vec3 light = uSkyCol*0.95 + vec3(dot(uSunCol, vec3(0.33)))*0.35 + uSunCol*0.75*l*l; vec3 col = vTone.rgb*vTone.rgb*light; col = col/(col*0.50 + 0.62); col = mix(sqrt(clamp(col, 0.0, 1.0)), uFogCol, vFog); a *= 1.0 - vFog*vKind.w; frag = vec4(col*a, a); return; }
  if (kind == 1) { float r = sqrt(d), core = exp(-d*9.0), ray = max(0.0, 1.0 - abs(vP.x*vP.y)*42.0)*(1.0 - r)*0.75, a = (core + ray*vKind.z)*vTone.a*(1.0 - vFog); frag = vec4(mix(vTone.rgb, vec3(1.0), core*0.75)*a, a*0.25); return; }
  if (kind == 2) { float a = smoothstep(1.0, 0.9, abs(vP.x)*1.05 + vP.y*vP.y*0.8)*vTone.a*(1.0 - vFog); frag = vec4(vTone.rgb*mix(0.82, 1.08, vP.y*0.5 + 0.5)*a, a); return; }
  float a = smoothstep(1.0, 0.2, d)*vTone.a*(1.0 - vFog); frag = vec4(vTone.rgb*a, a);
}`;

/* Tekstur detail yang bisa diulang tanpa sambungan: r awan lembut, g serat halus, b sel, a butiran. */
export const DETAIL = `#version 300 es
precision highp float; in vec2 vAt; out vec4 frag;
float h1(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float vn(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0 - 15.0) + 10.0); vec2 a = mod(i, n), b = mod(i + 1.0, n); return mix(mix(h1(a), h1(vec2(b.x, a.y)), f.x), mix(h1(vec2(a.x, b.y)), h1(b), f.x), f.y); }
float fb(vec2 p, float n){ float s = 0.0, k = 0.5; for (int i = 0; i < 5; i++) { s += vn(p*n + float(i)*0.0, n)*k; n *= 2.0; k *= 0.5; } return s/0.97; }
float cell(vec2 p, float n){ p *= n; vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, n); float d = length(g + vec2(h1(c), h1(c + 17.0)) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
void main(){ vec2 p = vAt; float soft = smoothstep(0.18, 0.82, fb(p, 4.0)); vec2 bend = vec2(vn(p*8.0, 8.0), vn(p*8.0 + 3.0, 8.0))*0.03; vec2 lean = vec2(p.x + p.y*0.0, p.y); float fibre = vn(vec2(lean.x*192.0, lean.y*48.0), 192.0)*0.40 + vn(vec2(lean.x*256.0, lean.y*128.0), 256.0)*0.35 + vn(p*64.0 + bend*0.0, 64.0)*0.25;
  frag = vec4(soft, smoothstep(0.2, 0.8, fibre), clamp(cell(p + bend*0.0, 9.0), 0.0, 1.0), vn(p*256.0, 256.0)); }`;

/* Efek kamera: kabur di kejauhan, pendar cahaya, lalu pewarnaan akhir. */
export const BLUR = `#version 300 es
precision highp float; in vec2 vAt; out vec4 frag; uniform sampler2D uScene; uniform vec2 uStep;
void main(){ vec4 mid = texture(uScene, vAt); float far = clamp(1.0 - 2.0*mid.a, 0.0, 1.0); if (far < 0.01) { frag = vec4(mid.rgb, 0.0); return; } vec3 c = mid.rgb; float w = 1.0; for (int i = 1; i < 14; i++) { float k = float(i), a = k*2.39996, r = sqrt(k/13.0)*(0.4 + 0.6*far)*4.6; vec4 s = texture(uScene, vAt + vec2(cos(a), sin(a))*r*uStep); float t = 0.04 + clamp(1.0 - 2.0*s.a, 0.0, 1.0); t *= 1.0 + 1.5*smoothstep(0.75, 1.0, dot(s.rgb, vec3(0.333))); c += s.rgb*t; w += t; } frag = vec4(c/w, 1.0); }`;
export const BRIGHT = `#version 300 es
precision highp float; in vec2 vAt; out vec4 frag; uniform sampler2D uScene; uniform vec2 uStep;
vec3 one(vec2 p){ vec4 s = texture(uScene, p); return s.rgb*(clamp(2.0*s.a - 1.0, 0.0, 1.0) + 0.10*smoothstep(0.90, 1.0, max(s.r, max(s.g, s.b)))); }
void main(){ frag = vec4((one(vAt + uStep) + one(vAt - uStep) + one(vAt + uStep*vec2(1,-1)) + one(vAt + uStep*vec2(-1,1)))*0.25, 1.0); }`;
export const SMEAR = `#version 300 es
precision highp float; in vec2 vAt; out vec4 frag; uniform sampler2D uScene; uniform vec2 uStep;
void main(){ vec3 c = texture(uScene, vAt).rgb*0.20; for (int i = 1; i < 6; i++) { float k = float(i)*1.7 - 0.5; c += (texture(uScene, vAt + uStep*k).rgb + texture(uScene, vAt - uStep*k).rgb)*(0.155 - float(i)*0.025); } frag = vec4(c, 1.0); }`;
export const FINAL = `#version 300 es
precision highp float; in vec2 vAt; out vec4 frag; uniform sampler2D uScene, uSoft, uBloom; uniform float uPost, uGloom, uNight, uAspect;
void main(){ vec4 s = texture(uScene, vAt); vec3 c = s.rgb; if (uPost > 0.5) { c = mix(c, texture(uSoft, vAt).rgb, smoothstep(0.0, 0.5, clamp(1.0 - 2.0*s.a, 0.0, 1.0))); vec3 b = texture(uBloom, vAt).rgb; c += b*mix(0.85, 1.15, uNight)*(1.0 - c*0.55); }
  float l = dot(c, vec3(0.3,0.59,0.11)); c = mix(vec3(l), c, 0.99); c = mix(c, c*c*(3.0 - 2.0*c), 0.16); c += (vec3(0.012,0.002,-0.016)*smoothstep(0.4, 1.0, l) + vec3(-0.010,0.002,0.014)*smoothstep(0.5, 0.0, l));
  c = mix(c, vec3(l)*vec3(0.50,0.42,0.66), uGloom*0.62); vec2 q = (vAt - 0.5)*vec2(min(uAspect, 1.4), 1.0); c *= 1.0 - 0.34*smoothstep(0.42, 1.05, length(q))*(1.0 + uGloom); frag = vec4(c, 1.0); }`;
