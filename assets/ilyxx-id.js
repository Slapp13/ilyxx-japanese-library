(function () {
  'use strict';
  const KEY = 'ily:selam:v1:identity';
  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || 'null');
      return value && typeof value === 'object' ? value : {};
    } catch { return {}; }
  }
  function get() {
    const profile = read();
    return profile.claimed && typeof profile.name === 'string' && profile.name.trim() ? profile : null;
  }
  function notify() {
    refresh();
    window.dispatchEvent(new CustomEvent('ilyxx:profile', { detail: get() }));
  }
  function save(input) {
    const name = String(input || '').trim().replace(/\s+/g, ' ');
    if ([...name].length < 2 || [...name].length > 24 || /[\u0000-\u001f\u007f]/.test(name)) throw new Error('Nama harus 2-24 karakter.');
    const old = read();
    const handle = old.handle || name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20);
    const next = Object.assign({}, old, { name, handle, avatar: old.avatar || 'krill', claimed: true });
    localStorage.setItem(KEY, JSON.stringify(next));
    notify();
    return next;
  }
  function clear() {
    const old = read();
    localStorage.setItem(KEY, JSON.stringify(Object.assign({}, old, { name: '', handle: '', claimed: false })));
    notify();
  }
  function refresh() {
    const profile = get();
    document.querySelectorAll('[data-ilyxx-profile]').forEach(function (button) {
      button.textContent = profile ? profile.name + ' - Ilyxx ID' : 'Masuk Ilyxx ID';
      button.setAttribute('aria-label', profile ? 'Kelola profil Ilyxx ID' : 'Masuk Ilyxx ID');
    });
  }
  function open() {
    let dialog = document.getElementById('ilyxx-id-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'ilyxx-id-dialog';
      dialog.className = 'ilyxx-id-dialog';
      dialog.innerHTML = '<form id="ilyxx-id-form"><div class="ilyxx-id-head"><strong>ilyxx.dev</strong><button type="button" id="ilyxx-id-close" aria-label="Tutup">×</button></div><h2>Ilyxx ID</h2><p>Satu profil untuk belajar dan bermain. Tidak perlu email, Google, atau kata sandi.</p><label for="ilyxx-id-name">Nama kamu</label><input id="ilyxx-id-name" maxlength="24" minlength="2" required autocomplete="nickname" placeholder="Masukkan nama"><p class="ilyxx-id-note">Profil disimpan di browser ini. Mengubah nama tidak membuat akun baru. Nama saja tidak dapat memulihkan sesi daring di perangkat lain.</p><p id="ilyxx-id-error" role="status"></p><div class="ilyxx-id-actions"><button type="submit" class="ilyxx-id-primary">Simpan profil</button><button type="button" id="ilyxx-id-logout">Keluar profil lokal</button></div></form>';
      document.body.appendChild(dialog);
      document.getElementById('ilyxx-id-close').addEventListener('click', () => dialog.close());
      document.getElementById('ilyxx-id-form').addEventListener('submit', (event) => {
        event.preventDefault();
        try { save(document.getElementById('ilyxx-id-name').value); dialog.close(); }
        catch (error) { document.getElementById('ilyxx-id-error').textContent = error.message; }
      });
      document.getElementById('ilyxx-id-logout').addEventListener('click', () => {
        if (!confirm('Keluar dari profil lokal? Riwayat belajar dan permainan tidak dihapus. Sesi daring dapat diputus melalui halaman Krillnesia Daring.')) return;
        try { clear(); dialog.close(); }
        catch (error) { document.getElementById('ilyxx-id-error').textContent = error.message; }
      });
    }
    const profile = get();
    document.getElementById('ilyxx-id-name').value = profile?.name || '';
    document.getElementById('ilyxx-id-logout').hidden = !profile;
    document.getElementById('ilyxx-id-error').textContent = '';
    if (!dialog.open) dialog.showModal();
    document.getElementById('ilyxx-id-name').focus();
  }
  window.IlyxxID = Object.freeze({ get, save, clear, open, key: KEY });
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-ilyxx-profile]')) { event.preventDefault(); open(); }
  });
  window.addEventListener('storage', (event) => { if (!event.key || event.key === KEY) notify(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh);
  else refresh();
})();
