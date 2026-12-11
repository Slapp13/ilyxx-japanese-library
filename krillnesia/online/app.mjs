const API = '/api/krillnesia';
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

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function setStatus(id, message) { $(id).textContent = message || ''; }
async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  if (options.method && options.method !== 'GET') headers.set('x-csrf-token', csrf);
  const response = await fetch(API + path, {
    method: options.method || 'GET', headers, credentials: 'same-origin',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const type = response.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await response.json() : null;
  if (!response.ok) throw new Error(data?.error || `Permintaan gagal (${response.status}).`);
  return data;
}
function showAccount() {
  $('account-label').textContent = me.username ? `@${me.username}` : me.displayName || 'Penyelam tamu';
  $('profile-kind').textContent = me.guest ? 'Tamu' : 'Akun Google';
  $('login-link').hidden = !me.guest;
  $('logout-button').hidden = me.guest;
  $('delete-button').hidden = me.guest;
  $('import-history-button').hidden = me.guest;
  $('username').value = me.username || '';
  $('share-answers').checked = !!me.shareAnswers;
}
async function loadMe() {
  const data = await api('/me');
  csrf = data.csrf;
  me = data.player;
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
async function loadRooms() {
  const data = await api('/party/rooms');
  $('public-rooms').classList.toggle('empty', !data.rooms.length);
  $('public-rooms').innerHTML = data.rooms.length ? data.rooms.map((r) => `<div class="list-row"><span><strong>${escapeHtml(r.code)} - ${escapeHtml(r.hostName)}</strong><small>${r.playerCount}/${r.maxPlayers} pemain · ${r.status === 'lobby' ? 'Lobi' : 'Sedang bermain'} · ${r.mode === 'rated' ? 'Berperingkat' : 'Santai'}</small></span><button class="button small primary" data-join-room="${escapeHtml(r.id)}" ${r.status !== 'lobby' ? 'disabled' : ''}>Gabung</button></div>`).join('') : 'Belum ada ruang publik.';
}
function renderRoom(snapshot) {
  roomSnapshot = snapshot;
  $('party-lobby').hidden = true;
  $('party-room').hidden = false;
  $('active-room-code').textContent = snapshot.code;
  $('room-state').textContent = snapshot.status === 'lobby' ? 'Lobi' : snapshot.status === 'playing' ? 'Berlangsung' : 'Selesai';
  $('party-question').textContent = snapshot.prompt?.text || (snapshot.status === 'lobby' ? 'Menunggu tuan rumah memulai permainan.' : snapshot.status === 'finished' ? 'Permainan selesai.' : 'Menunggu pertanyaan...');
  $('party-players').innerHTML = snapshot.players.map((p) => `<div class="player-card ${p.id === snapshot.currentHolderId ? 'current' : ''} ${!p.alive ? 'dead' : ''}"><strong>${escapeHtml(p.name)}${p.id === snapshot.currentHolderId ? '  ◀ BUNTAL' : ''}</strong><small>${p.alive ? `${p.hearts} hati · ${p.score} poin` : 'Tersingkir'} · ${p.online ? 'Terhubung' : 'Terputus'}</small><small>Langka ${p.rareProgress}/100</small></div>`).join('');
  $('party-start').hidden = !(me.id === snapshot.hostId && snapshot.status === 'lobby' && snapshot.players.length >= 2);
  const current = snapshot.currentHolderId === me.id && snapshot.status === 'playing';
  $('party-answer-form').hidden = !current;
  $('party-answer').disabled = !current;
  if (snapshot.status === 'finished') {
    const winner = snapshot.players.find((p) => p.id === snapshot.winnerId);
    setStatus('party-live-status', winner ? `${winner.name} menjadi penyelam terakhir!` : 'Permainan selesai.');
  }
  tickFuse();
}
function tickFuse() {
  if (!roomSnapshot?.fuseEndsAt || roomSnapshot.status !== 'playing') {
    $('fuse-timer').textContent = '--';
    $('fuse-bar').style.width = '0%';
    return;
  }
  const remaining = Math.max(0, roomSnapshot.fuseEndsAt - (Date.now() + serverOffset));
  $('fuse-timer').textContent = `${(remaining / 1000).toFixed(1)} dtk`;
  $('fuse-bar').style.width = `${Math.min(100, remaining / 30_000 * 100)}%`;
  $('fuse-bar').classList.toggle('low', remaining < 8_000);
}
function closeRoom(clearSaved = true) {
  if (roomSocket) {
    try { roomSocket.send(JSON.stringify({ action: 'leave' })); } catch { /* no-op */ }
    roomSocket.close();
  }
  roomSocket = null;
  roomSnapshot = null;
  activeRoomId = null;
  if (clearSaved) { try { localStorage.removeItem('ily:selam:online:v1:room'); } catch { /* storage unavailable */ } }
  $('party-room').hidden = true;
  $('party-lobby').hidden = false;
  setStatus('party-live-status', '');
  loadRooms().catch(() => {});
}
async function connectRoom(room) {
  closeRoom(false);
  activeRoomId = room.id;
  try { localStorage.setItem('ily:selam:online:v1:room', JSON.stringify({ id: room.id, code: room.code })); } catch { /* storage unavailable */ }
  $('party-lobby').hidden = true;
  $('party-room').hidden = false;
  $('active-room-code').textContent = room.code;
  setStatus('party-live-status', 'Menghubungkan ke ruang...');
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  roomSocket = new WebSocket(`${scheme}//${location.host}${API}/party/rooms/${encodeURIComponent(room.id)}/socket`);
  roomSocket.addEventListener('open', () => setStatus('party-live-status', 'Terhubung. Tunggu pemain lain atau mulai permainan.'));
  roomSocket.addEventListener('message', (event) => {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === 'snapshot') renderRoom(message.snapshot);
    if (message.type === 'error' || message.type === 'rejected') setStatus('party-live-status', message.message);
    if (message.type === 'correction') {
      correctionPending = message.answer;
      $('party-answer').value = message.answer;
      setStatus('party-live-status', `Ejaan dikoreksi menjadi "${message.answer}". Kirim lagi untuk konfirmasi.`);
    }
  });
  roomSocket.addEventListener('close', () => setStatus('party-live-status', 'Koneksi terputus. Muat ulang atau gabung kembali dengan kode ruang.'));
  roomSocket.addEventListener('error', () => setStatus('party-live-status', 'Koneksi ruang mengalami gangguan.'));
}
async function createRoom(event) {
  event.preventDefault();
  setStatus('party-status', 'Membuat ruang...');
  try {
    const room = await api('/party/rooms', { method: 'POST', body: {
      name: $('party-name').value, maxPlayers: Number($('party-size').value),
      visibility: $('party-visibility').value, mode: $('party-mode').value,
    } });
    await connectRoom(room);
    setStatus('party-status', `Ruang ${room.code} berhasil dibuat.`);
  } catch (error) { setStatus('party-status', error.message); }
}
async function quickMatch() {
  try {
    setStatus('party-status', 'Mencari ruang yang cocok...');
    const room = await api('/party/match', { method: 'POST', body: {
      name: $('party-name').value, maxPlayers: Number($('party-size').value), mode: $('party-mode').value,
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

$('username-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const data = await api('/profile/username', { method: 'POST', body: { username: $('username').value } });
    me.username = data.username; showAccount(); setStatus('profile-status', 'Nama pengguna tersimpan.');
  } catch (error) { setStatus('profile-status', error.message); }
});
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
$('logout-button').addEventListener('click', async () => {
  try { await api('/auth/logout', { method: 'POST', body: {} }); location.reload(); }
  catch (error) { setStatus('account-status', error.message); }
});
$('create-room-form').addEventListener('submit', createRoom);
$('join-room-form').addEventListener('submit', joinRoom);
$('quick-match').addEventListener('click', quickMatch);
$('refresh-rooms').addEventListener('click', () => loadRooms().catch((e) => setStatus('party-status', e.message)));
$('public-rooms').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-join-room]');
  if (!button) return;
  try { const room = await api('/party/join', { method: 'POST', body: { roomId: button.dataset.joinRoom, name: $('party-name').value } }); await connectRoom(room); }
  catch (error) { setStatus('party-status', error.message); }
});
$('party-start').addEventListener('click', () => { if (roomSocket?.readyState === WebSocket.OPEN) roomSocket.send(JSON.stringify({ action: 'start' })); });
$('party-answer-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!roomSocket || roomSocket.readyState !== WebSocket.OPEN) return setStatus('party-live-status', 'Koneksi ruang belum siap.');
  const answer = $('party-answer').value.trim();
  if (!answer) return;
  roomSocket.send(JSON.stringify({ action: 'answer', answer, confirm: correctionPending === answer }));
  $('party-answer').value = '';
  correctionPending = null;
});
$('party-leave').addEventListener('click', closeRoom);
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
    const savedRoom = (() => { try { return JSON.parse(localStorage.getItem('ily:selam:online:v1:room') || 'null'); } catch { return null; } })();
    if (savedRoom?.id && savedRoom?.code) await connectRoom(savedRoom);
    await Promise.all([loadFriends(), loadLeaderboard(), loadRooms()]);
    const query = new URLSearchParams(location.search);
    if (query.has('merge')) {
      const token = query.get('merge');
      history.replaceState({}, '', location.pathname);
      if (confirm('Impor riwayat selam tamu dari perangkat ini ke akun Google? Hanya selam yang sudah selesai yang dipindahkan.')) {
        const result = await api('/account/merge-guest', { method: 'POST', body: { token, confirm: true } });
        setStatus('account-status', `${result.imported} selam tamu berhasil diimpor. Ronde berjalan dan pengaturan tetap lokal.`);
      }
    }
    if (query.has('invite')) {
      const token = new URLSearchParams(location.search).get('invite');
      await api('/friends/redeem', { method: 'POST', body: { token } });
      history.replaceState({}, '', location.pathname);
      setStatus('friend-status', 'Permintaan pertemanan dari undangan terkirim.');
    }
    try { dailyRun = await api('/daily/state'); renderDaily(); } catch { /* no competitive daily run yet */ }
  } catch (error) {
    $('account-label').textContent = 'Server belum terhubung';
    setStatus('account-status', error.message);
  }
  timerHandle = setInterval(() => { tickFuse(); tickDaily(); }, 200);
}
window.addEventListener('pagehide', () => { if (timerHandle) clearInterval(timerHandle); if (roomSocket) roomSocket.close(); });
void boot();
