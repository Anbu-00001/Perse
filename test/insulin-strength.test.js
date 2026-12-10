// Charts name insulins by generic and strength ("Insulin glargine U-300"). The
// strength picks the product whose label carries it (post-mortem judge, round 9).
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
const check = async (text) => (await checkPage({ pageId: 'p', title: 'Insulin chart', body: `<p>${text}</p>` }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-10T12:00:00Z') })).findings;
const show = (f) => JSON.stringify(f.map((x) => [stateOf(x), x.product?.name, x.raw, x.message?.slice(0, 160)]));

test('"Insulin glargine U-300: 42 days" is Toujeo, out of date since its 2018 label', async () => {
  const f = await check('Insulin glargine U-300: 42 days once opened.');
  assert.deepEqual(f.map((x) => [stateOf(x), x.product?.name]), [['waste', 'TOUJEO']], show(f));
  assert.match(f[0].message, /56 days by version 10 \(Oct 31, 2018\)/);
});

test('the strength in brackets works too: "Insulin glargine (U-300)" pens, 56 days, is right', async () => {
  const f = await check('Insulin glargine (U-300) pens can be kept at room temperature for 56 days after first use.');
  assert.deepEqual(f.map((x) => [stateOf(x), x.product?.name]), [['right', 'TOUJEO']], show(f));
});

test('"Insulin lispro U-200 KwikPen" is Humalog, whose label carries U-200', async () => {
  const f = await check('Insulin lispro U-200 KwikPen: 28 days after first use.');
  assert.deepEqual(f.map((x) => [stateOf(x), x.product?.name]), [['right', 'Humalog']], show(f));
});

test('U-100 picks nothing: "Insulin glargine U-100" still names three products', async () => {
  const f = await check('Insulin glargine U-100 pen: 28 days once opened.');
  assert.equal(f.length, 1, show(f));
  assert.equal(f[0].product?.setId ?? null, null, show(f));
});

test('every strength in the catalog appears in that product\'s label copy', () => {
  const text = (sid) => { const vs = copy.products[sid].versions; let v = vs.reduce((a, b) => (+b.version > +a.version ? b : a)); while (v.sameAs) v = vs.find((x) => String(x.version) === String(v.sameAs)); return JSON.stringify(v.label); };
  const withStrength = defaultCatalog.filter((e) => e.strengths);
  assert.ok(withStrength.length >= 20);
  for (const e of withStrength) for (const s of e.strengths) assert.match(text(e.setId), new RegExp(`U-?\\s?${s.slice(2)}\\b|${s.slice(2)} units/mL`), `${e.key} ${s}`);
});
