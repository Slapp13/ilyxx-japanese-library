(() => {
  'use strict';
  const { Batch, TAU, river, clamp } = window.SkyRush;
  function hazard(mat) {
    const root = new THREE.Group(),
      b = new Batch(),
      badge = new Batch();
    const p = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12,
        h = TAU / 24;
      const l = p(a, 0.72, 0.24),
        r = p(a + 2 * h, 0.72, 0.24),
        u = p(a + h, 1, 0.05);
      b.tri(l, r, u, i % 2 ? 0xff4417 : 0xff1b37);
      b.tri(l, u, p(a, 0.72, -0.22), 0x881228);
      b.tri(l, r, [0, 0, 0.4], 0x370d27);
      b.quad(p(a, 0.64, 0.4), p(a + 2 * h, 0.64, 0.4), p(a + 2 * h, 0.75, 0.35), p(a, 0.75, 0.35), 0xff3435);
      b.quad(
        p(a, 0.55, 0.42),
        p(a + 2 * h, 0.55, 0.42),
        p(a + 2 * h, 0.64, 0.41),
        p(a, 0.64, 0.41),
        0xffcf79,
      );
      if (i % 3 !== 2)
        b.quad(p(a, 1.03, 0), p(a + 2 * h, 1.03, 0), p(a + 2 * h, 1.085, 0), p(a, 1.085, 0), 0xff2639);
    }
    for (const a of [TAU / 8, -TAU / 8])
      badge.quad(
        p(a - 0.235, 0.47, 0.48),
        p(a + 0.235, 0.47, 0.48),
        p(a - 0.235, -0.47, 0.48),
        p(a + 0.235, -0.47, 0.48),
        0xfff6d1,
      );
    root.add(b.mesh(mat), badge.mesh(mat));
    return root;
  }
  // One dynamic buffer for both wing trails. Each segment follows the real wing tip.
  class Trails {
    constructor(scene) {
      this.tips = [new THREE.Vector3(), new THREE.Vector3()];
      const geo = new THREE.BufferGeometry(),
        indices = [],
        colors = [];
      this.count = 15;
      for (let i = 0; i < 2 * this.count; i++) {
        const l = i % this.count,
          k = i * 2,
          v = (1 - l / this.count) ** 2;
        colors.push(v, v, v, v, v, v);
        if (l > 0) indices.push(k - 2, k - 1, k, k - 1, k, k + 1);
      }
      this.pos = new THREE.Float32BufferAttribute(new Float32Array(this.count * 12), 3);
      this.pos.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', this.pos);
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      this.obj = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          side: THREE.DoubleSide,
          vertexColors: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.74,
        }),
      );
      this.obj.frustumCulled = false;
      this.obj.visible = false;
      scene.add(this.obj);
    }
    update(bird, active, style, dt) {
      const was = this.obj.visible;
      this.obj.visible = active;
      if (!active) return;
      this.obj.material.color.set(style.color);
      const arr = this.pos.array;
      // Integrate the wake over time rather than storing a fixed number of frames.
      const fade = 1 - Math.exp(-dt * 73);
      for (let w = 0; w < 2; w++) {
        const { tip, k } = bird.wings[w],
          start = w * this.count * 6;
        const v = tip.localToWorld(this.tips[w].set(1.34, 0.29, 0.16));
        for (let n = this.count - 1; n >= 0; n--) {
          const j = start + n * 6;
          for (let a = 0; a < 6; a++) {
            const d = (a < 3 ? -1 : 1) * (0.103 - (0.096 * n) / this.count);
            const value = a % 3 === 0 ? v.x + d * k : a % 3 === 1 ? v.y + d : v.z;
            arr[j + a] = !was || !n ? value : arr[j + a] + (arr[j + a - 6] - arr[j + a]) * fade;
          }
        }
      }
      this.pos.needsUpdate = true;
    }
  }
  class Obstacles {
    constructor(scene, mat) {
      const template = hazard(mat);
      this.pool = Array.from({ length: 6 }, () => {
        const mesh = template.clone();
        scene.add(mesh);
        return mesh;
      });
    }
    draw(race, s, t) {
      let j = 0;
      for (const h of race.obstacles) {
        const gap = h.s - s;
        if (gap < -1 || gap > 153) continue;
        const mesh = this.pool[j++];
        mesh.visible = true;
        mesh.position.set(river(h.s) + h.x, h.y, -h.s);
        mesh.scale.setScalar(h.r * clamp(1 + gap, 0, 1));
        mesh.children[0].rotation.z = t * 1.68;
        mesh.children[1].scale.setScalar(0.91 + 0.09 * Math.sin(t * 7));
      }
      for (; j < this.pool.length; j++) this.pool[j].visible = false;
    }
  }
  // One draw per decorated bird. Positions are computed from the same local
  // wing joints on every client. No particle positions cross the network.
  function plumage(level, wings) {
    if (level === 0) return null;
    const gold = level === 6,
      orbit = level >= 5;
    const pair = [
      null,
      [0xff9135, 0xffed9d],
      [0xbf64fd, 0xffc1ed],
      [0x49d595, 0xe7ff86],
      [0x8de7ff, 0xffffff],
      [0xa668ff, 0xf7cef9],
      [0xffad21, 0xfff8b5],
    ][level];
    const pos = [],
      data = [],
      colors = [];
    const vertex = (x, y, z, type, n, k, c) => {
      pos.push(x, y, z);
      data.push(type, n, k);
      colors.push(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
    };
    const point = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0];
    const count = [0, 8, 14, 18, 23, 27, 34][level];
    for (let i = 0; i < count; i++) {
      const k = i % 2 ? 1 : -1,
        star = level >= 4 || (level === 2 && i % 3 === 1),
        n = star ? (level === 4 ? 12 : 8) : 4,
        c = pair[(i >> 1) % 2];
      const radius = level === 1 ? 0.065 : level === 2 ? 0.105 : level === 3 ? 0.117 : gold ? 0.142 : 0.113;
      for (let j = 0; j < n; j++) {
        const corner = (m) => {
          const p = point((TAU * m) / n, radius * (m % 2 ? (star ? 0.29 : 0.45) : 1));
          if (level === 2 && !star) p[1] += 0.3 * p[0];
          return p;
        };
        vertex(0, 0, 0, 0, i, k, pair[1]);
        vertex(...corner(j), 0, i, k, c);
        vertex(...corner(j + 1), 0, i, k, c);
      }
    }
    // Thin wingtip pennants taper along their length.
    if (level >= 3)
      for (const k of [-1, 1]) {
        for (let j = 0; j < (orbit ? 2 : 1); j++)
          for (let a = 0; a < 18; a++) {
            for (const [n, v] of [
              [0, 1],
              [0, -1],
              [1, 1],
              [1, 1],
              [0, -1],
              [1, -1],
            ]) {
              const u = (n + a) / 18;
              vertex(u, v * (gold ? 0.048 : 0.032) * (1 - u), j, 1, j, k, pair[1 - j]);
            }
          }
      }
    if (orbit) {
      // The eclipse has a broken orbit. Surya adds a second arc and solar rays.
      for (let ring = 0; ring < (gold ? 2 : 1); ring++) {
        for (let j = 0; j < 72; j++) {
          if (j % 18 < 2 + ring * 4) continue;
          for (const [n, v] of [
            [0, 0],
            [0, 1],
            [1, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ]) {
            const a = (TAU * (j + n)) / 72;
            vertex(...point(a, 0.67 + ring * 0.135 + v * (ring ? 0.018 : 0.04)), 2, ring, 1, pair[ring]);
          }
        }
      }
      if (gold)
        for (let j = 0; j < 12; j++) {
          for (const [d, r] of [
            [-0.054, 0.73],
            [0, j % 3 === 0 ? 1.04 : 0.91],
            [0.054, 0.73],
          ])
            vertex(...point((TAU * j) / 12 + d, r), 2, 0, 1, 0xffd75b);
        }
    }
    const geo = new THREE.BufferGeometry();
    for (const [key, values] of [
      ['position', pos],
      ['style', data],
      ['ink', colors],
    ])
      geo.setAttribute(key, new THREE.Float32BufferAttribute(values, 3));
    const uniforms = {
      clock: { value: 0 },
      leftTip: { value: new THREE.Vector3() },
      rightTip: { value: new THREE.Vector3() },
      speedFx: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      defines: { TIER: level },
      vertexShader: `
        uniform float clock,speedFx;
        uniform vec3 leftTip,rightTip;
        attribute vec3 style,ink;
        varying vec4 paint;
        mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
        void main(){
          float n=style.y,side=style.z;
          vec3 tip=side<0.?leftTip:rightTip;
          vec3 p=position;
          float alpha=1.;
          if(style.x<.5){
            float u=fract(n*.618+clock*(.54+fract(n*.43)*.68));
            float a=n*2.4+side*clock*1.6;
            p.xy=turn(a)*p.xy*(1.25-u*.85);
            p+=mix(vec3(side*1.32,.28,.65),tip,.5+.46*sin(n*2.));
            p.x+=side*(.42*sin(n*4.5)+.3*sin(a)+.27*u);
            p.y+=.48*cos(a*1.2)+u*.24;
            p.z+=u*(2.4+speedFx);
            alpha=smoothstep(0.,.17,u)*(1.-smoothstep(.59,1.,u));
          }else if(style.x<1.5){
            float u=position.x;
            float wave=4.3*u-clock*3.4+n*3.14;
            p=tip+vec3(side*(.19*sin(wave)*u-.085*n),position.y+.36*sin(wave)*u-.08*n,u*(2.7+speedFx));
            alpha=(1.-u)*.82;
          }else{
            p.xy=turn(clock*(n<.5?.51:-.76))*p.xy;
            p.y=.99+p.y*.39;
            p.z=-.45+position.y*.08;
            alpha=.92;
          }
          vec4 mv=modelViewMatrix*vec4(p,1.);
          paint=vec4(ink,alpha*(1.-smoothstep(37.,97.,-mv.z)));
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `varying vec4 paint;void main(){gl_FragColor=paint;}`,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'skin-' + level;
    mesh.frustumCulled = false;
    function update(time, boost, reduced) {
      uniforms.clock.value = reduced ? 0.37 : time;
      uniforms.speedFx.value = boost && !reduced ? 1.7 : 0;
      for (let i = 0; i < 2; i++) {
        const { tip, pivot } = wings[i];
        tip.updateMatrix();
        pivot.updateMatrix();
        (i === 0 ? uniforms.leftTip : uniforms.rightTip).value
          .set(1.34, 0.29, 0.16)
          .applyMatrix4(tip.matrix)
          .applyMatrix4(pivot.matrix);
      }
    }
    return { mesh, update };
  }
  Object.assign(window.SkyRush, { Trails, Obstacles, plumage });
})();
