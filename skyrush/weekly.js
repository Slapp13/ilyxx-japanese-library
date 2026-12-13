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
  const board = $('weekly'),
    selector = $('rankTrack');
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
    if (!endpoint || !share.checked) throw Error('local');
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
  const share = $('rankShare');
  share.checked = read('share') !== 'off';
  share.onchange = () => {
    store('share', share.checked ? 'on' : 'off');
    reload();
  };
  function begin(race) {
    const pilot = profile();
    race.runner =
      pilot && (!race.online || race.player.name === pilot.name)
        ? pilot
        : { id: 'guest:' + (race.player.name || ''), name: race.player.name || both('Tamu', 'Guest') };
    if (race.runner.token && share.checked && endpoint)
      race.ticket = query(race.map, { action: 'start', token: race.runner.token }).catch(() => null);
  }
  function finish(race) {
    if (!race.runner) return;
    const { name, id, token } = race.runner,
      map = race.map,
      ms = Math.floor(race.player.time * 100) * 10;
    remember(map, [{ id, name, ms }]);
    // Guests and opponents stay on this device. Never submit another person's time.
    if (race.ticket && share.checked && profile()?.id === id) {
      const week = season();
      race.ticket
        .then((result) => result && query(map, { name, token, ms, week, ticket: result.ticket }))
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
  function display(rows, global) {
    const me = profile()?.id;
    $('rankStatus').textContent = global
      ? both('Global · Waktu tercepat', 'Global · Fastest times')
      : both('Di perangkat ini · Waktu tercepat', 'On this device · Fastest times');
    $('rankNotice').textContent = global
      ? both(
          'Nama Ilyxx ID dan waktu terbaik tampil di papan global. Tamu hanya tercatat di perangkat ini.',
          'Your Ilyxx ID name and best time appear globally. Guest times stay on this device.',
        )
      : both(
          'Hasil balapan di perangkat ini, termasuk lawan multiplayer.',
          'Results on this device, including multiplayer opponents.',
        );
    const list = $('rankList');
    list.replaceChildren();
    if (!rows.length)
      list.textContent = both('Belum ada yang mencapai Finish minggu ini.', 'No Finish times this week yet.');
    let rank = 1;
    rows.forEach((row, i) => {
      if (i && row.ms !== rows[i - 1].ms) rank = i + 1;
      const li = document.createElement('li'),
        place = document.createElement('b'),
        who = document.createElement('span'),
        clock = document.createElement('time');
      place.textContent = String(rank);
      who.textContent = nameOf(row.name);
      clock.textContent = time(row.ms);
      if (!global && row.id === me) li.className = 'mine';
      li.append(place, who, clock);
      list.append(li);
    });
  }
  async function refresh() {
    const turn = ++seq,
      map = Number(selector.value),
      start = (displayedWeek = season());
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
    $('rankList').replaceChildren();
    $('rankNotice').textContent = '';
    $('rankStatus').textContent = both('Memuat peringkat…', 'Loading rankings…');
    try {
      const data = await query(map);
      if (turn !== seq) return;
      if (data.week !== start || !Array.isArray(data.rows)) throw Error('stale');
      display(data.rows.filter(valid).slice(0, 100), true);
    } catch {
      if (turn === seq) display(rowsFor(map), false);
    }
    if (turn === seq && board.open)
      refreshTimer = setTimeout(refresh, Math.max(100, Math.min(60000, start + week - Date.now() + 10)));
  }
  function reload() {
    clearTimeout(refreshTimer);
    refresh();
  }
  selector.onchange = reload;
  board.onclose = () => {
    seq++;
    clearTimeout(refreshTimer);
  };
  document.addEventListener('visibilitychange', () => {
    if (board.open && !document.hidden && displayedWeek !== season()) reload();
  });
  function open(map) {
    selector.replaceChildren(...S.maps.map((item, i) => new Option(t(item.name), i)));
    selector.value = String(map);
    board.showModal();
    reload();
  }
  S.weekly = { begin, finish, opponents, open, season };
})();
