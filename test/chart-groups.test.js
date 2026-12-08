// A diabetes educator's insulin chart (the 2025 edition, read 2026-12-08)
// names each insulin on a row of its own and lists the forms under it, and
// spells the human insulins "NPH Humulin" and "Novolin Regular".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findClaims } from '../src/page/claims.js';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const chart = (rows) => `<table><tbody><tr><th>Product Name/Type</th><th>Expiration when opened, stored at room temp up to 86 F</th><th>Pens per Box</th></tr>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td><td></td></tr>`).join('')}</tbody></table>`;
const read = (rows) => findClaims({ title: 'Insulin Storage and Dispensing Info', body: chart(rows) }, catalog).map((c) => [c.raw, c.product?.name ?? null, c.productFrom]);

test('a form row is about the medicine named on the row above it', () => {
  assert.deepEqual(read([['NPH Humulin', ''], ['-Vial', '42 Days'], ['-Pen', '14 Days']]), [
    ['42 Days', 'Humulin N', 'parent'], ['14 Days', 'Humulin N', 'parent'],
  ]);
});

test('a row naming a medicine and a form starts a group for the rows under it', () => {
  assert.deepEqual(read([['Novolin Regular -Vial', '42 Days'], ['-Flex Pen', '28 Days']]), [
    ['42 Days', 'Novolin R', 'row'], ['28 Days', 'Novolin R', 'parent'],
  ]);
});

test('the group ends at a row that is not a form row', () => {
  assert.deepEqual(read([['Glulisine (Apidra)', ''], ['-Vial', '28 Days'], ['Afrezza inhaler', '15 days'], ['-Pen', '28 Days']]).map((x) => x[1]), ['Apidra', null, null]);
});

test('a header row ends the group', () => {
  const body = `<table><tbody><tr><th>Product</th><th>Days at room temperature</th></tr><tr><td>Lantus</td><td></td></tr><tr><th>Product</th><th>Days at room temperature</th></tr><tr><td>-Vial</td><td>28 days</td></tr></tbody></table>`;
  assert.equal(findClaims({ title: 'Insulin storage', body }, catalog)[0]?.product ?? null, null);
});

test('NPH and Regular spell out Humulin N and R, Novolin N and R', () => {
  const names = (t) => findProducts(catalog, t).map((p) => p.name);
  assert.deepEqual(names('NPH Humulin'), ['Humulin N']);
  assert.deepEqual(names('Humulin NPH'), ['Humulin N']);
  assert.deepEqual(names('NPH Novolin'), ['Novolin N']);
  assert.deepEqual(names('Humulin Regular'), ['Humulin R']);
  assert.deepEqual(names('Novolin Regular'), ['Novolin R']);
  assert.deepEqual(names('Humulin N'), ['Humulin N']);
});

test('a form row without a dash still belongs to the medicine above it', () => {
  assert.deepEqual(read([['Enbrel', ''], ['Prefilled syringe', '14 days'], ['Vial', '14 days']]).map((x) => x[1]), ['ENBREL', 'ENBREL']);
});
