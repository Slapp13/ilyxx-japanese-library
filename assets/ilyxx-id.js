(function () {
  'use strict';
  const KEY = 'ily:selam:v1:identity';
  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || 'null');
      return value && typeof value === 'object' ? value : {};
    } catch {
      return {};
    }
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
    const name = String(input || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (
      !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(name) ||
      [...name].length < 2 ||
      [...name].length > 24 ||
      /[\u0000-\u001f\u007f]/.test(name)
    )
      throw new Error('Pakai 2 sampai 24 karakter untuk nama panggilanmu.');
    const old = read();
    const handle =
      old.handle ||
      name
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 20);
    const next = Object.assign({}, old, { name, handle, avatar: old.avatar || 'krill', claimed: true });
    localStorage.setItem(KEY, JSON.stringify(next));
    notify();
    return next;
  }
  function clear() {
    const old = read();
    localStorage.setItem(
      KEY,
      JSON.stringify(Object.assign({}, old, { name: '', handle: '', claimed: false })),
    );
    notify();
  }
  const $ = (id) => document.getElementById(id);
  function refresh() {
    const profile = get();
    document.querySelectorAll('[data-ilyxx-profile]').forEach((button) => {
      button.dataset.claimed = String(!!profile);
      button.setAttribute('aria-label', profile ? 'Profil Ilyxx ID, ' + profile.name : 'Masuk Ilyxx ID');
      button.textContent = 'Masuk Ilyxx ID';
      if (profile) {
        const avatar = document.createElement('img'),
          name = document.createElement('span');
        avatar.alt = '';
        avatar.src = 'krillnesia/assets/krill.svg';
        name.textContent = profile.name;
        button.replaceChildren(avatar, name);
      }
    });
  }
  function createDialog() {
    const dialog = document.createElement('dialog');
    dialog.id = 'ilyxx-id-dialog';
    dialog.className = 'ilyxx-id-dialog';
    dialog.setAttribute('aria-labelledby', 'id-title');
    dialog.setAttribute('aria-describedby', 'id-copy');
    dialog.innerHTML = `
      <form id="ilyxx-id-form" novalidate>
        <div class="id-land">
          <svg viewBox="0 0 480 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
           <defs><linearGradient id="air" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9ac8d1"/><stop offset="1" stop-color="#ffefc6"/></linearGradient></defs>
           <rect width="480" height="126" fill="url(#air)"/>
           <circle cx="329" cy="56" r="33" fill="#ee6942"/>
           <path fill="#fff7e2" d="M12 74h112q20-15 65-8q19-12 47-6l-44 3q16 1 31 8H112l-8 6H12ZM330 49l34-3q21-11 37-7q19-11 52-4l-22 4q24-1 36 7z"/>
           <path fill="#6e9ba8" d="M114 116Q191 89 246 27l21-1q48 60 154 90"/>
           <path fill="#375f79" d="M265 26q50 57 150 88l-70-3-42-31 14 20-54-39-16 10z"/>
           <path fill="#fff9e5" d="M197 74l49-47 21-1 40 39-28-15 5 11-15-12 1 11-8-11-10 22-2-19-21 20 6-16z"/>
           <path fill="#4a8387" d="M0 55l80 30 26-7 45 16 37-6 76 26 66-18 21 5 40-22 47-9 42-26v82H0z"/>
           <path fill="#285963" d="M0 67l68 15 33 16 28 4 87 24H0ZM480 60l-38 7-24 19-33 4-45 23-74 13h214z"/>
           <path fill="#143f4c" d="M0 77l26 8 69 28 70 13H0ZM480 69l-17 7-17 20-53 19-37 11h124zM161 36q10 0 15 6 4-4 15-3-9 1-15 7-7-8-15-10m30-12q6 0 10 4 3-3 10-2-6 1-10 5-4-5-10-7"/>
          </svg>
          <span>Ilyxx ID</span>
          <button type="button" id="ilyxx-id-close" aria-label="Tutup"><svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 5l10 10m0-10L5 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
        </div>
        <div class="id-fields">
          <h2 id="id-title" tabindex="-1" autofocus></h2>
          <p id="id-copy"></p>
          <label for="ilyxx-id-name">Nama panggilan</label>
          <input id="ilyxx-id-name" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" maxlength="24" required placeholder="Misalnya, Nara" aria-describedby="ilyxx-id-error">
          <p id="ilyxx-id-error" role="alert"></p>
          <div class="id-actions">
            <button type="submit" class="ilyxx-id-primary"></button>
            <button type="button" id="ilyxx-id-logout">Keluar dari profil ini</button>
          </div>
        </div>
      </form>`;
    document.body.append(dialog);
    const input = $('ilyxx-id-name'),
      error = $('ilyxx-id-error');
    $('ilyxx-id-close').onclick = () => dialog.close();
    dialog.addEventListener('cancel', (e) => {
      if (mustName()) e.preventDefault();
    });
    dialog.addEventListener('close', () => {
      if (mustName()) open();
    });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog && !mustName()) dialog.close();
    });
    input.oninput = () => {
      error.textContent = '';
      input.removeAttribute('aria-invalid');
    };
    $('ilyxx-id-form').onsubmit = (e) => {
      e.preventDefault();
      try {
        save(input.value);
        if (dialog.open) dialog.close();
      } catch (ex) {
        error.textContent =
          ex.name === 'Error' ? ex.message : 'Izinkan penyimpanan data situs di browser ini, lalu coba lagi.';
        input.setAttribute('aria-invalid', 'true');
        input.focus();
      }
    };
    $('ilyxx-id-logout').onclick = () => {
      if (
        !confirm(
          'Keluar dari Ilyxx ID? Riwayat belajar dan game tetap ada di browser ini. Untuk menutup sesi Krillnesia Daring, keluar juga di halaman game itu.',
        )
      )
        return;
      try {
        clear();
        if (!mustName()) dialog.close('logout');
      } catch {
        error.textContent = 'Profil belum bisa dihapus dari browser ini.';
      }
    };
    return dialog;
  }
  const mustName = () => document.body.hasAttribute('data-welcome') && !get();
  function open() {
    const dialog = $('ilyxx-id-dialog') || createDialog(),
      user = get();
    $('id-title').textContent = user ? 'Profil kamu' : 'Mau dipanggil siapa?';
    $('id-copy').textContent = user
      ? 'Profil dan progres tersimpan di browser ini. Nama ini juga muncul di peringkat Sky Rush.'
      : 'Pilih nama panggilan. Saat kamu balapan di Sky Rush, nama dan waktu terbaikmu akan terlihat di peringkat global.';
    $('ilyxx-id-name').value = user?.name || '';
    $('ilyxx-id-name').oninput();
    $('ilyxx-id-logout').hidden = !user;
    $('ilyxx-id-close').hidden = mustName();
    dialog.querySelector('.ilyxx-id-primary').textContent = user ? 'Simpan perubahan' : 'Pakai nama ini';
    if (!dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    }
    if (matchMedia('(pointer: fine)').matches) $('ilyxx-id-name').focus({ preventScroll: true });
  }

  window.IlyxxID = Object.freeze({ get, save, clear, open, key: KEY });
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-ilyxx-profile]')) {
      event.preventDefault();
      open();
    }
  });
  window.addEventListener('storage', (event) => {
    if (!event.key || event.key === KEY) notify();
  });
  function init() {
    refresh();
    if (mustName()) open();
  }
  window.addEventListener('pageshow', () => {
    if (mustName() && !$('ilyxx-id-dialog')?.open) open();
  });
  window.addEventListener('ilyxx:profile', () => {
    if (!document.body.hasAttribute('data-welcome')) return;
    if (mustName()) open();
    else if ($('ilyxx-id-dialog')?.open) $('ilyxx-id-dialog').close();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
