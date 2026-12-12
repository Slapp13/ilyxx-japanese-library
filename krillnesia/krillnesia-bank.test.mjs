import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK as LEGACY_BANK } from './bank.mjs';
import { BANK_EXTRA, BANK_EXTRA_RELEASE_DATE } from './bank-extra.mjs';
import { ACTIVE_BANK, LEGACY_BANK as LEGACY_ACTIVE_BANK, bankForDate, bankVersionForDate, bankForRun, bankVersionForRun } from './bank-active.mjs';
import { matchAnswer, normalize } from './rules.mjs';
import { selectPrompts, PACKS } from './local-api.mjs';

const byId = (bank, id) => bank.find(question => question.id === id);

test('bank release keeps the legacy archive and activates exactly 300 new questions', () => {
  assert.equal(LEGACY_BANK.length, 129);
  assert.equal(BANK_EXTRA.length, 300);
  assert.equal(ACTIVE_BANK.length, 429);
  assert.equal(LEGACY_ACTIVE_BANK.length, 129);
  assert.equal(bankForDate('2026-12-11').length, 129);
  assert.equal(bankForDate(BANK_EXTRA_RELEASE_DATE).length, 429);
  assert.equal(bankVersionForDate('2026-12-11'), 1);
  assert.equal(bankVersionForDate(BANK_EXTRA_RELEASE_DATE), 2);
});

test('new bank contains 25 categories with 12 questions each', () => {
  const counts = Object.groupBy(BANK_EXTRA, question => question.category);
  assert.equal(Object.keys(counts).length, 25);
  for (const [category, questions] of Object.entries(counts)) assert.equal(questions.length, 12, category);
});

test('active bank has unique IDs, question text, answers and aliases', () => {
  assert.equal(new Set(ACTIVE_BANK.map(question => question.id)).size, ACTIVE_BANK.length);
  assert.equal(new Set(ACTIVE_BANK.map(question => normalize(question.text))).size, ACTIVE_BANK.length);
  for (const question of ACTIVE_BANK) {
    const keys = question.answers.flatMap(answer => [answer.answer, ...(answer.aliases || [])]).map(normalize);
    assert.equal(keys.every(Boolean), true, question.id);
    assert.equal(new Set(keys).size, keys.length, question.id);
  }
});

test('known variants are accepted exactly, including short answers and symbols', () => {
  const si = byId(ACTIVE_BANK, 'id-0043').answers;
  const languages = byId(ACTIVE_BANK, 'id-0047').answers;
  assert.equal(matchAnswer('Metre', si)?.answer, 'Meter');
  assert.equal(matchAnswer('kg', si)?.answer, 'Kilogram');
  assert.equal(matchAnswer('A', si)?.answer, 'Ampere');
  assert.equal(matchAnswer('K', si)?.answer, 'Kelvin');
  assert.equal(matchAnswer('Mol', si)?.answer, 'Mol');
  assert.equal(matchAnswer('C#', languages)?.answer, 'C sharp');
  assert.equal(matchAnswer('C sharp', languages)?.answer, 'C sharp');
  assert.equal(matchAnswer('C++', languages)?.answer, 'C++');
  assert.equal(matchAnswer('C plus plus', languages)?.answer, 'C++');
  assert.equal(matchAnswer('Go', languages)?.answer, 'Go');
  assert.equal(matchAnswer('Golang', languages)?.answer, 'Go');
  assert.equal(matchAnswer('Java Script', languages)?.answer, 'JavaScript');
});

test('typos are corrected only when one canonical answer is the unique nearest match', () => {
  const si = byId(ACTIVE_BANK, 'id-0043').answers;
  const languages = byId(ACTIVE_BANK, 'id-0047').answers;
  assert.equal(matchAnswer('Kelvn', si)?.answer, 'Kelvin');
  assert.equal(matchAnswer('Kelvn', si)?.correction, true);
  assert.equal(matchAnswer('Javascrip', languages)?.answer, 'JavaScript');
  assert.equal(matchAnswer('Javascrip', languages)?.correction, true);
  assert.equal(matchAnswer('mlo', si), null, 'short typo must not be guessed');
  assert.equal(matchAnswer('G', languages), null, 'single-letter unknown must not be guessed');
  assert.equal(matchAnswer('jango', [{ answer: 'mango', aliases: [] }, { answer: 'tango', aliases: [] }]), null, 'equidistant fuzzy matches must be rejected');
  assert.equal(matchAnswer('shared', [{ answer: 'Alpha', aliases: ['shared'] }, { answer: 'Beta', aliases: ['shared'] }]), null, 'ambiguous exact aliases must be rejected');
});

test('daily and themed prompt selection uses the correct dated bank', () => {
  const oldPrompts = selectPrompts('archive-smoke', null, '2026-12-11');
  const newPrompts = selectPrompts('release-smoke', null, '2026-12-12');
  assert.equal(oldPrompts.length, 7);
  assert.equal(newPrompts.length, 7);
  assert.ok(oldPrompts.every(prompt => Number(prompt.id.slice(3)) <= 129));
  assert.equal(new Set(newPrompts.map(prompt => prompt.category)).size, 7);
  for (const pack of PACKS) {
    const prompts = selectPrompts('pack-smoke-' + pack.id, pack.id, '2026-12-12');
    assert.equal(prompts.length, 7, pack.id);
    assert.ok(prompts.every(prompt => pack.categories.includes(prompt.category)), pack.id);
  }
});

test('saved runs without a bankVersion remain on the legacy bank on release day', () => {
  const preUpdateRun = { date: '2026-12-12', mode: 'daily', prompts: [] };
  const postUpdateRun = { date: '2026-12-12', mode: 'daily', bankVersion: 2, prompts: [] };
  assert.equal(bankVersionForRun(preUpdateRun), 1);
  assert.equal(bankForRun(preUpdateRun).length, 129);
  assert.equal(bankVersionForRun(postUpdateRun), 2);
  assert.equal(bankForRun(postUpdateRun).length, 429);
  assert.equal(bankVersionForRun({ date: '2026-12-11' }), 1);
});
