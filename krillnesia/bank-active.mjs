import { BANK as SOURCE_LEGACY_BANK, BANK_VERSION as LEGACY_BANK_VERSION } from './bank.mjs';
import { BANK_EXTRA, BANK_EXTRA_VERSION, BANK_EXTRA_RELEASE_DATE, BANK_PATCHES } from './bank-extra.mjs';
import { normalize } from './rules.mjs';
import { BANK_V3, BANK_V3_RELEASE_DATE } from './bank-v3-expansion.mjs';
export { BANK_V3_RELEASE_DATE };

export const BANK_RELEASE_DATE = BANK_EXTRA_RELEASE_DATE;
export const V2_BANK_VERSION = Math.max(LEGACY_BANK_VERSION + 1, BANK_EXTRA_VERSION);
export const ACTIVE_BANK_VERSION = 3;

function applyPatch(question) {
  const patch = BANK_PATCHES[question.id] || {};
  const used = new Set();
  const answers = [];
  for (const answer of question.answers || []) {
    const answerKey = normalize(answer.answer);
    if (!answerKey || used.has(answerKey)) continue;
    used.add(answerKey);
    const aliases = [];
    for (const alias of [...(answer.aliases || []), ...(patch.aliases?.[answer.answer] || [])]) {
      const key = normalize(alias);
      if (!key || used.has(key)) continue;
      used.add(key);
      aliases.push(alias);
    }
    answers.push({ ...answer, aliases });
  }
  for (const answer of patch.addAnswers || []) {
    const key = normalize(answer.answer);
    if (!key || used.has(key)) continue;
    used.add(key);
    const aliases = [];
    for (const alias of answer.aliases || []) {
      const aliasKey = normalize(alias);
      if (!aliasKey || used.has(aliasKey)) continue;
      used.add(aliasKey);
      aliases.push(alias);
    }
    answers.push({ ...answer, aliases });
  }
  return { ...question, answers };
}

export const LEGACY_BANK = SOURCE_LEGACY_BANK;
export const V2_BANK = [...LEGACY_BANK.map(applyPatch), ...BANK_EXTRA];
export const ACTIVE_BANK = BANK_V3;
export const BANK = ACTIVE_BANK;
export const BANK_VERSION = ACTIVE_BANK_VERSION;

export function bankVersionForDate(date) {
  const day = String(date).slice(0, 10);
  return day < BANK_RELEASE_DATE ? LEGACY_BANK_VERSION : day < BANK_V3_RELEASE_DATE ? V2_BANK_VERSION : ACTIVE_BANK_VERSION;
}

// Existing saved runs predate bankVersion and must remain on the legacy bank,
// even when their calendar date equals the release date.
export function bankVersionForRun(run) {
  const version = Number(run?.bankVersion);
  return version === ACTIVE_BANK_VERSION || version === V2_BANK_VERSION ? version : LEGACY_BANK_VERSION;
}

export function bankForVersion(version) {
  return Number(version) === ACTIVE_BANK_VERSION ? ACTIVE_BANK : Number(version) === V2_BANK_VERSION ? V2_BANK : LEGACY_BANK;
}

export function bankForRun(run) {
  return bankForVersion(bankVersionForRun(run));
}

export function bankForDate(date) {
  return bankForVersion(bankVersionForDate(date));
}

export const BANK_STATS = Object.freeze({
  legacyQuestions: LEGACY_BANK.length,
  addedQuestions: BANK_EXTRA.length,
  activeQuestions: ACTIVE_BANK.length,
  releaseDate: BANK_V3_RELEASE_DATE,
  v2ReleaseDate: BANK_RELEASE_DATE,
  version: ACTIVE_BANK_VERSION
});
