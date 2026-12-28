# ilyxx.dev

[![ilyxx.dev — Perpustakaan Digital Bahasa Jepang](assets/images/og-banner.png)](https://ilyxx.dev/)

**Belajar bahasa Jepang, bertanya, dan menemukan hal baru.**

ilyxx.dev adalah perpustakaan digital bahasa Jepang berbahasa Indonesia yang dilengkapi dengan Ily Sensei, asisten AI serbaguna. Dibuat untuk memudahkan belajar mandiri, mengembangkan ide, dan memahami hal-hal baru dalam satu tempat.

[![Website](https://img.shields.io/badge/Website-ilyxx.dev-22C55E?style=flat-square)](https://ilyxx.dev/)
[![JLPT](https://img.shields.io/badge/Library-JLPT%20N5--N3-15803D?style=flat-square)](https://ilyxx.dev/#library)
[![Ily Sensei](https://img.shields.io/badge/AI-Ily%20Sensei-22C55E?style=flat-square)](https://ilyxx.dev/ily-sensei/)

## Ily Sensei AI

[![Ily Sensei — Curiosity has no limits.](assets/images/ily-sensei-og.png)](https://ilyxx.dev/ily-sensei/)

*Curiosity has no limits.*

Asisten AI untuk belajar, menulis, pemrograman, matematika, analisis gambar, dan berbagai pertanyaan sehari-hari. Didukung oleh model Google Gemma melalui Cloudflare Workers AI.

- **Instant & Thinking:** pilihan respons cepat atau penalaran lebih mendalam.
- **Humanizer:** gaya bahasa natural dengan instruksi untuk mengurangi AI slop.
- **Web Search:** pencarian informasi terkini melalui LangSearch, dengan rujukan sumber jika tersedia.
- **Coding & Matematika:** bantuan menulis kode, debugging, dan memahami soal.
- **Analisis Gambar:** mendukung lampiran hingga 10 gambar per pesan, bergantung pada ukuran dan dukungan model.
- **Bahasa Jepang:** bantuan bunpou, kanji, kosakata, sakubun, kaiwa, dan JLPT N5 sampai N1.
- **Pengalaman Chat:** streaming respons, Markdown, rumus matematika, riwayat lokal, dan asisten pop-up di halaman belajar.

**[Mulai percakapan dengan Ily Sensei →](https://ilyxx.dev/ily-sensei/)**

## English Sidequest

Game belajar bahasa Inggris. Jawaban pemain menjadi jembatan kereta 3D, dan setiap kata yang dikuasai menghidupkan satu benda di planet. Pre-A1 sampai C2: 7 level, 84 unit, 504 pelajaran, 1.176 kosakata, 840 kalimat, 672 soal tata bahasa, 84 bacaan, dan 14 cerita interaktif. **[Mulai belajar →](https://ilyxx.dev/english/)**

- Materi ada di `english/data/*.txt` dan bisa disunting langsung sebagai teks.
- Setelah mengubah materi, jalankan `node english/tools/check-content.mjs` dan `node english/tools/check-exercises.mjs`.
- Naikkan `VERSION` di `english/sw.js` setiap kali isi folder `english/` berubah.
- Dunia 3D memakai mesin WebGL2 sendiri di `english/js/world/`, tanpa pustaka luar. Perangkat tanpa WebGL2 otomatis memakai tampilan daftar.
- HP memakai dunia 3D versi ringan dari `english/data/dunia-ringan.bin`. Setelah mengubah model atau bentuk planet, jalankan `node english/tools/bake-models.mjs`.
- Layar loading 2D (kereta dan rubah) digambar oleh `english/tools/bake-loading.py`, yang menulis `english/boot.css` dan bagian `#boot` di `english/index.html`. Ubah gambarnya di skrip itu.
- Font (Lilita One dan Nunito, lisensi OFL) ada di `english/fonts/`. Sumber dan lisensi suara ada di `english/audio/CREDITS.md`.
- Tampilan lama bergaya papan stasiun tersimpan di branch `ui-papan-stasiun` (tag `ui-papan-stasiun-v6`).
- Model, maskot, ikon, musik, dan efek suara semuanya dibuat dengan kode (`models.mjs`, `art.mjs`, `music.mjs`, `audio.mjs`).
- Progres disimpan di `localStorage`. Pengenalan suara memakai layanan bawaan browser.

## Japanese Library

| Materi | Isi | Akses |
| --- | --- | --- |
| Michi N5 dan N4 | Huruf kana, 2.090 kosakata, 270 pola tata bahasa, 337 kanji, percakapan, bacaan, latihan, dan tes dalam 50 bab. | [Buka materi](https://ilyxx.dev/michi/) |
| Nihongo no Mori N3 | 2.164 kosakata, 110 pola tata bahasa, latihan membaca, menyimak, dan 2 simulasi JLPT. | [Buka materi](https://ilyxx.dev/nihongo-no-mori/) |
| N3 Tango 2000 | 1.393 kosakata utama, 501 kata terkait, 12 bab, dan 60 bagian tematik. | [Buka materi](https://ilyxx.dev/n3-tango/) |
| Yomify | Web app membaca bahasa Jepang: cerita dengan furigana, YouTube subtitle sync & shadowing, flashcard SRS, kanji stroke, kamus, dan import/export lokal (100% gratis). | [Buka Yomify](https://ilyxx.dev/yomify/) |

### Menyunting Michi

- Materi ada di `michi/materi/*.txt`. Setelah mengubahnya, jalankan `node michi/tools/build.mjs`, yang memeriksa materi lalu menulis `michi/data/`.
- `michi/materi/tanda.txt` menandai bagian tata bahasa yang digarisbawahi di tiap contoh kalimat. Contoh baru harus ikut ditandai.
- `node michi/tools/coba-soal.mjs` membuat semua soal dan memeriksa jawabannya.
- Progres disimpan di `localStorage` dengan kunci `ilyxx.michi.v1`. Suara memakai layanan bawaan browser.

### Fitur Belajar

- Penjelasan dan terjemahan dalam bahasa Indonesia.
- Furigana yang dapat ditampilkan atau disembunyikan.
- Flashcard, kuis, mode lembar merah, dan pelafalan audio.
- Pencatatan progres kosakata di browser.
- Tema Light, Dark, dan Paper.
- Akses gratis tanpa iklan.

## Teknologi

| Komponen | Teknologi |
| --- | --- |
| Frontend | HTML, CSS, JavaScript |
| Hosting | GitHub Pages |
| Backend AI | Cloudflare Workers & Workers AI |
| Model AI | Google Gemma |
| Pencarian web | LangSearch |
| Keamanan | Cloudflare Turnstile & rate limiting |
| Penyimpanan lokal | localStorage & IndexedDB |
| Rumus matematika | KaTeX |

## Privasi & Batasan

Riwayat chat dan lampiran lokal disimpan di browser. Saat menggunakan AI, pesan, lampiran yang dipilih, dan konteks yang diperlukan diproses melalui backend serta layanan AI. Jika pencarian web digunakan, kueri yang relevan dapat dikirim ke penyedia pencarian. Ily Sensei dapat melakukan kesalahan dan penggunaan AI bergantung pada kuota layanan.

## Kredit

Dikembangkan oleh **Ily** ([Slapp13](https://github.com/Slapp13)).

Materi pembelajaran merujuk pada Nihongo no Mori JLPT N3 dan Hajimete no Nihongo Nouryoku Shiken N3 Tango 2000. Urutan bab dan cakupan kosakata Michi merujuk pada Minna no Nihongo Shokyu I dan II; penjelasan, contoh kalimat, percakapan, bacaan, dan soalnya ditulis sendiri. Hak cipta materi asli tetap milik masing-masing pemegang hak. Proyek ini merupakan proyek independen, bukan situs resmi penerbit atau penyelenggara JLPT.

Untuk saran, laporan bug, atau masukan, silakan buka [GitHub Issues](https://github.com/Slapp13/ilyxx-japanese-library/issues).

---

**[ilyxx.dev](https://ilyxx.dev/)** · *Curiosity has no limits.*
