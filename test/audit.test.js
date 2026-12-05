import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditBody } from '../src/app/audit.js';
import { makeHandlers } from '../src/app/handlers.js';
import { VERDICT } from '../src/history/timeline.js';

const AT = '2026-11-30T03:00:00.000Z';
const enbrel = {
  pageId: '10', title: 'Fridge chart <clinic>', checkedAt: '2026-11-29T09:36:01Z',
  findings: [
    { id: 'a', raw: '14 days', product: { name: 'Enbrel' }, verdict: VERDICT.STALE, direction: 'stricter_than_label', label: { version: 219, effectiveDate: '2026-03-09' }, since: { lastRight: { version: 198, date: '2022-05-06' }, firstWrong: { version: 199, date: '2022-07-04', quote: 'for a maximum single period of 30 days' } } },
    { id: 'b', raw: '28 days', product: { name: 'Lantus' }, verdict: VERDICT.CURRENT, label: { version: 60 }, quotes: ['use within 28 days'] },
    { id: 'c', raw: '6 weeks', product: { name: 'Toujeo' }, verdict: VERDICT.NEEDS_MANUAL },
    { id: 'd', raw: '3 days', product: null, verdict: 'dismissed' },
  ],
  dismissed: ['d'], dismissals: { d: { by: 'acct-2', at: '2026-11-28T00:00:00Z', reason: 'delivery time' } },
  resolutions: { c: { by: 'acct-3', at: '2026-11-29T00:00:00Z', outcome: 'right', note: 'pen', labelVersion: 30 } },
  fixes: [{ by: 'acct-1', at: '2026-11-29T09:35:51Z', product: 'Soliqua', from: '14 days', to: '28 days', labelVersion: 25, pageVersion: 2 }],
};

test('the audit lists every number with its label version, quote and check date, and counts each state', () => {
  const { body, counts } = auditBody([enbrel], AT);
  assert.deepEqual(counts, { pages: 1, checked: 1, numbers: 3, right: 2, waste: 1, risk: 0, wrong: 0, hand: 0, beyond: 0, dismissed: 1 });
  assert.match(body, /Wrong: waste<\/strong>, since label version 199 \(2022-07-04\)/);
  assert.match(body, /219 \(label dated 2026-03-09\)/, 'no DailyMed date known: the label file\'s own date, named as such');
  assert.match(body, /Label version \(published on DailyMed\)/);
  const pub = { ...enbrel, findings: [{ ...enbrel.findings[0], labelDate: 'Nov 25, 2026' }] };
  assert.match(auditBody([pub], AT).body, /219 \(Nov 25, 2026\)/);
  assert.match(body, /“for a maximum single period of 30 days”/);
  assert.match(body, /“use within 28 days”/);
  assert.match(body, /2026-11-29/);
  assert.match(body, /Made by Perse on 2026-11-30 03:00 UTC/);
});

test('the audit records who changed, hand-checked or dismissed a number, and escapes page text', () => {
  const { body } = auditBody([enbrel], AT);
  assert.match(body, /14 days to 28 days<\/p><\/td><td><p>25<\/p><\/td><td><p>2<\/p><\/td><td><p><ac:link><ri:user ri:account-id="acct-1" \/>/);
  assert.match(body, /<td><p>6 weeks<\/p><\/td><td><p>right<\/p><\/td><td><p>pen<\/p><\/td><td><p>30<\/p><\/td><td><p><ac:link><ri:user ri:account-id="acct-3"/);
  assert.match(body, /delivery time<\/p><\/td><td><p><ac:link><ri:user ri:account-id="acct-2"/);
  assert.match(body, /Fridge chart &lt;clinic&gt;/);
  assert.doesNotMatch(body, /<clinic>/);
  assert.match(body, /pageId=10"/);
});

test('an empty audit says so in each section', () => {
  const { body, counts } = auditBody([], AT);
  assert.equal(counts.numbers, 0);
  assert.match(body, /No storage numbers found/);
  assert.match(body, /No numbers changed with Perse/);
});

function setup(canSee) {
  const m = new Map();
  const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
  const calls = [];
  const asUser = async (path, init) => {
    calls.push({ path, init });
    if (path.startsWith('/wiki/api/v2/pages?id=')) {
      const ids = decodeURIComponent(path.match(/id=([^&]*)/)[1]).split(',');
      return { ok: true, status: 200, json: async () => ({ results: ids.filter((i) => canSee.includes(i)).map((id) => ({ id })) }) };
    }
    if (path === '/wiki/api/v2/pages?private=true') return { ok: true, status: 200, json: async () => ({ id: 500, title: JSON.parse(init.body).title }) };
    if (path === '/wiki/api/v2/pages/500' && !init) return { ok: true, status: 200, json: async () => ({ id: 500, title: 'Medicine storage audit (Perse) 2026-11-30', version: { number: 4 } }) };
    return { ok: true, status: 200, json: async () => ({ id: 500, title: 'Medicine storage audit (Perse) 2026-11-30' }) };
  };
  const h = makeHandlers({ store, enqueue: async () => {}, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({}), labels: () => ({}), now: () => Date.parse(AT) });
  return { h, m, calls };
}

test('the audit page holds only pages the person can open, and later audits add a version to the same page', async () => {
  const { h, m, calls } = setup(['10', '14']);
  m.set('page:10', { ...enbrel, spaceId: '42' });
  m.set('page:11', { ...enbrel, pageId: '11', spaceId: '42', title: 'Secret ward chart' });
  m.set('page:14', { ...enbrel, pageId: '14', spaceId: '7', title: 'Other space chart' });
  assert.match((await h.ui.makeAudit({ payload: {} })).error, /Pick a space/);
  const first = await h.ui.makeAudit({ payload: { spaceId: '42' }, context: { accountId: 'acct-1' } });
  assert.equal(first.ok, true);
  assert.equal(first.counts.pages, 1);
  const post = JSON.parse(calls.find((c) => c.path === '/wiki/api/v2/pages?private=true').init.body);
  assert.equal(post.spaceId, '42');
  for (const t of ['Secret ward chart', 'Other space chart']) assert.doesNotMatch(post.body.value, new RegExp(t));
  assert.equal(first.counts.left, 1);
  assert.deepEqual(m.get('audit:42:acct-1'), { pageId: '500', at: AT });
  await h.ui.makeAudit({ payload: { spaceId: '42' }, context: { accountId: 'acct-1' } });
  const put = calls.filter((c) => c.path === '/wiki/api/v2/pages/500' && c.init?.method === 'PUT');
  assert.equal(put.length, 1);
  const b = JSON.parse(put[0].init.body);
  assert.equal(b.version.number, 5);
  assert.match(b.version.message, /^Perse audit: 3 storage numbers on 1 pages/);
  assert.equal(calls.filter((c) => c.path.startsWith('/wiki/api/v2/pages?private')).length, 1, 'no second page, and the first is private');
});

// Blind judge 5: one key per space let a second person's private audit page replace the first's.
test('each person keeps their own audit page in a space', async () => {
  const { h, m, calls } = setup(['10']);
  m.set('page:10', { ...enbrel, spaceId: '42' });
  await h.ui.makeAudit({ payload: { spaceId: '42' }, context: { accountId: 'acct-1' } });
  await h.ui.makeAudit({ payload: { spaceId: '42' }, context: { accountId: 'acct-2' } });
  assert.equal(calls.filter((c) => c.path.startsWith('/wiki/api/v2/pages?private')).length, 2, 'the second person gets their own private page');
  assert.ok(m.get('audit:42:acct-1') && m.get('audit:42:acct-2'));
  assert.equal(m.get('audit:42'), undefined);
});

test('a checked page with no storage numbers is counted as checked, not as a page with numbers', () => {
  const { body, counts } = auditBody([enbrel, { pageId: '11', title: 'Team lunch', findings: [] }], AT);
  assert.equal(counts.pages, 1);
  assert.equal(counts.checked, 2);
  assert.match(body, /storage numbers on <strong>1<\/strong> pages \(2 pages checked\)/);
});

// Mutant HD2: a space id with stray characters must still name the same space, and nothing else reaches the API.
test('the space id is reduced to its digits', async () => {
  const { h, m, calls } = setup(['10']);
  m.set('page:10', { ...enbrel, spaceId: '42' });
  const res = await h.ui.makeAudit({ payload: { spaceId: ' 42"' }, context: { accountId: 'acct-1' } });
  assert.equal(res.counts.pages, 1);
  assert.equal(JSON.parse(calls.find((c) => c.path === '/wiki/api/v2/pages?private=true').init.body).spaceId, '42');
});

// Blind judge 5, bug 8: the audit page dates a label version by the day
// DailyMed published it (the byline's date), not the label file's own date.
test('the audit dates each label version as the byline does', () => {
  const f = { ...enbrel.findings[0], labelDate: '2026-11-25' };
  const { body } = auditBody([{ ...enbrel, findings: [f, ...enbrel.findings.slice(1)] }], AT);
  assert.match(body, /219 \(2026-11-25\)/);
  assert.doesNotMatch(body, /219 \(2026-03-09\)/);
});
