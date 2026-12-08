// A health system's insulin chart (sweep 2026-12-09) has one table under
// "EXPIRATION OF INSULIN VIALS" and one under "EXPIRATION OF INSULIN PENS";
// the rows name only the insulin. Before the fix, right vial rows were read
// against the pen's number and two were called patient risk.
// Uses Perse's dated copy of DailyMed, offline.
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
const H = '<tr><th>Product</th><th>Refrigeration, open</th><th>Room temperature, unopened</th><th>Room temperature, open</th></tr>';
const table = (rows) => `<table><tbody>${H}${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const check = async (body) => (await checkPage({ pageId: 'p', title: 'Insulin storage chart', body }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-09T12:00:00Z') })).findings;

test('rows under a vials heading are read as vials, rows under a pens heading as pens', async () => {
  const f = await check(`<h2>EXPIRATION OF INSULIN VIALS</h2>${table([['Humulin R U-500', '40 days', '40 days', '40 days'], ['HumaLOG Mix 50/50', '28 days', '28 days', '28 days']])}`
    + `<h2>EXPIRATION OF INSULIN PENS</h2>${table([['HUMULIN R U-500 KwikPen', 'Do NOT refrigerate', '28 days', '28 days'], ['HumaLOG Mix 50/50 Kwikpen', 'Do NOT refrigerate', '10 days', '10 days']])}`);
  assert.ok(f.length >= 10, `read ${f.length} numbers`);
  const risk = f.filter((x) => stateOf(x) === 'risk');
  assert.deepEqual(risk.map((x) => `${x.product?.name} ${x.raw}: ${x.message}`), [], 'no right vial row is called patient risk');
  const vial = f.filter((x) => /U-500/i.test(x.product?.name ?? '') && x.raw === '40 days');
  assert.ok(vial.length && vial.every((x) => stateOf(x) !== 'risk' && stateOf(x) !== 'wrong'), JSON.stringify(vial.map((x) => [x.verdict, x.message])));
});

test('a heading naming two forms gives the rows neither', async () => {
  const f = await check(`<h2>Insulin pens and vials</h2>${table([['Humulin N', '31 days', '31 days', '31 days']])}`);
  // All three 31s are the vial's: the KwikPen's room-temperature time is 14 days, and
  // in use it may not be refrigerated at all. They stay with a person.
  assert.equal(f.length, 3);
  assert.equal(f.filter((x) => stateOf(x) === 'hand').length, 3, JSON.stringify(f.map((x) => x.message?.slice(0, 90))));
});

// A pharmacy's chart (sweep 2026-12-09): one cell lists two forms on two lines.
test('a line break in a cell keeps each form with its own number', async () => {
  const body = '<table><tbody><tr><th>BRAND (GENERIC)</th><th>STABILITY</th></tr><tr><td>Humulin N (insulin NPH)</td><td>Pens – 14 days<br/>Vials – 31 days</td></tr></tbody></table>';
  const f = await check(body);
  assert.equal(f.length, 2);
  assert.deepEqual(f.map(stateOf), ['right', 'right'], JSON.stringify(f.map((x) => x.message?.slice(0, 120))));
});

test('a brand Perse does not know, with a known generic in brackets, is not checked against another brand', async () => {
  const body = '<table><tbody><tr><th>BRAND (GENERIC)</th><th>STABILITY at room temperature</th></tr><tr><td>Bydureon (exenatide)</td><td>28 days</td></tr><tr><td>Byetta (exenatide)</td><td>30 days</td></tr></tbody></table>';
  const f = await check(body);
  const byd = f.find((x) => x.raw === '28 days');
  assert.equal(byd.product, null, 'Bydureon is not Byetta');
  assert.equal(stateOf(byd), 'hand');
  assert.equal(stateOf(f.find((x) => x.raw === '30 days')), 'right');
});
