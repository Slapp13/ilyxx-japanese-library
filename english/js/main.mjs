import { GAME_NAMES, LEVELS, PLACEMENT, QUESTS, SKILLS } from "./content.mjs";
import { XP_PER_QUEST, accepted, dayLabel, getSkillStats, getStudyStats, placementDecision, read, recordSkillResult, recordStudySession, reset, reviewSchedule, save, setDailyGoal, shuffle } from "./progress.mjs";

const root = document.getElementById("workspace");
const storageNote = document.getElementById("storage-note");
const byId = new Map(QUESTS.map((quest) => [quest.id, quest]));
const objectiveSkills = ["vocabulary", "grammar", "reading", "listening"];
const ICONS = {
  flame: '<path d="M12 22c4.2 0 7-2.8 7-6.7 0-2.5-1.2-4.6-3.8-6.7.1 2-1 3.1-2.1 3.7.3-4-1.4-7.2-4.7-10.3.2 4-1.1 6.2-3 8.5C3.9 12.4 5 16.4 5 17.3 5 20.1 7.8 22 12 22Z"/><path d="M12 22c-1.8-1-2.5-2.2-2.5-3.8 0-1.2.6-2.2 1.7-3.3.1 1.3.7 2.1 1.6 2.7.9-.8 1.2-1.7 1.1-2.8 1.6 1.3 2.4 2.6 2.4 4.1 0 1.5-1.1 2.7-2.7 3.1"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7l0-7Z"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 10h7"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};
const icon = (name, className = "") => '<svg class="sq-icon ' + className + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || ICONS.check) + '</svg>';
const mascot = (className = "") => '<svg class="sq-mascot ' + className + '" viewBox="0 0 140 132" aria-hidden="true" focusable="false"><path class="sq-mascot-body" d="M18 78C13 52 28 29 54 25c5-15 17-19 27-8 25 0 43 18 43 43 0 31-21 53-54 53-28 0-47-12-52-35Z"/><path class="sq-mascot-leaf" d="M68 22C64 7 75 1 91 5c-2 12-10 19-23 17Z"/><circle class="sq-mascot-eye" cx="54" cy="65" r="4.5"/><circle class="sq-mascot-eye" cx="86" cy="65" r="4.5"/><path class="sq-mascot-mouth" d="M58 81c7 8 17 8 24 0"/><path class="sq-mascot-cheek" d="M37 76h8M95 76h8"/></svg>';
const xpTotal = () => QUESTS.filter(({ id }) => completed(id)).length * XP_PER_QUEST + getStudyStats().dailyBonusXP;
let level = read("selectedLevel") || read("placement")?.start || "Pre-A1";
let currentQuest = null;
let placement = null;
let reviewId = null;
let reviewFeedback = null;
let sprintTimer = null;
let phraseAudio = null;

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const route = () => (location.hash.slice(1) || "home").split("/");
const completed = (id) => Boolean(read("done." + id));
const available = (quest) => !quest.bossOf || completed(quest.bossOf);
const quizId = (quest, index) => quest.id + "." + index;
const reviewEntries = QUESTS.flatMap((quest) => quest.activities.map((item, index) => ({
  id: quizId(quest, index), item, quest,
})));
const dueReviews = () => reviewEntries.filter(({ id }) => {
  const state = read("review." + id);
  return state?.next && state.next <= dayLabel();
}).sort((a, b) => read("review." + a.id).next.localeCompare(read("review." + b.id).next));
const hrefQuest = (id) => "#quest/" + id;
const primary = (label, href) => '<a class="button button-primary" href="' + href + '">' + esc(label) + "</a>";
const quiet = (label, href) => '<a class="button button-quiet" href="' + href + '">' + esc(label) + "</a>";
const action = (label, key, variant = "primary") => '<button type="button" class="button button-' + variant + '" data-action="' + key + '">' + esc(label) + "</button>";
const actions = (markup) => '<div class="action-row">' + markup + "</div>";
const screen = (title, body, label = "") => '<section class="card screen">' +
  '<a class="back-link" href="#home"><span aria-hidden="true">←</span> Semua misi</a>' +
  (label ? '<p class="eyebrow eyebrow-muted">' + esc(label) + "</p>" : "") +
  '<h1 tabindex="-1">' + esc(title) + "</h1>" + body + "</section>";

function persist(key, value) {
  if (!save(key, value)) storageNote.hidden = false;
}

function goto(hash) {
  if (location.hash === hash) renderRoute(true);
  else location.hash = hash;
}

function stopMedia() {
  clearInterval(sprintTimer);
  sprintTimer = null;
  if (phraseAudio) {
    phraseAudio.pause();
    phraseAudio = null;
  }
}

function updateNetworkStatus() {
  const note = document.getElementById("network-status");
  if (note) note.hidden = navigator.onLine;
}

function setContent(html, focus = false) {
  stopMedia();
  root.innerHTML = html;
  updateNavigation();
  updateNetworkStatus();
  if (focus) root.querySelector("h1")?.focus({ preventScroll: true });
}

function updateNavigation() {
  const due = dueReviews().length;
  const stats = getStudyStats();
  document.getElementById("nav-xp").textContent = xpTotal() + " XP";
  document.getElementById("nav-review-count").textContent = due ? "(" + due + ")" : "";
  const streak = document.getElementById("nav-streak");
  if (streak) streak.textContent = stats.currentStreak + " hari";
  const [current] = route();
  for (const link of document.querySelectorAll(".quest-header nav a")) {
    const tab = link.hash.slice(1);
    const active = tab === current || tab === "home" && current !== "review" && current !== "passport" && current !== "settings";
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}

function renderHome(focus) {
  const selected = LEVELS.find(({ id }) => id === level) ?? LEVELS[0];
  level = selected.id;
  const availableChoices = QUESTS.filter((quest) => quest.level === level && available(quest));
  const choices = availableChoices.length ? availableChoices : QUESTS.filter((quest) => quest.level === level);
  const freshChoices = choices.filter((quest) => !completed(quest.id));
  const dailyPool = freshChoices.length ? freshChoices : choices;
  const seed = Number(dayLabel().replaceAll("-", ""));
  const today = dailyPool[seed % dailyPool.length] ?? QUESTS[0];
  const resume = byId.get(read("resume"));
  const stats = getStudyStats();
  const completedCount = QUESTS.filter(({ id }) => completed(id)).length;
  const todayDone = stats.sessionIdsToday.includes("lesson:" + today.id);
  const dailyPercent = Math.min(100, Math.round((stats.dailySessions / stats.dailyGoal) * 100));
  const unitNames = [...new Set(QUESTS.filter((quest) => quest.level === level).map((quest) => quest.unit))];
  const buttons = LEVELS.map((item) => '<button class="button button-outline" type="button" data-level="' +
    esc(item.id) + '" aria-pressed="' + (item.id === level) + '">' + esc(item.id) + "</button>").join("");
  const week = stats.week.map((day) => '<div class="sq-week-day ' + (day.active ? "is-active" : "") + (day.date === dayLabel() ? " is-today" : "") +
    '" aria-label="' + esc(day.label + (day.active ? ", sudah belajar" : ", belum belajar")) + '"><span>' + esc(day.label) +
    '</span><i aria-hidden="true">' + (day.active ? icon("check") : "") + '</i></div>').join("");
  const unitCards = unitNames.map((unit, unitIndex) => {
    const quests = QUESTS.filter((quest) => quest.level === level && quest.unit === unit);
    const unitDone = quests.filter((quest) => completed(quest.id)).length;
    const nodes = quests.map((quest, index) => {
      const done = completed(quest.id);
      const locked = !available(quest);
      const inProgress = !done && Boolean(read("checkpoint." + quest.id));
      const status = done ? "Selesai" : locked ? "Terkunci" : inProgress ? "Lanjutkan" : quest.bossOf ? "Boss challenge" : "Misi cerita";
      const nodeClass = "sq-path-node" + (done ? " is-done" : "") + (locked ? " is-locked" : "") + (inProgress ? " is-current" : "");
      const body = '<span class="sq-node-icon">' + (done ? icon("check") : locked ? icon("lock") : quest.bossOf ? icon("trophy") : '<span>' + (index + 1) + '</span>') +
        '</span><span class="sq-node-copy"><strong lang="en">' + esc(quest.title) + '</strong><small>' + esc(status) + ' · ' + esc(quest.goal) +
        '</small></span><span class="sq-node-xp">' + (done ? "✓" : "50 XP") + '</span>';
      return locked
        ? '<div class="' + nodeClass + '" aria-disabled="true">' + body + '</div>'
        : '<a class="' + nodeClass + '" href="' + hrefQuest(quest.id) + '">' + body + '</a>';
    }).join("");
    return '<section class="sq-world-card"><div class="sq-world-heading"><div><span class="sq-kicker">WORLD ' + String(unitIndex + 1).padStart(2, "0") +
      '</span><h3>' + esc(unit) + '</h3></div><span class="sq-world-count">' + unitDone + '/' + quests.length + ' selesai</span></div>' +
      '<div class="sq-path-track">' + nodes + '</div></section>';
  }).join("");
  const mastery = Object.entries(SKILLS).map(([key, title]) => {
    const item = getSkillStats()[key] ?? { attempts: 0, correct: 0 };
    const attempts = Number(item.attempts) || 0;
    const accuracy = attempts ? Math.round((Number(item.correct) || 0) / attempts * 100) : 0;
    const progress = Math.min(100, Math.round(attempts / 12 * 100));
    return '<article class="sq-skill-card"><div><span>' + esc(title) + '</span><strong>' + (attempts ? accuracy + '% akurasi' : 'Belum mulai') +
      '</strong></div><div class="sq-meter"><span style="width:' + progress + '%"></span></div><small>' + attempts + ' latihan tercatat</small></article>';
  }).join("");
  const homeActions = resume && available(resume)
    ? primary("Lanjutkan misi", hrefQuest(resume.id)) + quiet("Cek level", "#placement")
    : primary("Temukan levelku", "#placement") + quiet("Quick play", hrefQuest(today.id));
  const dailyAction = todayDone ? quiet("Ulangi misi", hrefQuest(today.id)) : primary("Mulai daily quest", hrefQuest(today.id));

  setContent('<div class="sq-dashboard">' +
    '<section class="sq-hero"><div class="sq-hero-copy"><p class="sq-kicker">ILYXX.DEV · ENGLISH ADVENTURE</p>' +
    '<h1 tabindex="-1">Small steps.<br><em>Real fluency.</em></h1><p>Bangun kemampuan bahasa Inggris lewat misi pendek, cerita, audio, dan latihan yang terus menyesuaikan progresmu.</p>' +
    '<div class="sq-hero-actions">' + homeActions + '</div><div class="sq-hero-footnote">' + esc(selected.id) + ' · ' + esc(selected.description) + '</div></div>' +
    '<div class="sq-hero-art"><div class="sq-orbit sq-orbit-one"></div><div class="sq-orbit sq-orbit-two"></div>' + mascot("sq-mascot-hero") +
    '<div class="sq-floating-note"><span class="sq-floating-dot"></span><span><strong>Keep it curious</strong><small>One lesson at a time</small></span></div></div></section>' +
    '<section class="sq-stat-grid" aria-label="Ringkasan progres">' +
    '<article class="sq-stat-card"><span class="sq-stat-icon sq-icon-flame">' + icon("flame") + '</span><div><strong>' + stats.currentStreak + '</strong><span>day streak</span></div><small>Terbaik ' + stats.bestStreak + ' hari</small></article>' +
    '<article class="sq-stat-card"><span class="sq-stat-icon sq-icon-xp">' + icon("bolt") + '</span><div><strong>' + xpTotal() + '</strong><span>total XP</span></div><small>+20 XP saat target harian tercapai</small></article>' +
    '<article class="sq-stat-card"><span class="sq-stat-icon sq-icon-book">' + icon("book") + '</span><div><strong>' + completedCount + '<small>/' + QUESTS.length + '</small></strong><span>misi selesai</span></div><small>Terus buka jalur baru</small></article>' +
    '<article class="sq-stat-card"><span class="sq-stat-icon sq-icon-review">' + icon("target") + '</span><div><strong>' + dueReviews().length + '</strong><span>review jatuh tempo</span></div><small>' + stats.reviewSessionsCompleted + ' review terselesaikan</small></article>' +
    '</section>' +
    '<section class="sq-daily-grid"><article class="sq-panel sq-daily-card"><div class="sq-panel-top"><span class="sq-kicker">TODAY’S ADVENTURE</span><span class="sq-daily-status ' + (todayDone ? "is-done" : "") + '">' + (todayDone ? "Completed today" : "Ready when you are") + '</span></div>' +
    '<div class="sq-daily-body"><div><h2 lang="en">' + esc(today.title) + '</h2><p>' + esc(today.level) + ' · ' + esc(today.goal) + '</p><span class="sq-reward-tag">' + icon("bolt") + ' 50 XP first completion</span></div>' +
    mascot("sq-mascot-daily") + '</div><div class="sq-daily-footer">' + dailyAction + '<span class="sq-muted">' + (todayDone ? "Kamu sudah belajar hari ini. Nice!" : "A short session is enough to make progress.") + '</span></div></article>' +
    '<article class="sq-panel sq-goal-card"><div class="sq-panel-top"><span class="sq-kicker">DAILY GOAL</span><span class="sq-goal-count">' + stats.dailySessions + ' / ' + stats.dailyGoal + '</span></div>' +
    '<h2>' + (stats.dailyGoalComplete ? "Target hari ini tercapai!" : "Satu langkah kecil hari ini") + '</h2><p>' + (stats.dailyGoalComplete ? "Bonus harian sudah masuk. Besok kita lanjut lagi." : "Selesaikan sesi belajar untuk menjaga ritme dan mendapatkan bonus XP.") + '</p>' +
    '<div class="sq-meter sq-meter-large" role="progressbar" aria-label="Progres target harian" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + dailyPercent + '"><span style="width:' + dailyPercent + '%"></span></div>' +
    '<div class="sq-week-label"><span>Weekly consistency</span><strong>' + stats.weeklyActiveDays + ' / 7 days</strong></div><div class="sq-week" aria-label="Aktivitas tujuh hari terakhir">' + week + '</div>' +
    '<p class="sq-goal-footnote">Target harian bisa diatur dari Pengaturan progres.</p></article></section>' +
    '<section class="sq-path-section" id="levels"><div class="sq-section-heading"><div><p class="sq-kicker">YOUR LEARNING MAP</p><h2>Choose your next step</h2><p>' + esc(selected.description) + '</p></div>' +
    '<div class="level-tabs" role="group" aria-label="Pilih tingkat belajar">' + buttons + '</div></div><div class="sq-world-grid">' + unitCards + '</div></section>' +
    '<section class="sq-panel sq-mastery-panel"><div class="sq-section-heading"><div><p class="sq-kicker">SKILL TRACKER</p><h2>Skills in progress</h2><p>Latihan yang benar dan review akan memperbarui catatan kemampuanmu.</p></div>' + quiet("Buka Skill Passport", "#passport") + '</div>' +
    '<div class="sq-skill-grid">' + mastery + '</div><div class="sq-bottom-actions">' + quiet("Review yang jatuh tempo", "#review") + quiet("Pengaturan progres", "#settings") + '</div></section>' +
    '</div>', focus);
}

function quizMarkup(item, seed, { transcript = true, review = false } = {}) {
  const title = esc(item.prompt);
  let markup = "";
  if (item.type === "listen") {
    markup += '<div><audio class="audio-player" controls preload="none" aria-label="Rekaman bahasa Inggris" src="audio/' + esc(item.audio) + '.mp3"></audio>' +
      (transcript ? '<details class="transcript"><summary>Baca transkrip</summary><p lang="en">' + esc(item.line) + "</p></details>" : "");
    markup += "</div>";
  }
  if (item.type === "dialogue") markup += '<blockquote class="note-box" lang="en">' + esc(item.line) + "</blockquote>";
  if (review && item.type === "match") {
    return markup + '<legend>' + title + '</legend><div class="match-grid">' + item.pairs.map((pair, index) =>
      '<label><span lang="en">' + esc(pair.text) + '</span><input type="text" name="pair-' + index + '" required maxlength="100" autocomplete="off"></label>'
    ).join("") + "</div>";
  }
  if (item.type === "match") {
    return '<legend>' + title + '</legend><div class="match-grid">' + item.pairs.map((pair, index) => {
      const labels = shuffle(item.pairs.map(({ meaning }) => meaning), seed + index);
      return '<label><span lang="en">' + esc(pair.text) + '</span><select name="pair-' + index + '" required><option value="">Pilih arti</option>' +
        labels.map((meaning) => '<option value="' + esc(meaning) + '">' + esc(meaning) + "</option>").join("") + "</select></label>";
    }).join("") + "</div>";
  }
  if (item.type === "build" && !review) {
    const tokens = shuffle(item.tokens, seed);
    return '<legend>' + title + '</legend><div class="token-answer" id="token-answer" aria-label="Kalimatmu"></div>' +
      '<div class="token-bank" id="token-bank" aria-label="Kata pilihan">' + tokens.map((token, index) =>
        '<button class="button button-outline" type="button" data-token="' + index + '" lang="en">' + esc(token) + "</button>").join("") +
      '</div><input id="built-answer" type="hidden" name="answer">';
  }
  if (item.options && (!review || item.type === "dialogue")) {
    return '<legend>' + title + "</legend>" + markup + shuffle(item.options, seed).map((option) =>
      '<label class="radio-option"><input type="radio" name="answer" required value="' + esc(option) + '">' +
      (item.type === "dialogue" ? '<span lang="en">' : "<span>") + esc(option) + "</span></label>").join("");
  }
  const sprint = item.type === "sprint" && !review
    ? '<div class="action-row">' + action("Mulai waktu 30 detik", "start-sprint", "outline") +
      '<span class="subtle" id="sprint-clock">Waktu opsional</span></div>'
    : "";
  return '<legend>' + title + '</legend>' + markup + sprint + '<label for="typed-answer">Jawaban</label>' +
    '<input id="typed-answer" type="text" name="answer" lang="en" inputmode="text" maxlength="240" required autocomplete="off" spellcheck="false">';
}

function responseFrom(form, item, review = false) {
  const data = new FormData(form);
  if (item.type !== "match") return data.get("answer") ?? "";
  return item.pairs.map((pair, index) => {
    const value = data.get("pair-" + index) ?? "";
    if (!review) return value;
    const choices = [pair.meaning, ...pair.meaning.split(" atau ")];
    return choices.some((choice) => choice.toLowerCase().trim() === value.toLowerCase().trim()) ? pair.meaning : value;
  });
}

function startQuest(quest, focus) {
  if (!available(quest)) {
    setContent(screen("Boss Battle terkunci", "<p>Selesaikan misi pengantar unit terlebih dahulu.</p>" +
      primary("Buka misi pengantar", hrefQuest(quest.bossOf))), focus);
    return;
  }
  if (currentQuest?.quest.id !== quest.id) {
    const saved = read("checkpoint." + quest.id);
    const step = Number.isInteger(saved?.step) && saved.step >= 0 && saved.step < quest.activities.length + 2 ? saved.step : 0;
    currentQuest = { quest, step, good: Number.isInteger(saved?.good) ? Math.max(0, saved.good) : 0, tokens: [], feedback: null, result: null };
  }
  renderQuest(focus);
}

function rememberQuest() {
  const { quest, step, good } = currentQuest;
  persist("checkpoint." + quest.id, { step, good });
  persist("resume", quest.id);
}

function presentAnswer(item, info, nextKey) {
  const matches = item.type === "match" && !info.passed
    ? "<ul>" + item.pairs.map((pair) => '<li><span lang="en">' + esc(pair.text) + "</span> — " + esc(pair.meaning) + "</li>").join("") + "</ul>"
    : "";
  const reaction = item.reactions?.[info.reply];
  const coachTitle = info.passed ? "Nice work!" : "Keep going — you are learning.";
  const coachCopy = info.passed ? "Jawabanmu benar. Simpan pola ini dan coba gunakan lagi di misi berikutnya." : "Tidak apa-apa. Perhatikan contoh, lalu gunakan kesempatan berikutnya untuk mencoba lagi.";
  const button = !info.passed && item.type === "write" && nextKey === "quest-next" ? "Coba lagi" : "Lanjut";
  return '<div class="sq-coach ' + (info.passed ? "is-happy" : "is-helpful") + '" role="status" tabindex="-1" id="answer-feedback">' +
    mascot("sq-mascot-coach") + '<div class="sq-coach-copy"><strong>' + coachTitle + '</strong><p>' + coachCopy + '</p>' +
    (reaction ? "<p>" + esc(reaction) + "</p>" : "") + (item.feedback ? "<p>" + esc(item.feedback) + "</p>" : "") + matches +
    (info.dailyBonusAwarded ? '<span class="sq-bonus-pill">+20 daily bonus XP</span>' : "") + '</div></div>' + action(button, nextKey);
}

function renderQuest(focus = false) {
  const { quest, step, result, feedback } = currentQuest;
  const label = quest.level + " · " + (quest.bossOf ? GAME_NAMES.boss : quest.unit);
  const bar = '<progress class="quest-stepbar" value="' + Math.min(quest.activities.length + 2, step + 1) +
    '" max="' + (quest.activities.length + 2) + '" aria-label="Langkah misi"></progress>';
  let body;
  if (result) {
    if (!result.passed) {
      body = "<p>Capai minimal 75% soal latihan untuk menyelesaikan Boss Battle. Latihanmu tetap dihitung sebagai aktivitas hari ini.</p>" +
        (result.dailyBonusAwarded ? '<p class="sq-reward-pill">' + icon("bolt") + ' Target harian tercapai · +20 XP</p>' : "") +
        actions(action("Ulangi Boss Battle", "restart-quest") + quiet("Kembali ke jalur", "#levels"));
    } else {
      body = "<p>" + (result.fresh ? "Misi selesai. Kamu mendapat " + XP_PER_QUEST + " XP." : "Latihan selesai. Progres belajarmu tetap tercatat.") + "</p>" +
        (result.dailyBonusAwarded ? '<p class="sq-reward-pill">' + icon("bolt") + ' Target harian tercapai · +20 XP</p>' : "") +
        '<div class="note-box"><strong>Skill Passport</strong><p>' + esc(quest.goal) + "</p></div>" +
        actions(primary("Kembali ke jalur", "#levels") + quiet("Lihat Skill Passport", "#passport")) +
        '<p><a class="button button-outline" href="../ily-sensei/" data-sensei-popup-prompt="' +
        esc("Aku berlatih bahasa Inggris level " + quest.level + ". Lakukan roleplay pendek dengan tugas ini: " + quest.goal +
          " Beri satu koreksi yang mudah dimengerti setelah aku menjawab.") + '">Latihan percakapan dengan Ily Sensei</a></p>';
    }
  } else if (step === 0) {
    body = bar + "<p>" + esc(quest.story) + '</p><div class="note-box"><strong>Tujuan misi</strong><p>' +
      esc(quest.goal) + "</p></div>" + action("Mulai misi", "quest-next");
  } else if (step === 1) {
    body = bar + "<h2>Pelajari frasa</h2><p>" + esc(quest.note) + '</p><ul class="phrases">' +
      quest.phrases.map((phrase) => '<li><span><strong lang="en">' + esc(phrase.text) + "</strong>" + esc(phrase.meaning) +
        '</span><button type="button" class="button button-outline" data-phrase="' + esc(phrase.audio) +
        '" aria-label="Dengarkan ' + esc(phrase.text) + '">Dengar</button></li>').join("") + "</ul>" +
      '<p class="subtle" id="phrase-status" role="status"></p>' + action("Mulai latihan", "quest-next");
  } else {
    const item = quest.activities[step - 2];
    const heading = item.type === "write" ? "Gunakan bahasa Inggris" : GAME_NAMES[item.type];
    body = bar + "<h2>" + esc(heading) + "</h2>" + (feedback
      ? presentAnswer(item, feedback, "quest-next")
      : '<form class="quiz-form" data-form="quest"><fieldset>' + quizMarkup(item, quest.id + step) +
        '</fieldset><div class="action-row"><button type="submit" class="button button-primary"' +
        (item.type === "build" ? " disabled" : "") + '>Cek jawaban</button></div></form>');
  }
  setContent(screen(quest.title, body, label), focus);
  if (!result && feedback) root.querySelector("#answer-feedback")?.focus({ preventScroll: true });
}

function gradeQuest(form) {
  const { quest, step } = currentQuest;
  const item = quest.activities[step - 2];
  const reply = responseFrom(form, item);
  const passed = accepted(item, reply);
  currentQuest.feedback = { passed, reply };
  recordSkillResult(item.skill, passed);
  if (item.type !== "write") {
    const id = quizId(quest, step - 2);
    const previousReview = read("review." + id);
    if (!passed || previousReview) persist("review." + id, reviewSchedule(previousReview, passed));
  }
  if (passed && item.type !== "write") currentQuest.good += 1;
  renderQuest();
}

function nextQuest() {
  const state = currentQuest;
  const last = state.step === state.quest.activities.length + 1;
  if (last) {
    if (!state.feedback.passed) {
      state.feedback = null;
      renderQuest(true);
      return;
    }
    const passed = !state.quest.bossOf || state.good >= Math.ceil((state.quest.activities.length - 1) * .75);
    const fresh = passed && !completed(state.quest.id);
    if (fresh) persist("done." + state.quest.id, dayLabel());
    const activity = recordStudySession("lesson:" + state.quest.id);
    state.result = { passed, fresh, dailyBonusAwarded: activity.bonusAwarded };
    persist("checkpoint." + state.quest.id, null);
    persist("resume", null);
  } else {
    state.step += 1;
  }
  state.feedback = null;
  state.tokens = [];
  if (!state.result) rememberQuest();
  renderQuest(true);
}

function placementItem() {
  const skill = objectiveSkills[placement.skill];
  const value = PLACEMENT[skill][placement.level][placement.index];
  if (!Array.isArray(value)) return value;
  const [prompt, answer, ...others] = value;
  return { prompt, answer, options: [answer, ...others] };
}

function startPlacement() {
  placement = { skill: 0, level: "A1", index: 0, score: 0, results: {} };
  renderPlacement(true);
}

function renderPlacement(focus) {
  if (!placement) {
    setContent(screen("Find Your Level", "<p>Cek kemampuan awal dari Pre-A1 sampai A2. Kamu bisa menilai kosakata, tata bahasa, membaca, dan menyimak. Berbicara dan menulis memakai penilaian diri.</p>" +
      '<p class="subtle">Ini arahan mulai belajar. Hasil tiap kemampuan bisa berbeda.</p>' +
      actions(action("Mulai cek level", "start-placement") + action("Mulai dari Pre-A1", "skip-placement", "quiet")), "Placement"), focus);
    return;
  }
  if (placement.skill === objectiveSkills.length) {
    const field = (key) => '<label>' + esc(SKILLS[key]) + '<select name="' + key +
      '"><option value="">Belum menilai</option><option value="Pre-A1">Saya baru mulai</option><option value="A1">Saya bisa membuat kalimat sederhana</option><option value="A2">Saya bisa menjelaskan kebutuhan sehari-hari</option></select></label>';
    setContent(screen("Nilai kemampuanmu", "<p>Pilih kemampuan yang paling menggambarkan dirimu saat ini.</p>" +
      '<form class="quiz-form" data-form="self">' + field("speaking") + field("writing") +
      '<div class="action-row"><button class="button button-primary" type="submit">Lihat hasil</button></div></form>', "Penilaian diri"), focus);
    return;
  }
  const skill = objectiveSkills[placement.skill];
  const item = placementItem();
  setContent(screen(SKILLS[skill], '<p>Bagian ' + (placement.skill + 1) + " dari 4 · Soal " + (placement.index + 1) +
    " dari 3 · " + esc(placement.level) + '</p><form class="quiz-form" data-form="placement"><fieldset>' +
    quizMarkup(item, skill + placement.level + placement.index, { transcript: false }) +
    '</fieldset><div class="action-row"><button class="button button-primary" type="submit">Lanjut</button>' +
    (skill === "listening" ? action("Lewati bagian audio", "skip-listening", "quiet") : "") + "</div></form>", "Placement"), focus);
}

function nextPlacementSkill(result) {
  placement.results[objectiveSkills[placement.skill]] = result;
  placement.skill += 1;
  placement.level = "A1";
  placement.index = 0;
  placement.score = 0;
  renderPlacement(true);
}

function gradePlacement(form) {
  const item = placementItem();
  if (accepted(item, responseFrom(form, item))) placement.score += 1;
  placement.index += 1;
  if (placement.index === 3) {
    const decision = placementDecision(placement.level, placement.score);
    if (decision.next) {
      placement.level = decision.next;
      placement.index = 0;
      placement.score = 0;
    } else {
      nextPlacementSkill({ level: decision.level, score: placement.score, tested: placement.level });
      return;
    }
  }
  renderPlacement(true);
}

function finishPlacement(form) {
  const data = new FormData(form);
  for (const skill of ["speaking", "writing"]) placement.results[skill] = { level: data.get(skill), self: true };
  const ranks = objectiveSkills.flatMap((skill) => {
    const rank = LEVELS.findIndex(({ id }) => id === placement.results[skill]?.level);
    return rank >= 0 ? [rank] : [];
  }).sort((a, b) => a - b);
  const start = LEVELS[ranks[Math.max(0, Math.floor((ranks.length - 1) / 2))] ?? 0].id;
  persist("placement", { start, skills: placement.results });
  persist("selectedLevel", start);
  level = start;
  placement = null;
  goto("#placement-result");
}

function renderPlacementResult(focus) {
  const result = read("placement");
  if (!result) {
    renderPlacement(focus);
    return;
  }
  const entries = Object.entries(SKILLS).map(([key, title]) => {
    const skill = result.skills[key];
    const text = skill?.level
      ? esc(skill.level) + (skill.self ? " · penilaian diri" : " · " + skill.score + "/3 pada " + esc(skill.tested))
      : "Belum dinilai";
    return "<li><strong>" + esc(title) + "</strong><small>" + text + "</small></li>";
  }).join("");
  setContent(screen("Perkiraan levelmu", "<p>Mulai dari <strong>" + esc(result.start) +
    '</strong>. Gunakan rincian kemampuan untuk memilih latihan yang dibutuhkan.</p><ul class="passport-list">' + entries +
    "</ul>" + actions(primary("Buka jalur belajar", "#levels") + quiet("Ulangi cek level", "#placement"))), focus);
}

function renderReview(focus) {
  const reviews = dueReviews();
  const found = reviews.find(({ id }) => id === reviewId) ?? reviews[0];
  if (reviewFeedback) {
    setContent(screen("Review tersimpan", presentAnswer(reviewFeedback.item, reviewFeedback, "next-review"), "Review"), focus);
    return;
  }
  if (!found) {
    setContent(screen("Belum ada review hari ini", "<p>Frasa yang belum dikuasai akan muncul di sini sesuai jadwal pengulangan.</p>" +
      primary("Pilih misi", "#levels"), "Review"), focus);
    return;
  }
  reviewId = found.id;
  setContent(screen("Review", "<p>" + reviews.length + " latihan jatuh tempo. Coba ingat sebelum memeriksa jawaban.</p>" +
    '<form class="quiz-form" data-form="review"><fieldset>' + quizMarkup(found.item, found.id, { review: true }) +
    '</fieldset><div class="action-row"><button type="submit" class="button button-primary">Periksa jawaban</button></div></form>', "Review bersela"), focus);
}

function gradeReview(form) {
  const entry = dueReviews().find(({ id }) => id === reviewId);
  if (!entry) { renderReview(true); return; }
  const { id, item } = entry;
  const reply = responseFrom(form, item, true);
  const passed = accepted(item, reply);
  persist("review." + id, reviewSchedule(read("review." + id), passed));
  recordSkillResult(item.skill, passed);
  const activity = recordStudySession("review:" + id);
  reviewFeedback = { item, reply, passed, dailyBonusAwarded: activity.bonusAwarded };
  renderReview(true);
}

function renderPassport(focus) {
  const stamped = QUESTS.filter(({ id }) => completed(id)).length;
  const stats = getStudyStats();
  const skillStats = getSkillStats();
  const badges = [
    { title: "First steps", detail: "Selesaikan misi pertamamu", unlocked: stamped >= 1, mark: "01" },
    { title: "Pathfinder", detail: "Selesaikan 5 misi", unlocked: stamped >= 5, mark: "05" },
    { title: "Story explorer", detail: "Selesaikan 10 misi", unlocked: stamped >= 10, mark: "10" },
    { title: "Full journey", detail: "Selesaikan semua 18 misi", unlocked: stamped >= QUESTS.length, mark: "18" },
    { title: "Three-day rhythm", detail: "Bangun streak 3 hari", unlocked: stats.bestStreak >= 3, mark: "3D" },
    { title: "One-week rhythm", detail: "Bangun streak 7 hari", unlocked: stats.bestStreak >= 7, mark: "7D" },
    { title: "Review keeper", detail: "Selesaikan 10 review", unlocked: stats.reviewSessionsCompleted >= 10, mark: "10R" },
    { title: "All-round learner", detail: "Latih keenam kemampuan", unlocked: Object.keys(SKILLS).every((key) => (skillStats[key]?.attempts || 0) > 0), mark: "6/6" },
  ];
  const badgeMarkup = badges.map((badge) => '<article class="sq-badge ' + (badge.unlocked ? "is-unlocked" : "is-locked") + '"><span>' +
    (badge.unlocked ? icon("trophy") : icon("lock")) + '</span><div><strong>' + esc(badge.title) + '</strong><small>' + esc(badge.detail) +
    '</small></div><b>' + badge.mark + '</b></article>').join("");
  const skillMarkup = Object.entries(SKILLS).map(([key, title]) => {
    const item = skillStats[key] ?? { attempts: 0, correct: 0 };
    const attempts = Number(item.attempts) || 0;
    const accuracy = attempts ? Math.round((Number(item.correct) || 0) / attempts * 100) : 0;
    return '<li><div><strong>' + esc(title) + '</strong><small>' + attempts + ' latihan · ' + (attempts ? accuracy + '% akurasi' : 'belum dimulai') +
      '</small></div><div class="sq-meter"><span style="width:' + Math.min(100, accuracy) + '%"></span></div></li>';
  }).join("");
  const items = QUESTS.map((quest) => {
    const status = completed(quest.id) ? "Selesai" : read("checkpoint." + quest.id) ? "Sedang dilatih" : available(quest) ? "Belum dimulai" : "Terkunci";
    return "<li><div><strong>" + esc(quest.goal) + '</strong><br><small lang="en">' + esc(quest.level + " · " + quest.title) +
      "</small></div><small>" + status + "</small></li>";
  }).join("");
  setContent(screen("Skill Passport", '<div class="sq-passport-summary"><div><p class="sq-kicker">YOUR PROGRESS</p><h2>' + stamped + ' / ' + QUESTS.length +
    ' missions completed</h2><p>Streak terbaik ' + stats.bestStreak + ' hari · ' + stats.totalStudySessions + ' sesi belajar tercatat.</p></div>' +
    '<div class="sq-passport-xp"><strong>' + xpTotal() + '</strong><span>total XP</span></div></div>' +
    '<section class="sq-passport-section"><h2>Achievement shelf</h2><div class="sq-badge-grid">' + badgeMarkup + '</div></section>' +
    '<section class="sq-passport-section"><h2>Skill mastery</h2><ul class="sq-passport-skills">' + skillMarkup + '</ul></section>' +
    '<section class="sq-passport-section"><h2>Mission stamps</h2><ul class="passport-list">' + items + '</ul></section>' +
    actions(primary("Lanjut belajar", "#levels") + quiet("Review yang jatuh tempo", "#review"))), focus);
}

function renderSettings(focus) {
  const stats = getStudyStats();
  const goals = [1, 2, 3].map((goal) => '<button type="button" class="sq-goal-option" data-goal="' + goal + '" aria-pressed="' +
    (stats.dailyGoal === goal) + '"><strong>' + goal + '</strong><span>' + (goal === 1 ? "Santai" : goal === 2 ? "Seimbang" : "Fokus") + '</span></button>').join("");
  setContent(screen("Pengaturan progres", '<section class="sq-settings-block"><p class="sq-kicker">YOUR ROUTINE</p><h2>Target belajar harian</h2>' +
    '<p>Pilih jumlah sesi belajar yang realistis untuk rutinitasmu. Bonus +20 XP diberikan sekali saat target tercapai.</p>' +
    '<div class="sq-goal-options" role="group" aria-label="Pilih target harian">' + goals + '</div></section>' +
    '<section class="sq-settings-block"><h2>Penyimpanan progres</h2><p>Progres misi, streak, XP, hasil placement, dan jadwal review tersimpan pada browser ini. Reset hanya menghapus data English Sidequest di perangkat ini.</p>' +
    action("Reset progres English", "request-reset", "outline") + '</section>' +
    '<dialog class="card screen sq-reset-dialog" id="reset-dialog" aria-labelledby="reset-heading"><h2 id="reset-heading">Reset progres English?</h2>' +
    "<p>XP, cap, streak, hasil tes, dan jadwal review di perangkat ini akan dihapus.</p>" +
    '<form method="dialog"><div class="action-row"><button class="button button-outline" autofocus value="cancel">Batal</button>' +
    '<button class="button button-primary" id="confirm-reset" value="reset">Reset progres</button></div></form></dialog>'), focus);
}

function renderRoute(focus = false) {
  const [tab, id] = route();
  const isAnchor = tab === "levels" || tab === "workspace";
  if (focus && !isAnchor) window.scrollTo({ top: 0, behavior: "instant" });
  if (tab !== "quest") currentQuest = null;
  if (tab !== "review") { reviewId = null; reviewFeedback = null; }
  if (tab === "quest" && byId.has(id)) startQuest(byId.get(id), focus);
  else if (tab === "placement") renderPlacement(focus);
  else if (tab === "placement-result") renderPlacementResult(focus);
  else if (tab === "review") renderReview(focus);
  else if (tab === "passport") renderPassport(focus);
  else if (tab === "settings") renderSettings(focus);
  else {
    renderHome(focus && !isAnchor);
    if (isAnchor) requestAnimationFrame(() => document.getElementById(tab)?.scrollIntoView());
  }
}

function updateTokens() {
  const bank = [...root.querySelectorAll("[data-token]")];
  const chosen = currentQuest.tokens;
  bank.forEach((button, index) => { button.disabled = chosen.includes(index); });
  root.querySelector("#token-answer").innerHTML = chosen.map((index) =>
    '<button type="button" class="button button-outline" data-remove-token="' + index + '" lang="en">' +
    esc(bank[index].textContent) + "</button>").join("");
  root.querySelector("#built-answer").value = chosen.map((index) => bank[index].textContent).join(" ");
  root.querySelector('form[data-form="quest"] button[type="submit"]').disabled = chosen.length !== bank.length;
}

function playPhrase(name) {
  if (phraseAudio) phraseAudio.pause();
  phraseAudio = new Audio("audio/" + name + ".mp3");
  const status = root.querySelector("#phrase-status");
  status.textContent = "";
  phraseAudio.play().catch(() => { status.textContent = "Audio tidak bisa diputar. Coba tekan Dengar lagi."; });
}

function startSprint(button) {
  const label = root.querySelector("#sprint-clock");
  const ends = Date.now() + 30_000;
  button.disabled = true;
  function tick() {
    const remaining = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
    label.textContent = remaining ? remaining + " detik" : "Waktu habis. Kamu masih bisa menjawab.";
    if (!remaining) clearInterval(sprintTimer);
  }
  sprintTimer = setInterval(tick, 200);
  tick();
  root.querySelector("#typed-answer")?.focus();
}

root.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.goal) {
    setDailyGoal(Number(button.dataset.goal));
    renderSettings(true);
  } else if (button.dataset.level) {
    level = button.dataset.level;
    persist("selectedLevel", level);
    renderHome(false);
    root.querySelector('[data-level][aria-pressed="true"]')?.focus();
  } else if (button.dataset.phrase) {
    playPhrase(button.dataset.phrase);
  } else if (button.dataset.token !== undefined) {
    currentQuest.tokens.push(Number(button.dataset.token));
    updateTokens();
    const next = root.querySelector("[data-token]:not(:disabled)") ?? root.querySelector('button[type="submit"]');
    next?.focus();
  } else if (button.dataset.removeToken !== undefined) {
    currentQuest.tokens = currentQuest.tokens.filter((index) => index !== Number(button.dataset.removeToken));
    const index = button.dataset.removeToken;
    updateTokens();
    root.querySelector('[data-token="' + index + '"]')?.focus();
  } else if (button.id === "confirm-reset") {
    storageNote.hidden = reset();
    level = "Pre-A1";
    placement = null;
    goto("#home");
  } else {
    switch (button.dataset.action) {
      case "start-placement": startPlacement(); break;
      case "skip-placement": level = "Pre-A1"; persist("selectedLevel", level); goto("#levels"); break;
      case "start-sprint": startSprint(button); break;
      case "skip-listening": nextPlacementSkill({ level: null }); break;
      case "quest-next": nextQuest(); break;
      case "restart-quest": {
        const { quest } = currentQuest;
        currentQuest = null;
        startQuest(quest, true);
        break;
      }
      case "next-review": reviewFeedback = null; reviewId = null; renderReview(true); break;
      case "request-reset": root.querySelector("#reset-dialog").showModal(); break;
    }
  }
});

root.addEventListener("submit", (event) => {
  const form = event.target;
  if (!form.dataset.form) return;
  event.preventDefault();
  switch (form.dataset.form) {
    case "placement": gradePlacement(form); break;
    case "self": finishPlacement(form); break;
    case "quest": gradeQuest(form); break;
    case "review": gradeReview(form); break;
  }
});

window.addEventListener("hashchange", () => renderRoute(true));
window.addEventListener("storage", () => updateNavigation());
window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);
updateNetworkStatus();
renderRoute();