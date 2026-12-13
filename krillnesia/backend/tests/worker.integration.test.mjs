import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import worker, { PartyRoom } from '../src/index.mjs';

test('SQLite-backed Worker integration: sessions, CSRF, friends, daily scoring, privacy and party rooms', async () => {
  const migrationDir = new URL('../migrations/', import.meta.url);
  const migrationFiles = (await readdir(migrationDir)).filter(name => name.endsWith('.sql')).sort();
  assert.ok(migrationFiles.includes('0002_duel.sql'));
  const migration = (await Promise.all(migrationFiles.map(name => readFile(new URL(name, migrationDir), 'utf8')))).join('\n');
  class Statement {
    constructor(db, sql) { this.db = db; this.sql = sql; this.args = []; }
    bind(...args) { this.args = args; return this; }
    first() { return this.db.prepare(this.sql).get(...this.args) ?? null; }
    all() { return { results: this.db.prepare(this.sql).all(...this.args) }; }
    run() {
      const r = this.db.prepare(this.sql).run(...this.args);
      return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid ?? 0) } };
    }
  }
  class D1Mock {
    constructor() { this.db = new DatabaseSync(':memory:'); this.db.exec(migration); }
    prepare(sql) { return new Statement(this.db, sql); }
    batch(statements) {
      this.db.exec('BEGIN');
      try { const out = statements.map((s) => s.run()); this.db.exec('COMMIT'); return out; }
      catch (e) { this.db.exec('ROLLBACK'); throw e; }
    }
  }
  class Storage {
    constructor() { this.values = new Map(); this.alarmAt = null; }
    async get(k) { return this.values.get(k); }
    async put(k, v) { this.values.set(k, structuredClone(v)); }
    async setAlarm(v) { this.alarmAt = v; }
    async deleteAlarm() { this.alarmAt = null; }
  }
  class State {
    constructor() { this.storage = new Storage(); this.sockets = []; }
    acceptWebSocket(ws) { this.sockets.push(ws); }
    getWebSockets() { return this.sockets; }
  }
  class Socket {
    constructor(playerId) { this.playerId = playerId; this.messages = []; }
    serializeAttachment(v) { this.attachment = v; }
    deserializeAttachment() { return this.attachment || { playerId: this.playerId }; }
    send(s) { this.messages.push(JSON.parse(s)); }
  }
  const DB = new D1Mock();
  const env = { DB, APP_ORIGIN: 'https://ilyxx.dev', APP_RETURN_URL: 'https://ilyxx.dev/krillnesia/online/', LOCAL_DEVELOPMENT: 'true' };
  const doInstances = new Map();
  env.PARTY_ROOMS = {
    idFromName: (id) => id,
    get: (id) => {
      if (!doInstances.has(id)) {
        const state = new State();
        const instance = new PartyRoom(state, env);
        doInstances.set(id, { state, instance, fetch: (input, init) => instance.fetch(input instanceof Request ? input : new Request(input, init)) });
      }
      return doInstances.get(id);
    },
  };
  const base = 'https://ilyxx.dev/api/krillnesia';
  async function call(path, { method = 'GET', body, cookie = '', csrf = '' } = {}) {
    const headers = new Headers({ origin: 'https://ilyxx.dev' });
    if (cookie) headers.set('cookie', cookie);
    if (csrf) headers.set('x-csrf-token', csrf);
    if (body !== undefined) headers.set('content-type', 'application/json');
    const req = new Request(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return worker.fetch(req, env);
  }
  const preflight = await worker.fetch(new Request(
    'https://api.ilyxx.dev/api/krillnesia/party/rooms',
    {
      method: 'OPTIONS',
      headers: {
        origin: 'https://ilyxx.dev',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,x-csrf-token',
      },
    }
  ), env);

  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://ilyxx.dev');
  assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');

  const apiHealth = await worker.fetch(new Request(
    'https://api.ilyxx.dev/api/krillnesia/health',
    { headers: { origin: 'https://ilyxx.dev' } }
  ), env);

  assert.equal(apiHealth.status, 200);
  assert.equal(apiHealth.headers.get('access-control-allow-origin'), 'https://ilyxx.dev');
  assert.equal(apiHealth.headers.get('access-control-allow-credentials'), 'true');

  const blocked = await worker.fetch(new Request(
    'https://api.ilyxx.dev/api/krillnesia/me',
    {
      method: 'OPTIONS',
      headers: {
        origin: 'https://untrusted.example',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,x-csrf-token',
      },
    }
  ), env);

  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get('access-control-allow-origin'), null);

  async function guest() {
    const r = await call('/me');
    assert.equal(r.status, 200);
    const data = await r.json();
    const cookies = r.headers.getSetCookie?.() || []; if (!cookies.length) { console.log('ME_HEADERS', [...r.headers.entries()]); throw new Error('missing Set-Cookie'); } const cookie = cookies[0].split(';')[0];
    return { cookie, csrf: data.csrf, player: data.player };
  }
    const oldNow = Date.now;
    let fakeNow = oldNow();
    Date.now = () => fakeNow;
    try {
    // Migration and basic guest/session security.
    const a = await guest();
    const b = await guest();
    assert.notEqual(a.player.id, b.player.id);
    const aSecondTab = await call('/me', { cookie: a.cookie });
    assert.equal(aSecondTab.status, 200);
    const aSecondCsrf = (await aSecondTab.json()).csrf;
    assert.equal((await call('/profile/username', { method: 'POST', cookie: a.cookie, body: { username: 'alpha_1' } })).status, 403, 'missing CSRF must be rejected');
    assert.equal((await call('/profile/username', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { username: 'alpha_1' } })).status, 200, 'first tab CSRF remains valid');
    assert.equal((await call('/profile/username', { method: 'POST', cookie: a.cookie, csrf: aSecondCsrf, body: { username: 'alpha_1' } })).status, 200, 'second tab CSRF is also valid');
    assert.equal((await call('/profile/username', { method: 'POST', cookie: b.cookie, csrf: b.csrf, body: { username: 'beta_2' } })).status, 200);

    // Friends: request, accept, list, block.
    let r = await call('/friends/request', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { username: 'beta_2' } });
    assert.equal(r.status, 200, await r.clone().text());
    let bFriends = await (await call('/friends', { cookie: b.cookie })).json();
    assert.equal(bFriends.incoming.length, 1);
    r = await call('/friends/accept', { method: 'POST', cookie: b.cookie, csrf: b.csrf, body: { requestId: bFriends.incoming[0].id } });
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal((await (await call('/friends', { cookie: a.cookie })).json()).friends.length, 1);

    // Server-authoritative daily: all seven answers, score and leaderboard.
    r = await call('/daily/start', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: {} });
    assert.equal(r.status, 200, await r.clone().text());
    let run = await r.json();
    assert.equal(run.prompt !== null, true);
    assert.equal(run.totalRounds, 7);
    for (let i = 0; i < 7; i++) {
      fakeNow += 4000;
      const p = DB.prepare('SELECT prompts_json FROM daily_runs WHERE id=?').bind(run.runId).first();
      const prompt = JSON.parse(p.prompts_json)[i];
      const answer = prompt.answers.find((x) => x.tier === 'krillion')?.answer || prompt.answers[0].answer;
      r = await call('/daily/answer', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { runId: run.runId, round: i, answer } });
      assert.equal(r.status, 200, await r.clone().text());
      const result = await r.json();
      run = result.state;
      if (i < 6) {
        r = await call('/daily/next', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { runId: run.runId } });
        assert.equal(r.status, 200, await r.clone().text());
        run = await r.json();
      }
    }
    assert.equal(run.completed, true);
    assert.equal(run.score, 700);
    assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM daily_scores WHERE player_id=?').bind(a.player.id).first().n, 1);
    // An imported local score does not unlock other players' answers.
    const gameDate = DB.prepare('SELECT game_date FROM daily_runs WHERE id=?').bind(run.runId).first().game_date;
    await DB.prepare('INSERT INTO daily_scores(player_id,game_date,score,results_json,source,completed_at) VALUES(?,?,?,?,?,?)')
      .bind(b.player.id, gameDate, 700, '[]', 'imported', fakeNow).run();
    let board = await (await call('/leaderboard', { cookie: b.cookie })).json();
    assert.equal(board.rows.some((x) => x.username === 'alpha_1'), true);
    assert.equal(board.rows.find((x) => x.username === 'alpha_1').answers, undefined, 'imported score cannot unlock answer sharing');

    // Completing a server-validated daily run does unlock friends' shared answers.
    r = await call('/daily/start', { method: 'POST', cookie: b.cookie, csrf: b.csrf, body: {} });
    assert.equal(r.status, 200, await r.clone().text());
    let runB = await r.json();
    for (let i = 0; i < 7; i++) {
      fakeNow += 4000;
      const p = DB.prepare('SELECT prompts_json FROM daily_runs WHERE id=?').bind(runB.runId).first();
      const prompt = JSON.parse(p.prompts_json)[i];
      const answer = prompt.answers.find((x) => x.tier === 'krillion')?.answer || prompt.answers[0].answer;
      r = await call('/daily/answer', { method: 'POST', cookie: b.cookie, csrf: b.csrf, body: { runId: runB.runId, round: i, answer } });
      assert.equal(r.status, 200, await r.clone().text());
      runB = (await r.json()).state;
      if (i < 6) {
        r = await call('/daily/next', { method: 'POST', cookie: b.cookie, csrf: b.csrf, body: { runId: runB.runId } });
        assert.equal(r.status, 200, await r.clone().text());
        runB = await r.json();
      }
    }
    assert.equal(runB.completed, true);
    board = await (await call('/leaderboard', { cookie: b.cookie })).json();
    assert.equal(board.rows.find((x) => x.username === 'alpha_1').answers.length, 7);
    const self = await call('/leaderboard', { cookie: a.cookie });
    assert.equal(self.status, 200);

    // Party room creation and joining through Worker + Durable Object mock.
    r = await call('/party/rooms', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { name: 'Alpha', maxPlayers: 2, visibility: 'private', mode: 'quick' } });
    assert.equal(r.status, 201, await r.clone().text());
    const room = await r.json();
    r = await call('/party/join', { method: 'POST', cookie: b.cookie, csrf: b.csrf, body: { roomId: room.id, code: room.code, name: 'Beta' } });
    assert.equal(r.status, 200, await r.clone().text());
    const index = DB.prepare('SELECT player_count,status FROM party_rooms WHERE id=?').bind(room.id).first();
    assert.equal(index.player_count, 2);
    assert.equal(index.status, 'lobby');

    // Private room cannot be joined without the code while the lobby is open.
    const c = await guest();
    await call('/profile/username', { method: 'POST', cookie: c.cookie, csrf: c.csrf, body: { username: 'gamma_3' } });
    r = await call('/party/join', { method: 'POST', cookie: c.cookie, csrf: c.csrf, body: { roomId: room.id, name: 'Gamma' } });
    assert.equal(r.status, 403);

    // Actual PartyRoom state machine with two fake browser sockets.
    const entry = doInstances.get(room.id);
    const p1 = new Socket(a.player.id); p1.attachment = { playerId: a.player.id };
    const p2 = new Socket(b.player.id); p2.attachment = { playerId: b.player.id };
    entry.state.sockets.push(p1, p2);
    await entry.instance.webSocketMessage(p1, JSON.stringify({ action: 'start' }));
    let roomState = await entry.state.storage.get('room');
    assert.equal(roomState.status, 'playing');
    assert.ok(roomState.fuseEndsAt - fakeNow >= 10_000 && roomState.fuseEndsAt - fakeNow <= 30_000);
    const firstHolder = roomState.currentHolderId;
    const firstSocket = firstHolder === a.player.id ? p1 : p2;
    const secondSocket = firstHolder === a.player.id ? p2 : p1;
    const prompt = roomState.prompts[roomState.promptIndex];
    const answer1 = prompt.answers[0].answer;
    await entry.instance.webSocketMessage(firstSocket, JSON.stringify({ action: 'answer', answer: answer1 }));
    roomState = await entry.state.storage.get('room');
    assert.notEqual(roomState.currentHolderId, firstHolder);
    const answer2 = prompt.answers.find((x) => x.answer !== answer1)?.answer;
    await entry.instance.webSocketMessage(secondSocket, JSON.stringify({ action: 'answer', answer: answer2 }));
    roomState = await entry.state.storage.get('room');
    assert.equal(roomState.promptIndex, 1);
    assert.equal(roomState.usedAnswers.length, 0);

    // Google login must remain disabled even if obsolete credentials exist.
    const oauthEnv = { ...env, GOOGLE_CLIENT_ID: 'obsolete-test-client' };
    for (const route of ['/auth/google/start', '/auth/google/callback']) {
      const response = await worker.fetch(new Request(base + route), oauthEnv);
      assert.equal(response.status, 410);
      assert.equal(response.headers.get('location'), null);
    }

    // Local Ilyxx identity updates only the authenticated guest session.
    r = await call('/profile/display-name', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { displayName: '  Alpha   Lokal  ' } });
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal((await r.json()).displayName, 'Alpha Lokal');
    r = await call('/profile/display-name', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { displayName: 'X' } });
    assert.equal(r.status, 400);
    const profileA = await (await call('/me', { cookie: a.cookie })).json();
    assert.equal(profileA.player.displayName, 'Alpha Lokal');
    assert.notEqual(a.player.id, b.player.id);

    // The original party room remains available alongside the new duel.
    assert.equal(DB.prepare('SELECT game_type FROM party_rooms WHERE id=?').bind(room.id).first().game_type, 'party');
    r = await call('/party/rooms', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { gameType: 'party', maxPlayers: 2, mode: 'quick', visibility: 'public' } });
    assert.equal(r.status, 201, await r.clone().text());
    const publicParty = await r.json();
    assert.equal(publicParty.gameType, 'party');

    // A second browser can discover and join a public room without an invite code.
    let publicList = await (await call('/party/rooms', { cookie: b.cookie })).json();
    assert.equal(publicList.rooms.some(item => item.id === publicParty.id), true);
    r = await call('/party/join', { method: 'POST', cookie: b.cookie, csrf: b.csrf, body: { roomId: publicParty.id } });
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal(DB.prepare('SELECT player_count FROM party_rooms WHERE id=?').bind(publicParty.id).first().player_count, 2);
    publicList = await (await call('/party/rooms', { cookie: a.cookie })).json();
    assert.equal(publicList.rooms.some(item => item.id === publicParty.id), false, 'full public rooms are no longer advertised');

    // Public room codes work as an alternate join path.
    r = await call('/party/rooms', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { gameType: 'party', maxPlayers: 3, mode: 'quick', visibility: 'public' } });
    assert.equal(r.status, 201, await r.clone().text());
    const publicCodeRoom = await r.json();
    r = await call('/party/join', { method: 'POST', cookie: c.cookie, csrf: c.csrf, body: { code: publicCodeRoom.code } });
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal(DB.prepare('SELECT player_count FROM party_rooms WHERE id=?').bind(publicCodeRoom.id).first().player_count, 2);

    // Duel matchmaking must not place players in ordinary party rooms.
    r = await call('/party/match', { method: 'POST', cookie: a.cookie, csrf: a.csrf, body: { gameType: 'duel', maxPlayers: 10, mode: 'rated' } });
    assert.equal(r.status, 201, await r.clone().text());
    const duel = await r.json();
    assert.equal(duel.gameType, 'duel');
    assert.equal(duel.maxPlayers, 2);
    assert.equal(duel.mode, 'quick');
    assert.notEqual(duel.id, publicParty.id);
    r = await call('/party/match', { method: 'POST', cookie: b.cookie, csrf: b.csrf, body: { gameType: 'duel', maxPlayers: 2 } });
    assert.equal(r.status, 200, await r.clone().text());
    const matched = await r.json();
    assert.equal(matched.id, duel.id);
    assert.equal(matched.gameType, 'duel');
    assert.equal(matched.matched, true);

    const duelIndex = DB.prepare('SELECT game_type,player_count,max_players FROM party_rooms WHERE id=?').bind(duel.id).first();
    assert.equal(duelIndex.game_type, 'duel');
    assert.equal(duelIndex.player_count, 2);
    assert.equal(duelIndex.max_players, 2);
    const publicRooms = await (await call('/party/rooms', { cookie: a.cookie })).json();
    assert.equal(publicRooms.rooms.some(item => item.id === duel.id), false, 'full duel room is no longer advertised');
    assert.equal(publicRooms.rooms.find(item => item.id === publicCodeRoom.id).gameType, 'party');

    // Worker + Durable Object integration: independent simultaneous answers.
    const duelEntry = doInstances.get(duel.id);
    const duelA = new Socket(a.player.id);
    const duelB = new Socket(b.player.id);
    duelEntry.state.sockets.push(duelA, duelB);
    let duelState = await duelEntry.state.storage.get('room');
    duelState.players.forEach(p => { p.online = true; });
    await duelEntry.state.storage.put('room', duelState);
    await duelEntry.instance.webSocketMessage(duelA, JSON.stringify({ action: 'start' }));
    duelState = await duelEntry.state.storage.get('room');
    assert.equal(duelState.status, 'playing');
    assert.equal(duelState.prompts.length, 7);
    assert.equal(duelState.roundEndsAt - duelState.roundStartAt, 25000);
    assert.equal(duelState.currentHolderId, null);
    const snapshotA = duelA.messages.filter(m => m.type === 'snapshot').at(-1).snapshot;
    const snapshotB = duelB.messages.filter(m => m.type === 'snapshot').at(-1).snapshot;
    assert.equal(snapshotA.prompt.id, snapshotB.prompt.id);
    assert.equal(snapshotA.roundEndsAt, snapshotB.roundEndsAt);
    assert.equal(Object.hasOwn(snapshotA.prompt, 'answers'), false);
    fakeNow = duelState.roundStartAt + 100;
    const duelAnswer = duelState.prompts[0].answers[0].answer;
    await Promise.all([
      duelEntry.instance.webSocketMessage(duelA, JSON.stringify({ action: 'answer', round: 1, answer: duelAnswer })),
      duelEntry.instance.webSocketMessage(duelB, JSON.stringify({ action: 'answer', round: 1, answer: duelAnswer }))
    ]);
    duelState = await duelEntry.state.storage.get('room');
    assert.equal(duelState.promptIndex, 1);
    assert.equal(duelState.duelHistory.length, 1);
    assert.equal(duelState.duelHistory[0].results.length, 2);
    assert.ok(duelState.duelHistory[0].results.every(result => result.answer === duelAnswer && result.score > 0));
    assert.equal(duelState.players[0].score, duelState.players[1].score);

    // Unrelated API is not intercepted; health remains public.
    assert.equal((await call('/health')).status, 200);
    assert.equal((await worker.fetch(new Request('https://ilyxx.dev/api/daily'), env)).status, 404);
    } finally {
      Date.now = oldNow;
    }
});
