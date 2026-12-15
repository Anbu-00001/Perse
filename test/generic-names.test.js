// "Show medicines by generic name": brand names out of everything Perse shows,
// says or writes in a note, when an administrator turns it on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genericNamer, genericName, mapStrings, dropLoneId } from '../src/app/generic.js';
import { makeHandlers } from '../src/app/handlers.js';
import { buildCatalog } from '../src/products/catalog.js';
import { CHECKER_VERSION } from '../src/app/check.js';
import { VERDICT } from '../src/history/timeline.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const name = genericNamer(catalog);

test('a brand becomes its generic name and strength', () => {
  assert.equal(name('TOUJEO 42 days -> 56 days'), 'insulin glargine U-300 42 days -> 56 days');
  assert.equal(name('Toujeo (insulin glargine) PEN'), 'insulin glargine U-300 PEN', 'no "(insulin glargine)" echo');
  assert.equal(name('PYZCHIVA'), 'ustekinumab-ttwe', 'a biosimilar keeps its own suffix');
});

test('device marks become plain words, without doubling', () => {
  assert.equal(name('3 mL Max SoloStar single-patient-use prefilled pen'), '3 mL pen single-patient-use prefilled pen');
  assert.equal(name('Enbrel SureClick autoinjector'), 'etanercept autoinjector');
  assert.equal(name('FlexTouch Pen'), 'pen');
});

test('a premix keeps its ratio, and a glued name is found written apart', () => {
  assert.equal(name('Humalog Mix75/25 KwikPen'), 'insulin lispro U-100 mix 75/25');
  assert.doesNotMatch(name('Novolin R vial'), /Novolin/);
  assert.doesNotMatch(name('NovolinR vial'), /Novolin/);
});

test('two labels with the same generic name and strength stay apart', () => {
  const r = name('Humulin R or Novolin R');
  const ids = [...r.matchAll(/\(DailyMed label ([0-9a-f]{4})\)/g)].map((m) => m[1]);
  assert.equal(ids.length, 2, r);
  assert.notEqual(ids[0], ids[1], r);
  assert.equal(genericName({ names: ['X'], generics: ['insulin human'], strengths: ['U-100'] }), 'human insulin U-100');
});

test('ids and keys are left alone; words a person reads are not', () => {
  const v = mapStrings({ key: 'toujeo', id: 'TOUJEO-1', message: 'TOUJEO', list: [{ setId: 'Lantus', quote: 'Lantus SoloStar' }] }, name);
  assert.deepEqual(v, { key: 'toujeo', id: 'TOUJEO-1', message: 'insulin glargine U-300', list: [{ setId: 'Lantus', quote: v.list[0].quote }] });
  assert.doesNotMatch(v.list[0].quote, /Lantus|SoloStar/);
});

test('the label id is dropped when the whole answer is about one label, and kept when two need telling apart', () => {
  const one = mapStrings({ id: 'x (DailyMed label 49e5)', findings: [{ name: 'Prolia' }, { name: 'Prolia syringe' }] }, name);
  assert.deepEqual(dropLoneId(one), { id: 'x (DailyMed label 49e5)', findings: [{ name: 'denosumab' }, { name: 'denosumab syringe' }] });
  const two = mapStrings({ findings: [{ name: 'Prolia' }, { name: 'Xgeva' }] }, name);
  assert.match(JSON.stringify(dropLoneId(two)), /label 49e5.*label 628f/);
  assert.equal(dropLoneId(name('Prolia 14 days')), 'denosumab 14 days');
});

function setup(calls = []) {
  const m = new Map();
  const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, list: async () => [] };
  const asUser = async (path, init) => {
    calls.push({ path, init });
    if (path.startsWith('/wiki/rest/api/user/current')) return { ok: true, status: 200, json: async () => ({ operations: [{ operation: 'administer', targetType: 'application' }] }) };
    if (path.startsWith('/wiki/api/v2/pages?id=')) return { ok: true, status: 200, json: async () => ({ results: [{ id: '10' }] }) };
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const h = makeHandlers({ store, enqueue: async () => {}, asUser, asApp: asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels: () => ({}), now: () => Date.UTC(2026, 11, 11) });
  m.set('page:10', { pageId: '10', checkedAt: '2026-12-11T00:00:00Z', checker: CHECKER_VERSION, dismissed: [], findings: [{ id: 'f1', verdict: VERDICT.STALE, raw: '42 days', product: { name: 'TOUJEO', key: 'toujeo' }, message: 'Out of date: the label for TOUJEO SoloStar says 56 days.' }] });
  return { h, m };
}

test('off by default: Perse names the brand as before', async () => {
  const { h } = setup();
  assert.deepEqual((await h.ui.getSettings()).names, { generic: false });
  assert.match(await h.rovoPageFindings({ pageId: '10' }), /TOUJEO/);
});

test('on: no brand in Rovo answers or the byline, ids unchanged, and who turned it on is recorded', async () => {
  const { h } = setup();
  await h.ui.setNames({ payload: { generic: true }, context: { accountId: 'acct-9' } });
  assert.deepEqual((await h.ui.getSettings()).names, { generic: true, by: 'acct-9', at: '2026-12-11T00:00:00.000Z' });
  const said = await h.rovoPageFindings({ pageId: '10' });
  assert.doesNotMatch(said, /toujeo|solostar/i, said);
  assert.match(said, /insulin glargine U-300/);
  const page = await h.ui.getPage({ context: { extension: { content: { id: '10' } }, accountId: 'acct-1' } });
  const f = page.record.findings[0];
  assert.equal(f.id, 'f1');
  assert.equal(f.product.key, 'toujeo');
  assert.doesNotMatch(JSON.stringify({ ...f, id: '', product: { ...f.product, key: '' } }), /toujeo|solostar/i);
});

test('on: the comment Perse posts names no brand', async () => {
  const calls = [];
  const { h } = setup(calls);
  const ctx = { extension: { content: { id: '10' } }, accountId: 'acct-1' };
  await h.ui.postComment({ context: ctx });
  const before = calls.filter((c) => c.path === '/wiki/api/v2/footer-comments').at(-1);
  assert.match(before.init.body, /TOUJEO/, 'off: the brand, as before');
  await h.ui.setNames({ payload: { generic: true }, context: { accountId: 'acct-9' } });
  await h.ui.postComment({ context: ctx });
  const after = calls.filter((c) => c.path === '/wiki/api/v2/footer-comments').at(-1);
  assert.doesNotMatch(after.init.body, /toujeo|solostar/i, after.init.body);
});

test('on: the comment to page owners names no brand', async () => {
  const calls = [];
  const { h, m } = setup(calls);
  m.set('settings:notify', { on: true, at: '2026-12-10T00:00:00Z' });
  const ownerComments = () => calls.filter((c) => c.path === '/wiki/api/v2/footer-comments').map((c) => c.init.body);
  const check = () => h.afterCheck({ previous: null, record: structuredClone(m.get('page:10')), page: { ownerId: 'acct-1' }, reason: 'label changed' });
  await check();
  assert.equal(ownerComments().length, 1);
  assert.match(ownerComments()[0], /TOUJEO/, 'off: the brand, as before');
  m.set('settings:names', { generic: true });
  m.set('page:10', { ...m.get('page:10'), told: undefined, announced: undefined, findings: [{ ...m.get('page:10').findings[0], id: 'f2', announced: undefined }] });
  await check();
  assert.equal(ownerComments().length, 2);
  assert.doesNotMatch(ownerComments()[1], /toujeo|solostar/i);
});
