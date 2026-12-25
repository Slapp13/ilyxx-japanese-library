// Bagian "Hari ini" di beranda: kata harian dan lanjutan belajar. Hanya membaca progres, tidak mengubahnya.
(() => {
  'use strict';
  const EN = [
    ['curious', 'ingin tahu', 'Children are naturally curious.'], ['improve', 'meningkatkan', 'Practice will improve your English.'], ['reliable', 'bisa diandalkan', 'She is a reliable friend.'],
    ['borrow', 'meminjam', 'May I borrow your pen?'], ['breathtaking', 'menakjubkan', 'The view was breathtaking.'], ['hesitate', 'ragu-ragu', 'Do not hesitate to ask.'],
    ['grateful', 'bersyukur', 'I am grateful for your help.'], ['stubborn', 'keras kepala', 'My cat is very stubborn.'], ['achieve', 'mencapai', 'You can achieve your goal.'],
    ['journey', 'perjalanan panjang', 'The journey took three days.'], ['meanwhile', 'sementara itu', 'Meanwhile, the soup got cold.'], ['generous', 'murah hati', 'He is generous with his time.'],
    ['avoid', 'menghindari', 'Avoid driving at night.'], ['resilience', 'ketangguhan', 'Her resilience inspired us.'], ['eventually', 'pada akhirnya', 'Eventually, the rain stopped.'],
    ['familiar', 'tidak asing', 'Your voice sounds familiar.'], ['wander', 'berkelana', 'We wandered through the old town.'], ['promise', 'berjanji', 'I promise I will call you.'],
    ['concise', 'ringkas', 'Keep your answer concise.'], ['advantage', 'kelebihan', 'Speaking two languages is an advantage.'], ['relieved', 'lega', 'I was relieved to hear the news.'],
    ['courage', 'keberanian', 'It takes courage to say sorry.'], ['glimmer', 'kerlip', 'There was a glimmer of light.'], ['suggest', 'menyarankan', 'I suggest taking the train.'],
    ['nuance', 'nuansa', 'Every word has its own nuance.'], ['neighbor', 'tetangga', 'My neighbor grows tomatoes.'], ['adventure', 'petualangan', 'Every trip is an adventure.'],
    ['persuade', 'membujuk', 'She persuaded me to stay.'], ['delicious', 'lezat', 'This soup is delicious.'], ['regret', 'menyesal', 'I regret selling my guitar.'], ['tenacity', 'keuletan', 'Tenacity matters more than talent.'],
  ];
  const JP = [
    ['約束', 'やくそく', 'janji'], ['経験', 'けいけん', 'pengalaman'], ['準備', 'じゅんび', 'persiapan'], ['思い出', 'おもいで', 'kenangan'], ['自然', 'しぜん', 'alam'], ['将来', 'しょうらい', 'masa depan'], ['努力', 'どりょく', 'usaha keras'],
    ['笑顔', 'えがお', 'wajah tersenyum'], ['旅行', 'りょこう', 'perjalanan wisata'], ['勇気', 'ゆうき', 'keberanian'], ['説明', 'せつめい', 'penjelasan'], ['習慣', 'しゅうかん', 'kebiasaan'], ['景色', 'けしき', 'pemandangan'], ['季節', 'きせつ', 'musim'],
    ['相談', 'そうだん', 'konsultasi'], ['近所', 'きんじょ', 'lingkungan sekitar rumah'], ['失敗', 'しっぱい', 'kegagalan'], ['成功', 'せいこう', 'keberhasilan'], ['感謝', 'かんしゃ', 'rasa terima kasih'], ['記憶', 'きおく', 'ingatan'], ['会話', 'かいわ', 'percakapan'],
    ['文化', 'ぶんか', 'budaya'], ['目標', 'もくひょう', 'sasaran'], ['選ぶ', 'えらぶ', 'memilih'], ['続ける', 'つづける', 'melanjutkan'], ['覚える', 'おぼえる', 'mengingat'], ['比べる', 'くらべる', 'membandingkan'], ['伝える', 'つたえる', 'menyampaikan'],
    ['懐かしい', 'なつかしい', 'membuat rindu'], ['珍しい', 'めずらしい', 'langka'], ['優しい', 'やさしい', 'baik hati'],
  ];
  const now = new Date(), day = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
  const pad = (n) => String(n).padStart(2, '0'), key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const $ = (id) => document.getElementById(id);
  const [en, enId, example] = EN[day % EN.length], [jp, kana, jpId] = JP[day % JP.length];
  $('today-en').textContent = en; $('today-en-id').textContent = enId; $('today-en-ex').textContent = example;
  $('today-jp').textContent = jp; $('today-jp-kana').textContent = kana; $('today-jp-id').textContent = jpId;

  const speech = window.speechSynthesis;
  document.querySelectorAll('[data-speak]').forEach((button) => {
    if (!speech) { button.hidden = true; return; }
    button.addEventListener('click', () => {
      const text = button.dataset.speak === 'ja' ? jp : en, line = new SpeechSynthesisUtterance(text);
      line.lang = button.dataset.speak === 'ja' ? 'ja-JP' : 'en-US'; line.rate = 0.9;
      speech.cancel(); speech.speak(line);
    });
  });

  function english() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem('ilyxx.english.v3')); } catch { /* Anggap belum mulai. */ }
    const done = data && data.done && typeof data.done === 'object' ? Object.keys(data.done).length : 0, percent = Math.min(100, Math.round((done / 504) * 100));
    $('english-prog-text').textContent = `${done} / 504 (${percent}%)`;
    $('english-prog-fill').style.width = `${percent}%`;
    if (!data || !data.onboarded) return;
    const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
    const streak = data.streak || {}, count = streak.last === key(now) || streak.last === key(yesterday) ? Number(streak.count) || 0 : 0;
    const goal = Number(data.settings && data.settings.goal) || 30, xp = Number(data.days && data.days[key(now)]) || 0;
    $('today-title').textContent = xp >= goal ? 'Target hari ini tercapai' : count ? `Streak ${count} hari` : 'Lanjutkan English Sidequest';
    $('today-text').textContent = xp >= goal ? `${xp} XP terkumpul. Besok lanjut lagi, ya.` : `${xp} dari ${goal} XP hari ini. Satu pelajaran cuma beberapa menit.`;
    $('today-fill').style.width = `${Math.min(100, Math.round((xp / goal) * 100))}%`;
    $('today-meter').hidden = false; $('today-link').firstChild.textContent = 'Lanjut belajar ';
  }
  english();
  window.addEventListener('pageshow', (event) => { if (event.persisted) english(); });
})();
