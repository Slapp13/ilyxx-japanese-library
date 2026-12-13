/* Static landmarks are baked into one mesh per 80 m. Only nearby animals move. */
(() => {
  'use strict';
  const S = window.SkyRush,
    { Batch, river, TAU } = S;
  const sides = [-1, 1];
  function palm(b, x, y, z, h, rng) {
    const bend = h * 0.28 * (rng() > 0.5 ? 1 : -1);
    const rows = [[0, 0.39, 0.39]];
    for (let i = 1; i <= 7; i++)
      rows.push([
        (i * h) / 7,
        0.38 - i * 0.023,
        0.38 - i * 0.023,
        i % 2 ? 0xbb7041 : 0xedab62,
        bend * (i / 7) ** 1.6,
      ]);
    b.lathe(x, y, z, rows, 5);
    x += bend;
    y += h;
    for (let j = 0; j < 10; j++) {
      const a = (TAU * j) / 10 + h,
        swing = 0.48 + rng() * 0.35;
      const point = (t, w) => [
        x + h * swing * t * Math.cos(a) - w * Math.sin(a),
        y + h * (0.24 * Math.sin(t * 3.5) + (j % 2 ? 0.08 : -0.14) * t) - Math.abs(w) * 0.34,
        z + h * swing * t * Math.sin(a) + w * Math.cos(a),
      ];
      for (let n = 0; n < 5; n++) {
        const t = n / 5;
        for (const k of sides) {
          const l = k * h * 0.098 * Math.sin((t + 0.15) * Math.PI);
          b.quad(
            point(t, 0),
            point(t + 0.22, 0),
            point(t + 0.25, l * 0.42),
            point(t + 0.07, l),
            j % 2 ? 0x79de33 : 0x00a764,
            k > 0 ? 1.2 : 0.76,
          );
        }
      }
    }
    for (let j = 0; j < 3; j++)
      b.gem(x + 0.4 * Math.cos(j * 2), y - 0.1, z + 0.4 * Math.sin(j * 2), 0.44, 0.53, 0.43, 0xffad26, 5);
  }
  function yacht(b, x, z, k) {
    b.lathe(
      x,
      0,
      z,
      [
        [0, 3.4, 1],
        [1.1, 4.6, 1.45, 0xab3b30],
        [1.42, 4.9, 1.46, 0xffffff],
        [1.44, 0, 0, 0x95552f],
      ],
      8,
    );
    b.lathe(
      x,
      1,
      z,
      [
        [0, 0.12, 0.12],
        [12, 0.08, 0.08, 0x654434],
      ],
      5,
    );
    b.tri([x, 13, z], [x, 12, z], [x + 2, 12.6, z + 0.2], 0xff3d44);
    for (const j of sides) {
      const tall = j === k ? 12 : 9,
        w = j === k ? 4.2 : 3.4;
      const point = (t, u) => [
        x + j * (0.18 + t * w * u),
        tall - (tall - 2) * t + 0.4 * u,
        z + Math.sin(Math.PI * u) * t,
      ];
      for (let n = 0; n < 6; n++)
        for (let m = 0; m < 3; m++) {
          const t = n / 6,
            r = (n + 1) / 6,
            u = m / 3,
            v = (m + 1) / 3;
          b.quad(
            point(t, u),
            point(t, v),
            point(r, v),
            point(r, u),
            n === 1 || n === 4 ? (j === k ? 0xff4933 : 0xffbd1f) : 0xffffff,
            1.12 - m * 0.15,
          );
        }
    }
  }
  function islands(s0, mat, rng) {
    const b = new Batch();
    for (const k of sides) {
      const s = s0 + 12 + rng() * 51,
        z = -s,
        x = river(s) + k * (26 + rng() * 9);
      const r = 9 + 5 * rng();
      b.lathe(
        x,
        0,
        z,
        [
          [-0.15, r + 4, r + 4],
          [0.08, r + 3, r + 3, 0xbbffff],
          [0.14, r + 2, r + 2, 0x2ee3ce],
          [0.25, r, r, 0xffefad],
          [1.32, 0.79 * r, 0.85 * r, 0xffdf87],
          [1.65, 0.59 * r, 0.65 * r, 0xbbeb46],
          [1.68, 0, 0, 0x79c74c],
        ],
        12,
      );
      for (let i = 0; i < 5; i++) {
        const px = x + (rng() - 0.5) * r,
          pz = z + (rng() - 0.5) * r;
        palm(b, px, 1.57, pz, 6 + rng() * 7, rng);
        b.gem(px, 1.87, pz + 1.2, 2, 1.6, 2.5, i % 2 ? 0x0fa774 : 0x83dc35);
      }
      if (k === (s0 % 160 ? 1 : -1)) yacht(b, river(s0 + 45) + k * 17, -s0 - 45, k);
      for (let i = 0; i < 4; i++) {
        const d = s0 + rng() * 80,
          w = 8 + 9 * rng(),
          h = 10 + 32 * rng();
        b.lathe(
          river(d) + k * (54 + rng() * 47),
          -0.1,
          -d,
          [
            [0, w * 1.2, w],
            [0.6, w * 1.1, w, 0xffeabe],
            [h * 0.24, w, w, 0x426989],
            [h * 0.7, 0.74 * w, 0.76 * w, 0x638e98, k * 3],
            [h * 0.93, 0.54 * w, 0.52 * w, 0x179363, k * 5],
            [h, 0.4 * w, 0.45 * w, 0x6ed746, k * 4],
            [h + 1, 0, 0, 0xaeef43, k * 4],
          ],
          8,
          i,
        );
      }
      if (k === 1 && s0 % 320 === 0) {
        // Candy-striped lighthouse on the headland
        b.lathe(
          x + 5,
          1,
          z,
          [
            [0, 3.9, 3.9],
            [5, 2.8, 2.8, 0xffffff],
            [10, 2.6, 2.6, 0xe5302d],
            [15, 2.4, 2.4, 0xffffff],
            [20, 2.2, 2.2, 0xe5302d],
            [20.5, 3.4, 3.4, 0x172f53],
            [21, 3.4, 3.4, 0x174065],
            [21, 1.95, 1.95, 0xffffff],
            [24, 1.95, 1.95, 0xffef89],
            [24.3, 2.4, 2.4, 0x003256],
            [26, 0, 0, 0xf44225],
          ],
          10,
        );
      }
    }
    return b.mesh(mat);
  }
  function caldera(s0, mat, rng) {
    const b = new Batch();
    for (const k of sides) {
      const s = s0 + 26 + rng() * 26,
        z = -s,
        x = river(s) + k * (63 + rng() * 20),
        h = 32 + 33 * rng();
      b.lathe(
        x,
        -1,
        z,
        [
          [0, 48, 41],
          [h * 0.45, 28, 27, 0x673044],
          [h * 0.9, 13, 14, 0x442240],
          [h, 10, 11, 0xfa3922],
          [h + 1, 9, 10, 0xffd421],
          [h, 0, 0, 0xf54c0c],
        ],
        12,
      );
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        const p = (r, u, w) => [x + (r + 0.6) * Math.cos(a + w), u * h, z + (r + 0.6) * Math.sin(a + w)];
        b.quad(p(10, 1, 0.12), p(10, 1, -0.11), p(23, 0.64, -0.035), p(23, 0.64, 0.08), 0xff7413);
        b.tri(p(23, 0.65, -0.035), p(23, 0.65, 0.08), p(41, 0.22, 0.12), 0xff3e09);
        b.gem(x + i * 3, h + 5 + i * 4, z, 9 + i * 1.4, 8 + i, 8 + i, i < 2 ? 0xff7035 : 0x663351, 7, i);
      }
      for (let i = 0; i < 44; i++) {
        const u = s0 + 80 * rng(),
          r = 1.23 + rng() * 3.4,
          side = rng() * 17;
        const px = river(u) + k * (13.2 + r + side),
          hy = 1.6 + rng() ** 2 * (6 + side * 1.5);
        b.lathe(
          px,
          -0.5,
          -u,
          [
            [0, r * 1.12, r * 1.12],
            [1, r, r, 0xff5e14],
            [hy * 0.7, r * 0.94, r * 0.94, 0x372039],
            [hy, r * 0.73, r * 0.73, 0x4d3151, k * r * 0.19],
            [hy + 0.4, 0, 0, i % 4 ? 0x885063 : 0xff771b, k * r * 0.19],
          ],
          6,
          i,
        );
        if (i % 3 === 0)
          b.lathe(
            px - k * r * 0.4,
            hy * 0.75,
            -u,
            [
              [0, 0.75, 0.86],
              [hy * 0.38, 0.48, 0.54, 0xfe5b22, -k * 0.42],
              [hy * 0.48, 0, 0, 0xffd631, -k * 0.85],
            ],
            5,
          );
      }
      if ((s0 % 160 === 0) === k > 0) {
        const d = s0 + 39,
          c = river(d) + k * 23;
        b.lathe(
          c,
          -1,
          -d,
          [
            [0, 9, 11],
            [25, 8, 11, 0x3a2236],
            [26, 0, 0, 0xff5b16],
          ],
          8,
        );
        for (let j = 0; j < 12; j++) {
          const u = c - k * (8.4 + rng() * 0.36),
            v = -d + j * 0.58 - 3.6;
          b.quad(
            [u, 25, v],
            [u, 25, v + 0.65],
            [u - k * 2, 0, v + 0.65],
            [u - k * 2, 0, v],
            [0xff491a, 0xff9911, 0xffdc35, 0xff6a0c][j % 4],
          );
          b.gem(u - k * 2.3, 0.1, v, 1.6, rng() * 2, 1.9, 0xffb728, 5);
        }
      }
      for (let j = 0; j < 46; j++) {
        const d = s0 + 80 * rng();
        b.gem(
          river(d) + k * (13 + rng() * 12),
          rng() * 22,
          -d,
          0.06,
          0.25,
          0.06,
          j % 2 ? 0xffd33b : 0xff672b,
          3,
        );
      }
    }
    return b.mesh(mat);
  }

  // Cross-sections along the spine from snout to tail.
  function spine(b, rows) {
    let prev;
    for (const [z, y, w, h, c, belly = c] of rows) {
      const edge = [];
      for (let j = 0; j < 8; j++) {
        const a = (TAU * j) / 8;
        edge.push([Math.cos(a) * w, y + Math.sin(a) * h, z]);
      }
      if (prev)
        for (let j = 0; j < 8; j++) {
          const l = (j + 1) % 8;
          b.quad(
            prev[j],
            prev[l],
            edge[l],
            edge[j],
            j < 4 ? c : belly,
            0.84 + Math.sin(j * 0.8) * 0.24 + Math.cos(j * 0.8) * 0.12,
          );
        }
      prev = edge;
    }
  }
  function animal(mat, map) {
    const obj = new THREE.Group(),
      b = new Batch(),
      tail = new Batch(),
      arms = [];
    if (!map) {
      const green = 0x488739;
      spine(b, [
        [-3, 0.18, 0, 0],
        [-2.9, 0.23, 0.54, 0.22, green],
        [-1.58, 0.22, 0.67, 0.31, 0x83ab39],
        [-1.19, 0.35, 0.77, 0.44, green],
        [0, 0.19, 0.96, 0.5, 0x347044],
        [1, 0.16, 0.66, 0.39, green],
      ]);
      spine(tail, [
        [0, 0.16, 0.68, 0.39],
        [1.46, 0.17, 0.39, 0.24, green],
        [3.5, 0.12, 0, 0, 0x80a940],
      ]);
      for (const k of sides) {
        b.gem(0.49 * k, 0.7, -1.32, 0.24, 0.24, 0.24, green);
        b.gem(0.55 * k, 0.76, -1.45, 0.135, 0.16, 0.17, 0xffed42);
        b.gem(0.61 * k, 0.78, -1.54, 0.06, 0.11, 0.077, 0x102b24);
        for (let i = 0; i < 5; i++) {
          b.gem(0.59 * k, 0.14, -2.74 + i * 0.22, 0.085, 0.17, 0.093, 0xfffedc, 4);
          b.gem(0.33 * k, 0.58, -0.74 + i * 0.4, 0.16, 0.32, 0.29, 0x194e38, 4);
          tail.gem(0.18 * k, 0.54 - i * 0.05, i * 0.44, 0.13, 0.25, 0.21, 0x214831, 4);
        }
        for (const z of [-0.76, 0.87]) b.gem(1.01 * k, 0.08, z, 0.51, 0.18, 0.37, 0x54853a, 5);
        b.tri([k * 0.72, 0.04, -2.2], [k * 2.2, 0.035, 2.9], [k * 1.89, 0.04, 2], 0xacfffc);
      }
    } else if (map === 1) {
      const c = 0x3678ae,
        w = 0xd1faff;
      spine(b, [
        [-2.7, 0.1, 0, 0],
        [-2.55, 0.1, 0.13, 0.12, c, w],
        [-1.9, 0.09, 0.18, 0.16, c, w],
        [-1.62, 0.21, 0.42, 0.42, c, w],
        [-0.86, 0.21, 0.59, 0.62, 0x4897cf, w],
        [0.15, 0.13, 0.6, 0.64, c, w],
        [1, -0.14, 0.34, 0.36, c, w],
      ]);
      spine(tail, [
        [0, -0.14, 0.36, 0.38],
        [1.1, -0.44, 0.17, 0.16, c, w],
        [1.5, -0.49, 0, 0, c],
      ]);
      b.tri([0, 0.69, -0.4], [0, 1.52, 0.45], [0, 0.46, 0.7], 0x26568d);
      for (const k of sides) {
        b.gem(0.46 * k, 0.15, -1.39, 0.085, 0.086, 0.092, 0x001337, 5);
        b.tri([k * 0.46, 0.02, -0.9], [k * 1.39, -0.49, 0.5], [k * 0.4, -0.18, -0.05], 0x264876);
        tail.tri([0, -0.44, 0.96], [k * 1.12, -0.29, 1.81], [0, -0.46, 1.64], 0x316ea4);
      }
    } else {
      const c = 0xba2333,
        l = 0xff9225;
      spine(b, [
        [-4.4, 0.84, 0, 0],
        [-4.1, 0.9, 0.56, 0.39, c, l],
        [-3.3, 1.26, 0.8, 0.69, 0xf7441a, l],
        [-2.7, 1.18, 0.78, 0.73, c, l],
        [-2, 0.66, 0.51, 0.52, c, l],
        [-1, 0.26, 0.62, 0.65, c, l],
        [0, 0, 1, 0.92, 0xe63b1a, l],
        [1, 0, 0.82, 0.7, c, l],
      ]);
      spine(tail, [
        [0, 0, 0.84, 0.72],
        [1.8, 0.08, 0.51, 0.54, c, l],
        [3.6, 0.28, 0.27, 0.26, 0xec4419, l],
        [6, 1, 0, 0, c],
      ]);
      for (let j = 0; j < 6; j++) {
        const y = 1 - 0.084 * j,
          z = -1.06 + j * 0.62;
        b.tri([0, y, z], [0, y + 0.78, z + 0.42], [0, y - 0.34, z + 0.64], 0xffcf32);
      }
      tail.gem(0, 0.96, 5.8, 0.37, 0.59, 0.93, 0xff5218);
      tail.gem(0, 1.2, 6.33, 0.25, 0.35, 1, 0xffd229);
      for (const k of sides) {
        b.lathe(
          k * 0.48,
          1.56,
          -2.98,
          [
            [0, 0.28, 0.43],
            [1.34, 0, 0, 0xffedb1, k * 0.4, 0.85],
          ],
          5,
        );
        b.gem(k * 0.67, 1.39, -3.43, 0.127, 0.17, 0.29, 0xffef39);
        b.gem(k * 0.76, 1.4, -3.45, 0.053, 0.099, 0.059, 0x1c0b26);
        for (let i = 0; i < 3; i++) b.gem(0.49 * k, 0.67, -4 + i * 0.24, 0.1, 0.18, 0.09, 0xffffff, 4);
        b.gem(0.82 * k, -0.48, 0.23, 0.4, 0.68, 0.86, c);
        const wing = new Batch();
        const peak = [3.7, 2.6, -1.1],
          leading = [6.9, 2.9, -0.9],
          base = [0, 0, -0.6];
        const ends = [
          leading,
          [6.44, 1.98, 0.38],
          [6.72, 1.4, 1.28],
          [4.79, 0.93, 1.06],
          [4.98, 0.58, 2.45],
          [2.55, 0.42, 1.95],
          [2.15, 0.1, 3.3],
          [0, 0, 1.54],
          base,
        ];
        for (let i = 0; i < ends.length - 1; i++) {
          wing.tri(peak, ends[i], ends[i + 1], i % 2 ? 0xffab15 : 0xff6717);
          if (i % 2 === 0) wing.tri([3.37, 2.44, -1], peak, ends[i], 0xa82439);
        }
        wing.tri(base, [0, 0.46, -0.66], peak, 0x98192e);
        wing.tri([3.57, 2.32, -0.92], peak, leading, 0xeb332c);
        const arm = wing.mesh(mat);
        arm.scale.x = k;
        obj.add(arm);
        arms.push([arm, k]);
      }
      b.gem(0, 0.76, -4.96, 0.34, 0.43, 1.47, 0xffb612);
      b.gem(0.16, 0.95, -5.52, 0.16, 0.28, 1.12, 0xffec5e);
    }
    const fin = tail.mesh(mat);
    fin.position.z = 1;
    obj.add(b.mesh(mat), fin);
    return { obj, fin, arms };
  }
  function wildlife(scene, mat, map) {
    const group = Array.from({ length: map === 1 ? 4 : 2 }, () => animal(mat, map));
    for (const a of group) scene.add(a.obj);
    return (s, t) => {
      const spacing = [112, 134, 223][map];
      for (let i = 0; i < group.length; i++) {
        const { obj, fin, arms } = group[i],
          index = Math.floor((s + 36) / spacing) + (i % 2),
          k = index % 2 ? 1 : -1,
          d = spacing * index + 42 + (i > 1 ? 7 : 0),
          a = t + index * 3 + i * 0.38;
        obj.visible = d - s < 166 && d - s > -14;
        if (!obj.visible) continue;
        if (!map) {
          obj.position.set(river(d) + k * (5 + 2.7 * Math.sin(0.64 * a)), 0.03 * Math.cos(3 * a), -d);
          obj.rotation.y = k * (1.35 + 0.25 * Math.cos(0.64 * a));
          fin.rotation.y = 0.34 * Math.sin(3.5 * a);
          obj.scale.setScalar(1.25);
        } else if (map === 1) {
          // Jump as a pair as the rider approaches, following a ballistic arc.
          const u = S.clamp((d - s - 28) / 31, -1, 1);
          obj.position.set(
            river(d) + k * ((i > 1 ? 10 : 6) + u * 4),
            -0.94 + (1 - u * u) * (i > 1 ? 5.2 : 4),
            -d + u * 5,
          );
          obj.rotation.set(Math.atan(u * 1.6), k * 1.03, 0.19 * k, 'YXZ');
          obj.scale.setScalar(i > 1 ? 1 : 1.23);
          fin.rotation.x = 0.28 * Math.cos(5 * a);
        } else {
          const u = S.clamp((d - s - 30) / 45, -1, 1);
          obj.position.set(river(d) + k * (10 + u * 13), 13 + 3 * u + 1.3 * Math.sin(2 * a), -d);
          obj.rotation.set(0.11 * Math.sin(a), k * 1.31, 0.25 * Math.cos(a), 'YXZ');
          for (const [o, side] of arms) o.rotation.z = side * (-0.17 + 0.53 * Math.sin(4 * a));
          fin.rotation.y = 0.42 * Math.cos(3 * a);
          fin.rotation.x = 0.24 * Math.sin(3 * a);
        }
      }
    };
  }
  Object.assign(S, { wildlife, terrain: [null, islands, caldera] });
})();
