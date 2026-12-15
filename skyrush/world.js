/* Renderer Sky Rush. Semua model dan efek dibuat secara lokal. */
(() => {
  'use strict';
  const S = window.SkyRush;
  const { river, clamp, mix, decay, Batch, TAU } = S;
  const palettes = [
    [0x062273, 0x0645d3, 0x087dff, 0x12cffd, 0x89fbff, 0xff302e],
    [0x721744, 0xaf2343, 0xf84125, 0xff9931, 0xffdf50, 0x1ceeff],
    [0x310763, 0x6416ba, 0xb047f6, 0xf484ed, 0xffe0ff, 0xffdb00],
    [0x024636, 0x009c60, 0x28cc5d, 0xb6ef32, 0xfeff8d, 0xfe440a],
    [0x16457a, 0x547ab4, 0xe6f5ff, 0x99e7ff, 0xffffff, 0xed206c],
    [0x0a0c23, 0x151041, 0x42338a, 0xe046ac, 0xffd35e, 0x0fe4ef],
    [0x7b141e, 0xd44415, 0xff9407, 0xffde38, 0xfff6c7, 0xeb275e],
  ];
  // Rounded profiles along Z: distance, vertical centre, half-width, half-height, colour.
  function profile(b, rows, n = 12) {
    let last;
    for (const [z, y, w, h, c] of rows) {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const f = (TAU * i) / n;
        pts.push([w * Math.cos(f), y + h * Math.sin(f), z]);
      }
      if (last)
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n,
            f = ((i + 0.5) * TAU) / n;
          const value = 0.82 + 0.25 * Math.sin(f) + 0.16 * Math.cos(f);
          b.quad(
            last[i],
            last[j],
            pts[j],
            pts[i],
            Math.sin(f) < -0.36 && c !== 0xed2522 ? 0xffb235 : c,
            value,
          );
        }
      last = pts;
    }
  }
  function plume(b, root, tip, width, c, highlight, curve = 0) {
    const [x, y, z] = root,
      [a, h, d] = tip;
    const norm = Math.hypot(a - x, d - z) || 1,
      nx = (z - d) / norm,
      nz = (a - x) / norm;
    const pt = (t, f, v) => [
      mix(x, a, t) + nx * f * width,
      mix(y, h, t) + v * width + curve * Math.sin(Math.PI * t),
      mix(z, d, t) + nz * f * width,
    ];
    const mid = pt(0.52, 0, 0.38);
    const pts = [root, pt(0.28, -1, 0), pt(0.68, -0.82, -0.03), tip, pt(0.68, 0.63, 0), pt(0.28, 0.88, 0)];
    for (let i = 0; i < 6; i++) {
      b.tri(pts[i], pts[(i + 1) % 6], mid, i < 3 ? highlight : c, i === 2 ? 1.17 : 1);
    }
  }
  function bird(id, mat, skin = id) {
    const [dark, deep, blue, cyan, light, scarf] = palettes[skin];
    const obj = new THREE.Group();
    const b = new Batch();
    profile(b, [
      [-1.4, 0.25, 0, 0],
      [-0.86, 0.32, 0.19, 0.1, 0xffad20],
      [-0.73, 0.32, 0.36, 0.32, deep],
      [-0.49, 0.34, 0.5, 0.45, blue],
      [-0.22, 0.3, 0.51, 0.45, cyan],
      [0.03, 0.22, 0.47, 0.4, blue],
      [0.12, 0.13, 0.46, 0.35, deep],
    ]);
    profile(b, [
      [-0.54, 0, 0.35, 0.3],
      [-0.14, -0.05, 0.51, 0.45, 0xffd848],
      [0.33, -0.08, 0.46, 0.37, blue],
      [0.73, -0.07, 0.29, 0.22, deep],
      [1.03, -0.05, 0.07, 0.07, dark],
    ]);
    profile(b, [
      [-0.2, 0.12, 0.5, 0.39],
      [-0.02, 0.1, 0.545, 0.4, scarf],
      [0.135, 0.085, 0.515, 0.365, scarf],
      [0.21, 0.08, 0.44, 0.29, 0xc81521],
    ]);
    for (const k of [-1, 1]) {
      // Inset irises face diagonally forward and stay readable in the victory orbit.
      const eye = (x, y, z, w, h, c) => {
        const pt = (a) => [k * (x + Math.cos(a) * w * 0.69), y + Math.sin(a) * h, z + Math.cos(a) * w * 0.73];
        for (let j = 0; j < 14; j++) b.tri(pt((j * TAU) / 14), pt(((j + 1) * TAU) / 14), [k * x, y, z], c);
      };
      eye(0.417, 0.34, -0.655, 0.17, 0.178, 0xfff9e8);
      eye(0.41, 0.35, -0.674, 0.125, 0.147, 0x06183e);
      eye(0.401, 0.31, -0.693, 0.081, 0.078, 0x09639e);
      eye(0.402, 0.369, -0.71, 0.076, 0.098, 0x031233);
      eye(0.39, 0.425, -0.73, 0.032, 0.038, 0xffffff);
      if (skin >= 4) plume(b, [k * 0.21, 0.6, -0.17], [k * 0.54, 1.12, 0.75], 0.149, deep, light, 0.086);
      if (skin === 6) b.gem(k * 0.18, 0.86, 0.04, 0.095, 0.21, 0.084, 0xffef6d, 4);
      plume(b, [k * 0.32, 0.21, -0.58], [k * 0.5, 0.39, 0.06], 0.119, 0xe2fbff, 0xffffff, 0.02);
      plume(b, [k * 0.26, 0.56, -0.55], [k * 0.3, 0.74, 0.29], 0.135, deep, cyan, 0.028);
      plume(b, [k * 0.1, 0.61, -0.48], [k * 0.14, 0.89, 0.28], 0.15, blue, light, 0.03);
      plume(b, [k * 0.12, 0.04, 0.55], [k * 0.53, 0.035, 1.51], 0.19, dark, blue, -0.07);
      plume(b, [k * 0.08, 0.065, 0.57], [k * 0.26, 0.09, 1.72], 0.176, blue, cyan, -0.045);
    }
    plume(b, [0, 0.12, 0.42], [0, 0.09, 1.81], 0.159, deep, blue, 0.03);
    plume(b, [0, 0.65, -0.61], [0, 0.87, 0.51], 0.17, blue, cyan, 0.064);
    obj.add(b.mesh(mat));
    const wings = [];
    for (const k of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.scale.x = k;
      pivot.position.set(0.28 * k, 0.1, -0.07);
      const inner = new Batch(),
        outer = new Batch();
      for (let i = 0; i < 7; i++) {
        const u = i / 6;
        plume(
          inner,
          [0.23 + 0.65 * u, 0.012 * i, -0.18],
          [0.15 + 1.18 * u, 0.156 * u, 1.03 - u * 0.18],
          0.182,
          i % 2 ? dark : deep,
          i % 2 ? deep : blue,
          0.06,
        );
      }
      for (let i = 0; i < 6; i++) {
        const u = i / 5;
        plume(
          inner,
          [0, 0.048, -0.23],
          [0.26 + u * 0.98, 0.15 * u + 0.05, 0.69 - 0.27 * u],
          0.184,
          i % 2 ? blue : deep,
          cyan,
          0.06,
        );
      }
      plume(inner, [0.04, 0.07, -0.18], [1.28, 0.24, -0.14], 0.35, blue, cyan, 0.037);
      plume(inner, [0.07, 0.12, -0.27], [1.16, 0.23, -0.23], 0.18, cyan, light, 0.068);
      const tip = new THREE.Group();
      tip.position.set(0.92, 0.145, -0.08);
      for (let j = 0; j < 7; j++) {
        const u = j / 6;
        plume(
          outer,
          [0.06, 0.015 * j, 0.38 - u * 0.45],
          [0.38 + 1.18 * u, 0.12 + 0.19 * u, 0.99 - u * 0.76],
          0.133 + u * 0.018,
          j % 2 ? dark : deep,
          j % 2 ? deep : blue,
          -0.12,
        );
      }
      for (let i = 0; i < 5; i++) {
        const u = i / 4;
        plume(
          outer,
          [-0.12, 0.09, 0.18 - 0.26 * u],
          [0.31 + u * 0.81, 0.16 + 0.08 * u, 0.69 - 0.63 * u],
          0.144,
          i % 2 ? blue : deep,
          cyan,
          -0.045,
        );
      }
      plume(outer, [-0.07, 0.106, -0.155], [1.34, 0.286, 0.117], 0.195, deep, blue, -0.057);
      tip.add(outer.mesh(mat));
      pivot.add(inner.mesh(mat), tip);
      obj.add(pivot);
      wings.push({ pivot, tip, k });
    }
    const ribbon = new Batch();
    for (const k of [1, -1]) {
      let left, right;
      for (let i = 0; i <= 9; i++) {
        const t = i / 9,
          x = -0.28 - t * (k > 0 ? 0.58 : 0.25) + 0.08 * Math.sin(t * 7);
        const y = 0.265 + t * 0.1 + 0.12 * Math.sin(7 * t + 0.5 * k),
          z = t * (k > 0 ? 1.81 : 1.44);
        const a = [x - 0.105, y + 0.06, z],
          d = [x + 0.11, y - 0.07, z + (i === 9 ? 0.09 : 0)];
        if (i) ribbon.quad(left, right, d, a, scarf, 0.72 + Math.cos(t * 8) * 0.28);
        left = a;
        right = d;
      }
    }
    const cloth = ribbon.mesh(mat);
    obj.add(cloth);
    const decoration = S.plumage(skin, wings);
    if (decoration) obj.add(decoration.mesh);
    const shadow = new Batch();
    shadow.gem(0, 0, 0, 0.5, 0.008, 0.97, 0x00537f);
    for (const k of [-1, 1]) plume(shadow, [0, 0, 0], [2.6 * k, 0, 0.06], 0.41, 0x00537f, 0x00537f);
    const shade = shadow.mesh(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.24,
      }),
    );
    obj.scale.setScalar(id ? 0.77 : 1);
    let phase = id * 1.07,
      roll = 0,
      pitch = 0,
      sweep = 0,
      beat = 0.33,
      yaw = 0,
      bankRate = 0;
    function update(p, t, dt, player, racing, reduced) {
      const boost = p.boost > 0 || p.dash > 0 || p.skill?.speedTime > 0;
      const offset = p.s - player.s;
      const mine = id === player.id;
      obj.visible = shade.visible = !p.left && (mine || (offset > -4 && offset < 140));
      if (!obj.visible) return;
      // Keep an overtaking rival out of the player's line of sight.
      if (!mine && offset < 6) {
        const gap = Math.hypot(p.x - player.x, p.y - player.y);
        obj.scale.setScalar(
          0.77 * clamp(Math.max((gap - 1.15) / 2, offset / 5), 0, 1) * clamp(1 + offset / 4, 0, 1),
        );
      } else obj.scale.setScalar(mine ? 1 : 0.77);
      // A faster downstroke drives the body up. The wrist folds a beat behind the shoulder.
      const climb = clamp(p.vy * 0.1, -1, 1);
      const glide =
        boost || climb < -0.35 || (racing && Math.cos(t * 2.1 + id) > 0.76 && Math.abs(climb) < 0.1);
      phase += dt * (racing ? (glide ? 6.4 : 10.6 + climb * 2.4) : 7.3);
      beat = decay(beat, glide ? 0.065 : 0.39 + climb * 0.16, 6.2, dt);
      sweep = decay(sweep, boost ? 1 : climb < -0.35 ? 0.58 : 0, 8, dt);
      const swing = Math.sin(phase + 0.21 * Math.cos(phase)),
        flap = beat;
      const bend = (river(p.s + 5) - river(p.s - 5)) * 0.1;
      obj.position.set(
        river(p.s) + p.x,
        p.y + -beat * 0.37 * Math.sin(phase - 0.72) + 0.052 * Math.sin(3 * t + id),
        -p.s,
      );
      const target = clamp(-p.vx * 0.047, -0.67, 0.67);
      // Closed-form critically damped bank, stable across refresh rates.
      const error = roll - target,
        damp = Math.exp(-15 * dt),
        bendRate = bankRate + 15 * error;
      roll = target + (error + bendRate * dt) * damp;
      bankRate = (bankRate - 15 * bendRate * dt) * damp;
      pitch = decay(pitch, climb * 0.32 - 0.05 * sweep, 10, dt);
      yaw = decay(yaw, p.vx * 0.019, 10, dt);
      const flinch = p.slow > 0 ? Math.sin(18 * p.slow) * Math.max(0, p.slow - 0.85) * 0.55 : 0;
      obj.rotation.set(
        pitch - 0.06 * beat * Math.sin(phase - 0.8),
        -Math.atan(bend + yaw),
        roll + flinch,
        'YXZ',
      );
      for (const { pivot, tip, k } of wings) {
        pivot.rotation.z = k * (0.065 + swing * flap + k * roll * 0.17);
        pivot.rotation.y = -0.12 * sweep + 0.055 * flap * Math.cos(phase);
        pivot.rotation.x = 0.14 * flap * Math.cos(phase);
        tip.rotation.z = -0.08 + Math.sin(phase - 0.92) * flap * 0.95 - 0.13 * sweep;
        tip.rotation.y = -0.07 - 0.46 * sweep + 0.3 * flap * Math.cos(phase - 0.65);
      }
      if (p.skill?.phase || obj.userData.mist) {
        const mist = !!p.skill?.phase;
        if (mist !== obj.userData.mist) {
          obj.userData.mist = mist;
          if (!obj.userData.fogMat)
            obj.userData.fogMat = new THREE.MeshBasicMaterial({
              side: THREE.DoubleSide,
              vertexColors: true,
              transparent: true,
              opacity: 0.37,
              depthWrite: false,
            });
          obj.traverse((o) => {
            if (o.material === mat || o.material === obj.userData.fogMat)
              o.material = mist ? obj.userData.fogMat : mat;
          });
        }
      }
      decoration?.update(t + id * 0.54, boost, reduced);
      cloth.rotation.x = Math.sin(t * 13 + id) * 0.072;
      cloth.rotation.y = Math.sin(t * 8) * 0.089 + yaw * 0.87;
      shade.position.set(obj.position.x - p.y * 0.12, 0.065, -p.s);
      shade.rotation.y = obj.rotation.y;
      shade.material.opacity = 0.37 - p.y * 0.018;
    }
    function dispose() {
      obj.userData.fogMat?.dispose();
      obj.traverse((o) => o.geometry?.dispose());
      shade.geometry.dispose();
      shade.material.dispose();
      decoration?.mesh.material.dispose();
      obj.removeFromParent();
      shade.removeFromParent();
    }
    return { obj, shade, update, wings, skin, dispose, decoration };
  }

  function hoopGeometry(mat, type) {
    const style = S.ringset[type],
      main = parseInt(style.color.slice(1), 16);
    const b = new Batch(),
      a = new Batch(),
      n = 56,
      r = S.radius;
    const point = (i, radius, z) => [Math.cos((TAU * i) / n) * radius, Math.sin((TAU * i) / n) * radius, z];
    const bands = [
      [r - 0.09, -0.12],
      [r - 0.08, 0.12, style.rim],
      [r, 0.24, style.light],
      [r + 0.17, 0.24, main],
      [r + 0.35, 0.07, style.rim],
      [r + 0.34, -0.14, style.rim],
      [r + 0.23, -0.18, main],
      [r - 0.09, -0.12, style.rim],
    ];
    for (let i = 0; i < n; i++) {
      for (let j = 1; j < bands.length; j++) {
        const [u, h] = bands[j - 1],
          [v, d, c] = bands[j];
        const specular = Math.cos(((i * TAU) / n) * 3 - 0.63) > 0.84;
        b.quad(
          point(i, u, h),
          point(i + 1, u, h),
          point(i + 1, v, d),
          point(i, v, d),
          specular && j < 5 ? style.light : c,
        );
      }
      if (i % 14 < 9)
        a.quad(
          point(i, r + 0.56, 0.05),
          point(i + 1, r + 0.56, 0.05),
          point(i + 1, r + 0.63, 0.05),
          point(i, r + 0.63, 0.05),
          style.light,
        );
      if (i % 14 === 0) {
        b.tri(
          point(i - 1.1, r + 0.25, 0.28),
          point(i + 1.1, r + 0.25, 0.28),
          point(i, r - 0.3, 0.29),
          0xffffe3,
        );
        const p = point(i, r + 0.62, 0.14);
        a.gem(...p, type === 2 ? 0.45 : 0.24, type === 2 ? 0.45 : 0.24, 0.14, style.light, 4);
        if (type === 1)
          for (const d of [1.2, 3.15]) {
            a.tri(
              point(i + d, r + 0.42, 0.11),
              point(i + d - 0.95, r + 1.11, 0.11),
              point(i + d + 1.06, r + 0.71, 0.11),
              main,
            );
          }
        if (type === 3)
          a.quad(
            point(i - 2, r + 0.5, 0),
            point(i, r + 1, 0.01),
            point(i + 2, r + 0.5, 0),
            point(i, r + 0.27, 0.05),
            style.light,
          );
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d'),
      gradient = ctx.createRadialGradient(128, 128, 56, 128, 128, 128);
    for (const [f, c] of [
      [0, '#ffba0000'],
      [0.49, '#ffab0033'],
      [0.6, '#ffd73a88'],
      [0.73, '#ffb40d44'],
      [1, '#ffa41a00'],
    ])
      gradient.addColorStop(f, style.color + c.slice(-2));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(10.4, 10.4),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(canvas),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const obj = new THREE.Group();
    obj.add(b.mesh(mat), a.mesh(mat), halo);
    return obj;
  }

  function line(s, finish, mat) {
    const group = new THREE.Group(),
      b = new Batch(),
      h = finish ? 17 : 12.9;
    group.position.set(river(s), 0, -s);
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#082451';
    ctx.fillRect(0, 0, 1024, 144);
    ctx.fillStyle = '#ffcf24';
    ctx.fillRect(0, 0, 1024, 7);
    ctx.fillRect(0, 137, 1024, 7);
    ctx.fillStyle = '#fff';
    for (const k of [-1, 1]) {
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 4; j++)
          if ((i + j) % 2 === 0) ctx.fillRect((k < 0 ? 4 : 764) + 32 * i, 8 + 32 * j, 32, 32);
      b.lathe(13.1 * k, 0, 0, [
        [0, 0.55, 0.55],
        [h + 0.5, 0.34, 0.34, 0xb65423],
        [h + 4.9, 0.34, 0.34, 0xffac10],
        [h + 5.5, 0, 0, 0xffe747],
      ]);
      for (let j = 0; j < h; j += 2)
        b.lathe(13.1 * k, j, 0, [
          [0, 0.58, 0.58],
          [0.82, 0.58, 0.58, 0xfff4cd],
        ]);
      b.tri([13.1 * k, h + 4.8, 0], [13.1 * k, h + 3.2, 0], [17 * k, h + 3.6, 0.5], 0xff471f);
      for (let i = 0; i < 8; i++) {
        const x = k * (4.4 + i * 1.06),
          y = h - 0.52 + 0.022 * (i - 3) ** 2;
        b.tri(
          [x, y + 0.55, 0],
          [x + 1 * k, y + 0.55, 0],
          [x + 0.55 * k, y - 0.68, 0.07],
          i % 2 ? 0xff402c : 0xffda22,
        );
      }
      for (let i = 0; i < 3; i++) {
        const x = k * (4.9 + 0.57 * i);
        ctx.beginPath();
        ctx.moveTo(512 + x * 38, 28);
        ctx.lineTo(512 + x * 38 + k * 20, 72);
        ctx.lineTo(512 + x * 38, 116);
        ctx.lineWidth = 11;
        ctx.strokeStyle = '#ffcc26';
        ctx.stroke();
      }
    }
    ctx.font = 'italic 900 112px Barlow, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(finish ? 'FINISH' : 'START', 512, 111, 340);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 3.65),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    banner.position.y = h + 1.83;
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 26; i++) {
        const x = i - 13;
        b.quad(
          [x, 0.025, j],
          [x + 1, 0.025, j],
          [x + 1, 0.025, j + 1],
          [x, 0.025, j + 1],
          (i + j) % 2 ? 0xffffff : 0x072752,
        );
      }
    group.add(b.mesh(mat), banner);
    return group;
  }

  class World {
    constructor(canvas) {
      const renderer = (this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !document.body.classList.contains('mobile') || devicePixelRatio < 1.5,
        alpha: false,
        powerPreference: 'high-performance',
      }));
      const scene = (this.scene = new THREE.Scene());
      const camera = (this.camera = new THREE.PerspectiveCamera(59, 1, 0.16, 590));
      scene.background = new THREE.Color(0x8ad8ff);
      scene.fog = new THREE.Fog(0xb7e8fb, 23, 212);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
      this.mat = mat;
      this.trails = new S.Trails(scene);
      this.obstacles = new S.Obstacles(scene, mat);
      this.birds = Array.from({ length: 4 }, (_, id) => bird(id, mat));
      for (const b of this.birds) scene.add(b.obj, b.shade);
      this.templates = S.ringset.map((_, i) => hoopGeometry(mat, i));
      this.gates = S.rings.map((g) => {
        const obj = new THREE.Group();
        obj.position.set(river(g.s) + g.x, g.y, -g.s);
        scene.add(obj);
        return obj;
      });
      this.start = line(20, false, mat);
      this.finish = line(S.length, true, mat);
      scene.add(this.start, this.finish);
      const rng = S.random(238);
      const sparks = new Batch();
      sparks.gem(0, 0, 0, 0.077, 0.24, 0.056, 0xffffff, 4);
      const seed = sparks.mesh(mat);
      this.sparks = new THREE.InstancedMesh(
        seed.geometry,
        new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
        60,
      );
      this.sparks.frustumCulled = false;
      scene.add(this.sparks);
      this.flecks = Array.from({ length: 60 }, () => [rng() * TAU, rng(), rng(), rng()]);
      // Tiny wind-blown leaves give peripheral speed cues at cruising speed.
      const leaf = new Batch();
      leaf.tri([0, 0.1, 0], [-0.053, 0, 0], [0, -0.12, 0.02], 0xfcdd4a);
      leaf.tri([0, 0.1, 0], [0.062, 0, 0], [0, -0.12, 0.02], 0xbcf552);
      this.leaves = new THREE.InstancedMesh(leaf.mesh(mat).geometry, mat, 76);
      this.leaves.frustumCulled = false;
      scene.add(this.leaves);
      this.drift = Array.from({ length: 76 }, (_, i) => [
        (i % 2 ? 1 : -1) * (6 + 8 * rng()),
        1 + 13 * rng(),
        rng() * 80,
        rng() * TAU,
      ]);
      this.dummy = new THREE.Object3D();
      this.aim = new THREE.Vector3();
      const media = matchMedia('(prefers-reduced-motion: reduce)');
      this.motion = {
        get matches() {
          return media.matches || S.preferences?.reduced;
        },
      };
      this.quality = 1;
      this.resize();
      this.reset();
    }
    resize() {
      const w = S.rotated ? innerHeight : innerWidth,
        h = S.rotated ? innerWidth : innerHeight;
      this.camera.aspect = w / h;
      const maxPixels =
        S.preferences?.quality === 'eco'
          ? 385000
          : S.preferences?.quality === 'high'
            ? 1760000
            : document.body.classList.contains('mobile')
              ? 710000
              : 1240000;
      this.renderer.setPixelRatio(
        Math.min(1.5, devicePixelRatio, Math.sqrt(maxPixels / (w * h))) * this.quality,
      );
      this.renderer.setSize(w, h, false);
      this.width = w;
      this.height = h;
      this.camera.updateProjectionMatrix();
    }
    configure(race) {
      for (const p of [race.player, ...race.rivals]) {
        const old = this.birds[p.id];
        if (old.skin === p.skin) continue;
        old.dispose();
        const next = (this.birds[p.id] = bird(p.id, this.mat, p.skin));
        this.scene.add(next.obj, next.shade);
      }
      this.setCourse(race.map);
    }
    setCourse(map) {
      if (this.map === map) return;
      if (this.land) {
        this.land.removeFromParent();
        this.land.traverse((o) => {
          o.geometry?.dispose();
          if (o.material && o.material !== this.mat) {
            o.material.map?.dispose();
            o.material.dispose();
          }
        });
      }
      this.map = map;
      this.land = new THREE.Group();
      this.scene.add(this.land);
      this.scene.fog.color.set(S.maps[map].fog ?? S.maps[map].tint);
      this.scene.background.copy(this.scene.fog.color);
      this.valley = S.createValley(this.land, this.mat, this.map);
      this.gates.forEach((slot, i) => {
        const g = S.courses[map].rings[i];
        slot.clear();
        slot.add(this.templates[g.type].clone());
        slot.scale.setScalar(g.r / S.radius);
        slot.position.set(river(g.s) + g.x, g.y, -g.s);
      });
    }
    // Take one frame from the actual race environment. The menu never runs a second render loop.
    photograph(map, target) {
      this.setCourse(map);
      const track = S.maps[map];
      const { distance: s = track.preview ?? 120, altitude = 10, pitch = -0.11 } = track.menu || {};
      const camera = new THREE.PerspectiveCamera(59, target.clientWidth / target.clientHeight, 0.16, 590);
      const tangent = (river(s + 40) - river(s)) / 40;
      camera.position.set(river(s), altitude, -s);
      camera.rotation.set(pitch, -Math.atan(tangent), 0, 'YXZ');
      camera.updateMatrixWorld();
      this.valley(s, camera, 1.6, camera.getWorldDirection(this.aim));
      const hide = this.scene.children.filter((obj) => obj !== this.land && obj.visible);
      for (const obj of hide) obj.visible = false;
      try {
        this.renderer.render(this.scene, camera);
        const frame = this.renderer.domElement;
        target.width = frame.width;
        target.height = frame.height;
        target.getContext('2d', { alpha: false }).drawImage(frame, 0, 0);
      } finally {
        for (const obj of hide) obj.visible = true;
      }
    }
    burst(color) {
      this.sparkTime = 0;
      this.sparks.material.color.set(color);
    }
    reset() {
      this.follow = null;
      this.trails.obj.visible = false;
      this.sparkTime = 10;
      this.boost = 0;
      this.t = 0;
      this.seconds = 0;
      this.frames = 0;
    }
    draw(race, dt, racing, aimEl, flyout = 0, preview = '') {
      if (this.map !== race.map || this.birds[race.player.id].skin !== race.player.skin) this.configure(race);
      const p = flyout
          ? {
              ...race.player,
              s: S.length + 34 * (1 - Math.exp(-flyout * 1.32)),
              x: race.player.x * Math.exp(-flyout * 1.9),
              y: mix(race.player.y, 8, 1 - Math.exp(-flyout * 1.9)) + Math.sin(flyout * 1.9),
              vx: 0,
              vy: 0,
              boost: 0,
              dash: 0,
            }
          : race.player,
        cam = this.camera;
      const s = p.s;
      this.t += dt;
      this.sparkTime += dt;

      if (racing && dt > 0 && S.preferences?.quality !== 'high') {
        this.seconds += dt;
        this.frames++;
        if (this.seconds >= 3) {
          const fps = this.frames / this.seconds;
          const next = clamp(this.quality + (fps < 36 ? -0.15 : fps > 56 ? 0.05 : 0), 0.65, 1);
          if (Math.abs(next - this.quality) > 0.01) {
            this.quality = next;
            this.resize();
          }
          this.seconds = this.frames = 0;
        }
      }
      const narrow = clamp((1.33 - cam.aspect) / 0.88, 0, 1);
      const zoom = p.dash > 0 ? 12 : p.boost > 0 ? (p.type === 1 ? 10 : 7) : 0;
      this.boost = decay(this.boost, zoom, 6, dt);
      const fx = this.motion.matches ? 0 : this.boost;
      cam.fov = 57 + 17 * narrow + fx;
      cam.updateProjectionMatrix();
      const distance = 8.25 + narrow * 6.1,
        up = 3.37 + narrow * 1.64;
      const dx = (river(s + 14) - river(s - 6)) * 0.05;
      if (!this.follow || dt === 0) this.follow = { x: p.x, y: p.y, roll: 0 };
      const follow = this.follow;
      follow.x = decay(follow.x, p.x, 11, dt);
      follow.y = decay(follow.y, p.y, 12, dt);
      follow.roll = decay(follow.roll, -p.vx * 0.0038, 6, dt);
      cam.position.set(river(s) + follow.x * 0.91 - distance * dx, follow.y + up, -s + distance);
      cam.rotation.set(
        -0.17 + narrow * 0.035,
        -Math.atan(dx - p.x * 0.009),
        this.motion.matches ? 0 : follow.roll,
        'YXZ',
      );
      const showcase = preview === 'skin';
      const victory = clamp(flyout / 2.25, 0, 1);
      if (showcase || flyout) {
        const v = showcase ? 1 : victory * victory * (3 - 2 * victory);
        const a = showcase ? 2.57 + 0.3 * Math.sin(this.t * 0.64) : Math.atan(dx) + v * 2.24;
        const dist = showcase ? 5.3 + narrow * 3.6 : mix(distance, 5.8 + narrow * 4.4, v);
        const x = river(s) + p.x;
        const blend = showcase ? 1 : clamp(flyout * 3, 0, 1);
        const targetX = x - Math.sin(a) * dist,
          targetY = p.y + mix(up, 1.36, v),
          targetZ = -s + Math.cos(a) * dist;
        cam.position.lerp(this.aim.set(targetX, targetY, targetZ), blend);
        if (!this.orbitStart) this.orbitStart = cam.quaternion.clone();
        const initial = this.orbitStart.copy(cam.quaternion);
        cam.lookAt(x, p.y + mix(1.86, showcase ? -0.66 : 0.14, v), -s);
        if (blend < 1) cam.quaternion.slerp(initial, 1 - blend);
        if (this.followDir === undefined) this.followDir = new THREE.Vector3();
        cam.getWorldDirection(this.followDir);
      }
      cam.updateMatrixWorld();
      this.valley(s, cam, this.t, showcase || flyout ? this.followDir : null);
      this.obstacles.draw(race, showcase ? 9999 : s, this.t);
      this.start.visible = !preview && s < 28;
      this.finish.visible = !preview && s > S.length - 210;
      for (const b of this.birds) b.obj.visible = b.shade.visible = false;
      this.birds[p.id].update(p, this.t, dt, p, racing, this.motion.matches);
      const mine = this.birds[p.id];
      if (!preview && !flyout)
        for (const r of race.rivals) this.birds[r.id].update(r, this.t, dt, p, racing, this.motion.matches);
      if (preview === 'map') {
        mine.obj.visible = mine.shade.visible = false;
      }
      if (flyout && !this.motion.matches) {
        const u = clamp((flyout - 0.17) / 1.37, 0, 1);
        mine.obj.rotation.z += TAU * u * u * (3 - 2 * u);
        mine.obj.rotation.x += 0.24 * Math.sin(4 * flyout);
      }
      if (race.arena && !this.skills) this.skills = new S.SkillEffects(this);
      this.skills?.draw(race, !preview && !flyout);
      this.trails.update(
        mine,
        !this.motion.matches && (p.boost > 0 || p.dash > 0 || p.skill?.speedTime > 0),
        p.dash > 0 ? { color: '#fff6ba' } : S.ringset[p.type ?? 0],
        dt,
      );
      this.gates.forEach((obj, i) => {
        const g = race.rings[i],
          gap = g.s - s;
        obj.visible = !showcase && gap > -6 && gap < 189;
        const shape = obj.children[0];
        shape.scale.setScalar(p.lastHit === i ? 1 + clamp(-gap / 6, 0, 1) ** 2 * 2.1 : 1);
        if (obj.visible) {
          obj.scale.setScalar(
            (g.r / S.radius) * (p.skill?.bloom && i >= p.next && i < p.next + p.skill.bloom ? 1.4 : 1),
          );
          shape.children[1].rotation.z = this.t * (g.type === 1 ? 2.4 : 1.2);
          shape.children[2].material.opacity = 0.83 + 0.13 * Math.cos(this.t * 5);
        }
      });
      const g = race.rings[p.next];
      aimEl.hidden = !g || !racing;
      if (g && racing) {
        const pt = this.aim.set(river(g.s) + p.x, p.y, -g.s).project(cam);
        aimEl.style.left = (pt.x * 0.5 + 0.5) * this.width + 'px';
        aimEl.style.top = (0.5 - pt.y * 0.5) * this.height + 'px';
        aimEl.classList.toggle('lock', Math.hypot(p.x - g.x, p.y - g.y) <= g.r * (p.skill?.bloom ? 1.4 : 1));
      }
      const mesh = this.sparks,
        age = this.sparkTime;
      mesh.visible = age < 0.72 && !this.motion.matches;
      if (mesh.visible) {
        for (let i = 0; i < this.flecks.length; i++) {
          const [a, j, v, k] = this.flecks[i],
            r = 0.6 + j * 1.9 + age * 4.5,
            d = this.dummy;
          d.position.set(river(s) + p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, -s + age * 17 - v * 5);
          d.rotation.set(k, a, age * 8 + k);
          d.scale.setScalar((0.5 + v) * (1 - age / 0.72));
          d.updateMatrix();
          mesh.setMatrixAt(i, d.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      this.leaves.visible = !this.motion.matches && this.map !== 1 && S.preferences?.quality !== 'eco';
      if (this.leaves.visible) {
        for (let j = 0; j < this.drift.length; j++) {
          const [x, y, z, f] = this.drift[j],
            d = this.dummy;
          const gap = (z + 80 - ((s + this.t * 1.6) % 80)) % 80;
          d.position.set(
            river(s + gap) + x + 2 * Math.sin(f + this.t),
            y + Math.sin(2 * this.t + f),
            -s - gap,
          );
          d.rotation.set(this.t + f, this.t * 2 + f, f - this.t);
          d.scale.setScalar(1.2);
          d.updateMatrix();
          this.leaves.setMatrixAt(j, d.matrix);
        }
        this.leaves.instanceMatrix.needsUpdate = true;
      }
      this.renderer.render(this.scene, cam);
    }
  }
  S.swatch = (id) => '#' + palettes[id][2].toString(16).padStart(6, '0');
  S.World = World;
})();
