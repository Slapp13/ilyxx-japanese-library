import { BANK } from '../../bank-active.mjs';

export const PARTY_SIZES = Object.freeze([2, 3, 4, 5, 6, 8, 9, 10]);
export const FUSE_MIN_MS = 10_000;
export const FUSE_MAX_MS = 30_000;
export const FUSE_FLOOR_MS = 8_000;
export const EXTRA_HEART_SCORE = 100; // Krillnesia tuning; original threshold is not publicly documented.

export function normalizeAnswer(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/c\+\+/g, 'cplusplus')
    .replace(/c#/g, 'csharp')
    .replace(/&/g, 'dan')
    .replace(/[^a-z0-9]/g, '');
}

export function randomFuseMs(random = null) {
  const value = random ? random() : crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  return FUSE_MIN_MS + Math.floor(value * (FUSE_MAX_MS - FUSE_MIN_MS + 1));
}

export function fuseAfterPass(remainingMs) {
  return remainingMs < FUSE_FLOOR_MS ? FUSE_FLOOR_MS : Math.max(1, remainingMs);
}

export function validatePartySize(value) {
  const size = Number(value);
  if (!PARTY_SIZES.includes(size)) throw new Error('Jumlah pemain tidak didukung.');
  return size;
}

export function validateUsername(value) {
  const username = String(value ?? '').trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    throw new Error('Nama pengguna harus 3-20 karakter: huruf, angka, atau garis bawah.');
  }
  if (/^(admin|administrator|moderator|support|krillnesia|system|null|undefined)$/.test(username)) {
    throw new Error('Nama pengguna tersebut tidak tersedia.');
  }
  return username;
}

function seededRandom(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function selectPartyPrompts(seed, date = new Date().toISOString().slice(0, 10)) {
  const random = seededRandom(`${seed}:${date}`);
  const pool = BANK.filter((q) => Array.isArray(q.answers) && q.answers.some((answer) => !answer.validFrom || answer.validFrom <= date));
  const shuffled = shuffle(pool, random);
  const seenCategories = new Set();
  const chosen = [];
  for (const question of shuffled) {
    if (!seenCategories.has(question.category)) {
      seenCategories.add(question.category);
      chosen.push(question);
    }
    if (chosen.length === 7) break;
  }
  for (const question of shuffled) {
    if (chosen.length === 7) break;
    if (!chosen.includes(question)) chosen.push(question);
  }
  if (chosen.length !== 7) throw new Error('Bank soal belum cukup untuk pesta.');
  const validThroughDate = date;
  return chosen.map((question) => ({
    id: question.id,
    category: question.category,
    text: question.text,
    answers: question.answers.filter((answer) => !answer.validFrom || answer.validFrom <= validThroughDate),
  }));
}

export function publicRoom(room) {
  return {
    id: room.id,
    code: room.code,
    hostName: room.hostName,
    visibility: room.visibility,
    mode: room.mode,
    gameType: room.gameType || 'party',
    maxPlayers: room.maxPlayers,
    playerCount: room.players.length,
    status: room.status,
    createdAt: room.createdAt,
  };
}

export function publicSnapshot(room, now = Date.now()) {
  const current = room.prompts?.[room.promptIndex];
  return {
    id: room.id,
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    mode: room.mode,
    gameType: room.gameType || 'party',
    visibility: room.visibility,
    maxPlayers: room.maxPlayers,
    serverNow: now,
    round: (room.promptIndex ?? 0) + 1,
    roundStartAt: room.roundStartAt ?? null,
    roundEndsAt: room.roundEndsAt ?? null,
    roundMs: room.roundMs ?? 25_000,
    duelHistory: room.gameType === 'duel' ? (room.duelHistory ?? []) : [],
    prompt: current ? { id: current.id, category: current.category, text: current.text } : null,
    currentHolderId: room.currentHolderId ?? null,
    fuseEndsAt: room.fuseEndsAt ?? null,
    fuseRemainingMs: room.fuseEndsAt ? Math.max(0, room.fuseEndsAt - now) : null,
    players: (room.players ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      hearts: p.hearts,
      score: p.score,
      rareProgress: p.rareProgress,
      alive: p.alive,
      online: p.online,
      ready: p.ready,
      answered: !!p.answered,
      rating: p.rating,
    })),
    winnerId: room.winnerId ?? null,
    lastEvent: room.lastEvent ?? null,
  };
}
