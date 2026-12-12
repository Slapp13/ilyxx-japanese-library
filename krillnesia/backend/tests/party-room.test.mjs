import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyRoom } from '../src/party-room.mjs';

class FakeStorage {
  constructor() { this.data = new Map(); this.alarmAt = null; }
  async get(key) { return this.data.get(key); }
  async put(key, value) { this.data.set(key, structuredClone(value)); }
  async setAlarm(value) { this.alarmAt = value; }
  async deleteAlarm() { this.alarmAt = null; }
}
class FakeState {
  constructor() { this.storage = new FakeStorage(); this.sockets = []; }
  acceptWebSocket(socket) { this.sockets.push(socket); }
  getWebSockets() { return this.sockets; }
}
const fakeDb = { prepare() { return { bind() { return this; }, async run() { return { success: true }; } }; } };

test('room can be created and a second player can join', async () => {
  const state = new FakeState();
  const room = new PartyRoom(state, { DB: fakeDb });
  const created = await room.fetch(new Request('https://do/internal/create', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ roomId: 'room-1', code: 'ABCD', hostId: 'p1', hostName: 'Satu', maxPlayers: 2, visibility: 'private', mode: 'quick' }),
  }));
  assert.equal(created.status, 201);
  const joined = await room.fetch(new Request('https://do/internal/join', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ playerId: 'p2', name: 'Dua' }),
  }));
  assert.equal(joined.status, 200);
  const snapshot = await room.fetch(new Request('https://do/internal/snapshot'));
  const data = await snapshot.json();
  assert.equal(data.snapshot.players.length, 2);
  assert.equal(data.snapshot.status, 'lobby');
});

test('room rejects a player after capacity is reached', async () => {
  const state = new FakeState();
  const room = new PartyRoom(state, { DB: fakeDb });
  await room.fetch(new Request('https://do/internal/create', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ roomId: 'room-2', code: 'EFGH', hostId: 'p1', hostName: 'Satu', maxPlayers: 2, visibility: 'public', mode: 'quick' }),
  }));
  await room.fetch(new Request('https://do/internal/join', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ playerId: 'p2', name: 'Dua' }),
  }));
  const full = await room.fetch(new Request('https://do/internal/join', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ playerId: 'p3', name: 'Tiga' }),
  }));
  assert.equal(full.status, 409);
});

class FakeSocket {
  constructor(playerId) { this.playerId = playerId; this.messages = []; }
  deserializeAttachment() { return { playerId: this.playerId }; }
  send(value) { this.messages.push(JSON.parse(value)); }
}

test('answer is server checked, cannot be reused, and passing enforces the eight-second floor', async () => {
  const state = new FakeState();
  const room = new PartyRoom(state, { DB: fakeDb });
  const host = new FakeSocket('p1');
  const second = new FakeSocket('p2');
  state.sockets.push(host, second);
  await room.fetch(new Request('https://do/internal/create', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ roomId: 'room-3', code: 'JKLM', hostId: 'p1', hostName: 'Satu', maxPlayers: 2, visibility: 'public', mode: 'quick' }),
  }));
  await room.fetch(new Request('https://do/internal/join', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ playerId: 'p2', name: 'Dua' }),
  }));
  await room.webSocketMessage(host, JSON.stringify({ action: 'start' }));
  let current = await state.storage.get('room');
  const answer = current.prompts[0].answers[0].answer;
  current.fuseEndsAt = Date.now() + 1000;
  await state.storage.put('room', current);
  await room.webSocketMessage(host, JSON.stringify({ action: 'answer', answer }));
  current = await state.storage.get('room');
  assert.equal(current.currentHolderId, 'p2');
  assert.ok(current.fuseEndsAt - Date.now() >= 7900);
  assert.equal(current.usedAnswers.length, 1);
  await room.webSocketMessage(second, JSON.stringify({ action: 'answer', answer }));
  assert.equal(second.messages.at(-1).type, 'rejected');
});

test('fuse pop removes one heart and moves the shared puffer', async () => {
  const state = new FakeState();
  const room = new PartyRoom(state, { DB: fakeDb });
  await room.fetch(new Request('https://do/internal/create', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ roomId: 'room-4', code: 'MNOP', hostId: 'p1', hostName: 'Satu', maxPlayers: 2, visibility: 'public', mode: 'quick' }),
  }));
  await room.fetch(new Request('https://do/internal/join', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ playerId: 'p2', name: 'Dua' }),
  }));
  let current = await state.storage.get('room');
  current.status = 'playing';
  current.prompts = [{ id: 'q', category: 'uji', text: 'Uji?', answers: [{ answer: 'A', tier: 'plankton' }] }];
  current.currentHolderId = 'p1';
  current.fuseEndsAt = Date.now() - 1;
  await state.storage.put('room', current);
  await room.alarm();
  current = await state.storage.get('room');
  assert.equal(current.players[0].hearts, 2);
  assert.equal(current.currentHolderId, 'p2');
  assert.ok(current.fuseEndsAt > Date.now());
});
