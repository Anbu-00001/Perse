// A long-term-care pharmacy's "shortened expiration dates" sheet (2023; sweep 2026-12-09):
// "vials - 31 days / pen - 14 days" and short mix names such as "Novolog 70/30".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };
import { stateOf } from '../src/frontend/summary.js';

const catalog = buildCatalog(defaultCatalog);
const offline = () => labelService({ store: memoryStore(), fetch: async () => { throw new Error('offline'); }, copy });
const row = (a, b) => `<table><tbody><tr><th>Brand Name</th><th>After Accessing Insulin for First Use</th></tr><tr><td>${a}</td><td>${b}</td></tr></tbody></table>`;
const check = async (body) => (await checkPage({ pageId: 'p', title: 'Abridged list of medications with shortened expiration dates', body }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-09T12:00:00Z') })).findings;
const show = (f) => JSON.stringify(f.map((x) => [stateOf(x), x.product?.name, x.raw, x.message?.slice(0, 120)]));

test('"vials - 31 days / pen - 14 days" gives each number the form before it', async () => {
  const f = await check(row('Humulin-N', 'vials - 31 days / pen - 14 days'));
  assert.deepEqual(f.map(stateOf), ['right', 'right'], show(f));
});

test('the same split with the numbers swapped catches both', async () => {
  const f = await check(row('Humulin-N', 'vials - 14 days / pen - 31 days'));
  assert.deepEqual(f.map(stateOf).sort(), ['risk', 'waste'], show(f));
});

test('"Pens/vials 28 days" keeps both forms on the one number', async () => {
  const f = await check(row('Humalog', 'Pens/vials 28 days'));
  assert.deepEqual(f.map(stateOf), ['right'], show(f));
});

test('"Novolog 70/30" is NovoLog Mix 70/30', async () => {
  const hits = findProducts(catalog, 'Novolog 70/30');
  assert.deepEqual(hits.map((h) => h.name), ['NovoLog Mix 70/30']);
  const f = await check(row('Novolog 70/30', 'vials - 28 days / pen - 14 days'));
  assert.deepEqual(f.map(stateOf), ['right', 'right'], show(f));
});

test('"Humalog 75/25" and "Humalog 50/50" are the Humalog mixes', () => {
  assert.deepEqual(findProducts(catalog, 'Humalog 75/25').map((h) => h.name), ['Humalog Mix75/25']);
  assert.deepEqual(findProducts(catalog, 'Humalog 50/50').map((h) => h.name), ['Humalog Mix50/50']);
});

test('a ratio the brand has no mix for is still not the plain brand', () => {
  assert.deepEqual(findProducts(catalog, 'Humalog 70/30'), []);
});
