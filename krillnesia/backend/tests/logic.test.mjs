import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PARTY_SIZES, FUSE_MIN_MS, FUSE_MAX_MS, FUSE_FLOOR_MS,
  fuseAfterPass, randomFuseMs, selectPartyPrompts, validatePartySize,
  validateUsername, normalizeAnswer, publicSnapshot,
} from '../src/logic.mjs';

test('room sizes match the public party choices', () => {
  assert.deepEqual(PARTY_SIZES, [2, 3, 4, 5, 6, 8, 9, 10]);
  assert.equal(validatePartySize('2'), 2);
  assert.throws(() => validatePartySize(7));
});

test('shared fuse starts within 10-30 seconds', () => {
  assert.equal(randomFuseMs(() => 0), FUSE_MIN_MS);
  assert.equal(randomFuseMs(() => 0.999999), FUSE_MAX_MS);
  assert.ok(FUSE_MIN_MS <= randomFuseMs() && randomFuseMs() <= FUSE_MAX_MS);
});

test('passing preserves the fuse unless fewer than eight seconds remain', () => {
  assert.equal(fuseAfterPass(18_000), 18_000);
  assert.equal(fuseAfterPass(8_000), 8_000);
  assert.equal(fuseAfterPass(7_999), FUSE_FLOOR_MS);
  assert.equal(fuseAfterPass(0), FUSE_FLOOR_MS);
});

test('party prompt selection is deterministic and has seven unique questions', () => {
  const a = selectPartyPrompts('room-a', '2026-12-11');
  const b = selectPartyPrompts('room-a', '2026-12-11');
  assert.equal(a.length, 7);
  assert.deepEqual(a.map((q) => q.id), b.map((q) => q.id));
  assert.equal(new Set(a.map((q) => q.id)).size, 7);
  assert.ok(a.every((q) => q.text && q.answers.length));
});

test('username validation is strict and normalized', () => {
  assert.equal(validateUsername('Penyelam_7'), 'penyelam_7');
  assert.throws(() => validateUsername('ab'));
  assert.throws(() => validateUsername('admin'));
  assert.throws(() => validateUsername('nama orang'));
});

test('answer normalization handles Indonesian punctuation and accents', () => {
  assert.equal(normalizeAnswer('  DKI-Jakarta!  '), 'dkijakarta');
  assert.equal(normalizeAnswer('C++ & C#'), 'cplusplusdancsharp');
});

test('public room snapshot never exposes answer keys', () => {
  const snapshot = publicSnapshot({
    id: 'r1', code: 'ABCD', status: 'playing', mode: 'quick', visibility: 'public', maxPlayers: 2,
    players: [{ id: 'p1', name: 'Satu', hearts: 3, score: 10, rareProgress: 10, alive: true, online: true, ready: true }],
    prompts: [{ id: 'q1', category: 'geografi', text: 'Sebutkan provinsi.', answers: [{ answer: 'Jawa Barat' }] }],
    promptIndex: 0, currentHolderId: 'p1', fuseEndsAt: Date.now() + 10000,
  });
  assert.equal(snapshot.prompt.text, 'Sebutkan provinsi.');
  assert.equal('answers' in snapshot.prompt, false);
  assert.equal('answers' in snapshot.players[0], false);
});
