# Late Sunday

Late Sunday di-host secara lokal di route `/late-sunday/`, termasuk build JavaScript, CSS, model 3D, tekstur, gambar loading, dan musik. Paket statis ini disalin dari build game di tautan sumber, lalu jalurnya dipertahankan relatif agar berfungsi di GitHub Pages.

Sumber build: https://strada-passo-sera.lexn8.chatgpt.site/
Pratinjau kartu: `assets/late-sunday-cover.webp`, diambil dari gambar Open Graph sumber dan dikompres ke WebP.

Kontrol: W untuk akselerasi, A/D untuk setir, S untuk rem, C untuk mengganti kamera, dan Esc untuk membuka menu. Link kembali ke daftar game hanya muncul saat mendapat fokus keyboard.

Lisensi Three.js dan QR Code Generator tercantum di komentar HTML sumber.
Renderer pada perangkat sentuh merender scene ke target render utama lalu menyalinnya langsung ke canvas, melewati post-processing multipass yang memicu artefak pada sebagian GPU mobile. Detail aset, tekstur, pencahayaan, dan refleksi scene tetap aktif.
