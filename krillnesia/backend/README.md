# Krillnesia Online backend

Cloudflare Worker API untuk Krillnesia Online. Frontend disajikan melalui GitHub Pages; Worker menangani API pada `/api/krillnesia/*`, sesi guest, room, dan WebSocket.

## Identitas Ilyxx

Ilyxx ID pada website adalah profil lokal browser berbasis nama tampilan. Tidak memakai Google, email, atau password. Worker membuat guest player dan sesi acak dengan cookie HttpOnly/Secure/SameSite serta token CSRF. Profil lokal tidak dapat dipulihkan otomatis di perangkat lain atau setelah data browser dihapus. Username unik tetap opsional untuk fitur pertemanan.

## Mode permainan

- **Pesta Ikan Buntal:** mode lama, giliran berpindah, jawaban unik per ronde.
- **Duel Online 1v1:** dua pemain mendapat tujuh pertanyaan dan timer yang sama; jawaban dan skor disimpan secara independen. Jawaban pemain pertama tidak mengunci jawaban pemain kedua.

## Setup

1. Salin `wrangler.template.jsonc` menjadi `wrangler.jsonc`.
2. Jalankan `npm install`.
3. Buat D1 bernama `krillnesia-online` melalui `npx wrangler d1 create krillnesia-online`.
4. Masukkan `database_id` hasil perintah tersebut ke `wrangler.jsonc`.
5. Jalankan `npm test` dan `npm run db:local`.
6. Jalankan `npm run dev`.

## Deploy

1. Pastikan zone Cloudflare `ilyxx.dev` terhubung ke akun yang sama.
2. Pastikan route `ilyxx.dev/api/krillnesia/*` tersedia.
3. Jalankan `npm run db:remote` setelah memeriksa database dan backup.
4. Jalankan `npm run deploy`.
5. Pastikan GitHub Pages mempublikasikan folder website utama.

Jangan commit `wrangler.jsonc`, `.dev.vars`, token, atau kredensial. File template berisi placeholder D1 ID dan tidak dapat dideploy sebelum dikonfigurasi.

## Bank soal

Worker mengimpor `../bank-active.mjs` dan `../rules.mjs` dari proyek Krillnesia produksi, sehingga memakai bank soal aktif produksi, bukan fixture kandidat.
