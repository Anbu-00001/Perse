// Open test T3 (2026-12-03): a manufacturer's own public page for health
// professionals, read against the live Fiasp label (version 18, saved here).
// The page was right; Perse called its 18 days wrong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parseSpl } from '../src/resolver/spl.js';
import { resolveClaim, STATUS } from '../src/resolver/resolve.js';

const label = parseSpl(gunzipSync(readFileSync(new URL('./fixtures/labels-gz/fiasp-v18.xml.gz', import.meta.url))).toString('utf8'));
const check = (text, days) => resolveClaim({ text, days, at: text.lastIndexOf(`${days} `) }, label);

test('"if unopened but stored outside the fridge, begin in-use storage for 18 days" is the unopened room-temperature line', () => {
  assert.ok(label.lines.some((l) => /PumpCart.*Not in-use \(unopened\) Room Temperature.*18 days/.test(l.quote)), 'fixture still has the row');
  const r = check('Fiasp PumpCart Not in use (unopened): If unopened but stored outside of refrigerated conditions up to 86°F, begin in-use storage for a maximum of 18 days.', 18);
  assert.equal(r.status, STATUS.CURRENT, r.message);
  const pen = check('Fiasp PenFill: If unopened but stored outside of refrigerated conditions up to 86°F, begin in-use storage for a maximum of 28 days.', 28);
  assert.equal(pen.status, STATUS.CURRENT, pen.message);
});

test('18 days in the pump is still wrong: the label allows 4', () => {
  const r = check('Fiasp PumpCart in use (opened) in the pump at up to 98.6°F: replace after 18 days.', 18);
  assert.notEqual(r.status, STATUS.CURRENT, r.message);
  // "begin in-use" without an unopened clause before it keeps its in-use reading.
  const r2 = check('Fiasp PumpCart: begin in-use storage in the pump, at up to 98.6°F, for a maximum of 18 days.', 18);
  assert.notEqual(r2.status, STATUS.CURRENT, r2.message);
  // At room temperature too: opened, the PumpCart keeps 4 days, so 18 is wrong.
  // Without the unopened clause the 18 days must not be read as the unopened line.
  const r3 = check('Fiasp PumpCart: once opened, begin in-use storage at room temperature for a maximum of 18 days.', 18);
  assert.notEqual(r3.status, STATUS.CURRENT, r3.message);
});

test('a product named after the number in the same sentence is the product; one in the next sentence is not', async () => {
  const { findClaims } = await import('../src/page/claims.js');
  const { buildCatalog } = await import('../src/products/catalog.js');
  const catalog = buildCatalog(JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')));
  const claim = (body) => findClaims({ title: 'FAQ', body }, catalog)[0];
  assert.equal(claim('<p>After first use (up to 56 days): Ozempic pen should be stored at room temperature or in a refrigerator.</p>').product?.name, 'Ozempic');
  const next = claim('<p>Insulin pens: store at room temperature for up to 28 days. Humalog is covered on another page.</p>');
  assert.equal(next.product, null, 'a product in the next sentence is not used');
  // Found live on MCP (2026-12-03): with an earlier sentence naming Fiasp, the 56 days went to Fiasp.
  const para = findClaims({ title: 'FAQ', body: '<p>Fiasp PumpCart: begin in-use storage for a maximum of 18 days. After first use (up to 56 days): Ozempic pen should be stored at room temperature.</p>' }, catalog);
  assert.deepEqual(para.map((c) => [c.raw, c.product?.name]), [['18 days', 'Fiasp'], ['56 days', 'Ozempic']]);
});
