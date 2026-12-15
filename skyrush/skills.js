// Numbering follows the skill book. Zero represents an empty slot.
(() => {
  'use strict';
  const S = window.SkyRush;
  const book = [
    null,
    ['Pacu Alap-alap', 'Falcon Run', 'Laju minimal 48 m/s selama 2,4 dtk.', 'Cruise at 48 m/s for 2.4s.'],
    [
      'Bayang Angin',
      'Slipstream',
      'Buntuti lawan 8–45 m di depan selama 0,8 dtk.',
      'Follow a rival 8–45 m ahead for 0.8s.',
    ],
    [
      'Tukar Ketinggian',
      'Dive Drive',
      'Turun 4 m dalam 1 dtk untuk melesat.',
      'Dive 4 m in 1s to accelerate.',
    ],
    [
      'Sayap Lipat',
      'Wing Flick',
      'Geser 4,5 m mengikuti arah kemudi.',
      'Flick 4.5 m in the steering direction.',
    ],
    ['Lenting Awan', 'Cloud Vault', 'Naik 4 m dalam satu kepakan.', 'Vault 4 m upward.'],
    [
      'Tiga Ketukan',
      'Triple Beat',
      'Ketuk tiga kali dalam 5 dtk untuk melesat.',
      'Tap three times in 5s for bursts.',
    ],
    [
      'Mata Elang',
      'Eagle Eye',
      'Lihat rute tiga cincin dan risiko tabrakan.',
      'See three gates and collision risks.',
    ],
    [
      'Lingkar Mekar',
      'Bloom Ring',
      'Dua cincin berikutnya 40% lebih lebar.',
      'Widen the next two rings by 40%.',
    ],
    ['Tarik Pusat', 'Centre Pull', 'Tarik ke pusat cincin hingga 2 m.', 'Pull up to 2 m toward the centre.'],
    ['Isi Cadangan', 'Reserve Charge', 'Tambah 2 energi saat meter 0–3.', 'Gain 2 charges at 0–3 energy.'],
    ['Sambung Arus', 'Tailwind Relay', 'Perpanjang laju cincin 0,85 dtk.', 'Extend ring speed by 0.85s.'],
    [
      'Tepat Sasaran',
      'Bullseye',
      'Bidik pusat dua cincin beruntun untuk melesat.',
      'Centre two rings in a row for a burst.',
    ],
    ['Selubung Embun', 'Dew Veil', 'Tahan satu serangan dalam 4 dtk.', 'Block one attack within 4s.'],
    ['Sayap Cermin', 'Mirror Wing', 'Pantulkan kuncian dalam 0,9 dtk.', 'Reflect a lock within 0.9s.'],
    ['Ganti Bulu', 'Moult', 'Bersihkan gangguan yang sedang aktif.', 'Clear active debuffs.'],
    [
      'Terbang Kabut',
      'Mist Phase',
      'Tembus rintangan dan lewatkan cincin 1,15 dtk.',
      'Phase through hazards and skip rings for 1.15s.',
    ],
    [
      'Pijakan Kedua',
      'Bounce Back',
      'Pulih dalam 0,25 dtk dan jaga kombo.',
      'Recover in 0.25s and keep your combo.',
    ],
    [
      'Putus Jejak',
      'Break Lock',
      'Putus kuncian dan cegah selama 2,8 dtk.',
      'Break locks and evade targeting for 2.8s.',
    ],
    ['Angin Balik', 'Headwind', 'Kurangi laju lawan 24% selama 1,35 dtk.', 'Slow a rival by 24% for 1.35s.'],
    [
      'Sentak Samping',
      'Crosswind',
      'Dorong lawan ke samping sejauh 2,5 m.',
      'Push a rival sideways by 2.5 m.',
    ],
    [
      'Bulu Berat',
      'Heavy Feathers',
      'Kurangi daya naik 55% selama 2,2 dtk.',
      'Reduce climbing by 55% for 2.2s.',
    ],
    [
      'Segel Petir',
      'Static Lock',
      'Kunci boost penuh lawan selama 1,8 dtk.',
      'Seal a fully charged boost for 1.8s.',
    ],
    [
      'Curi Percik',
      'Spark Siphon',
      'Jaga jarak samping dan tinggi di bawah 5 m selama 1,2 dtk.',
      'Stay within 5 m laterally and vertically for 1.2s.',
    ],
    ['Pusaran Kembar', 'Twin Vortex', 'Dorong lawan dalam radius 7 m.', 'Repel rivals within 7 m.'],
    [
      'Kawanan Palsu',
      'False Flock',
      'Dua tiruan memancing kuncian selama 3,5 dtk.',
      'Two decoys draw locks for 3.5s.',
    ],
    [
      'Cincin Fatamorgana',
      'Mirage Ring',
      'Pasang cincin palsu di dekat cincin terakhir.',
      'Place a decoy beside the last ring.',
    ],
    [
      'Sarang Angin',
      'Wind Nest',
      'Tinggalkan pusaran penarik untuk satu pengejar.',
      'Leave a vortex that pulls one pursuer.',
    ],
    [
      'Tirai Hujan',
      'Rain Curtain',
      'Hilangkan bonus ketepatan satu cincin lawan.',
      'Deny the next precision bonus.',
    ],
    [
      'Tanda Badai',
      'Storm Mark',
      'Prediksi jalur target dan hapus dorongan cincin.',
      'Cancel a ring boost on the predicted path.',
    ],
    [
      'Gema Rival',
      'Echo Flight',
      'Salin laju cincin lawan selama 1 dtk.',
      "Copy a rival's ring speed for 1s.",
    ],
  ];
  const feathers = [170, 535, 900, 1265, 1630, 1995];
  const weights = [
    [15, 20, 35, 0, 30],
    [20, 20, 20, 25, 15],
    [25, 25, 15, 25, 10],
    [35, 30, 10, 20, 5],
  ];
  const ranges = { 19: 100, 20: 75, 21: 90, 22: 110, 23: 60, 29: 120, 30: 85 };
  const group = (id) => Math.floor((id - 1) / 6);
  const harmful = (id) => id >= 19 && id <= 29 && id !== 25;
  const targeted = (id) => Object.hasOwn(ranges, id);
  const colors = ['#ffc54a', '#4cf7a1', '#66dfff', '#ff665c', '#d3a1ff'];
  const name = (id) => (book[id] ? S.both(book[id][0], book[id][1]) : '');
  const hint = (id) => (book[id] ? S.both(book[id][2], book[id][3]) : '');
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.s - b.s);
  const live = (p) => p && !p.left && p.time == null;
  const bad = ['headwind', 'heavy', 'sealed', 'rain', 'shove'];
  const debuffed = (k) => bad.some((key) => k[key] > 0);
  const timers = [
    ...bad,
    'immune',
    'speedTime',
    'ward',
    'mirror',
    'phase',
    'recover',
    'stealth',
    'copies',
    'dive',
    'draft',
    'extend',
    'beats',
    'cool',
    'pulse',
    'echo',
    'flash',
    'roll',
    'feedback',
    'spin',
    'move',
    'confirmed',
  ];
  const clamp = S.clamp;
  function init() {
    return { slot: 0, checkpoint: 0, previous: 0, locks: [], fields: [], serial: 0 };
  }
  function signal(p, id, event, source = -1) {
    const k = p.skill;
    k.serial++;
    k.event = event;
    k.effect = id;
    k.origin = source;
    k.flash = 0.83;
  }
  function thrust(p, id, speed, time) {
    const k = p.skill;
    k.speedTime = time;
    k.speed = speed;
    k.thrust = id;
    signal(p, id, 'burst');
  }
  function clear(k) {
    for (const key of bad) k[key] = 0;
  }
  function readyTarget(q, id, p) {
    if (!live(q) || q === p || q.skill.stealth || q.s <= p.s || q.s - p.s > ranges[id]) return false;
    if (id !== 30 && (q.skill.immune || q.s >= 2300)) return false;
    if (id === 22 && q.energy < 5) return false;
    if (id === 23 && (!q.energy || p.energy >= 5 || Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) > 5))
      return false;
    return true;
  }
  function mirage(p, race) {
    const ring = race.rings[p.next - 1];
    if (!ring || p.s - ring.s > 72) return;
    for (const dir of [ring.x > 0 ? -1 : 1, ring.x > 0 ? 1 : -1]) {
      const x = ring.x + dir * (ring.r * 2 + 0.95);
      if (
        Math.abs(x) <= 8.5 &&
        !race.obstacles.some((o) => Math.abs(o.s - ring.s) < 15 && Math.hypot(o.x - x, o.y - ring.y) < 5)
      )
        return { x, y: ring.y, s: ring.s, r: ring.r, type: ring.type };
    }
  }
  class Arena {
    constructor(races, authority = true, practice = 0) {
      this.authority = authority;
      this.practice = practice;
      this.pilots = [];
      this.race = races[0];
      for (const r of races) {
        r.arena = this;
        this.pilots.push(r.player);
        if (!r.online) this.pilots.push(...r.rivals);
      }
      for (const p of this.pilots) {
        p.skill = init();
        p.energy = 0;
        if (p.route) p.name = ['', 'Kiko', 'Bayu', 'Nara'][p.id];
      }
      if (practice) this.give(this.race.player, practice, true);
    }
    byId(id) {
      return this.pilots.find((p) => p.id === id);
    }
    target(p, id) {
      let best;
      for (const q of this.pilots) if (readyTarget(q, id, p) && (!best || q.s < best.s)) best = q;
      return best;
    }
    can(p, id) {
      const k = p.skill;
      if (!id || !live(p) || k.spin || k.cool || (harmful(id) && p.s >= 2220)) return false;
      if (targeted(id)) return !!this.target(p, id);
      switch (id) {
        case 2:
          return this.pilots.some((q) => live(q) && q.s > p.s && q.s - p.s < 90);
        case 3:
          return p.y >= 6;
        case 5:
          return p.y <= 10;
        case 7:
        case 8:
        case 9:
          return p.next < this.race.rings.length;
        case 10:
          return p.energy <= 3;
        case 12:
          return p.next + 1 < this.race.rings.length;
        case 15:
          return debuffed(k) || k.locks.length > 0;
        case 26: {
          const fake = mirage(p, this.race);
          return fake && this.pilots.some((q) => live(q) && fake.s - q.s >= 50 && fake.s - q.s < 225);
        }
        case 27:
        case 28:
          return this.pilots.some((q) => live(q) && q.s < p.s && q.s > p.s - 300);
        default:
          return true;
      }
    }
    draw(p) {
      const k = p.skill;
      if (this.practice && p === this.race.player) return this.practice;
      const place = this.pilots.filter((q) => !q.left && q.s > p.s).length;
      const pools = weights[place].map(() => []);
      for (let id = 1; id <= 30; id++) {
        if (id === k.previous) continue;
        if (id === 15) {
          if (!this.pilots.some((q) => live(q) && q.s < p.s && p.s - q.s < 125)) continue;
        } else if (!this.can(p, id)) continue;
        // Do not spend a draw on a reactive skill in a field with no pursuers.
        if (
          [13, 14, 18, 25].includes(id) &&
          !this.pilots.some((q) => live(q) && q.s < p.s && p.s - q.s < 150)
        )
          continue;
        if (id === 24 && !this.pilots.some((q) => q !== p && live(q) && distance(q, p) < 17)) continue;
        pools[group(id)].push(id);
      }
      const odds = weights[place].map((v, i) => (pools[i].length ? v : 0));
      let roll = Math.random() * odds.reduce((a, b) => a + b, 0);
      for (let i = 0; i < 5; i++)
        if ((roll -= odds[i]) < 0) return pools[i][Math.floor(Math.random() * pools[i].length)];
      return k.previous === 1 ? 4 : 1;
    }
    give(p, id, instant = false) {
      const k = p.skill;
      k.slot = k.previous = id;
      k.spin = instant ? 0 : 0.6;
      k.holdTime = 0;
      k.drill = 0;
      signal(p, id, 'get');
    }
    use(p, command, axis) {
      const k = p.skill,
        id = k.slot;
      if (!id || !command) return;
      if (command === 2) {
        k.slot = k.beats = k.spin = 0;
        signal(p, id, 'drop');
        return;
      }
      if (!this.can(p, id)) {
        k.feedback = 0.75;
        return;
      }
      k.slot = 0;
      k.feedback = 0;
      signal(p, id, 'use');
      const q = targeted(id) && this.target(p, id);
      if (q) {
        if (q.skill.copies) {
          if (this.authority) {
            q.skill.copies = 0;
            signal(q, 25, 'block');
          }
          return;
        }
        if (id === 30) {
          k.echo = 4;
          k.link = q.id;
          return;
        }
        if (!this.authority) return;
        const delay = id === 22 ? 1 : id === 23 || id === 29 ? 1.2 : 0.9;
        q.skill.locks.push({ id, from: p.id, left: delay, delay, x: q.x, y: q.y, dir: q.x > 0 ? -1 : 1 });
        if (id === 29)
          k.fields.push({
            id,
            x: clamp(q.x + q.vx * 0.42, -8, 8),
            y: clamp(q.y + q.vy * 0.42, 2, 12),
            s: q.s + q.speed * delay,
            to: q.id,
            life: 3.2,
            arm: 0.8,
          });
        return;
      }
      switch (id) {
        case 1:
          thrust(p, id, 48, 2.4);
          break;
        case 2:
          k.draft = 4;
          k.trail = 0;
          break;
        case 3:
          k.dive = 2.5;
          k.high = p.y;
          k.highAge = 0;
          break;
        case 4:
        case 5: {
          const ring = this.race.rings[p.next];
          const dir = Math.sign(axis) || Math.sign((ring?.x || 0) - p.x) || 1;
          k.move = k.span = id === 4 ? 0.22 : 0.32;
          k.dx = id === 4 ? 4.5 * dir : 0;
          k.dy = id === 5 ? 4 : 0;
          break;
        }
        case 6:
          if (!k.beats) {
            k.beats = 5;
            k.taps = 3;
          }
          if (--k.taps > 0) k.slot = 6;
          else k.beats = 0;
          k.cool = 0.65;
          thrust(p, id, 53, 0.55);
          break;
        case 7:
          k.route = 3;
          break;
        case 8:
          k.bloom = 2;
          break;
        case 9:
          k.pull = 2;
          break;
        case 10:
          p.energy += 2;
          break;
        case 11:
          if (p.boost) p.boost = p.duration = p.boost + 0.85;
          else k.extend = 3;
          break;
        case 12:
          k.precision = 2;
          break;
        case 13:
          k.ward = 4;
          break;
        case 14:
          k.mirror = 0.9;
          break;
        case 15:
          clear(k);
          k.locks = [];
          this.breakLinks(p);
          break;
        case 16:
          k.phase = 1.15;
          break;
        case 17:
          k.recover = 5;
          break;
        case 18:
          k.stealth = 2.8;
          k.locks = [];
          this.breakLinks(p);
          break;
        case 24:
          k.pulse = 0.8;
          break;
        case 25:
          k.copies = 3.5;
          break;
        case 26:
        case 27:
        case 28:
          k.fields.push({
            id,
            ...(id === 26 ? mirage(p, this.race) : { x: p.x, y: p.y, s: p.s }),
            life: id === 28 ? 4 : 5,
            arm: id === 26 ? 0 : 0.9,
          });
          break;
      }
    }
    breakLinks(p) {
      for (const q of this.pilots) {
        if (q.skill.link === p.id) q.skill.echo = 0;
        q.skill.fields = q.skill.fields.filter((a) => a.to !== p.id);
      }
    }
    hit(p, source, id, scale = 1, location = source) {
      const k = p.skill;
      if (!live(p) || p.s >= 2300 || k.immune) return;
      if (
        k.mirror &&
        targeted(id) &&
        scale === 1 &&
        live(source) &&
        source.s < 2300 &&
        !source.skill.stealth
      ) {
        k.mirror = 0;
        signal(p, 14, 'block');
        source.skill.locks.push({
          from: p.id,
          id,
          left: 0.8,
          delay: 0.8,
          x: source.x,
          y: source.y,
          dir: source.x > 0 ? -1 : 1,
          reflected: true,
        });
        return;
      }
      if (k.ward) {
        k.ward = 0;
        signal(p, 13, 'block');
        return;
      }
      let duration = 0;
      switch (id) {
        case 19:
          duration = k.headwind = 1.35 * scale;
          break;
        case 20:
        case 24:
        case 27: {
          let dx,
            dy = 0;
          if (id === 20) dx = location.dir * 2.5 * scale;
          else {
            const gap = Math.hypot(p.x - location.x, p.y - location.y);
            const amount = id === 27 ? -Math.min(2, gap) : 2;
            dx = gap ? ((p.x - location.x) * amount) / gap : amount;
            dy = gap ? ((p.y - location.y) * amount) / gap : 0;
          }
          duration = k.shove = k.shoveSpan = (id === 27 ? 0.5 : 0.45) * scale;
          k.pushX = dx;
          k.pushY = dy;
          break;
        }
        case 21:
          duration = k.heavy = 2.2 * scale;
          break;
        case 22:
          if (p.energy < 5) return;
          duration = k.sealed = 1.8 * scale;
          break;
        case 23:
          if (!p.energy || source.energy >= 5) return;
          p.energy--;
          source.energy++;
          signal(source, id, 'burst');
          break;
        case 28:
          duration = k.rain = 2.5;
          break;
        case 29:
          if (scale === 1) p.boost = 0;
          else p.boost *= 0.5;
          break;
      }
      k.immune = duration + 1.5;
      signal(p, id, 'hit', source.id);
      source.skill.confirmed = 1.2;
      source.skill.struck = p.id;
      source.skill.sent = id;
    }
    threats(p, dt) {
      const k = p.skill;
      for (let i = k.locks.length - 1; i >= 0; i--) {
        const lock = k.locks[i],
          src = this.byId(lock.from);
        const escaped =
          !live(src) ||
          k.stealth ||
          (lock.id === 23 && !lock.reflected
            ? Math.max(Math.abs(src.x - p.x), Math.abs(src.y - p.y)) > 5
            : Math.hypot(lock.x - p.x, lock.y - p.y) > 3 && lock.id !== 29);
        lock.left -= dt;
        if (!escaped && lock.left > 0) continue;
        k.locks.splice(i, 1);
        if (!escaped && this.authority && (lock.id !== 29 || lock.reflected))
          this.hit(p, src, lock.id, lock.reflected ? 0.5 : 1, lock);
      }
      for (let i = k.fields.length - 1; i >= 0; i--) {
        const field = k.fields[i];
        field.life -= dt;
        field.arm = Math.max(0, field.arm - dt);
        if (field.life <= 0) k.fields.splice(i, 1);
      }
      if (!this.authority) return;
      for (const src of this.pilots) {
        if (src === p || src.left) continue;
        for (const field of src.skill.fields) {
          if (field.life <= 0 || field.arm || field.id === 26 || (k.phase && field.id !== 29)) continue;
          const gap = p.s - field.s;
          if (field.id === 29) {
            if (field.to === p.id && distance(field, p) <= 2.5) {
              field.life = 0;
              this.hit(p, src, 29);
            }
          } else if (Math.abs(gap) < 0.8) {
            if (field.id === 27 && Math.hypot(field.x - p.x, field.y - p.y) <= 2) {
              this.hit(p, src, 27, 1, field);
              field.life = 0;
            }
            if (
              field.id === 28 &&
              Math.abs(field.x - p.x) <= 3.5 &&
              Math.abs(field.y - p.y) <= 2 &&
              !(field.passed & (1 << p.id))
            ) {
              field.passed = (field.passed || 0) | (1 << p.id);
              this.hit(p, src, 28);
            }
          }
        }
      }
    }
    tick(p, dt, steerX, steerY) {
      const k = p.skill,
        ring = this.race.rings[p.next];
      const pulse = k.pulse;
      if (this.practice && p === this.race.player) this.coach(p, dt);
      if (p.s >= 2300 && (k.immune || k.locks.length)) {
        clear(k);
        k.locks.length = 0;
        k.immune = 0;
      }
      if (k.move) {
        const a = 1 - k.move / k.span,
          b = Math.min(1, a + dt / k.span);
        const step = (Math.cos(Math.PI * a) - Math.cos(Math.PI * b)) * 0.5;
        p.x += step * k.dx;
        p.y += step * k.dy;
      }
      if (k.shove) {
        const step = Math.min(dt, k.shove) / k.shoveSpan;
        p.x += step * k.pushX;
        p.y += step * k.pushY;
      }
      if (k.pull && ring && ring.s - p.s <= 24) {
        if (Math.hypot(steerX, steerY) > 0.85) k.pull = 0;
        else {
          const dx = ring.x - p.x,
            dy = ring.y - p.y,
            gap = Math.hypot(dx, dy);
          const delta = Math.min(gap, k.pull, dt * 7);
          if (gap > 0.001) {
            p.x += (dx * delta) / gap;
            p.y += (dy * delta) / gap;
            k.pull -= delta;
          }
        }
      }
      p.x = clamp(p.x, -9.3, 9.3);
      p.y = clamp(p.y, 2, 12);
      if (k.dive) {
        k.highAge += dt;
        if (p.y >= k.high || k.highAge > 1) {
          k.high = p.y;
          k.highAge = 0;
        }
        if (k.high - p.y >= 3.99) {
          thrust(p, 3, 60, 1.3);
          k.dive = 0;
        }
      }
      if (k.draft) {
        const lead = this.pilots.find(
          (q) => live(q) && q.s - p.s >= 8 && q.s - p.s <= 45 && Math.hypot(q.x - p.x, q.y - p.y) <= 3,
        );
        if (!lead || lead.id !== k.lead) k.trail = 0;
        if (lead) {
          k.lead = lead.id;
          k.trail += dt;
        }
        if (k.trail >= 0.8) {
          thrust(p, 2, 58, 1.4);
          k.draft = 0;
        }
      }
      if (k.echo) {
        const q = this.byId(k.link);
        if (!live(q) || Math.abs(q.s - p.s) > 85 || q.skill.stealth) k.echo = 0;
      }
      if (k.beats && k.beats <= dt) k.slot = 0;
      for (const key of timers) if (k[key] > 0) k[key] = Math.max(0, k[key] - dt);
      if (pulse && !k.pulse && this.authority) {
        for (const q of this.pilots) if (q !== p && distance(q, p) <= 7) this.hit(q, p, 24);
      }
      this.threats(p, dt);
      if (p.s >= feathers[k.checkpoint]) {
        k.checkpoint++;
        if (this.authority && !k.slot) this.give(p, this.draw(p));
      }
      if (p.route) this.bot(p, dt);
    }
    gate(p, hit, dist, g) {
      const k = p.skill;
      k.pull = 0;
      if (k.route) k.route--;
      if (k.bloom) k.bloom--;
      if (k.precision) {
        if (!hit || dist > g.r / 3) k.precision = 0;
        else if (--k.precision === 0) thrust(p, 12, 65, 1.25);
      }
      if (!hit) return;
      if (k.rain) {
        p.topSpeed = S.ringset[g.type].speed;
        k.rain = 0;
        k.immune = 1.5;
      }
      if (k.extend) {
        p.boost = p.duration += 0.85;
        k.extend = 0;
      }
      p.energy = Math.min(5, p.energy + 1);
      if (this.authority)
        for (const other of this.pilots) {
          const echo = other.skill;
          if (echo.echo && echo.link === p.id && Math.abs(p.s - other.s) <= 85) {
            echo.echo = 0;
            thrust(other, 30, S.ringset[g.type].speed, 1);
          }
        }
    }
    // Practice scripts set up a legal opening for contextual abilities.
    coach(p, dt) {
      const k = p.skill;
      if (k.spin || !k.slot) return;
      k.drill = (k.drill || 0) + dt;
      if ([13, 14, 15, 18].includes(k.slot) && k.drill >= 2.6 && !k.locks.length && !k.immune && !k.stealth) {
        const rival = this.pilots.find((q) => q !== p && live(q));
        if (rival) {
          k.locks.push({ id: 21, from: rival.id, delay: 1.45, left: 1.45, x: p.x, y: p.y });
          k.drill = 0;
        }
      }
    }
    bot(p, dt) {
      const k = p.skill,
        id = k.slot;
      if (this.practice === 22 && p.id === 1) {
        p.energy = 5;
        return;
      }
      if (this.practice === 23 && p.id === 1 && !p.energy) p.energy = 2;
      // Leave opponents a chance to react to a full meter.
      if (p.energy < 5) k.fullFor = 0;
      else {
        k.fullFor = (k.fullFor || 0) + dt;
        const threatened = k.locks.some((lock) => lock.id === 22) && p.id === 1;
        if (
          !p.slow &&
          !k.sealed &&
          !p.dash &&
          (threatened || (k.fullFor > 1.5 + p.id * 0.72 && p.boost < 0.2))
        ) {
          p.dash = 1.95;
          p.energy = 0;
          k.fullFor = 0;
        }
      }
      if (!id || k.spin) return;
      k.holdTime += dt;
      if (k.holdTime > 6) {
        this.use(p, 2);
        return;
      }
      if (k.holdTime < 0.42 || k.cool) return;
      if (id === 14 && !k.locks.some((a) => a.left < 0.55)) return;
      if (id === 18 && !k.locks.length) return;
      if (id === 24 && !this.pilots.some((q) => q !== p && live(q) && distance(q, p) < 8)) return;
      const hazard = this.race.obstacles[p.hazard];
      if (id === 16 && (!hazard || hazard.s - p.s > 27)) return;
      if (this.can(p, id)) this.use(p, 1, 0);
    }
    steerBot(p, x, y, dt) {
      const k = p.skill;
      if (k.dive) y = 2;
      if (k.draft) {
        const q = this.pilots.find((q) => q.s - p.s >= 8 && q.s - p.s <= 45 && live(q));
        if (q) {
          x = q.x;
          y = q.y;
        }
      }
      if (k.precision || k.route) {
        const g = this.race.rings[p.next];
        if (g) {
          x = g.x;
          y = g.y;
        }
      }
      if (k.locks.length && p.id === 1) x += p.x > 0 ? -4 : 4;
      for (const q of this.pilots)
        if (q !== p)
          for (const f of q.skill.fields) {
            if (f.id === 26 && p.id !== 1 && f.s > p.s && f.s - p.s < 46) {
              x = f.x;
              y = f.y;
            }
          }
      p.vx = clamp((x - p.x) * 11, -13.8, 13.8);
      p.vy = clamp((y - p.y) * 11, -10, k.heavy ? 4.5 : 10);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  Object.assign(S, { Arena, skills: { book, colors, name, hint, group, targeted, harmful, feathers } });
})();
