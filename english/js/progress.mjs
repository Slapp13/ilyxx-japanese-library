export const XP_PER_QUEST = 50;
const PREFIX = "ilyxx.english-sidequest.v1.";
const intervals = [1, 3, 7, 14, 30];
const shadow = new Map();
const kalender = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
});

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
