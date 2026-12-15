(() => {
  'use strict';
  const S = window.SkyRush,
    T = THREE,
    { sin, cos, PI } = Math;
  const gold = 0xffcf48,
    ice = 0x72eeff,
    mint = 0x48ffa8,
    red = 0xff554c,
    lilac = 0xd699ff,
    white = 0xfffcec;
  const palette = [gold, mint, ice, red, lilac];
  // All ribbons, feather vanes, warning arcs and sparks share a single dynamic draw.
  class SkillEffects {
    constructor(world) {
      this.world = world;
      this.ghosts = new Map();
      const geometry = new T.BufferGeometry();
      this.points = new T.Float32BufferAttribute(new Float32Array(6144 * 3), 3).setUsage(T.DynamicDrawUsage);
      this.ink = new T.Float32BufferAttribute(new Float32Array(6144 * 4), 4).setUsage(T.DynamicDrawUsage);
      geometry.setAttribute('position', this.points);
      geometry.setAttribute('tint', this.ink);
      const material = new T.ShaderMaterial({
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader:
          'attribute vec4 tint; varying vec4 paint; void main(){paint=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec4 paint; void main(){gl_FragColor=paint;}',
      });
      this.mesh = new T.Mesh(geometry, material);
      this.mesh.frustumCulled = false;
      this.mesh.visible = false;
      this.mesh.renderOrder = 2;
      world.scene.add(this.mesh);
    }
    vertex(x, y, z, c, a) {
      const i = this.count++;
      this.points.setXYZ(i, x, y, z);
      this.ink.setXYZW(i, (c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, a);
    }
    line(x, y, z, X, Y, Z, w, color, alpha = 1) {
      if (this.count + 6 > this.points.count) return;
      const dx = X - x,
        dy = Y - y,
        length = Math.hypot(dx, dy);
      const u = length < 0.001 ? w : (-dy * w) / length,
        v = length < 0.001 ? 0 : (dx * w) / length;
      this.vertex(x - u, y - v, z, color, alpha);
      this.vertex(x + u, y + v, z, color, alpha);
      this.vertex(X + u, Y + v, Z, color, alpha);
      this.vertex(x - u, y - v, z, color, alpha);
      this.vertex(X + u, Y + v, Z, color, alpha);
      this.vertex(X - u, Y - v, Z, color, alpha);
    }
    circle(x, y, z, r, w, color, alpha = 1, squash = 1, dashed = false, tilt = 0) {
      const n = this.low ? 24 : 44;
      for (let i = 0; i < n; i++) {
        if (dashed && i % 4 === 3) continue;
        const a = (i * 2 * PI) / n + this.time,
          b = a + (2 * PI) / n;
        this.line(
          x + r * cos(a),
          y + r * sin(a) * squash,
          z + tilt * sin(a),
          x + r * cos(b),
          y + r * sin(b) * squash,
          z + tilt * sin(b),
          w,
          color,
          alpha,
        );
      }
    }
    spark(x, y, z, r, c, a = 1) {
      if (this.count + 12 > this.points.count) return;
      for (let i = 0; i < 4; i++) {
        const j = i * 0.5 * PI;
        this.vertex(x + r * cos(j), y + r * sin(j) * 1.43, z, c, a);
        this.vertex(x + r * 0.24 * cos(j - 1.57), y + r * 0.24 * sin(j - 1.57), z, c, a * 0.57);
        this.vertex(x + r * 0.24 * cos(j + 1.57), y + r * 0.24 * sin(j + 1.57), z, c, a * 0.57);
      }
    }
    feather(x, y, z) {
      const t = this.time;
      y += sin(t * 2) * 0.37;
      this.circle(x, y, z, 0.72, 0.72, 0x17396b, 0.71);
      this.circle(x, y, z, 1.65, 0.24, gold, 0.21);
      this.circle(x, y, z, 1.56, 0.19, 0x284281, 0.8);
      this.circle(x, y, z, 1.55, 0.095, gold);
      this.circle(x, y, z, 1.82, 0.035, white, 0.89, 1, true);
      for (let i = 0; i < 11; i++) {
        const v = i / 11,
          a = x - 0.56 + v * 1.12,
          b = y - 0.74 + v * 1.65;
        const radius = 0.56 * sin(PI * (v + 0.06));
        this.line(
          a - radius,
          b,
          z,
          a + radius * 0.82,
          b + 0.13,
          z,
          0.082,
          i < 4 ? gold : i % 3 ? white : ice,
        );
      }
      this.line(x - 0.71, y - 1.02, z, x + 0.43, y + 0.72, z, 0.054, 0x3f5688);
      for (let i = 0; i < 8; i++)
        this.spark(x + cos(t + i * 3.93) * 2.1, y + sin(t + i * 3.93) * 2.1, z, 0.105, gold);
    }
    field(f, p, owner) {
      if (f.s - p.s < -2 || f.s - p.s > 148 || f.life <= 0) return;
      const x = S.river(f.s) + f.x,
        y = f.y,
        z = -f.s,
        t = this.time;
      const a = Math.min(1, f.life * 3) * (f.arm ? 0.58 : 1);
      if (f.id === 26) {
        const c = S.ringset[f.type].rim;
        this.circle(x, y, z, f.r, 0.17, c, a, 1, true);
        this.circle(x, y, z, f.r - 0.18, 0.044, white, a, 1, true);
        for (let i = 0; i < 4; i++)
          this.spark(x + f.r * cos(i * 1.57 - t), y + f.r * sin(i * 1.57 - t), z, 0.2, lilac, a);
      } else if (f.id === 27) {
        for (let i = 0; i < 3; i++)
          this.circle(x, y, z - i * 0.45, 2 - i * 0.49, 0.095, i === 1 ? lilac : red, a, 1, true);
        for (let i = 0; i < 15; i++) {
          const angle = i * 2.41 + 4 * t,
            r = 2 - ((i / 15 + t * 0.76) % 1) * 1.9;
          this.line(
            x + r * cos(angle),
            y + r * sin(angle),
            z,
            x + r * cos(angle + 0.28),
            y + r * sin(angle + 0.28),
            z,
            0.066,
            white,
            a,
          );
        }
      } else if (f.id === 28) {
        this.line(x - 3.5, y, z, x + 3.5, y, z, 2, 0x339bff, 0.26 * a);
        this.line(x - 3.5, y + 2, z, x + 3.5, y + 2, z, 0.082, lilac, a);
        for (let i = 0; i < (this.low ? 18 : 39); i++) {
          const px = x - 3.4 + ((i * 3.21) % 6.8),
            py = y + 2 - ((t * 6 + i * 1.37) % 3.54);
          this.line(px, py, z, px - 0.12, py - 0.44, z, 0.036, ice, a);
        }
      } else if (f.to === p.id || owner.id === p.id) {
        this.circle(x, y, z, 2.5, 0.13, red, a, 1, true);
        for (let i = 0; i < 4; i++)
          this.circle(
            x + 0.89 * cos(i * 1.61 + t),
            y + 0.78 * sin(i * 1.61 + t),
            z,
            1,
            0.52,
            0x884fc8,
            0.31 * a,
            0.72,
          );
        for (let i = -1; i <= 1; i++) {
          this.line(
            x + i * 0.19,
            y - i * 0.68,
            z,
            x + 0.39 + i * 0.19,
            y - i * 0.68 + 0.29,
            z,
            0.09,
            white,
            a,
          );
          this.line(
            x + 0.39 + i * 0.19,
            y - i * 0.68 + 0.29,
            z,
            x + (i - 1) * 0.19,
            y - (i - 1) * 0.68,
            z,
            0.08,
            white,
            a,
          );
        }
      }
    }
    link(a, b, c, flow) {
      if (!b) return;
      const n = this.low ? 12 : 24,
        t = this.time;
      for (let i = 0; i < n; i++) {
        const u = i / n,
          v = (i + 0.72) / n,
          s = S.mix(a.s, b.s, u),
          d = S.mix(a.s, b.s, v);
        const x = S.river(s) + S.mix(a.x, b.x, u),
          y = S.mix(a.y, b.y, u) + 0.14 * sin(t * 6 + u * 12);
        this.line(x, y, -s, S.river(d) + S.mix(a.x, b.x, v), S.mix(a.y, b.y, v), -d, 0.065, c, 0.88);
        if (flow && (u + t * 0.94) % 1 < 1 / n) this.spark(x, y, -s, 0.26, white);
      }
    }
    guides(race, p, k) {
      const t = this.time;
      for (let step = 0; step < 3; step++) {
        const g = race.rings[p.next + step];
        if (!g) break;
        const x = S.river(g.s) + g.x,
          z = -g.s;
        if (k.route > step) {
          const prev = step ? race.rings[p.next + step - 1] : p;
          const danger = race.obstacles.some((o) => {
            if (o.s <= prev.s || o.s >= g.s) return false;
            const u = (o.s - prev.s) / (g.s - prev.s);
            return Math.hypot(o.x - S.mix(prev.x, g.x, u), o.y - S.mix(prev.y, g.y, u)) < o.r + 0.25;
          });
          this.link(prev, g, danger ? red : mint, true);
          this.circle(x, g.y, z, g.r + 0.3, 0.054, danger ? red : mint, 0.96, 1, true);
        }
        if (k.bloom > step) this.circle(x, g.y, z, g.r * 1.4, 0.104, mint, 0.85, 1, true);
        if (k.precision > step) this.circle(x, g.y, z, g.r / 3, 0.087, gold);
        if (!step && k.pull) {
          this.link(p, g, mint, true);
          this.circle(x, g.y, z, g.r * (0.52 + 0.24 * sin(t * 5)), 0.061, white);
        }
      }
    }
    // Clone only visible decoys, sharing the original mesh buffers and wing joints' pose.
    copies(bird, p, k) {
      let pair = this.ghosts.get(p.id);
      if (!k.copies || !bird.obj.visible) {
        if (pair) for (const ghost of pair) ghost.visible = false;
        return;
      }
      if (!pair || pair.source !== bird) {
        if (pair) for (const ghost of pair) ghost.removeFromParent();
        pair = [bird.obj.clone(), bird.obj.clone()];
        pair.source = bird;
        for (const ghost of pair) this.world.scene.add(ghost);
        this.ghosts.set(p.id, pair);
      }
      for (let i = 0; i < 2; i++) {
        const ghost = pair[i],
          dir = i ? 1 : -1;
        ghost.visible = true;
        ghost.position.copy(bird.obj.position);
        ghost.position.x += dir * Math.min(1, k.copies * 3, (3.5 - k.copies) * 4) * 3.45;
        ghost.position.y += dir * sin(this.time * 2) * 0.86;
        ghost.position.z -= 1.4;
        ghost.rotation.copy(bird.obj.rotation);
        ghost.scale.copy(bird.obj.scale);
        for (let n = 0; n < 2; n++) {
          const wing = ghost.children[bird.obj.children.indexOf(bird.wings[n].pivot)];
          wing.rotation.copy(bird.wings[n].pivot.rotation);
        }
      }
    }
    birdFx(p, k, bird) {
      const { x, y, z } = bird.obj.position,
        t = this.time;
      const id = k.effect,
        c = palette[S.skills.group(id)] || ice;
      if (k.roll && !this.reduced) bird.obj.rotation.z += PI * 2 * (1 - k.roll / 0.5);
      if (k.move && !this.reduced)
        bird.obj.rotation.z -= Math.sign(k.dx) * 0.72 * sin((PI * k.move) / k.span);
      if (k.ward || k.mirror || k.stealth || k.phase || k.recover) {
        const color = k.mirror ? white : k.recover ? gold : ice;
        this.circle(x, y, z, 2.15, 0.034, color, 0.87, 0.42, true, 1.38);
        this.circle(x, y, z, 2.11, 0.035, color, 0.6, k.mirror ? 1 : 0.68, false, -1.08);
        if (k.ward || k.phase) this.circle(x, y, z, 1.53, 0.63, color, 0.15, 0.73);
      }
      if (k.locks.length || k.headwind || k.sealed || k.heavy || k.shove || k.rain) {
        this.circle(x, y, z, 2 + 0.13 * sin(t * 7), 0.065, red, 0.9, 0.71, true);
        if (k.heavy)
          for (const side of [-1, 1]) {
            const dy = (t * 2) % 1;
            this.line(x + side * 1.5, y - dy, z, x + side * 1.5, y - dy - 0.6, z, 0.1, 0xf09635);
          }
      }
      if (k.pulse) this.circle(x, y, z, 7, 0.12, red, 1, 0.96, true);
      if (k.speedTime || k.move || k.dive || k.draft || k.headwind) {
        for (const side of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const l = (t * 2 + i * 0.31) % 1,
              X = x + side * (1.6 + 0.37 * i);
            this.line(
              X,
              y - 0.25 + i * 0.18,
              z + l,
              X + side * 0.35,
              y - 0.5 + i * 0.18,
              z + 1 + l * 3,
              0.046,
              k.headwind ? red : gold,
              1 - l,
            );
          }
      }
      if (k.mirror || k.stealth || k.sealed) {
        for (let j = 0; j < 6; j++) {
          const a = (j * PI) / 3 + t * (k.stealth ? -2 : 1.4);
          const b = a + 0.62;
          const radius = k.sealed ? 1.27 : 1.96;
          this.line(
            x + radius * cos(a),
            y + radius * 0.8 * sin(a),
            z,
            x + radius * cos(b),
            y + radius * 0.8 * sin(b),
            z,
            0.061,
            k.sealed ? red : white,
            0.87,
          );
        }
      }
      if (k.extend || k.precision || k.beats || k.recover) {
        const amount = k.taps && k.beats ? k.taps : k.precision || 1;
        for (let i = 0; i < amount; i++) {
          const a = t * 2 + (2 * PI * i) / amount;
          this.spark(
            x + 1.27 * cos(a),
            y + 0.65 + 0.25 * sin(a),
            z + sin(a) * 0.45,
            0.113,
            k.recover ? ice : gold,
          );
        }
      }
      if (k.flash && id && k.event !== 'drop' && !this.reduced) {
        const u = 1 - k.flash / 0.83;
        const size = k.event === 'get' ? 1 - u : u;
        const n = this.low ? 9 : 19;
        for (let i = 0; i < n; i++) {
          const a = i * 2.4 + size * 2;
          const r = (2.3 + 0.62 * sin(i * 14)) * size;
          const px = x + r * cos(a),
            py = y + sin(a) * r * 0.64;
          if (id === 15 || id === 18 || id === 5 || k.event === 'get') {
            const dy = (id === 15 || id === 5 ? -1 : 1) * u * u;
            this.line(
              px,
              py + dy,
              z + u,
              px + 0.12 * cos(a + t * 3),
              py + dy + 0.13,
              z + u + 0.08,
              0.035,
              i % 3 ? c : white,
              sin(PI * u),
            );
          } else this.spark(px, py, z + u * 2, 0.046 + 0.057 * sin(PI * u), i % 3 ? c : white, sin(PI * u));
        }
        if (id === 10 || id === 11 || id === 12 || id === 30) {
          for (const side of [-1, 1]) {
            const q = side * (2.12 - 1.97 * u);
            this.line(
              x + q,
              y + 0.4 * sin(u * PI),
              z,
              x + q + side * 0.48,
              y + 0.55 * sin(u * PI),
              z + 0.22,
              0.07,
              id === 10 ? ice : mint,
              sin(u * PI),
            );
            this.spark(x + q, y + 0.4 * sin(u * PI), z, 0.14, white);
          }
        }
        if (id === 20 || id === 27 || id === 4) {
          const dir = Math.sign(k.pushX || k.dx) || 1;
          for (let i = -2; i <= 2; i++) {
            const px = x - dir * (u * 3 + 0.3 + i * i * 0.22);
            this.line(px, y + i * 0.19, z, px - dir * 0.76, y + i * 0.19, z + 0.34, 0.04, c, 1 - u);
          }
        }
        if (id === 5 || id === 24 || id === 15 || k.event === 'block')
          this.circle(
            x,
            y - (id === 5 ? u * 3 : 0),
            z,
            u * (id === 24 ? 7 : 3),
            0.13,
            c,
            1 - u,
            id === 5 ? 0.24 : 0.91,
          );
      }
    }
    draw(race, active) {
      this.count = 0;
      this.reduced = this.world.motion.matches;
      this.low = this.reduced || S.preferences.quality === 'eco' || this.world.quality < 0.9;
      this.time = this.reduced ? 0 : this.world.t;
      const p = race.player,
        k = p.skill;
      for (const pair of this.ghosts.values()) for (const ghost of pair) ghost.visible = false;
      if (active && k) {
        const next = S.skills.feathers[k.checkpoint];
        if (next - p.s < 136) this.feather(S.river(next), 7, -next);
        this.guides(race, p, k);
        for (const actor of [p, ...race.rivals]) {
          const state = actor.skill;
          if (!state || actor.left) continue;
          const bird = this.world.birds[actor.id];
          this.copies(bird, actor, state);
          if (bird.obj.visible) this.birdFx(actor, state, bird);
          for (const f of state.fields) this.field(f, p, actor);
          if (state.draft && state.trail) {
            const lead = race.arena.byId(state.lead);
            if (lead)
              for (let i = 0; i < 4; i++) {
                const d = ((i + this.time * 2) % 4) / 4,
                  s = S.mix(lead.s, actor.s, d);
                this.circle(
                  S.river(s) + S.mix(lead.x, actor.x, d),
                  S.mix(lead.y, actor.y, d),
                  -s,
                  2.1 + d,
                  0.065,
                  ice,
                  0.74,
                  0.79,
                  true,
                );
              }
          }
          if (state.echo) this.link(actor, race.arena.byId(state.link), lilac, true);
          for (const lock of state.locks) {
            const src = race.arena.byId(lock.from);
            if (src && (actor === p || src.id === p.id || lock.id === 23))
              this.link(actor, src, lock.id === 23 ? gold : red, true);
          }
          if (state.pulse && actor !== p && Math.abs(actor.s - p.s) < 10)
            this.circle(S.river(actor.s) + actor.x, actor.y, -actor.s, 7, 0.12, red, 0.96, 1, true);
        }
      }
      this.mesh.visible = this.count > 0;
      if (!this.count) return;
      this.mesh.geometry.setDrawRange(0, this.count);
      for (const a of [this.points, this.ink]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.count * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
  S.SkillEffects = SkillEffects;
})();
