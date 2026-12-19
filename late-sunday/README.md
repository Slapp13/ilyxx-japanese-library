# Late Sunday

Late Sunday di-host secara lokal di route `/late-sunday/`, termasuk build JavaScript, CSS, model 3D, tekstur, gambar loading, dan musik. Paket statis ini disalin dari build game di tautan sumber, lalu jalurnya dipertahankan relatif agar berfungsi di GitHub Pages.

Sumber build: https://strada-passo-sera.lexn8.chatgpt.site/
Pratinjau kartu: `assets/late-sunday-cover.webp`, diambil dari gambar Open Graph sumber dan dikompres ke WebP.

Kontrol: W untuk akselerasi, A/D untuk setir, S untuk rem, C untuk mengganti kamera, dan Esc untuk membuka menu. Link kembali ke daftar game hanya muncul saat mendapat fokus keyboard.

Lisensi Three.js dan QR Code Generator tercantum di komentar HTML sumber.
Shader ban memilih komponen roda secara eksplisit karena indeks dinamis pada vektor uniform menyebabkan artefak pada Adreno 618.

## Grafis HP

Indikator FPS aktif secara default mulai versi 10. Matikan lewat **Show FPS** di pengaturan. Angka diperbarui selama berkendara.

- Di HP, pilih Auto atau Low dan batas 60 FPS untuk memakai penjadwalan adaptif. Game mulai di 30 FPS, naik ke 60 FPS jika GPU punya cukup waktu, dan kembali ke 30 FPS saat antrean GPU memanjang. Batas 30 FPS tetap di 30, sedangkan Display mengikuti jadwal browser. Pada pemuatan pertama versi 10, mode Auto di layar sentuh yang tersimpan dengan batas lama 30 FPS beralih ke 60 FPS. Pengaturan berikutnya tetap disimpan.
- Ukuran gambar utama saat bermain minimal 75% dari lebar dan tinggi area game dalam piksel perangkat. Batas ini juga berlaku saat resolusi dinamis aktif. Tekstur bayangan dan pantulan dihitung terpisah.
- Saat berkendara, Auto dan Low merender langsung ke layar. Shader menyederhanakan pencahayaan vegetasi, cat, dan interior di balik kaca. Pantulan genangan memakai dua gambar dengan proyeksi masing-masing. Pantulan mobil memperbarui sisi cubemap secara bergantian dan membaurkan gambar lama dan baru.
- Untuk menguji, buka `/late-sunday/?diagnostics` di Chrome Android, pilih Auto dan 60 FPS, lalu berkendara dari Lago di Sera menuju Bosco Verde. Periksa genangan, kaca, dan roda ketika berakselerasi, berbelok, dan berganti kamera. Bandingkan perubahan `game.frame` per detik selama berkendara dan ukur jeda antar-panggilan `game.draw` dengan `performance.now()`. Perhatikan persentil ke-95 serta jeda terlama. `app.phoneClock.rate` menunjukkan target, sedangkan indikator FPS menghitung rata-rata laju render aktual. Saat diam, game sengaja melewatkan frame yang tidak berubah.
