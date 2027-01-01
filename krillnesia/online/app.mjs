import { MultiplayerArena, arenaClock } from './arena.mjs?v=5';
const API_ORIGIN = new URL(
  document.querySelector('meta[name="krillnesia-api-origin"]')?.content || location.origin
).origin;

const API = API_ORIGIN + '/api/krillnesia';
const API_WS = API.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
const $ = (id) => document.getElementById(id);
let csrf = '';
let me = null;
let roomSocket = null;
let roomSnapshot = null;
let activeRoomId = null;
let dailyRun = null;
let serverOffset = 0;
let inviteUrl = '';
let correctionPending = null;
let dailySubmitting = false;
let timerHandle = null;
let roomServerOffset = 0;
let roomRefreshHandle = null;
let roomListLoading = false;
let roomListQueued = false;
let partyCorrection = null;
let reconnectTimer = null;
let reconnectCount = 0;
const arena = new MultiplayerArena();
let pendingAnswer = null;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function setStatus(id, message) { $(id).textContent = message || ''; }
async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  if (options.method && options.method !== 'GET') headers.set('x-csrf-token', csrf);
  const response = await fetch(API + path, {
    method: options.method || 'GET', headers, credentials: 'include',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const type = response.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await response.json() : null;
  if (!response.ok) {
    const error = new Error(data?.error || `Permintaan gagal (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}
function guestDisplayName() {
  const suffix = String(me?.id || '').replace(/[^a-z0-9]/gi, '').slice(-4).toUpperCase();
  return suffix ? `Penyelam ${suffix}` : 'Penyelam tamu';
}
function showAccount() {
  const profile = window.IlyxxID?.get?.() || null;
  const displayName = profile?.name || me?.displayName || guestDisplayName();
  const avatar = ['krill', 'schooler', 'rare', 'deepcut', 'evil'].includes(profile?.avatar) ? profile.avatar : 'krill';
  $('account-label').textContent = displayName;
  $('profile-kind').textContent = profile ? 'Ilyxx ID dari beranda' : 'Penyelam tamu';
  $('identity-avatar').src = `../assets/${avatar}.svg`;
  $('display-name').textContent = displayName;
  $('username').textContent = me?.username ? '@' + me.username : 'Username disiapkan otomatis';
  $('delete-button').hidden = !me;
  $('import-history-button').hidden = true;
  $('share-answers').checked = !!me?.shareAnswers;
  $('party-name').value = displayName;
}
async function ensureUsername(profile) {
  if (me?.username) return me.username;
  const raw = profile?.handle || profile?.name || me?.displayName || 'penyelam';
  const baseValue = String(raw).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20);
  const base = baseValue.length >= 3 ? baseValue : 'penyelam';
  const suffix = String(me?.id || 'guest').replace(/[^a-z0-9]/gi, '').slice(-5).toLowerCase().padStart(5, '0');
  const candidates = [...new Set([base, `${base.slice(0, 14)}_${suffix}`, `penyelam_${suffix}`])];
  for (const username of candidates) {
    try {
      const data = await api('/profile/username', { method: 'POST', body: { username } });
      me.username = data.username;
      return me.username;
    } catch (error) {
      if (error.status === 409 || /sudah dipakai|tidak tersedia/i.test(error.message)) continue;
      throw error;
    }
  }
  throw new Error('Username otomatis tidak tersedia. Coba muat ulang halaman.');
}
async function syncLocalProfile() {
  if (!me) throw new Error('Sesi server belum siap. Muat ulang halaman.');
  const profile = window.IlyxxID?.get?.() || null;
  const displayName = profile?.name || (me.kind === 'guest' ? guestDisplayName() : me.displayName || 'Penyelam');
  if (me.displayName !== displayName) {
    const data = await api('/profile/display-name', { method: 'POST', body: { displayName } });
    me.displayName = data.displayName;
  }
  if (!me.username) {
    try { await ensureUsername(profile); }
    catch (error) { setStatus('profile-status', error.message); }
  }
  $('party-name').value = me.displayName || displayName;
  showAccount();
  return profile || { name: me.displayName || displayName };
}
async function loadMe() {
  const data = await api('/me');
  csrf = data.csrf;
  me = data.player;
  showAccount();
  try { await syncLocalProfile(); }
  catch (error) { setStatus('profile-status', error.message); }
  showAccount();
}
async function loadFriends() {
  const data = await api('/friends');
  $('friends-list').classList.toggle('empty', !data.friends.length);
  $('friends-list').innerHTML = data.friends.length ? data.friends.map((f) => `<div class="list-row"><span><strong>${escapeHtml(f.username || f.display_name)}</strong><small>Peringkat ${f.rating}</small></span><span class="row-actions"><button class="button small ghost" data-remove-friend="${escapeHtml(f.id)}">Hapus</button><button class="button small danger" data-block-friend="${escapeHtml(f.id)}">Blokir</button></span></div>`).join('') : 'Belum ada teman.';
  $('incoming-list').classList.toggle('empty', !data.incoming.length);
  $('incoming-list').innerHTML = data.incoming.length ? data.incoming.map((f) => `<div class="list-row"><span><strong>${escapeHtml(f.username || f.display_name)}</strong><small>Meminta berteman</small></span><button class="button small primary" data-accept-request="${escapeHtml(f.id)}">Terima</button></div>`).join('') : 'Belum ada permintaan.';
}
async function loadLeaderboard() {
  const data = await api('/leaderboard');
  const rows = data.rows.filter((r) => r.score !== null);
  $('leaderboard').classList.toggle('empty', !rows.length);
  $('leaderboard').innerHTML = rows.length ? rows.map((r, i) => `<div class="list-row"><span><strong>${i + 1}. ${escapeHtml(r.username ? '@' + r.username : r.displayName || 'Penyelam')}</strong><small>${r.own ? 'Kamu' : 'Teman'}</small></span><strong>${r.score} poin${r.imported ? ' · impor' : ''}</strong></div>`).join('') : 'Belum ada skor harian kompetitif.';
}
async function loadRooms({ quiet = false } = {}) {
  if (roomListLoading) { roomListQueued = true; return; }
  roomListLoading = true;
  try {
    const data = await api('/party/rooms');
    const rooms = Array.isArray(data.rooms) ? data.rooms : [];
    $('public-rooms').classList.toggle('empty', !rooms.length);
    $('public-rooms').innerHTML = rooms.length ? rooms.map((r) => `<div class="list-row"><span><strong>${escapeHtml(r.code)} - ${escapeHtml(r.hostName)}</strong><small>${r.playerCount}/${r.maxPlayers} pemain · Lobi · ${(r.gameType === 'duel' ? 'Duel 1v1' : 'Pesta') + ' / ' + (r.mode === 'rated' ? 'Berperingkat' : 'Santai')}</small></span><button type="button" class="button small primary" data-join-room="${escapeHtml(r.id)}">Gabung</button></div>`).join('') : 'Belum ada ruang publik yang bisa dimasuki.';
    const note = $('room-discovery-note');
    if (note) note.textContent = `${rooms.length} ruang tersedia · diperbarui ${new Date().toLocaleTimeString('id-ID')}`;
  } catch (error) {
    if (!quiet) throw error;
    const note = $('room-discovery-note');
    if (note) note.textContent = 'Gagal memperbarui daftar. Tekan Muat ulang untuk mencoba lagi.';
  } finally {
    roomListLoading = false;
    if (roomListQueued) {
      roomListQueued = false;
      Promise.resolve().then(() => loadRooms({ quiet: true }));
    }
  }
}
function refreshPublicRooms() {
  if (!me || activeRoomId || document.visibilityState === 'hidden' || navigator.onLine === false) return;
  void loadRooms({ quiet: true });
}
function renderRoom(snapshot) {
  const previousRound = roomSnapshot?.round;
  const previousSnapshot = roomSnapshot;
  roomSnapshot = snapshot;
  if (Number.isFinite(snapshot.serverNow)) roomServerOffset = snapshot.serverNow - Date.now();
  const duel = snapshot.gameType === 'duel';
  const own = snapshot.players.find(p => p.id === me?.id);
  $('party-lobby').hidden = true;
  $('party-room').hidden = false;
  $('active-room-code').textContent = snapshot.code;
  $('room-state').textContent = snapshot.status === 'lobby' ? (duel ? 'Lobi Duel 1v1' : 'Lobi Pesta') : snapshot.status === 'playing' ? (duel ? 'Duel - Soal ' + snapshot.round + '/7' : 'Berlangsung') : snapshot.status === 'expired' ? 'Ruang kedaluwarsa' : 'Selesai';
  $('party-question').textContent = snapshot.status === 'finished' ? 'Permainan selesai.' : snapshot.prompt?.text || 'Menunggu pemain lain dan host memulai.';
  if (pendingAnswer && (snapshot.round !== pendingAnswer.round || own?.answered || (!duel && snapshot.currentHolderId !== me?.id) || snapshot.status !== 'playing')) pendingAnswer = null;
  if (previousRound !== snapshot.round) {
    $('party-answer').value = '';
    partyCorrection = null;
  }
  $('party-players').innerHTML = snapshot.players.map(p => {
    const holder = !duel && p.id === snapshot.currentHolderId;
    const classes = 'player-card' + (p.id === me?.id ? ' own' : '') + (holder ? ' current' : '') + (duel && p.answered ? ' answered' : '') + (!p.alive ? ' dead' : '');
    const state = duel ? (p.answered ? 'Sudah menjawab' : 'Belum menjawab') : (p.alive ? p.hearts + ' hati' : 'Tersingkir');
    return '<div class="' + classes + '"><strong>' + escapeHtml(p.name) + (p.id === me?.id ? ' (Kamu)' : '') + (holder ? ' - BUNTAL' : '') + '</strong><small>' + p.score + ' poin</small><small>' + state + ' - ' + (p.online ? 'Terhubung' : 'Terputus') + '</small></div>';
  }).join('');
  const ready = snapshot.players.length >= 2 && (!duel || snapshot.players.length === 2) && snapshot.players.every(p => p.online && p.ready);
  $('party-start').hidden = !(me?.id === snapshot.hostId && snapshot.status === 'lobby' && ready);
  $('party-answer-form').querySelector('button').textContent = duel ? 'Kirim jawaban' : 'Jawab & oper';
  $('duel-history').hidden = !duel || !(snapshot.duelHistory?.length);
  if (duel && snapshot.duelHistory?.length) {
    $('duel-history').innerHTML = '<h3>Hasil ronde</h3>' + snapshot.duelHistory.map(r => '<details><summary>Soal ' + r.round + ' - ' + escapeHtml(r.promptText) + '</summary>' + r.results.map(p => '<p>' + escapeHtml(p.name) + ': ' + escapeHtml(p.answer || 'Tidak menjawab') + ' - ' + p.score + ' poin</p>').join('') + '</details>').join('');
  }
  if (snapshot.status === 'finished') {
    const winner = snapshot.players.find(p => p.id === snapshot.winnerId);
    setStatus('party-live-status', duel ? (winner ? winner.name + ' memenangkan duel!' : 'Duel seri!') : (winner ? winner.name + ' menjadi penyelam terakhir!' : 'Permainan selesai.'));
    try { localStorage.removeItem('ily:selam:online:v1:room'); } catch {}
  } else if (snapshot.status === 'lobby') {
    setStatus('party-live-status', ready ? 'Pemain siap. Host dapat memulai.' : 'Menunggu pemain lain terhubung.');
  } else if (duel && own?.answered) {
    setStatus('party-live-status', 'Jawaban diterima. Menunggu ronde selesai.');
  } else if (previousRound !== snapshot.round) {
    setStatus('party-live-status', 'Ronde baru. Siapkan jawabanmu!');
  }
  // Do not carry lobby copy into active gameplay, but retain rejection/correction messages.
  if (snapshot.status !== 'lobby' && $('party-live-status').textContent.trim() === 'Pemain siap. Host dapat memulai.') {
    setStatus('party-live-status', '');
  }
  arena.render(snapshot, me?.id);
  tickFuse();
}
function tickFuse() {
  const snapshot = roomSnapshot;
  const connected = roomSocket?.readyState === WebSocket.OPEN;
  const clock = arenaClock(snapshot, me?.id, Date.now() + roomServerOffset, connected);
  if (pendingAnswer && Date.now() - pendingAnswer.sentAt > 5000) pendingAnswer = null;
  const canAnswer = clock.canAnswer && !pendingAnswer;
  $('fuse-timer').textContent = !clock.playing ? '--' : clock.preview ? 'Mulai ' + clock.countdown : Math.ceil(clock.remaining / 1000) + ' dtk';
  $('fuse-bar').style.width = clock.ratio * 100 + '%';
  $('fuse-bar').classList.toggle('low', clock.playing && clock.remaining < 8000 && !clock.preview);
  $('party-answer-form').hidden = !clock.playing || (!clock.duel && !clock.eligible) || !!(clock.duel && clock.own?.answered);
  $('party-answer').disabled = !canAnswer;
  $('party-answer-form').querySelector('button').disabled = !canAnswer;
  arena.tick(clock, connected);
}
function closeRoom(clearSaved = true) {
  clearTimeout(reconnectTimer);
  const socket = roomSocket;
  roomSocket = null;
  roomSnapshot = null;
  activeRoomId = null;
  partyCorrection = null;
  pendingAnswer = null;
  arena.exit();
  if (socket) {
    if (clearSaved && socket.readyState === WebSocket.OPEN) {
      try { socket.send(JSON.stringify({ action: 'leave' })); } catch {}
    }
    socket.close();
  }
  if (clearSaved) { try { localStorage.removeItem('ily:selam:online:v1:room'); } catch {} }
  $('party-room').hidden = true;
  $('party-lobby').hidden = false;
  $('duel-history').hidden = true;
  setStatus('party-live-status', '');
  if (clearSaved && me) loadRooms().catch(() => {});
}
async function connectRoom(room) {
  closeRoom(activeRoomId !== null && activeRoomId !== room.id);
  activeRoomId = room.id;
  reconnectCount = 0;
  try { localStorage.setItem('ily:selam:online:v1:room', JSON.stringify({ id: room.id, code: room.code })); } catch {}
  $('party-lobby').hidden = true;
  $('party-room').hidden = false;
  $('active-room-code').textContent = room.code;
  openRoomSocket(room);
}
function openRoomSocket(room) {
  if (activeRoomId !== room.id) return;
  setStatus('party-live-status', 'Menghubungkan ke ruang...');
  const socket = new WebSocket(API_WS + '/party/rooms/' + encodeURIComponent(room.id) + '/socket');
  roomSocket = socket;
  socket.addEventListener('open', () => {
    if (socket !== roomSocket) return;
    setStatus('party-live-status', 'Terhubung. Menunggu status ruang.');
  });
  socket.addEventListener('message', (event) => {
    if (socket !== roomSocket) return;
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === 'snapshot') { reconnectCount = 0; renderRoom(message.snapshot); }
    if (message.type === 'error' || message.type === 'rejected') { pendingAnswer = null; setStatus('party-live-status', message.message); if (message.type === 'rejected') arena.rejected(); tickFuse(); }
    if (message.type === 'correction') {
      pendingAnswer = null;
      tickFuse();
      partyCorrection = message.answer;
      $('party-answer').value = message.answer;
      setStatus('party-live-status', 'Ejaan dikoreksi menjadi ' + message.answer + '. Kirim lagi untuk konfirmasi.');
    }
  });
  socket.addEventListener('close', () => {
    if (socket !== roomSocket || activeRoomId !== room.id) return;
    pendingAnswer = null;
    tickFuse();
    if (['finished', 'expired'].includes(roomSnapshot?.status)) return;
    reconnectCount += 1;
    if (reconnectCount > 5) {
      setStatus('party-status', 'Koneksi gagal. Kembali ke lobi; kamu bisa gabung ulang dengan kode ruang jika masih tersedia.');
      arena.exit();
      roomSocket = null;
      roomSnapshot = null;
      activeRoomId = null;
      try { localStorage.removeItem('ily:selam:online:v1:room'); } catch {}
      $('party-room').hidden = true;
      $('party-lobby').hidden = false;
      void loadRooms({ quiet: true });
      return;
    }
    setStatus('party-live-status', 'Koneksi terputus. Mencoba menyambungkan kembali...');
    reconnectTimer = setTimeout(() => openRoomSocket(room), Math.min(10000, reconnectCount * 1500));
  });
  socket.addEventListener('error', () => { if (socket === roomSocket) setStatus('party-live-status', 'Koneksi ruang mengalami gangguan.'); });
}
async function createRoom(event) {
  event.preventDefault();
  setStatus('party-status', 'Membuat ruang...');
  try {
    await syncLocalProfile();
    const room = await api('/party/rooms', { method: 'POST', body: {
      gameType: $('game-type').value, name: $('party-name').value, maxPlayers: Number($('party-size').value),
      visibility: $('party-visibility').value, mode: $('party-mode').value,
    } });
    await connectRoom(room);
    setStatus('party-status', `Ruang ${room.code} berhasil dibuat.`);
  } catch (error) { setStatus('party-status', error.message); }
}
async function quickMatch() {
  try {
    setStatus('party-status', 'Mencari ruang yang cocok...');
    await syncLocalProfile();
    const room = await api('/party/match', { method: 'POST', body: {
      gameType: $('game-type').value, name: $('party-name').value, maxPlayers: Number($('party-size').value), mode: $('party-mode').value,
    } });
    await connectRoom(room);
    setStatus('party-status', room.matched ? `Menemukan ruang ${room.code}.` : `Ruang ${room.code} dibuat. Menunggu pemain lain.`);
  } catch (error) { setStatus('party-status', error.message); }
}

async function joinRoom(event) {
  event?.preventDefault();
  const code = $('room-code').value.trim().toUpperCase();
  if (!code) return setStatus('party-status', 'Masukkan kode ruang.');
  try {
    await syncLocalProfile();
    const room = await api('/party/join', { method: 'POST', body: { code, name: $('party-name').value } });
    await connectRoom(room);
    setStatus('party-status', `Bergabung ke ruang ${room.code}.`);
  } catch (error) { setStatus('party-status', error.message); }
}
async function dailyStart() {
  try {
    dailyRun = await api('/daily/start', { method: 'POST', body: {} });
    renderDaily();
  } catch (error) { setStatus('daily-status', error.message); }
}
function renderDaily() {
  $('daily-idle').hidden = true;
  $('daily-results').hidden = true;
  $('daily-game').hidden = !!dailyRun.completed;
  if (dailyRun.completed) {
    $('daily-results').hidden = false;
    $('daily-results').innerHTML = `<h3>Selam kompetitif selesai</h3><p class="question">${dailyRun.score} poin / 700</p><p class="muted">Skor sudah disimpan di server.</p><button id="daily-leaderboard-refresh" class="button ghost">Lihat papan peringkat</button>`;
    return;
  }
  $('daily-round').textContent = `SOAL ${dailyRun.round + 1} DARI 7`;
  $('daily-question').textContent = dailyRun.prompt?.text || '';
  $('daily-answer').value = '';
  $('daily-answer').disabled = true;
  $('daily-submit').disabled = true;
  $('daily-next').hidden = dailyRun.roundStart !== null;
  setStatus('daily-status', '');
  serverOffset = dailyRun.serverNow - Date.now();
  tickDaily();
}
function tickDaily() {
  if (!dailyRun || dailyRun.completed || dailyRun.roundStart === null) return;
  const remaining = dailyRun.roundStart + dailyRun.roundMs - (Date.now() + serverOffset);
  if (Date.now() + serverOffset < dailyRun.roundStart) {
    const preview = Math.max(1, Math.ceil((dailyRun.roundStart - (Date.now() + serverOffset)) / 1000));
    $('daily-timer').textContent = `Mulai ${preview}`;
    $('daily-answer').disabled = true;
    $('daily-submit').disabled = true;
  } else {
    $('daily-timer').textContent = `${Math.max(0, Math.ceil(remaining / 1000))} dtk`;
    $('daily-answer').disabled = false;
    $('daily-submit').disabled = !$('daily-answer').value.trim();
    if (remaining <= 0) void submitDaily(true);
  }
}
async function submitDaily(timeout = false) {
  if (!dailyRun || dailyRun.completed || dailySubmitting) return;
  dailySubmitting = true;
  $('daily-submit').disabled = true;
  try {
    const data = await api('/daily/answer', { method: 'POST', body: {
      runId: dailyRun.runId, round: dailyRun.round, answer: $('daily-answer').value,
      timeout, confirm: correctionPending === $('daily-answer').value,
    } });
    if (data.rejected) { setStatus('daily-status', data.message); $('daily-submit').disabled = false; return; }
    if (data.correction) {
      correctionPending = data.correction;
      $('daily-answer').value = data.correction;
      setStatus('daily-status', `Ejaan dikoreksi menjadi "${data.correction}". Kirim lagi untuk konfirmasi.`);
      $('daily-submit').disabled = false;
      return;
    }
    correctionPending = null;
    dailyRun = data.state;
    if (data.result) setStatus('daily-status', `${data.result.answer || 'Tidak ada jawaban'} · ${data.result.score} poin.`);
    if (dailyRun.completed) {
      renderDaily();
      await loadLeaderboard();
    } else {
      $('daily-answer').disabled = true;
      $('daily-submit').disabled = true;
      $('daily-next').hidden = false;
      $('daily-timer').textContent = 'Ronde selesai';
    }
  } catch (error) { setStatus('daily-status', error.message); $('daily-submit').disabled = false; }
  finally { dailySubmitting = false; }
}


$('share-answers').addEventListener('change', async () => {
  try { const data = await api('/profile/share-answers', { method: 'POST', body: { enabled: $('share-answers').checked } }); me.shareAnswers = data.shareAnswers; setStatus('profile-status', 'Pengaturan berbagi diperbarui.'); }
  catch (error) { setStatus('profile-status', error.message); $('share-answers').checked = !!me.shareAnswers; }
});
$('friend-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try { await api('/friends/request', { method: 'POST', body: { username: $('friend-username').value } }); $('friend-username').value = ''; setStatus('friend-status', 'Permintaan pertemanan terkirim.'); await loadFriends(); }
  catch (error) { setStatus('friend-status', error.message); }
});
$('invite-button').addEventListener('click', async () => {
  try { const data = await api('/friends/invite', { method: 'POST', body: {} }); inviteUrl = data.inviteUrl; $('copy-invite').hidden = false; setStatus('friend-status', 'Tautan undangan siap dibagikan.'); }
  catch (error) { setStatus('friend-status', error.message); }
});
$('copy-invite').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(inviteUrl); setStatus('friend-status', 'Tautan undangan disalin.'); }
  catch { setStatus('friend-status', inviteUrl); }
});
$('friends-list').addEventListener('click', async (event) => {
  const remove = event.target.closest('[data-remove-friend]');
  const block = event.target.closest('[data-block-friend]');
  try {
    if (remove) await api('/friends/remove', { method: 'POST', body: { playerId: remove.dataset.removeFriend } });
    if (block) await api('/friends/block', { method: 'POST', body: { playerId: block.dataset.blockFriend } });
    if (remove || block) await loadFriends();
  } catch (error) { setStatus('friend-status', error.message); }
});
$('incoming-list').addEventListener('click', async (event) => {
  const accept = event.target.closest('[data-accept-request]');
  if (!accept) return;
  try { await api('/friends/accept', { method: 'POST', body: { requestId: accept.dataset.acceptRequest } }); await loadFriends(); await loadLeaderboard(); }
  catch (error) { setStatus('friend-status', error.message); }
});
$('refresh-leaderboard').addEventListener('click', () => loadLeaderboard().catch((e) => setStatus('account-status', e.message)));
$('export-button').addEventListener('click', async () => {
  try { const data = await api('/account/export', { method: 'POST', body: {} }); const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'krillnesia-data-akun.json'; a.click(); URL.revokeObjectURL(a.href); setStatus('account-status', 'Ekspor data berhasil.'); }
  catch (error) { setStatus('account-status', error.message); }
});
$('import-history-button').addEventListener('click', async () => {
  const history = (() => { try { return JSON.parse(localStorage.getItem('ily:selam:v1:history') || '{}'); } catch { return {}; } })();
  const games = Object.values(history).filter((game) => game && game.mode === 'daily' && typeof game.date === 'string' && Number.isInteger(game.score));
  if (!games.length) return setStatus('account-status', 'Tidak ada riwayat harian lokal untuk diimpor.');
  if (!confirm(`Impor ${games.length} catatan harian dari peramban ini ke akun? Riwayat lokal tidak akan dihapus.`)) return;
  try {
    const data = await api('/account/import-guest', { method: 'POST', body: { confirm: true, games } });
    setStatus('account-status', `${data.imported} catatan diimpor; ${data.skipped} dilewati. Data lokal tetap tersimpan.`);
    await loadLeaderboard();
  } catch (error) { setStatus('account-status', error.message); }
});
$('delete-button').addEventListener('click', async () => {
  if (!confirm('Hapus akun dan data server secara permanen?')) return;
  const confirmText = prompt('Ketik HAPUS AKUN untuk mengonfirmasi.');
  if (confirmText !== 'HAPUS AKUN') return;
  try { await api('/account/delete', { method: 'POST', body: { confirm: confirmText } }); location.reload(); }
  catch (error) { setStatus('account-status', error.message); }
});

$('create-room-form').addEventListener('submit', createRoom);
$('join-room-form').addEventListener('submit', joinRoom);
$('quick-match').addEventListener('click', quickMatch);
$('refresh-rooms').addEventListener('click', () => loadRooms().catch((e) => setStatus('party-status', e.message)));
$('public-rooms').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-join-room]');
  if (!button) return;
  try { await syncLocalProfile(); const room = await api('/party/join', { method: 'POST', body: { roomId: button.dataset.joinRoom, name: $('party-name').value } }); await connectRoom(room); }
  catch (error) { setStatus('party-status', error.message); }
});
$('party-start').addEventListener('click', () => { if (roomSocket?.readyState === WebSocket.OPEN) roomSocket.send(JSON.stringify({ action: 'start' })); });
$('party-answer-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!roomSocket || roomSocket.readyState !== WebSocket.OPEN) return setStatus('party-live-status', 'Koneksi ruang belum siap.');
  const answer = $('party-answer').value.trim();
  if (!answer) return;
  if ($('party-answer').disabled) return;
  if (pendingAnswer || !arenaClock(roomSnapshot, me?.id, Date.now() + roomServerOffset, true).canAnswer) return;
  roomSocket.send(JSON.stringify({ action: 'answer', answer, round: roomSnapshot?.round, confirm: partyCorrection === answer }));
  pendingAnswer = { round: roomSnapshot?.round, sentAt: Date.now() };
  arena.submitted();
  $('party-answer').value = '';
  partyCorrection = null;
  tickFuse();
});
$('party-leave').addEventListener('click', () => { if (roomSnapshot?.status === 'playing' && !confirm('Keluar dari pertandingan yang sedang berjalan?')) return; closeRoom(true); });
$('arena-back').addEventListener('click', () => closeRoom(true));
$('arena-rematch').addEventListener('click', () => { const previous = roomSnapshot; if (!previous || previous.status !== 'finished') return; closeRoom(true); $('game-type').value = previous.gameType === 'duel' ? 'duel' : 'party'; updateGameType(); if (previous.gameType !== 'duel') { $('party-size').value = String(previous.maxPlayers); $('party-mode').value = previous.mode; } $('party-visibility').value = previous.visibility; void quickMatch(); });
function updateGameType() {
  const duel = $('game-type').value === 'duel';
  if (duel) { $('party-size').value = '2'; $('party-mode').value = 'quick'; }
  $('party-size').disabled = duel;
  $('party-mode').disabled = duel;
}
$('game-type').addEventListener('change', updateGameType);
updateGameType();
$('copy-room-code').addEventListener('click', async () => {
  const code = $('active-room-code').textContent;
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('room', code);
  try { await navigator.clipboard.writeText(url.href); setStatus('party-live-status', 'Tautan undangan disalin.'); }
  catch { setStatus('party-live-status', url.href); }
});
window.addEventListener('ilyxx:profile', () => {
  showAccount();
  if (me && !activeRoomId) syncLocalProfile().catch(error => setStatus('profile-status', error.message));
});
$('daily-start').addEventListener('click', dailyStart);
$('daily-resume').addEventListener('click', dailyStart);
$('daily-answer-form').addEventListener('submit', (event) => { event.preventDefault(); void submitDaily(false); });
$('daily-answer').addEventListener('input', () => { if (dailyRun && Date.now() + serverOffset >= dailyRun.roundStart) $('daily-submit').disabled = !$('daily-answer').value.trim(); });
$('daily-next').addEventListener('click', async () => {
  try { dailyRun = await api('/daily/next', { method: 'POST', body: { runId: dailyRun.runId } }); renderDaily(); }
  catch (error) { setStatus('daily-status', error.message); }
});
$('daily-results').addEventListener('click', (event) => { if (event.target.closest('#daily-leaderboard-refresh')) void loadLeaderboard(); });

async function boot() {
  try {
    await loadMe();
  } catch (error) {
    $('account-label').textContent = 'Server belum terhubung';
    $('display-name').textContent = 'Profil belum tersedia';
    $('username').textContent = 'Periksa koneksi internetmu.';
    $('connection-warning').hidden = false;
    $('retry-online').onclick = () => {
      $('connection-warning').hidden = true;
      $('account-label').textContent = 'Menghubungkan…';
      setStatus('account-status', '');
      boot();
    };
    setStatus('account-status', error.message);
    return;
  }
  const savedRoom = (() => { try { return JSON.parse(localStorage.getItem('ily:selam:online:v1:room') || 'null'); } catch { return null; } })();
  if (savedRoom?.id && savedRoom?.code) await connectRoom(savedRoom);
  else if (location.hash === '#arena') arena.exit();

  const results = await Promise.allSettled([loadFriends(), loadLeaderboard(), loadRooms()]);
  if (results[0].status === 'rejected') setStatus('friend-status', results[0].reason.message);
  if (results[1].status === 'rejected') setStatus('account-status', results[1].reason.message);
  if (results[2].status === 'rejected') setStatus('party-status', results[2].reason.message);

  const query = new URLSearchParams(location.search);
  if (query.has('room')) {
    $('room-code').value = query.get('room').slice(0, 4).toUpperCase();
    setStatus('party-status', 'Kode undangan siap. Identitas diambil otomatis; tekan Gabung ruang.');
  }
  if (query.has('invite')) {
    const token = query.get('invite');
    try {
      await api('/friends/redeem', { method: 'POST', body: { token } });
      history.replaceState({}, '', location.pathname);
      setStatus('friend-status', 'Permintaan pertemanan dari undangan terkirim.');
    } catch (error) { setStatus('friend-status', error.message); }
  }
  try { dailyRun = await api('/daily/state'); renderDaily(); } catch { /* no competitive daily run yet */ }
  timerHandle = setInterval(() => { tickFuse(); tickDaily(); }, 200);
  roomRefreshHandle = setInterval(refreshPublicRooms, 5000);
}
window.addEventListener('focus', refreshPublicRooms);
window.addEventListener('online', refreshPublicRooms);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshPublicRooms(); });
window.addEventListener('pagehide', () => {
  clearTimeout(reconnectTimer);
  if (timerHandle) clearInterval(timerHandle);
  if (roomRefreshHandle) clearInterval(roomRefreshHandle);
  const socket = roomSocket;
  roomSocket = null;
  activeRoomId = null;
  if (socket) socket.close();
});
void boot();
