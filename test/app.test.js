import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { labelService, MAX_VERSIONS_BACK } from '../src/app/labels.js';
import { checkPage, bylineTitle } from '../src/app/check.js';
import { runWatch } from '../src/app/watch.js';
import { reopenEntry, reopenLine, reopenHistory, isLabelReason } from '../src/app/reopen.js';
import { buildCatalog } from '../src/products/catalog.js';
import { VERDICT } from '../src/history/timeline.js';
import { checkAsOf } from '../src/app/asof.js';
import { net } from '../src/dailymed/client.js';

net.waitMs = 0;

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
function fakeDailyMed({ current = 'etanercept-v218.xml', listed = [218, 199, 198, 196], archived = { 199: 'etanercept-v199.xml', 198: 'etanercept-v198.xml', 196: 'etanercept-v196.xml' }, dates = {} } = {}) {
  const calls = [];
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => body, json: async () => JSON.parse(body), arrayBuffer: async () => (typeof body === 'string' ? strToU8(body) : body).buffer });
  const fetch = async (url) => {
    calls.push(url);
    if (url.includes('/history.json')) return reply(200, JSON.stringify({ data: { history: listed.map((v) => ({ spl_version: v, published_date: dates[v] ?? `pub-${v}` })) }, metadata: { total_pages: 1 } }));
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
  // before and after: the sentence that held 14 days, and the one that replaced it
  assert.match(stale.since.lastRight.quote, /14 days/);
  assert.match(stale.since.firstWrong.quote, /30 days/);
  assert.equal(stale.direction, 'stricter_than_label');
  assert.equal(current.verdict, VERDICT.CURRENT);
  // The one-line picture: 196 and 198 gave 14 days, 199 and today changed it.
  assert.deepEqual(stale.strip.map((v) => `${v.version}:${v.mark}`), ['196:right', '198:right', '199:changed', '218:changed']);
  assert.equal(current.strip, undefined);
  // 199 no, 196 yes, then 198 yes: 3 reads, no more
  assert.ok(dm.calls.filter((u) => u.includes('getFile.cfm')).length <= 3);
  assert.equal(bylineTitle(rec), "Perse: 1 doesn't match the label (1 waste)");
  assert.equal(bylineTitle({ counts: { stale: 5, warmer_than_label: 1, not_in_label: 3, right_for_another_line: 3, needs_manual_verification: 1, current: 11 } }), "Perse: 12 don't match the label, 1 needs manual verification");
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
  // Versions older than the right stretch did not give 14 days yet: "before", never "changed".
  for (const v of f.strip) assert.equal(v.mark, v.version >= 199 ? 'changed' : v.version >= 180 ? 'right' : 'before', `v${v.version}`);
  assert.equal(f.labelDate, f.strip.at(-1).date ?? f.labelDate, 'the current version carries the date the byline shows');
  assert.ok(f.labelDate, 'the current version has a date');
  const reads = dm.calls.filter((u) => u.includes('getFile.cfm')).length;
  assert.ok(reads <= 12, `read ${reads} versions`);
});

// Right in two stretches (150-160 and 190-200): the gallop lands in the older
// one, so the newer change (200 -> 201) must be found with the reads left over.
test('a newer right stretch between the probes is found, so "since" is the latest change', async () => {
  const listed = [218, ...Array.from({ length: 118 }, (_, i) => 217 - i)];
  const archived = {};
  for (const v of listed.slice(1)) archived[v] = (v >= 150 && v <= 160) || (v >= 190 && v <= 200) ? 'etanercept-v198.xml' : 'etanercept-v199.xml';
  const dm = fakeDailyMed({ listed, archived });
  const store = memoryStore();
  const rec = await checkPage(page(SYRINGE_14), { catalog, labels: labelService({ store, fetch: dm.fetch }), store });
  const f = rec.findings[0];
  assert.equal(f.verdict, VERDICT.STALE);
  assert.ok(f.since.lastRight.version >= 190 && f.since.lastRight.version <= 200, `lastRight ${f.since.lastRight.version}`);
  assert.ok(f.since.firstWrong.version > f.since.lastRight.version && f.since.firstWrong.version <= 203);
  assert.ok(f.since.unreadAfter > 0 && f.since.unreadAfter < 217 - f.since.lastRight.version, `unread ${f.since.unreadAfter}`);
});

// Right 185-200 and 212-213: the newer stretch is found from the reads left over.
test('a match in a newer gap is narrowed to the exact pair when reads are left', async () => {
  const listed = [218, ...Array.from({ length: 118 }, (_, i) => 217 - i)];
  const archived = {};
  for (const v of listed.slice(1)) archived[v] = (v >= 185 && v <= 200) || (v >= 212 && v <= 213) ? 'etanercept-v198.xml' : 'etanercept-v199.xml';
  const dm = fakeDailyMed({ listed, archived });
  const store = memoryStore();
  const rec = await checkPage(page(SYRINGE_14), { catalog, labels: labelService({ store, fetch: dm.fetch }), store });
  const f = rec.findings[0];
  assert.deepEqual([f.since.lastRight.version, f.since.firstWrong.version], [213, 214]);
});

// Right only 194-197, between the gallop's probes at 202 and 186 (seen on real
// Enbrel history: a 14-day sentence that lived three versions). With no match,
// the reads left over go into the skipped gaps, so the change is still dated.
test('a short right stretch the gallop jumped over is still found and dated', async () => {
  const listed = [218, ...Array.from({ length: 118 }, (_, i) => 217 - i)];
  const archived = {};
  for (const v of listed.slice(1)) archived[v] = v >= 194 && v <= 197 ? 'etanercept-v198.xml' : 'etanercept-v199.xml';
  const dm = fakeDailyMed({ listed, archived });
  const store = memoryStore();
  const rec = await checkPage(page(SYRINGE_14), { catalog, labels: labelService({ store, fetch: dm.fetch }), store });
  const f = rec.findings[0];
  assert.equal(f.verdict, VERDICT.STALE);
  // The 12 reads run out after the match, so the window is as wide as the gap
  // it was found in (up to the gallop's probe at 203), never undated.
  assert.ok(f.since.lastRight.version >= 194 && f.since.lastRight.version <= 197, `lastRight ${f.since.lastRight.version}`);
  assert.ok(f.since.firstWrong.version > f.since.lastRight.version && f.since.firstWrong.version <= 203, `firstWrong ${f.since.firstWrong.version}`);
  // Reads older than the stretch (100, 155, 187 ...) are grey "before", never red "changed".
  for (const v of f.strip) assert.equal(v.mark, v.version > f.since.lastRight.version ? 'changed' : v.version >= 194 ? 'right' : 'before', `v${v.version}`);
  assert.ok(f.strip.some((v) => v.mark === 'before'));
  assert.ok(dm.calls.filter((u) => u.includes('getFile.cfm')).length <= MAX_VERSIONS_BACK);
});

// Forge keeps at most 240 KiB per stored value: a page of 150 out-of-date rows
// (each with its quotes and version strip) must still fit.
test('a page with 150 out-of-date rows still stores under 240 KiB', async () => {
  const store = memoryStore();
  const dm = longHistory();
  const rows = Array.from({ length: 150 }, (_, i) => `<tr><td>Enbrel</td><td>single-dose prefilled syringe, lot ${i}</td><td>14 days</td></tr>`).join('');
  await checkPage(page(`<table><tr><th>Product</th><th>Form</th><th>Room temperature</th></tr>${rows}</table>`), { catalog, labels: labelService({ store, fetch: dm.fetch }), store });
  const [key, value] = [...store.m].find(([k]) => k.startsWith('page:'));
  const bytes = Buffer.byteLength(JSON.stringify(value));
  assert.ok(value.findings.length >= 100, `${key}: ${value.findings.length} findings kept`);
  assert.ok(value.findings[0].strip?.length > 0);
  assert.ok(bytes < 240 * 1024, `${bytes} bytes`);
  // Rows past the byte budget keep verdict and versions, never a made-up sentence.
  const slim = value.findings.find((f) => f.slim);
  assert.ok(slim && slim.since.firstWrong.version === 199 && slim.since.firstWrong.quote === undefined);
  assert.equal(value.findings.filter((f) => !f.slim).every((f) => f.since.firstWrong.quote), true);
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
  rec.dismissals = { [first.findings[0].id]: { by: 'acct-7', at: '2026-11-26T10:00:00.000Z' } };
  await store.set('page:101', rec);
  const again = await checkPage(page(body, 'Clinic fridge'), { catalog, labels, store });
  assert.equal(again.findings[0].verdict, 'dismissed');
  assert.equal(again.findings[0].dismissedBy, 'acct-7');
  assert.match(again.findings[0].message, /on 2026-11-26/);
  assert.equal((await store.get('page:101')).dismissals[first.findings[0].id].by, 'acct-7', 'who is kept on later checks');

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
  // Shown in the owner comment, so it names the product, not the label's id.
  assert.match(queued[0].reason, /^the ENBREL label changed \(version 199 to 218\)$/);
  assert.match(log.changed[0].title, /^ENBREL/);
  assert.equal((await store.get(`label:${ENBREL}`)).label.version, 218);
  assert.deepEqual(log.changed[0].pageIds, ['101'], 'the run names the pages it reopened');

  // the reopened page is checked again against v218; then the watch is quiet
  const reopenedRec = await checkPage(page('<p>Enbrel prefilled syringe: room temperature, 30 days.</p>'), { catalog, labels, store });
  // The byline and the Perse page say why (post-mortem judge 2026-12-12: the watch left no trace).
  const entry = reopenEntry(queued[0].reason, reopenedRec, bylineTitle(reopenedRec));
  assert.match(reopenLine(entry, reopenedRec), /^Checked again on \d{4}-\d{2}-\d{2} without anyone opening or editing it, because the ENBREL label changed \(version 199 to 218\)\.$/);
  assert.equal(reopenEntry('page edited', reopenedRec, 'x'), null, 'an edit is not a reopen');
  assert.equal(reopenLine(entry, { ...reopenedRec, checkedAt: '2099-01-01T00:00:00.000Z' }), null, 'a later check (an edit) hides the line');
  const runs = await store.list('watchrun:');
  assert.equal(runs.length, 1, 'the run that acted is kept');
  const hist = reopenHistory(runs, new Map([['101', { title: 'Clinic fridge' }]]), new Set(['101']), new Map([['101', entry]]));
  assert.deepEqual([hist[0].from, hist[0].to, hist[0].pages, hist[0].shown[0].title, hist[0].shown[0].result], [199, 218, 1, 'Clinic fridge', bylineTitle(reopenedRec)]);
  assert.deepEqual(reopenHistory(runs, new Map([['101', { title: 'Clinic fridge' }]]), new Set(), new Map())[0].shown, [], 'a page the person cannot open is not listed');
  const quiet = [];
  const downloads = dm.calls.length;
  const again = await runWatch({ store, labels, listKeys: store.list, enqueue: async (b) => quiet.push(b), fetchHistory: async () => [{ version: 218 }] });
  assert.equal(again.changed.length, 0);
  assert.equal(quiet.length, 0);
  assert.equal(dm.calls.length, downloads, 'no new version: nothing downloaded');
  assert.ok(await store.get('watch:last'));
});

// Page written in 2020 with "14 days"; the label said 14 days until v199 (Jul 2022).
test('as of a date: the page and the label as they stood then', async () => {
  const dates = { 196: 'Jan 10, 2019', 198: 'Mar 01, 2021', 199: 'Jul 04, 2022', 218: 'Feb 01, 2026' };
  const dm = fakeDailyMed({ dates });
  const labels = labelService({ store: memoryStore(), fetch: dm.fetch });
  const pageHistory = {
    versions: async () => [{ number: 1, createdAt: '2020-05-01T00:00:00Z' }, { number: 2, createdAt: '2024-01-01T00:00:00Z' }],
    bodyAt: async (n) => (n === 1 ? SYRINGE_14 : `${SYRINGE_14}<p>Enbrel prefilled syringe: room temperature up to 30 days.</p>`),
  };
  const in2021 = await checkAsOf('2021-06-01', { pageHistory, title: 'x', catalog, labels });
  assert.equal(in2021.pageVersion, 1);
  assert.equal(in2021.findings.length, 1);
  assert.equal(in2021.findings[0].verdict, 'right');
  assert.equal(in2021.findings[0].labelVersion, 198);
  assert.doesNotMatch(in2021.findings[0].message, /does not list every version/, '198 -> 199 are consecutive: exact');
  const in2020 = await checkAsOf('2020-06-01', { pageHistory, title: 'x', catalog, labels });
  assert.equal(in2020.findings[0].labelVersion, 196);
  assert.match(in2020.findings[0].message, /DailyMed does not list every version/, '196 -> 198 skips 197: not exact');
  const in2025 = await checkAsOf('2025-03-01', { pageHistory, title: 'x', catalog, labels });
  assert.equal(in2025.pageVersion, 2);
  assert.deepEqual(in2025.findings.map((f) => [f.raw, f.verdict, f.labelVersion]), [['14 days', 'wrong', 199], ['30 days', 'right', 199]]);
  const now = await checkAsOf('2026-06-01', { pageHistory, title: 'x', catalog, labels });
  assert.equal(now.findings[0].labelVersion, 218, "after today's label was published, today's label applies");
  const before = await checkAsOf('2019-01-01', { pageHistory, title: 'x', catalog, labels });
  assert.match(before.note, /did not exist/);
  assert.match((await checkAsOf('not a date', { pageHistory, title: 'x', catalog, labels })).error, /like 2024-03-01/);
});

// P1a: a product a generic name could mean is judged on today's label only;
// the history walk is kept for a product the page names.
test('currentOnly judges a wrong number on today\'s label and reads no history', async () => {
  const store = memoryStore();
  const dm = fakeDailyMed();
  const labels = labelService({ store, fetch: dm.fetch });
  const [c] = (await import('../src/page/claims.js')).findClaims(page(SYRINGE_14), catalog);
  const t = await labels.verdict(c, ENBREL, { currentOnly: true });
  assert.notEqual(t.verdict, VERDICT.CURRENT);
  assert.equal(t.labelDays, 30);
  assert.equal(dm.calls.filter((u) => u.includes('getFile.cfm')).length, 0, 'no old version is read');
  const full = await labels.verdict(c, ENBREL);
  assert.equal(full.verdict, VERDICT.STALE, 'without the option the change is still dated');
});

test('a real check, then a quiet daily watch: the byline line says the label is unchanged, and stays silent when a label was never read', async () => {
  const { freshness, freshLine } = await import('../src/app/fresh.js');
  const checked = () => Date.parse('2026-12-08T10:00:00Z');
  const watched = () => Date.parse('2027-01-12T03:00:00Z');
  const store = memoryStore();
  const dm = fakeDailyMed();
  const labels = labelService({ store, fetch: dm.fetch });
  const rec = await checkPage(page('<p>Enbrel prefilled syringe: room temperature, 30 days.</p>'), { catalog, labels, store, now: checked });
  assert.equal(rec.findings[0].verdict, VERDICT.CURRENT);
  const log = await runWatch({ store, labels, listKeys: store.list, enqueue: async () => {}, fetchHistory: async () => [{ version: 218 }], now: watched });
  assert.equal(log.changed.length, 0);
  assert.equal(freshLine(freshness(rec, log)), 'Labels unchanged as of 2027-01-12: the daily check found no newer FDA label version (still version 218).');

  // Two products, one label unreadable: no "unchanged" claim for the page.
  const HUMIRA = 'humira-set-id';
  const two = buildCatalog([{ key: 'enbrel', setId: ENBREL, names: ['Enbrel'] }, { key: 'humira', setId: HUMIRA, names: ['Humira'] }]);
  const store2 = memoryStore();
  const fetch = async (url) => (url.includes(HUMIRA) ? { ok: false, status: 404, text: async () => '', json: async () => ({}) } : dm.fetch(url));
  const labels2 = labelService({ store: store2, fetch });
  const rec2 = await checkPage(page('<p>Enbrel prefilled syringe: room temperature, 30 days.</p><p>Humira pen: room temperature, 14 days.</p>'), { catalog: two, labels: labels2, store: store2, now: checked });
  assert.ok(rec2.products.includes(HUMIRA), 'the unread label is one of the page\'s products');
  const log2 = await runWatch({ store: store2, labels: labels2, listKeys: store2.list, enqueue: async () => {}, fetchHistory: async () => [{ version: 218 }], now: watched });
  assert.equal(freshness(rec2, log2), null);
});

test('the watch checks a page once when two of its labels changed the same day', async () => {
  const held = { 'label:A': { label: { version: 1, title: 'ALPHA' } }, 'label:B': { label: { version: 4, title: 'BETA' } }, 'use:A:7': { pageId: '7', labelVersion: 1 }, 'use:B:7': { pageId: '7', labelVersion: 4 }, 'use:B:8': { pageId: '8', labelVersion: 4 } };
  const listKeys = async (prefix) => Object.entries(held).filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value }));
  const store = { set: async () => {}, get: async () => null };
  const labels = { current: async (setId) => ({ label: { version: setId === 'A' ? 2 : 5, title: setId === 'A' ? 'ALPHA' : 'BETA' } }) };
  const queued = [];
  const log = await runWatch({ store, labels, listKeys, enqueue: async (b) => queued.push(b), fetchHistory: async (setId) => [{ version: setId === 'A' ? 2 : 5 }] });
  assert.equal(log.changed.length, 2);
  assert.deepEqual(queued.map((q) => q.pageId), ['7', '8'], 'page 7 is queued once, not once per label');
  assert.equal(queued[0].reason, 'the ALPHA label changed (version 1 to 2); the BETA label changed (version 4 to 5)');
  assert.ok(isLabelReason(queued[0].reason));
});
