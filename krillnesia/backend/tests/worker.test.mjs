import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.mjs';

test('health endpoint is namespaced and public', async () => {
  const response = await worker.fetch(new Request('https://ilyxx.dev/api/krillnesia/health'), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, service: 'krillnesia-online', version: '1.0.0' });
});

test('unrelated routes are not intercepted', async () => {
  const response = await worker.fetch(new Request('https://ilyxx.dev/api/daily'), {});
  assert.equal(response.status, 404);
});
