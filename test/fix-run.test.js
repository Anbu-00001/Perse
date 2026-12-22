// The live card test of 2026-12-16 (page 7176315): the confirm card promised
// "30 days -> 20 days in 2 places" and only the first was changed. An id is built
// from the 48 characters before a number, and the first 30 was among the second's.
import { cardFor } from './support/card.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHandlers, midRun, FIXED_REASON } from '../src/app/handlers.js';
import { CHECKER_VERSION } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { findClaims } from '../src/page/claims.js';
import { findingId } from '../src/app/ids.js';
import { VERDICT } from '../src/history/timeline.js';
import cat from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(cat);
const VIAL = '<p>Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days. Discard the vial 30 days after it was taken out of the refrigerator.</p>';

// A Confluence page that keeps what is written to it, and may be edited by someone else.
function site(body, { onPut = () => {}, onSet = () => {} } = {}) {
  const page = { title: 'Vial', version: 1, body };
  const notes = [];
  const queued = [];
  const replies = [];
  const m = new Map();
  const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); onSet({ m, page }); }, list: async () => [] };
  const asUser = async (path, init) => {
    const ok = (v) => ({ ok: true, status: 200, json: async () => v });
    if (path.startsWith('/wiki/api/v2/pages?id=')) return ok({ results: [{ id: '10' }] });
    if (!init) return ok({ id: '10', title: page.title, version: { number: page.version }, body: { storage: { value: page.body } } });
    const sent = JSON.parse(init.body);
    page.body = sent.body.value; page.version = sent.version.number; notes.push(sent.version.message);
    onPut({ page, m, n: notes.length });
    return ok({});
  };
  const asApp = async (path, init) => { replies.push(JSON.parse(init.body)); return { ok: true, status: 201, json: async () => ({ id: 'r' }) }; };
  const labels = () => ({ verdict: async (c) => ({ verdict: c.days === 20 ? VERDICT.CURRENT : VERDICT.STALE }) });
  const h = makeHandlers({ store, enqueue: async (b) => { queued.push(b); }, asUser, asApp, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels, now: () => Date.UTC(2026, 11, 16) });
  const seen = new Map();
  const findings = findClaims({ title: page.title, body }, catalog).map((c) => {
    const b = findingId(c); const n = (seen.get(b) ?? 0) + 1; seen.set(b, n);
    return { id: n > 1 ? `${b}-${n}` : b, raw: c.raw, verdict: VERDICT.STALE, direction: 'looser_than_label', labelDays: 20, product: c.product, label: { version: 11 } };
  });
  m.set('page:10', { pageId: '10', title: page.title, checkedAt: '2026-12-16T00:00:00Z', checker: CHECKER_VERSION, findings });
  return { h, m, page, notes, queued, replies, ids: findings.map((f) => f.id) };
}
const ctx = { extension: { content: { id: '10' } }, accountId: 'acct-5' };

test('a number within 48 characters of another changed one is changed too', async () => {
  const s = site(VIAL);
  assert.equal(s.ids.length, 2);
  const out = await s.h.rovoApplyFix({ pageId: '10', change: cardFor(s.m) }, 'acct-5');
  assert.doesNotMatch(out, /Not changed|more were not changed/);
  assert.equal(s.page.body, VIAL.replaceAll('30 days', '20 days'));
  assert.equal(s.notes.length, 2, 'one page version per number');
  assert.deepEqual(s.m.get('page:10').fixes.map((f) => f.pageVersion), [2, 3]);
  assert.deepEqual(s.m.get('page:10').findings.map((f) => f.fixed?.to), ['20 days', '20 days']);
  assert.deepEqual(s.queued, [{ kind: 'check-page', pageId: '10', reason: FIXED_REASON }], 'one re-check, after the last change');
});

test('the popup\'s "in all" button changes identical copies, one page version each', async () => {
  const s = site('<p>Rozanolixizumab-noli vials: room temperature up to 30 days.</p>'.repeat(3));
  assert.equal(s.ids.length, 3);
  assert.deepEqual(await s.h.ui.fixNumbers({ payload: { findingIds: s.ids }, context: ctx }), { ok: true, changed: 3, of: 3, from: '30 days', to: '20 days' });
  assert.equal((s.page.body.match(/20 days/g) ?? []).length, 3);
});

test('when someone else edits the page during the run, places are not trusted', async () => {
  // A new first sentence moves every place by one; only the id may decide, and it no longer matches.
  const s = site(VIAL, { onPut: ({ page, n }) => { if (n === 1) { page.body = `<p>Rozanolixizumab-noli vials: never above 30 days at room temperature.</p>${page.body}`; page.version += 1; } } });
  const out = await s.h.rovoApplyFix({ pageId: '10', change: cardFor(s.m) }, 'acct-5');
  assert.match(out, /Not changed:\n- "30 days" for [^:]+: This number is no longer on the page/);
  assert.match(s.page.body, /never above 30 days/, 'their sentence is left alone');
  assert.equal(s.notes.length, 1);
});

test('a check that writes an older record back between two changes loses none of them', async () => {
  let old = null;
  const s = site(VIAL, { onSet: ({ m }) => { if (old) { m.set('page:10', old); old = null; } } });
  old = structuredClone(s.m.get('page:10'));
  await s.h.rovoApplyFix({ pageId: '10', change: cardFor(s.m) }, 'acct-5');
  assert.equal(old, null, 'the older record did replace the first change');
  assert.deepEqual(s.m.get('page:10').fixes.map((f) => f.pageVersion), [2, 3]);
});

test('a check between two changes that renames the second number does not stop the run', async () => {
  // The live order on page 7176315: change 1, a re-check that stored frmsn2k as fsqott9, change 2.
  let armed = true;
  const s = site(VIAL, { onSet: ({ m, page }) => {
    if (!armed) return;
    armed = false;
    const left = findClaims({ title: page.title, body: page.body }, catalog).filter((c) => c.days === 30);
    m.set('page:10', { ...m.get('page:10'), findings: left.map((c) => ({ id: findingId(c), raw: c.raw, verdict: VERDICT.STALE, direction: 'looser_than_label', labelDays: 20, product: c.product, label: { version: 11 } })) });
  } });
  await s.h.rovoApplyFix({ pageId: '10', change: cardFor(s.m) }, 'acct-5');
  assert.notEqual(s.m.get('page:10').findings[0].id, s.ids[1], 'the re-check did rename it');
  assert.equal(s.page.body, VIAL.replaceAll('30 days', '20 days'));
});

test('an edit event during a run waits for the run\'s own check', async () => {
  const s = site(VIAL);
  await s.h.rovoApplyFix({ pageId: '10', change: cardFor(s.m) }, 'acct-5');
  const rec = s.m.get('page:10');
  const at = Date.parse(rec.fixing);
  assert.equal(midRun(rec, 'page edited', at + 2000), true);
  assert.equal(midRun(rec, 'live doc edited', at + 2000), true, 'a live doc being fixed waits for the last change too');
  assert.equal(midRun(rec, 'page edited', at + 60000), false, 'a run that died does not block checks');
  assert.equal(midRun(rec, FIXED_REASON, at + 2000), false);
  assert.equal(midRun({ findings: [] }, 'page edited', at), false);
  assert.equal(midRun(undefined, 'page edited', at), false);
});

test('a run answers Perse\'s comment once per change, with the number of places', async () => {
  const s = site(`${VIAL}<p>Rozanolixizumab-noli vials: room temperature up to 14 days.</p>`);
  assert.equal(s.ids.length, 3);
  s.m.set('settings:notify', { on: true });
  s.m.set('comment:10', Object.fromEntries(s.ids.map((id) => [id, 'c1'])));
  await s.h.rovoApplyFix({ pageId: '10', change: cardFor(s.m) }, 'acct-5');
  assert.equal(s.notes.length, 3);
  assert.deepEqual(s.replies.map((r) => r.parentCommentId), ['c1', 'c1'], 'two changes: 30 to 20, and 14 to 20');
  assert.match(s.replies[0].body.value, /<strong>30 days<\/strong>.* is now <strong>20 days<\/strong> in 2 places, per FDA label version 11/);
  assert.match(s.replies[1].body.value, /<strong>14 days<\/strong>.* is now <strong>20 days<\/strong>, per FDA label version 11/);
});

test('numbers announced in different comments are answered under each', async () => {
  const s = site(VIAL);
  s.m.set('settings:notify', { on: true });
  s.m.set('comment:10', { [s.ids[0]]: 'c1', [s.ids[1]]: 'c2' });
  await s.h.rovoApplyFix({ pageId: '10', change: cardFor(s.m) }, 'acct-5');
  assert.deepEqual(s.replies.map((r) => r.parentCommentId), ['c1', 'c2']);
  assert.doesNotMatch(s.replies[0].body.value, /places/);
});
