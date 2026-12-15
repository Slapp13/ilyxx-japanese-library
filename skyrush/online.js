/* Public matchmaking and private WebRTC rooms. The host replays steering at 60 Hz and publishes positions
   and finish times. Guests also simulate their own bird for immediate feedback. */
(() => {
  'use strict';
  const S = window.SkyRush,
    now = () => performance.now();
  const prefix = 'ilyxx-skyrush-4-',
    alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const token = (n) =>
    Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => alphabet[v % alphabet.length]).join('');
  const nameOf = (name) =>
    String(name || '')
      .trim()
      .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '')
      .slice(0, 24) || 'Pemain';
  const validId = (n) => Number.isInteger(n) && n >= 0 && n < 4;
  const rate = 60;
  function send(c, data) {
    if (c?.open)
      try {
        c.send(data);
      } catch {
        c.close();
      }
  }
  // Keep the simulation authoritative. Only the birds used for drawing follow this timeline.
  // Each snapshot is timestamped by the simulation tick, never by its network arrival time.
  class RemoteFlight {
    constructor(player) {
      this.history = [{ ...player, at: 0 }];
      this.delay = 0.12;
      this.lag = 0.045;
      this.jitter = 0.01;
      this.cursor = 0;
    }
    add(player, tick, age) {
      const at = tick / rate;
      const frames = this.history;
      if (at <= frames[frames.length - 1].at) return;
      const offset = S.clamp(age - at, 0, 0.38);
      this.jitter = S.mix(this.jitter, Math.abs(offset - this.lag), 0.16);
      this.lag = S.mix(this.lag, offset, 0.12);
      const { x, y, s, vx, vy, speed, boost, dash } = player;
      frames.push({ at, x, y, s, vx, vy, speed, boost: Math.max(boost, dash || 0) });
      if (frames.length > 16) frames.shift();
    }
    draw(out, p, age, dt) {
      const frames = this.history;
      const latest = frames[frames.length - 1];
      const desired = S.clamp(this.lag + 2 * this.jitter + 0.062, 0.085, 0.29);
      this.delay = S.decay(this.delay, desired, 2.8, dt);
      const t = (this.cursor = Math.max(this.cursor, age - this.delay));
      while (frames.length > 2 && frames[1].at <= t) frames.shift();
      const a = frames[0],
        b = frames[1] || a;
      const span = b.at - a.at;
      const k = span ? S.clamp((t - a.at) / span, 0, 1) : 1;
      const extra = S.clamp(t - b.at, 0, 0.095);
      // Hermite interpolation keeps the direction continuous across steering packets.
      const weight = k * k * (3 - 2 * k);
      const h0 = k * (1 - k) * (1 - k) * Math.min(span, 0.12);
      const h1 = -k * k * (1 - k) * Math.min(span, 0.12) + extra;
      const x = S.mix(a.x, b.x, weight) + a.vx * h0 + b.vx * h1;
      const y = S.mix(a.y, b.y, weight) + a.vy * h0 + b.vy * h1;
      out.x = S.decay(out.x, S.clamp(x, -9.3, 9.3), 37, dt);
      out.y = S.decay(out.y, S.clamp(y, 2, 12), 37, dt);
      out.vx = S.decay(out.vx, S.mix(a.vx, b.vx, k), 23, dt);
      out.vy = S.decay(out.vy, S.mix(a.vy, b.vy, k), 23, dt);
      out.boost = (k < 0.5 ? a : b).boost;
      out.speed = S.decay(out.speed, latest.speed, 24, dt);
      // Project forward to the local tick so two birds at equal speed stay side by side.
      // Stop predicting during long stalls and blend back as data resumes.
      const gap = age - latest.at;
      const target = latest.s + latest.speed * S.clamp(gap, 0, 0.28);
      const advance = out.speed * dt * S.clamp((0.29 - gap) / 0.1, 0, 1);
      const next = S.decay(out.s + advance, target, 10, dt);
      out.s = p.time ? S.length : S.clamp(next, out.s, S.length);
      out.left = p.left;
      out.time = p.time;
    }
  }

  class Room {
    constructor(name, invite, notify, auto = false, options = {}) {
      this.map = S.safeId(S.maps, options.map);
      this.skin = S.safeId(S.skins, options.skin);
      this.revision = 0;
      this.abilities = options.abilities === true;
      this.public = auto;
      this.until = 0;
      this.released = false;
      this.host = !invite;
      // Exactly one waiting host can hold the public ID. It is released at launch,
      // leaving the WebRTC data channels intact while the next group forms.
      this.code = auto ? 'public-sky' : invite || token(6);
      this.name = nameOf(name);
      this.notify = notify;
      this.id = this.host ? 0 : null;
      this.people = this.host
        ? [{ id: 0, name: this.name, skin: this.skin, vote: this.map, modeVote: this.abilities, ready: true }]
        : [];
      this.phase = 'connecting';
      this.clients = new Map();
      this.sequence = 0;
      this.shift = 0;
      this.minLag = Infinity;
      this.lastSend = 0;
      this.joinedAt = now();
    }
    connect() {
      if (!window.Peer || !window.RTCPeerConnection) {
        this.fail('Browser ini belum mendukung WebRTC. Coba Chrome, Safari, atau Firefox.');
        return;
      }
      const peer = (this.peer = new Peer(prefix + (this.host ? this.code : 'g-' + token(14)), {
        secure: true,
        debug: 0,
      }));
      peer.on('open', () => {
        if (this.phase !== 'connecting') return;
        if (this.host) {
          this.phase = 'lobby';
          this.roster();
          return;
        }
        const c = (this.server = peer.connect(prefix + this.code, { serialization: 'json', reliable: true }));
        c.on('open', () => {
          send(c, {
            type: 'join',
            name: this.name,
            skin: this.skin,
            vote: this.map,
            modeVote: this.abilities,
          });
          this.ping();
        });
        c.on('data', (packet) => this.fromHost(packet));
        const lost = () => {
          if (this.phase === 'closed' || this.phase === 'finished') return;
          if (this.public && ['lobby', 'connecting'].includes(this.phase)) this.retry(true);
          else this.fail('Koneksi ke pembuat ruang terputus. Coba gabung lagi.');
        };
        c.on('error', lost);
        c.on('close', lost);
      });
      peer.on('connection', (c) => {
        if (!this.host) {
          c.close();
          return;
        }
        this.attach(c);
      });
      peer.on('call', (call) => call.close());
      peer.on('error', (err) => {
        if (this.phase === 'closed' || this.phase === 'finished') return;
        if (this.public && this.phase === 'connecting') {
          if (this.host && err.type === 'unavailable-id') return this.retry(false);
          if (!this.host && err.type === 'peer-unavailable') return this.retry(true);
        }
        if (err.type === 'peer-unavailable' && !this.host)
          this.fail('Ruang tidak ditemukan. Periksa kode dan pastikan ruang masih terbuka.');
        else if (err.type === 'unavailable-id') this.fail('Kode sedang digunakan. Coba buat ruang lagi.');
        else if (this.phase === 'connecting' || peer.destroyed)
          this.fail('Tidak dapat terhubung ke PeerJS. Periksa koneksi internet dan coba lagi.');
      });
      peer.on('disconnected', () => {
        if (!this.released && this.phase !== 'closed' && !peer.destroyed) {
          try {
            peer.reconnect();
          } catch {
            this.fail('Koneksi ruang terputus.');
          }
        }
      });
      this.timer = setInterval(() => this.heartbeat(), 400);
    }
    retry(asHost) {
      if (this.phase === 'closed') return;
      this.close();
      this.notify('search', asHost);
    }
    fail(message) {
      if (this.phase === 'closed') return;
      this.close();
      this.notify('error', message);
    }
    close() {
      if (this.phase === 'closed') return;
      this.phase = 'closed';
      clearInterval(this.timer);
      if (this.host) this.broadcast({ type: 'end', message: 'Pembuat ruang telah keluar.' });
      else send(this.server, { type: 'leave' });
      this.peer?.destroy();
      this.clients.clear();
    }
    broadcast(data) {
      for (const c of this.clients.values()) send(c, data);
    }
    ping() {
      this.lastPing = now();
      send(this.server, { type: 'ping', sent: this.lastPing });
    }
    heartbeat() {
      if (this.phase === 'connecting' && now() - this.joinedAt > 16000)
        return this.fail(
          this.public
            ? 'Pencarian terhenti. Periksa koneksi internet dan coba lagi.'
            : 'Koneksi gagal. Cek kode atau coba jaringan lain.',
        );
      if (this.public && this.phase === 'lobby' && this.until) {
        const wait = Math.ceil((this.until - now()) / 1000);
        if (this.host && wait <= 0) return this.ready();
        this.notify('timer', Math.max(0, wait));
      }
      if (!this.host && this.server?.open && this.phase === 'lobby' && now() - this.lastPing > 900)
        this.ping();
      if (this.phase === 'loading' && now() - this.preparedAt > 16000) {
        if (this.host) {
          for (const [id, c] of this.clients) if (!this.loaded.has(id)) c.close();
          this.checkLoaded();
        } else this.fail('Waktu menyiapkan balapan habis. Gabung kembali.');
      }
      if (this.phase === 'racing') {
        if (document.hidden || now() - this.lastFrame > 350) this.advance(0, 0);
        if (this.phase !== 'racing') return;
        if (now() > this.launch + 101000 && this.host) {
          for (const r of this.pilots.values()) if (!r.player.time) r.player.left = true;
          this.publish(true);
        }
        if (now() > this.launch + 110000 && !this.host)
          this.fail('Hasil balapan tidak diterima dari pembuat ruang.');
      }
    }
    attach(c) {
      let id = null;
      const expire = setTimeout(() => {
        if (id === null) c.close();
      }, 10000);
      const drop = () => {
        clearTimeout(expire);
        if (id === null || this.clients.get(id) !== c || this.phase === 'closed') return;
        this.clients.delete(id);
        this.people = this.people.filter((p) => p.id !== id);
        if (this.phase === 'racing') {
          this.pilots.get(id).player.left = true;
          this.publish(true);
        } else if (this.phase === 'loading') {
          this.checkLoaded();
        } else if (this.phase === 'lobby') this.roster();
      };
      c.on('close', drop);
      c.on('error', drop);
      c.on('data', (m) => {
        if (!m || typeof m !== 'object' || this.phase === 'closed') return;
        if (id === null) {
          if (m.type !== 'join' || typeof m.name !== 'string') return;
          if (this.phase !== 'lobby' || this.clients.size >= 3) {
            send(c, {
              type: 'end',
              message:
                this.phase !== 'lobby'
                  ? 'Balapan sudah dimulai. Tunggu hingga selesai.'
                  : 'Ruang sudah penuh.',
            });
            setTimeout(() => c.close(), 450);
            return;
          }
          id = [1, 2, 3].find((i) => !this.clients.has(i));
          clearTimeout(expire);
          this.clients.set(id, c);
          this.people.push({
            id,
            name: nameOf(m.name),
            skin: S.safeId(S.skins, m.skin),
            vote: S.safeId(S.maps, m.vote),
            modeVote: m.modeVote === true,
            ready: this.public,
          });
          send(c, { type: 'welcome', id });
          this.roster();
          return;
        }
        if (this.clients.get(id) !== c) return;
        if (m.type === 'leave') {
          drop();
          c.close();
          return;
        }
        if (m.type === 'ping' && Number.isFinite(m.sent)) {
          send(c, { type: 'pong', sent: m.sent, clock: now() });
          return;
        }
        if (this.phase === 'lobby' && m.type === 'choice') {
          this.applyChoice(id, m.field, m.value);
          return;
        }
        if (!this.public && m.type === 'ready' && this.phase === 'lobby' && m.revision === this.revision) {
          this.people.find((p) => p.id === id).ready = m.value === true;
          this.roster();
          return;
        }
        if (m.seq !== this.sequence) return;
        if (m.type === 'loaded' && this.phase === 'loading') {
          this.loaded.add(id);
          this.checkLoaded();
        }
        if (m.type === 'input' && this.phase === 'racing') this.replay(id, m);
      });
    }
    choose(field, value) {
      if (this.phase !== 'lobby') return;
      if (this.host) this.applyChoice(0, field, value);
      else send(this.server, { type: 'choice', field, value });
    }
    applyChoice(id, field, value) {
      const who = this.people.find((p) => p.id === id);
      if (!who || !this.host || this.phase !== 'lobby') return;
      if (field === 'abilities' && typeof value === 'boolean') {
        if (this.public) who.modeVote = value;
        else {
          if (id !== 0 || this.abilities === value) return;
          this.abilities = value;
          this.revision++;
          for (const person of this.people) person.ready = person.id === 0;
        }
      } else if (field === 'skin' && S.safeId(S.skins, value) === value) {
        if (who.skin === value) return;
        who.skin = value;
      } else if (field === 'map' && S.safeId(S.maps, value) === value) {
        if (this.public) {
          if (who.vote === value) return;
          who.vote = value;
        } else {
          if (id !== 0 || this.map === value) return;
          this.map = value;
          this.revision++;
          // A ready message from the previous course may still be in flight.
          for (const p of this.people) p.ready = p.id === 0;
        }
      } else return;
      this.roster();
    }
    roster() {
      if (this.public) {
        this.abilities = this.people.filter((p) => p.modeVote).length > this.people.length / 2;
        // One public queue. The host's vote breaks a tie.
        const votes = S.maps.map((_, n) => this.people.filter((p) => p.vote === n).length);
        const high = Math.max(...votes);
        this.map = this.people.find((p) => votes[p.vote] === high).vote;
        if (this.people.length < 2) this.until = 0;
        else if (!this.until) this.until = now() + 8500;
        if (this.people.length === 4) this.until = Math.min(this.until, now() + 6200);
      }
      this.broadcast({
        type: 'lobby',
        abilities: this.abilities,
        revision: this.revision,
        map: this.map,
        people: this.people,
        wait: Math.max(0, this.until - now()),
      });
      this.notify('lobby');
    }
    fromHost(m) {
      if (!m || typeof m !== 'object' || this.phase === 'closed') return;
      if (this.phase === 'finished') return;
      if (m.type === 'end') {
        if (this.public && ['lobby', 'connecting'].includes(this.phase)) return this.retry(true);
        return this.fail(String(m.message).slice(0, 120));
      }
      if (m.type === 'pong' && m.sent === this.lastPing && Number.isFinite(m.clock)) {
        const t = now(),
          lag = (t - m.sent) * 0.5;
        if (lag < this.minLag) {
          this.shift = m.clock + lag - t;
          this.minLag = lag;
        }
        return;
      }
      if (m.type === 'welcome' && validId(m.id) && this.phase === 'connecting') {
        this.id = m.id;
        return;
      }
      if (
        m.type === 'lobby' &&
        this.phase !== 'racing' &&
        Array.isArray(m.people) &&
        m.people.length <= 4 &&
        m.people.every((p) => p && validId(p.id))
      ) {
        if (this.public) this.until = m.wait > 0 && Number.isFinite(m.wait) ? now() + m.wait : 0;
        this.map = S.safeId(S.maps, m.map);
        this.abilities = m.abilities === true;
        this.revision = m.revision;
        this.people = m.people.map((p) => ({
          id: p.id,
          name: nameOf(p.name),
          skin: S.safeId(S.skins, p.skin),
          vote: S.safeId(S.maps, p.vote),
          modeVote: p.modeVote === true,
          ready: p.ready === true,
        }));
        if (!this.people.some((p) => p.id === this.id))
          return this.fail('Kamu tidak terdaftar di ruang ini.');
        this.phase = 'lobby';
        this.notify('lobby');
        return;
      }
      if (m.type === 'load' && this.phase === 'lobby' && Number.isInteger(m.seq)) {
        this.sequence = m.seq;
        this.ping();
        this.prepare();
        return;
      }
      if (m.seq !== this.sequence) return;
      if (m.type === 'go' && this.phase === 'loading' && Number.isFinite(m.start)) {
        this.begin(S.clamp(m.start - this.shift, now(), now() + 5000));
      } else if (this.phase === 'racing' && m.type === 'sync' && Array.isArray(m.rows)) {
        this.receive(m.rows, m.final === true);
      }
    }
    ready() {
      if (this.phase !== 'lobby') return;
      if (!this.host) {
        const me = this.people.find((p) => p.id === this.id);
        send(this.server, { type: 'ready', revision: this.revision, value: !me.ready });
        return;
      }
      if (this.people.length < 2 || !this.people.every((p) => p.ready)) return;
      this.loaded = new Set([0]);
      this.broadcast({ type: 'load', seq: ++this.sequence });
      this.prepare();
    }
    prepare() {
      this.phase = 'loading';
      this.preparedAt = now();
      this.pilots = new Map();
      for (const p of this.people) {
        const r = new S.Race(p.id, this.map, p.skin);
        r.player.name = p.name;
        r.tick = 0;
        if (p.id !== this.id) r.motion = new RemoteFlight(r.player);
        this.pilots.set(p.id, r);
      }
      if (this.abilities) new S.Arena([...this.pilots.values()], this.host);
      this.wantSkill = 0;
      this.commands = [];
      this.local = this.pilots.get(this.id);
      this.position = 1;
      this.waiting = false;
      this.lastResult = 0;
      this.pending = [];
      this.wantDash = false;
      this.local.rivals = [...this.pilots.values()]
        .filter((r) => r !== this.local)
        .map((r) => ({ ...r.player }));
      this.notify('prepare', this.local);
      if (this.phase !== 'loading') return;
      if (this.host) this.checkLoaded();
      else send(this.server, { type: 'loaded', seq: this.sequence });
    }
    checkLoaded() {
      if (this.phase !== 'loading') return;
      if (!this.clients.size) {
        this.phase = 'lobby';
        this.notify('aborted');
        this.roster();
        return;
      }
      if ([...this.clients.keys()].some((id) => !this.loaded.has(id))) return;
      if (this.people.length !== this.pilots.size) {
        this.phase = 'lobby';
        this.notify('aborted');
        this.roster();
        return;
      }
      const start = now() + 3400;
      this.broadcast({ type: 'go', start, seq: this.sequence });
      this.begin(start);
    }
    begin(start) {
      this.launch = start;
      this.phase = 'racing';
      if (this.public && this.host) {
        this.released = true;
        this.peer.disconnect();
      }
      this.lastFrame = now();
      this.notify('go');
    }
    // Input is sent in small ordered batches. Neither guest coordinates nor guest scores are accepted.
    advance(x, y, onGate, dash = false, skill = 0) {
      if (this.phase !== 'racing') return;
      const t = (this.lastFrame = now()),
        r = this.local;
      const upto = S.clamp(Math.floor(((t - this.launch) * rate) / 1000), 0, 5900);
      const a = Math.round(x * 100),
        b = Math.round(y * 100);
      if (dash) this.wantDash = true;
      if (skill && this.abilities) this.wantSkill = skill;
      while (r.tick < upto && !r.player.time) {
        const fire = this.wantDash;
        this.wantDash = false;
        const command = this.wantSkill;
        this.wantSkill = 0;
        r.step(1 / rate, a / 100, b / 100, onGate, fire, command);
        r.tick++;
        if (!this.host) {
          this.pending.push(a, b, Number(fire) + command * 2);
          if (this.abilities) this.commands.push({ tick: r.tick, a, b, fire, command });
          if (this.pending.length >= 9 || r.player.time) {
            send(this.server, { type: 'input', seq: this.sequence, tick: r.tick, axes: this.pending });
            this.pending = [];
          }
        }
      }
      if (this.host) this.publish(false);
      else if (!this.abilities && r.player.time && !this.waiting) {
        this.waiting = true;
        this.notify('waiting', this.rows());
      }
    }
    replay(id, m) {
      const r = this.pilots.get(id),
        a = m.axes;
      if (
        !r ||
        r.player.time ||
        !Array.isArray(a) ||
        !a.length ||
        a.length > 9 ||
        a.length % 3 ||
        r.tick + a.length / 3 !== m.tick ||
        !a.every((v) => Number.isInteger(v) && Math.abs(v) <= 100)
      )
        return;
      if (m.tick > ((now() - this.launch) * rate) / 1000 + rate) return;
      for (let j = 0; j < a.length; j += 3) {
        if (a[j + 2] < 0 || a[j + 2] > (this.abilities ? 5 : 1)) return;
        if (a[j] ** 2 + a[j + 1] ** 2 > 10150) return;
        r.step(1 / rate, a[j] / 100, a[j + 1] / 100, undefined, Boolean(a[j + 2] & 1), a[j + 2] >> 1);
        r.tick++;
      }
      r.motion?.add(r.player, r.tick, (now() - this.launch) / 1000);
      // Keep publishing at racing speed when the host is already on the podium.
      if (r.player.time || this.local.player.time) this.publish(!!r.player.time);
    }
    rows() {
      return [...this.pilots.values()].map((r) => {
        const p = r.player;
        return {
          id: p.id,
          x: p.x,
          y: p.y,
          s: p.s,
          vx: p.vx,
          vy: p.vy,
          speed: p.speed,
          boost: Math.max(p.boost, p.dash || 0),
          time: p.time,
          hits: r.hits,
          left: !!p.left,
          tick: r.tick,
          kit: this.abilities
            ? {
                state: p.skill,
                flight: [
                  p.boost,
                  p.dash || 0,
                  p.slow,
                  p.hazard,
                  p.next,
                  p.type ?? 0,
                  p.topSpeed || 0,
                  p.duration || 0,
                  p.lastHit ?? -1,
                  !!p.shield,
                  p.energy,
                ],
                stats: [r.elapsed, r.coins, r.chain, r.peak, r.dashes, r.crashes],
              }
            : undefined,
        };
      });
    }
    // Compare runners at the same tick. A few delayed input frames must not alter the order.
    rank(rows) {
      const tick = Math.max(...rows.map((p) => p.tick));
      const distance = (p) => p.s + p.speed * S.clamp((tick - p.tick) / rate, 0, 0.18);
      const own = rows.find((p) => p.id === this.id);
      if (!own) return;
      this.position =
        1 +
        rows.filter(
          (p) => !p.left && p.id !== this.id && (p.time !== null || distance(p) > distance(own) + 0.55),
        ).length;
    }
    publish(force) {
      if (this.phase !== 'racing') return;
      const t = now();
      if (!force && t - this.lastSend < 48) return;
      this.lastSend = t;
      const rows = this.rows(),
        final = rows.every((p) => p.time || p.left);
      this.rank(rows);
      this.broadcast({ type: 'sync', seq: this.sequence, rows, final });
      this.updateResult(rows, final);
      if (final && !this.public) {
        for (const p of this.people) p.ready = p.id === 0;
        this.roster();
      }
    }
    // A guest predicts steering immediately. Rewind to the last host-confirmed
    // frame and replay only unacknowledged controls, without firing UI events.
    restore(row) {
      const r = this.pilots.get(row.id),
        p = r.player,
        kit = row.kit;
      p.skill = kit.state;
      if (r === this.local) {
        for (const field of ['x', 'y', 's', 'vx', 'vy', 'speed', 'time', 'left']) p[field] = row[field];
        r.hits = row.hits;
        [
          p.boost,
          p.dash,
          p.slow,
          p.hazard,
          p.next,
          p.type,
          p.topSpeed,
          p.duration,
          p.lastHit,
          p.shield,
          p.energy,
        ] = kit.flight;
        [r.elapsed, r.coins, r.chain, r.peak, r.dashes, r.crashes] = kit.stats;
        while (this.commands.length && this.commands[0].tick <= row.tick) this.commands.shift();
        for (const input of this.commands)
          r.step(1 / rate, input.a / 100, input.b / 100, undefined, input.fire, input.command);
      } else p.energy = kit.flight[10];
    }
    receive(rows, final) {
      if (rows.length !== this.pilots.size || new Set(rows.map((row) => row?.id)).size !== rows.length)
        return;
      for (const row of rows) {
        if (
          !row ||
          !this.pilots.has(row.id) ||
          ![row.x, row.y, row.s, row.vx, row.vy, row.speed, row.boost, row.hits, row.tick].every(
            Number.isFinite,
          ) ||
          (row.time !== null && !Number.isFinite(row.time)) ||
          !Number.isInteger(row.tick) ||
          row.tick < 0 ||
          row.tick > 5900 ||
          row.speed < 0 ||
          row.speed > 75 ||
          Math.abs(row.vx) > 15 ||
          Math.abs(row.vy) > 11 ||
          row.s < 0 ||
          row.s > S.length ||
          Math.abs(row.x) > 10 ||
          row.y < 1 ||
          row.y > 13
        )
          return;
        if (this.abilities) {
          const kit = row.kit;
          if (
            !Array.isArray(kit?.state?.locks) ||
            !Array.isArray(kit.state.fields) ||
            !Array.isArray(kit.flight) ||
            !Array.isArray(kit.stats) ||
            kit.flight.length !== 11 ||
            kit.stats.length !== 6 ||
            !Number.isInteger(kit.state.slot) ||
            kit.state.slot < 0 ||
            kit.state.slot > 30
          )
            return;
          this.restore(row);
        }
        if (row.id !== this.id) {
          const r = this.pilots.get(row.id);
          if (row.tick < r.tick) continue;
          r.tick = row.tick;
          for (const k of ['x', 'y', 's', 'vx', 'vy', 'speed', 'boost', 'time', 'left']) r.player[k] = row[k];
          r.hits = row.hits;
          r.motion.add(r.player, row.tick, (now() - this.launch) / 1000);
        }
      }
      this.rank(rows);
      this.updateResult(rows, final);
    }
    updateResult(rows, final) {
      if (final) {
        this.phase = this.public ? 'finished' : 'lobby';
        if (this.public) clearInterval(this.timer);
        this.waiting = false;
        this.notify('final', rows);
      } else if (
        this.local.player.time &&
        (!this.abilities || rows.find((row) => row.id === this.id)?.time)
      ) {
        this.waiting = true;
        if (!this.lastResult || now() - this.lastResult > 250) {
          this.lastResult = now();
          this.notify('waiting', rows);
        }
      }
    }
    smooth(dt) {
      const age = this.local.tick / rate;
      for (const rival of this.local.rivals) {
        const remote = this.pilots.get(rival.id);
        remote.motion.draw(rival, remote.player, age, dt);
        if (this.abilities) rival.skill = remote.player.skill;
      }
    }
  }
  S.Room = Room;
})();
