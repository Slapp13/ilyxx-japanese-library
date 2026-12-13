/* Lembah Aruna. Warna dan bayangan per segitiga disatukan saat lintasan dibangun. */
(() => {
  'use strict';
  const S = window.SkyRush;
  const { river, clamp, mix } = S;
  const TAU = 2 * Math.PI;
  const palette = new Map();
  function tint(hex) {
    if (!palette.has(hex)) palette.set(hex, new THREE.Color(hex));
    return palette.get(hex);
  }
  function random(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }

  // Each batch shares one vertex-colour material and costs a single draw.
  class Batch {
    constructor() {
      this.coords = [];
      this.colors = [];
    }
    tri(a, b, c, hex, v = 1) {
      const col = tint(hex);
      this.coords.push(...a, ...b, ...c);
      const r = col.r * v,
        g = col.g * v,
        z = col.b * (0.22 + 0.78 * v);
      this.colors.push(r, g, z, r, g, z, r, g, z);
    }
    quad(a, b, c, d, hex, v = 1) {
      this.tri(a, b, c, hex, v);
      this.tri(a, c, d, hex, v);
    }
    // Cross sections [height, radius X, radius Z, colour below rim, dx, dz].
    lathe(x, y, z, steps, n = 7, angle = 0) {
      let prev;
      for (const [h, rx, rz, col, dx = 0, dz = 0] of steps) {
        const side = [];
        for (let i = 0; i < n; i++) {
          const f = (TAU * i) / n + angle;
          side.push([x + dx + Math.cos(f) * rx, y + h, z + dz + Math.sin(f) * rz]);
        }
        if (prev) {
          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n,
              a = prev[i],
              b = prev[j],
              c = side[j],
              d = side[i];
            const light = Math.cos((TAU * (i + 0.5)) / n + angle - 0.45);
            const v = light > 0 ? 0.91 + 0.24 * light : 0.76 + 0.29 * light;
            if (a[0] !== b[0] || a[2] !== b[2]) this.tri(a, b, c, col, v);
            if (d[0] !== c[0] || d[2] !== c[2]) this.tri(c, d, a, col, v * 1.08);
          }
        }
        prev = side;
      }
    }
    gem(x, y, z, w, h, d, c, n = 7, angle = 0) {
      this.lathe(
        x,
        y,
        z,
        [
          [-h, 0, 0],
          [0, w, d, c],
          [h, 0, 0, c],
        ],
        n,
        angle,
      );
    }
    mesh(mat) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(this.coords, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
      return new THREE.Mesh(geo, mat);
    }
  }

  function paintedSky(scene, rng, map) {
    const canvas = document.createElement('canvas');
    canvas.width = 3072;
    canvas.height = 768;
    const ctx = canvas.getContext('2d');
    const fire = map === 2,
      sea = map === 1;
    const horizon = 486;
    const sky = ctx.createLinearGradient(0, 35, 0, horizon + 10);
    for (const [p, c] of [
      [0, fire ? '#241139' : sea ? '#154fab' : '#0d61cf'],
      [0.34, fire ? '#68295e' : sea ? '#047fe4' : '#198bec'],
      [0.71, fire ? '#f65b51' : sea ? '#3bd8ff' : '#5bc6ff'],
      [1, fire ? '#ffca57' : '#fffeda'],
    ])
      sky.addColorStop(p, c);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 3072, 768);
    const sun = ctx.createRadialGradient(1753, 241, 12, 1753, 241, 191);
    sun.addColorStop(0, '#fffde8');
    sun.addColorStop(0.1, '#fff4b996');
    sun.addColorStop(1, '#ffe1af00');
    if (fire) {
      ctx.fillStyle = '#ffec98';
      ctx.beginPath();
      ctx.arc(1753, 265, 56, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.63;
    }
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 3072, 768);
    function cloud(x, y, w) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(w, w * 0.88);
      const g = ctx.createLinearGradient(0, -0.46, 0, 0.06);
      g.addColorStop(0, fire ? '#4d2554' : '#ffffff');
      g.addColorStop(0.46, fire ? '#713052' : '#fffefa');
      g.addColorStop(0.89, fire ? '#f47146' : '#d5efff');
      g.addColorStop(1, fire ? '#ffcc55' : '#a3dafe');
      ctx.fillStyle = g;
      for (let i = 0; i < 21; i++) {
        const r = rng() * 0.5 + 0.5,
          p = (i - 10) * 0.068,
          u = 1 - Math.abs(p) * 1.27;
        ctx.beginPath();
        ctx.ellipse(p, -0.17 * u * r, 0.15 * r, 0.29 * r * u, 0, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = fire ? '#ffba5299' : '#e2f7ffde';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(rng() - 0.5, 0.05 * rng(), rng() * 0.41, 0.008, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    for (let i = 0; i < 34; i++) cloud(240 + rng() * 2610, 245 + rng() * 202, 72 + rng() * 196);
    cloud(1340, 387, 310);
    cloud(1810, 378, 270);
    cloud(1508, 436, 108);
    ctx.globalAlpha = 1;
    for (let k = 0; k < 3; k++) {
      const points = [];
      let h = 0;
      for (let i = 0; i <= 1024; i++) {
        h = 0.82 * h + 12 * (rng() - 0.5);
        points.push([
          3 * i,
          horizon - (sea ? 8 : 58) + 22 * k + 29 * Math.sin(i * 0.082 + k) + 15 * Math.cos(i * 0.15) + h,
        ]);
      }
      ctx.fillStyle = (fire ? ['#da6151', '#934261', '#622b54'] : ['#99cee6', '#79bfd8', '#6ab7c3'])[k];
      ctx.beginPath();
      ctx.moveTo(0, 768);
      for (const p of points) ctx.lineTo(...p);
      ctx.lineTo(3072, 768);
      ctx.fill();
      ctx.fillStyle = (fire ? ['#f48e55', '#c9615c', '#853856'] : ['#acd6eb', '#8fcddd', '#7cc2ca'])[k];
      for (let i = 6; i < points.length; i += 6) {
        const [x, y] = points[i],
          p = points[i - 6];
        if (p[1] > y) continue;
        ctx.beginPath();
        ctx.moveTo(...p);
        ctx.lineTo(x, y);
        ctx.lineTo(x - 19, y + 10 + 14 * Math.sin(i));
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const skyPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 600),
      new THREE.MeshBasicMaterial({ map: tex, fog: false, depthWrite: false }),
    );
    skyPlane.renderOrder = -5;
    scene.add(skyPlane);
    return skyPlane;
  }

  function water(scene, map) {
    const pos = [],
      uv = [],
      ndx = [];
    for (let i = 0; i <= 656; i++) {
      const s = i * 4 - 64,
        x = river(s),
        w = map ? 270 : width(s) + 1.5;
      pos.push(x - w, 0, -s, x + w, 0, -s);
      uv.push(map ? -16 : -1, s, map ? 16 : 1, s);
      const j = i * 2;
      if (i) ndx.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(ndx);
    const mat = new THREE.ShaderMaterial({
      defines: { LAND: map },
      uniforms: { time: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 ray;
        void main(){
          ray = position-cameraPosition;
          vUv=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 ray;
        uniform float time;
        float hash(vec2 p){
          vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
          q+=dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        float noise(vec2 p){
          vec2 f=fract(p),i=floor(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                     mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
        }
        void main(){
          float x=vUv.x;
          vec2 p=vec2(x*16.,vUv.y);
          float d=length(ray);
          float ripple=noise(p*vec2(.78,2.5)+vec2(.28,-.94)*time);
          float wave=noise(p*vec2(.31,.35)-vec2(.01,.19)*time);
          #if LAND == 2
          float vein = abs(wave-.5+.12*(ripple-.5));
          vec3 pool = mix(vec3(1.,.19,.015),vec3(1.,.88,.17),1.-smoothstep(.018,.115,vein));
          pool=mix(pool,vec3(.27,.09,.19),smoothstep(.14,.24,vein));
          gl_FragColor=vec4(mix(pool,vec3(.94,.41,.28),smoothstep(22.,158.,d)),1.);
          #elif LAND == 1
          float band=sin(.13*p.x+.034*p.y+wave*1.55);
          vec3 ocean=mix(vec3(.0,.32,.74),vec3(.02,.94,.84),.38+.29*wave+.29*band);
          ocean=mix(ocean,vec3(.98,1.,1.),smoothstep(.72,.86,ripple+.13*wave)*.86);
          gl_FragColor=vec4(mix(ocean,vec3(.52,.94,1.),smoothstep(13.,190.,d)),1.);
          #else
          float edge=abs(x)+.09*(wave-.5)+.045*(ripple-.5);
          float bank=smoothstep(.53,.99,edge);
          float shadow=smoothstep(.39,.76,noise(p*vec2(.12,.09))+edge*.37);
          vec3 col=mix(vec3(.005,.53,.74),vec3(.08,.89,.87),.55*wave+.42*bank);
          col=mix(col,vec3(.02,.41,.49),shadow*bank);
          col=mix(col,vec3(.37,.94,.86),smoothstep(.82,.99,edge));
          float reflectSky=1.-abs(normalize(ray).y);
          col=mix(col,vec3(.46,.87,1.),pow(reflectSky,4.)*(.84-bank*.74));
          float shine=smoothstep(.74,.81,ripple+.09*wave)*(.36+.62*wave);
          float foam=1.-smoothstep(.0,.011,abs(edge-.906));
          col=mix(col,vec3(.95,1.,1.),max(foam,shine)*(1.-smoothstep(20.,80.,d)));
          gl_FragColor=vec4(mix(col,vec3(.74,.93,.99),smoothstep(34.,210.,d)),1.);
          #endif
        }`,
    });
    scene.add(new THREE.Mesh(geometry, mat));
    return mat.uniforms.time;
  }

  const width = (s) => 15.4 + 1.6 * Math.sin(s * 0.046) + 0.85 * Math.cos(s * 0.093);
  function crown(b, x, y, z, r, c, top, rng) {
    b.lathe(
      x,
      y,
      z,
      [
        [-r * 0.67, 0, 0],
        [-r * 0.21, r, r * 0.8, c],
        [r * 0.35, r * 0.84, r * 0.77, c],
        [r * 0.72, r * 0.34, r * 0.33, top, r * 0.1],
        [r * 0.76, 0, 0, top],
      ],
      6,
      rng() * 3,
    );
  }
  const greens = [
    [0x1d9660, 0x75cb37],
    [0x229851, 0xa4d940],
    [0x087963, 0x46b94f],
    [0x62b938, 0xb6e942],
    [0x117949, 0x6bca32],
  ];
  function tree(b, x, y, z, h, rng, pine = false) {
    const leaves =
      -z > 1580 && -z < 2190
        ? [[0xdf542f, 0xffaf2a], [0xee8622, 0xffdc41], [0x8ba925, 0xffcd26], [0xcf403a, 0xff7653], greens[2]]
        : greens;
    const [c, top] = leaves[Math.floor(rng() * leaves.length)];
    b.lathe(
      x,
      y,
      z,
      [
        [0, h * 0.069, h * 0.07],
        [h * 0.68, h * 0.029, h * 0.03, 0x795043],
      ],
      5,
    );
    if (pine) {
      for (let i = 0; i < 3; i++) {
        const r = h * (0.27 - i * 0.049);
        b.lathe(
          x,
          y + h * (0.22 + 0.19 * i),
          z,
          [
            [0, 0, 0],
            [0.04 * h, r, r, c],
            [0.43 * h, 0, 0, i === 2 ? top : c],
          ],
          7,
          i,
        );
      }
    } else {
      crown(b, x, y + h * 0.8, z, h * 0.37, c, top, rng);
      for (const j of [-1, 1])
        crown(b, x + j * h * 0.24, y + h * (0.57 + rng() * 0.16), z + h * 0.12, h * 0.243, c, top, rng);
    }
  }
  function cliff(b, x, z, r, h, rng) {
    const col = rng() < 0.45 ? 0x7b9b9e : 0xb6bba1;
    b.lathe(
      x,
      -2,
      z,
      [
        [0, r * 1.15, r * 1.08],
        [h * 0.45, r, r, col],
        [h * 0.9, 0.81 * r, 0.86 * r, col],
        [h, 0.73 * r, 0.79 * r, 0x438147],
        [h + 1, 0.64 * r, 0.74 * r, 0x92ca3d],
        [h + 1.1, 0, 0, 0x98d03b],
      ],
      9,
      0.4,
    );
    for (let j = 0; j < 7; j++) {
      const f = (j * TAU) / 7,
        y = h * (0.47 + 0.48 * rng()),
        dx = Math.cos(f) * r * 0.8,
        dz = Math.sin(f) * r * 0.86;
      b.lathe(
        x + dx,
        -1,
        z + dz,
        [
          [0, 0.42 * r, 0.4 * r],
          [y * 0.72, r * 0.29, r * 0.28, 0x6c8988],
          [y, 0.18 * r, 0.22 * r, col],
          [y + 0.4, 0, 0, 0x76b838],
        ],
        5,
        f,
      );
      crown(b, x + dx, y - 0.2, z + dz, 1 + rng() * 2, 0x349154, 0x98cf41, rng);
    }
    for (let j = 0; j < 4; j++)
      tree(b, x + r * (rng() - 0.5), h - 1.25, z + r * (rng() - 0.5), 2 + rng() * 7, rng);
  }
  function falls(b, x, z, k, h, rng) {
    for (let j = 0; j < 9; j++) {
      const d = z + j * 0.82 - 3.6,
        u = x + k * (rng() * 0.44);
      const pts = [
        [u, h, d],
        [u - k * 0.9, h - 1, d],
        [u - k * 2.3, h * 0.75, d],
        [u - k * 3.3, 0, d],
      ];
      for (let a = 1; a < pts.length; a++) {
        const [p, q] = [pts[a - 1], pts[a]];
        b.quad(
          p,
          q,
          [q[0], q[1], d + 1.15],
          [p[0], p[1], d + 1.15],
          j % 3 === 0 ? 0xe8ffff : 0x8fe6fa,
          0.84 + rng() * 0.3,
        );
      }
      for (let m = 0; m < 3; m++)
        b.gem(u - k * (rng() * 4 + 3), rng() * 0.96, d, 1.9, 1 + rng(), 1.4, 0xedffff);
    }
  }
  function bridge(b, s) {
    const x = river(s),
      z = -s;
    for (const k of [-1, 1]) {
      b.lathe(x + 15 * k, 0, z, [
        [0, 0.7, 1.6],
        [21, 0.39, 1, 0x884533],
        [21.8, 0, 0, 0xf85522],
      ]);
      for (let j = -16; j < 16; j++) {
        const p = x + j,
          y = 16.6 + j * j * 0.011;
        b.quad(
          [p, y, z - 1.5],
          [p + 0.93, y + 0.022 * j, z - 1.5],
          [p + 0.93, y + 0.022 * j, z + 1.5],
          [p, y, z + 1.5],
          0x924533,
        );
        const u = z + k * 1.51;
        b.quad(
          [p, y + 0.04, u],
          [p + 1, y + 0.022 * j, u],
          [p + 1, y + 0.022 * j - 0.22, u],
          [p, y - 0.22, u],
          0x5a3938,
        );
        b.quad(
          [p, y + 1.5, u],
          [p + 1, y + 0.022 * j + 1.5, u],
          [p + 1, y + 0.022 * j + 1.39, u],
          [p, y + 1.39, u],
          0x734331,
        );
        if (j % 2 === 0)
          b.quad([p, y, u], [p + 0.1, y, u], [p + 0.1, y + 1.55, u], [p, y + 1.55, u], 0xd49045);
        b.tri([p, y, u], [p + 1, y + 0.022 * j, u], [p + 0.38, y - 1.35, u], j % 2 ? 0xff5b36 : 0xffde26);
      }
    }
  }
  function arch(b, s) {
    const x = river(s),
      z = -s,
      rng = random(s);
    const pts = [
      [-24, 0],
      [-16, 0],
      [-14, 10],
      [-12, 15],
      [-7, 18.5],
      [1, 20],
      [7, 19.6],
      [12, 16],
      [15, 11],
      [16, 0],
      [26, 0],
    ];
    for (let i = 1; i < pts.length; i++) {
      const [a, y] = pts[i - 1],
        [u, h] = pts[i];
      const left = [x + a, y, z + 3],
        right = [x + u, h, z + 3];
      const top = [x + a, 25 + 0.061 * a, z + 4],
        end = [x + u, 25 + 0.061 * u, z + 4];
      b.tri(left, right, end, 0x546f78);
      b.tri(end, top, left, 0x79908c);
      b.quad(left, right, [x + u, h, z - 5], [x + a, y, z - 5], 0x405468);
      b.quad(top, end, [x + u, 26 + 0.061 * u, z + 4], [x + a, 26 + 0.061 * a, z + 4], 0x379055);
      if (i > 2 && i < 9) {
        for (let j = 0; j < 4; j++) {
          const f = rng(),
            p = x + mix(a, u, f);
          b.tri(
            [p, 26 + 0.061 * (p - x), z + 4.1],
            [p + 1.3, 26 + 0.061 * (p - x), z + 4.1],
            [p + 0.74, 20 + rng() * 4, z + 3.97],
            j % 2 ? 0x239954 : 0x437e3e,
          );
        }
      }
    }
    for (let j = -20; j <= 20; j += 2) {
      crown(b, x + j, 25.8 + 0.061 * j, z + 3, 1 + rng() * 2, 0x27884f, 0x91c940, rng);
      if (j % 4 === 0) tree(b, x + j, 25 + 0.061 * j, z + 1, 4 + 5 * rng(), rng, s === 1340);
    }
    for (const k of [-1, 1]) {
      const p = x + 21 * k;
      b.lathe(
        p,
        -1,
        z,
        [
          [0, 7, 9],
          [14, 6.5, 8, 0x53686d],
          [24, 8, 7, 0x8a9792],
          [27, 6, 5, 0x4d8e39],
          [28, 0, 0, 0x80b837],
        ],
        8,
      );
      for (let j = 0; j < 5; j++) tree(b, p + rng() * 7 - 3, 26, z, 5 + rng() * 6, rng);
    }
  }
  function chunk(s0, mat, rng) {
    const b = new Batch();
    for (const k of [-1, 1]) {
      // Sand, bright grass, slope and ridge continue cleanly across chunk joins.
      const row = (s) => {
        return [
          [-1, -1],
          [0.65, 0.38],
          [2, 0.76],
          [5, 1.15],
          [11, 2.1 + Math.sin(0.096 * s)],
          [24, 10 + 4 * Math.sin(0.056 * s)],
          [44, 19 + 12 * Math.cos(0.024 * s)],
          [74, 18],
        ].map(([a, h]) => [river(s) + k * (width(s) + a), h, -s]);
      };
      let last = row(s0);
      for (let j = 4; j <= 80; j += 4) {
        const next = row(s0 + j);
        const colors = [0xffedb6, 0xffdf89, 0x91cf44, 0x62b837, 0x329450, 0x268362, 0x147862];
        for (let i = 0; i < colors.length; i++)
          b.quad(last[i], next[i], next[i + 1], last[i + 1], colors[i], 0.9 + 0.2 * rng());
        last = next;
      }
      const waterfall =
        ((s0 / 80) % 4 === 0 && k === 1) ||
        ((s0 / 80) % 5 === -1 && k === -1) ||
        ((s0 / 80) % 5 === 3 && k === -1);
      for (let j = 0; j < 4; j++) {
        const s = s0 + 13 + 20 * j;
        const r = 8 + rng() * 9,
          h = 13 + 34 * rng();
        const x = river(s) + k * (28 + r + rng() * 14);
        if (j === 2 && waterfall) {
          const w = width(s);
          cliff(b, river(s) + k * (w + 10), -s, 10, 33, rng);
          falls(b, river(s) + k * (w + 0.4), -s, k, 30, rng);
        } else if (rng() > 0.21) cliff(b, x, -s, r, h, rng);
      }
      for (let j = 0; j < 27; j++) {
        const s = s0 + rng() * 80,
          d = 3.4 + rng() * 17;
        if (waterfall && Math.abs(s - s0 - 53) < 5) continue;
        const base = river(s) + k * (width(s) + d);
        tree(
          b,
          base,
          d < 11 ? 0.7 : 2,
          -s,
          3 + d * 0.5 + rng() * 6,
          rng,
          s0 >= 800 && s0 < 1570 ? rng() < 0.83 : rng() < 0.13,
        );
      }
      for (let j = 0; j < 30; j++) {
        const s = s0 + rng() * 80,
          x = river(s) + k * width(s),
          r = 0.5 + rng() * 1.8;
        if (j % 2 === 0) {
          const a = x + k * (rng() * 2 - 0.35);
          b.lathe(
            a,
            0,
            -s,
            [
              [-0.45, r, r],
              [r * 0.46, 0.82 * r, 0.76 * r, 0x647e84],
              [r * 0.92, 0.42 * r, 0.42 * r, 0x99aaa1],
              [r, 0.0, 0, 0xbbc4a9],
            ],
            5,
            s,
          );
        } else {
          crown(b, x + k * (2 + rng() * 3), 1.4, -s, r, 0x409b34, 0x9fdb30, rng);
        }
        for (let n = 0; n < 3; n++) {
          const a = x + k * (2.3 + rng() * 2.8);
          b.tri(
            [a, 0.84, -s],
            [a + 0.28, 0.85, -s],
            [a + rng() - 0.5, 1.4 + rng() * 0.8, -s + 0.1],
            n === 2 ? 0xcde738 : 0x74c837,
          );
        }
      }
    }
    for (const s of [617, 1340, 1885]) if (s >= s0 && s < s0 + 80) arch(b, s);
    for (const s of [354, 972, 1540, 2124]) if (s >= s0 && s < s0 + 80) bridge(b, s);
    const mesh = b.mesh(mat);
    mesh.frustumCulled = false;
    return mesh;
  }
  function createValley(scene, mat, map = 0) {
    const rng = random(97),
      sky = paintedSky(scene, rng, map),
      clock = water(scene, map),
      wildlife = S.wildlife(scene, mat, map),
      chunks = new Map();
    // Generate a rolling window, recycling GPU memory behind the camera.
    function update(s, camera, t, direction) {
      sky.position.set(camera.position.x, 84 + camera.position.y, camera.position.z - 370);
      sky.rotation.y = 0;
      if (direction) {
        const angle = Math.atan2(-direction.x, -direction.z);
        sky.position.x -= 370 * Math.sin(angle);
        sky.position.z += 370 * (1 - Math.cos(angle));
        sky.rotation.y = angle;
      }
      clock.value = t;
      wildlife(s, t);
      const start = Math.floor((s - 32) / 80) * 80,
        end = s + 217;
      for (const [key, mesh] of chunks) {
        if (key < start || key > end) {
          scene.remove(mesh);
          mesh.geometry.dispose();
          chunks.delete(key);
        }
      }
      for (let i = start; i <= end; i += 80) {
        if (!chunks.has(i)) {
          const obj = (map ? S.terrain[map] : chunk)(i, mat, random(27997 + i * 297));
          chunks.set(i, obj);
          scene.add(obj);
        }
      }
    }
    return update;
  }
  Object.assign(S, { createValley, Batch, random, TAU });
})();
