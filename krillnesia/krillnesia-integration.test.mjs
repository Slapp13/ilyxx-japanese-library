import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVE_BANK, bankVersionForDate } from './bank-active.mjs';
import { matchAnswer } from './rules.mjs';
import { localApi, PACKS } from './local-api.mjs';

test('every canonical answer and registered alias is accepted by the matcher', () => {
  let checked = 0;
  for (const question of ACTIVE_BANK) {
    for (const entry of question.answers) {
      for (const spelling of [entry.answer, ...(entry.aliases || [])]) {
        const matched = matchAnswer(spelling, question.answers);
        assert.ok(matched, `${question.id}: expected acceptance for ${spelling}`);
        assert.equal(matched.answer, entry.answer, `${question.id}: wrong canonical answer for ${spelling}`);
        assert.equal(matched.correction, false, `${question.id}: exact alias must not trigger correction`);
        checked++;
      }
    }
  }
  assert.ok(checked >= 5000, `expected at least 5000 answer variants, got ${checked}`);
});

test('local API starts a new-bank practice game and preserves legacy archive dates', async () => {
  const fresh = await localApi('/start', { mode: 'practice' });
  assert.equal(fresh.bankVersion, bankVersionForDate(fresh.date));
  assert.equal(fresh.prompts.length, 7);
  const archive = await localApi('/start', { mode: 'archive', date: '2026-12-11' });
  assert.equal(archive.bankVersion, 1);
  assert.equal(archive.prompts.length, 7);
  assert.ok(archive.prompts.every(prompt => Number(prompt.id.slice(3)) <= 129));
  const releaseArchive = await localApi('/start', { mode: 'archive', date: '2026-12-12' });
  assert.equal(releaseArchive.bankVersion, 2);
});

test('local API starts every themed pack from its configured categories', async () => {
  for (const pack of PACKS) {
    const run = await localApi('/start', { mode: 'pack', pack: pack.id });
    assert.equal(run.bankVersion, bankVersionForDate(run.date), pack.id);
    assert.equal(run.prompts.length, 7, pack.id);
    assert.ok(run.prompts.every(prompt => pack.categories.includes(prompt.category)), pack.id);
  }
});

test('local API accepts a correct submitted answer in a live practice round', async () => {
  const run = await localApi('/start', { mode: 'practice' });
  const question = ACTIVE_BANK.find(item => item.id === run.prompts[0].id);
  assert.ok(question, 'selected question must exist in the active bank');
  const answer = question.answers[0];
  const spelling = answer.aliases?.[0] || answer.answer;
  const priorOffset = globalThis.__selamTestOffset || 0;
  globalThis.__selamTestOffset = Math.max(priorOffset, run.roundStart - Date.now() + 5);
  try {
    const response = await localApi('/answer', { runId: run.runId, round: 0, answer: spelling });
    assert.equal(response.result.answer, answer.answer);
    assert.ok(response.result.score > 0);
    assert.equal(response.state.round, 1);
  } finally {
    globalThis.__selamTestOffset = priorOffset;
  }
});
