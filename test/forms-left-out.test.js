// "Humulin N: refrigerated, in use, 31 days" (sweep 2026-12-09): 31 is the vial's
// number. The label gives the KwikPen an in-use time only at room temperature
// (its row says "Do not refrigerate"), so the number is not right for every form.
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
const check = async (text) => (await checkPage({ pageId: 'p', title: 'Insulin storage', body: `<p>${text}</p>` }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-09T12:00:00Z') })).findings;

test('a number only one form may be kept at is not right for every form', async () => {
  const [f] = await check('Humulin N: refrigerated, in use, 31 days.');
  assert.equal(stateOf(f), 'hand', f.message);
  assert.match(f.message, /31 days is right only for multiple-dose vial; the label gives KwikPen a time only in use, at room temperature/);
  assert.ok(f.quotes.some((q) => /KwikPen/.test(q)), 'the KwikPen line is shown');
});

test('a wrong number is not "fixed" to the vial number when the pen may not be refrigerated', async () => {
  const [f] = await check('Humulin N: refrigerated, in use, 28 days.');
  assert.equal(stateOf(f), 'hand', f.message);
  assert.match(f.message, /The label gives 31 days for multiple-dose vial, not 28 days/);
});

test('naming the vial keeps the plain match', async () => {
  const [f] = await check('Humulin N vial: refrigerated, in use, 31 days.');
  assert.equal(stateOf(f), 'right', f.message);
});
