// Markup nested thousands deep overflowed the page walk (found 2026-11-27 by a
// size test): the page must still give its numbers, read as plain text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageSegments } from '../src/page/claims.js';

test('a page nested 6,000 tags deep is read as plain text, not dropped', () => {
  const deep = `${'<div>'.repeat(6000)}<p>Enbrel prefilled syringe: room temperature up to 14 days</p>${'</div>'.repeat(6000)}<p>Humira pen: 14 days</p>`;
  const segs = pageSegments(deep);
  assert.deepEqual(segs.map((s) => s.text), ['Enbrel prefilled syringe: room temperature up to 14 days', 'Humira pen: 14 days']);
});

test('a normal page still uses the tree walk (rows keep their header)', () => {
  const segs = pageSegments('<table><tr><th>Product</th><th>Room temperature</th></tr><tr><td>Enbrel</td><td>14 days</td></tr></table>');
  assert.equal(segs[0].kind, 'row');
  assert.match(segs[0].text, /Room temperature: 14 days/);
});

import { findClaims } from '../src/page/claims.js';
import { buildCatalog } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

test('chart storage words: ambient, CRT, excursion', () => {
  const catalog = buildCatalog(defaultCatalog);
  for (const s of ['Enbrel: ambient up to 14 days', 'Enbrel: CRT 14 days', 'Enbrel excursion allowed: 14 days']) {
    assert.equal(findClaims({ body: `<p>${s}</p>`, title: '' }, catalog).length, 1, s);
  }
  assert.equal(findClaims({ body: '<p>Enbrel: take once a week for 14 days</p>', title: '' }, catalog).length, 0, 'a dosing line is not a storage line');
});
