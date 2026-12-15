import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toAnnounce, stillAnnounced, ownerComment, announce } from '../src/app/notify.js';
import { makeHandlers } from '../src/app/handlers.js';
import { overviewOf } from '../src/app/overview.js';
import { VERDICT } from '../src/history/timeline.js';

const stale = (id, extra = {}) => ({ id, raw: '14 days', verdict: VERDICT.STALE, product: { name: 'Enbrel' }, direction: 'stricter_than_label', since: { firstWrong: { version: 199, date: '2022-07-04', quote: 'up to 30 days' } }, ...extra });
const rec = (findings, extra = {}) => ({ pageId: '10', findings, dismissed: [], ...extra });

test('only wrong, undismissed, not yet announced numbers are announced', () => {
  const r = rec([stale('a'), stale('b'), stale('c'), { id: 'd', verdict: VERDICT.CURRENT }, { id: 'e', verdict: VERDICT.NEEDS_MANUAL }, { id: 'f', verdict: VERDICT.NEEDS_MANUAL, resolved: { outcome: 'wrong', note: 'chart is old' } }], { dismissed: ['b'], notified: ['c'] });
  assert.deepEqual(toAnnounce(r).map((f) => f.id), ['a', 'f']);
});

test('a fixed number drops out of the announced list, so it can be announced again', () => {
  const now = rec([stale('a'), { id: 'b', verdict: VERDICT.CURRENT }, stale('c')], { dismissed: ['c'] });
  assert.deepEqual(stillAnnounced({ notified: ['a', 'b', 'c'] }, now), ['a']);
});

test('the comment mentions owner and editor once each, quotes the label and says the effect', () => {
  const html = ownerComment([stale('a')], { mentions: ['owner-1', 'owner-1', 'ed:2', 'bad"id'], reason: 'label watch' });
  assert.equal((html.match(/ri:account-id=/g) ?? []).length, 2);
  assert.match(html, /ri:account-id="owner-1"/);
  assert.doesNotMatch(html, /bad/);
  assert.match(html, /version 199 \(2022-07-04\): “up to 30 days”/);
  assert.match(html, /waste/);
  assert.match(html, /1 storage number on this page does not match/);
  assert.match(html, /checked because: label watch/);
});

test('the comment escapes page text', () => {
  assert.doesNotMatch(ownerComment([stale('a', { raw: '<script>x</script>' })]), /<script>/);
});

test('announce does nothing while the setting is off, but keeps the announced list', async () => {
  const posts = [];
  const r = rec([stale('a'), stale('b')]);
  const ids = await announce({ previous: { notified: ['a'] }, record: r, page: {}, settings: { on: false }, post: async (b) => posts.push(b) });
  assert.deepEqual(ids, []);
  assert.equal(posts.length, 0);
  assert.deepEqual(r.notified, ['a']);
});

test('announce posts one comment for the new numbers only, and remembers them', async () => {
  const posts = [];
  const r = rec([stale('a'), stale('b', { raw: '42 days' })]);
  const ids = await announce({ previous: { notified: ['a'] }, record: r, page: { ownerId: 'o1', lastEditorId: 'e1' }, settings: { on: true }, post: async (b) => posts.push(b) });
  assert.deepEqual(ids, ['b']);
  assert.equal(posts.length, 1);
  assert.match(posts[0], /42 days/);
  assert.doesNotMatch(posts[0], /14 days/);
  assert.match(posts[0], /"o1"[\s\S]*"e1"/);
  assert.deepEqual(r.notified, ['a', 'b']);
  const again = await announce({ previous: r, record: rec([stale('a'), stale('b', { raw: '42 days' })]), page: {}, settings: { on: true }, post: async (b) => posts.push(b) });
  assert.deepEqual(again, []);
  assert.equal(posts.length, 1, 'never twice for the same number');
});

function setup(status = 201) {
  const m = new Map();
  const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
  const calls = [];
  const asApp = async (path, init) => { calls.push({ path, init }); return { ok: status < 300, status, json: async () => ({}) }; };
  const h = makeHandlers({ store, enqueue: async () => {}, asUser: async () => ({ ok: true, json: async () => ({ operations: [{ operation: 'administer', targetType: 'application' }] }) }), asApp, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({}), labels: () => ({}), now: () => Date.UTC(2026, 10, 27) });
  const deps = { store, enqueue: async () => {}, asUser: async () => ({ ok: true, json: async () => ({ operations: [{ operation: 'administer', targetType: 'application' }] }) }), asApp, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({}), labels: () => ({}), now: () => Date.UTC(2026, 10, 27) };
  h.deps = deps;
  return { h, m, calls };
}

test('the setting is off until a person turns it on, and records who', async () => {
  const { h } = setup();
  assert.equal((await h.ui.getSettings()).notify.on, false);
  await h.ui.setNotify({ payload: { on: true }, context: { accountId: 'acct-9' } });
  assert.deepEqual((await h.ui.getSettings()).notify, { on: true, by: 'acct-9', at: '2026-11-27T00:00:00.000Z' });
  await h.ui.setNotify({ payload: { on: 'yes' }, context: {} });
  assert.equal((await h.ui.getSettings()).notify.on, false, 'only a real true turns it on');
});

test('afterCheck posts as the app to the checked page and stores what it announced', async () => {
  const { h, m, calls } = setup();
  m.set('settings:notify', { on: true });
  const ids = await h.afterCheck({ previous: null, record: rec([stale('a')]), page: { ownerId: 'o1' }, reason: 'label watch' });
  assert.deepEqual(ids, ['a']);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/wiki/api/v2/footer-comments');
  assert.equal(JSON.parse(calls[0].init.body).pageId, '10');
  assert.deepEqual(m.get('page:10').notified, ['a']);
});

test('a failed post leaves the number unannounced, so the next check tries again', async () => {
  const { h, m } = setup(403);
  m.set('settings:notify', { on: true });
  const ids = await h.afterCheck({ previous: null, record: rec([stale('a')]), page: {} });
  assert.deepEqual(ids, []);
  assert.deepEqual(m.get('page:10').notified, []);
});

test('two checks of one page at once post one owner comment, and both remember the number', async () => {
  const { h, m, calls } = setup();
  m.set('settings:notify', { on: true });
  const store = { claim: async (k) => (m.has(k) ? false : (m.set(k, 1), true)) };
  const h2 = makeHandlers({ ...h.deps, store: { ...h.deps.store, ...store } });
  const [a, b] = await Promise.all([
    h2.afterCheck({ previous: null, record: rec([stale('a')]), page: {}, reason: 'page edited' }),
    h2.afterCheck({ previous: null, record: rec([stale('a')]), page: {}, reason: 'number fixed by a person' }),
  ]);
  assert.equal(calls.length, 1, 'one comment');
  assert.deepEqual([...a, ...b], ['a']);
  assert.deepEqual(m.get('page:10').notified, ['a'], 'whichever stored last still counts it as told');
  m.delete('page:10');
  assert.deepEqual(await h2.afterCheck({ previous: null, record: rec([stale('a')]), page: {} }), [], 'the claim is held: no second post');
  assert.equal(calls.length, 1);
  assert.deepEqual(m.get('page:10').notified, ['a'], 'the check that lost the claim still records the number as told');
});

test('a failed post gives up its claim, so the next check can post', async () => {
  const { h, m } = setup(403);
  m.set('settings:notify', { on: true });
  const h2 = makeHandlers({ ...h.deps, store: { ...h.deps.store, claim: async (k) => (m.has(k) ? false : (m.set(k, 1), true)), delete: async (k) => { m.delete(k); } } });
  await h2.afterCheck({ previous: null, record: rec([stale('a')]), page: {} });
  assert.equal(m.has('told:10:a'), false);
});

test('the overview lists every "not a drug number" mark with who and why', () => {
  const p = rec([stale('a'), { id: 'b', raw: '7 days', verdict: 'dismissed' }], { title: 'Fridge', dismissed: ['b'], dismissals: { b: { by: 'acct-2', at: '2026-11-26T01:00:00Z', reason: 'a lot number' } } });
  const o = overviewOf([p, { ...p, pageId: '11' }], new Set(['10']));
  assert.equal(o.dismissed.length, 1, 'only pages the person can see');
  assert.deepEqual({ ...o.dismissed[0] }, { pageId: '10', pageTitle: 'Fridge', id: 'b', raw: '7 days', product: null, by: 'acct-2', at: '2026-11-26T01:00:00Z', reason: 'a lot number' });
});

test('the DailyMed name lookup is on until an administrator turns it off, and records who', async () => {
  const { h } = setup();
  assert.equal((await h.ui.getSettings()).lookup.on, true);
  await h.ui.setLookup({ payload: { on: false }, context: { accountId: 'acct-9' } });
  assert.deepEqual((await h.ui.getSettings()).lookup, { on: false, by: 'acct-9', at: '2026-11-27T00:00:00.000Z' });
});

// JSM run 5: a Rovo article gave one old number six times, and the comment read as six identical lines.
test('copies of one number say where each is, and the label sentence is quoted once', () => {
  const html = ownerComment([stale('a', { excerpt: 'Discard the syringe 14 days after removal' }), stale('b', { excerpt: 'kept for no more than 14 days' }), stale('c', { product: { name: 'Prolia', setId: 'p' } })]);
  assert.match(html, /in “Discard the syringe 14 days after removal”/);
  assert.match(html, /in “kept for no more than 14 days”/);
  assert.equal((html.match(/“up to 30 days”/g) ?? []).length, 2, 'once for Enbrel, once for the other product');
});
