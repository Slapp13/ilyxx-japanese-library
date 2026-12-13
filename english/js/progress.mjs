export const XP_PER_QUEST = 50;
export const XP_PER_DAILY_GOAL = 20;
const PREFIX = "ilyxx.english-sidequest.v1.";
const intervals = [1, 3, 7, 14, 30];
const shadow = new Map();
const kalender = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
});
const validDay = /^\d{4}-\d{2}-\d{2}$/;

export function read(key, fallback = null) {
  if (shadow.has(key)) return shadow.get(key);
  try {
    const stored = localStorage.getItem(PREFIX + key);
    if (stored !== null) return JSON.parse(stored);
  } catch { /* The current session can still use the in-memory copy. */ }
  return fallback;
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    shadow.delete(key);
    return true;
  } catch {
    shadow.set(key, value);
    return false;
  }
}

export function reset() {
  shadow.clear();
  try {
    Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).forEach((key) => localStorage.removeItem(key));
    return true;
  } catch { return false; }
}

export function dayLabel(now = new Date()) {
  const parts = Object.fromEntries(kalender.formatToParts(now).map(({ type, value }) => [type, value]));
  return parts.year + "-" + parts.month + "-" + parts.day;
}

function addDays(day, count) {
  const midnight = new Date(day + "T00:00:00Z");
  midnight.setUTCDate(midnight.getUTCDate() + count);
  return midnight.toISOString().slice(0, 10);
}

function normalizeGoal(value) {
  const goal = Number(value);
  return [1, 2, 3].includes(goal) ? goal : 1;
}

function consecutiveDays(days) {
  let best = 0;
  let run = 0;
  let previous = null;
  for (const day of days) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

export function getStudyStats(today = dayLabel()) {
  const storedSessions = read("studySessions", {});
  const sessions = storedSessions && typeof storedSessions === "object" ? storedSessions : {};
  const activityDays = Object.keys(sessions)
    .filter((day) => validDay.test(day) && Array.isArray(sessions[day]) && sessions[day].length > 0)
    .sort();
  const daySet = new Set(activityDays);
  const activeToday = daySet.has(today);
  const sessionIdsToday = Array.isArray(sessions[today]) ? sessions[today] : [];
  let cursor = activeToday ? today : addDays(today, -1);
  let currentStreak = 0;
  while (daySet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index - 6);
    return { date, active: daySet.has(date), label: new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z")) };
  });
  const weeklyActiveDays = week.filter((item) => item.active).length;
  const weeklySessions = week.reduce((total, item) => total + (Array.isArray(sessions[item.date]) ? sessions[item.date].length : 0), 0);
  return {
    activityDays,
    activeToday,
    currentStreak,
    bestStreak: Math.max(Number(read("bestStreak", 0)) || 0, consecutiveDays(activityDays)),
    sessionIdsToday,
    dailySessions: sessionIdsToday.length,
    dailyGoal: normalizeGoal(read("dailyGoal", 1)),
    dailyGoalComplete: sessionIdsToday.length >= normalizeGoal(read("dailyGoal", 1)),
    dailyBonusXP: Math.max(0, Number(read("dailyBonusXP", 0)) || 0),
    reviewSessionsCompleted: Math.max(0, Number(read("reviewSessionsCompleted", 0)) || 0),
    totalStudySessions: Math.max(0, Number(read("totalStudySessions", 0)) || 0),
    weeklyActiveDays,
    weeklySessions,
    week,
  };
}

export function setDailyGoal(value) {
  const goal = normalizeGoal(value);
  save("dailyGoal", goal);
  return goal;
}

export function recordStudySession(sessionId, today = dayLabel()) {
  if (!sessionId || typeof sessionId !== "string") return { ...getStudyStats(today), added: false, bonusAwarded: false };
  const storedSessions = read("studySessions", {});
  const sessions = storedSessions && typeof storedSessions === "object" ? storedSessions : {};
  const todaySessions = Array.isArray(sessions[today]) ? sessions[today].slice() : [];
  const added = !todaySessions.includes(sessionId);
  if (added) todaySessions.push(sessionId);
  sessions[today] = todaySessions;
  const cutoff = addDays(today, -400);
  for (const day of Object.keys(sessions)) if (!validDay.test(day) || day < cutoff) delete sessions[day];
  save("studySessions", sessions);

  if (added) {
    save("totalStudySessions", (Number(read("totalStudySessions", 0)) || 0) + 1);
    if (sessionId.startsWith("review:")) save("reviewSessionsCompleted", (Number(read("reviewSessionsCompleted", 0)) || 0) + 1);
  }

  const days = Object.keys(sessions).filter((day) => validDay.test(day) && Array.isArray(sessions[day]) && sessions[day].length > 0).sort();
  const best = Math.max(Number(read("bestStreak", 0)) || 0, consecutiveDays(days));
  save("bestStreak", best);

  const goal = normalizeGoal(read("dailyGoal", 1));
  const bonusDays = Array.isArray(read("dailyBonusDays", [])) ? read("dailyBonusDays", []) : [];
  let bonusAwarded = false;
  if (todaySessions.length >= goal && !bonusDays.includes(today)) {
    bonusDays.push(today);
    save("dailyBonusDays", bonusDays.slice(-400));
    save("dailyBonusXP", (Number(read("dailyBonusXP", 0)) || 0) + XP_PER_DAILY_GOAL);
    bonusAwarded = true;
  }
  return { ...getStudyStats(today), added, bonusAwarded };
}

export function getSkillStats() {
  const stats = read("skillStats", {});
  return stats && typeof stats === "object" ? stats : {};
}

export function recordSkillResult(skill, correct) {
  if (!skill) return getSkillStats();
  const stats = getSkillStats();
  const previous = stats[skill] ?? { attempts: 0, correct: 0, streak: 0, bestStreak: 0 };
  const streak = correct ? (Number(previous.streak) || 0) + 1 : 0;
  stats[skill] = {
    attempts: (Number(previous.attempts) || 0) + 1,
    correct: (Number(previous.correct) || 0) + (correct ? 1 : 0),
    streak,
    bestStreak: Math.max(Number(previous.bestStreak) || 0, streak),
    lastPracticed: dayLabel(),
  };
  save("skillStats", stats);
  return stats;
}

export function reviewSchedule(previous, correct, today = dayLabel()) {
  const step = correct ? Math.min(intervals.length - 1, (previous?.step ?? -1) + 1) : 0;
  return { step, next: addDays(today, intervals[step]) };
}

export function normalize(answer) {
  return String(answer).normalize("NFKC").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function accepted(item, reply) {
  if (item.type === "match") return item.pairs.every((pair, index) => pair.meaning === reply[index]);
  const normalized = normalize(reply);
  return normalized !== "" && [item.answer, ...(item.alternatives ?? [])].some((value) => normalize(value) === normalized);
}

export function shuffle(entries, seed) {
  const mixed = entries.slice();
  let hash = 2166136261;
  for (const letter of seed) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  for (let index = mixed.length - 1; index > 0; index -= 1) {
    hash = Math.imul(hash, 1664525) + 1013904223;
    const other = (hash >>> 0) % (index + 1);
    [mixed[index], mixed[other]] = [mixed[other], mixed[index]];
  }
  return mixed;
}

export function placementDecision(level, score) {
  if (level === "A1") {
    if (score <= 1) return { next: "Pre-A1" };
    if (score === 3) return { next: "A2" };
    return { level: "A1" };
  }
  if (level === "A2") return { level: score >= 2 ? "A2" : "A1" };
  return { level: "Pre-A1" };
}


// Additive economy API. Existing v1 progress keys and callers remain unchanged.
export const MAX_HEARTS = 5;
export const HEART_REGEN_MS = 4 * 60 * 60 * 1000;
export const HEART_REFILL_GEMS = 350;

function readEconomy(now = Date.now()) {
  const stored = read("economy", null);
  const valid = stored && typeof stored === "object" && !Array.isArray(stored);
  const hearts = valid ? Math.max(0, Math.min(MAX_HEARTS, Math.floor(Number(stored.hearts) || 0))) : MAX_HEARTS;
  const gems = valid ? Math.max(0, Math.floor(Number(stored.gems) || 0)) : 0;
  const updatedAt = valid && Number.isFinite(Number(stored.updatedAt)) ? Number(stored.updatedAt) : now;
  const state = { hearts, gems, updatedAt };

  if (state.hearts < MAX_HEARTS && now >= state.updatedAt) {
    const gained = Math.floor((now - state.updatedAt) / HEART_REGEN_MS);
    if (gained > 0) {
      state.hearts = Math.min(MAX_HEARTS, state.hearts + gained);
      state.updatedAt = state.hearts === MAX_HEARTS ? now : state.updatedAt + gained * HEART_REGEN_MS;
    }
  }

  if (!valid || state.hearts !== hearts || state.gems !== gems || state.updatedAt !== updatedAt) save("economy", state);
  return state;
}

export function getEconomyStats(now = Date.now()) {
  const state = readEconomy(now);
  const nextHeartAt = state.hearts < MAX_HEARTS ? state.updatedAt + HEART_REGEN_MS : null;
  return {
    ...state,
    maxHearts: MAX_HEARTS,
    refillCost: HEART_REFILL_GEMS,
    nextHeartAt,
    nextHeartInMs: nextHeartAt === null ? 0 : Math.max(0, nextHeartAt - now),
  };
}

export function spendHeart(now = Date.now()) {
  const state = readEconomy(now);
  if (state.hearts <= 0) return { ...getEconomyStats(now), spent: false };
  const updatedAt = state.hearts === MAX_HEARTS ? now : state.updatedAt;
  save("economy", { ...state, hearts: state.hearts - 1, updatedAt });
  return { ...getEconomyStats(now), spent: true };
}

export function awardGems(amount, now = Date.now()) {
  const awarded = Math.max(0, Math.floor(Number(amount) || 0));
  const state = readEconomy(now);
  if (awarded > 0) save("economy", { ...state, gems: state.gems + awarded });
  return { ...getEconomyStats(now), awarded };
}

export function refillHearts(now = Date.now()) {
  const state = readEconomy(now);
  if (state.hearts === MAX_HEARTS) return { ...getEconomyStats(now), success: false, reason: "full" };
  if (state.gems < HEART_REFILL_GEMS) return { ...getEconomyStats(now), success: false, reason: "insufficient-gems" };
  save("economy", { hearts: MAX_HEARTS, gems: state.gems - HEART_REFILL_GEMS, updatedAt: now });
  return { ...getEconomyStats(now), success: true, reason: null };
}
export function restoreHeart(now = Date.now()) {
  const state = readEconomy(now);
  if (state.hearts >= MAX_HEARTS) return { ...getEconomyStats(now), restored: false };
  const hearts = state.hearts + 1;
  save("economy", { ...state, hearts, updatedAt: hearts === MAX_HEARTS ? now : state.updatedAt });
  return { ...getEconomyStats(now), restored: true };
}