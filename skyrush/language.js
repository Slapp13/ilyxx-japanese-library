/* Indonesian is the source language. Keep only fixed interface copy in the translation table.
   Names submitted by players never go through the translation layer. */
(() => {
  'use strict';
  const english = {
    Lagu: 'Track',
    'Putar semua': 'Play all',
    'Lagu berikutnya': 'Next track',
    'Kredit musik': 'Music credits',
    'Volume disesuaikan': 'Volume adjusted',
    Lintasan: 'Track',
    Pilihanmu: 'Your vote',
    'Suara terbanyak menang. Jika seri, pilihan host diutamakan.': 'Most votes wins. The host breaks ties.',
    'Host memilih lintasan.': 'The host chooses the track.',
    'Ganti lintasan untuk meminta pemain bersiap lagi.': 'Changing tracks resets guest readiness.',
    'Menu utama': 'Main menu',
    'Balap Solo': 'Solo Race',
    Skin: 'Skins',
    'Cara Main': 'How to play',
    'Pilih lintasan': 'Choose track',
    'Lembah Aruna': 'Aruna Valley',
    'Teluk Biru': 'Azure Bay',
    'Kawah Bara': 'Ember Crater',
    'Susuri sungai dan air terjun di tengah hutan.': 'Follow the river past forest waterfalls.',
    'Terbang di antara pulau tropis dan lumba-lumba.': 'Island-hop alongside leaping dolphins.',
    'Pacu sayap di atas lava bersama naga api.': 'Race fire dragons over flowing lava.',
    Langit: 'Sky',
    Senja: 'Sunset',
    Anggrek: 'Orchid',
    Zamrud: 'Emerald',
    Salju: 'Snow',
    Gerhana: 'Eclipse',
    Surya: 'Sunburst',
    '2,4 km': '2.4 km',
    'Rekor terbaik': 'Personal best',
    'Lintasan balap': 'Race course',
    'Balap burung tiga dimensi': '3D bird race',
    'Finish!': 'Finish!',
    'Lihat hasil': 'See results',
    Koleksi: 'Collection',
    'Kembali ke menu': 'Back to menu',
    Sebelumnya: 'Previous',
    Berikutnya: 'Next',
    '0 / 2.400 m': '0 / 2,400 m',
    'km/j': 'km/h',
    'Boost manual': 'Manual boost',
    Spasi: 'Space',
    'Analog arah terbang': 'Flight joystick',
    Perisai: 'Shield',
    'Hindari!': 'Dodge!',
    'Kembali ke beranda ilyxx.dev': 'Back to ilyxx.dev',
    Koin: 'Coins',
    Pengaturan: 'Settings',
    Bahasa: 'Language',
    Grafis: 'Graphics',
    Otomatis: 'Auto',
    'Hemat daya': 'Power saver',
    Tinggi: 'High',
    Musik: 'Music',
    'Efek suara': 'Sound effects',
    'Kurangi gerakan': 'Reduce motion',
    'Layar mendatar otomatis': 'Auto landscape',
    Selesai: 'Done',
    Tutup: 'Close',
    'Burung maju otomatis. Arahkan bidikan putih ke tengah cincin. Makin dekat ke pusat, makin kencang!':
      'You fly forward automatically. Aim the white crosshair at each ring. The closer to the centre, the faster you fly!',
    Pakai: 'Use',
    atau: 'or',
    'tombol panah': 'arrow keys',
    'untuk bergerak ke kiri, kanan, atas, dan bawah.': 'to move left, right, up and down.',
    Sentuh: 'Touch the',
    'sisi kiri layar': 'left side of the screen',
    'lalu geser untuk mengarahkan burung. Lepaskan untuk terbang lurus.':
      'and drag to steer. Release to fly straight.',
    '4 koin': '4 coins',
    'Perisai 1×': 'Shield 1×',
    Hindari: 'Dodge',
    'tanda silang merah': 'red crosses',
    '. Tabrakan memutus kombo dan memperlambatmu selama 1,35 detik. Perisai menahan satu benturan.':
      '. A crash breaks your combo and slows you down for 1.35 seconds. A shield blocks one hit.',
    'Lewati lima cincin untuk mengisi boost tambahan.': 'Fly through five rings to charge a boost.',
    'Tekan Spasi': 'Press Space',
    'Ketuk tombol petir di kanan': 'Tap the lightning button on the right',
    'saat penuh.': 'when fully charged.',
    'Setiap cincin memberi 1 koin, kecuali ungu yang memberi 4. Capai garis Finish untuk menyimpan koin dan dapat bonus 5 koin.':
      'Each ring earns one coin. Purple rings earn four. Finish to bank your coins and earn five more.',
    Jeda: 'Pause',
    'hanya untuk solo. Saat main bersama, balapan terus berjalan.':
      'only works in solo mode. Multiplayer races keep running.',
    'Musik · Pure Raceway — MintoDog (CC0)': 'Music · Pure Raceway — MintoDog (CC0)',
    Mengerti: 'Got it',
    'Balapan daring untuk 2–4 pemain': 'Online racing for 2–4 players',
    'Nama pemain': 'Player name',
    Opsional: 'Optional',
    'Main Publik': 'Quick Match',
    'Cari lawan otomatis tanpa kode': 'Find opponents automatically without a code',
    'Ruang privat': 'Private room',
    'Buat Ruang Privat': 'Create Private Room',
    'Kode ruang': 'Room code',
    '6 karakter': '6 characters',
    Gabung: 'Join',
    'Gunakan nama panggilan. Bagikan kode hanya ke teman. Koneksi WebRTC melalui PeerJS dapat memperlihatkan alamat IP ke sesama pemain.':
      'Use a nickname and share the code only with friends. PeerJS uses WebRTC, which can expose your IP address to other players.',
    'Ruang Balap': 'Race Lobby',
    pemain: 'players',
    'Salin kode': 'Copy code',
    'Salin tautan': 'Copy link',
    Siap: 'Ready',
    'Keluar ruang': 'Leave room',
    'Keluar balapan?': 'Leave race?',
    'Tetap Balap': 'Keep racing',
    'Menunggu pemain lain…': 'Waiting for other players…',
    'Ke Ruang Balap': 'Back to lobby',
    Lanjutkan: 'Resume',
    'Ulangi Balap': 'Restart',
    Cincin: 'Rings',
    'Kombo terbaik': 'Best combo',
    'Balap Lagi': 'Race again',
    'Belum bisa terbang': 'Unable to fly',
    Kembali: 'Back',
    'Matikan musik': 'Mute music',
    'Aktifkan musik': 'Enable music',
    'Matikan efek suara': 'Mute effects',
    'Aktifkan efek suara': 'Enable effects',
    'Keluar layar penuh': 'Exit fullscreen',
    'Layar penuh': 'Fullscreen',
    'Keluar balapan': 'Leave race',
    'Pakai skin': 'Equip skin',
    'Sedang dipakai': 'Equipped',
    'Sudah dimiliki': 'Owned',
    'Pilih Skin': 'Select Skin',
    'Pilih Lintasan': 'Select Track',
    'Tidak bisa membuka pratinjau 3D. Periksa dukungan WebGL 2.':
      'Cannot load the 3D preview. Check WebGL 2 support.',
    'Tampilan 3D sedang dipulihkan. Coba lagi sebentar.': 'Restoring 3D graphics. Try again shortly.',
    'Sky Rush memerlukan WebGL 2. Buka di browser dengan akselerasi grafis aktif, lalu coba lagi.':
      'Sky Rush needs WebGL 2. Enable hardware acceleration and try again.',
    'Juara 1!': 'You won!',
    'Rekor baru!': 'New record!',
    'Rekor sesi ini': 'Session best',
    'Melambat!': 'Slowed down!',
    'Terlindungi!': 'Shielded!',
    'Tidak bisa menemukan ruang. Coba lagi sebentar.': 'No room found. Please try again.',
    'Mencari ruang publik…': 'Finding a public race…',
    'Tidak dapat menyambung ke layanan multiplayer.': 'Cannot connect to multiplayer.',
    'Isi nama panggilanmu dulu.': 'Enter a nickname first.',
    'Masukkan 6 karakter kode ruang.': 'Enter a six-character room code.',
    'Membuat ruang…': 'Creating room…',
    'Menyambungkan ke ruang…': 'Joining room…',
    'Tidak dapat memulai koneksi WebRTC.': 'Could not start WebRTC.',
    'Balap Publik': 'Public Race',
    'Belum siap': 'Not ready',
    'Mencari lawan… Balapan mulai otomatis setelah ada pemain lain.':
      'Searching… The race starts automatically once another player joins.',
    'Lawan ditemukan! Menunggu pemain lain…': 'Match found! Waiting for other racers…',
    'Mulai Balap': 'Start Race',
    'Batal Siap': 'Not Ready',
    'Bagikan kode ke teman untuk mulai.': 'Share the code with friends to start.',
    'Semua siap terbang!': 'Everyone is ready!',
    'Tunggu semua pemain siap.': 'Wait until all racers are ready.',
    'Menunggu host memulai balapan.': 'Waiting for the host to start the race.',
    'Tekan Siap saat kamu siap terbang.': 'Press Ready when you are ready to fly.',
    'Disalin!': 'Copied!',
    'Salin kode yang disorot dan kirim ke teman.': 'Copy the highlighted room code and send it to friends.',
    'Gagal menyiapkan lintasan. Periksa dukungan WebGL 2 di browser ini.':
      'Unable to prepare track. Check WebGL 2 support.',
    Keluar: 'Left',
    'Cari Lawan Lagi': 'Find another race',
    'Waktu habis': 'Time is up',
    'Menyiapkan lintasan…': 'Preparing track…',
    'Jika kamu keluar, ruang ditutup untuk semua pemain. Balapan terus berjalan.':
      'Leaving closes the room for everyone. The race is still running.',
    'Balapan tetap berjalan. Jika keluar, kamu tidak bisa ikut lagi sampai balapan berikutnya.':
      'The race is still running. If you leave, you cannot rejoin until the next race.',
    'Ada undangan balap. Isi nama lalu tekan Gabung.':
      'You have a race invite. Enter your name and select Join.',
    'Browser ini belum mendukung WebRTC. Coba Chrome, Safari, atau Firefox.':
      'This browser lacks WebRTC. Try Chrome, Safari or Firefox.',
    'Koneksi ke pembuat ruang terputus. Coba gabung lagi.': 'Lost connection to the host. Try joining again.',
    'Ruang tidak ditemukan. Periksa kode dan pastikan ruang masih terbuka.':
      'Room not found. Check the code and make sure the room is open.',
    'Kode sedang digunakan. Coba buat ruang lagi.': 'Room code in use. Try creating a new room.',
    'Tidak dapat terhubung ke PeerJS. Periksa koneksi internet dan coba lagi.':
      'Cannot connect to PeerJS. Check your internet connection and try again.',
    'Koneksi ruang terputus.': 'Disconnected from room.',
    'Pembuat ruang telah keluar.': 'The host left the room.',
    'Pencarian terhenti. Periksa koneksi internet dan coba lagi.':
      'Search timed out. Check your connection and try again.',
    'Koneksi gagal. Cek kode atau coba jaringan lain.':
      'Connection failed. Check the code or try another network.',
    'Waktu menyiapkan balapan habis. Gabung kembali.': 'Race setup timed out. Please rejoin.',
    'Hasil balapan tidak diterima dari pembuat ruang.': 'No results received from the host.',
    'Balapan sudah dimulai. Tunggu hingga selesai.': 'Race in progress. Wait until it ends.',
    'Ruang sudah penuh.': 'Room full.',
    'Kamu tidak terdaftar di ruang ini.': 'You are not in this room.',
  };
  Object.assign(english, {
    'Mau dipanggil siapa?': 'What should we call you?',
    'Nama dan waktu terbaikmu akan terlihat di peringkat global.':
      'Your nickname and best time will appear on the global leaderboard.',
    'Nama panggilan': 'Nickname',
    'Pakai nama ini': 'Use this name',
    Peringkat: 'Rankings',
    'Peringkat mingguan': 'Weekly rankings',
  });
  let lang = 'id';
  const t = (value) => (lang === 'en' && Object.hasOwn(english, value) ? english[value] : value);
  const both = (id, en) => (lang === 'en' ? en : id);
  const nodes = [],
    attributes = [];
  const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode,
      key = node.data.trim();
    if (Object.hasOwn(english, key)) nodes.push({ node, key, raw: node.data });
  }
  for (const attr of ['aria-label', 'placeholder']) {
    for (const el of document.querySelectorAll('[' + attr + ']'))
      attributes.push({ el, attr, key: el.getAttribute(attr) });
  }
  function language(locale) {
    lang = locale === 'en' ? 'en' : 'id';
    document.documentElement.lang = lang;
    for (const { node, key, raw } of nodes) node.data = raw.replace(key, t(key));
    for (const { el, attr, key } of attributes) el.setAttribute(attr, t(key));
  }
  Object.assign(window.SkyRush, { language, t, both });
})();
