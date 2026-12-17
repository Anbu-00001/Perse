// A clinical-trial site's injectable diabetes chart (2022; sweep 2026-12-09), typed
// as a product | storage table. Uses Perse's dated copy of DailyMed, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };
import { stateOf } from '../src/frontend/summary.js';

const catalog = buildCatalog(defaultCatalog);
const offline = () => labelService({ store: memoryStore(), fetch: async () => { throw new Error('offline'); }, copy });
const row = (a, b) => `<table><tbody><tr><th>Insulin</th><th>Expiration Guidelines</th></tr><tr><td>${a}</td><td>${b}</td></tr></tbody></table>`;
const check = async (body) => (await checkPage({ pageId: 'p', title: 'Injectable diabetes medications', body }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-09T12:00:00Z') })).findings;
const show = (f) => JSON.stringify(f.map((x) => [stateOf(x), x.raw, x.message?.slice(0, 120)]));

test('"28 days Vials & 14 days Pen" gives each number its own form', async () => {
  const f = await check(row('NovoLog Mix 70/30', 'FlexPen 3 ml Pen, 10 ml vial, 28 days Vials & 14 days Pen once open keep at room temp'));
  assert.deepEqual(f.map(stateOf), ['right', 'right'], show(f));
});

test('one number for both forms is not split', async () => {
  const f = await check(row('NovoLog Mix 70/30', 'Pens & vials 28 days once open keep at room temp'));
  assert.equal(f.length, 1);
  assert.notEqual(stateOf(f[0]), 'right', show(f));
});

test('a pen kept longer than its label allows is patient risk', async () => {
  const f = await check(row('Humalog Mix 75/25', 'KwikPen 3 ml Pen, Expires 14 days for Pens once opened at room temp'));
  assert.deepEqual(f.map(stateOf), ['risk'], show(f));
});

test('a pen device the label never names is not read against another line', async () => {
  const f = await check(row('Aspart (Fiasp) U-100', 'FlexPen 3 ml Pen = 300 units, 10 ml vial, Expires 28 days once open keep at room temp'));
  assert.equal(f.length, 1);
  assert.equal(f[0].code, 'FORM_NOT_IN_LABEL', show(f));
  assert.doesNotMatch(f[0].message, /1 days/);
});

test('a generic before a brand Perse does not know names no product', async () => {
  const f = await check(row('Exenatide LAR (Bydureon BCise)', 'Room temp for up to 28 days'));
  assert.equal(f.length, 1);
  assert.equal(f[0].product ?? null, null, show(f));
  assert.equal(stateOf(f[0]), 'hand');
});

test('a generic before a brand Perse knows keeps the brand', async () => {
  const f = await check(row('Liraglutide (Victoza)', 'Once open store at room temp for up to 30 days'));
  assert.deepEqual(f.map(stateOf), ['right'], show(f));
});

test('a generic before "(Generic)" still names its product', async () => {
  const f = await check(row('Exenatide (Generic)', 'Room temp for up to 30 days'));
  assert.deepEqual(f.map(stateOf), ['right'], show(f));
});

// A health plan's refrigerated-medicines chart (2020; sweep 2026-12-09).
test('a number under a heading naming two medicines is read for both, not dropped', async () => {
  const f = await check('<h3>Denosumab (Prolia; Xgeva)</h3><ul><li>May be stored at RT (up to 77°F [25°C]) for up to 14 days (U.S. labeling).</li></ul>');
  assert.equal(f.length, 1, 'the number is read');
  assert.equal(stateOf(f[0]), 'waste', show(f)); // both labels say 30 days (checker 43)
  assert.deepEqual(f[0].named?.map((p) => p.name).sort(), ['Prolia', 'XGEVA']);
  const brands = (await checkPage({ pageId: 'p', title: 'Chart', body: '<h3>Prolia; Xgeva</h3><ul><li>May be stored at RT (up to 77°F [25°C]) for up to 14 days.</li></ul>' }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-09T12:00:00Z') })).findings;
  assert.equal(brands.length, 1, 'brand names alone still say it is a medicine');
});

// MedEd101's insulin chart (sweep 2026-12-09): an infusion's limit is not the pen's.
test('an infusion line does not compete with the in-use lines', async () => {
  const f = await check(row('Lyumjev', '28 days - Room temp once opened'));
  assert.deepEqual(f.map(stateOf), ['right'], show(f));
});

test('infusion-fluid and "same solution" lines are prepared use', async () => {
  const { detectCondition } = await import('../src/resolver/conditions.js');
  assert.equal(detectCondition('FIASP is stable at room temperature for 24 hours in 0.9% sodium chloride or 5% dextrose infusion fluids.').use, 'reconstituted');
  assert.equal(detectCondition('The same solution may be stored up to 12 hours at room temperature.').use, 'reconstituted');
  assert.equal(detectCondition('Store in-use pens at room temperature for up to 28 days.').use, 'in_use');
});

// A clinic's GLP-1 chart (sweep 2026-12-09): the medicines are the column headers.
test('with medicines as column headers, each number is read for its own column', async () => {
  const f = await check('<table><tbody><tr><th></th><th>Victoza</th><th>Trulicity</th></tr><tr><td>Storage:</td><td>In-use store at room temperature</td><td>-Not in-use store in refrigerator -Can be left at room temperature &lt;86°F for 14 days.</td></tr><tr><td>Discard:</td><td>after 30 days</td><td></td></tr></tbody></table>');
  assert.deepEqual(f.map((x) => [x.product?.name, stateOf(x)]).sort(), [['Trulicity', 'right'], ['Victoza', 'right']], show(f));
});

// A hospital's fertility page (sweep 2026-12-09).
test('"once you start using a pen" is in use, and the in-use line wins over a line naming no use', async () => {
  const f = await check('<p>Gonal-f RFF Redi-ject storage: once you start using a pen, it must be used within 28 days.</p>');
  assert.deepEqual(f.map(stateOf), ['right'], show(f));
  const { detectCondition } = await import('../src/resolver/conditions.js');
  assert.equal(detectCondition('Before you start using the pen, keep it in the refrigerator.').use, 'unopened');
  assert.equal(detectCondition('After you begin to use the vial, store it for 28 days.').use, 'in_use');
});

test('a line set aside is not claimed as "any form"; a line for another form is not set aside', async () => {
  // Symlin: a general 30-day line names no form; its in-use lines name the pen.
  const g = await check('<p>Symlin storage: once opened, keep at room temperature for up to 30 days.</p>');
  assert.equal(stateOf(g[0]), 'right', show(g));
  assert.match(g[0].message, /for pen \(in use/);
  // Ozempic's prefilled syringe is single-dose, so "once open" cannot mean it: its 28 days is no rival (2026-12-17).
  const f = await check(row('Semaglutide (Ozempic)', 'Once open store at room temp for up to 56 days'));
  assert.equal(stateOf(f[0]), 'right', show(f));
  const lev = await check(row('LEVEMIR FlexPen', '42 days - Room Temp. Do not refrigerate'));
  assert.deepEqual(lev.map(stateOf), ['right'], 'the vial in-use line does not hide the pen line');
});
