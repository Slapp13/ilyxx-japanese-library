import { GAME_NAMES, LEVELS, PLACEMENT, QUESTS, SKILLS } from "./content.mjs";
import { XP_PER_QUEST, accepted, dayLabel, placementDecision, read, reset, reviewSchedule, save, shuffle } from "./progress.mjs";

const root = document.getElementById("workspace");
const storageNote = document.getElementById("storage-note");
const byId = new Map(QUESTS.map((quest) => [quest.id, quest]));
const objectiveSkills = ["vocabulary", "grammar", "reading", "listening"];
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
const route = () => location.hash.slice(1).split("/");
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

function setContent(html, focus = false) {
  stopMedia();
  root.innerHTML = html;
  updateNavigation();
  if (focus) root.querySelector("h1")?.focus({ preventScroll: true });
}

function updateNavigation() {
  const count = QUESTS.filter(({ id }) => completed(id)).length;
  const due = dueReviews().length;
  document.getElementById("nav-xp").textContent = count * XP_PER_QUEST + " XP";
  document.getElementById("nav-review-count").textContent = due ? "(" + due + ")" : "";
  const [current] = route();
  for (const link of document.querySelectorAll(".quest-header nav a")) {
    const tab = link.hash.slice(1);
    const active = tab === current || tab === "home" && current !== "review" && current !== "passport";
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}

function renderHome(focus) {
  const selected = LEVELS.find(({ id }) => id === level) ?? LEVELS[0];
  level = selected.id;
  const choices = QUESTS.filter((quest) => quest.level === level && available(quest));
  const seed = Number(dayLabel().replaceAll("-", ""));
  const today = choices[seed % choices.length];
  const resume = byId.get(read("resume"));
  const results = read("placement");
  const unitNames = [...new Set(QUESTS.filter((quest) => quest.level === level).map((quest) => quest.unit))];
  const buttons = LEVELS.map((item) => '<button class="button button-outline" type="button" data-level="' +
    esc(item.id) + '" aria-pressed="' + (item.id === level) + '">' + esc(item.id) + "</button>").join("");
  const units = unitNames.map((unit) => '<article class="card unit-card"><h3>' + esc(unit) + "</h3>" +
    QUESTS.filter((quest) => quest.level === level && quest.unit === unit).map((quest) => {
      const info = completed(quest.id) ? "Selesai" : quest.bossOf ? "Boss Battle" : "Misi cerita";
      if (!available(quest)) return '<div class="quest-item"><strong lang="en">' + esc(quest.title) + "</strong><small>Terkunci · selesaikan misi sebelumnya</small></div>";
      return '<a class="quest-item" href="' + hrefQuest(quest.id) + '"><strong lang="en">' + esc(quest.title) +
        "</strong><small>" + info + "</small></a>";
    }).join("") + "</article>").join("");
  const skillList = Object.entries(SKILLS).map(([key, title]) => {
    const result = results?.skills?.[key];
    const display = result?.level
      ? esc(result.level) + (result.self ? "<span>Penilaian diri</span>" : "")
      : '<span>Belum dinilai</span>';
    return "<li><span>" + esc(title) + "</span><strong>" + display + "</strong></li>";
  }).join("");
  const homeActions = resume && available(resume)
    ? primary("Lanjutkan misi", hrefQuest(resume.id)) + quiet("Cek level", "#placement")
    : primary("Find Your Level", "#placement") + quiet("Quick Play", hrefQuest(today.id));

  setContent('<section class="quest-home-hero"><div><h1 tabindex="-1" lang="en">English<br>Sidequest<span>.</span></h1>' +
    '<p>Belajar bahasa Inggris lewat misi, mini-game, dan percakapan sehari-hari.</p>' + actions(homeActions) +
    '</div><article class="todays-quest"><p class="eyebrow" lang="en">Today’s Quest</p><h2 lang="en">' + esc(today.title) +
    "</h2><p>" + esc(today.level) + " · " + esc(today.goal) + '</p><a href="' + hrefQuest(today.id) +
    '">Mulai misi <span aria-hidden="true">↗</span></a></article></section>' +
    '<section class="path-panel" id="levels"><div class="path-heading"><div><h2>Jalur belajar</h2><p>' +
    esc(selected.description) + '</p></div><div class="level-tabs" role="group" aria-label="Pilih tingkat belajar">' + buttons +
    '</div></div><div class="journey-grid">' + units + "</div></section>" +
    '<section class="path-panel"><div class="path-heading"><h2>Kemampuanmu</h2></div><ul class="skills-list">' +
    skillList + '</ul><div class="side-actions">' + quiet("Buka Skill Passport", "#passport") +
    quiet("Review kosakata", "#review") + quiet(results ? "Lihat hasil cek level" : "Cek level", results ? "#placement-result" : "#placement") +
    "</div></section>", focus);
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
  const status = info.passed ? "Tepat" : "Coba lagi";
  const button = !info.passed && item.type === "write" && nextKey === "quest-next" ? "Coba lagi" : "Lanjut";
  return '<div class="note-box result-feedback ' + (info.passed ? "good" : "retry") + '" role="status" tabindex="-1" id="answer-feedback">' +
    "<strong>" + status + "</strong>" + (reaction ? "<p>" + esc(reaction) + "</p>" : "") +
    (item.feedback ? "<p>" + esc(item.feedback) + "</p>" : "") + matches + "</div>" + action(button, nextKey);
}

function renderQuest(focus = false) {
  const { quest, step, result, feedback } = currentQuest;
  const label = quest.level + " · " + (quest.bossOf ? GAME_NAMES.boss : quest.unit);
  const bar = '<progress class="quest-stepbar" value="' + Math.min(quest.activities.length + 2, step + 1) +
    '" max="' + (quest.activities.length + 2) + '" aria-label="Langkah misi"></progress>';
  let body;
  if (result) {
    if (!result.passed) {
      body = "<p>Capai minimal 75% soal latihan untuk menyelesaikan Boss Battle.</p>" +
        actions(action("Ulangi Boss Battle", "restart-quest") + quiet("Kembali ke jalur", "#levels"));
    } else {
      body = "<p>" + (result.fresh ? "Misi selesai. Kamu mendapat " + XP_PER_QUEST + " XP." : "Latihan selesai.") + "</p>" +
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
  if (!passed && item.type !== "write") {
    persist("review." + quizId(quest, step - 2), reviewSchedule(null, false));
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
    state.result = { passed, fresh };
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
  reviewFeedback = { item, reply, passed };
  renderReview(true);
}

function renderPassport(focus) {
  const stamped = QUESTS.filter(({ id }) => completed(id)).length;
  const items = QUESTS.map((quest) => {
    const status = completed(quest.id) ? "Terbuka" : read("checkpoint." + quest.id) ? "Sedang dilatih" : "Terkunci";
    return "<li><div><strong>" + esc(quest.goal) + '</strong><br><small lang="en">' + esc(quest.level + " · " + quest.title) +
      "</small></div><small>" + status + "</small></li>";
  });
  setContent(screen("Skill Passport", "<p>" + stamped + " dari " + QUESTS.length +
    ' cap diperoleh dari misi yang diselesaikan.</p><ul class="passport-list">' + items.join("") + "</ul>" +
    primary("Lanjut belajar", "#levels")), focus);
}

function renderSettings(focus) {
  setContent(screen("Pengaturan progres", "<p>Progres misi, hasil placement, dan jadwal review tersimpan pada browser ini.</p>" +
    action("Reset progres English", "request-reset", "outline") +
    '<dialog class="card screen" id="reset-dialog" aria-labelledby="reset-heading"><h2 id="reset-heading">Reset progres English?</h2>' +
    "<p>XP, cap, hasil tes, dan jadwal review di perangkat ini akan dihapus.</p>" +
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
  if (button.dataset.level) {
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
renderRoute();
