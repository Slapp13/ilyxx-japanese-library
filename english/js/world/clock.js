// Jam gambar. Beberapa HP membatasi halaman ke 60 giliran per detik walau layarnya 120 Hz, tetapi worker tetap mengikuti layar.
onmessage = ({ data }) => requestAnimationFrame((time) => postMessage([data, time]));
