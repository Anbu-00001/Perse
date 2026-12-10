// A second name in brackets restates the first: one product, named once. These
// rules had no direct test, and CI mutation run 48547630350 (2026-12-10) showed
// that breaking them failed nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const named = (t) => findProducts(catalog, t).map((h) => h.name);

test('a brand with its generic in brackets is the brand, once: "Prolia (denosumab)", "Taltz (ixekizumab)"', () => {
  assert.deepEqual(named('Prolia (denosumab): 30 days'), ['Prolia']);
  assert.deepEqual(named('Taltz (ixekizumab): 5 days'), ['TALTZ']);
});

test('a generic with its brand in brackets is the brand, once: "denosumab (Prolia)", "ixekizumab (Taltz)"', () => {
  assert.deepEqual(named('denosumab (Prolia): 30 days'), ['Prolia']);
  assert.deepEqual(named('ixekizumab (Taltz): 5 days'), ['TALTZ']);
});

test('two brand names of one label, the second in brackets, are one product: "Toujeo (Toujeo Max)"', () => {
  assert.deepEqual(named('Toujeo (Toujeo Max): 56 days'), ['TOUJEO']);
});
