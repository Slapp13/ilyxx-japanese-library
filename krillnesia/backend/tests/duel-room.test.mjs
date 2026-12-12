import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyRoom } from '../src/party-room.mjs';

class MemoryStorage {
  constructor() { this.values = new Map(); this.alarm = null; }
  async get(key) { return this.values.get(key); }
  async put(key, value) { this.values.set(key, value); }
  async setAlarm(value) { this.alarm = value; }
  async deleteAlarm() { this.alarm = null; }
}

function harness() {
  const sockets = [];
  const state = {
    storage: new MemoryStorage(),
    getWebSockets: () => sockets,
    acceptWebSocket() {},
  };
  const room = new PartyRoom(state, {});
  const socket = (playerId) => {
    const messages = [];
    const value = {
      messages,
      deserializeAttachment: () => ({ playerId }),
      send: (message) => messages.push(JSON.parse(message)),
    };
    sockets.push(value);
    return value;
  };
  return { room, state, socket };
}

async function createDuel() {
  const h = harness();
  const created = await h.room.fetch(new Request('https://party/internal/create', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      roomId: 'duel-test-room',
      code: 'DUE1',
      hostId: 'player-a',
      hostName: 'Pemain A',
      maxPlayers: 2,
      visibility: 'private',
      mode: 'quick',
      gameType: 'duel',
    }),
  }));
  assert.equal(created.status, 201);
  const joined = await h.room.fetch(new Request('https://party/internal/join', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ playerId: 'player-b', name: 'Pemain B' }),
  }));
  assert.equal(joined.status, 200);
  const a = h.socket('player-a');
  const b = h.socket('player-b');
  const waiting = await h.room.room();
  waiting.players.forEach(p => { p.online = true; });
  await h.state.storage.put('room', waiting);
  await h.room.webSocketMessage(a, JSON.stringify({ action: 'start' }));
  const room = await h.room.room();
  room.roundStartAt = Date.now() - 1;
  room.roundEndsAt = Date.now() + 20_000;
  await h.state.storage.put('room', room);
  return { ...h, a, b };
}

test('Duel gives both players the same prompt and accepts the same answer independently', async () => {
  const { room, a, b } = await createDuel();
  const started = await room.room();
  assert.equal(started.gameType, 'duel');
  assert.equal(started.players.length, 2);
  const promptId = started.prompts[started.promptIndex].id;
  const answer = started.prompts[started.promptIndex].answers[0].answer;

  await room.webSocketMessage(a, JSON.stringify({ action: 'answer', answer, round: 1 }));
  const afterA = await room.room();
  assert.equal(afterA.promptIndex, 0);
  assert.equal(afterA.prompts[afterA.promptIndex].id, promptId);
  assert.equal(afterA.players[0].answered, true);
  assert.equal(afterA.players[1].answered, false);

  await room.webSocketMessage(b, JSON.stringify({ action: 'answer', answer, round: 1 }));
  const afterB = await room.room();
  assert.equal(afterB.promptIndex, 1);
  assert.equal(afterB.duelHistory[0].results[0].answer, answer);
  assert.equal(afterB.duelHistory[0].results[1].answer, answer);
  assert.equal(afterB.players[0].score, afterB.players[1].score);
});

test('Duel round timeout records a zero for players who did not answer', async () => {
  const { room, state } = await createDuel();
  const current = await room.room();
  current.roundStartAt = Date.now() - 30_000;
  current.roundEndsAt = Date.now() - 1;
  await state.storage.put('room', current);

  await room.alarm();
  const after = await room.room();
  assert.equal(after.promptIndex, 1);
  assert.equal(after.duelHistory[0].results.length, 2);
  assert.ok(after.duelHistory[0].results.every((result) => result.timedOut && result.score === 0));
});

test('Duel finishes after seven shared rounds and reports a draw for equal scores', async () => {
  const { room, state, a, b } = await createDuel();
  for (let round = 0; round < 7; round += 1) {
    const current = await room.room();
    current.roundStartAt = Date.now() - 1;
    current.roundEndsAt = Date.now() + 20_000;
    await state.storage.put('room', current);
    const answer = current.prompts[current.promptIndex].answers[0].answer;
    await room.webSocketMessage(a, JSON.stringify({ action: 'answer', answer, round: round + 1 }));
    await room.webSocketMessage(b, JSON.stringify({ action: 'answer', answer, round: round + 1 }));
  }
  const finished = await room.room();
  assert.equal(finished.status, 'finished');
  assert.equal(finished.duelHistory.length, 7);
  assert.equal(finished.winnerId, null);
  assert.equal(finished.lastEvent.draw, true);
});


test('Duel rejects stale round and duplicate answer submissions', async () => {
  const { room, a } = await createDuel();
  const first = await room.room();
  const answer = first.prompts[0].answers[0].answer;
  await room.webSocketMessage(a, JSON.stringify({ action: 'answer', answer, round: 2 }));
  assert.equal((await room.room()).players[0].score, 0);
  await room.webSocketMessage(a, JSON.stringify({ action: 'answer', answer, round: 1 }));
  const score = (await room.room()).players[0].score;
  assert.ok(score > 0);
  await room.webSocketMessage(a, JSON.stringify({ action: 'answer', answer, round: 1 }));
  assert.equal((await room.room()).players[0].score, score);
});
