import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { labelService, MAX_VERSIONS_BACK } from '../src/app/labels.js';
import { checkPage, bylineTitle } from '../src/app/check.js';
import { runWatch } from '../src/app/watch.js';
import { buildCatalog } from '../src/products/catalog.js';
import { VERDICT } from '../src/history/timeline.js';

const fx = (f) => readFileSync(new URL(`./fixtures/labels/${f}`, import.meta.url), 'utf8');
const ENBREL = fx('etanercept-v218.xml').match(/<setId root="([^"]+)"/)[1];

function memoryStore() {
  const m = new Map();
  return {
    m,
    get: async (k) => structuredClone(m.get(k)),
    set: async (k, v) => { m.set(k, structuredClone(v)); },
    delete: async (k) => { m.delete(k); },
    list: async (prefix) => [...m].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value })),
  };
}

// A fake DailyMed serving real Enbrel label files.
function fakeDailyMed({ current = 'etanercept-v218.xml', listed = [218, 199, 198, 196], archived = { 199: 'etanercept-v199.xml', 198: 'etanercept-v198.xml', 196: 'etanercept-v196.xml' } } = {}) {
  const calls = [];
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => body, json: async () => JSON.parse(body), arrayBuffer: async () => (typeof body === 'string' ? strToU8(body) : body).buffer });
  const fetch = async (url) => {
    calls.push(url);
    if (url.includes('/history.json')) return reply(200, JSON.stringify({ data: { history: listed.map((v) => ({ spl_version: v, published_date: `pub-${v}` })) }, metadata: { total_pages: 1 } }));
    if (url.includes('getFile.cfm')) {
      const v = Number(new URL(url).searchParams.get('version'));
      return archived[v] ? reply(200, zipSync({ 'label.xml': strToU8(fx(archived[v])) })) : reply(404, 'nf');
    }
    if (url.endsWith('.xml')) return reply(200, fx(current));
    return reply(404, '');
  };
  return { fetch, calls };
}

const catalog = buildCatalog([{ key: 'enbrel', setId: ENBREL, names: ['Enbrel'] }]);
const page = (body, title = 'Biologics storage') => ({ pageId: '101', title, spaceId: 's1', version: 3, body });

test('a stale number gets its dated window and its direction; history is read only for it', async () => {
  const store = memoryStore();
  const dm = fakeDailyMed();
  const labels = labelService({ store, fetch: dm.fetch });
  const rec = await checkPage(page('<table><tr><th>Product</th><th>Form</th><th>Room temperature</th></tr><tr><td>Enbrel</td><td>single-dose prefilled syringe</td><td>14 days</td></tr><tr><td>Enbrel</td><td>single-dose prefilled syringe</td><td>30 days</td></tr></table>'), { catalog, labels, store });
  const [stale, current] = rec.findings;
  assert.equal(stale.verdict, VERDICT.STALE);
  assert.equal(stale.since.lastRight.version, 198);
  assert.equal(stale.since.lastRight.date, 'pub-198');
  assert.equal(stale.direction, 'stricter_than_label');
  assert.equal(current.verdict, VERDICT.CURRENT);
  // 199 no, 196 yes, then 198 yes: 3 reads, no more
  assert.ok(dm.calls.filter((u) => u.includes('getFile.cfm')).length <= 3);
  assert.equal(bylineTitle(rec), 'Perse: 1 out of date');
  assert.ok(store.m.has(`use:${ENBREL}:101`));
});

// A long history: 100-179 say what v199 says (the number not there yet),
// 180-198 what v198 says, 199-217 what v199 says again: right only in a middle stretch.
function longHistory({ missing = [] } = {}) {
  const listed = [218, ...Array.from({ length: 118 }, (_, i) => 217 - i)];
  const archived = {};
  for (const v of listed.slice(1)) if (!missing.includes(v)) archived[v] = v <= 198 && v >= 180 ? 'etanercept-v198.xml' : 'etanercept-v199.xml';
  return fakeDailyMed({ listed, archived });
}
const SYRINGE_14 = '<p>Enbrel single-dose prefilled syringe: room temperature up to 14 days.</p>';

test('a change 19 versions back is found by bisection in a few reads, with the exact neighbouring pair', async () => {
  const store = memoryStore();
  const dm = longHistory();
  const rec = await checkPage(page(SYRINGE_14), { catalog, labels: labelService({ store, fetch: dm.fetch }), store });
  const f = rec.findings[0];
  assert.equal(f.verdict, VERDICT.STALE);
  assert.deepEqual([f.since.lastRight.version, f.since.firstWrong.version], [198, 199]);
  const reads = dm.calls.filter((u) => u.includes('getFile.cfm')).length;
  assert.ok(reads <= 12, `read ${reads} versions`);
});

test('a version DailyMed does not keep is stepped over; the window widens to the next kept version', async () => {
  const store = memoryStore();
  const dm = longHistory({ missing: [199] });
  const rec = await checkPage(page(SYRINGE_14), { catalog, labels: labelService({ store, fetch: dm.fetch }), store });
  const f = rec.findings[0];
  assert.equal(f.verdict, VERDICT.STALE);
  assert.deepEqual([f.since.lastRight.version, f.since.firstWrong.version], [198, 200]);
});

test('a second check uses the stored labels instead of downloading again', async () => {
  const store = memoryStore();
  const dm = fakeDailyMed();
  const labels = labelService({ store, fetch: dm.fetch });
  const body = '<p>Enbrel single-dose prefilled syringe: room temperature up to 14 days.</p>';
  await checkPage(page(body), { catalog, labels, store });
  const before = dm.calls.length;
  await checkPage(page(body), { catalog, labelService, labels: labelService({ store, fetch: dm.fetch }), store });
  assert.equal(dm.calls.length, before);
});

test('the walk back stops at the cap and says the number is in none of the versions read', async () => {
  const store = memoryStore();
  const listed = [218, ...Array.from({ length: 20 }, (_, i) => 217 - i)];
  const dm = fakeDailyMed({ listed, archived: {} });
  const labels = labelService({ store, fetch: dm.fetch });
  const rec = await checkPage(page('<p>Enbrel single-dose prefilled syringe: room temperature up to 60 days.</p>'), { catalog, labels, store });
  assert.equal(rec.findings[0].verdict, VERDICT.NOT_IN_LABEL);
  assert.equal(rec.findings[0].direction, 'looser_than_label');
  assert.equal(dm.calls.filter((u) => u.includes('getFile.cfm')).length, MAX_VERSIONS_BACK);
});

test('unknown product, dismissed numbers, and a label outage are all shown, never hidden', async () => {
  const store = memoryStore();
  const labels = labelService({ store, fetch: fakeDailyMed().fetch });
  const body = '<p>Keep the pens at room temperature for 28 days.</p><p>Enbrel prefilled syringe: room temperature, 30 days.</p>';
  const first = await checkPage(page(body, 'Clinic fridge'), { catalog, labels, store });
  assert.equal(first.findings[0].code, 'PRODUCT_UNKNOWN');
  const rec = await store.get('page:101');
  rec.dismissed = [first.findings[0].id];
  await store.set('page:101', rec);
  const again = await checkPage(page(body, 'Clinic fridge'), { catalog, labels, store });
  assert.equal(again.findings[0].verdict, 'dismissed');

  const down = labelService({ store: memoryStore(), fetch: async () => ({ ok: false, status: 503, text: async () => '' }) });
  const out = await checkPage(page(body, 'Clinic fridge'), { catalog, labels: down, store: memoryStore() });
  assert.equal(out.findings[1].code, 'LABEL_UNAVAILABLE');
  assert.equal(out.findings[1].verdict, VERDICT.NEEDS_MANUAL);
});

test('the watch reopens only pages that use a label with a new version', async () => {
  const store = memoryStore();
  const old = fakeDailyMed({ current: 'etanercept-v199.xml', listed: [199, 198] });
  await checkPage(page('<p>Enbrel prefilled syringe: room temperature, 30 days.</p>'), { catalog, labels: labelService({ store, fetch: old.fetch }), store });
  await store.set('use:other-label:202', { pageId: '202' });
  const queued = [];
  const dm = fakeDailyMed();
  const labels = labelService({ store, fetch: dm.fetch });
  const log = await runWatch({
    store,
    labels,
    listKeys: store.list,
    enqueue: async (b) => queued.push(b),
    fetchHistory: async () => [{ version: 218, publishedDate: 'May 20, 2026' }, { version: 199, publishedDate: 'Jul 04, 2022' }],
  });
  assert.equal(log.changed.length, 1);
  assert.deepEqual([log.changed[0].from, log.changed[0].to], [199, 218]);
  assert.deepEqual(queued.map((q) => q.pageId), ['101']);
  assert.equal((await store.get(`label:${ENBREL}`)).label.version, 218);

  const quiet = [];
  const again = await runWatch({ store, labels, listKeys: store.list, enqueue: async (b) => quiet.push(b), fetchHistory: async () => [{ version: 218 }] });
  assert.equal(again.changed.length, 0);
  assert.equal(quiet.length, 0);
  assert.ok(await store.get('watch:last'));
});
