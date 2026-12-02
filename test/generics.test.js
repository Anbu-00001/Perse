import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import { findClaims } from '../src/page/claims.js';
import { checkPage } from '../src/app/check.js';
import { VERDICT } from '../src/history/timeline.js';

const catalog = buildCatalog([
  { key: 'enbrel', setId: 'ENB', names: ['Enbrel'], generics: ['etanercept'] },
  { key: 'humalog', setId: 'HUM', names: ['Humalog'], generics: ['insulin lispro'] },
  { key: 'admelog', setId: 'ADM', names: ['Admelog'], generics: ['insulin lispro'] },
]);

test('a generic name carried by one label finds that label', () => {
  const [c] = findClaims({ title: 't', body: '<p>Etanercept single-dose prefilled syringe: room temperature, 14 days.</p>' }, catalog);
  assert.equal(c.product.setId, 'ENB');
});

test('a biosimilar ("etanercept-szzs") is not the product named "etanercept"', () => {
  assert.equal(findProducts(catalog, 'etanercept-szzs syringe 14 days').length, 0);
  assert.equal(findProducts(catalog, 'etanercept syringe 14 days').length, 1);
});

const store = () => { const m = new Map(); return { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; };
const page = { pageId: 'P', title: 't', body: '<p>Insulin lispro vial: in use at room temperature, 28 days.</p>' };

test('a generic several labels carry is current only if it is current for every one', async () => {
  const all = { verdict: async () => ({ verdict: VERDICT.CURRENT, current: { label: { version: 3 } } }) };
  const rec = await checkPage(page, { catalog, labels: all, store: store() });
  assert.equal(rec.findings[0].verdict, VERDICT.CURRENT);
  assert.equal(rec.findings[0].code, 'MATCHES_EVERY_LABEL');
});

test('when the labels disagree, a person decides, with each answer listed', async () => {
  const split = { verdict: async (c, setId) => ({ verdict: setId === 'HUM' ? VERDICT.CURRENT : VERDICT.STALE, current: { label: { version: 3 } } }) };
  const rec = await checkPage(page, { catalog, labels: split, store: store() });
  const f = rec.findings[0];
  assert.equal(f.verdict, VERDICT.NEEDS_MANUAL);
  assert.equal(f.code, 'PRODUCT_AMBIGUOUS');
  assert.match(f.message, /right for Humalog; wrong for Admelog/);
});

import { DOMParser } from '@xmldom/xmldom';
import { genericNamesFromLabelXml } from '../src/products/catalog.js';

test('generic names come without salts too, and never as diluents or swabs', () => {
  const xml = '<doc><genericMedicine><name>Enoxaparin Sodium</name></genericMedicine><genericMedicine><name>isopropyl alcohol</name></genericMedicine><genericMedicine><name>Sterile Water</name></genericMedicine></doc>';
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  assert.deepEqual(genericNamesFromLabelXml(doc).sort(), ['enoxaparin', 'enoxaparin sodium']);
});

test('when the number is wrong for every label the generic name could mean, it is flagged', async () => {
  const none = { verdict: async (c, setId) => ({ verdict: setId === 'HUM' ? VERDICT.STALE : VERDICT.NOT_IN_LABEL, current: { label: { version: 3 } } }) };
  const rec = await checkPage(page, { catalog, labels: none, store: store() });
  assert.equal(rec.findings[0].verdict, VERDICT.NOT_IN_LABEL);
  assert.equal(rec.findings[0].code, 'WRONG_FOR_EVERY_LABEL');
});
