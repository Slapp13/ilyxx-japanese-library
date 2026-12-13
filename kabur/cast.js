'use strict';
// Each joint in the Blender export is an indexed mesh with baked ambient occlusion.
// Vertex layout: XYZ in 0.1 mm, normal XYZ, sRGB. Red channel alone encodes dyed cloth.
let castData;
function loadCast() {
  return (castData ??= fetch('pelari.bin')
    .then((response) => (response.ok ? response.arrayBuffer() : null))
    .catch(() => null));
}
function actors(T, scene, file) {
  const fabric = new T.MeshLambertMaterial({ vertexColors: true });
  const palette = [0xffbd12, 0x12b9a7, 0xf55380, 0xa686ff, 0x1d2739].map((n) => new T.Color(n));
  const bytes = new DataView(file);
  let offset = 0;
  function word() {
    offset += 2;
    return bytes.getUint16(offset - 2, true);
  }
  function signed() {
    offset += 2;
    return bytes.getInt16(offset - 2, true);
  }
  function person(prof) {
    const dye = [];
    function joint(parent, x = 0, y = 0, z = 0) {
      const count = word(),
        faces = word(),
        p = [],
        norm = [],
        col = [],
        index = [],
        cloth = [];
      const color = new T.Color();
      for (let i = 0; i < count; i++) {
        p.push(signed() / 10000, signed() / 10000, signed() / 10000);
        for (let j = 0; j < 3; j++) norm.push(bytes.getInt8(offset++) / 127);
        const r = bytes.getUint8(offset++),
          g = bytes.getUint8(offset++),
          b = bytes.getUint8(offset++);
        color.setHex(r * 65536 + g * 256 + b);
        if (!g && !b) cloth.push([i, color.r]);
        col.push(color.r, color.g, color.b);
      }
      for (let i = 0; i < faces * 3; i++) index.push(word());
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      if (cloth.length) dye.push([geo.attributes.color, cloth]);
      geo.setIndex(index);
      const mesh = new T.Mesh(geo, fabric);
      parent.add(mesh);
      mesh.position.set(x, y, z);
      return mesh;
    }
    const root = new T.Group();
    scene.add(root);
    const body = joint(root),
      head = joint(body, 0, 1.046, 0),
      bag = prof ? null : joint(body, 0, 0.435, 0.242);
    let last = -1;
    const sides = [-1, 1].map((s) => {
      const arm = joint(body, (prof ? 0.442 : 0.374) * s, 0.53, 0),
        hand = joint(arm, 0, -0.325, 0);
      const thigh = joint(root, 0.159 * s, 0, 0),
        calf = joint(thigh, 0, -0.352, 0),
        foot = joint(calf, 0, -0.354, 0);
      return { s, arm, hand, thigh, calf, foot };
    });
    function place(r, visible) {
      root.visible = visible;
      if (!visible) return;
      if (!prof && last !== r.skin) {
        const color = palette[r.skin];
        last = r.skin;
        for (const [attr, list] of dye) {
          for (const [i, k] of list) attr.setXYZ(i, k * color.r, k * color.g, k * color.b);
          attr.needsUpdate = true;
        }
      }
      const p = r.step + (prof ? 0.94 : 0),
        cycle = Math.sin(p),
        kick = Math.cos(p);
      const duck = prof ? 0 : r.duck,
        air = prof ? 0 : Math.min(1, r.y * 3.1);
      const lean = (r.lane - r.x) * (prof ? 0.18 : 0.5),
        bounce = (1 - Math.abs(kick)) * 0.096;
      const height = 0.811 + bounce * (1 - duck) - 0.557 * duck;
      root.position.set(
        r.x * 2.52 * (prof ? 0.52 : 1) - (prof ? 1.42 : 0),
        height + (prof ? 0 : r.y),
        prof ? 2.05 + (1 - r.chase) * 4 : 0,
      );
      root.rotation.y = -lean * 0.81;
      body.rotation.set(
        -0.206 - 0.086 * air - 0.055 * Number(!!r.boost) + 1.26 * duck,
        cycle * 0.184,
        -lean + cycle * 0.049,
      );
      head.rotation.set(
        0.137 + 0.042 * Math.cos(p * 2) - 0.69 * duck,
        -cycle * 0.15 + (prof ? -0.29 : 0),
        lean * 0.41 - cycle * 0.069,
      );
      if (bag) {
        bag.position.y = 0.446 + Math.sin(p * 2 - 0.47) * 0.036;
        bag.rotation.x = 0.103 + 0.068 * kick;
      }
      for (const { s, arm, hand, thigh, calf, foot } of sides) {
        const a = cycle * s * (1 - air) + air * s * 0.82;
        thigh.rotation.x = (0.864 * a + 0.241) * (1 - duck) + duck * (1.51 + s * 0.12);
        calf.rotation.x = (-0.25 - 0.968 * Math.max(0, -s * kick) - air * 0.367) * (1 - duck) - 0.26 * duck;
        foot.rotation.x = -thigh.rotation.x * 0.42 - calf.rotation.x * 0.16 + 0.145;
        arm.rotation.set(
          (-0.99 * a - 0.34) * (1 - duck) - duck * 0.87,
          0,
          s * (0.221 + 0.064 * a + air * 0.92),
        );
        hand.rotation.x = 1.18 + 0.3 * a - 0.92 * duck;
        if (prof && s === -1) {
          arm.rotation.x = 1.87 + 0.157 * cycle;
          hand.rotation.x = 0.677;
          arm.rotation.z = -0.49;
        }
      }
    }
    return place;
  }
  return [person(false), person(true)];
}
