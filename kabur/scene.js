'use strict';
// Shared geometry, one draw per shape in each scenery block.
function campus(canvas, low) {
  const T = THREE,
    gl = new T.WebGLRenderer({ canvas, antialias: !low, alpha: false, powerPreference: 'low-power' });
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(55, 1, 0.12, 96);
  const { sin, cos, PI } = Math;
  const foam = 0xfff6dd,
    ink = 0x19293e,
    gold = 0xffb317,
    teal = 0x116875,
    red = 0xe3432c;
  scene.background = new T.Color(0x88ddff);
  scene.fog = new T.Fog(0xfff1dc, 14, 57);
  scene.add(new T.HemisphereLight(0xfff9ed, 0xe2dfff, 1.976));
  const sun = new T.DirectionalLight(0xffefcd, 2.35);
  sun.position.set(-7, 10, 3);
  scene.add(sun);
  const bounceLight = new T.DirectionalLight(0xfff0dc, 1.1);
  bounceLight.position.set(2, 1, -6);
  scene.add(bounceLight);
  const geo = [
    new T.BoxGeometry(),
    new T.SphereGeometry(0.5, 8, 6),
    new T.SphereGeometry(0.5, 6, 4),
    new T.TorusGeometry(0.44, 0.085, 5, 16),
  ];
  const mat = new T.MeshLambertMaterial(),
    dummy = new T.Object3D(),
    tint = new T.Color();
  function batch(capacities, material = mat) {
    const root = new T.Group();
    scene.add(root);
    root.parts = capacities.map((count, i) => {
      const obj = new T.InstancedMesh(geo[i], material, count);
      obj.frustumCulled = false;
      obj.count = 0;
      root.add(obj);
      return obj;
    });
    return root;
  }
  let current;
  function part(kind, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    let o = current.parts[kind],
      i = o.count++;
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(rx, ry, rz);
    dummy.updateMatrix();
    o.setMatrixAt(i, dummy.matrix);
    o.setColorAt(i, tint.setHex(c));
  }
  const box = (...a) => part(0, ...a),
    ball = (...a) => part(1, ...a),
    leaf = (...a) => part(2, ...a);
  const labels = {};
  function sign(text, x, y, z, w, h, col = '#125663', angle = 0) {
    const id = col + text;
    if (!labels[id]) {
      const el = document.createElement('canvas');
      el.width = 512;
      el.height = 112;
      let ctx = el.getContext('2d');
      ctx.fillStyle = col;
      ctx.fillRect(0, 0, 512, 112);
      ctx.fillStyle = '#fffbe8';
      ctx.font = '900 italic 68px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 60, 466);
      const map = new T.CanvasTexture(el);
      map.colorSpace = T.SRGBColorSpace;
      labels[id] = new T.MeshBasicMaterial({ map });
    }
    const s = new T.Mesh(new T.PlaneGeometry(w, h), labels[id]);
    s.position.set(x, y, z);
    s.rotation.y = angle;
    current.add(s);
  }
  function motor(x, y, z, c) {
    for (const r of [-1, 1]) {
      ball(x + r * 0.64, y + 0.316, z, 0.603, 0.62, 0.255, ink);
      ball(x + r * 0.64, y + 0.316, z + 0.036, 0.354, 0.352, 0.263, 0x8396a9);
    }
    box(x, y + 0.43, z, 1.4, 0.18, 0.42, ink);
    ball(x + 0.39, y + 0.694, z, 1.13, 0.55, 0.56, c);
    ball(x + 0.38, y + 0.935, z, 0.97, 0.203, 0.55, ink);
    box(x - 0.56, y + 0.77, z, 0.21, 0.83, 0.36, c, 0, 0, 0.24);
    ball(x - 0.659, y + 1.12, z, 0.46, 0.38, 0.53, c);
    ball(x - 0.784, y + 1.14, z + 0.1, 0.31, 0.24, 0.42, foam);
    box(x - 0.62, y + 1.31, z, 0.123, 0.097, 0.84, ink);
    box(x - 0.58, y + 1.429, z + 0.34, 0.045, 0.29, 0.044, ink, 0, 0, -0.4);
    ball(x - 0.51, y + 1.59, z + 0.34, 0.24, 0.14, 0.09, ink);
  }
  // Painted sky and distant hills remain visible beyond the short draw distance.
  function horizon() {
    const el = document.createElement('canvas');
    el.width = 1536;
    el.height = 640;
    const ctx = el.getContext('2d');
    const sky = ctx.createLinearGradient(0, 30, 0, 388);
    sky.addColorStop(0, '#3197f0');
    sky.addColorStop(0.62, '#83d8ff');
    sky.addColorStop(1, '#fff1cc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1536, 640);
    for (let x = 0; x < 1580; x += 273) {
      let y = 131 + 83 * Math.cos(x);
      ctx.fillStyle = '#fffdf0ca';
      for (let i = -3; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(x + i * 30, y + Math.abs(i) * 10, 43, 42 - 5 * Math.abs(i), 0, 0, 7);
        ctx.fill();
      }
    }
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = ['#9ac7dd', '#87b9c8', '#78b9ab'][j];
      ctx.beginPath();
      ctx.moveTo(0, 610);
      for (let i = 0; i <= 1536; i += 6)
        ctx.lineTo(
          i,
          305 + j * 35 + 42 * sin(i * 0.01227 + j * 2) + 13 * cos(i * 0.02863) + 4 * sin(i * 0.09),
        );
      ctx.lineTo(1536, 610);
      ctx.fill();
    }
    const map = new T.CanvasTexture(el);
    map.colorSpace = T.SRGBColorSpace;
    const skyMesh = new T.Mesh(
      new T.SphereGeometry(80, 48, 24),
      new T.MeshBasicMaterial({ map, side: T.DoubleSide, fog: false }),
    );
    skyMesh.scale.set(-1, 0.51, 1);
    scene.add(skyMesh);
  }
  horizon();
  // Bake canopy shadows once. No real-time shadow passes or postprocessing.
  function shade(water) {
    const el = document.createElement('canvas');
    el.width = el.height = 384;
    const ctx = el.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 384, 384);
    let seed = 31;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    ctx.translate(192, 192);
    ctx.scale(19.2, 19.2);
    for (let s of [-1, 1]) {
      const g = ctx.createLinearGradient(1.5 * s, 0, 5.6 * s, 0);
      g.addColorStop(0, 'white');
      g.addColorStop(0.58, '#efefef');
      g.addColorStop(1, '#777');
      ctx.fillStyle = g;
      ctx.fillRect(1.5 * s, -10, 8.5 * s, 20);
      if (water) {
        ctx.fillStyle = '#aaa';
        ctx.fillRect(s * 3.34, -10, 0.08 * s, 20);
        for (let i = -10; i < 10; i += 2) ctx.fillRect(3.34 * s, i, 1 * s, 0.11);
        continue;
      }
      for (let z = -14; z < 16; z += 6.67) {
        let x = s * 4.61 + 0.99;
        ctx.fillStyle = '#8b8b8b';
        ctx.beginPath();
        ctx.ellipse(x, z, 1.83, 1.38, 0.84, 0, 7);
        ctx.fill();
        for (let i = 0; i < 155; i++) {
          const a = rand() * 6.28,
            d = 1 + rand() * 1.97;
          ctx.fillStyle = rand() < 0.33 ? '#929292' : '#acacac';
          ctx.beginPath();
          ctx.ellipse(
            x + d * cos(a),
            z + d * sin(a) * 0.82,
            0.13 + rand() * 0.417,
            0.075 + rand() * 0.24,
            a * 0.3,
            0,
            7,
          );
          ctx.fill();
        }
      }
    }
    const texture = new T.CanvasTexture(el);
    const m = new T.MeshLambertMaterial();
    m.userData.shadow = texture;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.canopy = { value: texture };
      shader.vertexShader =
        'varying vec3 vBlock;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n vBlock=(instanceMatrix*vec4(transformed,1.0)).xyz;',
        );
      shader.fragmentShader =
        'varying vec3 vBlock; uniform sampler2D canopy;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          [
            'float shading=texture2D(canopy,vBlock.xz*vec2(.05,-.05)+.5).r;',
            'float ground=1.-smoothstep(.13,1.93,vBlock.y);',
            'outgoingLight*=mix(vec3(1.),mix(vec3(.055,.19,.55),vec3(1.06,1.02,.98),shading*shading),ground);',
            'outgoingLight*=.80+.20*smoothstep(0.,3.6,vBlock.y)+.20*ground;',
            '#include <opaque_fragment>',
          ].join('\n'),
        );
    };
    return m;
  }
  const pavement = shade(false),
    pier = shade(true);
  const blocks = [];
  function build(k, second) {
    const water = k === 2,
      park = k === 5,
      stall = k === 1,
      garage = k === 3,
      library = k === 4;
    const g = (current = batch([520, 180, 430], water ? pier : pavement));
    blocks.push(g);
    const base = [0xe2be94, 0xedb484, 0xe0a46e, 0x889aab, 0xdda58b, 0xe5c693][k];
    box(0, -0.153, 0, 8.43, 0.3, 20, base);
    for (let i = -9; i < 11; i++) {
      if (water || i % 2) box(0, 0.001, i, 8.35, 0.003, water ? 0.054 : 0.024, garage ? 0x748895 : 0xb38e70);
      if (i % 2)
        for (let s of [-1, 1]) {
          box(1.26 * s, 0.009, i, 0.069, 0.012, 0.91, foam);
          box(4.18 * s, 0.064, i, 0.23, 0.19, 1.994, water ? 0x934636 : (i + 9) % 4 === 0 ? foam : ink);
          if (!water) box(4.022 * s, 0.008, i, 0.055, 0.01, 2, foam);
        }
      for (let j = 0; j < 3; j++) {
        const x = 3.86 * sin(54 * i + j * 4.93);
        box(
          x,
          0.006,
          i + j * 0.23,
          0.03 + 0.083 * (j % 2),
          0.004,
          0.049,
          j % 2 ? base : garage ? 0x768495 : 0xd09c70,
          0,
          i,
          0,
        );
      }
    }
    for (let s of [-1, 1]) {
      if (water) {
        box(17 * s, -0.43, 0, 26, 0.12, 20, 0x2fbfc7);
        for (let j = -9; j <= 9; j += 2) {
          box(4.18 * s, 0.714, j, 0.184, 1.53, 0.207, red);
          box(4.18 * s, 1.41, j, 0.251, 0.093, 0.244, gold);
          ball(4.18 * s, 1.58, j, 0.24, 0.29, 0.24, foam);
          for (let i = 0; i < 4; i++)
            box(
              (10 + 4 * cos(j * 3 + i)) * s,
              -0.36,
              j + 0.42 * i,
              1.18,
              0.022,
              0.12,
              i % 2 ? 0x73eff1 : 0xbbf6fc,
            );
          leaf(6.8 * s, -0.29, j, 0.95, 0.131, 1.154, 0x73b63f);
          leaf(6.8 * s, -0.137, j, 0.426, 0.242, 0.414, 0xff8071);
          leaf(18 * s, 0.28, j, 7, 2.17, 6, 0x219a6c);
        }
        for (let y of [0.51, 1.22]) box(s * 4.18, y, 0, 0.185, 0.143, 20, red);
        for (let z of [-5, 5]) {
          const x = s * (9 + sin(z) * 2);
          ball(x, -0.08, z, 2.71, 0.56, 0.974, 0x9d4b30);
          ball(x, 0.05, z, 2.37, 0.385, 0.784, 0xffcf46);
          box(x, 1.33, z, 0.08, 2.67, 0.08, ink);
          for (let i = 0; i < 14; i++)
            box(x + 0.52 - 0.035 * i, 0.51 + i * 0.148, z, 1 - 0.069 * i, 0.155, 0.076, foam);
          grove(16 * s, z, k, z);
        }
        continue;
      }
      box(s * 6, 0.021, 0, 3.52, 0.16, 20, 0xffdcb1);
      box(s * 4.83, 0.149, 0, 0.79, 0.12, 19.99, 0x78ac42);
      if (park) {
        box(14 * s, -0.16, 0, 17, 0.49, 20, 0x89c447);
        for (let j = 0; j < 5; j++) {
          grove(s * (7 + (j % 2) * 4), -9 + j * 4, k, j + second);
          for (let a = 0; a < 4; a++)
            leaf(s * (6.1 + a), 0.44, -8 + j * 4, 0.93, 0.69, 1.39, a % 2 ? 0x529e46 : 0x217e64);
        }
        for (let z of [-6, 4]) {
          for (let i = 0; i < 4; i++) box((5.91 + i * 0.139) * s, 0.665, z, 0.122, 0.081, 2.8, 0xad542f);
          for (let i = 0; i < 3; i++) box(6.42 * s, 0.84 + i * 0.17, z, 0.11, 0.13, 2.8, 0xcf673b);
          for (let a of [-1, 1]) box(6.23 * s, 0.39, z + a, 0.42, 0.6, 0.12, ink);
        }
      } else if (stall) {
        const names = second ? ['ES TEH', 'BAKSO', 'SOTO'] : ['NASGOR', 'KOPI', 'MIE AYAM'];
        for (let j = -1; j <= 1; j++) {
          let z = j * 6.66,
            c = [red, teal, 0xf4a428][j + 1];
          box(s * 8, 1.57, z, 3.11, 2.93, 6.37, 0x8a4736);
          box(s * 6.4, 2.02, z, 0.16, 1.84, 5.93, 0x4b3232);
          box(s * 5.84, 0.59, z, 0.94, 1.16, 5.78, c);
          box(s * 5.84, 1.21, z, 1.25, 0.104, 5.96, 0xffd59e);
          for (let f = 0; f < 9; f++) {
            box(s * 6.11, 3.05, z - 2.896 + f * 0.724, 2.88, 0.19, 0.726, f % 2 ? foam : c, 0, 0, s * 0.249);
            box(s * 4.76, 2.545, z - 2.896 + f * 0.724, 0.132, 0.39, 0.726, f % 2 ? foam : c);
            ball(s * 4.76, 2.38, z - 2.896 + f * 0.724, 0.139, 0.41, 0.728, f % 2 ? foam : c);
            ball(s * 5.55, 1.38, z - 2.42 + f * 0.61, 0.41, 0.33, 0.441, foam);
            leaf(s * 5.55, 1.523, z - 2.42 + f * 0.61, 0.315, 0.21, 0.31, f % 2 ? 0xd17a31 : 0x7eb447);
          }
          sign(names[j + 1], 5.45 * s, 3.38, z, 4.18, 0.86, s > 0 ? '#c04026' : '#106c69', -1.27 * s);
          grove(8.91 * s, z, k, j);
        }
      } else {
        const facade = garage ? 0x8da5b1 : library ? 0xcf704d : 0xffda9c;
        box(s * 10.1, 3.92, 0, 4.73, 7.89, 19.99, facade);
        for (let floor of [0, 3.5]) {
          box(7.46 * s, 3.39 + floor, 0, 2.14, 0.31, 20, foam);
          box(7.46 * s, 3.18 + floor, 0, 2.04, 0.135, 20, 0xd2a170);
          for (let z = -8.33; z < 10; z += 3.333) {
            box(7.684 * s, 1.82 + floor, z, 0.19, 2.38, 2.9, ink);
            box(7.57 * s, 1.85 + floor, z, 0.065, 2.11, 2.69, library ? 0x24495d : 0x498597);
            box(7.46 * s, 2.49 + floor, z, 0.148, 0.094, 2.79, foam);
            box(7.49 * s, 1.81 + floor, z, 0.131, 2.28, 0.09, foam);
            box(6.72 * s, 1.74 + floor, z + 1.6, 0.39, 3.47, 0.39, foam);
            box(6.72 * s, 0.34 + floor, z + 1.6, 0.55, 0.63, 0.55, 0xe8c08e);
            if (library && !floor) {
              for (let i = 0; i < 9; i++)
                box(
                  s * 7.32,
                  1.54,
                  z - 1.1 + i * 0.262,
                  0.29,
                  0.84 + 0.37 * cos(i),
                  0.226,
                  [red, teal, gold, foam][i % 4],
                );
              box(s * 7.32, 0.958, z, 0.43, 0.153, 2.91, 0x9e5835);
            }
          }
        }
        box(8.76 * s, 7.67, 0, 5.44, 0.39, 20, 0xc6492c, 0, 0, s * 0.311);
        if (garage) {
          box(6.5 * s, 2.54, 0, 3.457, 0.168, 20, 0x236377, 0, 0, 0.11 * s);
          for (let i = 0; i < 8; i++)
            motor(5.94 * s, 0.113, -8.72 + i * 2.465, [teal, red, gold, ink][i % 4]);
        }
      }
      for (let j = 0; j < 3; j++) {
        const z = -6.67 + j * 6.67,
          x = 4.78 * s;
        if (!stall && !garage && (k !== 0 || j !== 2) && (!second || j !== 1)) grove(x, z, k, j + second);
        for (let f = 0; f < 7; f++) {
          const along = z - 2.79 + f * 0.92;
          leaf(x, 0.374, along, 0.79, 0.51 + (f % 3) * 0.13, 1.41, f % 2 ? 0x33935b : 0x6fae36);
          if (f % 2 && !garage) {
            for (let a of [-1, 0, 1])
              leaf(
                x - 0.23 * s,
                0.713 + 0.172 * cos(a * 3),
                along + a * 0.227,
                0.27,
                0.227,
                0.239,
                a ? 0xff6660 : 0xffcf25,
              );
          }
        }
      }
      box(4.41 * s, 2.39, -4.31, 0.097, 4.7, 0.101, ink);
      box(4 * s, 4.57, -4.31, 0.9, 0.11, 0.11, ink);
      ball(3.61 * s, 4.46, -4.31, 0.47, 0.218, 0.34, foam);
      box(4.31 * s, 3.59, -4.31, 0.66, 1.49, 0.108, second ? teal : red);
      for (let i of [-1, 1])
        box(s * 4.31, 3.62 + i * 0.15, -4.249, 0.361, 0.36, 0.034, i === 1 ? foam : gold, 0, 0, 0.79);
      if (!second && s === -1) {
        box(4.96 * s, 1.31, 3.5, 0.13, 2.65, 0.11, ink);
        sign(
          ['REKTORAT', 'KANTIN', '', 'PARKIR', 'PERPUS', 'TAMAN'][k],
          4.94 * s,
          2.64,
          3.55,
          2.71,
          0.656,
          '#136675',
          -0.43 * s,
        );
      }
    }
    if (k === 0 && !second) {
      const z = 8,
        raise = 1.97;
      box(0.07, 6.35, z, 0.08, 4.8, 0.07, 0x7d8486);
      for (let f = 0; f < 2; f++) box(1.17, 8.49 - f * 0.52, z, 2.2, 0.533, 0.073, f ? foam : red);
      box(0, 4.47 + raise, z, 11.24, 1.26, 0.52, teal);
      for (let s of [-1, 1]) {
        sign('KAMPUS  ILYXX', 0, 4.47 + raise, z + 0.275 * s, 6.23, 1.04, '#105662', s === 1 ? 0 : PI);
        box(s * 4.76, 3, z, 0.75, 6, 0.72, foam);
        box(s * 4.76, 0.54, z, 1.03, 1.08, 0.95, 0xb65431);
      }
      box(0, 5.13 + raise, z, 11.42, 0.19, 0.78, gold);
    }
    if (k === 1 || k === 5 || k === 2) {
      for (let j = 0; j < 22; j++) {
        const x = (j - 10.5) * 0.47,
          y = 6.49 + 0.044 * x * x;
        box(x, y, 3, 0.52, 0.035, 0.03, ink, 0, 0, x * 0.084);
        box(x, y - 0.24, 3, 0.354, 0.475, 0.05, [foam, red, gold, teal][j % 4], 0.14, 0, x * 0.084);
      }
    }
    for (const o of g.parts)
      if (o.count > o.instanceMatrix.count) throw Error('Scenery capacity ' + k + ' ' + o.count);
  }
  function grove(x, z, k, j) {
    const pink = k === 5 || (k === 4 && j === 2);
    const height = 5.13 + 0.52 * cos(j * 3 + x);
    box(x, height * 0.46, z, 0.314, height * 0.91, 0.34, 0x79513c, 0, 0, 0.053 * sin(z));
    for (let s of [-1, 1]) box(x + 0.53 * s, height * 0.72, z, 0.224, 2.3, 0.24, 0x674737, 0, 0, -0.65 * s);
    const colors = pink
      ? [0xe74a54, 0xf37a7d, 0xffad82, 0xdf4564, 0xffba88]
      : [0x157a5a, 0x3ca552, 0x83bd43, 0x298f5b, 0xaacc47];
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4 + j,
        R = i < 7 ? 1.31 : 2.17;
      leaf(
        x + R * cos(a),
        height + (i < 7 ? 0.6 : 0) + 0.46 * sin(2 * a),
        z + R * sin(a),
        i < 7 ? 3.13 : 1.81,
        1.98 + sin(a) * 0.4,
        2.23,
        colors[i % 5],
        a * 0.2,
        a,
      );
    }
  }
  for (let k = 0; k < 6; k++) {
    build(k, 0);
    build(k, 1);
  }
  const active = batch([580, 240, 160, 58]);
  const jacket = [0xffbd12, 0x12b9a7, 0xf55380, 0xa686ff, 0x1d2739];
  function runner(x, y, z, phase, lean, slide, jump, prof, skin) {
    const bend = slide ? 1 : 0,
      bob = (1 - Math.abs(sin(phase))) * 0.087;
    const hip = 0.72 + y + bob - 0.5 * bend,
      head = hip + 0.99 - 0.64 * bend,
      chest = hip + 0.39 - 0.26 * bend;
    const top = prof ? 0x3855a1 : jacket[skin],
      pants = prof ? 0x604335 : 0x233d68;
    const face = 0xf2a268,
      hair = prof ? 0x4a4240 : 0x422122;
    const tx = x + lean * 0.35,
      tz = z - 0.145 + 0.17 * bend;
    ball(tx, chest, tz, 0.823, 0.963 - 0.51 * bend, 0.615 + 0.41 * bend, top, 0.19, 0, -lean * 0.36);
    for (let s of [-1, 1]) {
      const a = jump ? s * 0.78 : sin(phase) * s;
      const leg = slide ? -1.23 : 0.88 * a - 0.12;
      const shin = slide ? -0.42 : leg + 0.18 + 0.73 * Math.max(0, -cos(phase) * s);
      const hx = x + s * 0.16,
        knee = hip - 0.33 * cos(leg),
        kz = z - 0.33 * sin(leg);
      ball(hx, (hip + knee) / 2, (z + kz) / 2, 0.29, 0.54, 0.295, pants, leg);
      ball(hx, knee - 0.14 * cos(shin), kz - 0.14 * sin(shin), 0.246, 0.455, 0.25, pants, shin);
      const footY = Math.max(y + 0.108, knee - 0.285 * cos(shin)),
        fz = kz - 0.294 * sin(shin);
      ball(hx, footY, fz - 0.065, 0.316, 0.236, 0.51, foam, shin * 0.47);
      ball(hx, footY + 0.028, fz + 0.085, 0.319, 0.133, 0.211, prof ? ink : red);
      const arm = slide ? 1.28 : -1.11 * a + 0.08,
        ax = tx + 0.429 * s;
      ball(ax, chest + 0.014, tz - 0.21 * sin(arm), 0.27, 0.55, 0.28, top, arm);
      ball(ax, chest - 0.141 * cos(arm), tz - 0.396 * sin(arm), 0.238, 0.251, 0.266, face);
      ball(tx + 0.462 * s, head - 0.01, tz - 0.067, 0.162, 0.221, 0.12, face);
    }
    ball(tx, head, tz - 0.107, 0.987, 0.948, 0.927, face);
    ball(tx, head + 0.133, tz - 0.062, 1.076, 0.898, 1.004, hair);
    for (let i = -2; i <= 2; i++)
      ball(
        tx + i * 0.183,
        head - 0.005,
        tz + 0.289 - Math.abs(i) * 0.058,
        0.291,
        0.448,
        0.252,
        hair,
        0.21,
        0,
        i * 0.22,
      );
    if (!prof) {
      ball(tx, head + 0.317, tz - 0.079, 1.148, 0.701, 1.123, red);
      ball(tx, head + 0.171, tz + 0.359, 1.061, 0.118, 0.675, 0xe02a25, -0.063);
      ball(tx, head + 0.65, tz - 0.08, 0.136, 0.078, 0.134, 0xb4211a);
      const bz = tz + 0.317,
        bh = chest + 0.067;
      for (const side of [-1, 1])
        box(tx + 0.248 * side, bh + 0.153, bz - 0.235, 0.093, 0.413, 0.404, 0x103c53);
      ball(tx, bh, bz, 0.69, 0.844 - 0.401 * bend, 0.48, 0x0b415e);
      ball(tx, bh + 0.018, bz + 0.068, 0.642, 0.749 - 0.334 * bend, 0.441, 0x1198a2);
      box(tx, bh + 0.13, bz + 0.289, 0.209, 0.121, 0.019, foam);
      ball(tx, bh - 0.138, bz + 0.206, 0.554, 0.301, 0.257, 0x14677e);
      box(tx, bh - 0.069, bz + 0.319, 0.401, 0.022, 0.022, gold);
    } else {
      for (let i = -2; i < 3; i++)
        for (let v = 0; v < 3; v++)
          box(
            tx + i * 0.112,
            chest - 0.18 + v * 0.162,
            tz + 0.303 - Math.abs(i) * 0.024,
            0.076,
            0.077,
            0.039,
            0xffb049,
            0,
            0,
            0.79,
          );
      box(x - 0.56, chest + 0.18, z + 0.17, 0.52, 0.774, 0.061, foam, 0, 0, 0.38);
      for (let i = 0; i < 4; i++) box(x - 0.57, chest + 0.24 - i * 0.073, z + 0.204, 0.28, 0.026, 0.019, ink);
    }
  }
  function object(o, z, time) {
    const x = o.l * 2.52;
    const type = o.type;
    if (type === 'coin' || type === 'coffee' || type === 'shield') {
      let y = 0.99 + 0.127 * sin(4 * time + o.d * 0.22);
      if (type === 'coin') {
        const a = time * 3.25 + o.d * 0.18;
        ball(x, y, z, 0.591, 0.601, 0.17, gold, 0, a);
        part(3, x, y, z, 0.536, 0.536, 0.61, 0xffeb58, 0, a);
        box(x, y, z, 0.091, 0.289, 0.18, 0xfff98a, 0, a);
      } else {
        part(3, x, y, z, 1.33, 1.33, 1.33, type === 'shield' ? 0x39e5ff : gold);
        if (type === 'coffee') {
          ball(x, y, z, 0.64, 0.75, 0.633, foam);
          box(x, y, z, 0.57, 0.287, 0.577, 0x99421d);
          ball(x, y + 0.355, z, 0.765, 0.191, 0.75, 0x462d25);
        } else {
          ball(x, y, z, 0.827, 0.93, 0.621, 0x0aa4c9);
          box(x, y, z + 0.322, 0.15, 0.606, 0.071, foam);
          box(x, y, z + 0.344, 0.533, 0.142, 0.061, foam);
        }
      }
      return;
    }
    ball(x, 0.028, z, 2.21, 0.035, 1.26, 0x756369);
    if (type === 'bike') {
      motor(x, 0, z, red);
      return;
    }
    if (type === 'desk') {
      for (let s of [-1, 1])
        for (let r of [-1, 1]) box(x + s * 0.77, 0.431, z + 0.274 * r, 0.091, 0.82, 0.096, ink);
      box(x, 0.72, z, 1.794, 0.314, 0.63, 0xab5432);
      box(x, 0.91, z, 2.01, 0.153, 0.863, 0xffae50);
      for (let i = 0; i < 3; i++)
        box(x + 0.51, 1.033 + i * 0.084, z, 0.53, 0.086, 0.499, [teal, foam, red][i], 0, i * 0.32);
    } else if (type === 'bar') {
      for (let s of [-1, 1]) {
        box(x + s * 0.99, 1.221, z, 0.133, 2.44, 0.18, ink);
        box(x + s * 0.99, 0.124, z, 0.31, 0.257, 0.74, red);
      }
      box(x, 1.915, z, 2.176, 1.464, 0.285, red);
      box(x, 1.9, z + 0.148, 1.91, 1.21, 0.06, 0x9d2020);
      for (let s of [-1, 1]) box(x + s * 0.277, 1.86, z + 0.205, 0.779, 0.199, 0.083, foam, 0, 0, s * 0.613);
    } else {
      box(x, 1.388, z, 1.928, 2.736, 1.19, 0x174759);
      for (let i = 0; i < 2; i++) {
        const cx = x - 0.448 + i * 0.896;
        box(cx, 1.398, z + 0.602, 0.85, 2.54, 0.055, 0x198098);
        for (let j = 0; j < 3; j++) box(cx, 2.21 - j * 0.119, z + 0.642, 0.531, 0.054, 0.038, ink);
        box(cx + 0.215, 1.336, z + 0.651, 0.116, 0.351, 0.07, foam);
      }
      box(x, 0.397, z + 0.65, 1.88, 0.348, 0.064, gold);
      for (let j = -2; j <= 2; j++)
        box(x + j * 0.348, 0.399, z + 0.689, 0.175, 0.34, 0.043, ink, 0, 0, -0.38);
    }
  }
  const shadeEl = document.createElement('canvas');
  shadeEl.width = shadeEl.height = 64;
  const brush = shadeEl.getContext('2d');
  const gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#ffffffab');
  gradient.addColorStop(0.51, '#ffffff74');
  gradient.addColorStop(1, '#ffffff00');
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 64, 64);
  const shadowMat = new T.MeshBasicMaterial({
    color: 0x251b3e,
    transparent: true,
    depthWrite: false,
    map: new T.CanvasTexture(shadeEl),
  });
  const shadows = [0, 1].map(() => {
    const m = new T.Mesh(new T.PlaneGeometry(1.99, 1.59), shadowMat);
    m.rotation.x = -PI / 2;
    scene.add(m);
    return m;
  });
  let width,
    height,
    cast,
    disposed = false;
  loadCast().then((file) => {
    if (file && !disposed) cast = actors(T, scene, file);
  });
  function dispose() {
    disposed = true;
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
    pier.userData.shadow.dispose();
    pavement.userData.shadow.dispose();
    scene.background?.dispose?.();
    gl.dispose();
    gl.forceContextLoss();
  }
  function resize(scale) {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, Math.sqrt(scale / (width * height)), 2);
    gl.setSize(Math.round(width * ratio), Math.round(height * ratio), false);
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
  }
  function draw(r) {
    const d = r.d,
      t = r.time;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i],
        z = ((((d + 161 - i * 20) % 240) + 240) % 240) - 161;
      b.position.z = z;
      b.visible = z >= -68 && z <= (r.cinema && (t < 1.73 || !r.hp) ? 66 : 17);
    }
    current = active;
    for (let o of active.parts) o.count = 0;
    for (let o of r.items) {
      const z = d - o.d;
      if (z < 0.7 && z > -58 && !o.used) object(o, z, t);
    }
    const jump = r.y > 0.07,
      slide = r.slide > 0;
    const x = r.x * 2.52;
    const show = r.safe <= 0 || r.shield || Math.floor(t * 10) % 4 !== 0;
    shadows[0].position.set(x + 0.09, 0.038, 0);
    shadows[0].scale.setScalar(1 - 0.123 * r.y);
    shadows[1].position.set(x * 0.52 - 1.42, 0.037, 2.05 + (1 - r.chase) * 4);
    shadows[1].visible = r.chase > 0;
    if (cast) {
      cast[0](r, show);
      cast[1](r, r.chase > 0);
    } else if (show) runner(x, r.y, 0, r.step, (r.lane - r.x) * 0.72, slide, jump, false, r.skin);
    if (r.shield)
      for (let i = 0; i < 12; i++)
        ball(
          x + sin(i + 3 * t) * 0.82,
          r.y + 1 + 0.71 * sin(i + 4 * t),
          0.82 * cos(i + t * 3),
          0.11,
          0.11,
          0.11,
          0x29efff,
        );
    if (!cast && r.chase > 0) {
      const z = 2.05 + (1 - r.chase) * 4;
      runner(x * 0.52 - 1.42, 0, z, r.step + 0.83, 0, false, false, true, 0);
    }
    for (let i = 0; i < 24; i++) {
      const z = ((d * 1.1 + i * 13.47) % 39) - 34;
      const district = Math.floor((d - z + 10) / 40) % 6;
      if (district === 2 || district === 3 || district === 1) continue;
      const px = 4 * sin(i * 1.89) + 0.56 * cos(t + i);
      const py = ((i * 2.39 + Math.sin(i) - ((t * 0.85) % 5) + 5) % 5) + 0.13;
      leaf(
        px,
        py,
        z,
        0.137,
        0.044,
        0.212,
        district === 5 || district === 4 ? 0xff8c91 : 0xc2d742,
        t + i,
        i + t * 0.6,
        i,
      );
    }
    if (r.boost)
      for (let i = 0; i < 28; i++) {
        box(
          x + cos(i * 2.4) * 1.72,
          1.63 + sin(i * 2.4) * 1.43,
          ((t * 22 + i * 0.524) % 5) - 3,
          0.032,
          0.025,
          1.116,
          i % 2 ? 0xffcf22 : foam,
        );
      }
    for (let p of r.fx) box(p.x, p.y, p.z, 0.117, 0.086, 0.11, p.c, t * 6, p.life * 10);
    for (const o of active.parts) {
      o.instanceMatrix.needsUpdate = true;
      if (o.instanceColor) o.instanceColor.needsUpdate = true;
    }
    cam.position.set(x * 0.442 + r.shake, 5.03 + r.y * 0.19, 6.61);
    cam.lookAt(x * 0.296, 0.85 + r.y * 0.059, -5.84);
    if (r.cinema && cast && (t < 1.73 || !r.hp)) {
      const u = r.hp ? Math.max(0, Math.min(1, (t - 0.39) / 1.34)) : 0;
      const f = u * u * (3 - 2 * u);
      const angle = f * PI;
      cam.position.set(
        x * (1 - 0.558 * f) + 3.35 * sin(angle) - 0.76 * (1 - f),
        1.29 + 3.74 * f,
        -cos(angle) * (3.75 + 2.86 * f),
      );
      cam.lookAt(x * (1 - 0.704 * f) - 0.38 * (1 - f), 1.31 - 0.46 * f, -5.84 * f * f * f);
    }
    gl.render(scene, cam);
  }
  return { resize, draw, dispose, three: true };
}
// Canvas path for unsupported GPUs and the low-power mode.
function flat(canvas) {
  const c = canvas.getContext('2d', { alpha: false }),
    colors = ['#ffc021', '#20bba6', '#ec6077', '#ad86ff', '#263447'];
  const atlas = new Image();
  atlas.src = 'langkah.webp';
  let W;
  function resize(budget) {
    const aspect = canvas.clientWidth / canvas.clientHeight;
    W = 600 * aspect;
    canvas.height = Math.min(720, Math.round(Math.sqrt(budget / aspect)));
    canvas.width = Math.round(canvas.height * aspect);
    c.setTransform(canvas.height / 600, 0, 0, canvas.height / 600, canvas.width / 2, 0);
  }
  function rect(x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  function poly(col, ...a) {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
    c.closePath();
    c.fill();
  }
  function oval(x, y, w, h, col) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 7);
    c.fill();
  }
  function draw(r) {
    const zone = Math.floor((r.d + 10) / 40) % 6;
    const road = ['#e0bb94', '#dfaa77', '#e9ac76', '#91a4b5', '#d49f8a', '#dbbc91'][zone];
    const proj = (z) => 8 / (8 + z),
      ink = '#132d45',
      red = '#e8432b',
      cream = '#fff1ce';
    c.save();
    c.translate(r.shake * 18, 0);
    rect(-W, 0, 2 * W, 600, '#91ddff');
    for (let i = -5; i <= 5; i++) oval(i * 106, 210, 120, 52 + 31 * Math.cos(i * 12.41), '#65bcb3');
    rect(-W, 209, W * 2, 400, zone === 2 ? '#42b9cc' : '#92c85c');
    poly(road, -30, 201, 30, 201, 425, 600, -425, 600);
    for (let s of [-1, 1]) {
      poly(cream, s * 25, 200, s * 31, 200, s * 435, 600, s * 410, 600);
      for (let j = 19; j >= 0; j--) {
        const z = j * 3.5 - (r.d % 3.5),
          t = proj(z),
          y = 182 + 328 * t;
        c.save();
        c.translate(t * s * 378, y);
        c.scale(t * s, t);
        if (zone === 2) {
          rect(-55, -91, 13, 91, red);
          rect(-57, -104, 20, 14, cream);
          rect(-50, -90, 25, 37, red);
          rect(66, -10, 113, 6, '#a8ffff');
          if (j % 3 === 0) {
            oval(177, -19, 61, 21, '#993527');
            poly(cream, 170, -188, 171, -34, 244, -34);
            rect(163, -188, 7, 152, ink);
          }
        } else {
          if (zone !== 5) {
            rect(80, -387, 320, 387, cream);
            rect(60, -390, 368, 29, red);
            for (let a of [0, 135]) rect(110, -310 + a, 153, 99, '#337487');
            if (zone === 1) for (let f = 0; f < 6; f++) rect(22 + f * 42, -184, 43, 44, f % 2 ? red : cream);
          }
          if (j % 2 === 0) {
            rect(-16, -256, 33, 256, '#7a4936');
            oval(0, -245, 105, 114, zone === 5 ? '#db6157' : '#168558');
            oval(44, -309, 92, 83, zone === 5 ? '#ffaf87' : '#74b842');
            oval(-39, -290, 72, 67, zone === 5 ? '#e98087' : '#59a840');
          }
        }
        rect(-70, -12, 85, 18, j % 2 ? ink : cream);
        rect(-285, -2, 7, 32, cream);
        c.restore();
      }
    }
    for (const o of r.items.slice().sort((a, b) => b.d - a.d)) {
      const z = o.d - r.d;
      if (o.used || z < -0.52 || z > 70) continue;
      const t = proj(z);
      c.save();
      c.translate(t * o.l * 195, 182 + t * 328);
      c.scale(t, t);
      oval(0, 0, 65, 11, '#14344944');
      if (['coin', 'coffee', 'shield'].includes(o.type)) {
        const coin = o.type === 'coin';
        oval(
          0,
          -84,
          coin ? 19 : 42,
          coin ? 24 : 42,
          coin ? '#fff490' : o.type === 'shield' ? '#0ecdda' : '#6f381f',
        );
        if (coin) oval(0, -84, 14, 19, '#f9ac08');
        else {
          c.font = 'bold 56px Arial';
          c.textAlign = 'center';
          c.fillStyle = 'white';
          c.fillText(o.type === 'shield' ? '+' : '☕', 0, -64);
        }
      } else if (o.type === 'bar') {
        for (let a of [-78, 69]) rect(a, -163, 9, 163, ink);
        rect(-87, -207, 174, 113, red);
        poly('white', -50, -177, 0, -142, 50, -177, 50, -147, 0, -113, -50, -147);
      } else if (o.type === 'desk') {
        for (let a of [-65, 55]) rect(a, -63, 10, 63, ink);
        rect(-78, -75, 156, 31, '#a64817');
        rect(-85, -86, 170, 18, '#fe9824');
        rect(8, -99, 46, 13, red);
      } else if (o.type === 'bike') {
        for (let a of [-51, 51]) {
          oval(a, -27, 27, 27, ink);
          oval(a, -27, 15, 15, '#ddd');
        }
        rect(-55, -56, 121, 21, red);
        rect(-61, -98, 18, 57, red);
        oval(-55, -98, 22, 16, cream);
        rect(0, -75, 75, 23, ink);
      } else {
        rect(-71, -191, 142, 191, ink);
        rect(-65, -185, 130, 179, '#167488');
        for (let i = 0; i < 3; i++) rect(-42, -161 + i * 13, 84, 7, ink);
        rect(-65, -39, 130, 18, '#ffbd23');
      }
      c.restore();
    }
    function run(x, y, prof) {
      const w = prof ? '#414d86' : colors[r.skin],
        move = 25 * Math.sin(r.step);
      c.save();
      c.translate(x, y);
      oval(0, 0, 49, 11, '#17284666');
      if (atlas.naturalWidth) {
        const frame =
          !prof && r.slide ? 13 : !prof && r.y > 0.06 ? 12 : Math.floor((r.step * 6) / Math.PI) % 12;
        c.drawImage(
          atlas,
          frame * 128,
          (prof ? 5 : r.skin) * 160,
          128,
          160,
          -72,
          -160 - (prof ? 0 : 76 * r.y),
          144,
          180,
        );
        c.restore();
        return;
      }
      if (!prof) {
        c.translate(0, -76 * r.y);
        if (r.slide) c.scale(1, 0.46);
      }
      for (let s of [-1, 1]) {
        rect(16 * s - 10, -64, 20, 51 + s * move * 0.65, ink);
        oval(16 * s, -14 + s * move * 0.57, 14, 10, cream);
        oval(s * 32, -74 - s * move * 0.54, 13, 26, w);
      }
      rect(-29, -110, 58, 59, w);
      oval(0, -123, 42, 40, '#4b302e');
      if (!prof) {
        oval(0, -146, 44, 27, red);
        oval(0, -129, 41, 11, '#c12a16');
        rect(-25, -102, 50, 51, ink);
        rect(-21, -99, 42, 43, '#168c99');
        rect(-10, -91, 20, 7, cream);
      } else rect(-61, -130, 35, 49, cream);
      c.restore();
    }
    if (r.shield) oval(r.x * 195, 444 - r.y * 76, 72, 89, '#00dcff55');
    run(r.x * 195, 510, false);
    if (r.chase) run(r.x * 112 - 132, 614 + (1 - r.chase) * 168, true);
    c.restore();
  }
  return { draw, resize };
}
