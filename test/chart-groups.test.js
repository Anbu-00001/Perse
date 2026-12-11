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

test('a chart\'s generic and brand columns name one medicine, not two', () => {
  const body = '<table><tbody><tr><th>Generic</th><th>Brand</th><th>Storage Opened</th></tr>'
    + '<tr><td>Semaglutide</td><td>Ozempic</td><td>56 days - Room temperature</td></tr>'
    + '<tr><td>Liraglutide</td><td>Victoza</td><td>30 days - Room temperature</td></tr></tbody></table>';
  assert.deepEqual(findClaims({ title: 'GLP-1 Agonist Storage Chart', body }, catalog).map((c) => [c.raw, c.product?.name ?? null, c.named ?? null]), [
    ['56 days', 'Ozempic', null], ['30 days', 'Victoza', null],
  ]);
  // The brand column after the number (full run 2026-12-12: HF4 survived without this).
  const after = '<table><tbody><tr><th>Generic</th><th>Storage Opened</th><th>Brand</th></tr>'
    + '<tr><td>Semaglutide</td><td>56 days - Room temperature</td><td>Ozempic</td></tr></tbody></table>';
  assert.equal(findClaims({ title: 'GLP-1 Agonist Storage Chart', body: after }, catalog)[0].product?.name, 'Ozempic');
  // Two brands of one generic stay two.
  const two = findClaims({ title: 'Storage chart', body: '<p>Semaglutide (Ozempic, Wegovy) pens: 28 days at room temperature.</p>' }, catalog);
  assert.equal(two[0].product, null);
  assert.equal(two[0].named?.length, 2);
});

test('in one cell, a generic beside its brand still names more than the brand', () => {
  const body = '<table><tbody><tr><th>Product</th><th>Room temperature</th></tr><tr><td>Prolia and other denosumab products</td><td>up to 30 days</td></tr></tbody></table>';
  const c = findClaims({ title: 'Storage chart', body }, catalog);
  assert.equal(c[0].product, null);
});
