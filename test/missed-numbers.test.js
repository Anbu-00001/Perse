// Round 8 blind judge, B3 and B5: numbers Perse passed over in silence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findClaims } from '../src/page/claims.js';
import { findDurations } from '../src/resolver/durations.js';
import { buildCatalog } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const claims = (body, title = 'Storage chart') => findClaims({ title, body }, catalog).map((c) => `${c.product?.name ?? (c.named ?? []).map((n) => n.name).join('+')}=${c.days}`);

test('a bare number under a column that names the unit is that many days', () => {
  assert.deepEqual(claims('<table><tbody><tr><th>Medicine</th><th>Days at room temperature</th></tr><tr><td>Humira pen</td><td>14</td></tr></tbody></table>'), ['Humira=14']);
  assert.deepEqual(claims('<table><tbody><tr><th>Product</th><th>Room temperature limit (weeks)</th></tr><tr><td>Lantus pen</td><td>4</td></tr></tbody></table>'), ['Lantus=28']);
  assert.deepEqual(claims('<table><tbody><tr><th>Product</th><th>Days or weeks</th></tr><tr><td>Lantus pen</td><td>4</td></tr></tbody></table>'), [], 'two units: no guess');
  assert.deepEqual(claims('<table><tbody><tr><th>Product</th><th>Strength</th></tr><tr><td>Lantus pen</td><td>100</td></tr></tbody></table>'), []);
});

test('an action item and a heading are read as lines', () => {
  assert.deepEqual(claims('<ac:task-list><ac:task><ac:task-status>incomplete</ac:task-status><ac:task-body>Tell patients Enbrel syringes keep 14 days at room temperature</ac:task-body></ac:task></ac:task-list>'), ['ENBREL=14']);
  assert.deepEqual(claims('<h2>Humira pen: 14 days at room temperature</h2><p>See the leaflet.</p>', 'FAQ'), ['Humira=14']);
});

test('"28 (twenty-eight) days" and "42 calendar days"', () => {
  assert.deepEqual(findDurations('up to 28 (twenty-eight) days').map((d) => [d.days, d.raw]), [[28, '28 (twenty-eight) days']]);
  assert.deepEqual(findDurations('42 calendar days after opening').map((d) => d.days), [42]);
  assert.deepEqual(findDurations('14 consecutive days').map((d) => d.days), [14]);
});

test('an inline list gives each number to the product just before it', () => {
  assert.deepEqual(claims('<p>After opening: Lantus 28 days, Toujeo 56 days, Tresiba 56 days, Levemir 42 days.</p>'), ['Lantus=28', 'TOUJEO=56', 'Tresiba=56', 'Levemir=42']);
  // One number for two products is still one number for two products.
  assert.deepEqual(claims('<p>Lantus and Toujeo pens: 28 days after opening.</p>'), ['Lantus+TOUJEO=28']);
});

import { hiddenParts } from '../src/page/claims.js';
import { emptyNote, hiddenNote } from '../src/frontend/summary.js';
import { describe } from '../src/app/rovo.js';

test('pictures, files, diagrams and included parts are counted, and "nothing found" says they were not read', () => {
  const body = '<p>Storage</p><ac:image><ri:attachment ri:filename="chart.png"/></ac:image><img src="x"/><ac:structured-macro ac:name="viewpdf"><ac:parameter ac:name="name"><ri:attachment ri:filename="leaflet.pdf"/></ac:parameter></ac:structured-macro><ac:structured-macro ac:name="drawio"></ac:structured-macro><ac:structured-macro ac:name="excerpt-include"></ac:structured-macro><ac:structured-macro ac:name="info"></ac:structured-macro>';
  const h = hiddenParts(body);
  assert.deepEqual(h, { picture: 2, file: 1, diagram: 1, 'included part': 1 });
  assert.equal(hiddenNote(h), 'Not read: 2 pictures, 1 file, 1 diagram and 1 included part. Numbers in them were not checked.');
  assert.match(emptyNote([], 'this page', h), /^No storage numbers were found in the text of this page\. Not read: 2 pictures/);
  assert.equal(emptyNote([], 'this page', {}), 'No storage numbers were found on this page.');
  assert.match(describe([], { hidden: { picture: 1 } }), /Not read: 1 picture\./);
  assert.equal(describe([], {}), 'No storage or handling numbers with a known product were found.');
});
