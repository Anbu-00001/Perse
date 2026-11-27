import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterCheckRetry, dailyRetries, QUICK_RETRIES, DAILY_FOR_MS } from '../src/app/retry.js';

const mem = () => {
  const m = new Map();
  return { m, store: { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); } },
    listKeys: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
};
const down = { pageId: '7', findings: [{ id: 'a', raw: '14 days', code: 'LABEL_UNAVAILABLE' }] };
const fine = { pageId: '7', findings: [{ id: 'a', raw: '14 days', code: null }] };

test('an unreadable label is tried again three times, 15 minutes apart, then left to the daily watch', async () => {
  const { m, store } = mem();
  const q = [];
  const enqueue = async (body, opts) => { q.push({ body, opts }); };
  const t = 1_000_000;
  for (let attempt = 0; attempt < QUICK_RETRIES; attempt += 1) {
    assert.equal(await afterCheckRetry({ record: down, attempt, store, enqueue, now: () => t + attempt }), 'quick');
    assert.deepEqual(q.at(-1), { body: { kind: 'check-page', pageId: '7', reason: 'label could not be read', attempt: attempt + 1 }, opts: { delayInSeconds: 900 } });
  }
  assert.equal(await afterCheckRetry({ record: down, attempt: QUICK_RETRIES, store, enqueue }), 'daily');
  assert.equal(q.length, QUICK_RETRIES, 'no fourth quick retry');
  assert.deepEqual([m.get('retry:7').since, m.get('retry:7').tries], [t, 4], 'the first failure time is kept');
  assert.equal(await afterCheckRetry({ record: fine, store, enqueue }), 'cleared');
  assert.equal(m.has('retry:7'), false);
  assert.equal(await afterCheckRetry({ record: fine, store, enqueue }), null);
});

test('the daily watch re-checks waiting pages for a week, then gives up', async () => {
  const { m, store, listKeys } = mem();
  const q = [];
  const now = () => 10 * DAILY_FOR_MS;
  m.set('retry:1', { pageId: '1', since: now() - 1000 });
  m.set('retry:2', { pageId: '2', since: now() - DAILY_FOR_MS - 1 });
  const out = await dailyRetries({ store, listKeys, enqueue: async (b) => { q.push(b); }, now });
  assert.deepEqual(out, { queued: 1, gaveUp: ['2'] });
  assert.deepEqual(q.map((b) => b.pageId), ['1']);
  assert.equal(m.has('retry:2'), false);
  assert.equal(m.has('retry:1'), true);
});

test('a page whose label history was only partly read is tried again too', async () => {
  const { store } = mem();
  const q = [];
  const partly = { pageId: '8', findings: [{ id: 'b', raw: '14 days', code: null, verdict: 'stale', versionsFailed: 1 }] };
  assert.equal(await afterCheckRetry({ record: partly, store, enqueue: async (b) => { q.push(b); } }), 'quick');
  assert.equal(q.length, 1);
});

test('a check keeps the count of label versions it could not read on the finding', async () => {
  const { checkPage } = await import('../src/app/check.js');
  const { buildCatalog } = await import('../src/products/catalog.js');
  const { default: cat } = await import('../src/products/default-catalog.json', { with: { type: 'json' } });
  const labels = { verdict: async () => ({ verdict: 'stale', message: 'm', versionsRead: 2, versionsFailed: 1, current: null }) };
  const rec = await checkPage({ pageId: '8', title: '', body: '<p>Enbrel prefilled syringe: room temperature up to 14 days.</p>' }, { catalog: buildCatalog(cat), labels, store: mem().store });
  assert.equal(rec.findings[0].versionsFailed, 1);
});
