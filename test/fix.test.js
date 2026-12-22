import { cardFor } from './support/card.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixedBody, textOccurrences } from '../src/page/fix.js';
import { findClaims } from '../src/page/claims.js';
import { findingId } from '../src/app/ids.js';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import { chartBody as sampleBody } from './support/chart-page.js';
import { makeHandlers } from '../src/app/handlers.js';
import { VERDICT } from '../src/history/timeline.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const idOf = (page, product, days, nth = 0) => {
  const seen = new Map();
  const all = findClaims(page, catalog).map((c) => { const b = findingId(c); const n = (seen.get(b) ?? 0) + 1; seen.set(b, n); return { ...c, id: n > 1 ? `${b}-${n}` : b }; });
  return all.filter((c) => c.product?.name?.toLowerCase().startsWith(product.toLowerCase()) && c.days === days)[nth].id;
};

test('only the chosen number changes, even when the same words appear in another row', () => {
  const page = { title: 'Fridge chart', body: sampleBody() };
  assert.equal(textOccurrences(page.body, '14 days').length, 3, 'Enbrel, Prolia and Soliqua all say 14 days');
  const out = fixedBody({ page, catalog, id: idOf(page, 'Prolia', 14), days: 30 });
  assert.equal(out.from, '14 days');
  assert.equal(out.to, '30 days');
  const after = findClaims({ title: page.title, body: out.body }, catalog);
  const days = (name) => after.filter((c) => c.product?.name?.toLowerCase().startsWith(name)).map((c) => c.days);
  assert.deepEqual(days('prolia'), [30]);
  assert.deepEqual(days('enbrel'), [14]);
  assert.deepEqual(days('soliqua'), [14]);
  assert.equal(out.body.length, page.body.length, 'nothing else in the markup moved');
});

test('a number inside an attribute is never touched', () => {
  const page = { title: '', body: '<p data-note="14 days">Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>' };
  const out = fixedBody({ page, catalog, id: idOf(page, 'Enbrel', 14), days: 30 });
  assert.equal(out.body, '<p data-note="14 days">Enbrel prefilled syringe: may be kept at room temperature up to 30 days.</p>');
});

test('the second of two numbers in one sentence can be changed alone', () => {
  const page = { title: '', body: '<p>Toujeo pen, in use: keep at room temperature for 28 days; the vial chart also says 28 days.</p>' };
  const out = fixedBody({ page, catalog, id: idOf(page, 'Toujeo', 28, 1), days: 56 });
  assert.equal(out.body, '<p>Toujeo pen, in use: keep at room temperature for 28 days; the vial chart also says 56 days.</p>');
});

test('refuses when formatting splits the number', () => {
  const split = { title: '', body: '<p>Enbrel prefilled syringe: room temperature up to <strong>14</strong> days.</p>' };
  assert.match(fixedBody({ page: split, catalog, id: idOf(split, 'Enbrel', 14), days: 30 }).error, /by hand/);
});

test('a no-break space is kept, and a word and weeks are changed to the label\'s days', () => {
  for (const [said, to] of [['14&nbsp;days', '30&nbsp;days'], ['14\u00a0days', '30\u00a0days'], ['two weeks', '30 days'], ['2 weeks', '30 days'], ['fourteen days', '30 days'], ['336 hours', '30 days']]) {
    const page = { title: '', body: `<p>Enbrel prefilled syringe: room temperature up to ${said}.</p>` };
    assert.equal(fixedBody({ page, catalog, id: idOf(page, 'Enbrel', 14), days: 30 }).body, `<p>Enbrel prefilled syringe: room temperature up to ${to}.</p>`, said);
  }
});

test('refuses a range, a missing number and a nonsense target', () => {
  const words = { title: '', body: '<p>Enbrel prefilled syringe: room temperature up to 10 to 14 days.</p>' };
  assert.match(fixedBody({ page: words, catalog, id: idOf(words, 'Enbrel', 14), days: 30 }).error, /cannot rewrite "10 to 14 days" safely/);
  const page = { title: '', body: '<p>Enbrel prefilled syringe: room temperature up to 14 days.</p>' };
  assert.match(fixedBody({ page, catalog, id: 'fnothere', days: 30 }).error, /no longer on the page/);
  assert.match(fixedBody({ page, catalog, id: idOf(page, 'Enbrel', 14), days: 0 }).error, /no single number/);
  assert.match(fixedBody({ page, catalog, id: idOf(page, 'Enbrel', 14), days: 14 }).error, /already says/);
});

const ENBREL = findClaims({ title: '', body: '<p>Enbrel prefilled syringe: room temperature up to 14 days.</p>' }, catalog)[0].product.setId;

function setup(pageBody, after = VERDICT.CURRENT, { now = () => Date.UTC(2026, 10, 27) } = {}) {
  const m = new Map();
  const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, list: async () => [] };
  const calls = [];
  const queued = [];
  const asUser = async (path, init) => {
    calls.push({ path, init });
    if (path.startsWith('/wiki/api/v2/pages?id=')) return { ok: true, status: 200, json: async () => ({ results: [{ id: '10' }] }) };
    if (!init) return { ok: true, status: 200, json: async () => ({ id: '10', title: 'Chart', version: { number: 7 }, body: { storage: { value: pageBody } } }) };
    return { ok: true, status: 200, json: async () => ({}) };
  };
  // The fix gate re-checks the changed sentence: this fake label answers `after`.
  const gate = [];
  const labels = () => ({ verdict: async (c) => { gate.push(c.text); return { verdict: after }; } });
  const h = makeHandlers({ store, enqueue: async (b) => { queued.push(b); }, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels, now });
  return { h, m, calls, queued, gate };
}

test('fixNumber edits as the person, names the label version, and keeps a record', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls, queued } = setup(body);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  m.set('page:10', { pageId: '10', findings: [{ id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219, effectiveDate: '2024-10-31' }, labelDate: '2026-05-11' }] });
  const r = await h.ui.fixNumber({ payload: { findingId: id }, context: { extension: { content: { id: '10' } }, accountId: 'acct-5' } });
  assert.deepEqual(r, { ok: true, from: '14 days', to: '30 days' });
  const put = calls.find((c) => c.init?.method === 'PUT');
  assert.equal(put.path, '/wiki/api/v2/pages/10');
  const sent = JSON.parse(put.init.body);
  assert.equal(sent.version.number, 8);
  assert.match(sent.version.message, /14 days -> 30 days, per FDA label version 219 \(2026-05-11\)/, 'the DailyMed publication date the byline shows, not the label file\'s own date');
  assert.match(sent.body.value, /up to 30 days/);
  assert.equal(m.get('page:10').fixes[0].by, 'acct-5');
  assert.equal(queued.at(-1).pageId, '10');
});

test('F8: with no DailyMed date, the fix message names the label file\'s own date as such', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls } = setup(body);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  m.set('page:10', { pageId: '10', findings: [{ id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219, effectiveDate: '2024-10-31' } }] });
  await h.ui.fixNumber({ payload: { findingId: id }, context: { extension: { content: { id: '10' } }, accountId: 'acct-5' } });
  const sent = JSON.parse(calls.find((c) => c.init?.method === 'PUT').init.body);
  assert.match(sent.version.message, /per FDA label version 219 \(label dated 2024-10-31\) on DailyMed/);
});

test('a second click on a number already changed does not edit the page again', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls } = setup(body);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  m.set('page:10', { pageId: '10', findings: [{ id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } }] });
  const ctx = { extension: { content: { id: '10' } }, accountId: 'acct-5' };
  await h.ui.fixNumber({ payload: { findingId: id }, context: ctx });
  assert.deepEqual(m.get('page:10').findings[0].fixed.to, '30 days');
  const again = await h.ui.fixNumber({ payload: { findingId: id }, context: ctx });
  assert.deepEqual(again, { ok: true, already: true, from: '14 days', to: '30 days' });
  assert.equal(calls.filter((c) => c.init?.method === 'PUT').length, 1);
});

test('fixNumber offers nothing for a current number or a too-warm one, and needs a page', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 30 days.</p>';
  const { h, m, calls } = setup(body);
  m.set('page:10', { pageId: '10', findings: [{ id: 'a', verdict: VERDICT.CURRENT, labelDays: 30 }, { id: 'b', verdict: VERDICT.WARMER_THAN_LABEL, direction: 'looser_than_label', labelDays: 28 }] });
  const ctx = { extension: { content: { id: '10' } } };
  assert.ok((await h.ui.fixNumber({ payload: { findingId: 'a' }, context: ctx })).error);
  assert.ok((await h.ui.fixNumber({ payload: { findingId: 'b' }, context: ctx })).error);
  assert.ok((await h.ui.fixNumber({ payload: { findingId: 'a' }, context: {} })).error);
  assert.equal(calls.length, 0, 'Confluence is not even read');
});

test('the last check refuses an edit that changed a different row with the same number', async () => {
  const { onlyThisChanged } = await import('../src/page/fix.js');
  const page = { title: 'Fridge chart', body: sampleBody() };
  const claims = findClaims(page, catalog);
  const enbrel = claims.find((c) => c.product?.name?.toLowerCase().startsWith('enbrel'));
  const prolia = claims.find((c) => c.product?.name?.toLowerCase().startsWith('prolia'));
  const at = textOccurrences(page.body, '14 days');
  const editProlia = page.body.slice(0, at[1]) + '30 days' + page.body.slice(at[1] + 7);
  assert.equal(onlyThisChanged({ page, body: editProlia, claim: prolia, days: 30, catalog }), true);
  assert.equal(onlyThisChanged({ page, body: editProlia, claim: enbrel, days: 30, catalog }), false, 'Prolia changed, not Enbrel');
});

test('a re-check keeps the record of numbers changed by people', async () => {
  const { checkPage } = await import('../src/app/check.js');
  const m = new Map([['page:10', { fixes: [{ from: '14 days', to: '30 days', by: 'acct-5' }] }]]);
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async () => {} };
  const rec = await checkPage({ pageId: '10', title: '', body: '<p>Nothing to check here.</p>' }, { catalog, labels: {}, store });
  assert.deepEqual(rec.fixes, [{ from: '14 days', to: '30 days', by: 'acct-5' }]);
});

test('the label watch names the product, not the label\'s opening sentence', async () => {
  const { labelName } = await import('../src/app/labelname.js');
  assert.equal(labelName('These highlights do not include all the information needed to use ADMELOG safely and effectively.'), 'ADMELOG');
  assert.equal(labelName('These highlights do not include all the information needed to use NOVOLOG MIX 70/30 safely and effectively.'), 'NOVOLOG MIX 70/30');
  assert.equal(labelName('Some other title'), 'Some other title');
});

test('fixNumber re-checks the changed sentence and refuses when it would still be wrong', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls, gate } = setup(body, VERDICT.WARMER_THAN_LABEL);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  m.set('page:10', { pageId: '10', findings: [{ id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL } }] });
  const r = await h.ui.fixNumber({ payload: { findingId: id }, context: { extension: { content: { id: '10' } } } });
  assert.match(r.error, /^Change it by hand: with 30 days in its place, the sentence would still allow a warmer room than the label does\.$/);
  assert.match(gate[0], /up to 30 days/, 'the gate read the changed sentence');
  assert.equal(calls.filter((c) => c.init?.method === 'PUT').length, 0, 'the page is not changed');
});

test('fixNumber refuses a finding the check already blocked, without reading the page', async () => {
  const { h, m, calls } = setup('<p>x</p>');
  m.set('page:10', { pageId: '10', findings: [{ id: 'z', raw: '7 days', verdict: VERDICT.NOT_IN_LABEL, direction: 'stricter_than_label', labelDays: 30, fixBlocked: 'With 30 days in its place, no.', product: { name: 'ENBREL', setId: ENBREL } }] });
  assert.deepEqual(await h.ui.fixNumber({ payload: { findingId: 'z' }, context: { extension: { content: { id: '10' } } } }), { error: 'With 30 days in its place, no.' });
  assert.equal(calls.length, 0);
});

// Post-mortem judge, round 8, fix 1: the Perse agent finishes the job in Rovo.
// After Rovo's confirm it changes the prepared numbers as the person, through
// the byline's own gate.
test('the agent applies the prepared fixes as the person, through the same gate', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls, queued, gate } = setup(body);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  const record = { pageId: '10', title: 'Chart', checkedAt: '2026-11-27T00:00:00Z', checker: (await import('../src/app/check.js')).CHECKER_VERSION, findings: [
    { id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } },
    { id: 'blocked', raw: '42 days', verdict: VERDICT.STALE, direction: 'looser_than_label', labelDays: 28, product: { name: 'Lantus' }, fixBlocked: 'Change it by hand.' },
  ] };
  m.set('page:10', record);
  // pageForAgent asks Confluence whether the person can see the page.
  const see = (path) => path.startsWith('/wiki/api/v2/pages?id=');
  const realCalls = calls;
  const prepared = await h.rovoPrepareFix({ pageId: '10' });
  assert.match(prepared, new RegExp(`\\(Perse id ${id}\\)`));
  assert.match(prepared, /ask the Perse agent in Rovo chat to apply them: it changes them as you, after you confirm/);
  const out = await h.rovoApplyFix({ pageId: '10', change: cardFor(m) }, 'acct-7');
  assert.match(out, /Changed on "Chart", as you\./);
  assert.match(out, /"14 days" -> "30 days" for ENBREL, per label version 219/);
  assert.doesNotMatch(out, /"42 days" ->/, 'a blocked number is never applied');
  assert.match(out, /Still wrong on this page; change by hand:\n- "42 days" for Lantus/, 'and the reply says it is still there (review 31)');
  assert.doesNotMatch(out, /Still wrong[^]*ENBREL/, 'a changed number is not listed as left');
  const puts = realCalls.filter((c) => c.init?.method === 'PUT' && !see(c.path));
  assert.equal(puts.length, 1);
  assert.match(JSON.parse(puts[0].init.body).version.message, /14 days -> 30 days, per FDA label version 219/);
  assert.equal(gate.length, 1, 'the changed sentence was checked against the label first');
  assert.equal(m.get('page:10').fixes[0].by, 'acct-7');
  assert.equal(queued.at(-1).kind, 'check-page');
  assert.match(await h.rovoApplyFix({ pageId: '10', findingIds: 'blocked' }), /^Nothing was changed: Perse has no change ready for blocked/);
});

test('the agent changes nothing when the re-check says the new sentence would still be wrong', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls } = setup(body, VERDICT.NOT_IN_LABEL);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  m.set('page:10', { pageId: '10', title: 'Chart', checker: (await import('../src/app/check.js')).CHECKER_VERSION, findings: [{ id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } }] });
  const out = await h.rovoApplyFix({ pageId: '10', findingIds: id, change: cardFor(m) });
  assert.match(out, /^Nothing was changed\.\n\nNot changed:\n- "14 days" for ENBREL: /);
  assert.equal(calls.filter((c) => c.init?.method === 'PUT').length, 0);
});

test('the agent changes only the numbers the person named', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls } = setup(body);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  m.set('page:10', { pageId: '10', title: 'Chart', checker: (await import('../src/app/check.js')).CHECKER_VERSION, findings: [{ id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } }] });
  const out = await h.rovoApplyFix({ pageId: '10', findingIds: 'someone-else' });
  assert.match(out, /^Nothing was changed: Perse has no change ready for someone-else/);
  assert.equal(calls.filter((c) => c.init?.method === 'PUT').length, 0);
});

test('with generic names on, the page-history note names no brand and only the number changes', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls } = setup(body);
  m.set('settings:names', { generic: true });
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  m.set('page:10', { pageId: '10', findings: [{ id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } }] });
  await h.ui.fixNumber({ payload: { findingId: id }, context: { extension: { content: { id: '10' } }, accountId: 'acct-5' } });
  const sent = JSON.parse(calls.find((c) => c.init?.method === 'PUT').init.body);
  assert.match(sent.version.message, /^Perse: etanercept.* 14 days -> 30 days, per FDA label version 219/);
  assert.doesNotMatch(sent.version.message, /enbrel/i);
  assert.equal(sent.body.value, body.replace('14 days', '30 days'), 'the page keeps its own words');
});

// POSTMORTEM-9 "update set", 2026-12-11: from the Label changes list, the same
// one-number fix, as the person who clicked, on the page they name.
test('fixFromList changes the named page as the person, through the same gate', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls } = setup(body);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  m.set('page:10', { pageId: '10', findings: [{ id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } }] });
  const r = await h.ui.fixFromList({ payload: { pageId: '10', findingId: id }, context: { accountId: 'acct-7' } });
  assert.deepEqual(r, { ok: true, from: '14 days', to: '30 days' });
  assert.equal(calls.find((c) => c.init?.method === 'PUT').path, '/wiki/api/v2/pages/10');
  assert.equal(m.get('page:10').fixes[0].by, 'acct-7');
  assert.match((await h.ui.fixFromList({ payload: { pageId: '10/../11', findingId: id }, context: {} })).error, /No page named/);
  assert.match((await h.ui.fixFromList({ payload: { pageId: '10', findingId: 'nope' }, context: {} })).error, /no label number/);
});

test('after a fix, Perse answers under its own comment on that number, and only while "Tell page owners" is on', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  const finding = { id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 }, labelDate: '2026-11-25', message: 'm' };
  const run = async (on) => {
    const m = new Map();
    const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, list: async () => [] };
    const app = [];
    const asApp = async (path, init) => { app.push({ path, body: JSON.parse(init.body) }); return { ok: true, status: 200, json: async () => ({ id: `c${app.length}` }) }; };
    const asUser = async (path, init) => (init ? { ok: true, status: 200, json: async () => ({}) } : { ok: true, status: 200, json: async () => ({ id: '10', title: 'Chart', version: { number: 7 }, body: { storage: { value: body } } }) });
    const h = makeHandlers({ store, enqueue: async () => {}, asUser, asApp, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels: () => ({ verdict: async () => ({ verdict: VERDICT.CURRENT }) }), now: () => Date.UTC(2026, 11, 12) });
    m.set('settings:notify', { on: true });
    await h.afterCheck({ previous: null, record: { pageId: '10', findings: [finding] }, page: { ownerId: 'acct-1' } });
    assert.deepEqual(m.get('comment:10'), { [id]: 'c1' }, 'the announcing comment is remembered');
    if (!on) m.set('settings:notify', { on: false });
    const r = await h.ui.fixNumber({ payload: { findingId: id }, context: { extension: { content: { id: '10' } }, accountId: 'acct-5' } });
    assert.equal(r.ok, true);
    return app;
  };
  const app = await run(true);
  assert.equal(app.length, 2);
  assert.equal(app[1].path, '/wiki/api/v2/footer-comments');
  assert.equal(app[1].body.parentCommentId, 'c1', 'a reply under the comment that announced it');
  assert.equal(app[1].body.pageId, undefined);
  assert.match(app[1].body.body.value, /Fixed: <strong>14 days<\/strong> \(ENBREL\) is now <strong>30 days<\/strong>, per FDA label version 219 \(2026-11-25\)/);
  assert.equal((await run(false)).length, 1, 'turned off: no reply');
});

test('the unit word follows the new number: "1 day" becomes "30 days" and "14 days" becomes "1 day" (review 11)', () => {
  const one = { title: '', body: '<p>Enbrel prefilled syringe: may be kept at room temperature up to 1 day.</p>' };
  assert.equal(fixedBody({ page: one, catalog, id: idOf(one, 'Enbrel', 1), days: 30 }).to, '30 days');
  const many = { title: '', body: '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>' };
  assert.equal(fixedBody({ page: many, catalog, id: idOf(many, 'Enbrel', 14), days: 1 }).to, '1 day');
});

// JSM run 5 (2026-12-15): Rovo's article gave the old number six times and one
// confirm changed five. The agent now goes on while the turn has time.
test('one confirm changes every copy while there is time, and says how many are left when there is not', async () => {
  const body = Array.from({ length: 7 }, (_, i) => `<p>Step ${i + 1}: an Enbrel prefilled syringe may be kept at room temperature up to 14 days.</p>`).join('');
  const page = { title: 'Chart', body };
  const findings = Array.from({ length: 7 }, (_, i) => ({ id: idOf(page, 'Enbrel', 14, i), raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } }));
  const checker = (await import('../src/app/check.js')).CHECKER_VERSION;
  const { ROVO_FIX_BUDGET_MS } = await import('../src/app/handlers.js');
  const puts = (calls) => calls.filter((c) => c.init?.method === 'PUT').length;
  let run = setup(body);
  run.m.set('page:10', { pageId: '10', title: 'Chart', checker, findings: structuredClone(findings) });
  let out = await run.h.rovoApplyFix({ pageId: '10', change: cardFor(run.m) }, 'acct-7');
  assert.equal(puts(run.calls), 7, out);
  assert.doesNotMatch(out, /not changed in this turn/);
  let t = Date.UTC(2026, 10, 27);
  run = setup(body, VERDICT.CURRENT, { now: () => { t += ROVO_FIX_BUDGET_MS / 3 + 1; return t; } });
  run.m.set('page:10', { pageId: '10', title: 'Chart', checker, findings: structuredClone(findings) });
  out = await run.h.rovoApplyFix({ pageId: '10', change: cardFor(run.m) }, 'acct-7');
  const n = puts(run.calls);
  assert.ok(n >= 1 && n < 7, `${n} changes`);
  assert.match(out, new RegExp(`${7 - n} more were not changed in this turn; ask again to apply them\\.`));
});

// WIN-6 move 3: Rovo's confirm card shows the action's inputs, so the page and the change
// are on the card, and Perse refuses when they differ from what it would do.
// Review 16: the card gave a number to change and not the sentence it stands in.
test('the confirm card quotes the sentence, reads a word number, and lists without quotes past two changes', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to two weeks.</p>';
  const checker = (await import('../src/app/check.js')).CHECKER_VERSION;
  const found = (over) => ({ id: idOf({ title: 'Chart', body }, 'Enbrel', 14), raw: 'two weeks', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, excerpt: 'Enbrel prefilled syringe: may be kept at "room" temperature up to two weeks.', product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 }, ...over });
  const make = (findings) => { const s = setup(body); s.m.set('page:10', { pageId: '10', title: 'Chart', checkedAt: '2026-11-27T00:00:00Z', checker, findings }); return s; };
  const prepared = await make([found()]).h.rovoPrepareFix({ pageId: '10' });
  const change = prepared.match(/\nChange: (.*)/)[1];
  assert.equal(change, 'ENBREL: two weeks -> 30 days in 1 place, per FDA label version 219 (current), in: "Enbrel prefilled syringe: may be kept at room temperature up to two weeks."');
  const s = make([found()]);
  assert.match(await s.h.rovoApplyFix({ pageId: '10', pageTitle: 'Chart', change: 'ENBREL: 14 days -> 30 days' }, 'a'), /^Changed on "Chart"/, 'the same time in figures is the same change');
  assert.match(await make([found({ excerpt: 'word '.repeat(40) })]).h.rovoPrepareFix({ pageId: '10' }), /, in: "(?:word ){21}word\.\.\."/);
  const since = await make([found({ since: { firstWrong: { version: 199, date: 'Jul 04, 2022' } } })]).h.rovoPrepareFix({ pageId: '10' });
  assert.match(since, /per FDA label version 219 \(current; changed in version 199\), in: "/);
  const many = await make([found(), ...['HUMIRA', 'AIMOVIG'].map((name, i) => found({ id: `x${i}`, product: { name, setId: ENBREL } }))]).h.rovoPrepareFix({ pageId: '10' });
  assert.doesNotMatch(many.match(/\nChange: (.*)/)?.[1] ?? '', /, in: "/);
});

test('the confirm card names the page and the change, and a card that differs changes nothing', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const make = async () => {
    const s = setup(body);
    const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
    s.m.set('page:10', { pageId: '10', title: 'Chart', checkedAt: '2026-11-27T00:00:00Z', checker: (await import('../src/app/check.js')).CHECKER_VERSION, findings: [
      { id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } }] });
    return s;
  };
  const puts = (calls) => calls.filter((c) => c.init?.method === 'PUT' && !c.path.startsWith('/wiki/api/v2/pages?id=')).length;
  let s = await make();
  const prepared = await s.h.rovoPrepareFix({ pageId: '10' });
  assert.match(prepared, /\n\nPage: Chart\nChange: ENBREL: 14 days -> 30 days in 1 place, per FDA label version 219 \(current\)\nTo apply in Rovo chat, call apply-storage-fix/);
  assert.match(await s.h.rovoApplyFix({ pageId: '10', pageTitle: 'chart', change: '14 days -> 30 days in 1 place, per FDA label version 219' }, 'a'), /^Changed on "Chart"/);
  assert.equal(puts(s.calls), 1);
  // Rovo rewords the card: bold numbers, "to", "with" (review 31); a heading, or the generic name, before the numbers;
  // the third is the live card of Dec 17 with this page's medicine in it.
  for (const change of ['**14 days** to **30 days** in 1 place', 'Replace 14 days with 30 days', 'Storage time: 14 days -> 30 days', 'etanercept: 14 days -> 30 days in 1 place', 'Enbrel prefilled syringe: 14 days -> 30 days',
    'Update the storage instructions for etanercept from 14 days to 30 days in 1 place, according to FDA label version 219 (current; changed in version 199), within the text: "Enbrel, like Humira; Humira: 14 days"',
    'ENBREL: 14 days -> 30 days in 1 place, in: "Unlike Lantus; Lantus pens and Enbrel keep 14 days"']) {
    s = await make();
    await s.h.rovoPrepareFix({ pageId: '10' });
    assert.match(await s.h.rovoApplyFix({ pageId: '10', pageTitle: 'Chart', change }, 'a'), /^Changed on "Chart"/, change);
  }
  s = await make();
  assert.equal(await s.h.rovoApplyFix({ pageId: '10', change: '14 days -> 28 days in 1 place' }, 'a'), 'Nothing was changed: the confirm card said "14 days -> 28 days in 1 place", but the prepared change is "ENBREL: 14 days -> 30 days in 1 place, per FDA label version 219 (current)". Ask me to prepare the fix again.');
  assert.equal(puts(s.calls), 0, 'a wrong number on the card writes nothing');
  assert.match(await s.h.rovoApplyFix({ pageId: '10', pageTitle: 'Another page', change: '14 days -> 30 days in 1 place' }, 'a'), /^Nothing was changed: the confirm card named the page "Another page", but page 10 is "Chart"/);
  assert.equal(puts(s.calls), 0, 'a wrong title writes nothing');
  assert.match(await s.h.rovoApplyFix({ pageId: '10' }, 'a'), /^Nothing was changed: the confirm card did not show the change\. The prepared change is "ENBREL: 14 days -> 30 days in 1 place/, 'no change on the card: nothing is changed (judge 40)');
  assert.match(await s.h.rovoApplyFix({ pageId: '10', change: 'Lantus: 14 days -> 30 days in 1 place' }, 'a'), /^Nothing was changed: the confirm card said "Lantus: /, 'another medicine on the card');
  assert.match(await s.h.rovoApplyFix({ pageId: '10', change: 'Update Lantus from 14 days to 30 days' }, 'a'), /^Nothing was changed: the confirm card said "Update Lantus /, 'another medicine, in a sentence');
  assert.match(await s.h.rovoApplyFix({ pageId: '10', change: 'ENBREL: 14 days -> 30 days in 3 places' }, 'a'), /^Nothing was changed: the confirm card said "ENBREL: 14 days -> 30 days in 3 places"/, 'another count on the card');
  assert.equal(puts(s.calls), 0, 'none of these writes');
  assert.match(await s.h.rovoApplyFix({ pageId: '10', change: 'ENBREL: 14 days -> 30 days in 1 place' }, 'a'), /^Changed on "Chart"/, 'the prepared change, word for word');
});

test('a generic name that several medicines share is accepted on the card for each of them', async () => {
  const humira = findProducts(catalog, 'Humira')[0];
  assert.ok(findProducts(catalog, 'adalimumab')[0].candidates?.some((c) => c.setId === humira.setId), 'adalimumab is shared');
  const body = '<p>Humira pen: may be kept at room temperature up to 30 days.</p>';
  const s = setup(body);
  s.m.set('page:10', { pageId: '10', title: 'Chart', checkedAt: '2026-11-27T00:00:00Z', checker: (await import('../src/app/check.js')).CHECKER_VERSION, findings: [
    { id: idOf({ title: 'Chart', body }, 'Humira', 30), raw: '30 days', verdict: VERDICT.NOT_IN_LABEL, direction: 'looser_than_label', labelDays: 14, product: { name: humira.name, setId: humira.setId }, label: { version: 100 } }] });
  assert.match(await s.h.rovoApplyFix({ pageId: '10', pageTitle: 'Chart', change: 'adalimumab: 30 days -> 14 days in 1 place' }, 'a'), /^Changed on "Chart"/);
});

test('after a change, Rovo also lists the numbers a person must still read', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p><p>Discard the vial 30 days after removal.</p>';
  const s = setup(body);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  const ask = (n) => ({ id: `a${n}`, raw: `${n} days`, verdict: VERDICT.NEEDS_MANUAL, direction: null, labelDays: null, product: null, excerpt: 'Discard the vial 30 days after removal.' });
  s.m.set('page:10', { pageId: '10', title: 'Chart', checkedAt: '2026-11-27T00:00:00Z', checker: (await import('../src/app/check.js')).CHECKER_VERSION, dismissed: ['a39'], findings: [
    { id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } }, ...[30, 31, 32, 33, 34, 35, 39].map(ask)] });
  const out = await s.h.rovoApplyFix({ pageId: '10', change: cardFor(s.m) }, 'a');
  assert.match(out, /Not settled, and still on this page; a person must check:\n- "30 days", in: "Discard the vial 30 days after removal\."\n/);
  assert.match(out, /- "34 days"[^\n]*\n- and 1 more, in the popup/);
  assert.doesNotMatch(out, /39 days/, 'a dismissed line is settled');
});

// WIN-6 move 4: "Use the label's 30 days in both places" changes every copy in one call.
test('fixNumbers changes every copy in one call and stops at the first refusal', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p><p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m, calls } = setup(body);
  const ids = [idOf({ title: 'Chart', body }, 'Enbrel', 14, 0), idOf({ title: 'Chart', body }, 'Enbrel', 14, 1)];
  const f = (id) => ({ id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } });
  m.set('page:10', { pageId: '10', findings: ids.map(f) });
  const ctx = { extension: { content: { id: '10' } }, accountId: 'acct-5' };
  assert.deepEqual(await h.ui.fixNumbers({ payload: { findingIds: ids }, context: ctx }), { ok: true, changed: 2, of: 2, from: '14 days', to: '30 days' });
  assert.equal(calls.filter((c) => c.init?.method === 'PUT').length, 2, 'one page version per copy');
  const r = await h.ui.fixNumbers({ payload: { findingIds: ['nope', ids[0]] }, context: ctx });
  assert.equal(r.changed, 0);
  assert.ok(r.error && !/^Changed/.test(r.error), 'the first refusal stops the run');
  assert.deepEqual(await h.ui.fixNumbers({ payload: { findingIds: [] }, context: ctx }), { error: 'No number named.' });
});

// Review 23: "Copied from the Prolia Prescribing Information, revised 03/2024" stays after the fix; say so.
test('preparing a fix says when the page cites a dated label that the fix leaves as it is', async () => {
  const body = '<p>Enbrel prefilled syringe: may be kept at room temperature up to 14 days.</p>';
  const { h, m } = setup(body);
  const id = idOf({ title: 'Chart', body }, 'Enbrel', 14);
  const f = { id, raw: '14 days', verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL', setId: ENBREL }, label: { version: 219 } };
  const checker = (await import('../src/app/check.js')).CHECKER_VERSION;
  m.set('page:10', { pageId: '10', title: 'Chart', checkedAt: '2026-11-27T00:00:00Z', checker, findings: [{ ...f, citedSaid: '03/2024' }] });
  assert.match(await h.rovoPrepareFix({ pageId: '10' }), /The page also says it follows the 03\/2024 label\. The fix does not change that line; update it by hand\./);
  m.set('page:10', { pageId: '10', title: 'Chart', checkedAt: '2026-11-27T00:00:00Z', checker, findings: [f] });
  assert.doesNotMatch(await h.rovoPrepareFix({ pageId: '10' }), /follows the/);
});
