(() => {
  'use strict';
  const S = window.SkyRush,
    $ = (id) => document.getElementById(id);
  const { t, both } = S;
  let metres;
  const body = document.body,
    keys = new Set(),
    canvas = $('view');
  const storageKey = 'ilyxx:skyrush:v1:';
  function read(key) {
    try {
      return localStorage.getItem(storageKey + key);
    } catch {
      return null;
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(storageKey + key, String(value));
      return true;
    } catch {
      return false;
    }
  }
  function timeString(seconds) {
    const n = Math.floor(seconds * 100),
      pad = (n) => String(n).padStart(2, '0');
    return pad(Math.floor(n / 6000)) + ':' + pad(Math.floor(n / 100) % 60) + '.' + pad(n % 100);
  }
  function label(el, text) {
    if (typeof text === 'string' && el.parentElement?.id !== 'tags' && el.id !== 'codeText') text = t(text);
    if (el.textContent !== String(text)) el.textContent = text;
  }
  function icon(button, ref, title) {
    title = t(title);
    button.querySelector('use').setAttribute('href', '#' + ref);
    button.setAttribute('aria-label', title);
    button.title = title;
  }
  function setLanguage(value) {
    S.language(value);
    metres = new Intl.NumberFormat(document.documentElement.lang);
    $('language').value = document.documentElement.lang;
  }
  setLanguage(read('language'));
  function loadProfile() {
    let raw;
    try {
      raw = JSON.parse(read('profile'));
    } catch {}
    // Version 1 wrote Senja as owned on every save because it used to be free.
    const owned = S.skins.map(
      ([, price], id) => !price || (raw?.owned?.[id] === true && (id !== 1 || raw?.version === 2)),
    );
    const skin = S.safeId(S.skins, raw?.skin);
    return {
      version: 2,
      seconds: Number.isFinite(raw?.seconds) && raw.seconds > 0 ? raw.seconds : 0,
      map: S.safeId(S.maps, raw?.map),
      skin: owned[skin] ? skin : 0,
      owned,
      coins: Number.isSafeInteger(raw?.coins) && raw.coins > 0 ? raw.coins : 0,
    };
  }
  let profile = loadProfile(),
    record = 0,
    dashRequest = false;
  const bestKey = (map) => (map ? 'best-map-' + map : 'best');
  function bestTime(map) {
    const best = Number(read(bestKey(map)));
    return Number.isFinite(best) && best > 0 ? best : 0;
  }
  let photoFrame,
    photoKey = '';
  function backdrop(map) {
    S.weekly.track(map);
    const track = S.maps[map],
      panel = $('menu');
    const theme = track.menu || {};
    if (body.dataset.map !== String(map)) {
      body.dataset.map = map;
      for (const key of ['near', 'disc', 'play', 'sky', 'rush']) {
        panel.style.setProperty(
          '--' + key,
          theme[key] || (key === 'disc' || key === 'sky' ? track.tint : ''),
        );
      }
      const rng = S.random(817 + map);
      $('breeze').replaceChildren(
        ...Array.from({ length: 12 }, () => {
          const fleck = document.createElement('i');
          fleck.style.cssText =
            'top:' +
            (12 + 73 * rng()) +
            '%;left:' +
            100 * rng() +
            '%;animation-delay:-' +
            rng() * 9 +
            's;animation-duration:' +
            (4 + 4 * rng()) +
            's';
          return fleck;
        }),
      );
    }
    cancelAnimationFrame(photoFrame);
    photoFrame = requestAnimationFrame(() => {
      if (state !== 'menu' || document.hidden) return;
      const target = $('scenery');
      const key = [map, target.clientWidth, target.clientHeight, preferences.quality].join('/');
      if (key === photoKey || !target.clientHeight) return;
      try {
        world ??= new S.World(canvas);
        world.photograph(map, target);
        target.dataset.track = map;
        photoKey = key;
        animate(target, 'expose');
      } catch (error) {
        target.classList.remove('expose');
        console.warn('Menu background unavailable', error);
      }
    });
  }
  function displayProfile() {
    record = bestTime(profile.map);
    if (!$('lobby').open) backdrop(profile.map);
    body.dataset.skin = profile.skin;
    label($('mapName'), S.maps[profile.map].name);
    label($('wallet'), profile.coins);
    label($('record'), record ? timeString(record) : '--:--.--');
  }
  function storeProfile() {
    const stored = save('profile', JSON.stringify(profile));
    displayProfile();
    return stored;
  }
  displayProfile();
  window.addEventListener('storage', (e) => {
    if (e.key === storageKey + 'profile') {
      profile = loadProfile();
      displayProfile();
    }
  });
  function pay() {
    if (race.paid || !race.player.time) return;
    race.paid = true;
    if (race.arena?.practice) {
      label($('soloPrize'), both('Latihan', 'Practice'));
      return;
    }
    if (!race.arena) S.weekly.finish(race);
    profile.seconds += race.player.time;
    profile.coins += race.coins + 5;
    const saved = storeProfile();
    label(
      $(room ? 'onlinePrize' : 'soloPrize'),
      '+' +
        (race.coins + 5) +
        both(' koin · ' + race.crashes + ' tabrakan', ' coins · Crashes ' + race.crashes) +
        (saved ? '' : both(' · Hanya sesi ini', ' · This session only')),
    );
  }
  const track = $('song'),
    playlist = $('playlist');
  const tracks = Array.from(playlist.options).slice(1);
  const composers = ['Kevin MacLeod', 'tcarisland', 'Emma_MA', 'MintoDog'];
  const volume = (id, fallback) => S.clamp(Number(read(id) ?? fallback), 0, 100);
  let musicVol = volume('musicVol', 55),
    sfxVol = volume('sfxVol', 68);
  let musicOn = read('music') !== 'off' && musicVol > 0,
    startedMusic = false;
  let current = tracks.findIndex((o) => o.value === read('track'));
  playlist.value = current < 0 ? 'auto' : tracks[current].value;
  current = Math.max(current, 0);
  function paintMusic() {
    $('music').classList.toggle('off', !musicOn);
    $('music').setAttribute('aria-pressed', String(musicOn));
    icon($('music'), 'musicNote', musicOn ? 'Matikan musik' : 'Aktifkan musik');
    $('bgm').value = musicOn ? musicVol : 0;
    label($('bgmVol'), $('bgm').value + '%');
    label($('nowPlaying'), tracks[current].textContent + ' · ' + composers[current]);
  }
  function music() {
    if (!musicOn || !startedMusic || document.hidden || (state === 'pause' && !$('settings').open)) {
      track.pause();
      return;
    }
    if (track.dataset.id !== tracks[current].value) {
      track.src = tracks[current].dataset.file;
      track.dataset.id = tracks[current].value;
    }
    track.loop = playlist.value !== 'auto';
    const level =
      (musicVol / 100) * (state === 'count' ? 0.56 : state === 'run' || $('settings').open ? 1 : 0.68);
    if (audio.bus) audio.bus.gain.setTargetAtTime(level, audio.ctx.currentTime, 0.035);
    else track.volume = level;
    if (track.paused) track.play().catch(() => {});
  }
  function chooseTrack() {
    save('track', playlist.value);
    paintMusic();
    unlock();
  }
  track.onended = () => {
    if (playlist.value !== 'auto') return;
    current = (current + 1) % tracks.length;
    paintMusic();
    music();
  };
  $('nextSong').onclick = () => {
    current = (current + 1) % tracks.length;
    if (playlist.value !== 'auto') playlist.value = tracks[current].value;
    chooseTrack();
  };
  playlist.onchange = () => {
    current = Math.max(
      0,
      tracks.findIndex((o) => o.value === playlist.value),
    );
    chooseTrack();
  };
  paintMusic();
  $('music').onclick = () => {
    musicOn = !musicOn;
    save('music', musicOn ? 'on' : 'off');
    paintMusic();
    unlock();
  };
  function unlock() {
    startedMusic = true;
    audio.start();
    music();
  }
  class Audio {
    enabled = read('audio') !== 'off' && sfxVol > 0;
    start() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        if (!this.ctx) {
          const c = (this.ctx = new AC()),
            gain = (this.gain = c.createGain());
          gain.connect(c.destination);
          gain.gain.value = 0;
          // Stream one track at a time. GainNode also gives mobile players an in-game volume control.
          if (location.protocol !== 'file:' || tracks[0].dataset.file.startsWith('data:')) {
            try {
              const source = c.createMediaElementSource(track);
              this.bus = c.createGain();
              this.bus.gain.value = 0;
              source.connect(this.bus).connect(c.destination);
            } catch {
              this.bus = null;
            }
          }
        }
        this.ctx.resume().catch(() => {});
        if (this.enabled) this.loadClips();
        this.sync();
      } catch {
        this.enabled = false;
        this.paint();
      }
    }
    // All cues share one decoded buffer. The MP3 ships with the game, including in file:// previews.
    loadClips() {
      const bank = S.sfx;
      if (!bank || this.buffer || this.loading) return;
      this.loading = true;
      let data;
      if (Uint8Array.fromBase64) data = Uint8Array.fromBase64(bank.mp3);
      else {
        const raw = atob(bank.mp3);
        data = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
      }
      // Keep the clips at their native 32 kHz (~6 MiB even on 96 kHz devices).
      const decoder = window.OfflineAudioContext ? new OfflineAudioContext(1, 1, 32000) : this.ctx;
      decoder.decodeAudioData(
        data.buffer,
        (buffer) => {
          this.loading = false;
          this.buffer = buffer;
          bank.mp3 = '';
          this.air(this.speed || 0);
          const cue = this.pending;
          this.pending = null;
          if (cue && performance.now() - cue.time < 450) this.play(cue.name);
        },
        (err) => {
          this.loading = false;
          this.pending = null;
          console.warn('Sky Rush SFX', err);
        },
      );
    }
    sync() {
      if (!this.ctx) return;
      const audible = this.enabled && !document.hidden;
      this.gain.gain.setTargetAtTime(audible ? sfxVol * 0.008 : 0, this.ctx.currentTime, 0.016);
      if (!audible) this.pending = null;
      this.air(this.speed || 0);
    }
    play(name) {
      if (!this.ctx || !this.enabled || document.hidden || !S.sfx?.clips[name]) return;
      if (!this.buffer) {
        this.pending = { name, time: performance.now() };
        return;
      }
      const now = this.ctx.currentTime;
      // A corrected network snapshot can report the same event twice in adjacent frames.
      if (this.last[name] > now - 0.085 || this.voices >= 6) return;
      this.last[name] = now;
      const [offset, duration] = S.sfx.clips[name];
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffer;
      src.connect(this.gain);
      this.voices++;
      src.onended = () => {
        this.voices--;
        src.disconnect();
      };
      src.start(now, offset, duration);
    }
    last = Object.create(null);
    voices = 0;
    air(speed) {
      this.speed = speed;
      if (!this.buffer) return;
      const c = this.ctx;
      if (!speed || !this.enabled || document.hidden) {
        if (!this.wind) return;
        const { source, level } = this.wind;
        this.wind = null;
        level.gain.setTargetAtTime(0, c.currentTime, 0.028);
        source.stop(c.currentTime + 0.17);
        return;
      }
      if (!this.wind) {
        const [start, length] = S.sfx.clips.wind;
        const source = c.createBufferSource(),
          level = c.createGain();
        level.gain.value = 0;
        source.buffer = this.buffer;
        source.loop = true;
        source.loopStart = start;
        source.loopEnd = start + length;
        source.connect(level).connect(this.gain);
        source.onended = () => {
          source.disconnect();
          level.disconnect();
        };
        source.start(c.currentTime, start);
        this.wind = { source, level, volume: 0 };
      }
      const volume = Math.min(0.76, speed * 0.0095);
      if (Math.abs(volume - this.wind.volume) < 0.012) return;
      this.wind.volume = volume;
      this.wind.level.gain.setTargetAtTime(volume, c.currentTime, 0.095);
    }
    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.start();
        this.play('test');
      } else this.sync();
      save('audio', this.enabled ? 'on' : 'off');
      this.paint();
    }
    paint() {
      $('sfx').value = this.enabled ? sfxVol : 0;
      label($('sfxVol'), $('sfx').value + '%');
      icon(
        $('sound'),
        this.enabled ? 'audio' : 'muted',
        this.enabled ? 'Matikan efek suara' : 'Aktifkan efek suara',
      );
    }
  }
  const audio = new Audio();
  audio.paint();
  $('sound').onclick = () => audio.toggle();
  const full = $('full');
  if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    full.hidden = false;
    full.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        full.hidden = true;
      }
    };
    document.addEventListener('fullscreenchange', () => {
      const on = !!document.fullscreenElement;
      icon(full, on ? 'shrink' : 'expand', on ? 'Keluar layar penuh' : 'Layar penuh');
    });
  }

  let world,
    race,
    state = 'menu',
    resumeState,
    previous,
    remaining,
    boostFlash;
  let pointer = null,
    stickX = 0,
    stickY = 0;
  const coarse = matchMedia('(pointer: coarse)');
  const isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  function detectTouch() {
    body.classList.toggle(
      'mobile',
      isPhone || coarse.matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches),
    );
  }
  detectTouch();
  coarse.addEventListener?.('change', detectTouch);
  const stick = $('stick'),
    knob = $('knob'),
    course = $('course');
  const localX = (e) => (S.rotated ? e.clientY : e.clientX);
  const localY = (e) => (S.rotated ? innerWidth - e.clientX : e.clientY);
  let originX = 0,
    originY = 0,
    radius = 0;
  function resetStick() {
    const active = pointer;
    pointer = null;
    if (active !== null && course.hasPointerCapture(active)) course.releasePointerCapture(active);
    stickX = stickY = 0;
    knob.style.transform = '';
    stick.classList.remove('held');
    stick.style.removeProperty('left');
    stick.style.removeProperty('top');
  }
  const skillControls = S.skillUI.setup(
    () => race,
    () => state === 'run' && !document.querySelector('dialog[open]'),
    audio,
  );
  let soloSkills = false,
    practiceSkill = 0;
  S.skillUI.refresh();
  function release() {
    skillControls.reset();
    dashRequest = false;
    keys.clear();
    resetStick();
  }
  function drag(e) {
    if (e.pointerId !== pointer) return;
    const x = localX(e) - originX,
      y = localY(e) - originY;
    const length = Math.max(radius, Math.hypot(x, y));
    knob.style.transform = 'translate3d(' + (x * radius) / length + 'px,' + (y * radius) / length + 'px,0)';
    [stickX, stickY] = S.analog(x / length, -y / length);
  }
  course.addEventListener('pointerdown', (e) => {
    if (
      !body.classList.contains('mobile') ||
      !['count', 'run'].includes(state) ||
      pointer !== null ||
      e.target.closest('button') ||
      e.button !== 0 ||
      localX(e) > course.clientWidth / 2
    )
      return;
    e.preventDefault();
    pointer = e.pointerId;
    course.setPointerCapture(pointer);
    originX = localX(e);
    originY = localY(e);
    radius = Math.max(1, stick.offsetWidth * 0.34);
    stick.style.left = originX + 'px';
    stick.style.top = originY + 'px';
    stick.classList.add('held');
    drag(e);
  });
  course.addEventListener('pointermove', drag);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    course.addEventListener(type, (e) => {
      if (e.pointerId === pointer) resetStick();
    });

  const preferences = (S.preferences = {
    quality: ['auto', 'eco', 'high'].includes(read('quality')) ? read('quality') : 'auto',
    reduced: read('reduced') === 'on',
    landscape: read('landscape') !== 'off',
  });
  body.classList.toggle('reduced', preferences.reduced);
  let autoFull = false,
    requested = false,
    locked = false;
  // Some browsers cannot lock orientation. Rotate the entire playfield, including
  // controls, and transform input back into the same logical landscape space.
  function rotation() {
    const rotated = preferences.landscape && body.classList.contains('mobile') && innerHeight > innerWidth;
    if (rotated !== S.rotated) {
      S.rotated = rotated;
      body.classList.toggle('turned', rotated);
      release();
    }
  }
  async function turnPhone() {
    if (!preferences.landscape || !body.classList.contains('mobile') || requested) return;
    requested = true;
    try {
      if (
        navigator.userActivation?.isActive &&
        !document.fullscreenElement &&
        document.fullscreenEnabled &&
        screen.orientation?.lock
      ) {
        await document.documentElement.requestFullscreen();
        autoFull = true;
      }
      if (requested && screen.orientation?.lock) {
        await screen.orientation.lock('landscape');
        locked = true;
      }
    } catch {
      // Some devices allow fullscreen but only support the CSS landscape view.
      // Avoid exiting and entering fullscreen again on every tap.
      if (!autoFull) requested = false;
    }
    if (!preferences.landscape) restorePhone();
  }
  function restorePhone() {
    requested = false;
    if (locked) {
      try {
        screen.orientation.unlock();
      } catch {}
      locked = false;
    }
    if (autoFull && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    autoFull = false;
  }
  rotation();
  turnPhone();
  window.addEventListener('pageshow', rotation);
  document.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest('.home,#full,dialog') && body.classList.contains('mobile') && !locked)
        turnPhone();
    },
    { passive: true },
  );
  function settings() {
    audio.paint();
    paintMusic();
    $('reduced').checked = preferences.reduced;
    $('landscape').checked = preferences.landscape;
    $('quality').value = preferences.quality;
    show('settings');
    unlock();
  }
  $('settingsBtn').onclick = $('pauseSettings').onclick = settings;
  $('language').onchange = (e) => {
    setLanguage(e.target.value);
    S.skillUI.refresh();
    save('language', e.target.value);
    displayProfile();
    audio.paint();
    paintMusic();
    icon($('pauseKey'), 'pause', 'Jeda');
    const on = !!document.fullscreenElement;
    icon(full, on ? 'shrink' : 'expand', on ? 'Keluar layar penuh' : 'Layar penuh');
  };
  $('quality').onchange = (e) => {
    preferences.quality = e.target.value;
    save('quality', preferences.quality);
    if (world) world.quality = 1;
  };
  $('sfx').oninput = () => {
    const value = $('sfx').valueAsNumber;
    audio.enabled = value > 0;
    if (value) sfxVol = value;
    save('audio', audio.enabled ? 'on' : 'off');
    save('sfxVol', sfxVol);
    audio.start();
    audio.paint();
  };
  $('sfx').onchange = () => audio.play('test');
  $('bgm').oninput = () => {
    const value = $('bgm').valueAsNumber;
    musicOn = value > 0;
    if (value) musicVol = value;
    save('music', musicOn ? 'on' : 'off');
    save('musicVol', musicVol);
    paintMusic();
    music();
  };
  $('reduced').onchange = (e) => {
    preferences.reduced = e.target.checked;
    save('reduced', preferences.reduced ? 'on' : 'off');
    body.classList.toggle('reduced', preferences.reduced);
  };
  $('landscape').onchange = (e) => {
    preferences.landscape = e.target.checked;
    save('landscape', preferences.landscape ? 'on' : 'off');
    if (preferences.landscape) turnPhone();
    else restorePhone();
    rotation();
    world?.resize();
    if (state === 'menu') backdrop(profile.map);
  };
  $('done').onclick = () => $('settings').close();
  $('settings').onclose = () => {
    music();
    if (world) {
      world.resize();
      if (state === 'pause') draw(0);
    }
    if (state === 'pause') $('resume').focus();
    if (state === 'menu') backdrop(profile.map);
  };
  const directions = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
  };
  function held(dir) {
    for (const k of keys) if (directions[k] === dir) return 1;
    return 0;
  }
  function input() {
    if (!keys.size) return [stickX, stickY];
    const x = held('right') - held('left'),
      y = held('up') - held('down'),
      n = Math.hypot(x, y) || 1;
    return [x / n, y / n];
  }
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if ($('settings').open) return;
    if (document.querySelector('dialog[open]')) {
      if (state === 'pause' && e.code === 'KeyP' && !e.repeat) resume();
      return;
    }
    if (state === 'preview') {
      if (e.repeat) return;
      if (e.code === 'Escape') menu();
      if (e.code === 'ArrowLeft') cycle(-1);
      if (e.code === 'ArrowRight') cycle(1);
      return;
    }
    if (e.code === 'Space' && ['run', 'count'].includes(state)) {
      e.preventDefault();
      if (!e.repeat) dash();
      return;
    }
    if (directions[e.code] && (state === 'run' || state === 'count')) {
      e.preventDefault();
      keys.add(e.code);
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyM') audio.toggle();
    if (e.code === 'KeyF' && !full.hidden) full.click();
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      pause();
    }
    if (state === 'menu' && (e.code === 'Enter' || e.code === 'Space') && e.target === body) {
      e.preventDefault();
      openOnline();
    }
  });
  document.addEventListener('keyup', (e) => keys.delete(e.code));

  // The menu and modal screens do not run the WebGL loop.
  function mode(name) {
    if (name !== 'preview') endTransition();
    body.dataset.state = state = name;
    const wasTurned = S.rotated;
    rotation();
    if (wasTurned !== S.rotated) world?.resize();
    $('showcase').hidden = name !== 'preview';
    music();
    $('course').hidden = name === 'menu';
    $('menu').hidden = name !== 'menu';
    if (name === 'menu') {
      backdrop(profile.map);
      S.weekly.showMenu(profile.map);
    } else S.weekly.hideMenu();
    icon($('pauseKey'), room ? 'close' : 'pause', room ? 'Keluar balapan' : 'Jeda');
    $('pauseKey').hidden = name !== 'count' && name !== 'run';
  }
  function show(id, focus) {
    const box = $(id);
    if (!box.open) box.showModal();
    $(focus)?.focus({ preventScroll: true });
  }
  function closeBox() {
    document.querySelector('dialog[open]')?.close();
  }
  function stop() {
    world?.renderer.setAnimationLoop(null);
    release();
    audio.air(0);
    previous = null;
  }
  function menu() {
    stop();
    closeBox();
    mode('menu');
    $('multi').focus({ preventScroll: true });
  }
  let cursor = 0,
    preview = '',
    showTime = 0;
  let transitionTimer;
  const outgoing = $('mapSlide');
  function endTransition() {
    clearTimeout(transitionTimer);
    $('menu').classList.remove('depart');
    $('showcase').classList.remove('arrive');
    canvas.classList.remove('enterTrack');
    $('pickName').classList.remove('enterName');
    if (!outgoing.hidden) {
      outgoing.hidden = true;
      outgoing.width = outgoing.height = 1;
    }
  }
  function captureTrack() {
    endTransition();
    // Draw and copy within the same frame. The WebGL buffer is discarded between frames.
    world.draw(race, 0, false, $('target'), 0, preview);
    outgoing.width = canvas.width;
    outgoing.height = canvas.height;
    outgoing.getContext('2d', { alpha: false }).drawImage(canvas, 0, 0);
  }
  function slideTrack(direction) {
    $('course').style.setProperty('--direction', direction);
    canvas.classList.remove('reveal');
    $('pickName').classList.remove('slide');
    outgoing.hidden = false;
    animate(outgoing, 'exitTrack');
    animate(canvas, 'enterTrack');
    animate($('pickName'), 'enterName');
    transitionTimer = setTimeout(endTransition, 490);
  }
  function cycle(step) {
    const isSkin = preview === 'skin',
      items = isSkin ? S.skins : S.maps;
    if (!step && items.length === 0) return;
    const slide = !isSkin && step !== 0 && !world.motion.matches;
    if (slide) captureTrack();
    cursor = (cursor + step + items.length) % items.length;
    const skin = isSkin ? cursor : profile.skin,
      map = isSkin ? profile.map : cursor;
    race = new S.Race(null, map, skin);
    race.player.s = isSkin ? 161 : S.maps[map].preview;
    race.player.y = isSkin ? 8 : 7;
    race.rivals = [];
    world.configure(race);
    world.reset();
    world.draw(race, 0, false, $('target'), 0, preview);
    const pick = $('select'),
      active = (isSkin ? profile.skin : profile.map) === cursor;
    const price = isSkin ? S.skins[skin][1] : 0;
    const owned = !isSkin || profile.owned[skin];
    const target = isSkin ? S.skins[skin][2] || 0 : 0;
    const timeLocked = !owned && profile.seconds < target;
    const money = metres.format(price) + both(' koin', ' coins');
    const minutes = Math.floor(profile.seconds / 60);
    const remaining = Math.ceil((target - profile.seconds) / 60);
    pick.disabled = !owned && (profile.coins < price || timeLocked);
    label(
      pick,
      active
        ? 'Kembali ke menu'
        : owned
          ? isSkin
            ? 'Pakai skin'
            : 'Pilih lintasan'
          : timeLocked
            ? both('Terkunci · ' + remaining + ' menit lagi', 'Locked · ' + remaining + ' min left')
            : pick.disabled
              ? both(
                  'Kurang ' + metres.format(price - profile.coins) + ' koin',
                  'Need ' + metres.format(price - profile.coins) + ' more',
                )
              : both('Beli & pakai · ', 'Buy & equip · ') + money,
    );
    label($('pickName'), isSkin ? S.skins[skin][0] : S.maps[map].name);
    label(
      $('description'),
      !isSkin
        ? S.maps[map].info
        : owned
          ? active
            ? 'Sedang dipakai'
            : 'Sudah dimiliki'
          : money +
            (target
              ? both(' · Waktu balap ', ' · Race time ') +
                Math.min(180, minutes) +
                both(' / 180 menit', ' / 180 min')
              : ''),
    );
    const traits = [
      ['Bulu biru alami', 'Natural blue feathers'],
      ['Percikan jingga', 'Amber sparks'],
      ['Kelopak ungu', 'Violet petals'],
      ['Daun dan jejak hijau', 'Leaf trails'],
      ['Kristal dan kabut es', 'Ice crystals and mist'],
      ['Bintang dan orbit ungu', 'Stars and violet orbits'],
      ['Sayap emas dan lingkar surya', 'Golden wings and sun halo'],
    ];
    label($('trait'), isSkin ? both(...traits[skin]) : '');
    label($('heading'), isSkin ? 'Pilih Skin' : 'Pilih Lintasan');
    const list = $('optionsList');
    list.replaceChildren(
      ...items.map((item, i) => {
        const b = document.createElement('button');
        b.style.setProperty('--swatch', isSkin ? S.swatch(i) : item.tint);
        b.setAttribute('aria-label', t(isSkin ? item[0] : item.name));
        b.setAttribute('aria-pressed', String(cursor === i));
        if (isSkin) {
          b.dataset.locked = String(!profile.owned[i]);
          b.title =
            t(item[0]) +
            ' · ' +
            (profile.owned[i] ? t('Sudah dimiliki') : metres.format(item[1]) + both(' koin', ' coins'));
        }
        b.onclick = () => cycle(i - cursor);
        return b;
      }),
    );
    const choice = list.children[cursor];
    list.scrollLeft = choice.offsetLeft + choice.offsetWidth / 2 - list.clientWidth / 2;
    if (slide) slideTrack(Math.sign(step));
    else {
      animate($('pickName'), 'slide');
      animate(canvas, 'reveal');
    }
    audio.play('pick');
  }
  function showroom(ms) {
    if (state !== 'preview' || ms - showTime < 32) return;
    const dt = S.clamp((ms - showTime) / 1000, 0, 0.066);
    showTime = ms;
    world.draw(race, dt, false, $('target'), 0, preview);
  }
  function previewChoice(kind) {
    unlock();
    try {
      if (!world) world = new S.World(canvas);
      mode('preview');
      if (kind === 'map' && !world.motion.matches) {
        $('menu').classList.add('depart');
        $('showcase').classList.add('arrive');
        transitionTimer = setTimeout(endTransition, 620);
      }
      preview = kind;
      cursor = kind === 'skin' ? profile.skin : profile.map;
      cycle(0);
      showTime = performance.now();
      if (!world.motion.matches) world.renderer.setAnimationLoop(showroom);
    } catch (e) {
      console.error(e);
      problem('Tidak bisa membuka pratinjau 3D. Periksa dukungan WebGL 2.');
    }
  }
  $('skins').onclick = () => previewChoice('skin');
  $('maps').onclick = () => previewChoice('map');
  $('prev').onclick = () => cycle(-1);
  $('next').onclick = () => cycle(1);
  $('backMenu').onclick = menu;
  $('select').onclick = () => {
    if (preview === 'skin') {
      if (!profile.owned[cursor]) {
        const price = S.skins[cursor][1];
        if (price > profile.coins || profile.seconds < (S.skins[cursor][2] || 0)) return cycle(0);
        profile.coins -= price;
        profile.owned[cursor] = true;
      }
      profile.skin = cursor;
    } else profile.map = cursor;
    storeProfile();
    audio.play('select');
    menu();
  };
  let swipe;
  $('showcase').addEventListener('pointerdown', (e) => {
    if (!e.target.closest('button') && e.isPrimary) {
      swipe = { x: localX(e), id: e.pointerId };
      $('showcase').setPointerCapture(e.pointerId);
    }
  });
  $('showcase').addEventListener('pointerup', (e) => {
    if (swipe?.id === e.pointerId && Math.abs(localX(e) - swipe.x) > 44) cycle(localX(e) < swipe.x ? 1 : -1);
    swipe = null;
  });
  function animate(el, style) {
    el.classList.remove(style);
    void el.offsetWidth;
    el.classList.add(style);
  }
  function problem(text) {
    menu();
    label($('problem'), text);
    show('errorBox');
  }
  function start() {
    if (state === 'run' || state === 'count') return;
    stop();
    closeBox();
    unlock();
    turnPhone();
    try {
      if (!world) world = new S.World(canvas);
      if (world.renderer.getContext().isContextLost()) {
        problem('Tampilan 3D sedang dipulihkan. Coba lagi sebentar.');
        return;
      }
      world.reset();
      race = new S.Race(null, profile.map, profile.skin);
      if (soloSkills) new S.Arena([race], true, practiceSkill);
      world.configure(race);
      packet = null;
      remaining = 3;
      boostFlash = 0;
      if (!race.arena) S.weekly.begin(race);
      mode('count');
      $('pulse').hidden = true;
      $('wind').classList.remove('active');
      $('count').textContent = '3';
      $('start').blur();
      draw(0);
      audio.play('count');
      world.renderer.setAnimationLoop(frame);
    } catch (e) {
      console.error(e);
      problem('Sky Rush memerlukan WebGL 2. Buka di browser dengan akselerasi grafis aktif, lalu coba lagi.');
    }
  }
  function pause(manual = true) {
    if (room) {
      if (manual && ['count', 'run'].includes(state)) askLeave();
      return;
    }
    if (state !== 'run' && state !== 'count') return;
    resumeState = state;
    stop();
    mode('pause');
    show('paused', 'resume');
  }
  function resume() {
    if (state !== 'pause') return;
    if (world.renderer.getContext().isContextLost()) return;
    closeBox();
    mode(resumeState);
    audio.start();
    previous = null;
    world.renderer.setAnimationLoop(frame);
  }
  function finish() {
    stop();
    mode('result');
    const rank = race.position,
      first = rank === 1;
    label(
      $('resultTitle'),
      first ? 'Juara 1!' : both('Posisi ' + rank + ' dari 4', 'Place ' + rank + ' of 4'),
    );
    $('total').textContent = timeString(race.elapsed);
    $('collected').textContent = race.hits + ' / ' + S.rings.length;
    $('combo').textContent = '×' + race.peak;
    if (race.arena) {
      label($('best'), race.arena.practice ? both('Latihan', 'Practice') : S.skillUI.modeName(true));
    } else if (!record || race.elapsed < record) {
      record = race.elapsed;
      $('record').textContent = timeString(record);
      label($('best'), save(bestKey(race.map), record) ? 'Rekor baru!' : 'Rekor sesi ini');
    } else $('best').textContent = t('Rekor terbaik') + ' ' + timeString(record);
    audio.play(first ? 'win' : 'result');
    show('result', 'again');
  }
  function gate(hit, gate, event) {
    if (!event && !hit) return;
    const kind = gate && S.ringset[gate.type];
    const crash = event === 'crash',
      dash = event === 'dash',
      blocked = event === 'blocked';
    const color = crash ? '#ff4c5b' : blocked ? '#65ffaa' : dash ? '#ffef6b' : kind.color;
    const name = crash
      ? 'Melambat!'
      : blocked
        ? 'Terlindungi!'
        : dash
          ? 'Super boost!'
          : t(kind.name) + '  +' + kind.coins;
    boostFlash = crash ? 1.28 : 0.96;
    world.burst(color);
    $('course').style.setProperty('--fx', color);
    $('course').classList.toggle('crash', crash);
    const p = $('pulse');
    p.querySelector('use').setAttribute(
      'href',
      crash ? '#close' : blocked || gate?.type === 3 ? '#shield' : '#bolt',
    );
    p.querySelector('b').textContent = t(name) + (!event && race.chain > 1 ? '   ×' + race.chain : '');
    p.hidden = false;
    animate(p, 'pop');
    animate($('impact'), 'burst');
    if (crash) audio.play(race.crashes % 2 ? 'crash' : 'crash2');
    else audio.play(dash ? 'dash' : blocked ? 'block' : 'ring' + gate.type);
  }
  function dash() {
    if (
      state === 'run' &&
      race.energy === S.energyCost &&
      !race.player.skill?.sealed &&
      !race.player.slow &&
      !race.player.dash
    )
      dashRequest = true;
  }
  $('dash').onpointerdown = (e) => {
    e.preventDefault();
    dash();
  };
  $('dash').onclick = dash;
  function boostHud(p) {
    const charge = p.dash ? p.dash / 1.95 : p.slow ? p.slow / 1.35 : p.boost / (p.duration || 1);
    $('charge').style.width = charge * 100 + '%';
    $('wind').classList.toggle('active', p.boost > 0 || p.dash > 0);
    $('wind').classList.toggle('hyper', p.dash > 0);
    $('guard').hidden = !p.shield;
    const ready = race.energy === S.energyCost && !p.skill?.sealed && !p.slow && !p.dash;
    $('dash').disabled = !ready;
    label($('chargeText'), p.dash ? 'BOOST' : race.energy + ' / ' + S.energyCost);
    $('dash').style.setProperty('--fuel', (race.energy * 100) / S.energyCost + '%');
    label($('earned'), race.coins);
    $('danger').hidden = !race.obstacles.some(
      (h) => h.s - p.s > 0 && h.s - p.s < 48 && Math.hypot(p.x - h.x, p.y - h.y) < h.r + 0.28,
    );
  }
  let flight = 0,
    packet = null;
  function celebrate() {
    if (state !== 'run') return;
    closeBox();
    release();
    mode('victory');
    audio.air(0);
    pay();
    flight = 0.001;
    label($('flightTime'), timeString(race.player.time));
    $('skip').focus({ preventScroll: true });
    audio.play('finish');
    world.burst('#ffe34c');
  }
  function complete() {
    if (state !== 'victory') return;
    mode('present');
    if (room && packet) results(...packet);
    else finish();
    packet = null;
  }
  $('skip').onclick = complete;
  const random = S.random(441);
  for (let i = 0; i < 58; i++) {
    const confetti = document.createElement('i');
    confetti.style.cssText =
      'left:' +
      random() * 100 +
      '%;background:' +
      ['#fff85f', '#ff4768', '#47fff3', '#fff', '#a870ff'][i % 5] +
      ';animation-delay:' +
      random() * 0.64 +
      's;animation-duration:' +
      (1 + random() * 1.35) +
      's';
    $('confetti').append(confetti);
  }
  for (let i = 0; i < 28; i++) {
    const d = document.createElement('i');
    d.style.setProperty('--a', i * 137.5 + 'deg');
    d.style.animationDelay = -i * 0.071 + 's';
    $('wind').append(d);
  }
  const dots = document.querySelectorAll('.rail i');
  function draw(dt) {
    const p = race.player,
      progress = (100 * p.s) / S.length + '%';
    if (room && room.phase === 'racing') room.smooth(dt);
    world.draw(race, dt, state === 'run', $('target'));
    positions();
    label($('fieldSize'), '/ ' + (1 + race.rivals.length));
    label($('position'), room ? room.position : race.position);
    label($('speed'), Math.round(p.speed * 3.6));
    label($('hits'), race.hits + ' / ' + S.rings.length);
    label($('clock'), timeString(race.elapsed));
    label($('meters'), metres.format(Math.floor(p.s)) + ' / ' + metres.format(S.length) + ' m');
    $('progress').style.width = progress;
    $('you').style.left = progress;
    dots.forEach((el, i) => {
      const r = race.rivals[i];
      el.hidden = !r || r.left;
      if (!el.hidden) {
        el.style.left = (100 * r.s) / S.length + '%';
        el.style.background = colors[r.id];
      }
    });
    boostHud(p);
    skillControls.draw(race);
    $('hud').classList.toggle('launch', p.s < 20);
    $('pulse').hidden = boostFlash <= 0;
    if (state === 'run') audio.air(p.speed);
  }
  function frame(ms) {
    if (state === 'victory') {
      const dt = S.clamp((ms - previous) / 1000, 0, 0.1);
      previous = ms;
      flight += dt;
      if (!world.motion.matches) world.draw(race, dt, false, $('target'), flight);
      if (flight > (world.motion.matches ? 0.55 : 2.6)) queueMicrotask(complete);
      return;
    }
    if (state !== 'run' && state !== 'count') return;
    const dt = previous == null ? 0 : S.clamp((ms - previous) / 1000, 0, 0.1);
    previous = ms;
    if (state === 'count') {
      const last = Math.ceil(remaining);
      remaining = room ? Math.min(3, (room.launch - performance.now()) / 1000) : remaining - dt;
      const now = Math.max(0, Math.ceil(remaining));
      if (now !== last) {
        label($('count'), now || 'GO!');
        animate($('count'), 'tick');
        audio.play(now ? 'count' : 'go');
        if (!now) mode('run');
      }
    } else {
      boostFlash -= dt;
      const [x, y] = input();
      const activate = dashRequest;
      dashRequest = false;
      if (room) {
        room.advance(x, y, gate, activate, skillControls.take());
        if (state !== 'run') return;
      } else race.step(dt, x, y, gate, activate, skillControls.take());
      if (race.elapsed > 0.6) label($('count'), '');
    }
    draw(dt);
    if (!room && race.player.time !== null) celebrate();
  }
  // Online lobby and match lifecycle.
  let room = null,
    lastTable = '';
  const colors = ['#16baff', '#ff6b37', '#ca69ff', '#62e66b'];
  const tags = document.querySelectorAll('#tags b');
  const roomCode = $('codeEntry'),
    nickname = $('nickname');
  function syncName() {
    const player = window.IlyxxID?.get();
    nickname.readOnly = true;
    nickname.value = player?.name || '';
    label($('pilotLabel'), player ? 'Ilyxx ID' : 'Nama pemain');
  }
  syncName();
  window.addEventListener('ilyxx:profile', syncName);
  S.weekly.showMenu(profile.map);
  $('leaders').onclick = () => S.weekly.open(profile.map);
  $('rankClose').onclick = () => $('weekly').close();
  function pending(value, message = '') {
    for (const id of [
      'publicPlay',
      'createRoom',
      'joinRoom',
      'nickname',
      'codeEntry',
      'onlineMap',
      'onlineSkin',
      'onlineMode',
    ])
      $(id).disabled = value;
    label($('netMessage'), message);
  }
  function choices(map, skin, mapId, skinId) {
    const tracks = $(map),
      wardrobe = $(skin);
    const signature = profile.owned.join('') + document.documentElement.lang;
    if (wardrobe.dataset.list !== signature) {
      tracks.replaceChildren(...S.maps.map((m, i) => new Option(t(m.name), String(i))));
      wardrobe.replaceChildren(
        ...S.skins.flatMap(([name], i) => (profile.owned[i] ? [new Option(t(name), String(i))] : [])),
      );
      wardrobe.dataset.list = signature;
    }
    tracks.value = String(mapId);
    wardrobe.value = String(skinId);
  }
  $('onlineMap').onchange = (e) => {
    profile.map = Number(e.target.value);
    storeProfile();
  };
  $('onlineSkin').onchange = (e) => {
    const skin = Number(e.target.value);
    if (profile.owned[skin]) {
      profile.skin = skin;
      storeProfile();
    }
  };
  $('modeChoice').onchange = (e) => room?.choose('abilities', e.target.value === '1');
  $('courseChoice').onchange = (e) => {
    if (!room || (!room.host && !room.public)) return;
    profile.map = Number(e.target.value);
    storeProfile();
    room.choose('map', profile.map);
  };
  $('skinChoice').onchange = (e) => {
    const skin = Number(e.target.value);
    if (!profile.owned[skin] || !room) return;
    profile.skin = skin;
    storeProfile();
    room.choose('skin', skin);
  };
  function openOnline(message = '') {
    syncName();
    choices('onlineMap', 'onlineSkin', profile.map, profile.skin);
    closeBox();
    pending(false, message);
    show('connect', roomCode.value ? 'joinRoom' : 'publicPlay');
  }
  function leave() {
    const prev = room;
    room = null;
    prev?.close();
    menu();
    if (location.hash.startsWith('#balap='))
      history.replaceState(null, '', location.pathname + location.search);
  }
  let searches = 0;
  function findRivals(asHost = true) {
    if (room) return;
    if (++searches > 9) {
      openOnline('Tidak bisa menemukan ruang. Coba lagi sebentar.');
      return;
    }
    if (!$('connect').open) {
      closeBox();
      mode('menu');
      show('connect');
    }
    pending(true, 'Mencari ruang publik…');
    const candidate = new S.Room(nickname.value, asHost ? null : 'public', onlineEvent, true, {
      ...profile,
      abilities: $('onlineMode').value === '1',
    });
    room = candidate;
    try {
      candidate.connect();
    } catch {
      candidate.close();
      room = null;
      openOnline('Tidak dapat menyambung ke layanan multiplayer.');
    }
  }
  function connect(host, auto = false) {
    if (room) return;
    const name = nickname.value.trim(),
      code = roomCode.value.toUpperCase().trim();
    if (!name) {
      pending(false, 'Isi nama panggilanmu dulu.');
      nickname.focus();
      return;
    }
    if (!host && !/^[A-Z2-9]{6}$/.test(code)) {
      pending(false, 'Masukkan 6 karakter kode ruang.');
      roomCode.focus();
      return;
    }
    turnPhone();
    unlock();
    if (auto) {
      searches = 0;
      findRivals();
      return;
    }
    pending(true, host ? 'Membuat ruang…' : 'Menyambungkan ke ruang…');
    try {
      room = new S.Room(name, host ? null : code, onlineEvent, false, {
        ...profile,
        abilities: $('onlineMode').value === '1',
      });
      room.connect();
    } catch (e) {
      console.error(e);
      leave();
      openOnline('Tidak dapat memulai koneksi WebRTC.');
    }
  }
  function row(person, note, place = '') {
    const div = document.createElement('div'),
      dot = document.createElement('i');
    const title = document.createElement('span'),
      detail = document.createElement('small');
    dot.style.background = colors[person.id];
    if (person.id === room.id) div.className = 'me';
    title.textContent = person.name + (person.id === room.id ? both(' (kamu)', ' (you)') : '');
    detail.textContent = t(note);
    div.append(place, dot, title, detail);
    return div;
  }
  function showRoom() {
    if (!room) return;
    if (!$('lobby').open) {
      closeBox();
      show('lobby');
    }
    const people = room.people,
      me = people.find((p) => p.id === room.id);
    const quick = room.public;
    choices('courseChoice', 'skinChoice', quick ? me.vote : room.map, me.skin);
    $('courseChoice').disabled = !quick && !room.host;
    $('modeChoice').disabled = !quick && !room.host;
    $('modeChoice').value = (quick ? me.modeVote : room.abilities) ? '1' : '0';
    label($('voting'), quick ? 'Pilihanmu' : 'Lintasan');
    label(
      $('mapRule'),
      quick
        ? both(
            'Seri mode memilih Klasik. Seri lintasan mengikuti host.',
            'Mode ties use Classic. Host breaks track ties.',
          )
        : room.host
          ? both(
              'Ganti mode atau lintasan untuk meminta pemain bersiap lagi.',
              'Changing mode or track resets readiness.',
            )
          : both('Host memilih mode dan lintasan.', 'Host selects mode and track.'),
    );
    backdrop(room.map);
    label($('lobbyMap'), t(S.maps[room.map].name) + ' · ' + S.skillUI.modeName(room.abilities));
    $('lobby').querySelector('.room-code').hidden = quick;
    $('lobby').querySelector('.copy').hidden = quick;
    $('publicInfo').hidden = $('searchLine').hidden = !quick;
    $('ready').hidden = quick;
    label($('roomTitle'), quick ? 'Balap Publik' : 'Ruang Balap');
    label($('playerCount'), people.length + ' / 4');
    $('copyURL').hidden = location.protocol === 'file:';
    label($('codeText'), quick ? '' : room.code);
    $('members').replaceChildren(
      ...people.map((p) =>
        row(
          p,
          quick
            ? t(S.maps[p.vote].name) + ' · ' + S.skillUI.modeName(p.modeVote)
            : p.id === 0
              ? 'Host'
              : p.ready
                ? 'Siap'
                : 'Belum siap',
        ),
      ),
    );
    if (quick) {
      label(
        $('roomMessage'),
        people.length < 2
          ? 'Mencari lawan… Balapan mulai otomatis setelah ada pemain lain.'
          : both(
              'Mulai otomatis dalam ' +
                Math.max(0, Math.ceil((room.until - performance.now()) / 1000)) +
                ' detik',
              'Race starts in ' + Math.max(0, Math.ceil((room.until - performance.now()) / 1000)) + 's',
            ),
      );
      return;
    }
    const all = people.every((p) => p.ready);
    label($('ready'), room.host ? 'Mulai Balap' : me?.ready ? 'Batal Siap' : 'Siap');
    $('ready').disabled = room.host && (people.length < 2 || !all);
    label(
      $('roomMessage'),
      people.length < 2
        ? 'Bagikan kode ke teman untuk mulai.'
        : room.host
          ? all
            ? 'Semua siap terbang!'
            : 'Tunggu semua pemain siap.'
          : me?.ready
            ? 'Menunggu host memulai balapan.'
            : 'Tekan Siap saat kamu siap terbang.',
    );
  }
  async function copy(button, value) {
    const title = button.textContent;
    button.disabled = true;
    try {
      if (!navigator.clipboard) throw Error('Clipboard unavailable');
      await navigator.clipboard.writeText(value);
      label(button, 'Disalin!');
    } catch {
      const sel = window.getSelection(),
        r = document.createRange();
      r.selectNodeContents($('codeText'));
      sel.removeAllRanges();
      sel.addRange(r);
      label($('roomMessage'), 'Salin kode yang disorot dan kirim ke teman.');
    }
    setTimeout(() => {
      label(button, title);
      button.disabled = false;
    }, 1300);
  }
  function prepare(r) {
    stop();
    closeBox();
    try {
      if (!world) world = new S.World(canvas);
      if (world.renderer.getContext().isContextLost()) throw Error('WebGL context lost');
      world.reset();
      race = r;
      world.configure(race);
      packet = null;
      label($('onlinePrize'), '');
      remaining = 3;
      boostFlash = 0;
      lastTable = '';
      $('pulse').hidden = true;
      mode('loading');
      label($('count'), '…');
      draw(0);
    } catch (e) {
      console.error(e);
      leave();
      problem('Gagal menyiapkan lintasan. Periksa dukungan WebGL 2 di browser ini.');
    }
  }
  function results(rows, final) {
    if (!room) return;
    if (state === 'victory' || (state === 'run' && race.player.time)) {
      packet = [rows, final];
      if (state === 'run') celebrate();
      return;
    }
    const ranked = rows
      .slice()
      .sort(
        (a, b) =>
          (a.time ?? Infinity) - (b.time ?? Infinity) ||
          Number(a.left) - Number(b.left) ||
          b.s - a.s ||
          a.id - b.id,
      );
    const own = ranked.find((r) => r.id === room.id);
    if (final && !race.arena) S.weekly.opponents(race, room, rows);
    const tied = (p, q) => p.time && q.time && timeString(p.time) === timeString(q.time);
    const place = (p) => 1 + ranked.findIndex((r) => r === p || tied(r, p));
    const myPlace = place(own);
    const shared = ranked.some((r) => r !== own && tied(own, r));
    const key = ranked.map((p) => [p.id, p.time, p.left, Math.round(p.s)]).join() + final;
    if (key === lastTable) return;
    lastTable = key;
    if (state !== 'result') {
      closeBox();
      mode('result');
      release();
      audio.air(0);
      queueMicrotask(() => {
        if (state === 'result') world.renderer.setAnimationLoop(null);
      });
      show('podium');
    }
    $('standings').replaceChildren(
      ...ranked.map((p) => {
        const who = room.pilots.get(p.id).player;
        return row(
          who,
          p.time ? timeString(p.time) : p.left ? 'Keluar' : Math.round(p.s) + ' m',
          p.left && !p.time ? '–' : String(place(p)),
        );
      }),
    );
    $('returnLobby').hidden = !final;
    label($('returnLobby'), room.public ? 'Cari Lawan Lagi' : 'Ke Ruang Balap');
    if (final) {
      label(
        $('netTitle'),
        !own.time
          ? 'Waktu habis'
          : shared
            ? both('Seri di posisi ', 'Tied for place ') + myPlace
            : myPlace === 1
              ? 'Juara 1!'
              : both('Posisi ', 'Place ') + myPlace + both(' dari ', ' of ') + ranked.length,
      );
      label($('finishStatus'), both('Cincinmu ', 'Your rings ') + own.hits + ' / ' + S.rings.length);
      $('returnLobby').focus({ preventScroll: true });
      audio.play(own.time && myPlace === 1 ? 'win' : 'result');
      const best = bestTime(race.map);
      if (!race.arena && own.time && race.player.time && (!best || race.player.time < best)) {
        save(bestKey(race.map), race.player.time);
        displayProfile();
      }
    } else {
      label($('netTitle'), 'Finish!');
      label($('finishStatus'), 'Menunggu pemain lain…');
    }
  }
  function onlineEvent(type, data) {
    if (!room) return;
    switch (type) {
      case 'search':
        room = null;
        findRivals(data);
        break;
      case 'timer':
        label(
          $('roomMessage'),
          data > 0
            ? both('Mulai otomatis dalam ' + data + ' detik', 'Race starts in ' + data + 's')
            : 'Menyiapkan lintasan…',
        );
        break;
      case 'error':
        room = null;
        menu();
        openOnline(data);
        break;
      case 'lobby':
        if (state === 'loading') {
          stop();
          mode('menu');
        }
        if (state === 'menu') showRoom();
        break;
      case 'prepare':
        prepare(data);
        break;
      case 'aborted':
        stop();
        mode('menu');
        break;
      case 'go':
        if (!race.arena) S.weekly.begin(race);
        mode('count');
        label($('count'), '3');
        audio.play('count');
        world.renderer.setAnimationLoop(frame);
        break;
      case 'waiting':
      case 'final':
        results(data, type === 'final');
        break;
    }
  }
  function backToRoom() {
    if (room?.phase === 'finished' && room.public) {
      leave();
      searches = 0;
      turnPhone();
      audio.start();
      findRivals();
      return;
    }
    if (!room || room.phase !== 'lobby') return;
    stop();
    closeBox();
    mode('menu');
    showRoom();
  }
  function askLeave() {
    if (!room || $('leave').open) return;
    release();
    label(
      $('leaveMessage'),
      room.host
        ? 'Jika kamu keluar, ruang ditutup untuk semua pemain. Balapan terus berjalan.'
        : 'Balapan tetap berjalan. Jika keluar, kamu tidak bisa ikut lagi sampai balapan berikutnya.',
    );
    show('leave', 'stay');
  }
  $('multi').onclick = () => openOnline();
  $('connect').onclose = () => {
    if (!$('connect').open && room?.phase === 'connecting') {
      room.close();
      room = null;
    }
  };
  $('publicPlay').onclick = () => connect(true, true);
  $('createRoom').onclick = () => connect(true);
  $('joinRoom').onclick = () => connect(false);
  roomCode.oninput = () => {
    roomCode.value = roomCode.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  };
  roomCode.onkeydown = (e) => {
    if (e.key === 'Enter') connect(false);
  };
  $('ready').onclick = () => {
    turnPhone();
    audio.start();
    room?.ready();
  };
  $('copyCode').onclick = () => copy($('copyCode'), room.code);
  $('copyURL').onclick = () => copy($('copyURL'), location.href.split('#')[0] + '#balap=' + room.code);
  $('lobby').oncancel = (e) => {
    e.preventDefault();
    leave();
  };
  $('stay').onclick = closeBox;
  $('podium').oncancel = (e) => {
    e.preventDefault();
    if (room?.public) leave();
    else backToRoom();
  };
  $('returnLobby').onclick = backToRoom;
  document.querySelectorAll('.leaveRoom').forEach((b) => (b.onclick = leave));
  window.addEventListener('pagehide', () => {
    if (room) leave();
    restorePhone();
  });
  function invite() {
    const match = location.hash.match(/^#balap=([A-Z2-9]{6})$/i);
    if (match && !room && state === 'menu') {
      roomCode.value = match[1].toUpperCase();
      openOnline('Ada undangan balap. Isi nama lalu tekan Gabung.');
    }
  }
  const setup = $('pilotSetup');
  function enterGame() {
    if (!window.IlyxxID.get()) {
      if (!setup.open) {
        $('pilotName').value = '';
        $('pilotError').textContent = '';
        setup.showModal();
      }
      return;
    }
    if (setup.open) setup.close();
    syncName();
    if (document.querySelector('dialog[open]')) return;
    if (location.hash === '#weekly') S.weekly.open(profile.map);
    else invite();
  }
  setup.oncancel = (e) => e.preventDefault();
  $('pilotForm').onsubmit = (e) => {
    e.preventDefault();
    try {
      window.IlyxxID.save($('pilotName').value);
    } catch (err) {
      $('pilotError').textContent =
        err.name === 'Error'
          ? both(err.message, 'Enter a nickname of 2 to 24 characters.')
          : both('Izinkan browser menyimpan data situs.', 'Allow site storage in your browser.');
    }
  };
  window.addEventListener('hashchange', enterGame);
  window.addEventListener('pageshow', () => {
    if (!window.IlyxxID.get()) enterGame();
  });
  window.addEventListener('ilyxx:profile', enterGame);
  enterGame();
  // Reuse the three labels. Separate near-overlapping racers in screen space
  // without querying DOM layout on each frame.
  const anchors = Array.from(tags, () => ({ x: 0, y: 0, w: 0, active: false }));
  function positions() {
    const w = world.width,
      h = world.height;
    for (let i = 0; i < tags.length; i++) {
      const r = race.rivals[i],
        tag = tags[i],
        anchor = anchors[i];
      anchor.active = false;
      const bird = r && world.birds[r.id].obj;
      if (!room || !r || r.left || !bird.visible || r.s - race.player.s > 122) {
        tag.hidden = true;
        continue;
      }
      const v = world.aim.copy(bird.position);
      v.y += (r.skin >= 5 ? 1.54 : 1.12) * bird.scale.x;
      v.project(world.camera);
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.14) {
        tag.hidden = true;
        continue;
      }
      const width = (anchor.w = Math.min(124, 22 + 8 * r.name.length));
      const x = (anchor.x = S.clamp(((v.x + 1) * w) / 2, width * 0.5 + 4, w - width * 0.5 - 4));
      let y = S.clamp(((1 - v.y) * h) / 2 - 6, 35, h - 22);
      if (
        state === 'count' &&
        Math.abs(x - w / 2) < width / 2 + h * 0.065 &&
        Math.abs(y - 0.43 * h) < 0.12 * h
      )
        y = 0.3 * h;
      for (let j = 0; j < i; j++) {
        const a = anchors[j];
        if (!a.active || Math.abs(x - a.x) > (width + a.w) / 2 + 6 || Math.abs(y - a.y) > 24) continue;
        y = a.y > 74 ? a.y - 25 : a.y + 25;
        if (i === 2 && anchors[0].active && Math.abs(y - anchors[0].y) < 24) y += y < 75 ? 25 : -25;
      }
      anchor.y = y;
      anchor.active = true;
      tag.hidden = false;
      tag.style.transform =
        'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0) translate(-50%,-100%)';
      tag.style.borderColor = colors[r.id];
      label(tag, r.name);
    }
  }
  $('start').onclick = () => {
    audio.start();
    audio.play('pick');
    show('raceMode', 'playSkills');
  };
  function solo(abilities, practice = 0) {
    soloSkills = abilities;
    practiceSkill = practice;
    start();
  }
  $('playSkills').onclick = () => solo(true);
  $('playClassic').onclick = () => solo(false);
  $('trainGo').onclick = () => solo(true, Number($('trainingList').value));
  $('again').onclick = $('retry').onclick = start;
  $('how').onclick = () => {
    unlock();
    show('help', 'understood');
  };
  $('understood').onclick = closeBox;
  $('pauseKey').onclick = () => pause();
  $('resume').onclick = resume;
  $('paused').oncancel = (e) => {
    e.preventDefault();
    resume();
  };
  $('result').oncancel = (e) => {
    e.preventDefault();
    menu();
  };
  document.querySelectorAll('.dismiss').forEach((b) => (b.onclick = closeBox));
  document.querySelectorAll('.menuKey').forEach((b) => (b.onclick = menu));
  window.addEventListener('blur', () => {
    release();
    pause(false);
  });
  document.addEventListener('visibilitychange', () => {
    audio.sync();
    music();
    if (!document.hidden && state === 'menu') backdrop(room?.phase === 'lobby' ? room.map : profile.map);
    if (document.hidden) {
      release();
      pause(false);
    }
  });
  window.addEventListener('resize', () => {
    resetStick();
    rotation();
    world?.resize();
    if (state === 'menu') backdrop(room?.phase === 'lobby' ? room.map : profile.map);
    if (world && state === 'preview') world.draw(race, 0, false, $('target'), 0, preview);
    else if (world && race && state !== 'menu') draw(0);
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    pause(false);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    photoKey = '';
    if (state === 'menu') backdrop(room?.phase === 'lobby' ? room.map : profile.map);
    if (world && state === 'preview') world.draw(race, 0, false, $('target'), 0, preview);
    else if (world && race && state !== 'menu') draw(0);
  });
})();
