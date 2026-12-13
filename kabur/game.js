'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    stage = $('stage'),
    touch = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  stage.classList.toggle('touch', touch);
  const clamp = (x, l, h) => Math.max(l, Math.min(h, x));
  const key = 'ily:kabur:1';
  function load(k) {
    try {
      return JSON.parse(localStorage.getItem(k)) || {};
    } catch {
      return {};
    }
  }
  const data = {
    best: 0,
    money: 0,
    owned: [0],
    skin: 0,
    vol: 0.45,
    mute: false,
    quality: 'auto',
    motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...load(key),
  };
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {}
  }
  let view,
    r,
    phase = 'menu',
    before,
    frame = 0,
    last = 0,
    acc = 0,
    hold = 0,
    budget = 0,
    frames = 0,
    clock = 0;
  let msgTimer,
    audio,
    master,
    seq = 0,
    beat = 0;
  const params = new URLSearchParams(location.search);
  const goal = clamp(parseInt(params.get('rekor')) || 0, 0, 9999999);
  const track = params.get('lintasan');
  const days = () => Math.floor((Date.now() + 7 * 3600000) / 86400000);
  const seed = Number.isInteger(+track) && +track > 0 ? +track >>> 0 : days();
  const portrait = () => innerWidth < innerHeight;
  const who = load('ily:selam:v1:identity');
  const nickname = who.claimed ? String(who.name || '').slice(0, 22) : '';
  if (data.quality !== 'flat' && window.WebGL2RenderingContext) loadCast();
  function notify(str) {
    $('message').textContent = str;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => ($('message').textContent = ''), 2200);
  }
  function setMode(mode) {
    phase = mode;
    stage.dataset.state = mode;
    $('menu').inert = mode !== 'menu';
    $('hud').hidden = !['run', 'caught'].includes(mode);
    $('menu').hidden = mode !== 'menu' && before !== 'menu';
    $('veil').hidden = mode !== 'modal';
    $('tools').hidden = mode !== 'menu';
    if (mode !== 'run' && mode !== 'caught') cancelAnimationFrame(frame);
  }
  function home() {
    before = 'menu';
    setMode('menu');
    $('record').textContent = goal
      ? 'Tantangan • Lewati ' + goal + ' m'
      : data.best
        ? 'Rekor kamu   ' + data.best + ' m'
        : 'Jangan sampai ketangkap!';
    $('start').textContent = goal ? 'Kejar rekor!' : 'Kabur!';
    $('message').textContent = '';
  }
  function modal(title, body, actions) {
    if (phase !== 'modal') before = phase;
    setMode('modal');
    $('heading').textContent = title;
    $('details').innerHTML = body;
    $('actions').replaceChildren();
    for (const [label, fn, primary] of actions) {
      const b = document.createElement('button');
      b.textContent = label;
      if (primary) b.classList.add('go');
      b.onclick = fn;
      $('actions').append(b);
    }
    $('panel').scrollTop = 0;
    ($('actions').querySelector('.go') || $('actions').firstChild).focus({ preventScroll: true });
  }
  function soundIcon() {
    $('waves').setAttribute(
      'd',
      data.mute || data.vol === 0 ? 'M16 9l6 6m0-6-6 6' : 'M15 8q4 4 0 8M18 5q7 7 0 14',
    );
    $('music').setAttribute('aria-label', data.mute || !data.vol ? 'Nyalakan suara' : 'Matikan suara');
    if (master) master.gain.value = data.mute ? 0 : data.vol * 0.68;
  }
  function unlock() {
    try {
      if (!audio) {
        audio = new AudioContext();
        master = audio.createGain();
        master.connect(audio.destination);
      }
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      soundIcon();
    } catch {}
  }
  function note(f, end, duration = 0.11, amp = 0.22, wave = 'sine', delay = 0) {
    if (!master || data.mute || !data.vol) return;
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime + delay;
    o.type = wave;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + duration + 0.03);
  }
  function rhythm(dt) {
    beat -= dt;
    if (beat > 0) return;
    beat += 0.144;
    const i = seq++ % 32;
    if (i % 4 === 0) {
      note(136, 46, 0.16, 0.157);
      note([98, 123.47, 146.83, 110][Math.floor(i / 8)], 73, 0.31, 0.078, 'triangle');
    }
    if (i % 4 === 2) note(362, 108, 0.053, 0.069, 'triangle');
    if ([0, 3, 6, 9, 12, 14].includes(i % 16)) {
      const f = [392, 494, 587, 659, 784, 587, 440, 587, 659, 494, 587, 392][
        [0, 3, 6, 9, 12, 14].indexOf(i % 16) + (i > 15 ? 6 : 0)
      ];
      note(f, f, 0.244, 0.062, 'triangle');
    }
  }
  $('music').onclick = () => {
    unlock();
    data.mute = !data.mute;
    if (!data.vol) {
      data.vol = 0.45;
      data.mute = false;
    }
    soundIcon();
    save();
    note(620, 840);
  };
  function guide() {
    modal(
      'Cara main',
      '<p>Pak Dosen mengejar. Bertahan selama mungkin dengan tiga nyawa.</p>' +
        '<div class="how"><b>Pindah jalur</b><span>' +
        (touch ? 'Usap kiri atau kanan' : '← →  atau  A D') +
        '</span></div>' +
        '<div class="how"><b>Lompati meja</b><span>' +
        (touch ? 'Usap ke atas' : '↑  atau  Spasi') +
        '</span></div>' +
        '<div class="how"><b>Lewati palang</b><span>' +
        (touch ? 'Usap ke bawah' : '↓  atau  S') +
        '</span></div>' +
        '<p>Hindari loker dan motor. Kopi bikin kamu ngebut dan kebal selama 4 detik. Perisai biru menahan satu benturan.</p>',
      [
        ['Kembali', home],
        ['Kabur!', start, true],
      ],
    );
  }
  const suits = ['Kuning', 'Toska', 'Stroberi', 'Lavender', 'Arang'],
    price = [0, 60, 180, 420, 900];
  function looks() {
    modal(
      'Pilih jaket',
      '<i></i> ' +
        data.money +
        ' koin<div class="outfits"></div><p>Koin dan jaket tersimpan di browser ini.</p>',
      [['Kembali', home]],
    );
    suits.forEach((name, i) => {
      const b = document.createElement('button'),
        owned = data.owned.includes(i);
      b.setAttribute('aria-pressed', data.skin === i);
      b.innerHTML =
        '<svg viewBox="0 0 48 48"><path d="M16 5 4 12 1 34l8 2 4-15-2 22h26l-2-22 4 15 8-2-3-22-12-7Z" fill="' +
        ['#ffbd12', '#12b9a7', '#f55380', '#a686ff', '#263447'][i] +
        '"/><path d="M16 5 24 24 32 5M24 24v18M27 30h6" fill="#fff"/></svg>' +
        name +
        '<span>' +
        (data.skin === i ? 'Dipakai' : owned ? 'Pakai' : price[i] + ' koin') +
        '</span>';
      b.onclick = () => {
        if (owned) {
          data.skin = i;
          save();
          looks();
          return;
        }
        if (data.money < price[i]) return notify('Kurang ' + (price[i] - data.money) + ' koin lagi.');
        modal('Jaket ' + name, 'Beli dan pakai seharga ' + price[i] + ' koin?', [
          ['Batal', looks],
          [
            'Beli',
            () => {
              data.money -= price[i];
              data.owned.push(i);
              data.skin = i;
              save();
              looks();
            },
            true,
          ],
        ]);
      };
      document.querySelector('.outfits').append(b);
    });
  }
  function settings() {
    modal(
      'Pengaturan',
      '<label>Volume <input type="range" id="vol" min="0" max="100"></label><label>Grafik<select id="quality"><option value="auto">Otomatis</option><option value="lite">Hemat</option><option value="high">Tajam</option><option value="flat">2D ringan</option></select></label><label>Gerakan kamera<input type="checkbox" id="motion"></label><p>Grafik berubah saat mulai lari lagi.</p>',
      [['Selesai', () => (before === 'menu' ? home() : pause(true)), true]],
    );
    $('vol').value = data.mute ? 0 : data.vol * 100;
    $('quality').value = data.quality;
    $('motion').checked = data.motion;
    $('vol').oninput = (e) => {
      data.vol = +e.target.value / 100;
      data.mute = false;
      unlock();
      soundIcon();
      save();
    };
    $('vol').onchange = () => note(544, 770);
    $('quality').onchange = (e) => {
      data.quality = e.target.value;
      save();
    };
    $('motion').onchange = (e) => {
      data.motion = e.target.checked;
      save();
    };
  }
  function pause(reopen = false) {
    if (phase !== 'run' && !reopen) return;
    modal(
      'Jeda dulu',
      '<div class="result">' + Math.floor(r.d) + ' m</div><p>Kembali ke menu akan mengakhiri lari ini.</p>',
      [
        [
          'Menu',
          () => {
            bank();
            home();
          },
        ],
        ['Pengaturan', settings],
        ['Lanjut', resume, true],
      ],
    );
  }
  function resume() {
    unlock();
    setMode('run');
    last = 0;
    hold = 0.52;
    frame = requestAnimationFrame(loop);
  }
  function bank() {
    if (r.banked) return;
    r.banked = true;
    data.money += r.coins;
    data.best = Math.max(data.best, Math.floor(r.d));
    save();
  }
  function finish() {
    const m = Math.floor(r.d),
      newBest = m > data.best;
    bank();
    const title =
      goal && m > goal ? 'Rekor temanmu lewat!' : newBest && m > 50 ? 'Rekor baru!' : 'Ketangkap!';
    modal(
      title,
      '<div class="result">' +
        m +
        ' m</div><p id="reason"></p><div><i></i> +' +
        r.coins +
        ' koin &nbsp; · &nbsp; Rekor ' +
        data.best +
        ' m</div><p id="shareStatus"></p>',
      [
        ['Menu', home],
        ['Tantang teman', share],
        ['Lari lagi', start, true],
      ],
    );
    $('reason').textContent = nickname
      ? nickname + ', ' + r.reason
      : r.reason.charAt(0).toUpperCase() + r.reason.slice(1);
  }
  async function share() {
    const m = Math.floor(r.d),
      url = new URL('https://ilyxx.dev/kabur/');
    url.searchParams.set('rekor', m);
    url.searchParams.set('lintasan', seed);
    try {
      if (touch && navigator.share) {
        await navigator.share({
          title: 'Kabur dari Dosen',
          text: 'Aku kabur sejauh ' + m + ' m. Bisa lebih jauh?',
          url: url.href,
        });
        return;
      }
      await navigator.clipboard.writeText(url.href);
      notify('Tautan tantangan disalin.');
    } catch (e) {
      if (e.name !== 'AbortError') prompt('Salin tautan ini', url.href);
    }
  }
  // Daily seed in Jakarta time. Identical courses for linked challenges.
  function random() {
    r.seed = (Math.imul(1664525, r.seed) + 1013904223) >>> 0;
    return r.seed / 4294967296;
  }
  function add(type, l, d) {
    r.items.push({ type, l, d, used: false });
  }
  function generate() {
    while (r.next < r.d + 75) {
      let n = r.row++,
        d = r.next;
      let safe = Math.floor(random() * 3) - 1;
      let blocked = [-1, 0, 1].filter((l) => l !== safe);
      if (random() < 0.5) blocked.reverse();
      if (n === 0) {
        add('desk', 0, d);
        safe = 0;
      } else if (n === 1) {
        add('bar', 0, d);
        safe = 0;
      } else if (n === 2) {
        add('locker', 0, d);
        safe = -1;
      } else if (n % 8 === 6) {
        const kind = random() < 0.5 ? 'desk' : 'bar';
        for (let l = -1; l <= 1; l++) add(kind, l, d);
      } else {
        const count = d > 100 && random() < Math.min(0.87, 0.44 + d / 1250) ? 2 : 1;
        for (let j = 0; j < count; j++)
          add(['desk', 'bar', 'locker', 'bike'][Math.floor(random() * 4)], blocked[j], d);
      }
      for (let a = 1; a <= 3; a++) add('coin', safe, d - a * 3);
      if (n % 5 === 3) add(n % 10 === 3 ? 'coffee' : 'shield', safe, d + 5);
      r.next += Math.max(16, 23 - d * 0.006) + random() * 3;
    }
  }
  function resize() {
    if (view) view.resize(budget);
  }
  addEventListener('resize', resize);
  let preset;
  function start() {
    unlock();
    if (touch && window === top) landscape(true);
    if (!view || preset !== data.quality) {
      if (view) {
        view.dispose?.();
        const c = $('world');
        c.replaceWith(c.cloneNode());
      }
      preset = data.quality;
      budget = preset === 'lite' ? 366000 : preset === 'high' ? 1980000 : touch ? 640000 : 1296000;
      try {
        if (preset === 'flat') throw Error('2D');
        view = campus($('world'), preset === 'lite');
      } catch (error) {
        if (preset !== 'flat') console.error(error.message);
        const c = $('world');
        c.replaceWith(c.cloneNode());
        view = flat($('world'));
        if (preset !== 'flat') notify('Mode 2D aktif di perangkat ini.');
      }
    }
    before = 'run';
    setMode('run');
    resize();
    r = {
      d: 0,
      duck: 0,
      cinema: data.motion,
      step: 0,
      lane: 0,
      x: 0,
      y: 0,
      vy: 0,
      slide: 0,
      buffer: 0,
      skin: data.skin,
      hp: 3,
      time: 0,
      items: [],
      seed,
      next: 31,
      row: 0,
      fx: [],
      safe: 0,
      trauma: 0,
      shake: 0,
      coins: 0,
      chase: 1,
      boost: 0,
      shield: false,
      notice: '',
      ttl: 0,
      banked: false,
    };
    if (!view.three) r.cinema = false;
    generate();
    last = acc = frames = clock = beat = seq = 0;
    hold = 0.43;
    draw();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
  }
  function act(dir) {
    if (phase !== 'run' || hold > 0.08) return;
    if (r.time < 1.73) r.cinema = false;
    if (dir === 'left' || dir === 'right') {
      r.lane = clamp(r.lane + (dir === 'left' ? -1 : 1), -1, 1);
      note(207, 339, 0.07, 0.055);
    } else if (dir === 'up') {
      if (r.y <= 0.005) {
        r.vy = 8.65;
        r.y = 0.01;
        r.slide = 0;
        note(308, 754, 0.22, 0.19, 'triangle');
      } else r.buffer = 0.14;
    } else if (dir === 'down') {
      r.slide = 0.75;
      r.vy = Math.min(-11, r.vy);
      r.buffer = 0;
      note(270, 73, 0.17, 0.16, 'triangle');
    }
  }
  function fx(c, n) {
    for (let j = 0; j < n && r.fx.length < 44; j++)
      r.fx.push({
        x: r.x * 2.52,
        y: r.y + 0.49,
        z: 0,
        vx: Math.random() * 5 - 2.5,
        vy: Math.random() * 4,
        life: 0.19 + Math.random() * 0.34,
        c,
      });
  }
  function tell(msg, ttl = 1.24) {
    r.notice = msg;
    r.ttl = ttl;
  }
  function collide(o) {
    if (o.used || Math.abs(r.x - o.l) > 0.516) return;
    o.used = true;
    if (o.type === 'coin') {
      r.coins++;
      note(825 + (r.coins % 3) * 104, 1360, 0.113, 0.139);
      fx(0xffce17, 4);
      return;
    }
    if (o.type === 'coffee' || o.type === 'shield') {
      if (o.type === 'coffee') r.boost = 4;
      else r.shield = true;
      fx(0x48efff, 12);
      note(493, 989, 0.33);
      note(987, 1480, 0.28, 0.19, 'sine', 0.11);
      return;
    }
    const jump = o.type === 'desk' && r.y > 0.76;
    if (jump || (o.type === 'bar' && r.slide > 0 && r.y < 0.2)) {
      o.used = false;
      return;
    }
    if (r.safe > 0 || r.boost > 0) {
      fx(0xffce22, 6);
      return;
    }
    if (r.shield) {
      r.shield = false;
      r.safe = 0.88;
      fx(0x12ebff, 14);
      tell('Perisai pecah!');
      note(928, 221);
      return;
    }
    r.hp--;
    r.chase = 1;
    r.safe = 1.6;
    r.trauma = 1;
    r.reason = {
      desk: 'coba lompat saat meja sudah dekat.',
      bar: 'merunduk saat lewat palang merah.',
      bike: 'pindah jalur untuk menghindari motor.',
      locker: 'ambil jalur lain kalau ada loker.',
    }[o.type];
    tell('Pak Dosen makin dekat!');
    note(197, 39, 0.36, 0.36, 'triangle');
    fx(0xff6535, 16);
    if (r.hp <= 0) {
      r.duck = 0;
      r.y = 0;
      r.cinema = data.motion && !!view.three;
      setMode('caught');
      r.safe = 0;
      hold = 0.62;
      note(243, 71, 0.52, 0.31, 'triangle', 0.12);
    }
  }
  function step(dt) {
    r.time += dt;
    for (const k of ['slide', 'safe', 'ttl', 'chase', 'boost', 'buffer', 'trauma'])
      r[k] = Math.max(0, r[k] - dt * (k === 'trauma' ? 3.85 : k === 'chase' ? 0.397 : 1));
    r.duck += ((r.slide > 0 ? 1 : 0) - r.duck) * (1 - Math.exp(-dt * 26));
    r.shake = data.motion ? 0.119 * r.trauma * r.trauma * Math.sin(r.time * 101) : 0;
    r.x += (r.lane - r.x) * (1 - Math.exp(-dt * 14));
    r.vy -= 24.4 * dt;
    r.y += r.vy * dt;
    if (r.y <= 0) {
      const landed = r.vy < -3;
      r.y = 0;
      r.vy = 0;
      if (landed) {
        fx(0xf2cf97, 4);
        note(122, 50, 0.091, 0.106);
      }
      if (r.buffer > 0) {
        r.buffer = 0;
        act('up');
      }
    }
    const speed = (10 + Math.min(10, r.d * 0.011)) * (r.boost ? 1.48 : r.safe > 1.1 ? 0.63 : 1);
    const prev = r.d;
    r.d += speed * dt;
    r.step += dt * (11 + speed * 0.27);
    for (const o of r.items) {
      if (prev < o.d - 0.36 && r.d >= o.d - 0.36) collide(o);
      if (phase === 'caught') break;
    }
    if (goal && prev < goal + 1 && r.d >= goal + 1) tell('Tantangan berhasil!', 2);
    if (r.d % 200 < r.d - prev && r.d > 100) tell(Math.floor(r.d / 200) * 200 + ' m • Terus lari!');
    if (r.items.some((o) => r.d - o.d > 7)) r.items = r.items.filter((o) => r.d - o.d < 7 && !o.used);
    for (let j = r.fx.length - 1; j >= 0; j--) {
      let p = r.fx[j];
      p.life -= dt;
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      p.vy -= dt * 11;
      p.z += dt * 5;
      if (p.life <= 0) r.fx.splice(j, 1);
    }
    generate();
    rhythm(dt);
  }
  function put(id, s) {
    const el = $(id);
    if (el.textContent !== String(s)) el.textContent = s;
  }
  function draw() {
    view.draw(r);
    put('dist', Math.floor(r.d));
    put('cash', r.coins);
    put('hearts', '♥'.repeat(r.hp) + '♡'.repeat(3 - r.hp));
    put(
      'zone',
      r.time < 1.87 && r.cinema
        ? ''
        : r.hp === 0
          ? 'Ketangkap!'
          : ['Rektorat', 'Kantin', 'Danau', 'Parkiran', 'Perpustakaan', 'Taman'][
              Math.floor((r.d + 10) / 40) % 6
            ],
    );
    put(
      'bonus',
      r.boost
        ? 'Kopi • ' + Math.ceil(r.boost) + ' dtk'
        : r.shield
          ? 'Perisai aktif'
          : goal && r.d <= goal
            ? 'Target ' + (goal + 1) + ' m'
            : '',
    );
    const c = touch
      ? ['↑ Lompat', '↓ Merunduk', '←  Pindah jalur  →']
      : ['Spasi  /  ↑   Lompat', '↓   Merunduk', '←  Pindah jalur  →'];
    const next = r.items.find(
      (o) =>
        !o.used &&
        o.d > r.d &&
        o.d - r.d < 16 &&
        o.l === r.lane &&
        ['desk', 'bar', 'locker', 'bike'].includes(o.type),
    );
    const cue = !next || r.boost ? '' : next.type === 'desk' ? c[0] : next.type === 'bar' ? c[1] : c[2];
    put('hint', !r.hp || (r.cinema && r.time < 1.56) ? '' : r.ttl > 0 ? r.notice : r.d < 120 ? cue : '');
  }
  function loop(now) {
    if (!['run', 'caught'].includes(phase)) return;
    const dt = last ? clamp((now - last) / 1000, 0, 0.09) : 0;
    last = now;
    if (hold > 0) {
      hold -= dt;
      if (phase === 'caught') {
        r.step += dt * 3;
        r.chase = 1;
        if (hold <= 0) {
          finish();
          return;
        }
      }
    } else {
      acc += dt;
      while (acc >= 1 / 120 && phase === 'run') {
        step(1 / 120);
        acc -= 1 / 120;
      }
      if (preset === 'auto') {
        frames++;
        clock += dt;
        if (clock >= 2.1) {
          if (frames / clock < 39 && budget > 366000) {
            budget = Math.max(366000, budget * 0.68);
            resize();
          }
          frames = clock = 0;
        }
      }
    }
    draw();
    frame = requestAnimationFrame(loop);
  }
  $('pause').onclick = () => pause();
  $('start').onclick = start;
  $('guide').onclick = guide;
  $('settings').onclick = settings;
  $('looks').onclick = looks;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('blur', () => pause());
  window.addEventListener('pagehide', () => {
    if (r && !r.banked) {
      bank();
      r.coins = 0;
      r.banked = false;
    }
  });
  const keymap = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowUp: 'up',
    KeyW: 'up',
    Space: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
  };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (phase === 'run') {
      if (e.code in keymap) {
        e.preventDefault();
        act(keymap[e.code]);
      }
      if (['Escape', 'KeyP'].includes(e.code)) pause();
    } else if (phase === 'menu' && ['Enter', 'Space'].includes(e.code) && !e.target.closest('a,button')) {
      e.preventDefault();
      start();
    } else if (phase === 'modal' && e.code === 'Escape') {
      if (before === 'run') resume();
      else home();
    }
  });
  let swipe;
  function point(e) {
    return portrait() ? [e.clientY, -e.clientX] : [e.clientX, e.clientY];
  }
  stage.onpointerdown = (e) => {
    if (phase !== 'run') return;
    const dir = e.target.closest('[data-dir]')?.dataset.dir;
    if (dir) {
      act(dir);
      return;
    }
    if (e.target.closest('button')) return;
    swipe = { id: e.pointerId, p: point(e) };
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove = (e) => {
    if (!swipe || swipe.id !== e.pointerId) return;
    const q = point(e),
      x = q[0] - swipe.p[0],
      y = q[1] - swipe.p[1];
    if (Math.max(Math.abs(x), Math.abs(y)) < 22) return;
    act(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up');
    swipe = null;
  };
  stage.onpointerup = stage.onpointercancel = (e) => {
    if (e.pointerId === swipe?.id) swipe = null;
  };
  async function landscape(gesture = false) {
    try {
      if (gesture && !document.fullscreenElement)
        await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    } catch {}
    try {
      await screen.orientation.lock('landscape');
    } catch {}
  }
  if (window !== top) {
    $('exit').onclick = (e) => {
      e.preventDefault();
      parent.postMessage('ilyxx:kabur:exit', location.origin);
    };
  } else if (touch) landscape();
  if (location.protocol === 'file:') $('exit').href = '../index.html#games';
  soundIcon();
  home();
})();
