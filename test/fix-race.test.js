// JSM run 7 (2026-12-15): the Perse agent changed 6 numbers in a row, and each
// change queued a re-check. A re-check that read the record before the next
// change wrote its older list of changes back, so the byline listed 4 of 6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { FIXED_REASON } from '../src/app/handlers.js';
import labelCopy from '../src/products/label-copy.json' with { type: 'json' };
import cat from '../src/products/default-catalog.json' with { type: 'json' };

const body = readFileSync(new URL('./fixtures/jsm6-article.html', import.meta.url), 'utf8');
const change = (n) => ({ by: 'acct-1', at: `2026-12-15T16:12:0${n}Z`, product: 'rozanolixizumab-noli', from: '30 days', to: '20 days', labelVersion: 11, pageVersion: n + 1 });

async function run(opts) {
  const m = new Map();
  const reads = [];
  const store = { get: async (k) => { reads.push(k); return structuredClone(m.get(k)); }, set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); } };
  const labels = labelService({ store: { get: async () => undefined, set: async () => {}, delete: async () => {} }, fetch: async () => { throw new Error('offline'); }, copy: labelCopy });
  // The record as the re-check read it (one change), and as it is now (three).
  const before = { pageId: '7', findings: [], fixes: [change(1)] };
  m.set('page:7', { ...before, fixes: [change(1), change(2), change(3)] });
  const log = console.log; console.log = () => {};
  try {
    const rec = await checkPage({ pageId: '7', title: 'Vial', body }, { catalog: buildCatalog(cat), labels, store, now: () => Date.parse('2026-12-15T16:12:10Z'), previous: before, ...opts });
    return { rec, reads: reads.filter((k) => k === 'page:7').length };
  } finally { console.log = log; }
}

test('the re-check a fix queues keeps changes made while it ran', async () => {
  const { rec, reads } = await run({ freshFixes: true });
  assert.equal(rec.fixes.length, 3);
  assert.equal(reads, 1, 'one read, just before writing');
});

test('other checks use the record the caller read, with no second read', async () => {
  const { rec, reads } = await run({});
  assert.deepEqual(rec.fixes, [change(1)]);
  assert.equal(reads, 0);
  assert.equal(FIXED_REASON, 'number fixed by a person', 'the words the owner comment shows');
});
