export const LEVELS = [
  { id: "Pre-A1", name: "Mulai dari nol", description: "Salam, angka, dan benda sehari-hari." },
  { id: "A1", name: "Dasar", description: "Cari ruangan, pesan makanan, dan ceritakan rutinitas." },
  { id: "A2", name: "Dasar lanjutan", description: "Minta bantuan, beri arah, dan buat rencana." },
];

export const SKILLS = {
  vocabulary: "Kosakata", grammar: "Tata bahasa", reading: "Membaca",
  listening: "Menyimak", speaking: "Berbicara", writing: "Menulis",
};

export const GAME_NAMES = {
  match: "Word Match", build: "Sentence Builder", listen: "Listen & Choose",
  dialogue: "Dialogue Adventure", sprint: "Word Sprint", boss: "Boss Battle",
};

const words = (entries) => entries.split("|").map((entry) => entry.split("~"));
const build = (answer, hint, feedback) => ({
  type: "build", skill: "grammar", prompt: "Susun kalimat untuk " + hint + ".",
  answer, tokens: answer.split(" "), feedback,
});
const listen = (audio, line, prompt, answer, ...options) => ({
  type: "listen", skill: "listening", audio, line, prompt, answer, options: [answer, ...options],
  feedback: "Dengarkan bagian ini: " + line,
});
const dialogue = (line, prompt, entries, feedback) => ({
  type: "dialogue", skill: "reading", line, prompt, answer: entries[0][0],
  options: entries.map(([option]) => option), reactions: Object.fromEntries(entries),
  feedback,
});
const sprint = (prompt, answer, ...alternatives) => ({
  type: "sprint", skill: "vocabulary", prompt, answer, alternatives,
  feedback: "Frasa latihannya adalah “" + answer + "”.",
});
const write = (prompt, answer, ...alternatives) => ({
  type: "write", skill: "writing", prompt, answer, alternatives,
  feedback: "Salah satu jawaban yang sesuai adalah “" + answer + "”.",
});

function quest(id, level, unit, title, story, goal, note, vocabulary, activities, production, bossOf) {
  const phrases = words(vocabulary).map(([text, meaning], index) => ({
    text, meaning, audio: id + "-word-" + (index + 1),
  }));
  return {
    id, level, unit, title, story, goal, note, phrases, bossOf,
    activities: [
      { type: "match", skill: "vocabulary", prompt: "Pasangkan frasa dengan artinya.", pairs: phrases },
      ...activities,
      production,
    ],
  };
}

export const QUESTS = [
  quest("hello", "Pre-A1", "Salam dan nama", "Say hello",
    "Seorang teman baru menyapamu. Balas dengan salam dan perkenalkan dirimu sebagai Ari.",
    "Saya bisa menyapa dan menyebut nama.", "Pakai “I'm” untuk mengatakan “Saya” saat memperkenalkan diri.",
    "Hello~Halo|My name is…~Nama saya…|Nice to meet you~Senang berkenalan",
    [
      build("My name is Ari.", "memperkenalkan Ari", "Letakkan nama setelah “My name is”."),
      dialogue("Hi! I'm Maya.", "Bagaimana cara membalas?",
        [["Hello! I'm Ari.", "Maya: Nice to meet you, Ari!"], ["Good night.", "Maya baru datang. Sapa dia terlebih dahulu."], ["My bag is blue.", "Kalimat itu tentang tas. Maya sedang memperkenalkan diri."]],
        "Sapaan diikuti nama cocok untuk perkenalan."),
    ], write("Ketik “Nama saya Ari” dalam bahasa Inggris.", "My name is Ari.", "I'm Ari.", "I am Ari.")),
  quest("meet-a-friend", "Pre-A1", "Salam dan nama", "Meet a friend",
    "Kamu dikenalkan kepada Nina. Dengarkan namanya dan pilih sapaan yang cocok.",
    "Saya bisa menyapa teman yang baru ditemui.", "“Good morning” dipakai di pagi hari.",
    "Good morning~Selamat pagi|See you~Sampai jumpa|Thank you~Terima kasih",
    [
      listen("name-nina", "Good morning. My name is Nina.", "Siapa yang memperkenalkan diri?", "Nina", "Maya", "Ari"),
      sprint("Ketik “Selamat pagi”.", "Good morning", "Morning"),
      build("Nice to meet you.", "membalas perkenalan", "Gunakan “Nice to meet you” saat baru berkenalan."),
    ], write("Katakan “Senang berkenalan denganmu”.", "Nice to meet you.", "It's nice to meet you."), "hello"),
  quest("numbers", "Pre-A1", "Angka dan bunyi", "Count with me",
    "Seorang teman ingin tahu jumlah pensil yang kamu bawa. Dengarkan dan sebutkan angkanya.",
    "Saya bisa mengenali angka satu sampai tiga.", "Pada frasa “two books”, angka mendahului kata benda.",
    "One~Satu|Two~Dua|Three~Tiga",
    [
      listen("three-pencils", "I have three pencils.", "Ada berapa pensil?", "Tiga", "Satu", "Dua"),
      build("I have two pencils.", "menyebutkan dua pensil", "“Two” menunjukkan jumlah pensil."),
    ], write("Ketik angka 3 dalam bentuk kata bahasa Inggris.", "Three")),
  quest("phone-number", "Pre-A1", "Angka dan bunyi", "Check the number",
    "Periksa nomor kelas yang terdengar di lorong dan sampaikan angka yang kamu dengar.",
    "Saya bisa menyampaikan angka sederhana.", "Saat mendikte kode, angka sering dibaca satu per satu.",
    "Four~Empat|Five~Lima|Room number~Nomor ruangan",
    [
      listen("room-four", "This is room four.", "Nomor ruangannya berapa?", "Empat", "Satu", "Lima"),
      sprint("Ketik angka 5 dengan huruf.", "Five"),
      build("This is room four.", "menunjukkan ruang empat", "Nama tempat muncul setelah “This is”."),
    ], write("Lengkapi “This is room ___” untuk ruangan nomor lima.", "This is room five."), "numbers"),
  quest("my-bag", "Pre-A1", "Benda sehari-hari", "What is in the bag?",
    "Di meja kelas ada benda-benda yang tertukar. Sebutkan benda yang menjadi milikmu.",
    "Saya bisa menyebut benda di kelas.", "“This is” dipakai saat menunjuk satu benda yang dekat.",
    "A book~Sebuah buku|A pen~Sebuah pena|A bag~Sebuah tas",
    [
      build("This is my bag.", "menunjukkan tasmu", "“My” berarti “milik saya”."),
      dialogue("Is this your pen?", "Kamu mengenali penanya. Apa jawaban yang cocok?",
        [["Yes, it is.", "Teman: Here you go."], ["See you.", "Teman masih menunggu jawaban tentang pena."], ["I am a pen.", "“I am” mengenalkan dirimu. Pertanyaannya tentang pena."]],
        "Gunakan “Yes, it is” untuk membenarkan pertanyaan “Is this…?”."),
    ], write("Tunjukkan sebuah buku dengan kalimat “Ini sebuah buku”.", "This is a book.", "It's a book.", "It is a book.")),
  quest("follow-directions", "Pre-A1", "Benda sehari-hari", "Follow the instruction",
    "Pengajar memberikan instruksi sederhana sebelum kelas dimulai. Temukan benda yang dimaksud.",
    "Saya bisa mengikuti instruksi kelas sederhana.", "Instruksi dasar bisa langsung dimulai dengan kata kerja.",
    "Open the book~Buka bukunya|Sit down~Duduk|Listen~Dengarkan",
    [
      listen("open-book", "Open the book, please.", "Apa yang diminta?", "Buka buku", "Tutup tas", "Ambil pena"),
      sprint("Ketik “Duduk”.", "Sit down"),
      build("Open your book, please.", "meminta seseorang membuka bukunya", "“Please” membuat instruksi lebih sopan."),
    ], write("Minta teman untuk membuka buku dengan sopan.", "Open the book, please.", "Please open the book.", "Please open your book.", "Open your book, please."), "my-bag"),

  quest("first-day", "A1", "Hari pertama di kampus", "First Day at Campus",
    "Kamu mahasiswa baru. Cari Ruang 204 dan minta bantuan orang yang ditemui di lorong.",
    "Saya bisa menanyakan letak ruangan.", "“Where is Room 204?” dapat ditanya langsung. Setelah “Do you know”, susun “where Room 204 is”.",
    "I'm looking for…~Saya sedang mencari…|Upstairs~Di lantai atas|Next to~Di sebelah",
    [
      dialogue("Hey! Are you looking for something?", "Temukan Ruang 204 dengan menanggapi NPC.",
        [["Yes, I'm looking for Room 204.", "NPC: Sure, it's upstairs, next to the library."], ["No, I'm going home.", "Kalimat ini tepat secara tata bahasa, tetapi NPC belum tahu kamu sedang mencari ruangan."], ["I don't know where is it.", "Coba “I don't know where it is”, lalu sebutkan nomor ruangan yang dimaksud."]],
        "“I'm looking for” menjelaskan apa yang sedang dicari."),
      listen("campus-room", "Room two oh four is upstairs, next to the library.", "Apa petunjuk lokasinya?", "Di lantai atas, sebelah perpustakaan", "Di luar gedung, dekat kantin", "Di lantai bawah, sebelah pintu"),
      build("Where is Room 204?", "menanyakan letak Ruang 204", "Susunan pertanyaan langsung diawali “Where is”."),
    ], write("Tanyakan dengan sopan di mana Ruang 204.", "Where is Room 204?", "Excuse me, where is Room 204?", "Could you tell me where Room 204 is?", "Do you know where Room 204 is?", "Can you tell me where Room 204 is?")),
  quest("find-the-library", "A1", "Hari pertama di kampus", "Find the library",
    "Ruang kelas sudah ditemukan. Sekarang cari perpustakaan untuk mengambil kartu anggota.",
    "Saya bisa mencari fasilitas di kampus.", "“Across from” menunjukkan posisi tepat di seberang.",
    "Library~Perpustakaan|Across from~Di seberang|Excuse me~Permisi",
    [
      listen("library-location", "The library is across from the cafeteria.", "Di mana perpustakaannya?", "Di seberang kantin", "Di dalam kantin", "Di sebelah tangga"),
      build("Where is the library?", "menanyakan letak perpustakaan", "Gunakan “the library” saat merujuk perpustakaan yang dimaksud."),
      sprint("Ketik frasa sopan untuk meminta perhatian seseorang.", "Excuse me", "Pardon me"),
    ], write("Tanyakan kepada staf lokasi perpustakaan.", "Excuse me, where is the library?", "Where is the library?", "Can you tell me where the library is?", "Could you tell me where the library is?"), "first-day"),
  quest("lunch-order", "A1", "Pesan makanan", "Order lunch",
    "Kamu berhenti di kantin. Pesan satu mangkuk sup dan dengarkan berapa harganya.",
    "Saya bisa memesan makanan.", "“I'd like” adalah pembuka yang sopan untuk menyebut pesanan.",
    "I'd like…~Saya ingin…|Soup~Sup|The bill~Tagihan",
    [
      dialogue("Hello! What can I get you?", "Pesan sup dengan sopan.",
        [["I'd like some soup, please.", "Kasir: Sure! One soup."], ["I get you soup.", "Kamu sedang meminta sup, jadi awali dengan “I'd like…”. "], ["Where is Room 204?", "Ini kantin. Sampaikan pesananmu."]],
        "“Some soup” bisa digunakan tanpa menyebut ukuran porsi."),
      listen("soup-price", "The soup is five dollars.", "Berapa harganya?", "Lima dolar", "Empat dolar", "Delapan dolar"),
    ], write("Ketik pesanan sup yang sopan.", "I'd like some soup, please.", "I would like some soup, please.", "Can I have some soup, please?", "Could I have some soup, please?", "I'd like soup, please.")),
  quest("cafe-pickup", "A1", "Pesan makanan", "Coffee to go",
    "Pesan teh dan jelaskan bahwa minumannya akan dibawa pulang.",
    "Saya bisa menjelaskan pesanan untuk dibawa pulang.", "“To go” berarti dibawa pulang. “For here” berarti dinikmati di tempat.",
    "To go~Dibawa pulang|Tea~Teh|For here~Dinikmati di tempat",
    [
      listen("for-here", "Would you like it for here or to go?", "Apa yang ditanyakan?", "Di sini atau dibawa pulang", "Manis atau tawar", "Panas atau dingin"),
      build("I'd like a tea to go.", "memesan teh untuk dibawa pulang", "Taruh “to go” setelah minumannya."),
      sprint("Ketik frasa Inggris untuk “dibawa pulang”.", "To go", "Takeaway", "Take away"),
    ], write("Pesan satu teh untuk dibawa pulang.", "I'd like a tea to go, please.", "I'd like a tea to go.", "I would like a tea to go, please.", "Can I have a tea to go, please?", "A tea to go, please."), "lunch-order"),
  quest("daily-routine", "A1", "Jadwal dan rutinitas", "Start your day",
    "Temanmu mau belajar bersama. Ceritakan jam bangun dan kebiasaan pagimu.",
    "Saya bisa menjelaskan rutinitas harian.", "Pakai “at” sebelum waktu, misalnya “at seven”.",
    "Wake up~Bangun tidur|Every day~Setiap hari|Go to class~Pergi ke kelas",
    [
      listen("wake-up", "I wake up at seven every day.", "Kapan pembicara bangun?", "Jam tujuh", "Jam enam", "Jam delapan"),
      build("I go to class every day.", "menjelaskan kebiasaan pergi ke kelas", "“Every day” dapat diletakkan di akhir kalimat."),
    ], write("Ceritakan bahwa kamu bangun jam tujuh.", "I wake up at seven.", "I wake up at 7.", "I wake up at seven every day.", "I wake up at seven o'clock.")),
  quest("study-meetup", "A1", "Jadwal dan rutinitas", "Plan a study meetup",
    "Tentukan jam belajar bersama. Cocokkan waktu yang didengar dan sampaikan usulmu.",
    "Saya bisa mengajak bertemu pada jam tertentu.", "“Let's” diikuti kata kerja dasar saat mengajak.",
    "Let's meet~Ayo bertemu|After class~Setelah kelas|At three~Pukul tiga",
    [
      listen("meet-three", "Let's meet after class at three.", "Jam berapa mereka akan bertemu?", "Jam tiga", "Jam dua", "Jam empat"),
      build("Let's meet after class.", "mengajak bertemu setelah kelas", "Setelah “Let's” langsung gunakan “meet”."),
      sprint("Ketik frasa “Setelah kelas”.", "After class"),
    ], write("Ajak seorang teman bertemu jam tiga.", "Let's meet at three.", "Let's meet at 3.", "Can we meet at three?", "How about meeting at three?"), "daily-routine"),

  quest("return-item", "A2", "Belanja dan layanan", "Exchange a shirt",
    "Kaos yang kamu beli terlalu kecil. Jelaskan masalahnya kepada petugas dan minta ukuran lain.",
    "Saya bisa meminta tukar barang sederhana.", "“I'd like to exchange…” menyebutkan tindakan yang kamu inginkan secara sopan.",
    "Exchange~Menukar|A larger size~Ukuran lebih besar|Receipt~Bukti pembelian",
    [
      dialogue("How can I help you today?", "Minta tukar ukuran baju yang kekecilan.",
        [["Can I exchange this shirt for a larger size?", "Petugas: Of course. Do you have your receipt?"], ["I'd like a smaller size.", "Ukuran awal sudah kekecilan. Kamu memerlukan yang lebih besar."], ["This shirt is receipts.", "“Receipt” berarti bukti pembelian. Jelaskan permintaan tukarmu."]],
        "“Exchange this for…” menyebut benda lama dan penggantinya."),
      build("I'd like to exchange this shirt.", "menyampaikan bahwa kamu ingin menukar kaos", "Gunakan bentuk “would like to” sebelum aksi."),
    ], write("Minta menukar kaos dengan ukuran lebih besar.", "Can I exchange this shirt for a larger size?", "Could I exchange this shirt for a larger size?", "I'd like to exchange this shirt for a larger size.", "I would like to exchange this shirt for a larger size.")),
  quest("wrong-order", "A2", "Belanja dan layanan", "Fix an order",
    "Pesananmu tertukar. Jelaskan apa yang kamu pesan dan minta bantuan.",
    "Saya bisa menjelaskan masalah pesanan.", "“I ordered” menggambarkan kejadian yang sudah selesai.",
    "Wrong order~Pesanan yang keliru|I ordered…~Saya tadi memesan…|Instead~Sebagai gantinya",
    [
      listen("wrong-drink", "I ordered tea, but this is coffee.", "Minuman apa yang awalnya dipesan?", "Teh", "Kopi", "Air"),
      build("I ordered tea instead of coffee.", "menjelaskan bahwa pilihanmu tadi adalah teh", "“Instead of” memperbandingkan dua pilihan."),
      sprint("Ketik “pesanan yang keliru”.", "Wrong order", "The wrong order"),
    ], write("Jelaskan bahwa kamu memesan teh, tetapi mendapat kopi.", "I ordered tea, but I got coffee.", "I ordered tea but this is coffee.", "I ordered tea, but I received coffee.", "I asked for tea, but I got coffee."), "return-item"),
  quest("station-route", "A2", "Arah dan transportasi", "Guide a visitor",
    "Seorang pengunjung bertanya letak stasiun. Berikan dua langkah petunjuk yang mudah diikuti.",
    "Saya bisa memberi petunjuk arah singkat.", "“Then” membantu pendengar mengikuti urutan tindakan.",
    "Go straight~Jalan lurus|Turn left~Belok kiri|At the junction~Di pertigaan atau perempatan",
    [
      listen("go-left", "Go straight, then turn left at the junction.", "Apa yang dilakukan setelah jalan lurus?", "Belok kiri", "Belok kanan", "Berhenti di stasiun"),
      build("Turn left at the junction.", "memberi arahan untuk belok kiri", "“At” menunjuk lokasi belokan."),
    ], write("Katakan “Jalan lurus, lalu belok kiri”.", "Go straight, then turn left.", "Go straight and then turn left.", "Go straight and turn left.")),
  quest("last-bus", "A2", "Arah dan transportasi", "Catch the last bus",
    "Baca informasi keberangkatan terakhir dan minta petugas menunjukkan halte yang benar.",
    "Saya bisa meminta informasi transportasi.", "“Which stop” cocok saat memilih satu halte dari beberapa pilihan.",
    "Last bus~Bus terakhir|Bus stop~Halte bus|Leaves at~Berangkat pukul",
    [
      listen("bus-last", "The last bus leaves at nine fifteen from stop three.", "Bus berangkat pukul berapa?", "9.15", "9.50", "8.15"),
      dialogue("The station has five bus stops.", "Tanyakan halte untuk bus terakhir.",
        [["Which stop does the last bus leave from?", "Petugas: Stop three."], ["What did the bus eat?", "Tanyakan halte, bukan kegiatan bus."], ["Where is tomorrow?", "Gunakan “Which stop” untuk membatasi pertanyaanmu."]],
        "Untuk subjek tunggal, gunakan “does” dan bentuk dasar “leave”."),
      sprint("Ketik frasa bahasa Inggris untuk “halte bus”.", "Bus stop", "A bus stop"),
    ], write("Tanyakan jam berangkat bus terakhir.", "What time does the last bus leave?", "When does the last bus leave?", "Could you tell me when the last bus leaves?"), "station-route"),
  quest("yesterday", "A2", "Pengalaman dan rencana", "Tell a short story",
    "Teman menanyakan kegiatan kemarin. Ceritakan satu kegiatan yang sudah selesai.",
    "Saya bisa menceritakan kegiatan kemarin.", "Bentuk lampau “go” adalah “went”. Bentuk lampau “play” adalah “played”.",
    "Yesterday~Kemarin|Went~Pergi pada waktu lampau|Played~Bermain pada waktu lampau",
    [
      listen("played-yesterday", "I went home and played a game yesterday.", "Apa yang ia lakukan setelah pulang?", "Bermain gim", "Pergi ke kampus", "Memesan sup"),
      build("I played a game yesterday.", "menyampaikan kegiatan lampau", "“Yesterday” menandai waktu lampau."),
    ], write("Katakan bahwa kamu pergi ke kampus kemarin.", "I went to campus yesterday.", "Yesterday I went to campus.")),
  quest("game-plan", "A2", "Pengalaman dan rencana", "Make a team plan",
    "Teman mengajak main malam ini. Bicarakan rencana dan cek apakah waktu yang diusulkan cocok.",
    "Saya bisa mengusulkan rencana dan menanggapi waktu.", "“Going to” bisa dipakai untuk rencana. “How about” membuka usul baru.",
    "Tonight~Malam ini|Team~Tim|How about…?~Bagaimana kalau…?",
    [
      listen("team-eight", "We're going to play at eight tonight. Does that work for you?", "Waktu mana yang diusulkan?", "Pukul delapan malam ini", "Pukul delapan besok", "Pukul tujuh malam ini"),
      build("We're going to play tonight.", "menyampaikan rencana bermain", "Gunakan bentuk dasar “play” setelah “going to”."),
      sprint("Ketik frasa bahasa Inggris untuk “malam ini”.", "Tonight", "This evening"),
    ], write("Usulkan main jam delapan malam ini.", "How about playing at eight tonight?", "Let's play at eight tonight.", "Can we play at eight tonight?", "Shall we play at eight tonight?", "How about playing at 8 tonight?"), "yesterday"),
];

export const PLACEMENT = {
  vocabulary: {
    "Pre-A1": [
      ["Apa arti “book”?", "Buku", "Kursi", "Jendela"],
      ["Pilih kata Inggris untuk “dua”.", "Two", "One", "Ten"],
      ["Apa arti “hello”?", "Halo", "Tolong", "Sampai jumpa"],
    ],
    A1: [
      ["Apa arti “breakfast”?", "Sarapan", "Makan malam", "Camilan"],
      ["Apa arti “next to the library”?", "Di sebelah perpustakaan", "Di atas perpustakaan", "Jauh dari perpustakaan"],
      ["Pilih padanan untuk “jadwal”.", "Schedule", "Sandwich", "Shortcut"],
    ],
    A2: [
      ["Apa arti “receipt” setelah berbelanja?", "Bukti pembelian", "Uang kembalian", "Keranjang belanja"],
      ["Apa arti “The train is delayed”?", "Keretanya terlambat", "Keretanya penuh", "Keretanya terlalu cepat"],
      ["Pilih padanan untuk “mengembalikan uang”.", "Refund", "Refill", "Remind"],
    ],
  },
  grammar: {
    "Pre-A1": [
      ["Pilih bentuk yang tepat. “I ___ Ari.”", "am", "is", "are"],
      ["Pilih kata untuk satu benda. “This is ___ book.”", "a", "two", "am"],
      ["Pilih kata ganti untuk Maya. “___ is Maya.”", "She", "I", "They"],
    ],
    A1: [
      ["Lengkapi “She ___ to class every day.”", "goes", "go", "going"],
      ["Lengkapi “I wake up ___ seven.”", "at", "on", "to"],
      ["Pilih pertanyaan yang lengkap.", "Where is the cafeteria?", "Where the cafeteria?", "Where cafeteria is?"],
    ],
    A2: [
      ["Lengkapi “Last night I ___ a movie.”", "watched", "watch", "am watching"],
      ["Pilih susunan yang tepat.", "Do you know where the station is?", "Do you know where is the station?", "Do you know the station where is?"],
      ["Kamu membandingkan ukuran sekarang. “This shirt is ___ than that one.”", "larger", "largest", "large"],
    ],
  },
  reading: {
    "Pre-A1": [
      ["Baca “Room 3”. Apa nomor ruangannya?", "Tiga", "Dua", "Empat"],
      ["Baca “A blue bag”. Apa warnanya?", "Biru", "Putih", "Merah"],
      ["Baca “Hi, I'm Mira.” Siapa namanya?", "Mira", "Nina", "Ari"],
    ],
    A1: [
      ["Baca “Lunch is at noon.” Kapan makan siang?", "Tengah hari", "Sore", "Tengah malam"],
      ["Baca “The library is next to the café.” Di mana perpustakaan?", "Sebelah kafe", "Di lantai atas kafe", "Di dalam kafe"],
      ["Baca “I don't have a pen.” Apa yang tidak dimiliki pembicara?", "Pena", "Tas", "Buku"],
    ],
    A2: [
      ["Baca “Show your receipt if you'd like to exchange the shirt.” Apa yang diperlukan untuk menukar kaos?", "Struk pembelian", "Foto petugas", "Nomor antrean"],
      ["Baca “The bus won't leave until nine.” Apa informasi keberangkatannya?", "Bus berangkat paling cepat pukul sembilan", "Bus sudah berangkat sebelum pukul sembilan", "Tidak ada bus hari ini"],
      ["Baca “Although the road was busy, we arrived early.” Apa yang terjadi?", "Mereka tiba lebih awal meskipun jalan ramai", "Mereka terlambat karena jalan ramai", "Mereka batal berangkat"],
    ],
  },
  listening: {
    "Pre-A1": [
      listen("place-pre1", "My name is Maya.", "Siapa namanya?", "Maya", "Mira", "Nina"),
      listen("place-pre2", "I have two pens.", "Ada berapa pena?", "Dua", "Tiga", "Lima"),
      listen("place-pre3", "Open the door, please.", "Apa yang diminta?", "Buka pintu", "Tutup buku", "Duduk"),
    ],
    A1: [
      listen("place-a11", "Let's meet outside the library at half past two.", "Mereka bertemu pukul berapa?", "2.30", "2.00", "3.30"),
      listen("place-a12", "I'd like a sandwich and a glass of water.", "Apa minumannya?", "Air", "Kopi", "Teh"),
      listen("place-a13", "The ticket office is next to the main entrance.", "Di mana loketnya?", "Di sebelah pintu masuk utama", "Di atas halte", "Di belakang ruang kelas"),
    ],
    A2: [
      listen("place-a21", "The train was late, so I took a bus to work.", "Apa yang dilakukan pembicara?", "Naik bus ke tempat kerja", "Menunggu kereta berikutnya", "Pulang ke rumah"),
      listen("place-a22", "You can return the jacket on Friday if you bring the receipt.", "Apa syarat pengembalian?", "Membawa struk", "Memakai jaket", "Bicara dengan sopir"),
      listen("place-a23", "Walk past the bank, then take the second street on your right.", "Jalan mana yang perlu diambil?", "Jalan kedua di kanan", "Jalan pertama di kiri", "Jalan kedua di kiri"),
    ],
  },
};

export const AUDIO_CLIPS = Object.fromEntries([
  ...QUESTS.flatMap((entry) => [
    ...entry.phrases.map((phrase) => [phrase.audio, phrase.text.replace(/…$/, "")]),
    ...entry.activities.filter((item) => item.audio).map((item) => [item.audio, item.line]),
  ]),
  ...Object.values(PLACEMENT.listening).flat().map((item) => [item.audio, item.line]),
]);
