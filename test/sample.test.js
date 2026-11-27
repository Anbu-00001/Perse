import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sampleBody } from '../src/app/sample.js';
import { findClaims } from '../src/page/claims.js';
import { buildCatalog } from '../src/products/catalog.js';

const catalog = buildCatalog(JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')));

test('the sample page gives nine numbers, each with a product Perse knows', () => {
  const claims = findClaims({ title: 'Clinic refrigerator chart', body: sampleBody() }, catalog);
  assert.equal(claims.length, 9);
  assert.ok(claims.every((c) => c.product?.setId), claims.filter((c) => !c.product?.setId).map((c) => c.raw).join(', '));
  assert.deepEqual(claims.map((c) => c.days), [14, 14, 28, 14, 31, 28, 28, 28, 56]);
});
