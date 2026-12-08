// Post-mortem judge, round 8 (2026-12-07): a label line that does not say
// opened or unopened, fridge or room temperature was taken to cover both, so
// "Forteo pen: up to 28 days at room temperature" (kept in the fridge throughout)
// and "Xgeva vial: once opened, up to 30 days" (a single-dose vial) were called
// right, and "Rystiggo vial: use within 1 day of opening" was offered the label's
// 20 days out of the fridge, which Perse would have written into the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { silentAxes } from '../src/resolver/resolve.js';
import { memoryStore } from './support/fixture-dailymed.js';
import copy from '../src/products/label-copy.json' with { type: 'json' };
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const offline = async () => { throw new Error('offline in this test'); };
const check = async (text) => {
  const store = memoryStore();
  const log = console.log; console.log = () => {};
  try {
    return (await checkPage({ pageId: 'p', title: 'FAQ', body: `<p>${text}</p>` }, { catalog, labels: labelService({ store, fetch: offline, copy }), store, now: () => Date.parse('2026-12-08T10:00:00Z') })).findings;
  } finally { console.log = log; }
};
const labelOf = (re) => Object.values(copy.products).map((e) => e.versions.find((v) => v.label)?.label).find((l) => l && re.test(l.nameText ?? ''));

test('a number the label gives only for another condition is never called right, and no fix is offered', async () => {
  for (const [line, says] of [
    ['Forteo pen: up to 28 days at room temperature.', /never allows room temperature/],
    ['Bonsity pen: up to 28 days at room temperature.', /never allows room temperature/],
    ['Xgeva vial: once opened, up to 30 days at room temperature.', /never speaks of the medicine once opened/],
    ['Rystiggo vial: use within 1 day of opening.', /never speaks of the medicine once opened/],
  ]) {
    const f = await check(line);
    assert.equal(f.length, 1, line);
    assert.equal(f[0].verdict, 'needs_manual_verification', `${line}: ${f[0].message}`);
    assert.match(f[0].message, says, line);
    assert.ok(!f[0].direction && !f[0].labelDays, `${line}: no fix may be offered`);
  }
});

test('labels that do speak of the condition still give their verdicts', async () => {
  for (const line of [
    'Humira pen: up to 14 days at room temperature.',
    'Xgeva vial: up to 30 days at room temperature.',
    'Byetta pen: up to 30 days at room temperature after first use.',
    'Lantus vial: once opened, use within 28 days.',
  ]) {
    const f = await check(line);
    assert.equal(f[0]?.verdict, 'current', `${line}: ${f[0]?.message}`);
  }
});

test('"minimize the time out of the refrigerator" is not leave to keep it at room temperature; "not to exceed 77°F" is', () => {
  assert.deepEqual(silentAxes({ use: null, temp: 'rt' }, labelOf(/for FORTEO/)), { use: false, temp: true });
  assert.deepEqual(silentAxes({ use: 'in_use', temp: 'rt' }, labelOf(/Xgeva/)), { use: true, temp: false });
});

test('another product\'s "opened", two sentences back, does not make this number about opening', async () => {
  const f = await check('Opened Lantus vial: 28 days. Keep it cool. Xgeva vial: up to 30 days at room temperature.');
  assert.equal(f.find((x) => /Xgeva/i.test(x.product?.name ?? ''))?.verdict, 'current');
});
