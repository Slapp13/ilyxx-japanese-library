(() => {
  'use strict';
  const S = window.SkyRush,
    { skills, both } = S,
    $ = (id) => document.getElementById(id);
  const symbols = [
    'M4 21 17 8M7 18C5 8 11 3 21 3c0 5-1 8-4 11h-5l2 2q-3 3-7 2Z',
    'M3 7h10l-3-4 11 9-11 9 3-5H3l4-4zM2 12h2',
    'M2 8h13a3 3 0 1 0-3-3M3 12h17M2 16h11a3 3 0 1 1-3 3',
    'M4 3q1 14 15 16M11 20l8-1v-8M7 3l7 8',
    'M9 5l-7 7 7 7M15 5l7 7-7 7M2 12h20',
    'M6 11l6-7 6 7M12 4v12M3 19h18',
    'M2 17l4-10M9 17l4-10M16 17l4-10',
    'M2 12Q12-3 22 12 12 27 2 12ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    'M14 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M10 4a8 8 0 1 1 0 16M17 12h6m-3-3v6',
    'M3 4l6 6M4 10h5V5M21 4l-6 6m0-5v5h5M12 14v7',
    'M14 2 5 14h6l-1 8 9-12h-6zM3 3v5M1 5.5h5',
    'M2 12h8l3-8 3 16 3-8h3M3 8h4M3 16h4',
    'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 12l9-9',
    'M4 5l8-3 8 3v7q0 6-8 10-8-4-8-10zM8 12l3 3 5-6',
    'M12 2v20M3 6l6 6-6 6M21 6l-6 6 6 6',
    'M3 9 9 3l6 6-6 6zM14 17l3-3 4 3-4 4zM16 5h6m-3-3v6',
    'M3 16q-4-6 3-7 5-11 12 0 7 0 3 7M5 16h13M9 20h7',
    'M4 10a8 8 0 1 1 1 8M4 4v6h6M8 14l4-4 4 4',
    'M9 6l2-2a6 6 0 0 1 8 8l-2 2M15 18l-2 2a6 6 0 0 1-8-8l2-2M3 3l18 18',
    'M21 7H4l4-4M21 12H2M21 17H4l4 4',
    'M2 12h20l-6-6M22 12l-6 6M4 7h6M4 17h6',
    'M12 3v18l-5-5M12 21l5-5M3 4v7m18-7v7',
    'M4 10h16v11H4zM7 10V7a5 5 0 1 1 10 0v3M13 12l-3 4h4l-2 3',
    'M3 7h15l-4-4M21 17H6l4 4M12 9l-2 4h4l-2 3',
    'M4 7a8 8 0 0 0 0 10M20 7a8 8 0 0 1 0 10M9 9l-3 3 3 3M15 9l3 3-3 3',
    'M2 7q5 0 6 4 2-4 6-4M10 14q4 0 6 4 1-4 6-4M14 4h6',
    'M3 9q4-9 13-5M20 8q4 8-6 13M9 20q-6-2-6-7M9 10q3-5 6 0 1 2-3 4v1m0 3v.1',
    'M12 12q3-4 5 0 0 7-8 4Q0 11 9 5 19 0 22 12 22 22 7 21',
    'M3 13q-4-6 4-7 6-9 10 1 7 0 4 6M7 15l-3 6M13 15l-3 6M19 15l-3 6',
    'M3 13q-4-6 4-7 6-9 10 1 7 0 4 6M13 10l-5 7h6l-3 6 8-9h-6z',
    'M3 12l5-4v8zM11 7q6 5 0 10M15 4q10 8 0 16',
  ];
  function glyph(id) {
    return (
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="currentColor" d="' +
      symbols[id] +
      '"/></svg>'
    );
  }
  function set(id, value) {
    if ($(id).textContent !== value) $(id).textContent = value;
  }
  function modeName(active) {
    return active ? both('Adu Skill', 'Ability Race') : both('Klasik', 'Classic');
  }
  function refresh() {
    document.querySelectorAll('.modeLabel select').forEach((el) => {
      el.options[0].textContent = modeName(true);
      el.options[1].textContent = modeName(false);
    });
    $('playSkills').querySelector('strong').textContent = modeName(true);
    $('playClassic').querySelector('strong').textContent = modeName(false);
    document.querySelector('.skillMedal').innerHTML = glyph(0);
    set(
      'battleInfo',
      both('6 bulu misteri, 30 skill. Lawan tiga bot.', '6 mystery feathers, 30 skills. Race three bots.'),
    );
    set(
      'classicInfo',
      both('Kejar waktu terbaik di peringkat mingguan.', 'Race for the weekly leaderboard.'),
    );
    const controls = both(
      'Ketuk ikon bulu atau tekan E. Tahan 0,6 detik untuk membuang skill.',
      'Tap the feather or press E. Hold 0.6s to discard.',
    );
    set('controlsInfo', controls);
    set(
      'helpSkills',
      modeName(true) +
        ' · ' +
        both(
          'Lewati bulu untuk mengisi satu slot. Serangan berhenti 100 m sebelum Finish. ',
          'Fly past a feather to fill one slot. Attacks stop 100 m before the finish. ',
        ) +
        controls,
    );
    set('trainTitle', both('Latihan • Pilih satu skill', 'Practice • Choose a skill'));
    set('trainGo', both('Coba', 'Try'));
    const list = $('trainingList'),
      saved = list.value;
    list.replaceChildren(...symbols.slice(1).map((_, i) => new Option(skills.name(i + 1), i + 1)));
    list.value = saved || '1';
    list.onchange = () =>
      set(
        'trainInfo',
        skills.hint(+list.value) +
          ' ' +
          both('Latihan tanpa koin dan rekor.', 'No coins or records in practice.'),
      );
    list.onchange();
    $('ability').setAttribute('aria-label', both('Gunakan skill', 'Use skill'));
  }
  function setup(getRace, isRunning, audio) {
    let input = 0,
      held = null,
      timeout,
      shown = -1,
      serial = -1,
      warning = false,
      kit;
    const button = $('ability');
    function cancel() {
      clearTimeout(timeout);
      held = null;
      button.classList.remove('holding');
    }
    function press(key) {
      if (!isRunning() || !getRace()?.player.skill?.slot || held !== null) return;
      held = key;
      button.classList.add('holding');
      timeout = setTimeout(() => {
        if (isRunning()) input = 2;
        cancel();
      }, 600);
    }
    function end(key) {
      if (held !== key) return;
      cancel();
      if (isRunning()) input = 1;
    }
    button.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      press(e.pointerId);
    };
    button.onpointerup = (e) => end(e.pointerId);
    button.onlostpointercapture = button.onpointercancel = (e) => {
      if (e.pointerId === held) cancel();
    };
    button.oncontextmenu = (e) => e.preventDefault();
    button.onclick = (e) => {
      if (!e.detail && isRunning()) input = 1;
    };
    document.addEventListener('keydown', (e) => {
      if (
        e.code !== 'KeyE' ||
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('dialog[open]')
      )
        return;
      press('E');
    });
    document.addEventListener('keyup', (e) => {
      if (e.code === 'KeyE') end('E');
    });
    function draw(r) {
      const p = r.player,
        k = p.skill;
      $('kit').hidden = !k;
      if (!k) return;
      if (kit !== r) {
        shown = serial = -1;
        kit = r;
        warning = false;
      }
      const id = k.slot,
        spin = k.spin > 0;
      const symbol = spin ? (S.preferences.reduced ? 0 : 1 + Math.floor(k.spin * 28)) : id;
      if (shown !== symbol) {
        shown = symbol;
        $('skillGlyph').innerHTML = glyph(symbol);
        button.style.setProperty('--tint', symbol ? skills.colors[skills.group(symbol)] : '#d4e7ee');
      }
      if (k.serial !== serial) {
        serial = k.serial;
        if (k.flash && isRunning()) {
          if (k.event === 'use' || k.event === 'burst') {
            // Immediate movement skills emit 'burst' on the same tick as 'use'.
            const followUp = k.event === 'burst' && k.effect !== 1 && k.effect !== 6;
            audio.play(followUp ? 'burst' : 'cast' + k.effect);
          } else audio.play(k.event);
        }
        if (k.flash && k.event !== 'drop') {
          if (!S.preferences.reduced && button.animate)
            button.animate(
              [{ transform: 'scale(.85)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
              { duration: 260 },
            );
        }
      }
      const arena = r.arena,
        next = skills.feathers[k.checkpoint];
      const available = arena.can(p, id);
      button.classList.toggle('waiting', !available && !spin);
      button.classList.toggle('rolling', spin);
      const target = skills.targeted(id) && arena.target(p, id);
      const remaining = Math.ceil(next - p.s);
      let title = spin
        ? both('Mengundi…', 'Drawing…')
        : id
          ? skills.name(id)
          : next
            ? both('Bulu', 'Feather') + ' · ' + remaining + ' m'
            : '';
      let tip = '';
      if (id && !spin) {
        tip = skills.hint(id);
        if (target) tip = '◎ ' + target.name + ' · ' + Math.round(target.s - p.s) + ' m';
        if (id === 6 && k.beats) tip = k.taps + ' ×  ' + k.beats.toFixed(1) + ' s';
        if (!available && !k.cool) {
          if (id === 3) tip = both('Naik ke ketinggian 6 m dulu', 'Climb to 6 m first');
          if (id === 5) tip = both('Turun sedikit dulu', 'Descend a little first');
          if (id === 10) tip = both('Pakai boost saat penuh dulu', 'Spend a full boost first');
          if (id === 15) tip = both('Tunggu kuncian atau gangguan', 'Wait for a lock or debuff');
          if (id === 26)
            tip = both('Perlu pengejar 50 m di belakang cincin', 'Need a chaser 50 m behind a ring');
          if (skills.targeted(id) || id === 2 || id === 27 || id === 28)
            tip = both('Menunggu target', 'Waiting for target');
          if (id === 22) tip = both('Tunggu lawan dengan boost penuh', 'Wait for a fully charged rival');
          if (id === 23) tip = both('Dekati lawan yang punya energi', 'Get close to a charged rival');
          if (k.feedback) tip = both('Belum bisa • Tahan untuk buang', 'Unavailable • Hold to discard');
          if (skills.harmful(id) && p.s >= 2220) tip = both('Serangan ditutup', 'Attacks closed');
        }
      } else if (!id) {
        const timer = [
          'beats',
          'draft',
          'dive',
          'speedTime',
          'ward',
          'mirror',
          'phase',
          'recover',
          'stealth',
          'copies',
          'extend',
          'echo',
          'pulse',
        ].find((key) => k[key]);
        const charges = k.route || k.precision || k.bloom || Number(k.pull > 0);
        if (timer || charges || k.flash) {
          const effect =
            timer === 'speedTime'
              ? k.thrust
              : timer
                ? {
                    beats: 6,
                    draft: 2,
                    dive: 3,
                    ward: 13,
                    mirror: 14,
                    phase: 16,
                    recover: 17,
                    stealth: 18,
                    copies: 25,
                    extend: 11,
                    echo: 30,
                    pulse: 24,
                  }[timer]
                : k.route
                  ? 7
                  : k.precision
                    ? 12
                    : k.bloom
                      ? 8
                      : k.pull
                        ? 9
                        : k.effect;
          tip =
            timer === 'draft'
              ? both('Ikuti jejak lawan', 'Follow a rival')
              : timer === 'dive'
                ? both('Menukik sekarang', 'Dive now')
                : title;
          title =
            (k.event === 'drop' ? both('Dibuang', 'Discarded') : skills.name(effect)) +
            (timer ? ' · ' + k[timer].toFixed(1) + ' s' : charges ? ' × ' + charges : '');
        }
      }
      if (!id && k.confirmed) {
        title = skills.name(k.sent);
        tip = both('Mengenai ', 'Hit ') + (arena.byId(k.struck)?.name || '');
      } else if (!id && k.fields.length && k.fields[0].life > 0 && !k.flash) {
        const field = k.fields[0];
        tip = title;
        title = skills.name(field.id) + ' · ' + field.life.toFixed(1) + ' s';
      }
      set('skillTitle', title);
      set('skillTip', tip);
      $('skillReadout').hidden = !title;
      const lock = k.locks[0],
        area = arena.pilots.find((q) => q !== p && !q.left && q.skill.pulse && Math.abs(q.s - p.s) < 14);
      let alert = '';
      if (lock) {
        const source = arena.byId(lock.from);
        const dir = lock.id === 20 ? (lock.dir === 1 ? ' →' : ' ←') : source?.x > p.x ? ' ↙' : ' ↘';
        const x = lock.left.toFixed(1);
        alert = (source?.name || '') + dir + ' · ' + skills.name(lock.id) + ' ' + x + ' s';
      } else if (area) alert = area.name + ' · ' + skills.name(24);
      else if (k.flash && k.event === 'hit')
        alert = (arena.byId(k.origin)?.name || '') + ' · ' + skills.name(k.effect);
      else if (k.flash && k.event === 'block') alert = both('Ditangkis!', 'Blocked!');
      else if (k.sealed || k.headwind || k.heavy || k.rain)
        alert = skills.name(k.sealed ? 22 : k.headwind ? 19 : k.heavy ? 21 : 28);
      if ((lock || area) && !warning) audio.play('warning');
      warning = !!(lock || area);
      set('skillAlert', alert);
      $('skillAlert').hidden = !alert;
    }
    return {
      draw,
      take() {
        const value = input;
        input = 0;
        return value;
      },
      reset() {
        cancel();
        input = 0;
      },
    };
  }
  S.skillUI = { setup, refresh, modeName };
})();
