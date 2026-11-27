import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from '@xmldom/xmldom';
import { buildCatalog, findProducts, entryFromLabelDoc } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const first = (text) => findProducts(catalog, text)[0] ?? null;

// Found by the AI-answer study (2026-11-26): "Humulin R U-100 vial" was read
// as Humulin 70/30, because U-100 counted as a variant and "Humulin" (the
// 70/30 label's name without its ratio) matched instead.
test('U-100 is the standard strength: "Humulin R U-100" is Humulin R', () => {
  assert.equal(first('Humulin R U-100 vial: room temperature for 31 days.').setId, 'b519bd83-038c-4ec5-a231-a51ec5cc291f');
});

test('U-500 is still a different product', () => {
  assert.match(first('Humulin R U-500 vial: 40 days.').name, /U-500/);
});

test('a premix family name alone is not the premix', () => {
  assert.equal(first('Humulin vial, opened: 31 days.'), null);
  assert.equal(first('Novolin vial, opened: 42 days.'), null);
  assert.equal(first('Novolin 70/30 vial, opened: 42 days.').setId, '508a2763-3cb7-4be5-9e53-544e84cd9b1f');
  assert.equal(first('Novolin R vial, opened: 42 days.').setId, 'aee7f1f3-612c-4027-8ce9-4fd1f41eed71');
});

const doc = (names) => new DOMParser().parseFromString(`<document><setId root="s1"/>${names.map((n) => `<manufacturedProduct><name>${n}</name></manufacturedProduct>`).join('')}</document>`, 'text/xml');

test('a fixed-ratio combination keeps its bare name; a premix does not', () => {
  assert.ok(entryFromLabelDoc(doc(['Soliqua 100/33']), 'k').names.includes('Soliqua'));
  assert.ok(entryFromLabelDoc(doc(['Xultophy 100/3.6']), 'k').names.includes('Xultophy'));
  const premix = entryFromLabelDoc(doc(['Humulin 70/30', 'Humulin 70/30 KwikPen']), 'k').names;
  assert.ok(!premix.includes('Humulin'), premix.join(', '));
  assert.ok(premix.includes('Humulin 70/30'));
});
