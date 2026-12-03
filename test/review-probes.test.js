// Each test is a probe from the 2026-11-26 review that once produced a wrong
// "current" or a wrong record. They stay as tests so the misses cannot return.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import { findClaims } from '../src/page/claims.js';
import { detectCondition } from '../src/resolver/conditions.js';
import { findCeilings } from '../src/resolver/temperature.js';
import { findingId } from '../src/app/check.js';
import { runWatch } from '../src/app/watch.js';

const ids = { humulinR: 'set-humulin-r', novolinR: 'set-novolin-r' };

test('(b) "NovolinR" in the catalog matches "Novolin R" on a page', () => {
  const cat = buildCatalog([{ key: 'novolin_r', setId: ids.novolinR, names: ['NovolinR'] }]);
  assert.equal(findProducts(cat, 'Novolin R vial: 42 days')[0]?.setId, ids.novolinR);
});

test('(b) a row naming a product we do not know is not checked against the title product', () => {
  const cat = buildCatalog([{ key: 'humulin_r', setId: ids.humulinR, names: ['Humulin R'] }]);
  const body = '<table><tr><th>Product</th><th>Form</th><th>Room temperature</th></tr><tr><td>Novolin R</td><td>vial</td><td>31 days</td></tr><tr><td>vial</td><td></td><td>31 days</td></tr></table>';
  const [unknown, formRow] = findClaims({ title: 'Humulin R storage', body }, cat);
  assert.equal(unknown.product, null);
  assert.equal(formRow.product?.setId, ids.humulinR);
});

test('(c) "2-8 C" without a degree sign is the refrigerator', () => {
  assert.equal(detectCondition('Syringe: store at 2-8 C for up to 30 days').temp, 'fridge');
  assert.equal(detectCondition('keep at 36-46 F').temp, 'fridge');
});

test('(d) temperature limits written in words or with ≤ are read', () => {
  assert.deepEqual(findCeilings('keep below 86 degrees Fahrenheit').map((x) => Math.round(x.c)), [30]);
  assert.deepEqual(findCeilings('store at ≤ 30°C').map((x) => Math.round(x.c)), [30]);
  assert.equal(detectCondition('up to 86 degrees F for 28 days').temp, 'rt');
});

test('(e) a finding keeps its id when a paragraph is added above it', () => {
  const cat = buildCatalog([{ key: 'humulin_r', setId: ids.humulinR, names: ['Humulin R'] }]);
  const p = '<p>Humulin R vial: keep at room temperature, discard after 31 days.</p>';
  const before = findClaims({ title: 't', body: p }, cat).map(findingId);
  const after = findClaims({ title: 't', body: `<p>New note: Humulin R pens are stored in the refrigerator for 14 days at most.</p>${p}` }, cat).map(findingId);
  assert.ok(after.includes(before[0]));
});

test('(a) the watch reopens a page checked against an old version even after another check refreshed the label', async () => {
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
  // page A was edited and re-checked against v218, which refreshed the stored label; page B still holds v199
  m.set('label:S', { label: { version: 218, title: 'Label' } });
  m.set('use:S:A', { pageId: 'A', labelVersion: 218 });
  m.set('use:S:B', { pageId: 'B', labelVersion: 199 });
  const queued = [];
  await runWatch({ store, labels: { current: async () => ({ label: { version: 218 } }) }, listKeys: store.list, enqueue: async (b) => queued.push(b.pageId), fetchHistory: async () => [{ version: 218 }] });
  assert.deepEqual(queued, ['B']);
});

import { checkPage, bylineTitle, MAX_STORED, CHECKER_VERSION } from '../src/app/check.js';

test('(h) a page with hundreds of numbers still saves: actionable findings first, counts complete', async () => {
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const cat = buildCatalog([{ key: 'x', setId: 'S', names: ['Examplo'] }]);
  const rows = Array.from({ length: 300 }, (_, i) => `<p>Examplo vial ${i}: room temperature, ${i === 250 ? 99 : 28} days.</p>`).join('');
  const labels = { verdict: async (c) => (c.days === 99 ? { verdict: 'stale', message: 'm', current: { label: { version: 2 } } } : { verdict: 'current', message: 'm', current: { label: { version: 2 } } }) };
  const rec = await checkPage({ pageId: 'P', title: 't', body: rows }, { catalog: cat, labels, store });
  assert.ok(rec.findings.length <= MAX_STORED);
  assert.equal(rec.findings[0].verdict, 'stale');
  assert.equal(rec.counts.current, 299);
  assert.equal(rec.notShown, 300 - MAX_STORED);
  assert.equal(m.get('page:P').checker, CHECKER_VERSION, 'the stored record names the checker that made it, so it is not checked again on every read');
  assert.ok(JSON.stringify(rec).length < 240 * 1024);
  assert.equal(bylineTitle(rec), "Perse: 1 doesn't match the label");
});
