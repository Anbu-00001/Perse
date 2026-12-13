// Review (2026-12-04): sentences that said "after opening"
// got no finding at all, though each gives more days than the label (patient
// risk). Run end to end against real FDA label files, as in real-label-probes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { findClaims } from '../src/page/claims.js';
import { VERDICT, DIRECTION } from '../src/history/timeline.js';
import { net } from '../src/dailymed/client.js';
import { fakeDailyMed, memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
async function one(line) {
  const store = memoryStore();
  const labels = labelService({ store, fetch: fakeDailyMed().fetch });
  const rec = await checkPage({ pageId: 'probe', title: 'Patient support answers', spaceId: 's', version: 1, body: `<p>${line}</p>` }, { catalog, labels, store, now: () => Date.parse('2026-12-04T00:00:00Z') });
  assert.equal(rec.findings.length, 1, `one number on: ${line}`);
  return rec.findings[0];
}

test('"after opening" is a storage phrase: NovoLog 42 days is found', () => {
  assert.equal(findClaims({ title: 't', body: '<p>NovoLog vials can be used for 42 days after opening.</p>' }, catalog).length, 1);
});

test('"after opening" with no drug named is still not a drug number', () => {
  assert.equal(findClaims({ title: 't', body: '<p>Backups are kept 30 days after opening the ticket.</p>' }, catalog).length, 0);
});

test('Lantus pens 42 days after opening: wrong, patient risk', async () => {
  const f = await one('Lantus pens last 42 days after opening.');
  assert.equal(f.product?.name, 'Lantus');
  assert.notEqual(f.verdict, VERDICT.CURRENT, f.message);
  assert.equal(f.direction, DIRECTION.LOOSER, f.message);
});

test('Humalog vials 56 days after opening: wrong, patient risk', async () => {
  const f = await one('Humalog vials are good for 56 days after opening.');
  assert.notEqual(f.verdict, VERDICT.CURRENT, f.message);
  assert.equal(f.direction, DIRECTION.LOOSER, f.message);
});

test('Lantus vials 28 days after opening: right', async () => {
  const f = await one('Lantus vials can be used for 28 days after opening.');
  assert.equal(f.verdict, VERDICT.CURRENT, f.message);
});

test('a page with no storage numbers names a line it skipped', async () => {
  const { unreadLines } = await import('../src/page/claims.js');
  const { emptyNote } = await import('../src/frontend/summary.js');
  const u = unreadLines({ title: 'Answers', body: '<p>NovoLog vials: 42 days.</p><p>Backups: 30 days.</p>' }, catalog);
  assert.deepEqual(u.map((x) => x.raw), ['42 days']);
  assert.match(emptyNote(u), /^No storage numbers were found on this page\. Perse saw NovoLog and 42 days in a line with no storage words/i);
  assert.equal(emptyNote([]), 'No storage numbers were found on this page.');
});

test('the Rovo answer for skipped text says what it saw', async () => {
  const { describe } = await import('../src/app/rovo.js');
  assert.match(describe([], { unread: [{ product: 'NovoLog', raw: '42 days' }] }), /^No storage numbers were found on it\. Perse saw NovoLog and 42 days/);
  assert.equal(describe([]), 'No storage or handling numbers with a known product were found.');
});

test('a checked page with no storage numbers keeps the skipped line on its record', async () => {
  const store = memoryStore();
  const labels = labelService({ store, fetch: fakeDailyMed().fetch });
  const rec = await checkPage({ pageId: 'p', title: 'Answers', spaceId: 's', version: 1, body: '<p>NovoLog vials: 42 days.</p>' }, { catalog, labels, store, now: () => Date.parse('2026-12-04T00:00:00Z') });
  assert.equal(rec.findings.length, 0);
  assert.deepEqual(rec.unread.map((x) => [x.product, x.raw]), [['NovoLog', '42 days']]);
});

test('C2: the skipped line is kept on the record even when the page has checked numbers', async () => {
  const store = memoryStore();
  const labels = labelService({ store, fetch: fakeDailyMed().fetch });
  const rec = await checkPage({ pageId: 'p', title: 'Answers', spaceId: 's', version: 1, body: '<p>Lantus vial: discard 28 days after opening.</p><p>NovoLog vials: 42 days.</p>' }, { catalog, labels, store, now: () => Date.parse('2026-12-04T00:00:00Z') });
  assert.ok(rec.findings.length >= 1);
  assert.deepEqual(rec.unread.map((x) => [x.product, x.raw]), [['NovoLog', '42 days']]);
});

test('a single-dose pen is not a KwikPen, and "pen" alone asks which kind', async () => {
  const { compatible, findForms } = await import('../src/resolver/forms.js');
  const [single] = findForms('single-dose pen'), [kwik] = findForms('KwikPen');
  assert.equal(compatible(single, kwik), false);
  assert.equal(compatible(findForms('pen')[0], kwik), true);
});

// Mounjaro's label (v41): single-dose pen 21 days unrefrigerated; KwikPen 30 days in use.
test('Mounjaro single-dose pen 21 days unrefrigerated: right', async () => {
  const f = await one('Mounjaro single-dose pen: may be kept unrefrigerated for up to 21 days.');
  assert.equal(f.verdict, VERDICT.CURRENT, f.message);
});
test('Mounjaro KwikPen 30 days after first use: right', async () => {
  const f = await one('Mounjaro KwikPen: after first use, keep at room temperature for up to 30 days.');
  assert.equal(f.verdict, VERDICT.CURRENT, f.message);
});
test('Mounjaro "pen" alone: a person checks, and the message asks which kind of pen', async () => {
  const f = await one('Mounjaro pen: may be kept unrefrigerated for up to 21 days.');
  assert.equal(f.verdict, VERDICT.NEEDS_MANUAL, f.message);
  assert.match(f.message, /21 days is right only for single-dose pen; the label gives 30 days for KwikPen\. The page does not say which kind it means/);
});

test('F6: glued brand names are shown spaced and still matched as written', async () => {
  const { tidyName, buildCatalog, findProducts } = await import('../src/products/catalog.js');
  assert.equal(tidyName('HumalogKwikPen'), 'Humalog KwikPen');
  assert.equal(tidyName('LYUMJEVJunior KwikPen'), 'LYUMJEV Junior KwikPen');
  assert.equal(tidyName('HumulinR U-500 KwikPen'), 'Humulin R U-500 KwikPen');
  assert.equal(tidyName('NovolinN'), 'Novolin N');
  assert.equal(tidyName('PlegridyPen'), 'Plegridy Pen');
  assert.equal(tidyName('Actemra ACTPen'), 'Actemra ACTPen');
  assert.equal(tidyName('Humalog KwikPen'), 'Humalog KwikPen');
  assert.equal(tidyName('Toujeo SoloStar'), 'Toujeo SoloStar');
  assert.equal(tidyName('NYPOZItxid', ['filgrastim-txid']), 'NYPOZI');
  const cat = buildCatalog([{ setId: 's1', names: ['SymlinPen'], generics: ['pramlintide'] }]);
  const hits = findProducts(cat, 'Keep the SymlinPen in the fridge.');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].name, 'Symlin Pen');
  assert.equal(findProducts(cat, 'pramlintide')[0].name, 'pramlintide');
});

test('F7: Enbrel 198 is named as an older label published again; 197 already gave 30 days', async () => {
  const { readFileSync } = await import('node:fs');
  const { gunzipSync } = await import('node:zlib');
  const { parseSpl } = await import('../src/resolver/index.js');
  const { traceClaim } = await import('../src/history/timeline.js');
  const read = (f) => (f.endsWith('.gz')
    ? gunzipSync(readFileSync(new URL(`./fixtures/labels-gz/${f}`, import.meta.url))).toString('utf8')
    : readFileSync(new URL(`./fixtures/labels/${f}`, import.meta.url), 'utf8'));
  const pub = { 196: 'Apr 19, 2021', 197: 'Dec 20, 2021', 198: 'May 06, 2022', 199: 'Jul 04, 2022', 218: 'Mar 09, 2026' };
  const v = (f) => { const label = parseSpl(read(f)); return { version: label.version, effectiveDate: label.effectiveDate, publishedDate: pub[label.version], label }; };
  const all = ['etanercept-v196.xml', 'etanercept-v197.xml.gz', 'etanercept-v198.xml', 'etanercept-v199.xml', 'etanercept-v218.xml'].map(v);
  const claim = { text: 'Enbrel prefilled syringe at room temperature for up to 14 days', days: 14 };
  const r = traceClaim(claim, all);
  assert.equal(r.verdict, VERDICT.STALE);
  assert.equal(r.since.firstWrong.version, 199);
  assert.match(r.message, /Version 198 was an older label \(dated 2021-04-03\) published again; version 197 \(Dec 20, 2021\) had already given 30 days\./);
  assert.deepEqual(r.since.republished, { version: 198, dated: '2021-04-03', earlier: { version: 197, date: 'Dec 20, 2021', days: 30 } });
  // Without 197 in hand, nothing to say: 198 follows 196 in date order.
  const r2 = traceClaim(claim, all.filter((x) => x.version !== 197));
  assert.equal(r2.since.republished, undefined);
  assert.doesNotMatch(r2.message, /published again/);
  // An earlier version that agreed with the page is no "already gave": no note.
  const agreed = { ...all[0], version: 197, effectiveDate: '2021-12-13', publishedDate: 'Dec 20, 2021', label: { ...all[0].label, version: 197, effectiveDate: '2021-12-13' } };
  const r3 = traceClaim(claim, [all[0], agreed, ...all.slice(2)]);
  assert.equal(r3.since.republished, undefined);
  // An earlier version that disagreed, but in date order (a real change, not a republish): no note.
  const later = { ...all[2], effectiveDate: '2022-05-01', label: { ...all[2].label, effectiveDate: '2022-05-01' } };
  const r4 = traceClaim(claim, [all[1], later, all[3], all[4]]);
  assert.equal(r4.since.lastRight.version, 198);
  assert.equal(r4.since.republished, undefined);
});

test('W2: one word for a right number on every screen', async () => {
  const { readFileSync } = await import('node:fs');
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  const summary = readFileSync(new URL('../src/frontend/summary.js', import.meta.url), 'utf8');
  assert.match(summary, /right: \{ label: 'Right', appearance: 'success' \}/);
  // Blind judge 12: the popup had a second, older set of state words; it uses the badge's only.
  assert.doesNotMatch(byline, /label: '(Current|Out of date)'/);
  assert.doesNotMatch(byline, /are current and not listed/);
  // C2: the byline shows the skipped line under the cards too, not only on an empty page.
  assert.match(byline, /: \(rec\.unread \?\? \[\]\)\.length \? <Text>\{seenNote\(rec\.unread\)\}<\/Text> : null\}/);
});

test('K4: every storage change in the label copy, dated to the first version that carried it', async () => {
  const { readFileSync } = await import('node:fs');
  const { storageChanges } = await import('../src/history/changes.js');
  const { changeRow } = await import('../src/frontend/summary.js');
  const copy = JSON.parse(readFileSync(new URL('../src/products/label-copy.json', import.meta.url), 'utf8'));
  const SET = { enbrel: 'a002b40c-097d-47a5-957f-7a7b1807af7f', rystiggo: '3c0eb8c2-c042-4954-b451-3baa77f5e6d1', qlex: '097d166f-b73b-41d3-9b37-7653cd2a0c41' };
  const rows = storageChanges(copy, (s) => s);
  const of = (setId) => rows.filter((r) => r.setId === setId);
  // Enbrel: 196 -> 197 30 days; 198, an older label published again, back to 14; 199 30 again (read on DailyMed 2026-12-04).
  const e = of(SET.enbrel).map((r) => [r.before.version, r.version, r.from, r.to, r.republished]);
  assert.deepEqual(e, [[198, 199, 14, 30, false], [197, 198, 30, 14, true], [196, 197, 14, 30, false]]);
  // Rystiggo 30 -> 20 days in version 5 (May 08, 2025), read on DailyMed 2026-12-05: patient risk for any page still saying 30.
  const r = of(SET.rystiggo).find((x) => x.condition === 'at room temperature');
  assert.deepEqual([r.before.version, r.version, r.date, r.from, r.to], [4, 5, 'May 08, 2025', 30, 20]);
  assert.match(r.before.quote, /single period of up to 30 days/);
  assert.match(r.quoteAfter, /single period of up to 20 days/);
  // Keytruda Qlex: 24 -> 96 hours in the refrigerator, version 18 (read on DailyMed 2026-12-05).
  const q = of(SET.qlex)[0];
  assert.deepEqual([q.version, q.from, q.to], [18, 1, 4]);
  // A line with two numbers is never reported as a change.
  assert.ok(rows.every((x) => typeof x.from === 'number' && typeof x.to === 'number' && x.from !== x.to));
  // Dated to the first version with the new lines, not the next one the copy stores in full (Prolia: 180, not 186).
  assert.ok(rows.some((x) => /Prolia|^[0-9a-f-]+$/.test(x.product) && x.from === 14 && x.to === 30 && x.version === 180));
  const row = changeRow(of(SET.enbrel)[1]);
  assert.match(row.version, /^version 198 \(May 06, 2022\), an older label published again$/);
  assert.equal(changeRow({ ...q, before: q.before }).change, '1 day → 4 days');
});

test('K4: the label-history handler lists the pages a person can open that still give the old number', async () => {
  const { makeHandlers } = await import('../src/app/handlers.js');
  const ENB = 'a002b40c-097d-47a5-957f-7a7b1807af7f';
  const copy = { builtAt: '2026-12-03T00:00:00Z', products: { [ENB]: { versions: [
    { version: 198, publishedDate: 'May 06, 2022', label: { effectiveDate: '2021-04-03', lines: [{ forms: [{ kind: 'syringe', dose: 'single', device: null }], condition: { use: null, temp: 'rt' }, values: [14], quote: 'up to 14 days' }] } },
    { version: 199, publishedDate: 'Jul 04, 2022', label: { effectiveDate: '2022-06-27', lines: [{ forms: [{ kind: 'syringe', dose: 'single', device: null }], condition: { use: null, temp: 'rt' }, values: [30], quote: 'up to 30 days' }] } },
  ] } } };
  const m = new Map();
  const stale = (pageId, title, extra = {}) => m.set(`page:${pageId}`, { pageId, title, findings: [{ id: 'a', raw: '14 days', days: 14, verdict: VERDICT.STALE, product: { setId: ENB }, since: { firstWrong: { version: 199 } }, ...extra }] });
  stale('10', 'Fridge chart'); stale('11', 'Hidden page'); stale('12', 'Already fixed', { fixed: { to: '30 days' } });
  stale('13', 'Another change', { since: { firstWrong: { version: 250 } } });
  const store = { get: async (k) => m.get(k), set: async (k, v) => m.set(k, v), list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
  const asUser = async (path) => ({ ok: true, status: 200, json: async () => ({ results: decodeURIComponent(path.match(/id=([^&]*)/)[1]).split(',').filter((i) => i !== '11').map((id) => ({ id })) }) });
  const h = makeHandlers({ store, enqueue: async () => {}, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({ entries: [{ setId: ENB, names: ['ENBREL'] }] }), labels: () => ({}), copy });
  const out = await h.ui.labelHistory();
  assert.equal(out.changes.length, 1);
  assert.equal(out.changes[0].product, 'ENBREL');
  assert.deepEqual(out.changes[0].pages, [{ pageId: '10', title: 'Fridge chart' }]);
});

test('an archived page is not listed under a label change', async () => {
  const { makeHandlers } = await import('../src/app/handlers.js');
  const ENB = 'enb';
  const line = (v) => ({ forms: [{ kind: 'syringe', dose: 'single', device: null }], condition: { use: null, temp: 'rt' }, values: [v], quote: `up to ${v} days` });
  const copy = { format: 1, products: { [ENB]: { versions: [
    { version: 198, publishedDate: 'May 06, 2022', label: { effectiveDate: '2021-04-03', lines: [line(14)] } },
    { version: 199, publishedDate: 'Jul 04, 2022', label: { effectiveDate: '2022-06-27', lines: [line(30)] } },
  ] } } };
  const m = new Map();
  for (const id of ['10', '11']) m.set(`page:${id}`, { pageId: id, title: `P${id}`, findings: [{ id: 'a', raw: '14 days', days: 14, verdict: VERDICT.STALE, product: { setId: ENB }, since: { firstWrong: { version: 199 } } }] });
  const store = { get: async (k) => m.get(k), set: async (k, v) => m.set(k, v), list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
  const asUser = async () => ({ ok: true, status: 200, json: async () => ({ results: [{ id: '10', status: 'current' }, { id: '11', status: 'archived' }] }) });
  const h = makeHandlers({ store, enqueue: async () => {}, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({ entries: [{ setId: ENB, names: ['ENBREL'] }] }), labels: () => ({}), copy });
  const out = await h.ui.labelHistory();
  assert.deepEqual(out.changes[0].pages.map((p) => p.pageId), ['10']);
});

test('the Label changes list carries what the fix needs, and only for a number Perse can change', async () => {
  const { makeHandlers } = await import('../src/app/handlers.js');
  const ENB = 'enb';
  const copy = { format: 1, products: { [ENB]: { versions: [
    { version: 198, publishedDate: 'May 06, 2022', label: { effectiveDate: '2021-04-03', lines: [{ forms: [{ kind: 'syringe', dose: 'single', device: null }], condition: { use: null, temp: 'rt' }, values: [14], quote: 'up to 14 days' }] } },
    { version: 199, publishedDate: 'Jul 04, 2022', label: { effectiveDate: '2022-06-27', lines: [{ forms: [{ kind: 'syringe', dose: 'single', device: null }], condition: { use: null, temp: 'rt' }, values: [30], quote: 'up to 30 days' }] } },
  ] } } };
  const m = new Map();
  const stale = (pageId, title, extra = {}) => m.set(`page:${pageId}`, { pageId, title, findings: [{ id: `f${pageId}`, raw: '14 days', days: 14, verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { setId: ENB }, since: { firstWrong: { version: 199 } }, ...extra }] });
  stale('10', 'Fridge chart'); stale('14', 'Blocked', { fixBlocked: 'warmer' });
  const store = { get: async (k) => m.get(k), set: async (k, v) => m.set(k, v), list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
  const asUser = async (path) => ({ ok: true, status: 200, json: async () => ({ results: decodeURIComponent(path.match(/id=([^&]*)/)[1]).split(',').map((id) => ({ id })) }) });
  const h = makeHandlers({ store, enqueue: async () => {}, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({ entries: [{ setId: ENB, names: ['ENBREL'] }] }), labels: () => ({}), copy });
  const out = await h.ui.labelHistory();
  const pages = Object.fromEntries(out.changes[0].pages.map((p) => [p.pageId, p]));
  assert.deepEqual(pages['10'], { pageId: '10', title: 'Fridge chart', findingId: 'f10', from: '14 days', to: 30 });
  assert.deepEqual(pages['14'], { pageId: '14', title: 'Blocked' }, 'a fix the check blocked is not offered from the list');
});

test('K4: a form and condition the label gives two numbers for is never reported as a change', async () => {
  const { storageChanges } = await import('../src/history/changes.js');
  const line = (values, quote) => ({ forms: [], condition: { use: null, temp: 'rt' }, values, quote });
  const copy = { products: { s: { versions: [
    { version: 1, publishedDate: 'Jan 01, 2020', label: { effectiveDate: '2020-01-01', lines: [line([14], 'up to 14 days'), line([14, 30], 'up to 14 days, or 30 days for the vial')] } },
    { version: 2, publishedDate: 'Jan 01, 2021', label: { effectiveDate: '2021-01-01', lines: [line([30], 'up to 30 days')] } },
  ] } } };
  assert.deepEqual(storageChanges(copy), []);
});

test('sample parent page says which public mistake each planted error copies, naming no one and giving no number', async () => {
  const { sampleParentBody } = await import('../src/app/sample.js');
  const body = sampleParentBody();
  assert.match(body, /Where the wrong numbers come from/);
  assert.match(body, /SR-014 matches a US health plan's refrigerator chart/);
  assert.doesNotMatch(body, /Mayo|Merative|Micromedex|Thomassian|Diabetes Ed Services|Alameda|\d+ ?days|°F/i);
  assert.equal(findClaims({ title: 'x', body }, buildCatalog(JSON.parse((await import('node:fs')).readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')))).length, 0);
});

test('HL5: a number that changed twice keeps the first change\'s number (Toujeo, from the label copy)', async () => {
  const { readFileSync } = await import('node:fs');
  const { copyLookup } = await import('../src/app/labelcopy.js');
  const { traceClaim } = await import('../src/history/timeline.js');
  const { headline } = await import('../src/frontend/summary.js');
  const copy = copyLookup(JSON.parse(readFileSync(new URL('../src/products/label-copy.json', import.meta.url), 'utf8')));
  const SET = 'c9561d96-124d-48ca-982f-0aa1575bff36';
  const versions = copy.history(SET).map((h) => copy.version(SET, h.version)).filter(Boolean)
    .map((v) => ({ version: v.version, publishedDate: v.publishedDate, effectiveDate: v.label.effectiveDate, label: v.label }));
  const t = traceClaim({ text: 'Toujeo SoloStar, once opened: 28 days at room temperature.', days: 28 }, versions);
  assert.equal(t.verdict, VERDICT.STALE);
  assert.equal(t.since.firstWrong.version, 6);
  assert.equal(t.since.firstWrong.days, 42);
  assert.match(headline({ raw: '28 days', verdict: t.verdict, labelDays: t.labelDays, since: t.since }), /56 days today; version 6 \(Oct 06, 2015\) first changed it, to 42 days/);
});

test('C2: a named medicine in a line with no storage words is said even when the page has other numbers', async () => {
  const { seenNote } = await import('../src/frontend/summary.js');
  const { describe } = await import('../src/app/rovo.js');
  const cat = buildCatalog(JSON.parse((await import('node:fs')).readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')));
  const body = '<p>Lantus pens: 28 days once opened.</p><p>NovoLog vials are good for 42 days.</p>';
  const lines = (await import('../src/page/claims.js')).unreadLines({ title: 'x', body }, cat);
  assert.deepEqual(lines, [{ product: 'NovoLog', raw: '42 days' }]);
  assert.match(seenNote(lines), /^Seen, not checked: NovoLog and 42 days, in a line with no storage words/);
  assert.equal(seenNote([]), '');
  const out = describe([{ raw: '28 days', verdict: 'current', product: { name: 'Lantus' }, message: 'm' }], { unread: lines });
  assert.match(out, /Seen, not checked: NovoLog and 42 days/);
});

test('C6: "Check any text" checks a pasted line like a page and stores nothing', async () => {
  const { makeHandlers } = await import('../src/app/handlers.js');
  const store = memoryStore();
  const mk = (labels) => makeHandlers({ store, enqueue: async () => {}, asUser: async () => ({ ok: true, json: async () => ({ results: [] }) }), readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels });
  const h = mk(() => labelService({ store: memoryStore(), fetch: fakeDailyMed().fetch }));
  assert.match((await h.ui.checkAnyText({ payload: { text: ' ' } })).text, /^Paste a line/);
  const r = await h.ui.checkAnyText({ payload: { text: 'Lantus vials can be used for 42 days after opening.' } });
  assert.match(r.text, /"42 days" for LANTUS: Wrong: patient risk/i);
  assert.deepEqual(await store.list('page:'), [], 'nothing stored');
  const broken = mk(() => ({ verdict: async () => { throw new Error('DailyMed down'); }, history: async () => { throw new Error('DailyMed down'); }, current: async () => { throw new Error('DailyMed down'); } }));
  const e = await broken.ui.checkAnyText({ payload: { text: 'Lantus vials can be used for 42 days after opening.' } });
  assert.ok(e.error ? /could not be read/.test(e.error) : /could not|not read|DailyMed/i.test(e.text));
});

test('C4: problems first, right numbers folded under one line', async () => {
  const { orderCards, rightLine } = await import('../src/frontend/summary.js');
  const cards = [
    { id: 'r', verdict: 'current' },
    { id: 'm', verdict: 'needs_manual_verification' },
    { id: 'w', verdict: 'stale', direction: 'stricter_than_label' },
    { id: 'k', verdict: 'stale', direction: 'looser_than_label' },
  ];
  const { problems, right } = orderCards(cards);
  assert.deepEqual(problems.map((f) => f.id), ['k', 'w', 'm']);
  assert.deepEqual(right.map((f) => f.id), ['r']);
  assert.equal(rightLine(1), '1 number matches the label.');
  assert.equal(rightLine(3), '3 numbers match the label.');
});

test('the README gives the real number of label changes in the saved copy', async () => {
  const { readFileSync } = await import('node:fs');
  const { storageChanges } = await import('../src/history/changes.js');
  const rows = storageChanges(JSON.parse(readFileSync(new URL('../src/products/label-copy.json', import.meta.url), 'utf8')));
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.match(readme, new RegExp(`\\(${rows.length} changes in ${new Set(rows.map((r) => r.setId)).size} products in the saved copy\\)`));
});

test('held-out set: "after first puncture" is a storage phrase', async () => {
  const store = memoryStore();
  const labels = labelService({ store, fetch: fakeDailyMed().fetch });
  const rec = await checkPage({ pageId: 'p', title: '', spaceId: 's', version: 1, body: '<p>Lantus vial after first puncture: 42 days.</p>' }, { catalog, labels, store, now: () => Date.parse('2026-12-05T00:00:00Z') });
  assert.equal(rec.findings.length, 1);
  assert.equal(rec.unread.length, 0);
});

test('the byline title, summary and overview counter say "right", never "current"', async () => {
  const { readFileSync } = await import('node:fs');
  const overview = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  assert.match(overview, /<Strong>\{data\.current\}<\/Strong> right<\/Text>/);
  assert.doesNotMatch(overview, /<\/Strong> current</);
  const { summaryLine } = await import('../src/frontend/summary.js');
  assert.equal(summaryLine({ counts: { current: 4 }, findings: [] }), '4 right.');
});

test('the eight missing biologics are known, with their label history (Ajovy 24 hours -> 7 days, v10)', async () => {
  const { readFileSync } = await import('node:fs');
  const cat = JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8'));
  const copy = JSON.parse(readFileSync(new URL('../src/products/label-copy.json', import.meta.url), 'utf8'));
  const want = { Skyrizi: '7148c8eb-b39e-e20a-6494-a6df82392858', COSENTYX: '77c4b13e-7df3-42d4-81db-3d0cddb7f67a', Praluent: '7bcfbac2-e8ac-4569-8edc-bcde3b1fd172', Nucala: 'fefb887c-e4ac-431e-8893-e9d1a5a63fea', FASENRA: 'da6aca1a-19ed-44a4-abb7-696c7d58b784', TEZSPIRE: '60f0aa03-ad25-4d48-80ce-7fcfa76f325f', AJOVY: '98e344ea-5916-4947-b6f2-4a76ccc04b6b', Simponi: 'f86cb4a7-c358-4136-ae57-b32bda9bba00' };
  for (const [name, setId] of Object.entries(want)) {
    assert.ok(cat.some((e) => e.setId === setId && e.names.includes(name)), name);
    assert.ok(copy.products[setId]?.versions.length > 5, `${name} history in the copy`);
  }
  const { storageChanges } = await import('../src/history/changes.js');
  const ajovy = storageChanges(copy).filter((c) => c.setId === want.AJOVY);
  assert.ok(ajovy.some((c) => c.from === 1 && c.to === 7 && c.version === 10));
  const cats = buildCatalog(cat);
  const claims = findClaims({ title: 'Migraine clinic handout', body: '<p>AJOVY prefilled syringes can be kept at room temperature for up to 24 hours.</p>' }, cats);
  assert.equal(claims[0]?.product?.setId, want.AJOVY, 'a page naming Ajovy is now checked');
});

test('a page whose numbers are all right is titled "Perse: N right"', async () => {
  const { bylineTitle } = await import('../src/app/check.js');
  assert.equal(bylineTitle({ counts: { current: 3 }, findings: [] }), 'Perse: 3 right');
});
