import { BANK, BANK_VERSION } from '../../bank-active.mjs';
import { TIERS, matchAnswer, ROUND_MS, PREVIEW_MS } from '../../rules.mjs';
import { PARTY_SIZES, selectPartyPrompts, validatePartySize, validateUsername } from './logic.mjs';
import { PartyRoom } from './party-room.mjs';

const API = '/api/krillnesia';
const SESSION_COOKIE = 'kn_session';
const OAUTH_COOKIE = 'kn_oauth_state';
const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;
const OAUTH_TTL = 10 * 60 * 1000;
const now = () => Date.now();
const json = (value, status = 200, headers = {}) => {
  const responseHeaders = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  const extraHeaders = new Headers(headers);
  extraHeaders.forEach((headerValue, headerName) => {
    if (headerName.toLowerCase() !== 'set-cookie') responseHeaders.set(headerName, headerValue);
  });
  const cookies = typeof extraHeaders.getSetCookie === 'function'
    ? extraHeaders.getSetCookie()
    : (extraHeaders.get('set-cookie') ? [extraHeaders.get('set-cookie')] : []);
  for (const cookie of cookies) responseHeaders.append('set-cookie', cookie);
  return new Response(JSON.stringify(value), { status, headers: responseHeaders });
};
const fail = (message, status = 400) => json({ error: message }, status);
const uuid = () => crypto.randomUUID();
const bytes = (n = 32) => crypto.getRandomValues(new Uint8Array(n));
const b64url = (input) => btoa(String.fromCharCode(...new Uint8Array(input)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
const hex = (input) => [...new Uint8Array(input)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (value) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
const constantTimeEqual = (a, b) => { if (a.length !== b.length) return false; let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i); return diff === 0; };
const randomToken = (n = 32) => b64url(bytes(n));
const cookieMap = (request) => Object.fromEntries((request.headers.get('cookie') || '').split(';').map((part) => {
  const i = part.indexOf('=');
  return i < 0 ? ['', ''] : [part.slice(0, i).trim(), decodeURIComponent(part.slice(i + 1).trim())];
}).filter(([key]) => key));
const secureCookie = (name, value, maxAge, path = '/') => `${name}=${encodeURIComponent(value)}; Path=${path}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
const clearCookie = (name, path = '/') => `${name}=; Path=${path}; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
const appendCookie = (headers, value) => headers.append('set-cookie', value);
const originOf = (request) => {
  const origin = request.headers.get('origin');
  return origin ? new URL(origin).origin : null;
};
const appOrigin = (env) => new URL(env.APP_ORIGIN || 'http://localhost:8787').origin;

const corsHeaders = (origin) => new Headers({
  'access-control-allow-origin': origin,
  'access-control-allow-credentials': 'true',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'Content-Type, X-CSRF-Token',
  'access-control-max-age': '86400',
  'vary': 'Origin',
});

function withCors(response, origin) {
  if (!origin || response.status === 101) return response;

  const headers = new Headers(response.headers);
  headers.set('access-control-allow-origin', origin);
  headers.set('access-control-allow-credentials', 'true');

  const vary = headers.get('vary');
  headers.set('vary', vary ? vary + ', Origin' : 'Origin');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
const safeReturnUrl = (env) => env.APP_RETURN_URL || `${appOrigin(env)}/krillnesia/online/`;
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(`${value}T00:00:00Z`))
  && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const jakartaDate = (time = now()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(time));
const dayNumber = (date) => Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.parse('2026-01-01T00:00:00Z')) / 86400000) + 1;
const playerId = (session) => session.player_id;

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
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function dailyPrompts(date) {
  const random = seededRandom(`krillnesia:${BANK_VERSION}:daily:${date}`);
  const pool = shuffle(BANK.filter((q) => q.answers?.some((a) => !a.validFrom || a.validFrom <= date)), random);
  const categories = new Set();
  const chosen = [];
  for (const q of pool) {
    if (!categories.has(q.category)) {
      categories.add(q.category);
      chosen.push(q);
    }
    if (chosen.length === 7) break;
  }
  for (const q of pool) {
    if (chosen.length === 7) break;
    if (!chosen.includes(q)) chosen.push(q);
  }
  if (chosen.length !== 7) throw new Error('Bank soal harian belum cukup.');
  return chosen.map((q) => ({ ...q, answers: q.answers.filter((a) => !a.validFrom || a.validFrom <= date) }));
}
function promptDto(run) {
  const p = run.prompts[run.round];
  return p ? { id: p.id, text: p.text, category: p.category } : null;
}
function dailyDto(run) {
  return {
    runId: run.id, date: run.game_date, round: run.round, totalRounds: 7,
    roundStart: run.round_start, completed: !!run.completed,
    results: JSON.parse(run.results_json || '[]'),
    score: JSON.parse(run.results_json || '[]').reduce((sum, result) => sum + result.score, 0),
    prompt: run.completed ? null : promptDto(run),
    serverNow: now(), previewMs: PREVIEW_MS, roundMs: ROUND_MS,
  };
}
function parseRun(row) {
  return { ...row, prompts: JSON.parse(row.prompts_json), results: JSON.parse(row.results_json || '[]') };
}

async function ensureDailyScore(env, player, row) {
  if (!row?.completed) return;
  const run = parseRun(row);
  const score = run.results.reduce((sum, result) => sum + result.score, 0);
  await env.DB.prepare(`INSERT INTO daily_scores(player_id,game_date,score,results_json,source,completed_at) VALUES(?,?,?,?,?,?)
    ON CONFLICT(player_id,game_date) DO UPDATE SET score=MAX(daily_scores.score,excluded.score),results_json=CASE WHEN excluded.score>daily_scores.score THEN excluded.results_json ELSE daily_scores.results_json END,source=CASE WHEN excluded.score>daily_scores.score THEN excluded.source ELSE daily_scores.source END,completed_at=MAX(daily_scores.completed_at,excluded.completed_at)`)
    .bind(player, run.game_date, score, JSON.stringify(run.results), 'server', row.updated_at || now()).run();
}
function playerView(row) {
  return {
    id: row.id || row.player_id, kind: row.kind, guest: row.kind === 'guest',
    displayName: row.display_name, username: row.username,
    email: row.kind === 'account' ? row.email : null,
    avatarUrl: row.avatar_url, shareAnswers: !!row.share_answers, rating: row.rating,
  };
}

async function createGuest(env) {
  const id = `guest_${uuid()}`;
  const stamp = now();
  await env.DB.prepare(
    `INSERT INTO players(id,kind,display_name,created_at,updated_at) VALUES(?,?,?,?,?)`,
  ).bind(id, 'guest', 'Penyelam', stamp, stamp).run();
  return id;
}
async function createSession(env, id) {
  const token = randomToken(32);
  const csrf = randomToken(24);
  const stamp = now();
  const tokenHash = await sha256(token);
  const csrfHash = await sha256(csrf);
  await env.DB.prepare(
    `INSERT INTO sessions(token_hash,player_id,csrf_hash,expires_at,created_at,last_seen_at) VALUES(?,?,?,?,?,?)`,
  ).bind(tokenHash, id, csrfHash, stamp + SESSION_TTL, stamp, stamp).run();
  await env.DB.prepare('INSERT INTO csrf_tokens(token_hash,session_token_hash,expires_at,created_at) VALUES(?,?,?,?)')
    .bind(csrfHash, tokenHash, stamp + SESSION_TTL, stamp).run();
  return { token, csrf };
}
async function getSession(request, env) {
  const token = cookieMap(request)[SESSION_COOKIE];
  if (!token) return null;
  const hash = await sha256(token);
  const row = await env.DB.prepare(
    `SELECT s.token_hash,s.player_id,s.csrf_hash,s.expires_at,p.kind,p.google_sub,p.email,p.display_name,p.username,p.avatar_url,p.share_answers,p.rating
     FROM sessions s JOIN players p ON p.id=s.player_id WHERE s.token_hash=? LIMIT 1`,
  ).bind(hash).first();
  if (!row) return null;
  if (row.expires_at <= now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(hash).run();
    return null;
  }
  await env.DB.prepare('UPDATE sessions SET last_seen_at=? WHERE token_hash=?').bind(now(), hash).run();
  return row;
}
async function requireSession(request, env) {
  const session = await getSession(request, env);
  if (!session) throw Object.assign(new Error('Sesi tidak ditemukan. Muat ulang halaman.'), { status: 401 });
  return session;
}
async function requireMutation(request, env, session) {
  if (originOf(request) !== appOrigin(env)) throw Object.assign(new Error('Asal permintaan tidak diizinkan.'), { status: 403 });
  const supplied = request.headers.get('x-csrf-token') || '';
  const suppliedHash = supplied ? await sha256(supplied) : '';
  const validToken = suppliedHash ? await env.DB.prepare(
    'SELECT 1 AS valid FROM csrf_tokens WHERE session_token_hash=? AND token_hash=? AND expires_at>? LIMIT 1',
  ).bind(session.token_hash, suppliedHash, now()).first() : null;
  if (!validToken) {
    throw Object.assign(new Error('Token keamanan tidak valid. Muat ulang halaman.'), { status: 403 });
  }
}
async function rateLimit(env, key, maxHits = 30, windowMs = 60_000) {
  const stamp = now();
  const row = await env.DB.prepare(`INSERT INTO rate_limits(bucket,hits,reset_at) VALUES(?,?,?)
    ON CONFLICT(bucket) DO UPDATE SET
      hits=CASE WHEN rate_limits.reset_at<=? THEN 1 ELSE rate_limits.hits+1 END,
      reset_at=CASE WHEN rate_limits.reset_at<=? THEN ? ELSE rate_limits.reset_at END
    RETURNING hits,reset_at`)
    .bind(key, 1, stamp + windowMs, stamp, stamp, stamp + windowMs).first();
  return !!row && row.hits <= maxHits;
}

async function getPlayer(env, id) {
  return env.DB.prepare('SELECT * FROM players WHERE id=?').bind(id).first();
}
async function roomStub(env, id) {
  return env.PARTY_ROOMS.get(env.PARTY_ROOMS.idFromName(id));
}
function roomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = bytes(4);
  return [...random].map((b) => alphabet[b % alphabet.length]).join('');
}

async function startGoogleLogin(request, env) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_REDIRECT_URI) return fail('Google Sign-In belum dikonfigurasi.', 503);
  const session = await getSession(request, env);
  let guestId = session?.kind === 'guest' ? session.player_id : null;
  const headers = new Headers();
  if (!session) {
    guestId = await createGuest(env);
    const created = await createSession(env, guestId);
    appendCookie(headers, secureCookie(SESSION_COOKIE, created.token, SESSION_TTL / 1000));
  }
  const state = randomToken(24);
  const nonce = randomToken(24);
  const verifier = randomToken(48);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  await env.DB.prepare('INSERT INTO oauth_states(state_hash,nonce,verifier,guest_player_id,expires_at) VALUES(?,?,?,?,?)')
    .bind(await sha256(state), nonce, verifier, guestId, now() + OAUTH_TTL).run();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  url.searchParams.set('redirect_uri', env.GOOGLE_REDIRECT_URI);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('nonce', nonce);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  appendCookie(headers, secureCookie(OAUTH_COOKIE, state, OAUTH_TTL / 1000, `${API}/auth/google/callback`));
  headers.set('location', url.toString());
  return new Response(null, { status: 302, headers });
}

let googleJwksCache = null;
let googleJwksExpiry = 0;
async function verifyGoogleIdToken(token, env, expectedNonce) {
  const parts = String(token).split('.');
  if (parts.length !== 3) throw new Error('Token Google tidak valid.');
  const decodeBase64Url = (value) => { const raw = value.replace(/-/g, '+').replace(/_/g, '/'); return atob(raw + '='.repeat((4 - raw.length % 4) % 4)); };
  const decode = (value) => JSON.parse(decodeBase64Url(value));
  const header = decode(parts[0]);
  const payload = decode(parts[1]);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Algoritma token Google tidak didukung.');
  if (!googleJwksCache || googleJwksExpiry < now()) {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/certs');
    if (!response.ok) throw new Error('Kunci verifikasi Google tidak tersedia.');
    googleJwksCache = await response.json();
    googleJwksExpiry = now() + 60 * 60 * 1000;
  }
  const jwk = googleJwksCache.keys.find((key) => key.kid === header.kid);
  if (!jwk) throw new Error('Kunci token Google tidak ditemukan.');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const signature = Uint8Array.from(decodeBase64Url(parts[2]), (c) => c.charCodeAt(0));
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signed)) throw new Error('Tanda tangan token Google tidak valid.');
  const issuerOk = ['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss);
  const audienceOk = payload.aud === env.GOOGLE_CLIENT_ID || (Array.isArray(payload.aud) && payload.aud.includes(env.GOOGLE_CLIENT_ID) && payload.azp === env.GOOGLE_CLIENT_ID);
  const issuedAtOk = !payload.iat || Number(payload.iat) * 1000 <= now() + 60_000;
  if (!issuerOk || !audienceOk || !issuedAtOk || Number(payload.exp) * 1000 <= now() || payload.nonce !== expectedNonce) {
    throw new Error('Klaim identitas Google tidak cocok.');
  }
  if (!payload.sub || payload.email_verified !== true) throw new Error('Akun Google belum terverifikasi.');
  return payload;
}

async function finishGoogleLogin(request, env) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state') || '';
  const cookieState = cookieMap(request)[OAUTH_COOKIE] || '';
  if (!state || !cookieState || !constantTimeEqual(state, cookieState)) return fail('Verifikasi login tidak cocok.', 400);
  const stateHash = await sha256(state);
  const oauth = await env.DB.prepare('SELECT * FROM oauth_states WHERE state_hash=?').bind(stateHash).first();
  await env.DB.prepare('DELETE FROM oauth_states WHERE state_hash=?').bind(stateHash).run();
  if (!oauth || oauth.expires_at <= now()) return fail('Sesi login kedaluwarsa. Silakan coba lagi.', 400);
  const code = url.searchParams.get('code');
  if (!code) return fail('Google tidak mengembalikan kode login.', 400);
  if (!env.GOOGLE_CLIENT_SECRET) return fail('Google Sign-In belum memiliki client secret.', 503);
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: env.GOOGLE_REDIRECT_URI, grant_type: 'authorization_code', code_verifier: oauth.verifier,
    }),
  });
  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok || !tokenData.id_token) return fail('Google menolak proses login.', 401);
  const identity = await verifyGoogleIdToken(tokenData.id_token, env, oauth.nonce);
  let player = await env.DB.prepare('SELECT * FROM players WHERE google_sub=?').bind(identity.sub).first();
  let mergeToken = null;
  if (!player && oauth.guest_player_id) {
    player = await getPlayer(env, oauth.guest_player_id);
    if (player?.kind === 'guest') {
      await env.DB.prepare(`UPDATE players SET kind='account',google_sub=?,email=?,display_name=?,avatar_url=?,updated_at=? WHERE id=?`)
        .bind(identity.sub, identity.email, String(identity.name || 'Penyelam').slice(0, 80), identity.picture || null, now(), player.id).run();
      player = await getPlayer(env, player.id);
    }
  }
  if (!player) {
    const id = `acct_${uuid()}`;
    await env.DB.prepare(`INSERT INTO players(id,kind,google_sub,email,display_name,avatar_url,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)`)
      .bind(id, 'account', identity.sub, identity.email, String(identity.name || 'Penyelam').slice(0, 80), identity.picture || null, now(), now()).run();
    player = await getPlayer(env, id);
  } else if (player.kind === 'account') {
    await env.DB.prepare('UPDATE players SET email=?,display_name=?,avatar_url=?,updated_at=? WHERE id=?')
      .bind(identity.email, String(identity.name || player.display_name).slice(0, 80), identity.picture || null, now(), player.id).run();
    player = await getPlayer(env, player.id);
    if (oauth.guest_player_id && oauth.guest_player_id !== player.id) {
      const guest = await getPlayer(env, oauth.guest_player_id);
      if (guest?.kind === 'guest') {
        mergeToken = randomToken(24);
        await env.DB.prepare('INSERT INTO guest_merges(token_hash,account_id,guest_player_id,expires_at,created_at) VALUES(?,?,?,?,?)')
          .bind(await sha256(mergeToken), player.id, guest.id, now() + 10 * 60_000, now()).run();
      }
    }
  }
  const session = await createSession(env, player.id);
  const returnUrl = new URL(safeReturnUrl(env));
  if (mergeToken) returnUrl.searchParams.set('merge', mergeToken);
  const headers = new Headers({ location: returnUrl.toString() });
  appendCookie(headers, secureCookie(SESSION_COOKIE, session.token, SESSION_TTL / 1000));
  appendCookie(headers, clearCookie(OAUTH_COOKIE, `${API}/auth/google/callback`));
  return new Response(null, { status: 302, headers });
}

async function friendsList(env, id) {
  const friends = await env.DB.prepare(
    `SELECT p.id,p.username,p.display_name,p.avatar_url,p.rating FROM friendships f JOIN players p ON p.id=f.friend_id WHERE f.player_id=? ORDER BY p.username`,
  ).bind(id).all();
  const incoming = await env.DB.prepare(
    `SELECT r.id,p.username,p.display_name,r.created_at FROM friend_requests r JOIN players p ON p.id=r.sender_id WHERE r.receiver_id=? ORDER BY r.created_at DESC`,
  ).bind(id).all();
  const outgoing = await env.DB.prepare(
    `SELECT r.id,p.username,p.display_name,r.created_at FROM friend_requests r JOIN players p ON p.id=r.receiver_id WHERE r.sender_id=? ORDER BY r.created_at DESC`,
  ).bind(id).all();
  return { friends: friends.results || [], incoming: incoming.results || [], outgoing: outgoing.results || [] };
}

async function apiHandler(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.slice(API.length) || '/';
  if (path === '/health' && request.method === 'GET') return json({ ok: true, service: 'krillnesia-online', version: '1.0.0' });
  if (path.startsWith('/auth/google/')) return fail('Login Google dinonaktifkan. Gunakan Ilyxx ID lokal.', 410);

  if (path === '/me' && request.method === 'GET') {
    let session = await getSession(request, env);
    const headers = new Headers();
    if (!session) {
      const id = await createGuest(env);
      const created = await createSession(env, id);
      session = await getSession(new Request(request.url, { headers: { cookie: `${SESSION_COOKIE}=${created.token}` } }), env);
      appendCookie(headers, secureCookie(SESSION_COOKIE, created.token, SESSION_TTL / 1000));
      return json({ player: playerView(session), csrf: created.csrf }, 200, headers);
    }
    const csrf = randomToken(24);
    const csrfHash = await sha256(csrf);
    const stamp = now();
    await env.DB.prepare('INSERT INTO csrf_tokens(token_hash,session_token_hash,expires_at,created_at) VALUES(?,?,?,?)')
      .bind(csrfHash, session.token_hash, stamp + SESSION_TTL, stamp).run();
    await env.DB.prepare('UPDATE sessions SET csrf_hash=?,last_seen_at=? WHERE token_hash=?')
      .bind(csrfHash, stamp, session.token_hash).run();
    await env.DB.prepare(`DELETE FROM csrf_tokens WHERE session_token_hash=? AND token_hash NOT IN (
      SELECT token_hash FROM csrf_tokens WHERE session_token_hash=? ORDER BY created_at DESC LIMIT 20
    )`).bind(session.token_hash, session.token_hash).run();
    return json({ player: playerView(session), csrf });
  }

  if (path === '/auth/logout' && request.method === 'POST') {
    const session = await requireSession(request, env);
    await requireMutation(request, env, session);
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(session.token_hash).run();
    const headers = new Headers();
    appendCookie(headers, clearCookie(SESSION_COOKIE));
    return json({ ok: true }, 200, headers);
  }

  const session = await requireSession(request, env);
  if (request.method !== 'GET' && request.method !== 'HEAD') await requireMutation(request, env, session);
  const id = playerId(session);

  if (path === '/profile/username' && request.method === 'POST') {
    const body = await request.json();
    const username = validateUsername(body.username);
    try {
      await env.DB.prepare('UPDATE players SET username=?,updated_at=? WHERE id=?').bind(username, now(), id).run();
    } catch {
      return fail('Nama pengguna sudah dipakai.', 409);
    }
    return json({ ok: true, username });
  }

  if (path === '/profile/display-name' && request.method === 'POST') {
    const body = await request.json();
    const displayName = String(body.displayName || '').trim().replace(/\s+/g, ' ');
    const length = [...displayName].length;
    if (length < 2 || length > 24 || /[\u0000-\u001f\u007f]/.test(displayName)) return fail('Nama tampilan harus 2-24 karakter.');
    await env.DB.prepare('UPDATE players SET display_name=?,updated_at=? WHERE id=?').bind(displayName, now(), id).run();
    return json({ ok: true, displayName });
  }

  if (path === '/profile/share-answers' && request.method === 'POST') {
    const body = await request.json();
    await env.DB.prepare('UPDATE players SET share_answers=?,updated_at=? WHERE id=?')
      .bind(body.enabled === true ? 1 : 0, now(), id).run();
    return json({ ok: true, shareAnswers: body.enabled === true });
  }

  if (path === '/friends' && request.method === 'GET') return json(await friendsList(env, id));

  if (path === '/friends/request' && request.method === 'POST') {
    if (!await rateLimit(env, `${id}:friend-request`, 12, 60_000)) return fail('Terlalu banyak permintaan pertemanan. Coba lagi nanti.', 429);
    const body = await request.json();
    const username = validateUsername(body.username);
    const target = await env.DB.prepare('SELECT id,kind FROM players WHERE username=? COLLATE NOCASE').bind(username).first();
    if (!target) return fail('Pemain tidak ditemukan.', 404);
    if (target.id === id) return fail('Kamu tidak dapat menambahkan diri sendiri.');
    const blocked = await env.DB.prepare('SELECT 1 FROM blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?) LIMIT 1')
      .bind(id, target.id, target.id, id).first();
    if (blocked) return fail('Permintaan tidak dapat dikirim.', 403);
    const existing = await env.DB.prepare('SELECT 1 FROM friendships WHERE player_id=? AND friend_id=?').bind(id, target.id).first();
    if (existing) return fail('Pemain sudah menjadi teman.', 409);
    try {
      await env.DB.prepare('INSERT INTO friend_requests(id,sender_id,receiver_id,created_at) VALUES(?,?,?,?)')
        .bind(uuid(), id, target.id, now()).run();
    } catch { return fail('Permintaan pertemanan sudah ada.', 409); }
    return json({ ok: true });
  }

  if (path === '/friends/accept' && request.method === 'POST') {
    const body = await request.json();
    const requestRow = await env.DB.prepare('SELECT * FROM friend_requests WHERE id=? AND receiver_id=?').bind(String(body.requestId), id).first();
    if (!requestRow) return fail('Permintaan tidak ditemukan.', 404);
    const batch = await env.DB.batch([
      env.DB.prepare('INSERT OR IGNORE INTO friendships(player_id,friend_id,created_at) VALUES(?,?,?)').bind(id, requestRow.sender_id, now()),
      env.DB.prepare('INSERT OR IGNORE INTO friendships(player_id,friend_id,created_at) VALUES(?,?,?)').bind(requestRow.sender_id, id, now()),
      env.DB.prepare('DELETE FROM friend_requests WHERE (sender_id=? AND receiver_id=?) OR (sender_id=? AND receiver_id=?)').bind(id, requestRow.sender_id, requestRow.sender_id, id),
    ]);
    return json({ ok: true, changes: batch.length });
  }

  if (path === '/friends/remove' && request.method === 'POST') {
    const body = await request.json();
    const friendId = String(body.playerId || '');
    await env.DB.batch([
      env.DB.prepare('DELETE FROM friendships WHERE player_id=? AND friend_id=?').bind(id, friendId),
      env.DB.prepare('DELETE FROM friendships WHERE player_id=? AND friend_id=?').bind(friendId, id),
    ]);
    return json({ ok: true });
  }

  if (path === '/friends/block' && request.method === 'POST') {
    const body = await request.json();
    const blockedId = String(body.playerId || '');
    if (!blockedId || blockedId === id) return fail('Pemain tidak valid.');
    await env.DB.batch([
      env.DB.prepare('INSERT OR IGNORE INTO blocks(blocker_id,blocked_id,created_at) VALUES(?,?,?)').bind(id, blockedId, now()),
      env.DB.prepare('DELETE FROM friendships WHERE (player_id=? AND friend_id=?) OR (player_id=? AND friend_id=?)').bind(id, blockedId, blockedId, id),
      env.DB.prepare('DELETE FROM friend_requests WHERE (sender_id=? AND receiver_id=?) OR (sender_id=? AND receiver_id=?)').bind(id, blockedId, blockedId, id),
    ]);
    return json({ ok: true });
  }

  if (path === '/friends/invite' && request.method === 'POST') {
    if (!await rateLimit(env, `${id}:friend-invite`, 5, 60_000)) return fail('Terlalu banyak membuat undangan. Coba lagi nanti.', 429);
    const token = randomToken(24);
    await env.DB.prepare('DELETE FROM friend_invites WHERE player_id=?').bind(id).run();
    await env.DB.prepare('INSERT INTO friend_invites(token_hash,player_id,expires_at,created_at) VALUES(?,?,?,?)')
      .bind(await sha256(token), id, now() + 30 * 86400000, now()).run();
    return json({ inviteUrl: `${safeReturnUrl(env)}?invite=${encodeURIComponent(token)}` });
  }

  if (path === '/friends/redeem' && request.method === 'POST') {
    const body = await request.json();
    const token = String(body.token || '').slice(0, 200);
    const invite = await env.DB.prepare('SELECT player_id FROM friend_invites WHERE token_hash=? AND expires_at>?')
      .bind(await sha256(token), now()).first();
    if (!invite) return fail('Tautan undangan tidak berlaku atau sudah kedaluwarsa.', 404);
    if (invite.player_id === id) return fail('Ini tautan undangan milikmu sendiri.');
    const blocked = await env.DB.prepare('SELECT 1 FROM blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?) LIMIT 1')
      .bind(id, invite.player_id, invite.player_id, id).first();
    if (blocked) return fail('Undangan tidak dapat digunakan.', 403);
    await env.DB.prepare('INSERT OR IGNORE INTO friend_requests(id,sender_id,receiver_id,created_at) VALUES(?,?,?,?)')
      .bind(uuid(), id, invite.player_id, now()).run();
    return json({ ok: true });
  }

  if (path === '/leaderboard' && request.method === 'GET') {
    const date = url.searchParams.get('date') || jakartaDate();
    if (!isDate(date)) return fail('Tanggal tidak valid.');
    const own = await env.DB.prepare('SELECT score,results_json FROM daily_scores WHERE player_id=? AND game_date=?').bind(id, date).first();
    const ownVerified = await env.DB.prepare('SELECT 1 AS completed FROM daily_runs WHERE player_id=? AND game_date=? AND completed=1 LIMIT 1').bind(id, date).first();
    const friends = await env.DB.prepare(
      `SELECT p.id,p.username,p.display_name,p.share_answers,p.rating,s.score,s.results_json,s.source
       FROM friendships f JOIN players p ON p.id=f.friend_id
       LEFT JOIN daily_scores s ON s.player_id=p.id AND s.game_date=?
       WHERE f.player_id=? ORDER BY s.score DESC,p.username LIMIT 100`,
    ).bind(date, id).all();
    const rows = [{ id, username: session.username || null, displayName: session.display_name, score: own?.score ?? null, own: true }];
    for (const friend of friends.results || []) {
      const row = { id: friend.id, username: friend.username, displayName: friend.display_name, score: friend.score ?? null, own: false, rating: friend.rating, imported: friend.source === 'imported' };
      if (ownVerified && friend.score !== null && friend.share_answers) row.answers = JSON.parse(friend.results_json || '[]').map((r) => ({ answer: r.answer, tier: r.tier }));
      rows.push(row);
    }
    rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    return json({ date, rows, scope: 'teman', answerSharingRequiresYourCompletedDaily: true });
  }

  if (path === '/daily/start' && request.method === 'POST') {
    if (!await rateLimit(env, `${id}:daily-start`, 10, 60_000)) return fail('Terlalu banyak memulai selam. Coba lagi nanti.', 429);
    const date = jakartaDate();
    let run = await env.DB.prepare('SELECT * FROM daily_runs WHERE player_id=? AND game_date=?').bind(id, date).first();
    if (!run) {
      const prompts = dailyPrompts(date);
      const stamp = now();
      const runId = uuid();
      await env.DB.prepare(`INSERT INTO daily_runs(id,player_id,game_date,round,round_start,completed,prompts_json,results_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)`)
        .bind(runId, id, date, 0, stamp + PREVIEW_MS, 0, JSON.stringify(prompts), '[]', stamp, stamp).run();
      run = await env.DB.prepare('SELECT * FROM daily_runs WHERE id=?').bind(runId).first();
    }
    await ensureDailyScore(env, id, run);
    return json(dailyDto(parseRun(run)));
  }

  if (path === '/daily/state' && request.method === 'GET') {
    const date = jakartaDate();
    const run = await env.DB.prepare('SELECT * FROM daily_runs WHERE player_id=? AND game_date=?').bind(id, date).first();
    if (!run) return fail('Belum ada selam harian. Mulai terlebih dahulu.', 404);
    await ensureDailyScore(env, id, run);
    return json(dailyDto(parseRun(run)));
  }

  if (path === '/daily/next' && request.method === 'POST') {
    const body = await request.json();
    const run = await env.DB.prepare('SELECT * FROM daily_runs WHERE id=? AND player_id=?').bind(String(body.runId), id).first();
    if (!run) return fail('Selam tidak ditemukan.', 404);
    if (run.completed || run.round_start !== null) return fail('Ronde tidak dapat dilanjutkan.', 409);
    const nextStart = now() + PREVIEW_MS;
    const updated = await env.DB.prepare('UPDATE daily_runs SET round_start=?,updated_at=? WHERE id=? AND player_id=? AND round=? AND round_start IS NULL AND completed=0')
      .bind(nextStart, now(), run.id, id, run.round).run();
    if (updated.meta?.changes !== 1) {
      const current = await env.DB.prepare('SELECT * FROM daily_runs WHERE id=?').bind(run.id).first();
      return json({ alreadyAdvanced: true, state: dailyDto(parseRun(current)) }, 409);
    }
    return json(dailyDto(parseRun(await env.DB.prepare('SELECT * FROM daily_runs WHERE id=?').bind(run.id).first())));
  }

  if (path === '/daily/answer' && request.method === 'POST') {
    if (!await rateLimit(env, `${id}:daily-answer`, 40, 60_000)) return fail('Terlalu banyak mengirim jawaban. Coba lagi nanti.', 429);
    const body = await request.json();
    const run = await env.DB.prepare('SELECT * FROM daily_runs WHERE id=? AND player_id=?').bind(String(body.runId), id).first();
    if (!run) return fail('Selam tidak ditemukan.', 404);
    if (run.completed || run.round_start === null || Number(body.round) !== run.round) return json({ alreadyScored: true, state: dailyDto(parseRun(run)) });
    const stamp = now();
    if (stamp < run.round_start) return fail('Waktu menjawab belum dimulai.', 409);
    const parsed = parseRun(run);
    const prompt = parsed.prompts[run.round];
    const raw = String(body.answer || '').trim().slice(0, 256);
    const late = stamp > run.round_start + ROUND_MS;
    const timely = !late || (body.timeout === true && stamp <= run.round_start + ROUND_MS + 1500);
    const match = raw && timely ? matchAnswer(raw, prompt.answers, prompt) : null;
    if (!match && raw && !late && body.timeout !== true) return json({ rejected: true, message: 'Jawaban belum cocok. Coba lagi!' });
    if (match?.correction && body.confirm !== true && !late && body.timeout !== true) return json({ correction: match.answer, original: raw });
    const result = {
      round: run.round, rawAnswer: raw || null, answer: match?.answer || null,
      tier: match?.tier || null, score: match ? (TIERS[match.tier]?.score || 0) : 0,
      promptId: prompt.id, promptText: prompt.text,
    };
    parsed.results.push(result);
    const nextRound = run.round + 1;
    const completed = nextRound === 7;
    const updated = await env.DB.prepare('UPDATE daily_runs SET round=?,round_start=NULL,completed=?,results_json=?,updated_at=? WHERE id=? AND player_id=? AND round=? AND round_start=? AND completed=0')
      .bind(nextRound, completed ? 1 : 0, JSON.stringify(parsed.results), stamp, run.id, id, run.round, run.round_start).run();
    if (updated.meta?.changes !== 1) {
      const current = await env.DB.prepare('SELECT * FROM daily_runs WHERE id=?').bind(run.id).first();
      return json({ alreadyScored: true, state: dailyDto(parseRun(current)) });
    }
    if (completed) {
      const score = parsed.results.reduce((sum, r) => sum + r.score, 0);
      await env.DB.prepare(`INSERT INTO daily_scores(player_id,game_date,score,results_json,source,completed_at) VALUES(?,?,?,?,?,?)
        ON CONFLICT(player_id,game_date) DO UPDATE SET score=MAX(daily_scores.score,excluded.score),results_json=CASE WHEN excluded.score>daily_scores.score THEN excluded.results_json ELSE daily_scores.results_json END,source=CASE WHEN excluded.score>daily_scores.score THEN excluded.source ELSE daily_scores.source END,completed_at=MAX(daily_scores.completed_at,excluded.completed_at)`)
        .bind(id, run.game_date, score, JSON.stringify(parsed.results), 'server', stamp).run();
    }
    const updatedRun = parseRun(await env.DB.prepare('SELECT * FROM daily_runs WHERE id=?').bind(run.id).first());
    return json({ result, state: dailyDto(updatedRun) });
  }

  if (path === '/account/merge-guest' && request.method === 'POST') {
    if (!await rateLimit(env, `${id}:guest-merge`, 3, 60_000)) return fail('Terlalu banyak mencoba menggabungkan riwayat.', 429);
    if (session.kind !== 'account') return fail('Masuk dengan Google sebelum mengimpor riwayat.', 403);
    const body = await request.json();
    if (body.confirm !== true || typeof body.token !== 'string') return fail('Konfirmasi impor tidak valid.');
    const merge = await env.DB.prepare('SELECT * FROM guest_merges WHERE token_hash=? AND account_id=? AND expires_at>?')
      .bind(await sha256(body.token), id, now()).first();
    if (!merge) return fail('Persetujuan impor kedaluwarsa atau tidak ditemukan.', 404);
    const guest = await getPlayer(env, merge.guest_player_id);
    if (!guest || guest.kind !== 'guest') return fail('Data tamu tidak lagi tersedia.', 404);
    const scores = await env.DB.prepare('SELECT game_date,score,results_json,completed_at FROM daily_scores WHERE player_id=?')
      .bind(guest.id).all();
    const statements = (scores.results || []).map((score) => env.DB.prepare(`INSERT INTO daily_scores(player_id,game_date,score,results_json,source,completed_at) VALUES(?,?,?,?,?,?)
      ON CONFLICT(player_id,game_date) DO UPDATE SET score=MAX(daily_scores.score,excluded.score),results_json=CASE WHEN excluded.score>daily_scores.score THEN excluded.results_json ELSE daily_scores.results_json END,source=CASE WHEN excluded.score>daily_scores.score THEN 'imported' ELSE daily_scores.source END,completed_at=MAX(daily_scores.completed_at,excluded.completed_at)`)
      .bind(id, score.game_date, score.score, score.results_json, 'imported', score.completed_at));
    statements.push(
      env.DB.prepare('INSERT OR IGNORE INTO friendships(player_id,friend_id,created_at) SELECT ?,friend_id,created_at FROM friendships WHERE player_id=? AND friend_id<>?').bind(id, guest.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO friendships(player_id,friend_id,created_at) SELECT player_id,?,created_at FROM friendships WHERE friend_id=? AND player_id<>?').bind(id, guest.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO friend_requests(id,sender_id,receiver_id,created_at) SELECT id,?,receiver_id,created_at FROM friend_requests WHERE sender_id=? AND receiver_id<>?').bind(id, guest.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO friend_requests(id,sender_id,receiver_id,created_at) SELECT id,sender_id,?,created_at FROM friend_requests WHERE receiver_id=? AND sender_id<>?').bind(id, guest.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO blocks(blocker_id,blocked_id,created_at) SELECT ?,blocked_id,created_at FROM blocks WHERE blocker_id=? AND blocked_id<>?').bind(id, guest.id, id),
      env.DB.prepare('INSERT OR IGNORE INTO blocks(blocker_id,blocked_id,created_at) SELECT blocker_id,?,created_at FROM blocks WHERE blocked_id=? AND blocker_id<>?').bind(id, guest.id, id),
      env.DB.prepare('UPDATE friend_invites SET player_id=? WHERE player_id=?').bind(id, guest.id),
    );
    for (let offset = 0; offset < statements.length; offset += 40) {
      await env.DB.batch(statements.slice(offset, offset + 40));
    }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM guest_merges WHERE token_hash=?').bind(merge.token_hash),
      env.DB.prepare('DELETE FROM players WHERE id=?').bind(guest.id),
    ]);
    return json({ ok: true, imported: scores.results?.length || 0, note: 'Hanya selam harian yang selesai diimpor. Ronde berjalan dan pengaturan perangkat tetap lokal.' });
  }

  if (path === '/account/import-guest' && request.method === 'POST') {
    if (!await rateLimit(env, `${id}:history-import`, 3, 60_000)) return fail('Terlalu banyak mengimpor riwayat.', 429);
    if (session.kind !== 'account') return fail('Masuk dengan Google sebelum mengimpor riwayat.', 403);
    const body = await request.json();
    if (body.confirm !== true || !Array.isArray(body.games) || body.games.length > 120) return fail('Konfirmasi atau daftar riwayat tidak valid.');
    const today = jakartaDate();
    let imported = 0;
    let skipped = 0;
    for (const game of body.games) {
      if (!isDate(String(game.date || '')) || game.date > today || !Number.isInteger(game.score) || game.score < 0 || game.score > 700 || (game.mode && game.mode !== 'daily')) {
        skipped += 1;
        continue;
      }
      const results = Array.isArray(game.results) ? game.results.slice(0, 7).map((r) => ({
        answer: String(r.answer || '').slice(0, 128) || null,
        tier: Object.hasOwn(TIERS, r.tier) ? r.tier : null,
        score: Number.isInteger(r.score) ? Math.max(0, Math.min(100, r.score)) : 0,
      })) : [];
      await env.DB.prepare(`INSERT INTO daily_scores(player_id,game_date,score,results_json,source,completed_at) VALUES(?,?,?,?,?,?)
        ON CONFLICT(player_id,game_date) DO UPDATE SET score=MAX(daily_scores.score,excluded.score),results_json=CASE WHEN excluded.score>daily_scores.score THEN excluded.results_json ELSE daily_scores.results_json END,source=CASE WHEN excluded.score>daily_scores.score THEN 'imported' ELSE daily_scores.source END,completed_at=MAX(daily_scores.completed_at,excluded.completed_at)`)
        .bind(id, game.date, game.score, JSON.stringify(results), 'imported', now()).run();
      imported += 1;
    }
    return json({ ok: true, imported, skipped, note: 'Riwayat impor ditandai sebagai impor perangkat; skor kompetitif baru tetap divalidasi server.' });
  }

  if (path === '/account/export' && request.method === 'POST') {
    const player = await getPlayer(env, id);
    const scores = await env.DB.prepare('SELECT game_date,score,results_json,completed_at FROM daily_scores WHERE player_id=? ORDER BY game_date DESC').bind(id).all();
    const friends = await friendsList(env, id);
    return json({ exportedAt: new Date().toISOString(), profile: playerView(player), dailyScores: scores.results || [], friends });
  }

  if (path === '/account/delete' && request.method === 'POST') {
    const body = await request.json();
    if (body.confirm !== 'HAPUS AKUN') return fail('Konfirmasi penghapusan tidak cocok.');
    await env.DB.prepare('DELETE FROM players WHERE id=?').bind(id).run();
    const headers = new Headers();
    appendCookie(headers, clearCookie(SESSION_COOKIE));
    return json({ ok: true }, 200, headers);
  }

  if (path === '/party/rooms' && request.method === 'GET') {
    const rooms = await env.DB.prepare(
      `SELECT id,code,host_name AS hostName,visibility,mode,game_type AS gameType,max_players AS maxPlayers,player_count AS playerCount,status,created_at AS createdAt
       FROM party_rooms WHERE visibility='public' AND status='lobby' AND player_count<max_players AND expires_at>? ORDER BY created_at DESC LIMIT 50`,
    ).bind(now()).all();
    return json({ rooms: rooms.results || [], supportedSizes: PARTY_SIZES });
  }

  if (path === '/party/rooms' && request.method === 'POST') {
    if (!await rateLimit(env, `${id}:room-create`, 8, 60_000)) return fail('Terlalu banyak membuat room. Coba lagi nanti.', 429);
    const body = await request.json();
    const gameType = body.gameType === 'duel' ? 'duel' : 'party';
    const maxPlayers = gameType === 'duel' ? 2 : validatePartySize(body.maxPlayers);
    const visibility = body.visibility === 'private' ? 'private' : 'public';
    const mode = gameType === 'duel' ? 'quick' : (body.mode === 'rated' ? 'rated' : 'quick');
    const player = await getPlayer(env, id);
    const hostName = String(player.display_name || player.username || 'Penyelam').trim().slice(0, 24) || 'Penyelam';
    const roomId = uuid();
    let code = roomCode();
    for (let tries = 0; tries < 5; tries++) {
      const existing = await env.DB.prepare('SELECT 1 FROM party_rooms WHERE code=?').bind(code).first();
      if (!existing) break;
      code = roomCode();
    }
    const createdAt = now();
    const expiresAt = createdAt + 15 * 60_000;
    const stub = await roomStub(env, roomId);
    const created = await stub.fetch('https://party/internal/create', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ roomId, code, hostId: id, hostName, maxPlayers, visibility, mode, gameType, rating: player.rating }),
    });
    if (!created.ok) return fail('Ruang gagal dibuat.', 500);
    try {
      await env.DB.prepare(`INSERT INTO party_rooms(id,code,host_id,host_name,visibility,mode,game_type,max_players,player_count,status,created_at,updated_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(roomId, code, id, hostName, visibility, mode, gameType, maxPlayers, 1, 'lobby', createdAt, createdAt, expiresAt).run();
    } catch {
      await stub.fetch('https://party/internal/close', { method: 'POST' });
      return fail('Kode ruang bentrok. Coba buat ruang lagi.', 409);
    }
    return json({ id: roomId, code, hostName, visibility, mode, gameType, maxPlayers, playerCount: 1, status: 'lobby' }, 201);
  }

  if (path === '/party/match' && request.method === 'POST') {
    if (!await rateLimit(env, `${id}:party-match`, 12, 60_000)) return fail('Terlalu banyak mencari room. Coba lagi nanti.', 429);
    const body = await request.json();
    const gameType = body.gameType === 'duel' ? 'duel' : 'party';
    const maxPlayers = gameType === 'duel' ? 2 : validatePartySize(body.maxPlayers);
    const mode = gameType === 'duel' ? 'quick' : (body.mode === 'rated' ? 'rated' : 'quick');
    const player = await getPlayer(env, id);
    const name = String(player.display_name || player.username || 'Penyelam').trim().slice(0, 24) || 'Penyelam';
    const available = await env.DB.prepare(`SELECT * FROM party_rooms WHERE visibility='public' AND mode=? AND game_type=? AND max_players=? AND host_id<>? AND status='lobby' AND player_count<max_players AND expires_at>? ORDER BY created_at ASC LIMIT 1`)
      .bind(mode, gameType, maxPlayers, id, now()).first();
    if (available) {
      const stub = await roomStub(env, available.id);
      const joined = await stub.fetch('https://party/internal/join', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ playerId: id, name, rating: player.rating }),
      });
      const result = await joined.json();
      if (joined.ok) return json({ id: available.id, code: available.code, mode, gameType, maxPlayers, matched: true });
      if (joined.status !== 409) return fail(result.error || 'Gagal bergabung ke ruang.', joined.status);
    }
    const roomId = uuid();
    let code = roomCode();
    for (let tries = 0; tries < 5; tries++) {
      const existing = await env.DB.prepare('SELECT 1 FROM party_rooms WHERE code=?').bind(code).first();
      if (!existing) break;
      code = roomCode();
    }
    const createdAt = now();
    const expiresAt = createdAt + 15 * 60_000;
    const stub = await roomStub(env, roomId);
    const created = await stub.fetch('https://party/internal/create', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ roomId, code, hostId: id, hostName: name, maxPlayers, visibility: 'public', mode, gameType, rating: player.rating }),
    });
    if (!created.ok) return fail('Ruang gagal dibuat.', 500);
    try {
      await env.DB.prepare(`INSERT INTO party_rooms(id,code,host_id,host_name,visibility,mode,game_type,max_players,player_count,status,created_at,updated_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(roomId, code, id, name, 'public', mode, gameType, maxPlayers, 1, 'lobby', createdAt, createdAt, expiresAt).run();
    } catch {
      await stub.fetch('https://party/internal/close', { method: 'POST' });
      return fail('Kode ruang bentrok. Coba cari ruang lagi.', 409);
    }
    return json({ id: roomId, code, mode, gameType, maxPlayers, matched: false, created: true }, 201);
  }

  if (path === '/party/join' && request.method === 'POST') {
    if (!await rateLimit(env, `${id}:room-join`, 20, 60_000)) return fail('Terlalu banyak percobaan bergabung.', 429);
    const body = await request.json();
    const code = String(body.code || '').trim().toUpperCase();
    const roomId = String(body.roomId || '');
    const room = roomId
      ? await env.DB.prepare('SELECT * FROM party_rooms WHERE id=?').bind(roomId).first()
      : await env.DB.prepare('SELECT * FROM party_rooms WHERE code=?').bind(code).first();
    if (!room || room.expires_at <= now() || !['lobby'].includes(room.status)) return fail('Ruang tidak tersedia.', 404);
    if (room.visibility === 'private' && (!code || code !== room.code)) return fail('Ruang pribadi membutuhkan kode undangan.', 403);
    const player = await getPlayer(env, id);
    const name = String(player.display_name || player.username || 'Penyelam').trim().slice(0, 24) || 'Penyelam';
    const stub = await roomStub(env, room.id);
    const joined = await stub.fetch('https://party/internal/join', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ playerId: id, name, rating: player.rating }),
    });
    const result = await joined.json();
    if (!joined.ok) return fail(result.error || 'Gagal bergabung ke ruang.', joined.status);
    return json({ id: room.id, code: room.code, name, mode: room.mode, gameType: room.game_type || 'party', maxPlayers: room.max_players });
  }

  const socketMatch = path.match(/^\/party\/rooms\/([a-f0-9-]+)\/socket$/i);
  if (socketMatch && request.method === 'GET') {
    if (originOf(request) !== appOrigin(env)) return fail('Asal koneksi tidak diizinkan.', 403);
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return fail('Koneksi WebSocket diperlukan.', 426);
    const roomId = socketMatch[1];
    const room = await env.DB.prepare('SELECT id,status,expires_at FROM party_rooms WHERE id=?').bind(roomId).first();
    if (!room || room.expires_at <= now() || ['finished','expired'].includes(room.status)) return fail('Ruang tidak tersedia.', 404);
    const player = await getPlayer(env, id);
    const stub = await roomStub(env, roomId);
    if (!player) return fail('Sesi pemain tidak tersedia.', 401);
    return stub.fetch(new Request('https://party/connect', {
      method: 'GET',
      headers: { 'upgrade': 'websocket', 'x-krillnesia-player-id': id },
    }));
  }

  return fail('Rute API tidak ditemukan.', 404);
}

async function scheduledCleanup(env) {
  const stamp = now();
  const cutoff = stamp - 90 * 24 * 60 * 60 * 1000;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(stamp),
    env.DB.prepare('DELETE FROM csrf_tokens WHERE expires_at<=?').bind(stamp),
    env.DB.prepare('DELETE FROM oauth_states WHERE expires_at<=?').bind(stamp),
    env.DB.prepare('DELETE FROM guest_merges WHERE expires_at<=?').bind(stamp),
    env.DB.prepare('DELETE FROM friend_invites WHERE expires_at<=?').bind(stamp),
    env.DB.prepare('DELETE FROM rate_limits WHERE reset_at<=?').bind(stamp),
    env.DB.prepare("DELETE FROM party_rooms WHERE expires_at<=? AND status IN ('expired','finished')").bind(stamp - 7 * 24 * 60 * 60 * 1000),
    env.DB.prepare(`DELETE FROM players WHERE kind='guest' AND created_at<? AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.player_id=players.id AND s.expires_at>?)`).bind(cutoff, stamp),
  ]);
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(scheduledCleanup(env));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(API)) {
      if (!env.ASSETS) return fail('Not found.', 404);
      if (env.LOCAL_DEVELOPMENT !== 'true') {
        if (!url.pathname.startsWith('/krillnesia/')) return fail('Not found.', 404);
        url.pathname = url.pathname.slice('/krillnesia'.length) || '/';
      }
      return env.ASSETS.fetch(new Request(url, request));
    }
    const origin = originOf(request);

    if (request.method === 'OPTIONS') {
      if (origin !== appOrigin(env)) {
        return fail('Asal permintaan tidak diizinkan.', 403);
      }

      const method = (request.headers.get('access-control-request-method') || '').toUpperCase();

      if (!['GET', 'POST'].includes(method)) {
        return fail('Metode CORS tidak diizinkan.', 405);
      }

      const requestedHeaders = (request.headers.get('access-control-request-headers') || '')
        .split(',')
        .map(value => value.trim().toLowerCase())
        .filter(Boolean);

      if (requestedHeaders.some(header =>
        !['content-type', 'x-csrf-token'].includes(header)
      )) {
        return fail('Header CORS tidak diizinkan.', 403);
      }

      return new Response(null, {
        status: 204,
        headers: corsHeaders(origin),
      });
    }

    let response;

    try {
      response = await apiHandler(request, env);
    } catch (error) {
      const status = Number(error?.status) || 500;
      response = fail(
        status >= 500 ? 'Terjadi gangguan server. Coba lagi.' : error.message,
        status
      );
    }

    // WebSocket upgrade responses must remain untouched.
    if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      return response;
    }

    return withCors(response, origin === appOrigin(env) ? origin : null);
  },
};

export { PartyRoom };
