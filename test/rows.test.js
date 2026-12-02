import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findClaims } from '../src/page/claims.js';
import { buildCatalog } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const table = (head, rows, heading = '') => `${heading ? `<h2>${heading}</h2>` : ''}<table><tbody><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const raws = (page) => findClaims(page, catalog).map((c) => c.raw);

// Blind judge 5 (2026-12-01): "Humira | 40 mg every other week | 16 weeks" came out "patient risk".
test('a dosing table is not read as storage limits', () => {
  assert.deepEqual(raws({ title: 'Humira dosing', body: table(['Drug', 'Dose', 'Duration'], [['Humira', '40 mg every other week', '16 weeks'], ['Humira', '40 mg', 'every 14 days']]) }), []);
});

test('a storage table counts when its headers, the heading above it, or the page title say so', () => {
  assert.deepEqual(raws({ title: 'Team notes', body: table(['Product', 'Out of the refrigerator'], [['Enbrel prefilled syringe', 'up to 14 days']]) }), ['14 days']);
  assert.deepEqual(raws({ title: 'Team notes', body: table(['Product', 'Days'], [['Enbrel prefilled syringe', '14 days']], 'Room temperature storage') }), ['14 days']);
  assert.deepEqual(raws({ title: 'Insulin storage chart', body: table(['Product', 'Days'], [['Lantus pen', '28 days']]) }), ['28 days']);
});
