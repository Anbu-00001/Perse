// The byline asks again until the result it shows is final.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldPoll } from '../src/frontend/poll.js';

test('the byline keeps asking until the check after a fix replaces the record', () => {
  assert.equal(shouldPoll(null), false);
  assert.equal(shouldPoll({ error: 'x' }), false);
  assert.equal(shouldPoll({ progress: {} }), true, 'no record yet');
  assert.equal(shouldPoll({ record: { findings: [] }, rechecking: true }), true, 'an older checker');
  assert.equal(shouldPoll({ record: { findings: [{ id: 'a' }, { id: 'b', fixed: { from: '14 days', to: '30 days' } }] } }), true, 'a person just changed a number');
  assert.equal(shouldPoll({ record: { findings: [{ id: 'a' }] } }), false, 'final');
});

test('the byline polls on shouldPoll and starts counting again after an action', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(src, /if \(!shouldPoll\(data\) \|\| tries >= WAIT_TRIES\) return undefined;/);
  assert.match(src, /await ask\(name, payload\); setTries\(0\); await load\(\);/);
});
