// A dropped connection is tried again once, then given up: an endless retry
// would hang every check while DailyMed is down (LF10, CI run 2026-12-10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { net, versionHistory } from '../src/dailymed/client.js';

test('a failing DailyMed request is tried net.tries times, then the error is thrown', async () => {
  const saved = { ...net };
  net.waitMs = 0;
  let calls = 0;
  const fetchImpl = async () => { calls += 1; if (calls > 5) return new Response('{}'); throw new Error('connection reset'); };
  try {
    await assert.rejects(versionHistory(fetchImpl, 'abc'), /connection reset/);
    assert.equal(calls, net.tries);
  } finally { Object.assign(net, saved); }
});
