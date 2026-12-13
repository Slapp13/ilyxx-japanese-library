// One fastest Finish per player and course. All boards change week at Monday 00:00 Jakarta.
(() => {
  'use strict';
  const S = window.SkyRush,
    $ = (id) => document.getElementById(id);
  const { both, t } = S;
  const week = 7 * 86400000,
    monday = 4 * 86400000 - 7 * 3600000;
  const season = (now = Date.now()) => Math.floor((now - monday) / week) * week + monday;
  const prefix = 'ilyxx:skyrush:weekly:';
  const board = $('weekly');
  const endpoint =
    location.protocol === 'file:'
      ? ''
      : ['localhost', '127.0.0.1'].includes(location.hostname)
        ? 'http://' + location.hostname + ':8787/weekly'
        : 'https://ilyxx-skyrush-ranking.ilyasbayanulhaq130207.workers.dev/weekly';
  const nameOf = (s) =>
    Array.from(
      String(s || '')
        .trim()
        .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ''),
    )
      .slice(0, 24)
      .join('');
  const pad = (value) => String(value).padStart(2, '0');
  const time = (ms) =>
    pad(Math.floor(ms / 60000)) +
    ':' +
    pad(Math.floor(ms / 1000) % 60) +
    '.' +
    pad(Math.floor(ms / 10) % 100);
  let memory = {},
    seq = 0,
    refreshTimer,
    displayedWeek;
  function read(key) {
    try {
      return localStorage.getItem(prefix + key) || memory[key];
    } catch {
      return memory[key];
    }
  }
  function store(key, value) {
    memory[key] = value;
    try {
      localStorage.setItem(prefix + key, value);
    } catch {}
  }
  function rowsFor(map) {
    try {
      const data = JSON.parse(read('track:' + map));
      if (data?.week === season() && Array.isArray(data.rows)) return data.rows.filter(valid);
    } catch {}
    return [];
  }
  function valid(r) {
    return r && typeof r.name === 'string' && r.name && Number.isInteger(r.ms) && r.ms > 0;
  }
  function remember(map, entries) {
    const rows = rowsFor(map);
    for (const item of entries) {
      if (!valid(item)) continue;
      const old = rows.find((r) => r.id === item.id);
      if (old) {
        old.ms = Math.min(old.ms, item.ms);
        old.name = item.name;
      } else rows.push(item);
    }
    rows.sort((a, b) => a.ms - b.ms);
    store('track:' + map, JSON.stringify({ week: season(), rows: rows.slice(0, 100) }));
  }
  async function query(map, payload) {
    if (!endpoint) throw Error('local');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(endpoint + '?map=' + map, {
        signal: controller.signal,
        cache: 'no-store',
        credentials: 'omit',
        ...(payload
          ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
          : {}),
      });
      if (!res.ok) throw Error('offline');
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }
  function profile() {
    const user = window.IlyxxID?.get();
    if (!user) return null;
    const name = nameOf(user.name);
    if (!name) return null;
    const handle = user.handle || name;
    let token = read('id:' + handle);
    if (!token) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(24)), (x) =>
        x.toString(16).padStart(2, '0'),
      ).join('');
      store('id:' + handle, token);
    }
    return { id: 'id:' + handle, name, token };
  }
  function begin(race) {
    const pilot = profile();
    race.runner =
      pilot && (!race.online || race.player.name === pilot.name)
        ? pilot
        : { id: 'guest:' + (race.player.name || ''), name: race.player.name || both('Tamu', 'Guest') };
    if (race.runner.token && endpoint)
      race.ticket = query(race.map, { action: 'start', token: race.runner.token }).catch(() => null);
  }
  function finish(race) {
    if (!race.runner) return;
    const { name, id, token } = race.runner,
      map = race.map,
      ms = Math.floor(race.player.time * 100) * 10;
    remember(map, [{ id, name, ms }]);
    // Guests and opponents stay on this device. Never submit another person's time.
    if (race.ticket && profile()?.id === id) {
      const week = season();
      race.ticket
        .then((result) => result && query(map, { name, token, ms, week, ticket: result.ticket }))
        .then((saved) => {
          if (saved && active && selected === map) {
            inflight = null;
            refresh();
          }
        })
        .catch(() => {});
    }
  }
  function opponents(race, room, rows) {
    if (race.savedRivals) return;
    race.savedRivals = true;
    remember(
      race.map,
      rows
        .filter((r) => r.id !== room.id && r.time > 0)
        .map((r) => {
          const name = nameOf(room.pilots.get(r.id)?.player.name);
          return { id: 'rival:' + name, name, ms: Math.floor(r.time * 100) * 10 };
        }),
    );
  }
  // One dataset drives both the compact standings and the full weekly results.
  let selected = -1,
    active = false,
    locale,
    last = null,
    inflight = null;
  function fill(list, rows, global) {
    list.replaceChildren();
    const me = global ? null : profile()?.id;
    if (!rows.length) {
      const item = document.createElement('li');
      item.className = 'empty';
      item.textContent = both('Belum ada waktu Finish minggu ini.', 'No Finish times this week yet.');
      list.append(item);
      return;
    }
    let rank = 1;
    rows.forEach((row, i) => {
      if (i && row.ms !== rows[i - 1].ms) rank = i + 1;
      const li = document.createElement('li'),
        place = document.createElement('b'),
        who = document.createElement('span'),
        clock = document.createElement('time');
      place.textContent = rank;
      who.textContent = nameOf(row.name);
      who.dir = 'auto';
      who.title = who.textContent;
      clock.textContent = time(row.ms);
      if (me && row.id === me) li.className = 'mine';
      li.append(place, who, clock);
      list.append(li);
    });
  }
  function render(rows, global) {
    last = { rows, global };
    $('boardSource').textContent = global ? 'Global' : both('Lokal', 'Local');
    $('rankStatus').textContent = global
      ? both('Global · Waktu tercepat', 'Global · Fastest times')
      : both('Di perangkat ini · Waktu tercepat', 'On this device · Fastest times');
    $('rankNotice').textContent = global
      ? both(
          'Nama dan waktu terbaik tiap pemain tampil di peringkat mingguan.',
          'Weekly rankings show each player’s name and best time.',
        )
      : both(
          'Peringkat global belum terhubung. Ini hasil balapan di perangkat ini, termasuk lawan multiplayer.',
          'Global rankings unavailable. Showing races saved here, including multiplayer opponents.',
        );
    fill($('topThree'), rows.slice(0, 3), global);
    fill($('rankList'), rows, global);
  }
  function captions(map, start) {
    const fmt = new Intl.DateTimeFormat(document.documentElement.lang, {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
    });
    $('rankPeriod').textContent =
      fmt.format(start) +
      ' – ' +
      fmt.format(start + week - 1) +
      both(' · Reset Senin 00.00 WIB', ' · Resets Monday 00:00 WIB');
    $('rankTrack').textContent = $('boardTrack').textContent = t(S.maps[map].name);
  }
  async function refresh() {
    clearTimeout(refreshTimer);
    const turn = ++seq;
    if (!active || document.hidden || selected < 0) return;
    const map = selected,
      start = season();
    if (start !== displayedWeek) last = null;
    displayedWeek = start;
    captions(map, start);
    if (!last) {
      $('rankNotice').textContent = '';
      $('rankList').replaceChildren();
      $('boardSource').textContent = '';
      const loading = both('Memuat peringkat…', 'Loading rankings…');
      $('rankStatus').textContent = loading;
      const item = document.createElement('li');
      item.className = 'empty';
      item.textContent = loading;
      $('topThree').replaceChildren(item);
    } else render(last.rows, last.global);
    try {
      if (!inflight || inflight.map !== map || inflight.week !== start) {
        const entry = { map, week: start };
        entry.promise = query(map).finally(() => {
          if (inflight === entry) inflight = null;
        });
        inflight = entry;
      }
      const data = await inflight.promise;
      if (turn !== seq) return;
      if (data.week !== start || !Array.isArray(data.rows)) throw Error('offline');
      render(
        data.rows
          .filter(valid)
          .sort((a, b) => a.ms - b.ms)
          .slice(0, 100),
        true,
      );
    } catch {
      if (turn === seq) render(rowsFor(map), false);
    }
    if (turn === seq && active)
      refreshTimer = setTimeout(refresh, Math.max(100, Math.min(60000, start + week - Date.now() + 10)));
  }
  function track(map) {
    const changed = map !== selected;
    const nextLocale = document.documentElement.lang;
    if (changed) last = null;
    selected = map;
    if (active && (changed || locale !== nextLocale || season() !== displayedWeek)) refresh();
    locale = nextLocale;
  }
  function showMenu(map) {
    if (active) {
      track(map);
      return;
    }
    track(map);
    active = true;
    refresh();
  }
  function hideMenu() {
    active = false;
    seq++;
    clearTimeout(refreshTimer);
  }
  function open(map) {
    showMenu(map);
    if (!board.open) board.showModal();
  }
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', refresh);
  window.addEventListener('storage', (e) => {
    if (e.key === prefix + 'track:' + selected && active && !last?.global) refresh();
  });
  S.weekly = { begin, finish, opponents, open, season, track, showMenu, hideMenu };
})();
