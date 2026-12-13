import { TIERS, matchAnswer, etDate } from '../../rules.mjs';
import {
  EXTRA_HEART_SCORE,
  fuseAfterPass,
  publicRoom,
  publicSnapshot,
  randomFuseMs,
  selectPartyPrompts,
} from './logic.mjs';

const now = () => Date.now();
const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const clone = (value) => structuredClone(value);

export class PartyRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.queue = Promise.resolve();
  }

  async locked(fn) {
    const previous = this.queue;
    let release;
    this.queue = new Promise((resolve) => { release = resolve; });
    await previous;
    try { return await fn(); } finally { release(); }
  }

  async room() {
    return await this.state.storage.get('room');
  }

  async save(room) {
    await this.state.storage.put('room', room);
    await this.syncIndex(room);
    await this.schedule(room);
    return room;
  }

  async schedule(room) {
    const deadlines = [];
    if (room.gameType === 'duel' && room.roundEndsAt && room.status === 'playing') deadlines.push(room.roundEndsAt);
    else if (room.fuseEndsAt && room.status === 'playing') deadlines.push(room.fuseEndsAt);
    if (room.expiresAt && ['lobby', 'playing'].includes(room.status)) deadlines.push(room.expiresAt);
    if (deadlines.length) await this.state.storage.setAlarm(Math.min(...deadlines));
    else await this.state.storage.deleteAlarm();
  }

  async syncIndex(room) {
    if (!this.env.DB) return;
    const p = publicRoom(room);
    await this.env.DB.prepare(
      `UPDATE party_rooms SET player_count=?, status=?, host_id=?, host_name=?, updated_at=?, expires_at=? WHERE id=?`,
    ).bind(p.playerCount, p.status, room.hostId, room.hostName, now(), room.expiresAt, room.id).run();
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/internal/create' && request.method === 'POST') {
      return this.locked(async () => {
        const input = await request.json();
        if (await this.room()) return json({ error: 'Room sudah dibuat.' }, 409);
        const createdAt = now();
        const room = {
          id: String(input.roomId),
          code: String(input.code),
          hostId: String(input.hostId),
          hostName: String(input.hostName || 'Penyelam').slice(0, 24),
          visibility: input.visibility === 'private' ? 'private' : 'public',
          mode: input.mode === 'rated' ? 'rated' : 'quick',
          gameType: input.gameType === 'duel' ? 'duel' : 'party',
          maxPlayers: Number(input.maxPlayers),
          status: 'lobby',
          createdAt,
          updatedAt: createdAt,
          expiresAt: createdAt + 15 * 60_000,
          players: [{
            id: String(input.hostId), name: String(input.hostName || 'Penyelam').slice(0, 24),
            hearts: 3, score: 0, rareProgress: 0, alive: true, online: false, ready: true,
            rating: Number(input.rating) || 1000, answered: false,
          }],
          prompts: [], promptIndex: 0, currentHolderId: null, fuseEndsAt: null,
          roundStartAt: null, roundEndsAt: null, roundMs: 25_000,
          duelAnswers: {}, duelHistory: [],
          usedAnswers: [], winnerId: null, lastEvent: { type: 'room-created', at: createdAt },
        };
        await this.save(room);
        return json({ room: publicRoom(room) }, 201);
      });
    }

    if (url.pathname === '/internal/join' && request.method === 'POST') {
      return this.locked(async () => {
        const room = await this.room();
        if (!room || room.status !== 'lobby') return json({ error: 'Room tidak tersedia untuk bergabung.' }, 409);
        const input = await request.json();
        const playerId = String(input.playerId || '');
        const existing = room.players.find((p) => p.id === playerId);
        if (existing) {
          existing.name = String(input.name || existing.name).slice(0, 24);
          existing.online = false;
          existing.ready = true;
        } else {
          if (room.players.length >= room.maxPlayers) return json({ error: 'Room sudah penuh.' }, 409);
          room.players.push({
            id: playerId, name: String(input.name || 'Penyelam').slice(0, 24),
            hearts: 3, score: 0, rareProgress: 0, alive: true, online: false, ready: true,
            rating: Number(input.rating) || 1000, answered: false,
          });
        }
        room.updatedAt = now();
        room.lastEvent = { type: 'player-joined', playerId, at: room.updatedAt };
        await this.save(room);
        await this.broadcast(room);
        return json({ room: publicRoom(room) });
      });
    }

    if (url.pathname === '/internal/snapshot' && request.method === 'GET') {
      const room = await this.room();
      return room ? json({ snapshot: publicSnapshot(room) }) : json({ error: 'Room tidak ditemukan.' }, 404);
    }

    if (url.pathname === '/internal/close' && request.method === 'POST') {
      return this.locked(async () => {
        const room = await this.room();
        if (!room) return json({ ok: true });
        room.status = 'expired';
        room.fuseEndsAt = null;
        room.updatedAt = now();
        await this.save(room);
        await this.broadcast(room);
        return json({ ok: true });
      });
    }

    if (url.pathname === '/connect' && request.method === 'GET') {
      if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json({ error: 'WebSocket diperlukan.' }, 426);
      const playerId = request.headers.get('x-krillnesia-player-id');
      if (!playerId) return json({ error: 'Sesi pemain tidak tersedia.' }, 403);
      return this.locked(async () => {
        const room = await this.room();
        if (!room || ['finished', 'expired'].includes(room.status)) return json({ error: 'Room sudah selesai.' }, 410);
        const player = room.players.find((p) => p.id === playerId);
        if (!player) return json({ error: 'Pemain belum terdaftar di room.' }, 403);
        const pair = new WebSocketPair();
        const client = pair[0];
        const server = pair[1];
        this.state.acceptWebSocket(server);
        server.serializeAttachment({ playerId: player.id });
        player.online = true;
        player.disconnectUntil = null;
        room.updatedAt = now();
        room.lastEvent = { type: 'player-connected', playerId: player.id, at: room.updatedAt };
        await this.save(room);
        server.send(JSON.stringify({ type: 'snapshot', snapshot: publicSnapshot(room) }));
        await this.broadcast(room, server);
        return new Response(null, { status: 101, webSocket: client });
      });
    }

    return json({ error: 'Rute room tidak ditemukan.' }, 404);
  }

  async webSocketMessage(socket, message) {
    await this.locked(async () => {
      const rawMessage = typeof message === 'string' ? message : new TextDecoder().decode(message);
      if (rawMessage.length > 4096) return this.send(socket, { type: 'error', message: 'Pesan terlalu besar.' });
      let input;
      try { input = JSON.parse(rawMessage); }
      catch { return this.send(socket, { type: 'error', message: 'Pesan tidak valid.' }); }
      const attachment = socket.deserializeAttachment() || {};
      const playerId = attachment.playerId;
      const room = await this.room();
      if (!room || !playerId) return this.send(socket, { type: 'error', message: 'Sesi room tidak ditemukan.' });
      const player = room.players.find((p) => p.id === playerId);
      if (!player) return this.send(socket, { type: 'error', message: 'Pemain tidak terdaftar.' });
      const stamp = now();
      if (!player.messageWindowStart || stamp - player.messageWindowStart >= 5000) {
        player.messageWindowStart = stamp;
        player.messageCount = 0;
      }
      player.messageCount = (player.messageCount || 0) + 1;
      await this.state.storage.put('room', room);
      if (player.messageCount > 16) return this.send(socket, { type: 'error', message: 'Terlalu banyak aksi. Tunggu sebentar.' });

      if (input.action === 'ready') {
        player.ready = input.ready !== false;
        room.updatedAt = now();
        await this.save(room);
        await this.broadcast(room);
        return;
      }

      if (input.action === 'start') {
        if (playerId !== room.hostId) return this.send(socket, { type: 'error', message: 'Hanya host yang dapat memulai.' });
        if (room.status !== 'lobby' || room.players.length < 2) return this.send(socket, { type: 'error', message: 'Butuh minimal dua pemain di lobi.' });
        if (room.gameType === 'duel' && (room.players.length !== 2 || room.players.some(p => !p.online))) return this.send(socket, { type: 'error', message: 'Duel membutuhkan dua pemain yang terhubung.' });
        if (room.players.some((p) => !p.ready)) return this.send(socket, { type: 'error', message: 'Semua pemain harus siap.' });
        room.status = 'playing';
        room.expiresAt = now() + 2 * 60 * 60 * 1000;
        room.prompts = selectPartyPrompts(room.id, etDate());
        room.promptIndex = 0;
        room.usedAnswers = [];
        if (room.gameType === 'duel') {
          room.roundMs = 25_000;
          room.roundStartAt = now() + 3_000;
          room.roundEndsAt = room.roundStartAt + room.roundMs;
          room.duelAnswers = {};
          room.duelHistory = [];
          room.currentHolderId = null;
          room.fuseEndsAt = null;
          room.players.forEach((p) => { p.answered = false; p.score = 0; p.rareProgress = 0; p.alive = true; });
        } else {
          room.currentHolderId = room.players.find((p) => p.alive)?.id || null;
          room.fuseEndsAt = now() + randomFuseMs();
          room.roundStartAt = null;
          room.roundEndsAt = null;
          room.players.forEach((p) => { p.answered = false; });
        }
        room.lastEvent = { type: 'game-started', at: now() };
        await this.save(room);
        await this.broadcast(room);
        return;
      }

      if (input.action === 'answer') {
        if (room.status !== 'playing') return this.send(socket, { type: 'error', message: 'Permainan belum dimulai.' });
        if (room.gameType === 'duel') {
          await this.answerDuel(socket, room, player, input);
          return;
        }
        if (!player.alive || room.currentHolderId !== playerId) return this.send(socket, { type: 'error', message: 'Sekarang bukan giliranmu.' });
        if (now() >= room.fuseEndsAt) return this.send(socket, { type: 'error', message: 'Terlambat. Puffer sudah meletus.' });
        const prompt = room.prompts[room.promptIndex];
        const raw = String(input.answer || '').trim().slice(0, 128);
        if (!raw) return this.send(socket, { type: 'error', message: 'Masukkan jawaban terlebih dahulu.' });
        const match = matchAnswer(raw, prompt.answers, prompt);
        if (!match) return this.send(socket, { type: 'rejected', message: 'Jawaban belum cocok. Coba lagi!' });
        if (match.correction && input.confirm !== true) {
          return this.send(socket, { type: 'correction', original: raw, answer: match.answer });
        }
        const normalized = String(match.answer || raw).normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        if (room.usedAnswers.includes(normalized)) return this.send(socket, { type: 'rejected', message: 'Jawaban itu sudah dipakai pada soal ini.' });
        room.usedAnswers.push(normalized);
        const score = TIERS[match.tier]?.score || 0;
        player.score += score;
        player.rareProgress += score;
        let extraHeart = false;
        const heartThreshold = Math.max(1, Number(this.env.PARTY_EXTRA_HEART_SCORE) || EXTRA_HEART_SCORE);
        if (player.rareProgress >= heartThreshold && player.hearts < 5) {
          player.rareProgress -= heartThreshold;
          player.hearts += 1;
          extraHeart = true;
        }
        player.answered = true;
        const remaining = room.fuseEndsAt - now();
        const alive = room.players.filter((p) => p.alive);
        const allAnswered = alive.every((p) => p.answered);
        if (allAnswered) {
          room.promptIndex = (room.promptIndex + 1) % room.prompts.length;
          room.usedAnswers = [];
          room.players.forEach((p) => { p.answered = false; });
        }
        room.currentHolderId = this.nextAlive(room, playerId);
        room.fuseEndsAt = now() + fuseAfterPass(remaining);
        room.lastEvent = {
          type: 'answer-accepted', playerId, answer: match.answer, tier: match.tier,
          score, extraHeart, at: now(),
        };
        await this.save(room);
        await this.broadcast(room);
        return;
      }

      if (input.action === 'leave') {
        if (room.gameType === 'duel' && room.status === 'lobby') {
          room.players = room.players.filter(p => p.id !== playerId);
          if (!room.players.length) room.status = 'expired';
          else if (room.hostId === playerId) { room.hostId = room.players[0].id; room.hostName = room.players[0].name; }
          room.updatedAt = now();
          room.lastEvent = { type: 'player-left', playerId, at: now() };
          await this.save(room);
          await this.broadcast(room, socket);
          return;
        }
        player.online = false;
        player.disconnectUntil = now() + 60_000;
        if (room.hostId === playerId) room.hostId = room.players.find((p) => p.id !== playerId && p.online)?.id || room.players.find((p) => p.id !== playerId && p.alive)?.id || playerId;
        if (room.status === 'playing' && room.gameType !== 'duel' && room.currentHolderId === playerId) {
          room.currentHolderId = this.nextAlive(room, playerId);
        }
        room.updatedAt = now();
        room.lastEvent = { type: 'player-left', playerId, at: room.updatedAt };
        await this.save(room);
        await this.broadcast(room);
        return;
      }

      this.send(socket, { type: 'error', message: 'Aksi tidak dikenal.' });
    });
  }

  async webSocketClose(socket) {
    const attachment = socket.deserializeAttachment() || {};
    const playerId = attachment.playerId;
    if (!playerId) return;
    await this.locked(async () => {
      const room = await this.room();
      if (!room) return;
      const player = room.players.find((p) => p.id === playerId);
      if (!player) return;
      if (room.gameType === 'duel' && this.state.getWebSockets().some(ws => ws !== socket && ws.deserializeAttachment()?.playerId === playerId && ws.readyState === 1)) return;
      player.online = false;
      player.disconnectUntil = now() + 60_000;
      if (room.hostId === playerId) room.hostId = room.players.find((p) => p.id !== playerId && p.online)?.id || room.players.find((p) => p.id !== playerId && p.alive)?.id || playerId;
      if (room.status === 'playing' && room.gameType !== 'duel' && room.currentHolderId === playerId) {
        room.currentHolderId = this.nextAlive(room, playerId);
      }
      room.updatedAt = now();
      room.lastEvent = { type: 'player-disconnected', playerId, at: room.updatedAt };
      await this.save(room);
      await this.broadcast(room);
    });
  }

  async webSocketError(socket) {
    await this.webSocketClose(socket);
  }

  async alarm() {
    await this.locked(async () => {
      const room = await this.room();
      if (!room) return;
      const currentTime = now();
      if (['lobby', 'playing'].includes(room.status) && currentTime >= room.expiresAt) {
        room.status = 'expired';
        room.fuseEndsAt = null;
        room.currentHolderId = null;
        room.lastEvent = { type: 'room-expired', at: currentTime };
        await this.save(room);
        await this.broadcast(room);
        return;
      }
      if (room.gameType === 'duel') {
        if (!room.roundEndsAt || currentTime < room.roundEndsAt) {
          await this.schedule(room);
          return;
        }
        await this.advanceDuel(room, currentTime, true);
        return;
      }
      if (room.status !== 'playing' || !room.fuseEndsAt || currentTime < room.fuseEndsAt) {
        await this.schedule(room);
        return;
      }
      const holder = room.players.find((p) => p.id === room.currentHolderId && p.alive);
      if (holder) {
        holder.hearts = Math.max(0, holder.hearts - 1);
        if (holder.hearts === 0) holder.alive = false;
      }
      const survivors = room.players.filter((p) => p.alive);
      if (survivors.length <= 1) {
        room.status = 'finished';
        room.winnerId = survivors[0]?.id || null;
        room.currentHolderId = null;
        room.fuseEndsAt = null;
        room.lastEvent = { type: 'game-finished', eliminatedId: holder?.id || null, at: currentTime };
        await this.applyRatings(room);
      } else {
        room.currentHolderId = this.nextAlive(room, holder?.id || null);
        room.fuseEndsAt = currentTime + randomFuseMs();
        room.lastEvent = { type: 'fuse-popped', eliminatedId: holder?.id || null, at: currentTime };
      }
      await this.save(room);
      await this.broadcast(room);
    });
  }

  async answerDuel(socket, room, player, input) {
    if (!Number.isInteger(input.round) || input.round !== room.promptIndex + 1) return this.send(socket, { type: 'error', message: 'Ronde telah berubah. Tunggu soal terbaru.' });
    const stamp = now();
    if (stamp < (room.roundStartAt || 0)) {
      return this.send(socket, { type: 'error', message: 'Ronde belum dimulai.' });
    }
    if (!room.roundEndsAt || stamp >= room.roundEndsAt) {
      await this.advanceDuel(room, stamp, true);
      return this.send(socket, { type: 'error', message: 'Waktu ronde sudah habis.' });
    }
    if (player.answered) {
      return this.send(socket, { type: 'error', message: 'Jawaban ronde ini sudah dikirim.' });
    }
    const prompt = room.prompts[room.promptIndex];
    const raw = String(input.answer || '').trim().slice(0, 128);
    if (!raw) return this.send(socket, { type: 'error', message: 'Masukkan jawaban terlebih dahulu.' });
    const match = matchAnswer(raw, prompt.answers, prompt);
    if (!match) return this.send(socket, { type: 'rejected', message: 'Jawaban belum cocok. Coba lagi!' });
    if (match.correction && input.confirm !== true) {
      return this.send(socket, { type: 'correction', original: raw, answer: match.answer });
    }
    const score = TIERS[match.tier]?.score || 0;
    player.score += score;
    player.rareProgress += score;
    player.answered = true;
    room.duelAnswers ||= {};
    room.duelAnswers[player.id] = { answer: match.answer, tier: match.tier, score, at: stamp };
    room.updatedAt = stamp;
    room.lastEvent = { type: 'duel-answer-accepted', playerId: player.id, score, at: stamp };
    if (room.players.length >= 2 && room.players.every((entry) => entry.answered)) {
      await this.advanceDuel(room, stamp, false);
      return;
    }
    await this.save(room);
    await this.broadcast(room);
  }

  async advanceDuel(room, stamp = now(), timedOut = false) {
    if (room.status !== 'playing' || room.gameType !== 'duel') return;
    const prompt = room.prompts[room.promptIndex];
    if (!prompt) return;
    const answers = room.duelAnswers || {};
    const results = room.players.map((player) => {
      const answer = answers[player.id];
      return {
        playerId: player.id,
        name: player.name,
        answer: answer?.answer || null,
        tier: answer?.tier || null,
        score: answer?.score || 0,
        timedOut: !answer,
      };
    });
    room.duelHistory ||= [];
    room.duelHistory.push({
      round: room.promptIndex + 1,
      promptId: prompt.id,
      promptText: prompt.text,
      category: prompt.category,
      results,
    });
    room.updatedAt = stamp;
    if (room.promptIndex >= 6) {
      room.status = 'finished';
      room.roundStartAt = null;
      room.roundEndsAt = null;
      room.fuseEndsAt = null;
      room.currentHolderId = null;
      const ranked = [...room.players].sort((a, b) => b.score - a.score);
      room.winnerId = ranked.length > 1 && ranked[0].score === ranked[1].score
        ? null
        : (ranked[0]?.id || null);
      room.lastEvent = {
        type: 'duel-finished',
        winnerId: room.winnerId,
        draw: room.winnerId === null,
        timedOut,
        at: stamp,
      };
      if (room.winnerId) await this.applyRatings(room);
    } else {
      room.promptIndex += 1;
      room.duelAnswers = {};
      room.players.forEach((player) => { player.answered = false; });
      room.roundStartAt = stamp + 3_000;
      room.roundEndsAt = room.roundStartAt + (room.roundMs || 25_000);
      room.lastEvent = {
        type: 'duel-round-advanced',
        round: room.promptIndex + 1,
        timedOut,
        at: stamp,
      };
    }
    await this.save(room);
    await this.broadcast(room);
  }

  nextAlive(room, afterId) {
    const players = room.players;
    if (!players.length) return null;
    const start = Math.max(-1, players.findIndex((p) => p.id === afterId));
    for (let step = 1; step <= players.length; step++) {
      const candidate = players[(start + step + players.length) % players.length];
      if (candidate.alive) return candidate.id;
    }
    return null;
  }

  async applyRatings(room) {
    if (room.mode !== 'rated' || !this.env.DB || !room.winnerId) return;
    const aliveWinner = room.players.find((p) => p.id === room.winnerId);
    if (!aliveWinner) return;
    const K = 24;
    for (const player of room.players) {
      if (player.id === room.winnerId) continue;
      const expected = 1 / (1 + 10 ** ((player.rating - aliveWinner.rating) / 400));
      const delta = Math.max(1, Math.round(K * (1 - expected)));
      await this.env.DB.prepare('UPDATE players SET rating=rating+?, updated_at=? WHERE id=?')
        .bind(delta, now(), aliveWinner.id).run();
      await this.env.DB.prepare('UPDATE players SET rating=MAX(100, rating-?), updated_at=? WHERE id=?')
        .bind(delta, now(), player.id).run();
    }
  }

  async broadcast(room, except = null) {
    const payload = JSON.stringify({ type: 'snapshot', snapshot: publicSnapshot(room) });
    for (const socket of this.state.getWebSockets()) {
      if (socket === except) continue;
      try { socket.send(payload); } catch { /* closed socket */ }
    }
  }

  send(socket, value) {
    try { socket.send(JSON.stringify(value)); } catch { /* closed socket */ }
  }
}
