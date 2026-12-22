// The Forge entry points in src/index.js, run with the Forge modules replaced
// by fakes: a fake Confluence, a fake key-value store and queue, and a fake
// DailyMed that serves real label files (Enbrel versions 198, 199 and 218).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';

const ENBREL = 'a002b40c-097d-47a5-957f-7a7b1807af7f';
const label = (v) => readFileSync(new URL(`./fixtures/labels/etanercept-v${v}.xml`, import.meta.url), 'utf8');
const LABELS = { 198: label(198), 199: label(199), 218: label(218) };

const kv = new Map();
const queued = [];
const confluence = [];
let page = { version: 3, body: '' };
let adminOps = [{ operation: 'administer', targetType: 'application' }, { operation: 'use', targetType: 'application' }];

const res = (status, body) => ({
  ok: status < 300, status,
  json: async () => body, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength),
});

async function requestConfluence(path, init) {
  confluence.push({ path, init });
  if (path.startsWith('/wiki/rest/api/user/current')) return adminOps === 'fail' ? res(500, {}) : res(200, { accountId: 'acct-9', operations: adminOps });
  if (init?.method === 'POST') return res(201, { id: 'c1' });
  // Space 77 lists 100 pages per call for ever; space 78 has 150 pages.
  const sp = path.match(/^\/wiki\/api\/v2\/spaces\/(7[78])\/pages\?(?:.*cursor=(\d+))?/);
  if (sp) {
    const at = Number(sp[2] ?? 0);
    const last = sp[1] === '78' ? 150 : Infinity;
    const results = Array.from({ length: Math.min(100, last - at) }, (_, i) => ({ id: `${sp[1]}${at + i}` }));
    return res(200, { results, _links: at + 100 < last ? { next: `/api/v2/spaces/${sp[1]}/pages?limit=100&cursor=${at + 100}` } : {} });
  }
  if (/\/pages\/10\/versions/.test(path)) return res(200, { results: Array.from({ length: page.version }, (_, i) => ({ number: i + 1, createdAt: `2026-01-0${i + 1}T00:00:00Z` })) });
  if (/\/pages\/10\?/.test(path) || /\/content\/10\?/.test(path)) {
    const n = Number((path.match(/version=(\d+)/) ?? [])[1] ?? page.version);
    return res(200, { id: '10', title: 'Clinic fridge chart', spaceId: '5', ownerId: 'owner-1', version: { number: n, authorId: 'editor-1' }, body: { storage: { value: page.body } } });
  }
  return res(404, {});
}

let dailyMedDown = false;
async function fetchDailyMed(url) {
  if (dailyMedDown) return res(503, '');
  if (url.endsWith(`/spls/${ENBREL}.xml`)) return res(200, LABELS[218]);
  if (url.includes(`/spls/${ENBREL}/history.json`)) {
    return res(200, { data: { history: [218, 199, 198].map((v) => ({ spl_version: String(v), published_date: { 218: 'May 11, 2026', 199: 'Jul 04, 2022', 198: 'May 06, 2022' }[v] })) }, metadata: { total_pages: '1' } });
  }
  const m = url.match(/getFile\.cfm\?type=zip&setid=([^&]+)&version=(\d+)/);
  if (m && LABELS[m[2]]) return res(200, zipSync({ [`v${m[2]}.xml`]: strToU8(LABELS[m[2]]) }));
  return res(404, '');
}

const query = () => {
  let prefix = '';
  const q = { where: (_k, p) => { prefix = p; return q; }, limit: () => q, cursor: () => q,
    getMany: async () => ({ results: [...kv].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value: structuredClone(value) })) }) };
  return q;
};

mock.module('@forge/kvs', { namedExports: {
  kvs: { get: async (k) => structuredClone(kv.get(k)), set: async (k, v) => { kv.set(k, structuredClone(v)); }, delete: async (k) => { kv.delete(k); }, query },
  WhereConditions: { beginsWith: (p) => p },
} });
mock.module('@forge/api', {
  defaultExport: { asApp: () => ({ requestConfluence }), asUser: () => ({ requestConfluence }), fetch: fetchDailyMed },
  namedExports: { route: (s, ...v) => s.reduce((a, x, i) => a + x + (i < v.length ? encodeURIComponent(v[i]) : ''), ''), assumeTrustedRoute: (s) => s },
});
mock.module('@forge/resolver', { defaultExport: class { constructor() { this.d = {}; } define(n, f) { this.d[n] = f; } getDefinitions() { return this.d; } } });
// The app's dated copy of DailyMed is replaced by a known one: these tests
// must not change as the real copy is rebuilt.
const copyState = { copy: { format: 1, builtAt: null, products: {} } };
mock.module(new URL('../src/products/label-copy.json', import.meta.url).href, { defaultExport: new Proxy({}, { get: (_, k) => copyState.copy[k], has: (_, k) => k in copyState.copy, ownKeys: () => Reflect.ownKeys(copyState.copy), getOwnPropertyDescriptor: (_, k) => ({ ...Reflect.getOwnPropertyDescriptor(copyState.copy, k), configurable: true }) }) });
mock.module('@forge/events', { namedExports: { Queue: class { async push(x) { queued.push(x); } } } });

const idx = await import('../src/index.js');
(await import('../src/dailymed/client.js')).net.waitMs = 0;
const ROW = '<table><tbody><tr><th>Product</th><th>Form</th><th>Out of the refrigerator</th></tr><tr><td>Enbrel</td><td>single-dose prefilled syringe</td><td>May be kept at room temperature up to 14 days</td></tr></tbody></table>';

test('a page event is queued, and the worker checks the page end to end', async () => {
  page = { version: 3, body: ROW };
  await idx.onPageEvent({ eventType: 'avi:confluence:updated:page', content: { id: 10 } });
  assert.deepEqual(queued.at(-1), { body: { kind: 'check-page', pageId: '10', reason: 'page edited' } });
  await idx.checkWorker(queued.at(-1));
  const rec = kv.get('page:10');
  const f = rec.findings[0];
  assert.equal(f.verdict, 'stale');
  assert.equal(f.since.lastRight.version, 198);
  assert.equal(f.since.firstWrong.version, 199);
  assert.equal(f.labelDays, 30);
  assert.equal(f.written.pageVersion, 1, 'dated from the page history');
  assert.ok(kv.has(`use:${ENBREL}:10`));
  assert.ok(!kv.has('progress:10'), 'the progress note is gone once the check is saved');
  assert.equal(confluence.filter((c) => c.init?.method === 'POST').length, 0, 'no comment while "Tell page owners" is off');
});

test('with "Tell page owners" on, the next check posts one comment as the app, once', async () => {
  kv.set('settings:notify', { on: true });
  await idx.checkWorker({ body: { kind: 'check-page', pageId: '10', reason: 'label watch' } });
  const posts = confluence.filter((c) => c.init?.method === 'POST');
  assert.equal(posts.length, 1);
  assert.equal(posts[0].path, '/wiki/api/v2/footer-comments');
  const body = JSON.parse(posts[0].init.body).body.value;
  assert.match(body, /ri:account-id="owner-1"/);
  assert.match(body, /ri:account-id="editor-1"/);
  assert.match(body, /version 199/);
  // Automation flows match this line, and Jira shows {{comment.body}} raw: straight quotes came out as &quot; (MSD-19, 2026-12-12).
  assert.match(body, /<p>Posted by Perse because this site turned on “Tell page owners”\./);
  await idx.checkWorker({ body: { kind: 'check-page', pageId: '10', reason: 'edit' } });
  assert.equal(confluence.filter((c) => c.init?.method === 'POST').length, 1, 'never twice');
});

test('the byline title, the UI resolver and the Rovo action are wired to the same record', async () => {
  assert.equal((await idx.bylineProps({ context: { extension: { content: { id: 10 } } } })).title, "Perse: 1 doesn't match the label (1 waste)");
  const got = await idx.uiResolver.getPage({ context: { extension: { content: { id: 10 } } } });
  assert.equal(got.record.findings[0].verdict, 'stale');
  const said = await idx.rovoCheckText({ text: 'Enbrel prefilled syringe: room temperature up to 14 days.' });
  assert.match(await idx.rovoAnswerQuestion({ question: 'How long can an Enbrel prefilled syringe stay at room temperature?' }), /The label says/);
  assert.match(await idx.rovoAnswerQuestion({ question: 'How long does an opened pen last?' }), /could not tell which medicine/);
  assert.match(said, /Wrong: waste \(out of date: an older label version gave it\)/);
  assert.match(said, /version 198/);
});

test('site-wide controls refuse anyone Confluence does not call an administrator', async () => {
  const before = structuredClone(kv.get('settings:notify'));
  const posts = queued.length;
  for (const ops of [[{ operation: 'use', targetType: 'application' }, { operation: 'administer', targetType: 'space' }], [], 'fail']) {
    adminOps = ops;
    const ctx = { context: { accountId: 'acct-9' } };
    assert.equal((await idx.uiResolver.getSettings(ctx)).canAdmin, false);
    assert.match((await idx.uiResolver.setNotify({ payload: { on: false }, ...ctx })).error, /administrator/);
    assert.match((await idx.uiResolver.checkSite(ctx)).error, /administrator/);
    assert.match((await idx.uiResolver.addProduct({ payload: { setId: ENBREL }, ...ctx })).error, /administrator/);
    assert.match((await idx.uiResolver.searchProducts({ payload: { name: 'Humira' }, ...ctx })).error, /administrator/);
    assert.match((await idx.uiResolver.removeProduct({ payload: { setId: ENBREL }, ...ctx })).error, /administrator/);
  }
  assert.deepEqual(kv.get('settings:notify'), before, 'the setting did not change');
  assert.equal(queued.length, posts, 'nothing was queued');
});

test('an administrator can change them, and a removed product records who removed it', async () => {
  adminOps = [{ operation: 'administer', targetType: 'application' }];
  const ctx = { context: { accountId: 'acct-1' } };
  assert.equal((await idx.uiResolver.getSettings(ctx)).canAdmin, true);
  const r = await idx.uiResolver.setNotify({ payload: { on: false }, ...ctx });
  assert.equal(r.notify.on, false);
  assert.equal(r.notify.by, 'acct-1');
  kv.set('catalog:custom', [{ setId: 'aaaaaaaa-0000-0000-0000-000000000001', names: ['TESTPRODUCT'], generics: [] }]);
  assert.deepEqual(await idx.uiResolver.removeProduct({ payload: { setId: 'aaaaaaaa-0000-0000-0000-000000000001' }, ...ctx }), { removed: 1 });
  const log = (await idx.uiResolver.getSettings(ctx)).removed;
  assert.equal(log.length, 1);
  assert.deepEqual([log[0].names, log[0].by], [['TESTPRODUCT'], 'acct-1']);
  assert.deepEqual(await idx.uiResolver.removeProduct({ payload: { setId: 'aaaaaaaa-0000-0000-0000-000000000001' }, ...ctx }), { removed: 0 });
  assert.equal((await idx.uiResolver.getSettings(ctx)).removed.length, 1, 'removing nothing logs nothing');
});

test('when DailyMed is down, the page says so, is queued again in 15 minutes, and clears once read', async () => {
  for (const k of [...kv.keys()]) if (/^(label|hist|ver):/.test(k)) kv.delete(k);
  dailyMedDown = true;
  await idx.checkWorker({ body: { kind: 'check-page', pageId: '10', reason: 'edit' } });
  const f = kv.get('page:10').findings[0];
  assert.equal(f.code, 'LABEL_UNAVAILABLE');
  assert.match(f.message, /15 minutes, and then once a day for a week/);
  assert.deepEqual(queued.at(-1), { body: { kind: 'check-page', pageId: '10', reason: 'label could not be read', attempt: 1 }, delayInSeconds: 900 });
  assert.ok(kv.has('retry:10'));
  const watched = await idx.labelWatch();
  assert.equal(watched.retries.queued, 1, 'the daily watch picks it up too');
  dailyMedDown = false;
  await idx.checkWorker(queued.at(-1));
  assert.equal(kv.get('page:10').findings[0].verdict, 'stale');
  assert.equal(kv.has('retry:10'), false);
});

test('a new page whose check is already queued is not queued again by its created event', async () => {
  kv.set('progress:55', { state: 'queued', at: new Date().toISOString() });
  const n = queued.length;
  await idx.onPageEvent({ eventType: 'avi:confluence:created:page', content: { id: 55 } });
  assert.equal(queued.length, n);
  await idx.onPageEvent({ eventType: 'avi:confluence:updated:page', content: { id: 55 } });
  assert.equal(queued.length, n + 1, 'an edit is always checked');
  kv.delete('progress:55');
  await idx.onPageEvent({ eventType: 'avi:confluence:created:page', content: { id: 56 } });
  assert.equal(queued.length, n + 2);
});

test('page events are named in words, because the owner comment shows the reason', async () => {
  const { eventWords } = await import('../src/index.js');
  assert.equal(eventWords('avi:confluence:created:page'), 'page created');
  assert.equal(eventWords('avi:confluence:updated:page'), 'page edited');
  assert.equal(eventWords('avi:confluence:initialized:page'), 'live doc created');
  assert.equal(eventWords('avi:confluence:started:page'), 'live doc edited');
  assert.equal(eventWords('avi:confluence:snapshotted:page'), 'live doc edited');
  assert.equal(eventWords('avi:confluence:published:page'), 'live doc turned into a page');
  assert.equal(eventWords(undefined), 'page event');
});

test('Perse listens for live docs too, and each event it listens for queues a check', async () => {
  const yml = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  const events = [...yml.matchAll(/- (avi:confluence:\w+:page)/g)].map((m) => m[1]);
  assert.deepEqual(events.map((e) => e.split(':')[2]), ['created', 'updated', 'initialized', 'started', 'snapshotted', 'published']);
  for (const [i, eventType] of events.entries()) {
    await idx.onPageEvent({ eventType, content: { id: 900 + i, subType: 'live' } });
    assert.equal(queued.at(-1).body.pageId, String(900 + i));
    assert.notEqual(queued.at(-1).body.reason, 'page event', eventType);
  }
  kv.set('progress:950', { state: 'queued', at: new Date().toISOString() });
  const n = queued.length;
  await idx.onPageEvent({ eventType: 'avi:confluence:initialized:page', content: { id: 950 } });
  assert.equal(queued.length, n, 'a new live doc whose check is already queued is not queued twice');
  kv.delete('progress:950');
});

test('"Check every page" lists 1,000 pages per run and queues the rest from the same cursor', async () => {
  queued.length = 0;
  await idx.checkWorker({ body: { kind: 'check-space', spaceId: '77' } });
  const pages = queued.filter((q) => q.body.kind === 'check-page');
  const more = queued.filter((q) => q.body.kind === 'check-space');
  assert.equal(pages.length, idx.SPACE_PAGES_PER_RUN * 100);
  assert.deepEqual(more.map((q) => q.body), [{ kind: 'check-space', spaceId: '77', next: '/api/v2/spaces/77/pages?limit=100&cursor=1000' }]);
  queued.length = 0;
  await idx.checkWorker(more[0]);
  assert.equal(queued.find((q) => q.body.kind === 'check-page').body.pageId, '771000', 'the follow-up starts where the first run stopped');
  queued.length = 0;
  await idx.checkWorker({ body: { kind: 'check-space', spaceId: '78' } });
  assert.equal(queued.filter((q) => q.body.kind === 'check-page').length, 150);
  assert.equal(queued.filter((q) => q.body.kind === 'check-space').length, 0, 'a space that fits ends there');
});

test('an edit event during a run of fixes is not checked; the run\'s own check is', async () => {
  kv.set('page:10', { pageId: '10', findings: [], fixing: new Date().toISOString() });
  const before = confluence.length;
  await idx.checkWorker({ body: { kind: 'check-page', pageId: '10', reason: 'page edited' } });
  assert.equal(confluence.length, before, 'the half-changed page is not read');
  assert.ok(kv.get('page:10').fixing);
  await idx.checkWorker({ body: { kind: 'check-page', pageId: '10', reason: 'number fixed by a person' } });
  assert.ok(confluence.length > before);
  assert.equal(kv.get('page:10').fixing, undefined, 'the new record is not marked');
});
