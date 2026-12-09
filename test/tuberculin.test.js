// The tuberculin skin-test vials (Tubersol, Aplisol). A long-term-care storage audit
// sheet (PharMerica, April 2026) lists "TB solution: 30 days, refrigerated".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };
import { stateOf } from '../src/frontend/summary.js';

const catalog = buildCatalog(defaultCatalog);
const offline = () => labelService({ store: memoryStore(), fetch: async () => { throw new Error('offline'); }, copy });
const check = async (body) => (await checkPage({ pageId: 'p', title: 'Medication storage audit', body }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-09T12:00:00Z') })).findings;
const show = (f) => JSON.stringify(f.map((x) => [stateOf(x), x.raw, x.message?.slice(0, 120)]));

test('Tubersol kept 30 days once opened agrees with its label', async () => {
  const f = await check('<p>TB solution (Tubersol): 30 days, refrigerated, once opened.</p>');
  assert.deepEqual(f.map(stateOf), ['right'], show(f));
});

test('Tubersol thrown out at 28 days once opened is waste', async () => {
  const f = await check('<p>TB solution (Tubersol): 28 days, refrigerated, once opened.</p>');
  assert.deepEqual(f.map(stateOf), ['waste'], show(f));
});

test('Aplisol discarded 30 days after first use agrees with its label', async () => {
  const f = await check('<p>Aplisol: discard 30 days after first use.</p>');
  assert.deepEqual(f.map(stateOf), ['right'], show(f));
});
