import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHandlers, PROGRESS_QUIET_MS } from '../src/app/handlers.js';
import { VERDICT } from '../src/history/timeline.js';
import { CHECKER_VERSION } from '../src/app/check.js';

function setup({ canSee = ['10'], status = 200, canEdit = ['10'], pageStatuses = [], deps = {} } = {}) {
  const spaceKey = 'MEDINFO';
  let made = 0;
  const m = new Map();
  const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); }, list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
  const queued = [];
  const calls = [];
  const asUser = async (path, init) => {
    calls.push({ path, init });
    if (path.startsWith('/wiki/api/v2/pages?id=')) {
      const ids = decodeURIComponent(path.match(/id=([^&]*)/)[1]).split(',');
      return { ok: true, status: 200, json: async () => ({ results: ids.filter((i) => canSee.includes(i)).map((id) => ({ id })) }) };
    }
    const ops = path.match(/^\/wiki\/api\/v2\/pages\/(\d+)\/operations$/);
    if (ops) return { ok: true, status: 200, json: async () => ({ operations: [{ operation: 'read', targetType: 'page' }, ...(canEdit.includes(ops[1]) ? [{ operation: 'update', targetType: 'page' }] : [])] }) };
    if (path === '/wiki/api/v2/pages') {
      const id = 77 + made;
      const st = pageStatuses[made] ?? status;
      made += 1;
      return { ok: st < 300, status: st, json: async () => ({ id, _links: { base: 'https://x/wiki', webui: `/spaces/${spaceKey}/pages/${id}` } }) };
    }
    return { ok: status < 300, status, json: async () => ({}) };
  };
  const h = makeHandlers({ store, enqueue: async (b) => { queued.push(b); }, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({}), labels: () => ({}), now: () => Date.UTC(2026, 10, 26), ...deps });
  return { h, m, queued, calls };
}
const ctx = (id, accountId = 'acct-1') => ({ extension: { content: { id } }, accountId });
const record = (findings) => ({ pageId: '10', checkedAt: '2026-11-26T00:00:00Z', checker: CHECKER_VERSION, findings, dismissed: [] });

test('a reader who cannot edit the page cannot mark its numbers for everyone', async () => {
  const { h, m, queued } = setup({ canEdit: [] });
  m.set('page:10', record([{ id: 'f1', raw: '31 days', verdict: 'stale' }, { id: 'f2', raw: '7 days', verdict: 'needs_manual_verification' }]));
  assert.match((await h.ui.dismiss({ payload: { findingId: 'f1', reason: 'a lot number' }, context: ctx('10') })).error, /edit this page/);
  assert.match((await h.ui.resolveManual({ payload: { findingId: 'f2', outcome: 'right' }, context: ctx('10') })).error, /edit this page/);
  assert.deepEqual(m.get('page:10').dismissed, []);
  assert.equal(m.get('page:10').resolutions, undefined);
  assert.equal(queued.length, 0);
});

test('dismiss acts only on the page in context, and needs a reason', async () => {
  const { h, m, queued } = setup();
  m.set('page:10', record([{ id: 'f1', verdict: VERDICT.STALE }]));
  assert.match((await h.ui.dismiss({ payload: { findingId: 'f1', reason: '' }, context: ctx('10') })).error, /Say why/);
  m.set('page:99', record([{ id: 'f1', verdict: VERDICT.STALE }]));
  assert.equal((await h.ui.dismiss({ payload: { findingId: 'f1', reason: 'not mine', pageId: '99' }, context: {} })).ok, false, 'no page in context: nothing happens');
  assert.equal(m.get('page:99').dismissals, undefined, 'another page named in the payload is untouched');
  assert.equal((await h.ui.dismiss({ payload: { findingId: 'f1', reason: 'a lot number' }, context: ctx('10') })).ok, true);
  assert.deepEqual(m.get('page:10').dismissals.f1, { by: 'acct-1', at: '2026-11-26T00:00:00.000Z', reason: 'a lot number' });
  assert.equal(queued.at(-1).pageId, '10');
});

test('a hand check is only for "check by hand" numbers and records the label version', async () => {
  const { h, m } = setup();
  m.set('page:10', record([{ id: 'f1', verdict: VERDICT.STALE }, { id: 'f2', verdict: VERDICT.NEEDS_MANUAL, label: { version: 218 } }]));
  assert.match((await h.ui.resolveManual({ payload: { findingId: 'f1', outcome: 'right' }, context: ctx('10') })).error, /does not need/);
  assert.match((await h.ui.resolveManual({ payload: { findingId: 'f2', outcome: 'maybe' }, context: ctx('10') })).error, /right or wrong/);
  await h.ui.resolveManual({ payload: { findingId: 'f2', outcome: 'wrong', note: 'vial only' }, context: ctx('10') });
  assert.deepEqual(m.get('page:10').resolutions.f2, { by: 'acct-1', at: '2026-11-26T00:00:00.000Z', outcome: 'wrong', note: 'vial only', labelVersion: 218 });
});

test('the watchers comment is posted as the person, as storage HTML, and only when something is out of date', async () => {
  const { h, m, calls } = setup();
  m.set('page:10', record([{ id: 'f1', verdict: VERDICT.CURRENT, raw: '28 days' }]));
  assert.match((await h.ui.postComment({ context: ctx('10') })).error, /Nothing on this page/);
  m.set('page:10', record([{ id: 'f1', verdict: VERDICT.STALE, raw: '14 days', product: { name: 'Enbrel' }, message: 'm' }]));
  assert.equal((await h.ui.postComment({ context: ctx('10') })).ok, true);
  const post = calls.find((c) => c.path === '/wiki/api/v2/footer-comments');
  const body = JSON.parse(post.init.body);
  assert.equal(body.pageId, '10');
  assert.equal(body.body.representation, 'storage');
  assert.match(body.body.value, /14 days/);
});

test('a second sample in the same space: only a title that is taken gets the time, once', async () => {
  // The parent's title is taken, the first page's is free, the second page's is taken.
  const { h, calls } = setup({ pageStatuses: [400, 200, 200, 400] });
  const out = await h.ui.createSample({ payload: { spaceId: '42' } });
  assert.equal(out.ok, true);
  assert.equal(out.pages, 6);
  const titles = calls.filter((c) => c.path === '/wiki/api/v2/pages').map((c) => JSON.parse(c.init.body).title);
  assert.equal(titles.length, 9);
  const stamped = / \(\d{4}-\d{2}-\d{2} \d{2}:\d{2}\)$/;
  assert.ok(!stamped.test(titles[0]) && stamped.test(titles[1]), 'the parent is tried plain, then with the time');
  assert.equal(titles[1].replace(stamped, ''), titles[0]);
  assert.equal(out.title, titles[1]);
  assert.ok(!stamped.test(titles[2]), 'a free title stays plain');
  assert.ok(!stamped.test(titles[3]) && stamped.test(titles[4]));
  assert.equal(titles[4].replace(stamped, ''), titles[3]);
  assert.ok(titles.slice(5).every((x) => !stamped.test(x)));
  // Any other refusal is not a taken title: no second try.
  const refused = setup({ status: 403 });
  await refused.h.ui.createSample({ payload: { spaceId: '42' } });
  assert.equal(refused.calls.filter((c) => c.path === '/wiki/api/v2/pages').length, 1);
});

test('the sample goes to the chosen space only: a parent page and six pages under it, each checked straight away', async () => {
  const { h, calls, queued } = setup();
  assert.match((await h.ui.createSample({ payload: { spaceId: 'abc' } })).error, /Pick a space/);
  const out = await h.ui.createSample({ payload: { spaceId: '42"; drop' } });
  assert.equal(out.ok, true);
  assert.equal(out.pages, 6);
  assert.equal(out.url, 'https://x/wiki/spaces/MEDINFO/pages/77', 'the link opens the parent page');
  assert.equal(out.spaceKey, 'MEDINFO', 'the key the agent is asked about');
  assert.deepEqual(out.start, { title: 'Acme call guide CG-07', url: 'https://x/wiki/spaces/MEDINFO/pages/79' }, 'the first link opens the page with a wrong number');
  const posts = calls.filter((c) => c.path === '/wiki/api/v2/pages').map((c) => JSON.parse(c.init.body));
  assert.equal(posts.length, 7);
  assert.ok(posts.every((p) => p.spaceId === '42'));
  assert.equal(posts[0].parentId, undefined);
  assert.ok(posts.slice(1).every((p) => p.parentId === '77'), 'the six pages sit under the parent');
  assert.equal(new Set(posts.map((p) => p.title)).size, 7, 'titles are unique in the space');
  assert.ok(posts.every((p) => !/\d{4}-\d{2}-\d{2}/.test(p.title)), 'the first sample has plain titles');
  assert.deepEqual(queued.map((q) => q.pageId), ['78', '79', '80', '81', '82', '83']);
  assert.ok(queued.every((q) => q.kind === 'check-page' && q.reason === 'sample page'));
  // Opening a new page does not queue its check a second time.
  const n = queued.length;
  const first = await h.ui.getPage({ context: ctx('78') });
  assert.equal(first.progress.state, 'queued');
  assert.equal(queued.length, n);
  const failed = setup({ status: 403 });
  assert.match((await failed.h.ui.createSample({ payload: { spaceId: '42' } })).error, /403/);
  assert.equal(failed.queued.length, 0);
  // One page refused: the rest are still made and checked, and the person is told.
  const partial = setup({ pageStatuses: [200, 200, 500] });
  const p = await partial.h.ui.createSample({ payload: { spaceId: '42' } });
  assert.equal(p.ok, true);
  assert.equal(p.pages, 5);
  assert.match(p.error, /1 of 6 sample pages could not be added/);
  assert.equal(partial.queued.length, 5);
});

test('Rovo page findings: only for a page the person can open; dismissed numbers are left out', async () => {
  const { h, m, queued } = setup({ canSee: ['10'] });
  assert.match(await h.rovoPageFindings({ pageId: '11' }), /cannot see/);
  assert.match(await h.rovoPageFindings({ pageId: '10' }), /not checked this page yet/);
  assert.equal(queued.at(-1).pageId, '10');
  m.set('page:10', { ...record([{ id: 'a', verdict: VERDICT.STALE, raw: '14 days', product: { name: 'Enbrel' } }, { id: 'b', verdict: VERDICT.STALE, raw: '7 days', product: { name: 'Gone' } }]), dismissed: ['b'] });
  const out = await h.rovoPageFindings({ pageId: 'page 10' });
  assert.match(out, /"14 days" for Enbrel/);
  assert.doesNotMatch(out, /Gone/);
});

test('Rovo prepare fix: proposes the label number with its version, changes nothing, and sends the person to the byline', async () => {
  const { h, m, queued, calls } = setup({ canSee: ['10'] });
  assert.match(await h.rovoPrepareFix({ pageId: '11' }), /cannot see/);
  assert.match(await h.rovoPrepareFix({ pageId: '10' }), /not checked this page yet/);
  assert.equal(queued.at(-1).pageId, '10');
  m.set('page:10', { ...record([
    { id: 'a', verdict: VERDICT.STALE, direction: 'stricter_than_label', raw: '14 days', labelDays: 30, product: { name: 'Enbrel' }, label: { version: 219 }, labelDate: '2026-11-25', quotes: ['up to 30 days'], excerpt: 'Enbrel syringe, room temp, 14 days' },
    { id: 'b', verdict: VERDICT.STALE, direction: 'looser_than_label', raw: '42 days', labelDays: 28, product: { name: 'Lantus' }, fixBlocked: 'Change it by hand: with 28 days in its place, the sentence would still allow a warmer room than the label does.' },
    { id: 'c', verdict: VERDICT.STALE, direction: 'stricter_than_label', raw: '7 days', labelDays: 14, product: { name: 'Gone' } },
    { id: 'd', verdict: VERDICT.STALE, direction: 'stricter_than_label', raw: '10 days', labelDays: 28, product: { name: 'Done' }, fixed: { from: '10 days', to: '28 days' } },
    { id: 'e', verdict: VERDICT.CURRENT, raw: '28 days', labelDays: 28, product: { name: 'Ozempic' } },
    { id: 'f', verdict: VERDICT.STALE, raw: '20 days', labelDays: 28, product: { name: 'NoDirection' } },
    // Too warm, or for a person to check: Perse has no number to put in, even with a direction.
    { id: 'g', verdict: VERDICT.WARMER_THAN_LABEL, direction: 'looser_than_label', raw: '28 days', labelDays: 28, product: { name: 'TooWarm' } },
    { id: 'h', verdict: VERDICT.NEEDS_MANUAL, direction: 'stricter_than_label', raw: '14 days', labelDays: 30, product: { name: 'ForAPerson' } },
  ]), dismissed: ['c'] });
  const before = calls.length;
  const out = await h.rovoPrepareFix({ pageId: 'page 10' });
  assert.match(out, /Nothing was changed/);
  assert.match(out, /1\. "14 days" for Enbrel -> 30 days, per label version 219 \(2026-11-25\)\. Label: "up to 30 days" In: "Enbrel syringe, room temp, 14 days"/);
  assert.match(out, /2\. "42 days" for Lantus: change it by hand: with 28 days in its place, the sentence would still allow a warmer room/);
  assert.match(out, /press "Use the label's \.\.\. days" on that row, then "Change it"/);
  for (const gone of ['Gone', 'Done', 'Ozempic', 'NoDirection', 'TooWarm', 'ForAPerson']) assert.doesNotMatch(out, new RegExp(gone), `${gone} is not proposed`);
  assert.ok(calls.slice(before).every((c) => !c.init?.method || c.init.method === 'GET'), 'no write to Confluence');
  assert.equal(m.get('page:10').fixes, undefined);
  // Only blocked numbers: no byline instructions that would lead nowhere.
  m.set('page:10', record([{ id: 'b', verdict: VERDICT.NOT_IN_LABEL, direction: 'looser_than_label', raw: '42 days', labelDays: 28, product: { name: 'Lantus' }, fixBlocked: 'Change it by hand.' }]));
  const blocked = await h.rovoPrepareFix({ pageId: '10' });
  assert.match(blocked, /None of these can be changed from the byline/);
  assert.doesNotMatch(blocked, /Change it"/);
  m.set('page:10', record([{ id: 'e', verdict: VERDICT.CURRENT, raw: '28 days', product: { name: 'Ozempic' } }]));
  assert.match(await h.rovoPrepareFix({ pageId: '10' }), /no number on this page to change/);
});

test('a record from an older checker is shown with a note and checked again once, in the byline and for agents', async () => {
  const { h, m, queued } = setup({ canSee: ['10'] });
  const old = { ...record([{ id: 'a', verdict: VERDICT.STALE, direction: 'stricter_than_label', raw: '14 days', labelDays: 30, product: { name: 'Enbrel' } }]), checker: undefined };
  m.set('page:10', old);
  const first = await h.ui.getPage({ context: ctx('10') });
  assert.equal(first.rechecking, true);
  assert.equal(first.record.findings.length, 1, 'the older check is still shown');
  assert.deepEqual(queued.map((q) => q.reason), ['checked by an older version of Perse']);
  await h.ui.getPage({ context: ctx('10') });
  const findings = await h.rovoPageFindings({ pageId: '10' });
  assert.equal(queued.length, 1, 'one new check, not one per read');
  assert.match(findings, /^This page was last checked by an older version of Perse\. It is being checked again now/);
  assert.match(findings, /"14 days" for Enbrel/);
  assert.match(await h.rovoPrepareFix({ pageId: '10' }), /older version of Perse.*ask again in a minute for the changes to make/);
  // Any other checker number counts as older.
  m.set('page:10', { ...old, checker: CHECKER_VERSION - 1 });
  assert.equal((await h.ui.getPage({ context: ctx('10') })).rechecking, true);
  // The new check is stored: no note, nothing queued.
  m.set('page:10', { ...old, checker: CHECKER_VERSION });
  const now = await h.ui.getPage({ context: ctx('10') });
  assert.equal(now.rechecking, undefined);
  assert.doesNotMatch(await h.rovoPageFindings({ pageId: '10' }), /older version/);
  assert.equal(queued.length, 1);
});

test('a re-check that went quiet is asked for again', async () => {
  const { h, m, queued } = setup({ canSee: ['10'] });
  m.set('page:10', { ...record([]), checker: undefined });
  m.set('recheck:10', { checker: CHECKER_VERSION, at: new Date(Date.UTC(2026, 10, 26) - PROGRESS_QUIET_MS - 1000).toISOString() });
  await h.ui.getPage({ context: ctx('10') });
  assert.equal(queued.length, 1);
  m.set('recheck:10', { checker: CHECKER_VERSION, at: new Date(Date.UTC(2026, 10, 26) - 1000).toISOString() });
  await h.ui.getPage({ context: ctx('10') });
  assert.equal(queued.length, 1, 'a recent request is not repeated');
});

test('the overview asks Confluence as the person, with the page ids encoded', async () => {
  const { h, m, calls } = setup({ canSee: ['10'] });
  m.set('page:10', record([{ id: 'a', verdict: VERDICT.STALE }]));
  m.set('page:11', { ...record([{ id: 'b', verdict: VERDICT.STALE }]), pageId: '11' });
  const o = await h.ui.overview();
  assert.equal(o.pages, 1);
  assert.match(calls[0].path, /^\/wiki\/api\/v2\/pages\?id=1[01],1[01]&limit=250$/);
});

// Mutant HD4: even a person who can edit another page cannot dismiss on it by naming it in the payload.
test('dismiss never takes its page from the payload', async () => {
  const { h, m } = setup({ canEdit: ['10', '99'] });
  m.set('page:99', record([{ id: 'f1', verdict: VERDICT.STALE }]));
  assert.equal((await h.ui.dismiss({ payload: { findingId: 'f1', reason: 'not mine', pageId: '99' }, context: {} })).ok, false);
  assert.equal(m.get('page:99').dismissals, undefined);
});

// Review (P2): the byline asked every 4 s and each ask queued
// another full check of the page. Now one check, with its progress shown.
test('the first view queues one check, shows its progress, and queues again only if it went quiet', async () => {
  const { h, m, queued } = setup();
  const NOW = Date.UTC(2026, 10, 26);
  const a = await h.ui.getPage({ context: ctx('10') });
  assert.equal(a.record, null);
  assert.equal(a.progress.state, 'queued');
  assert.equal(queued.length, 1);
  await h.ui.getPage({ context: ctx('10') });
  assert.equal(queued.length, 1, 'asking again does not queue a second check');
  m.set('progress:10', { state: 'reading', at: new Date(NOW - 60 * 1000).toISOString(), done: 2, total: 5 });
  const b = await h.ui.getPage({ context: ctx('10') });
  assert.deepEqual([b.progress.done, b.progress.total], [2, 5]);
  assert.equal(queued.length, 1);
  m.set('progress:10', { state: 'reading', at: new Date(NOW - PROGRESS_QUIET_MS - 1000).toISOString(), done: 2, total: 5 });
  await h.ui.getPage({ context: ctx('10') });
  assert.equal(queued.length, 2, 'a check quiet for longer than the worker may run is queued again');
  m.set('page:10', record([]));
  const c = await h.ui.getPage({ context: ctx('10') });
  assert.ok(c.record && !c.progress);
});

// Review, F4: "which is it?" The person names the product; the
// outcome comes from what Perse read on that product's label, not from the click.
test('choosing which product a page means settles the number from that product\'s label', async () => {
  const { h, m, queued } = setup();
  const fam = { id: 'g', raw: '28 days', verdict: VERDICT.NEEDS_MANUAL, code: 'PRODUCT_AMBIGUOUS', family: { right: ['Lantus'], wrong: [{ name: 'Toujeo', labelDays: 56 }], unsure: ['Semglee'], ids: { Lantus: 'L', Toujeo: 'T', Semglee: 'S' } }, labelsUsed: [{ setId: 'L', version: 35 }, { setId: 'T', version: 25 }] };
  m.set('page:10', record([fam]));
  const r = await h.ui.resolveManual({ payload: { findingId: 'g', product: 'Toujeo', outcome: 'right' }, context: ctx('10') });
  assert.equal(r.ok, true);
  const res = m.get('page:10').resolutions.g;
  assert.deepEqual([res.outcome, res.means, res.meansSetId, res.labelVersion, res.labelDays], ['wrong', 'Toujeo', 'T', 25, 56], 'the outcome sent by the browser is ignored');
  assert.match(res.note, /The page means Toujeo; its label says 56 days/);
  assert.equal(queued.at(-1).kind, 'check-page');
  await h.ui.resolveManual({ payload: { findingId: 'g', product: 'Lantus' }, context: ctx('10') });
  assert.equal(m.get('page:10').resolutions.g.outcome, 'right');
  assert.match((await h.ui.resolveManual({ payload: { findingId: 'g', product: 'Semglee' }, context: ctx('10') })).error, /did not settle/);
  assert.match((await h.ui.resolveManual({ payload: { findingId: 'g', product: 'Basaglar' }, context: ctx('10') })).error, /did not settle/);
  const ro = setup({ canEdit: [] });
  ro.m.set('page:10', record([fam]));
  assert.ok((await ro.h.ui.resolveManual({ payload: { findingId: 'g', product: 'Lantus' }, context: ctx('10') })).error, 'readers who cannot edit cannot choose');
});

test('choosing which pen a page means settles the number from what the label gives that pen', async () => {
  const { h, m, queued } = setup();
  const f = { id: 'k', raw: '21 days', verdict: VERDICT.NEEDS_MANUAL, code: 'CONDITION_UNCLEAR', kinds: { right: ['single-dose pen'], wrong: [{ name: 'KwikPen', labelDays: 30 }] }, label: { version: 42 } };
  m.set('page:10', record([f]));
  await h.ui.resolveManual({ payload: { findingId: 'k', product: 'KwikPen', outcome: 'right' }, context: ctx('10') });
  const res = m.get('page:10').resolutions.k;
  assert.deepEqual([res.outcome, res.means, res.labelVersion, res.labelDays], ['wrong', 'KwikPen', 42, 30], 'the outcome sent by the browser is ignored');
  assert.match(res.note, /The page means the KwikPen; the label says 30 days\./);
  assert.equal(queued.at(-1).kind, 'check-page');
  await h.ui.resolveManual({ payload: { findingId: 'k', product: 'single-dose pen' }, context: ctx('10') });
  assert.equal(m.get('page:10').resolutions.k.outcome, 'right');
  assert.match((await h.ui.resolveManual({ payload: { findingId: 'k', product: 'vial' }, context: ctx('10') })).error, /did not settle/);
});

test('the byline says the labels are unchanged as of the last daily watch, after the page check', async () => {
  const { h, m } = setup({ canSee: ['10'] });
  m.set('page:10', { ...record([{ id: 'a', verdict: VERDICT.CURRENT, raw: '30 days', label: { version: 199 }, product: { name: 'Enbrel', setId: 'enbrel' } }]), products: ['enbrel'] });
  assert.equal((await h.ui.getPage({ context: ctx('10') })).fresh, null, 'no watch yet');
  m.set('watch:last', { at: '2027-01-12T03:00:00.000Z', labelsChecked: 1, changed: [], errors: [] });
  assert.equal((await h.ui.getPage({ context: ctx('10') })).fresh, 'Labels unchanged as of 2027-01-12: the daily check found no newer FDA label version (still version 199).');
});

test('"Check labels for changes now" queues one watch run in 10 minutes, however often it is clicked', async () => {
  const held = new Map();
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, list: async () => [], claim: async (k, s) => { if (held.has(k)) return false; held.set(k, s); return true; } };
  const queuedHere = [];
  const h2 = makeHandlers({ store, enqueue: async (b) => { queuedHere.push(b); }, asUser: async () => ({ ok: true, json: async () => ({}) }), readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({}), labels: () => ({}) });
  assert.deepEqual(await h2.ui.watchNow({}), { queued: true });
  assert.deepEqual(await h2.ui.watchNow({}), { queued: false, recent: true });
  assert.equal(queuedHere.length, 1);
  assert.equal(held.get('watchnow'), 600);
});

test('Rovo on a page Perse has not checked: checks it at once when that is quick, else queues it', async () => {
  const asked = [];
  const quick = setup({ deps: { checkNow: async (pageId, reason) => { asked.push([pageId, reason]); return record([{ id: 'a', verdict: VERDICT.STALE, raw: '14 days', product: { name: 'Enbrel' } }]); } } });
  assert.match(await quick.h.rovoPageFindings({ pageId: '10' }), /"14 days" for Enbrel/);
  assert.deepEqual(asked, [['10', 'asked in Rovo']]);
  assert.equal(quick.queued.length, 0, 'checked at once, not queued');
  const slow = setup({ deps: { agentCheckMs: 20, checkNow: () => new Promise((r) => setTimeout(() => r(record([])), 200)) } });
  assert.match(await slow.h.rovoPageFindings({ pageId: '10' }), /not checked this page yet/);
  assert.equal(slow.queued.at(-1).pageId, '10');
  const broken = setup({ deps: { checkNow: async () => { throw new Error('DailyMed down'); } } });
  assert.match(await broken.h.rovoPageFindings({ pageId: '10' }), /not checked this page yet/);
  assert.equal(broken.queued.length, 1);
  assert.match(await quick.h.rovoPageFindings({ pageId: '11' }), /cannot see/, 'never for a page the person cannot open');
  assert.equal(asked.length, 1);
});

test('two spaces with one name are told apart by the end of their key; others keep their name', async () => {
  const spaces = [{ id: 1, name: 'Anbu', key: '~557058aa00bb11cc22dd33ee44ff55aa0c0ffe' }, { id: 2, name: 'Anbu', key: '~557058aa11bb22cc33dd44ee55ff66aa771234' }, { id: 3, name: 'MEDINFO', key: 'MEDINFO' }];
  const h = makeHandlers({ store: { get: async () => null, set: async () => {}, list: async () => [] }, enqueue: async () => {}, asUser: async () => ({ ok: true, json: async () => ({ results: spaces }) }), readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({}), labels: () => ({}) });
  assert.deepEqual((await h.ui.mySpaces()).map((s) => s.name), ['Anbu (…0c0ffe)', 'Anbu (…771234)', 'MEDINFO']);
});

test('the space list reads every page of spaces, in name order', async () => {
  const asked = [];
  const asUser = async (url) => {
    asked.push(url);
    const at = Number(url.match(/cursor=(\d+)/)?.[1] ?? 0);
    return { ok: true, json: async () => ({ results: [{ id: at + 1, name: ['Zeta', 'Pharmacy', 'Alpha'][at], key: `K${at}` }], _links: at < 2 ? { next: `/api/v2/spaces?limit=250&cursor=${at + 1}` } : {} }) };
  };
  const h = makeHandlers({ store: { get: async () => null, set: async () => {}, list: async () => [] }, enqueue: async () => {}, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({}), labels: () => ({}) });
  assert.deepEqual((await h.ui.mySpaces()).map((s) => s.name), ['Alpha', 'Pharmacy', 'Zeta']);
  assert.equal(asked[1], '/wiki/api/v2/spaces?limit=250&cursor=1');
});

test('the overview drops the records of pages that no longer exist, and keeps hidden ones that do', async () => {
  const asApp = async (path) => {
    const ids = decodeURIComponent(path.match(/id=([^&]*)/)[1]).split(',');
    return { ok: true, status: 200, json: async () => ({ results: ids.filter((i) => i === '11').map((id) => ({ id, status: 'current' })) }) };
  };
  const { h, m } = setup({ canSee: ['10'], deps: { asApp } });
  for (const id of ['10', '11', '12']) m.set(`page:${id}`, { ...record([]), pageId: id, products: ['s'] });
  for (const id of ['10', '11', '12']) m.set(`use:s:${id}`, { pageId: id });
  const o = await h.ui.overview();
  assert.equal(o.pages, 1);
  assert.deepEqual([...m.keys()].filter((k) => /^(page|use):/.test(k)).sort(), ['page:10', 'page:11', 'use:s:10', 'use:s:11']);
});

test('a page list cut at the 5,000-key cap is said in the overview, not hidden (blind judge round 11)', async () => {
  const { h, m } = setup();
  m.set('page:10', record([]));
  assert.equal((await h.ui.overview()).cut, undefined);
  const rows = [{ key: 'page:10', value: record([]) }];
  rows.truncated = true;
  const store = { get: async () => null, set: async () => {}, delete: async () => {}, list: async (p) => (p === 'page:' ? rows : []) };
  const asUser = async (path) => ({ ok: true, status: 200, json: async () => ({ results: path.includes('id=') ? [{ id: '10' }] : [] }) });
  const cut = makeHandlers({ store, enqueue: async () => {}, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({}), labels: () => ({}) });
  assert.match((await cut.ui.overview()).cut, /only the first 1 page records/);
});
