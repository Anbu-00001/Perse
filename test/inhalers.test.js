// Inhalers whose labels set a limit once the foil pouch or tray is opened. Rows as a
// long-term-care pharmacy's 2023 "shortened expiration dates" list writes them.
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
const row = (a, b) => `<table><tbody><tr><th>Brand Name</th><th>Beyond Use Date (BUD) Notes</th></tr><tr><td>${a}</td><td>${b}</td></tr></tbody></table>`;
const check = async (body) => (await checkPage({ pageId: 'p', title: 'Abridged list of medications with shortened expiration dates', body }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-10T12:00:00Z') })).findings;
const show = (f) => JSON.stringify(f.map((x) => [stateOf(x), x.product?.name, x.raw, x.message?.slice(0, 160)]));

test('Advair Diskus, 30 days after removal from the foil pouch, agrees with its label', async () => {
  const f = await check(row('Advair Diskus', 'Diskus: 30 days after removal from protective foil pouch or when counter reads 0.'));
  assert.deepEqual(f.map(stateOf), ['right'], show(f));
});

test('Advair Diskus kept 2 months after the pouch is opened is longer than its label allows', async () => {
  const f = await check(row('Advair Diskus', '2 months after removal from protective foil pouch.'));
  assert.deepEqual(f.map(stateOf), ['risk'], show(f));
});

test('Symbicort 3 months and Breo Ellipta 6 weeks agree with their labels', async () => {
  const f = await check(row('Symbicort', '3 months after removal from foil pouch.') + row('Breo Ellipta', '6 weeks after removal from foil tray.'));
  assert.deepEqual(f.map(stateOf), ['right', 'right'], show(f));
});

test('Ventolin HFA "12 months after the pouch": the label dropped that rule in 2020', async () => {
  const f = await check(row('Ventolin HFA', '12 months after removal from foil pouch or when counter reads 0.'));
  assert.deepEqual(f.map(stateOf), ['hand'], show(f));
  assert.match(f[0].message, /Since version 23 \(Oct 20, 2020\) the label gives no number of days/, show(f));
  assert.doesNotMatch(f[0].message, /still sold/, show(f));
});
