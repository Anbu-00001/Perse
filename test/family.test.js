// P1a (review, 2026-12-02): a page that names only "adalimumab" or
// "ustekinumab" is told which products its number is right for and which it
// is wrong for, and is never called a patient risk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import { checkPage, MAX_CANDIDATES } from '../src/app/check.js';
import { VERDICT, DIRECTION } from '../src/history/timeline.js';
import { stateOf } from '../src/frontend/summary.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const real = buildCatalog(defaultCatalog);
const store = () => { const m = new Map(); return { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; };
// Room-temperature days on each product's current label (openFDA and DailyMed, read 2026-12-02).
const DAYS = { Humira: 14, AMJEVITA: 14, Cyltezo: 14, Hadlima: 14, YUSIMRY: 14, 'adalimumab-fkjp': 14, Idacio: 28, ABRILADA: 30, Simlandi: 30, Yuflyma: 31 };
const bySet = new Map(defaultCatalog.map((e) => [e.setId, e.names[0]]));
const labels = (calls = []) => ({
  verdict: async (c, setId, opts) => {
    calls.push({ setId, opts });
    const name = bySet.get(setId);
    if (name === 'HYRIMOZ') return { verdict: VERDICT.NEEDS_MANUAL, current: { label: { version: 14 } } };
    const d = DAYS[name];
    return d === c.days
      ? { verdict: VERDICT.CURRENT, current: { label: { version: 1 } } }
      : { verdict: VERDICT.NOT_IN_LABEL, labelDays: d, direction: c.days > d ? DIRECTION.LOOSER : DIRECTION.STRICTER, current: { label: { version: 1 } } };
  },
});
const page = (body) => ({ pageId: 'P', title: 'Patient support answers', body });

test('the catalog holds both families, and a suffix name is its own product', () => {
  const ada = findProducts(real, 'adalimumab pen');
  assert.equal(ada[0].setId, null);
  assert.equal(ada[0].candidates.length, 11);
  assert.equal(findProducts(real, 'ustekinumab syringe')[0].candidates.length, 9);
  assert.equal(findProducts(real, 'adalimumab-ryvk pen')[0].setId, defaultCatalog.find((e) => e.key === 'simlandi').setId);
  assert.equal(findProducts(real, 'adalimumab-fkjp pen')[0].setId, defaultCatalog.find((e) => e.key === 'adalimumab-fkjp').setId);
  assert.ok(11 <= MAX_CANDIDATES && 9 <= MAX_CANDIDATES);
});

test('"adalimumab pen: 30 days" says which products 30 is right and wrong for, and is not a risk', async () => {
  const calls = [];
  const rec = await checkPage(page('<p>Adalimumab pen: may be kept at room temperature for up to 30 days.</p>'), { catalog: real, labels: labels(calls), store: store() });
  const [f] = rec.findings;
  assert.equal(f.verdict, VERDICT.NEEDS_MANUAL);
  assert.equal(f.code, 'PRODUCT_AMBIGUOUS');
  assert.equal(f.direction, null);
  assert.notEqual(stateOf(f), 'risk');
  assert.match(f.message, /right for ABRILADA, Simlandi/);
  assert.match(f.message, /wrong for adalimumab-fkjp, AMJEVITA, Cyltezo, Hadlima, Humira, YUSIMRY \(label: 14 days\); Idacio \(label: 28 days\); Yuflyma \(label: 31 days\)/);
  assert.match(f.message, /not settled for HYRIMOZ/);
  assert.deepEqual(f.family.right, ['ABRILADA', 'Simlandi']);
  assert.equal(calls.length, 11, 'every product is checked');
  assert.ok(calls.every((x) => x.opts?.currentOnly === true), 'no history walk for a product the page did not name');
});

test('a number wrong for every product is flagged, with each label\'s number', async () => {
  const rec = await checkPage(page('<p>Adalimumab pen: room temperature for up to 60 days.</p>'), { catalog: real, labels: { verdict: async (c, setId) => ({ verdict: VERDICT.NOT_IN_LABEL, labelDays: DAYS[bySet.get(setId)] ?? 21, current: { label: { version: 1 } } }) }, store: store() });
  const [f] = rec.findings;
  assert.equal(f.code, 'WRONG_FOR_EVERY_LABEL');
  assert.match(f.message, /\(label: 28 days\)/);
  assert.equal(f.direction, 'looser_than_label', 'longer than every label: patient risk, not a bare "Wrong"');
  assert.match(f.fixBlocked, /does not pick one/);
  const short = await checkPage(page('<p>Adalimumab pen: room temperature for up to 3 days.</p>'), { catalog: real, labels: { verdict: async (c, setId) => ({ verdict: VERDICT.NOT_IN_LABEL, labelDays: DAYS[bySet.get(setId)] ?? 21, current: { label: { version: 1 } } }) }, store: store() });
  assert.equal(short.findings[0].direction, 'stricter_than_label');
  const mixed = await checkPage(page('<p>Adalimumab pen: room temperature for up to 20 days.</p>'), { catalog: real, labels: { verdict: async (c, setId) => ({ verdict: VERDICT.NOT_IN_LABEL, labelDays: DAYS[bySet.get(setId)] ?? 21, current: { label: { version: 1 } } }) }, store: store() });
  assert.equal(mixed.findings[0].code, 'WRONG_FOR_EVERY_LABEL');
  assert.equal(mixed.findings[0].direction, undefined, 'labels on both sides: no effect claimed');
});

test('past the limit, unchecked products keep it from being called current', async () => {
  const many = Array.from({ length: MAX_CANDIDATES + 2 }, (_, i) => ({ key: `p${i}`, setId: `S${i}`, names: [`Brand${i}x`], generics: ['testumab'] }));
  const cat = buildCatalog(many);
  const calls = [];
  const rec = await checkPage(page('<p>Testumab pen: room temperature for up to 30 days.</p>'), { catalog: cat, labels: { verdict: async (c, s) => { calls.push(s); return { verdict: VERDICT.CURRENT, current: { label: { version: 1 } } }; } }, store: store() });
  assert.equal(calls.length, MAX_CANDIDATES);
  assert.equal(rec.findings[0].verdict, VERDICT.NEEDS_MANUAL);
  assert.match(rec.findings[0].message, /2 more products carry this name and were not checked/);
});

// Review (P2): the byline shows how many labels have been read.
test('a check reports its progress: each product\'s label once, a family name counting each product', async () => {
  const seen = [];
  await checkPage(page('<p>Humira pen: room temperature for up to 14 days.</p><p>Adalimumab pen: room temperature for up to 30 days.</p><p>Humira pen: keep in the refrigerator.</p>'), { catalog: real, labels: labels(), store: store(), onProgress: async (p) => { seen.push(p); } });
  // Humira and the adalimumab family are read at the same time: either may finish first.
  assert.deepEqual(seen[0], { done: 0, total: 11 });
  assert.deepEqual(seen.at(-1), { done: 11, total: 11 });
  for (let i = 1; i < seen.length; i += 1) assert.ok(seen[i].done > seen[i - 1].done);
  await checkPage(page('<p>Humira pen: 14 days at room temperature.</p>'), { catalog: real, labels: labels(), store: store(), onProgress: async () => { throw new Error('store down'); } });
});

// The choice holds while the chosen product's label is unchanged, and reopens when it changes.
test('a chosen product holds across checks until that product\'s label changes', async () => {
  const st = store();
  const body = '<p>Adalimumab pen: room temperature for up to 30 days.</p>';
  const versions = new Map();
  const lab = { verdict: async (c, setId, o) => ({ ...(await labels().verdict(c, setId, o)), current: { label: { version: versions.get(setId) ?? 1 } } }) };
  const first = await checkPage(page(body), { catalog: real, labels: lab, store: st });
  const f = first.findings[0];
  const idOf = f.family.ids.Simlandi;
  assert.ok(idOf, 'each product\'s label id is kept with the family');
  first.resolutions = { [f.id]: { outcome: 'right', means: 'Simlandi', meansSetId: idOf, labelVersion: 1 } };
  await st.set('page:P', first);
  const again = await checkPage(page(body), { catalog: real, labels: lab, store: st });
  assert.equal(again.findings[0].resolved?.means, 'Simlandi');
  versions.set(f.family.ids.Humira, 9);
  const other = await checkPage(page(body), { catalog: real, labels: lab, store: st });
  assert.equal(other.findings[0].resolved?.means, 'Simlandi', 'another product\'s label change does not reopen it');
  versions.set(idOf, 2);
  const reopened = await checkPage(page(body), { catalog: real, labels: lab, store: st });
  assert.equal(reopened.findings[0].resolved, undefined, 'Simlandi\'s new label version reopens it');
});
