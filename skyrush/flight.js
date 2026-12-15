/* Simulasi lintasan dalam meter. Sumbu s mengikuti sungai, x relatif terhadap arus. */
(() => {
  'use strict';
  const length = 2400,
    radius = 3,
    cruise = 32,
    energyCost = 5;
  const maps = [
    {
      name: 'Lembah Aruna',
      info: 'Susuri sungai dan air terjun di tengah hutan.',
      tint: '#72ff97',
      preview: 334,
      fog: 0xb7e8fb,
      menu: {
        distance: 326,
        altitude: 11,
        sky: '#81cffa',
        disc: '#ffd476',
        play: '#164772',
        near: '#0c3c4e',
        rush: '#bb3e28',
      },
    },
    {
      name: 'Teluk Biru',
      info: 'Terbang di antara pulau tropis dan lumba-lumba.',
      tint: '#54f7ff',
      preview: 283,
      fog: 0x97efff,
      menu: {
        distance: 279,
        altitude: 8,
        sky: '#7adcf2',
        disc: '#ffb86c',
        play: '#125780',
        near: '#103759',
        rush: '#b83628',
      },
    },
    {
      name: 'Kawah Bara',
      info: 'Pacu sayap di atas lava bersama naga api.',
      tint: '#ff9953',
      preview: 224,
      fog: 0xf16a51,
      menu: {
        distance: 236,
        altitude: 10,
        sky: '#fa9982',
        disc: '#ffed8a',
        play: '#593754',
        near: '#302644',
        rush: '#9e2a32',
      },
    },
  ];
  const skins = [
    ['Langit', 0],
    ['Senja', 80],
    ['Anggrek', 260],
    ['Zamrud', 650],
    ['Salju', 1400],
    ['Gerhana', 2900],
    ['Surya', 4800, 3 * 3600],
  ];
  const ringset = [
    { name: 'Boost', color: '#ffda26', rim: 0xff9000, light: 0xfffc9e, speed: 50, duration: 1.55, coins: 1 },
    { name: 'Turbo', color: '#21e7ff', rim: 0x0365ff, light: 0xb6ffff, speed: 61, duration: 1.4, coins: 1 },
    { name: 'Bonus', color: '#f982ff', rim: 0x9a13f4, light: 0xffd9ff, speed: 45, duration: 1.35, coins: 4 },
    {
      name: 'Perisai',
      color: '#55ff98',
      rim: 0x02ad65,
      light: 0xdfffc1,
      speed: 47,
      duration: 1.45,
      coins: 1,
    },
  ];
  const safeId = (arr, id) => (Number.isInteger(id) && id >= 0 && id < arr.length ? id : 0);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const decay = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
  function river(s) {
    return 19 * Math.sin(s * 0.012) - 7 * Math.sin(s * 0.0235) + 24 * Math.sin(s * 0.005 - 1);
  }
  const waypoints = [
    [55, 0, 6],
    [144, 4.8, 7],
    [232, 6.6, 10],
    [316, 0, 9.4],
    [405, -6, 6.5],
    [486, -3, 4],
    [573, 4.4, 5],
    [653, 7.2, 9.1],
    [740, 0, 10.6],
    [828, -6.6, 8],
    [909, -3.4, 4.2],
    [991, 4.8, 7.4],
    [1076, 3, 10.6],
    [1164, -5.5, 9],
    [1246, -7.5, 4.5],
    [1337, -0.5, 6],
    [1415, 6.5, 9.8],
    [1495, 5.5, 4],
    [1577, -2.4, 5.4],
    [1660, -7, 10.4],
    [1742, 1, 8],
    [1828, 7.4, 5],
    [1912, 1.3, 4],
    [1996, -6.8, 7.4],
    [2084, -2, 10.6],
    [2170, 6.5, 7.5],
    [2256, 3.6, 4.5],
    [2334, 0, 7],
  ];
  // Only the opening gate spans every starting lane. Distances are measured
  // from the bird's centre, so a wing tip grazing the rim never costs a boost.
  function course(map) {
    const order = [0, 1, 2, 3, 0, 1, 0, 2, 3, 1, 0, 1, 2, 0, 3, 1, 0, 2, 1, 3, 0, 1, 2, 0, 3, 1, 2, 1];
    const rings = waypoints.map(([s, x, y], i) => {
      if (i === 0) return { s, x, y, type: 0, r: radius };
      if (map === 1) {
        x = -x * 0.85 + Math.sin(i * 1.7) * 2.6;
        y = 14 - y + Math.sin(i * 1.4);
      } else if (map === 2) {
        x = 7.5 * Math.sin(i * 1.19 + 0.5);
        y = 7 + 3.9 * Math.cos(i * 1.64);
      } else {
        x = x * 1.07 + Math.sin(i * 2.4) * 1.2;
        y += Math.cos(i * 2) * 0.72;
      }
      const type = order[i];
      return {
        s,
        x: clamp(x, -8.1, 8.1),
        y: clamp(y, 3, 11),
        type,
        r: (i < 6 ? 2.42 : i < 16 ? 2.13 : 1.88) - (type === 2 ? 0.22 : 0),
      };
    });
    const obstacles = [];
    for (const i of [1, 3, 5, 6, 8, 9, 11, 13, 14, 16, 17, 19, 20, 22, 23, 24, 26]) {
      const a = rings[i],
        b = rings[i + 1],
        mid = mix(a.s, b.s, 0.5);
      const x = clamp(mix(a.x, b.x, 0.5) + Math.sin(i * 2.3 + map) * 2.35, -7.8, 7.8);
      const y = clamp(mix(a.y, b.y, 0.5) + Math.cos(i * 0.86 + map) * 1.6, 3, 11);
      const r = i < 9 ? 1.65 : 1.95;
      obstacles.push({ s: mid, x, y, r });
      if (i === 11 || i === 17 || i === 22 || i === 26)
        obstacles.push({ s: mid, x: x + (x > 0 ? -5.6 : 5.6), y: clamp(13 - y, 3, 10), r });
    }
    return { rings, obstacles };
  }
  const courses = maps.map((_, i) => course(i)),
    rings = courses[0].rings;
  function analog(x, y) {
    const n = Math.hypot(x, y),
      dead = 0.1;
    if (n <= dead) return [0, 0];
    const k = Math.pow((Math.min(1, n) - dead) / (1 - dead), 1.18) / n;
    return [x * k, y * k];
  }
  // Each rival follows a smooth, reproducible line through a different set of rings.
  function pilot(id, lane, level, rings, skin) {
    const route = [{ s: 0, x: lane, y: 6 + id * 0.65 }];
    rings.forEach(({ s, x, y }, i) => {
      const hit = (i * 7 + 3 * id + Math.floor(i / 6) * 3) % 11 < level;
      const sign = x > 0 ? -1 : 1;
      route.push({
        s,
        x: hit ? x + (id - 2) * 1.1 : x + sign * (4.5 + id),
        y: hit ? y + (id === 2 ? 1.28 : -0.85) : clamp(y + Math.sin(i + id) * 3, 3, 11),
      });
    });
    route.push({ s: length, x: lane, y: 7 + id });
    return {
      id,
      skin,
      slow: 0,
      hazard: 0,
      route,
      x: lane,
      y: route[0].y,
      s: 0,
      vx: 0,
      vy: 0,
      speed: 0,
      boost: 0,
      next: 0,
      time: null,
    };
  }
  class Race {
    constructor(slot = null, map = 0, skin = 0) {
      this.map = safeId(maps, map);
      this.rings = courses[this.map].rings;
      this.obstacles = courses[this.map].obstacles;
      this.coins = 0;
      this.dashes = 0;
      this.crashes = 0;
      this.online = slot !== null;
      this.player = {
        id: 0,
        energy: 0,
        skin: safeId(skins, skin),
        slow: 0,
        hazard: 0,
        x: 0,
        y: 6,
        s: 0,
        vx: 0,
        vy: 0,
        speed: 0,
        boost: 0,
        next: 0,
        time: null,
      };
      if (this.online)
        Object.assign(this.player, { id: slot, x: [-2, 2, -1.7, 1.7][slot], y: slot < 2 ? 5.3 : 8 });
      this.rivals = this.online
        ? []
        : [1, 2, 3].map((id) =>
            pilot(
              id,
              [0, -6.6, 5.8, -3.4][id],
              [0, 6, 7, 4][id],
              this.rings,
              (this.player.skin + id) % skins.length,
            ),
          );
      this.elapsed = 0;
      this.hits = 0;
      this.chain = 0;
      this.peak = 0;
    }
    get energy() {
      return this.player.energy;
    }
    set energy(value) {
      this.player.energy = value;
    }
    get position() {
      const p = this.player;
      return (
        1 +
        this.rivals.filter((r) => {
          if (r.left && r.time === null) return false;
          if (r.time !== null)
            return p.time === null || r.time < p.time || (r.time === p.time && r.id < p.id);
          return r.s > p.s;
        }).length
      );
    }
    step(dt, steerX, steerY, onGate, activate = false, command = 0) {
      if (this.player.time !== null) return;
      const p = this.player;
      if (command && this.arena) this.arena.use(p, command, steerX);
      if (activate && !p.skill?.sealed && this.energy === energyCost && p.slow <= 0 && !p.dash) {
        this.energy = 0;
        this.dashes++;
        p.dash = 1.95;
        onGate?.(true, null, 'dash');
      }
      // Use smaller steps for long frames so the last few metres and ring crossings stay precise.
      const n = Math.ceil(dt * 100);
      for (let k = 0; k < n && p.time === null; k++) {
        const h = dt / n;
        p.vx = decay(p.vx, steerX * 13.8, steerX ? 10 : 15, h);
        p.vy = decay(p.vy, steerY * (steerY > 0 && p.skill?.heavy ? 4.5 : 10), steerY ? 10 : 15, h);
        p.x = clamp(p.x + p.vx * h, -9.3, 9.3);
        p.y = clamp(p.y + p.vy * h, 2, 12);
        if (Math.abs(p.x) >= 9.3) p.vx = 0;
        if (p.y === 12 || p.y === 2) p.vy = 0;
        this.arena?.tick(p, h, steerX, steerY);
        this.move(p, h, cruise, onGate);
        if (!this.online)
          for (const r of this.rivals) {
            if (r.time !== null) continue;
            let a = r.route[r.next],
              b = r.route[r.next + 1];
            let t = clamp((r.s - a.s) / (b.s - a.s), 0, 1);
            t = t * t * (3 - 2 * t);
            const x = mix(a.x, b.x, t),
              y = mix(a.y, b.y, t);
            if (this.arena) {
              this.arena.steerBot(r, x, y, h);
              this.arena.tick(r, h, 0, 0);
            } else {
              r.vx = (x - r.x) / h;
              r.vy = (y - r.y) / h;
              r.x = x;
              r.y = y;
            }
            const base = 32.1 - r.id * 0.36 + 1.4 * Math.sin(r.s * 0.011 + r.id * 2) + (r.s < 50 ? 2.5 : 0);
            const trainer = this.arena?.practice;
            const lagging = trainer >= 26 && trainer <= 28 && r.id === 3;
            this.move(r, h, lagging && r.s < 180 ? 13 : base);
          }
        this.elapsed = p.time ?? this.elapsed + h;
      }
    }
    move(p, h, base, onGate) {
      const old = p.s;
      p.boost = Math.max(0, p.boost - h);
      p.dash = Math.max(0, (p.dash || 0) - h);
      p.slow = Math.max(0, p.slow - h);
      const skill = p.skill;
      let target = p.slow > 0 ? 13 : p.dash > 0 ? (p.boost ? 72 : 64) : p.boost > 0 ? p.topSpeed : base;
      if (skill && !p.slow) {
        if (skill.speedTime) target = Math.max(target, skill.speed);
        if (skill.headwind) target *= 0.76;
      }
      p.speed = decay(
        p.speed,
        target,
        p.boost + p.dash > 0 || skill?.speedTime ? 10 : p.speed < base ? 2.8 : 4.8,
        h,
      );
      p.s += p.speed * h;
      while (p.hazard < this.obstacles.length && p.s >= this.obstacles[p.hazard].s) {
        const hazard = this.obstacles[p.hazard++];
        if (skill?.phase || Math.hypot(hazard.x - p.x, hazard.y - p.y) > hazard.r) continue;
        const blocked = !!p.shield;
        p.shield = false;
        if (!blocked) {
          p.boost = 0;
          const recover = skill?.recover > 0;
          if (skill) {
            skill.speedTime = 0;
            if (recover) {
              skill.recover = 0;
              skill.roll = 0.5;
            }
          }
          p.slow = recover ? 0.25 : 1.35;
          p.dash = 0;
          p.speed = 14;
          if (p === this.player) {
            if (!recover) this.chain = 0;
            this.crashes++;
          }
        }
        if (p === this.player) onGate?.(false, hazard, blocked ? 'blocked' : 'crash');
      }
      const gate = this.rings[p.next];
      if (gate && p.s >= gate.s) {
        p.next++;
        const dist = Math.hypot(gate.x - p.x, gate.y - p.y);
        const hit = !skill?.phase && dist <= gate.r * (skill?.bloom ? 1.4 : 1);
        if (hit) {
          const kind = ringset[gate.type];
          p.lastHit = p.next - 1;
          p.boost = p.duration = kind.duration;
          p.type = gate.type;
          if (gate.type === 3) p.shield = true;
          p.topSpeed = kind.speed + (p.next === 1 ? 0 : 4 * Math.max(0, 1 - dist / gate.r));
        }
        this.arena?.gate(p, hit, dist, gate);
        if (p === this.player) {
          if (hit) {
            this.hits++;
            this.coins += ringset[gate.type].coins;
            if (!this.arena) this.energy = Math.min(energyCost, this.energy + 1);
          }
          this.chain = hit ? this.chain + 1 : 0;
          this.peak = Math.max(this.peak, this.chain);
          onGate?.(hit, gate);
        }
      }
      if (p.s >= length) {
        p.time = this.elapsed + (h * (length - old)) / (p.s - old);
        p.s = length;
        if (p.skill) p.skill.fields.length = 0;
      }
    }
  }
  window.SkyRush = {
    Race,
    river,
    rings,
    clamp,
    mix,
    decay,
    length,
    radius,
    energyCost,
    ringset,
    maps,
    skins,
    safeId,
    courses,
    analog,
  };
})();
