// Behaviours that no test pinned: CI mutation run 48547630350 (2026-12-10)
// broke each of these rules and no test failed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { checkText } from '../src/app/rovo.js';
import { buildCatalog } from '../src/products/catalog.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };
import { stateOf } from '../src/frontend/summary.js';

const catalog = buildCatalog(defaultCatalog);
const labels = () => labelService({ store: memoryStore(), fetch: async () => { throw new Error('offline'); }, copy });
const now = () => Date.parse('2026-12-10T12:00:00Z');
const check = async (body, title = 'FAQ') => (await checkPage({ pageId: 'p', title, body: body.startsWith('<') ? body : `<p>${body}</p>` }, { catalog, labels: labels(), store: memoryStore(), now })).findings;
const show = (f) => JSON.stringify(f.map((x) => [stateOf(x), x.product?.name, x.raw, x.message?.slice(0, 140)]));

test('under a "Humalog" group row, a row naming another product is that product, not Humalog\'s form', async () => {
  const tab = '<table><tbody><tr><th>Insulin</th><th>Days once opened</th></tr><tr><td>Humalog</td><td></td></tr><tr><td>Vial</td><td>28 days</td></tr><tr><td>Toujeo pen</td><td>56 days</td></tr></tbody></table>';
  const f = await check(tab, 'Insulin chart');
  assert.deepEqual(f.map((x) => [stateOf(x), x.product?.name, x.raw]), [['right', 'Humalog', '28 days'], ['right', 'TOUJEO', '56 days']], show(f));
});

test('"Do not freeze" next to a room-temperature number does not make it a frozen-storage claim', async () => {
  const f = await check('Do not freeze Enbrel. Enbrel prefilled syringes can be kept at room temperature for up to 30 days.');
  assert.deepEqual(f.map(stateOf), ['right'], show(f));
});

test('"Wegovy pen" names a pen, but the label\'s pens differ: Perse says it does not know which kind of pen', async () => {
  const f = await check('Wegovy pen: 28 days at room temperature.');
  assert.equal(f.length, 1, show(f));
  assert.match(f[0].message, /does not say which kind of pen it means/, show(f));
});

test('checked text is answered in the order its numbers were given', async () => {
  const run = (t) => checkText(t, { catalog, labels: labels(), now });
  const a = String(await run('Toujeo pens last 56 days once opened. Enbrel prefilled syringes last 14 days at room temperature.'));
  const b = String(await run('Enbrel prefilled syringes last 14 days at room temperature. Toujeo pens last 56 days once opened.'));
  assert.ok(a.indexOf('TOUJEO') < a.indexOf('ENBREL') && a.indexOf('TOUJEO') >= 0, a.slice(0, 300));
  assert.ok(b.indexOf('ENBREL') < b.indexOf('TOUJEO') && b.indexOf('ENBREL') >= 0, b.slice(0, 300));
});
