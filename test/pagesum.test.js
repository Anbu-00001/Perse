// 2026-12-15: Forge mailed that 75% of the month's free storage reads were used.
// The overview, Label changes and space answers each read every page record
// (about 800 KB on the test site). They now read slim summaries, which must
// show the same thing those views show, at a third of the size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { summaryOf, withSummaries, SUM, SUM_READY } from '../src/app/pagesum.js';
import { overviewOf } from '../src/app/overview.js';
import { auditBody } from '../src/app/audit.js';
import { makeHandlers } from '../src/app/handlers.js';
import { headline, badge, stateOf } from '../src/frontend/summary.js';
import { rowLine, staleNote } from '../src/frontend/rows.js';
import labelCopy from '../src/products/label-copy.json' with { type: 'json' };
import cat from '../src/products/default-catalog.json' with { type: 'json' };

function memory() {
  const m = new Map();
  const reads = [];
  return {
    m, reads,
    get: async (k) => { reads.push(k); return structuredClone(m.get(k)); },
    set: async (k, v) => { m.set(k, structuredClone(v)); },
    delete: async (k) => { m.delete(k); },
    list: async (p) => { reads.push(`list ${p}`); return [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value: structuredClone(value) })); },
  };
}

async function record(file, fresh) {
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const log = console.log; console.log = () => {};
  try {
    const rec = await checkPage({ pageId: '7', title: 'Vial storage', spaceId: '42', body: readFileSync(new URL(file, import.meta.url), 'utf8') },
      { catalog: buildCatalog(cat), labels: labelService({ store, fetch: async () => { throw new Error('offline'); }, copy: labelCopy }), store, now: () => Date.parse('2026-12-15T10:00:00Z') });
    // Offline, every finding is marked as read from the stored copy; on the site most are not.
    if (fresh) for (const f of rec.findings) delete f.labelStale;
    return rec;
  } finally { console.log = log; }
}

test('a summary shows the same lines, states and counts as the full record, with fresh labels and the stored copy', async () => {
  for (const fresh of [true, false]) {
    for (const file of ['./fixtures/jsm6-article.html', './fixtures/pages/arm-c-perse-agent-2026-12-06.html']) {
      const full = await record(file, fresh);
      const sum = summaryOf(full);
      assert.ok(full.findings.length >= 7, file);
      full.findings.forEach((f, i) => {
        const s = sum.findings[i];
        for (const fn of [headline, stateOf, rowLine]) assert.deepEqual(fn(s), fn(f), `${fn.name} ${file} ${f.raw}`);
        assert.deepEqual(badge(s), badge(f));
        if (f.labelStale) assert.equal(staleNote(s), staleNote(f));
      });
      const see = new Set(['7']);
      const a = overviewOf([full], see);
      const b = overviewOf([sum], see);
      for (const k of ['pages', 'numbers', 'unnamed', 'checkedByHand', 'current', 'beyond', 'waste', 'risk', 'other']) assert.equal(b[k], a[k], k);
      assert.deepEqual(b.changes, a.changes);
      assert.equal(b.open.length, a.open.length);
      assert.equal(sum.spaceId, '42');
      assert.deepEqual(sum.products, full.products);
      if (fresh) assert.ok(JSON.stringify(sum).length < 0.45 * JSON.stringify(full).length, `${file}: ${JSON.stringify(sum).length} of ${JSON.stringify(full).length}`);
    }
  }
});

test('a summary drops the label sentences, the version strip and the page-only parts', async () => {
  const full = await record('./fixtures/jsm6-article.html', true);
  full.unread = ['a line'];
  full.hidden = ['x'];
  full.fixes = [{ from: '20 days', to: '30 days' }];
  const sum = summaryOf(full);
  assert.equal(sum.summary, true);
  for (const k of ['unread', 'hidden', 'fixes']) assert.equal(sum[k], undefined, k);
  const f = full.findings.find((x) => x.since?.firstWrong?.quote);
  assert.ok(f, 'a finding with the label sentence that changed');
  const s = sum.findings[full.findings.indexOf(f)];
  assert.equal(s.quotes, undefined);
  assert.equal(s.strip, undefined);
  assert.equal(s.since.firstWrong.quote, undefined);
  assert.equal(s.since.firstWrong.version, f.since.firstWrong.version);
  assert.equal(s.message, undefined);
  assert.deepEqual(s.label, { version: f.label.version });
  for (const k of ['versionsRead', 'labelsUsed', 'named', 'statedBeyond', 'labelVerdict']) assert.equal(s[k], undefined, k);
  const c = full.findings.findIndex((x) => x.cited?.versions);
  if (c >= 0) assert.deepEqual(sum.findings[c].cited, { said: full.findings[c].cited.said, fits: full.findings[c].cited.fits });
  assert.equal(summaryOf(undefined), undefined);
  const cited = summaryOf({ findings: [{ id: 'z', verdict: 'stale', cited: { said: '2021', fits: 'some', raw: 'a long citation', versions: [{ version: 195 }] } }] }).findings[0].cited;
  assert.deepEqual(cited, { said: '2021', fits: 'some' });
});

test('page writes and deletes keep the summary in step; other keys pass through', async () => {
  const base = memory();
  const store = withSummaries(base);
  const full = await record('./fixtures/jsm6-article.html', true);
  await store.set('page:7', full);
  assert.deepEqual(base.m.get(`${SUM}7`), summaryOf(full));
  await store.set('reopen:7', { at: 'x' });
  assert.equal(base.m.has(`${SUM}reopen`), false);
  assert.deepEqual((await store.list('reopen:')).map((r) => r.key), ['reopen:7']);
  await store.delete('page:7');
  assert.equal(base.m.has(`${SUM}7`), false);
  assert.equal(base.m.has('page:7'), false);
});

test('the first page list fills in every summary once; later lists read only the summaries', async () => {
  const base = memory();
  const full = await record('./fixtures/jsm6-article.html', true);
  for (const id of ['1', '2', '3']) base.m.set(`page:${id}`, { ...full, pageId: id });
  const store = withSummaries(base);
  const first = await store.list('page:');
  assert.deepEqual(first.map((r) => r.value), ['1', '2', '3'].map((id) => ({ ...full, pageId: id })));
  for (const id of ['1', '2', '3']) assert.deepEqual(base.m.get(`${SUM}${id}`), summaryOf({ ...full, pageId: id }));
  assert.equal(base.m.get(SUM_READY).pages, 3);
  base.reads.length = 0;
  const later = await store.list('page:');
  assert.deepEqual(base.reads, [SUM_READY, `list ${SUM}`], 'no full record read');
  assert.deepEqual(later.map((r) => r.key), ['page:1', 'page:2', 'page:3']);
  assert.deepEqual(later[0].value, summaryOf({ ...full, pageId: '1' }));
});

test('a list cut at its limit is still marked as cut', async () => {
  const base = memory();
  base.m.set(SUM_READY, { pages: 1 });
  base.m.set(`${SUM}1`, { pageId: '1' });
  const list = base.list;
  base.list = async (p) => Object.assign(await list(p), { truncated: true });
  assert.equal((await withSummaries(base).list('page:')).truncated, true);
});

test('the audit reads each page\'s full record, so it still quotes the label', async () => {
  const base = memory();
  const store = withSummaries(base);
  const full = await record('./fixtures/jsm6-article.html', true);
  await store.set('page:7', full);
  await store.set(SUM_READY, { pages: 1 });
  let posted = null;
  const asUser = async (path, init) => {
    if (path.startsWith('/wiki/api/v2/pages?id=')) return { ok: true, status: 200, json: async () => ({ results: [{ id: '7' }] }) };
    if (path === '/wiki/api/v2/pages?private=true') { posted = JSON.parse(init.body); return { ok: true, status: 200, json: async () => ({ id: 500, title: posted.title }) }; }
    return { ok: true, status: 200, json: async () => ({ id: 500, title: 't', version: { number: 1 } }) };
  };
  const h = makeHandlers({ store, enqueue: async () => {}, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({}), labels: () => ({}), now: () => Date.parse('2026-12-15T10:00:00Z') });
  assert.equal((await h.ui.makeAudit({ payload: { spaceId: '42' }, context: { accountId: 'acct-1' } })).ok, true);
  const quote = full.findings.find((x) => x.since?.firstWrong?.quote).since.firstWrong.quote;
  assert.ok(posted.body.value.includes(auditBody([full], '2026-12-15T10:00:00Z').body.match(/“[^”]+”/)[0]), 'the label sentence');
  assert.ok(quote.length > 10);
});
