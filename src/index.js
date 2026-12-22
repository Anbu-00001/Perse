// Forge entry points. Everything that decides a verdict lives in the core
// modules (src/resolver, src/history, src/page, src/app) and is tested
// outside Forge; this file only connects them to Confluence and storage.

import apiModule, { route, assumeTrustedRoute } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs';
import ResolverModule from '@forge/resolver';
import { Queue } from '@forge/events';
import defaultCatalog from './products/default-catalog.json' with { type: 'json' };
// Perse's dated copy of DailyMed (scripts/build-label-copy.js; hash in label-copy.sha256).
import labelCopy from './products/label-copy.json' with { type: 'json' };
import { logged } from './app/errlog.js';
import { buildCatalog } from './products/catalog.js';
import { labelService, labelIndex } from './app/labels.js';
import { checkPage, bylineTitle } from './app/check.js';
import { reopenEntry } from './app/reopen.js';
import { afterCheckRetry, dailyRetries } from './app/retry.js';
import { searchProducts, addProduct, removeProduct, listProducts } from './app/products.js';
import { runWatch } from './app/watch.js';
import { withSummaries, SUM } from './app/pagesum.js';
import { makeHandlers, contentId, PROGRESS_QUIET_MS, FIXED_REASON, midRun } from './app/handlers.js';
import { versionHistory, searchLabels } from './dailymed/client.js';

// In ESM the bundler hands over the CommonJS exports object, not its default.
const api = apiModule.default ?? apiModule;
const Resolver = ResolverModule.default ?? ResolverModule;

const queue = new Queue({ key: 'perse-checks' });
const fetch = (url, opts) => api.fetch(url, opts);

// Storage read sizes, logged so the monthly read allowance can be traced to
// its callers (2026-12-12: Forge mailed that half of it was used). Key
// prefixes and sizes only; no values.
let readBytes = 0;
const sizeOf = (v) => (v === undefined || v === null ? 0 : JSON.stringify(v).length);
function noteRead(what, bytes) {
  readBytes += bytes;
  if (bytes >= 20000) console.log(`kvs read ${what}: ${Math.round(bytes / 1024)} KB`);
}

// The site views (overview, Label changes, space answers) each read every
// page record; opened together they share one read for up to a minute.
// A write in this instance clears it; a check in another shows within a minute.
const PAGE_LIST_MS = 60 * 1000;
let pageList = null;
const touch = (k) => { if (String(k).startsWith('page:')) pageList = null; };

// Pages of 100 listed per space-check run before it queues the rest.
export const SPACE_PAGES_PER_RUN = 10;

const rawStore = {
  async get(k) {
    const v = await kvs.get(k);
    noteRead(`${String(k).split(':')[0]}:`, sizeOf(v));
    return v;
  },
  set: (k, v) => { touch(k); return kvs.set(k, v); },
  delete: (k) => { touch(k); return kvs.delete(k); },
  // True for the one caller that creates the key; false if it already exists.
  async claim(k, seconds) {
    try {
      await kvs.set(k, Date.now(), { keyPolicy: 'FAIL_IF_EXISTS', ttl: { value: seconds, unit: 'SECONDS' } });
      return true;
    } catch (e) {
      if ((await kvs.get(k)) !== undefined) return false;
      console.log(`claim ${k} failed (${e.message}); posting anyway`);
      return true;
    }
  },
  async list(prefix) {
    if (prefix === SUM && pageList && Date.now() - pageList.at < PAGE_LIST_MS) return pageList.rows;
    const out = [];
    let cursor;
    do {
      let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
      if (cursor) q = q.cursor(cursor);
      const page = await q.getMany();
      out.push(...page.results);
      cursor = page.nextCursor;
    } while (cursor && out.length < 5000);
    // The list stops at 5,000 keys; callers say so rather than leave pages out quietly (review 11).
    if (cursor) out.truncated = true;
    noteRead(`list ${prefix} (${out.length} keys)`, out.reduce((n, r) => n + sizeOf(r.value), 0));
    if (prefix === SUM) pageList = { at: Date.now(), rows: out };
    return out;
  },
};
// Lists of every page read slim summaries; a page's own views read its full record.
const store = withSummaries(rawStore);

async function catalog() {
  const custom = (await store.get('catalog:custom')) ?? [];
  return buildCatalog([...custom, ...defaultCatalog]);
}

async function readPage(pageId) {
  const res = await api.asApp().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`);
  if (!res.ok) throw new Error(`Confluence returned ${res.status} for page ${pageId}`);
  const p = await res.json();
  return { pageId: String(p.id), title: p.title, spaceId: p.spaceId, version: p.version?.number, body: p.body?.storage?.value ?? '', ownerId: p.ownerId ?? p.authorId ?? null, lastEditorId: p.version?.authorId ?? null };
}

async function enqueue(body, opts = {}) {
  await queue.push({ body, ...opts });
}

// The page's own history, read only when a flagged number has not been dated yet.
function pageHistory(pageId) {
  return {
    async versions() {
      const out = [];
      let url = `/wiki/api/v2/pages/${pageId}/versions?limit=50`;
      for (let i = 0; url && i < 20; i += 1) {
        const res = await api.asApp().requestConfluence(assumeTrustedRoute(url));
        if (!res.ok) throw new Error(`versions ${res.status}`);
        const j = await res.json();
        for (const v of j.results ?? []) out.push({ number: v.number, createdAt: v.createdAt });
        const next = j._links?.next;
        url = next ? (next.startsWith('/wiki') ? next : `/wiki${next}`) : null;
      }
      console.log(`page ${pageId}: ${out.length} versions listed`);
      return out;
    },
    async bodyAt(n) {
      const v2 = await api.asApp().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage&version=${n}`);
      if (v2.ok) {
        const p = await v2.json();
        if (p.version?.number === n) return p.body?.storage?.value ?? '';
      }
      // Fallback: the v1 API is documented to return a past version's body.
      const v1 = await api.asApp().requestConfluence(route`/wiki/rest/api/content/${pageId}?version=${n}&expand=body.storage,version`);
      if (!v1.ok) throw new Error(`page ${pageId} version ${n}: ${v1.status}`);
      const p = await v1.json();
      console.log(`page ${pageId}: version ${n} read through v1 (v2 gave ${v2.status})`);
      return p.body?.storage?.value ?? '';
    },
  };
}

async function checkOne(pageId, reason = '') {
  const previous = await store.get(`page:${pageId}`);
  // Perse is changing several numbers here; its own check follows the last one.
  if (midRun(previous, reason)) { console.log(`page ${pageId}: edit by a running fix, checked after the last change`); return null; }
  const page = await readPage(pageId);
  const progressKey = `progress:${pageId}`;
  const onProgress = (p) => store.set(progressKey, { state: 'reading', at: new Date().toISOString(), ...p });
  let rec;
  try {
    rec = await checkPage(page, { catalog: await catalog(), labels: labelService({ store, fetch, copy: labelCopy }), store, pageHistory: pageHistory(pageId), onProgress, previous: previous ?? null, freshFixes: reason === FIXED_REASON });
  } finally {
    await store.delete(progressKey).catch(() => {});
  }
  for (const f of rec.findings) if (f.written) console.log(`page ${pageId}: ${f.raw} ${f.verdict} written v${f.written.pageVersion} ${f.written.relation}`);
  // A check the label watch caused is kept, so the byline and the Perse page can say so.
  const reopen = reopenEntry(reason, rec, bylineTitle(rec));
  if (reopen) await store.set(`reopen:${pageId}`, reopen);
  const told = await handlers.afterCheck({ previous, record: rec, page, reason });
  if (told.length) console.log(`page ${pageId}: owner told about ${told.length}`);
  return rec;
}

// --- Triggers -------------------------------------------------------------

export async function onPageEvent(event) {
  return logged('onPageEvent', () => pageEvent(event));
}

async function pageEvent(event) {
  const pageId = event?.content?.id;
  console.log(`page event ${event?.eventType} for ${pageId}`);
  if (!pageId) return;
  // A new page whose check is already queued (the sample page) is not queued twice.
  if (/created|initialized/.test(event?.eventType ?? '')) {
    const p = await store.get(`progress:${pageId}`);
    if (p && Date.now() - Date.parse(p.at) < PROGRESS_QUIET_MS) return;
  }
  await enqueue({ kind: 'check-page', pageId: String(pageId), reason: eventWords(event?.eventType) });
}

// The reason is shown to people (in the owner comment), so it is said in words.
export function eventWords(type) {
  if (/created/.test(type ?? '')) return 'page created';
  if (/updated/.test(type ?? '')) return 'page edited';
  if (/initialized/.test(type ?? '')) return 'live doc created';
  if (/started|snapshotted/.test(type ?? '')) return 'live doc edited';
  if (/published/.test(type ?? '')) return 'live doc turned into a page';
  return 'page event';
}

export async function checkWorker(event) {
  return logged('checkWorker', () => work(event));
}

async function work(event) {
  const body = event?.body ?? event?.payload ?? {};
  if (body.kind === 'check-page') {
    readBytes = 0;
    const rec = await checkOne(body.pageId, body.reason);
    if (!rec) return;
    console.log(`checked page ${body.pageId} (${body.reason}): ${JSON.stringify(rec.counts)}, ${Math.round(readBytes / 1024)} KB read from storage`);
    // Finding ids are hashes of the claim, so this line holds no page text;
    // the drill grader (scripts/drill-grade.js) maps them back to its rows.
    console.log(`verdicts page ${body.pageId} v${rec.pageVersion}: ${rec.findings.map((f) => `${f.id}=${f.verdict}`).join(' ')}`);
    const retry = await afterCheckRetry({ record: rec, attempt: Number(body.attempt ?? 0), store, enqueue });
    if (retry) console.log(`page ${body.pageId}: label retry ${retry}`);
  } else if (body.kind === 'check-space') {
    // 1,000 pages per run; a bigger space continues in a queued follow-up from the
    // same cursor, so no page is left out without a word (review 12).
    const nextRoute = (next) => assumeTrustedRoute(next.startsWith('/wiki') ? next : `/wiki${next}`);
    let url = body.next ? nextRoute(body.next) : route`/wiki/api/v2/spaces/${body.spaceId}/pages?limit=100&status=current`;
    let next = null;
    let queued = 0;
    for (let n = 0; url && n < SPACE_PAGES_PER_RUN; n += 1) {
      const res = await api.asApp().requestConfluence(url);
      if (!res.ok) { console.log(`space ${body.spaceId}: page list ${res.status}`); next = null; break; }
      const j = await res.json();
      for (const p of j.results ?? []) { await enqueue({ kind: 'check-page', pageId: String(p.id), reason: 'space check' }); queued += 1; }
      next = j._links?.next ?? null;
      url = next ? nextRoute(next) : null;
    }
    if (url && next) await enqueue({ kind: 'check-space', spaceId: body.spaceId, next });
    // The Rovo space answer says "still being checked" until these pages are re-checked.
    const run = body.next ? await store.get(`spacecheck:${body.spaceId}`) : null;
    await store.set(`spacecheck:${body.spaceId}`, { at: run?.at ?? new Date().toISOString(), pages: (run?.pages ?? 0) + queued });
  } else if (body.kind === 'watch') {
    await labelWatch();
  }
}

export async function labelWatch() {
  return logged('labelWatch', () => watchOnce());
}

async function watchOnce() {
  const log = await runWatch({
    store,
    labels: labelService({ store, fetch, copy: labelCopy }),
    // The watch needs each label's version and title, not the whole label.
    listKeys: async (prefix) => (prefix === 'label:'
      ? (await labelIndex(store, store.list)).map((l) => ({ key: `label:${l.setId}`, value: { label: { version: l.version, title: l.title } } }))
      : store.list(prefix)),
    enqueue,
    fetchHistory: (setId) => versionHistory(fetch, setId),
    retry: () => dailyRetries({ store, listKeys: store.list, enqueue }),
  });
  // One line per run, so a run can be checked from the logs (2026-12-12: none was visible).
  console.log(`label watch: ${log.labelsChecked} labels, ${log.changed.length} with a newer version or pages behind${log.changed.length ? ` (${log.changed.map((c) => `${c.title} ${c.from}->${c.to}, ${c.pages} pages`).join('; ')})` : ''}, ${log.errors.length} errors`);
  return log;
}

// --- UI -------------------------------------------------------------------

const resolver = new Resolver();
const handlers = makeHandlers({
  store,
  enqueue,
  asUser: (path, init) => api.asUser().requestConfluence(assumeTrustedRoute(path), init),
  asApp: (path, init) => api.asApp().requestConfluence(assumeTrustedRoute(path), init),
  readPage,
  pageHistory,
  catalog,
  labels: (opts = {}) => labelService({ store, fetch, copy: labelCopy, ...opts }),
  lookup: (name) => searchLabels(fetch, name),
  copy: labelCopy,
  // A check the agent starts gets the same retry as a queued one (review 11).
  checkNow: async (pageId, reason) => {
    const rec = await checkOne(pageId, reason);
    await afterCheckRetry({ record: rec, store, enqueue }).catch((e) => console.log(`page ${pageId}: retry not queued (${e.message})`));
    return rec;
  },
  log: (s) => console.log(s),
});
// Every UI call logs one line if it fails (no page text: errlog.js).
const define = (name, fn) => resolver.define(name, (req) => logged(name, () => fn(req)));
for (const [name, fn] of Object.entries(handlers.ui)) define(name, fn);

define('checkSite', handlers.adminOnly(async () => {
  let n = 0;
  let url = '/wiki/api/v2/spaces?limit=250';
  for (let i = 0; url && i < 40; i += 1) {
    const res = await api.asApp().requestConfluence(assumeTrustedRoute(url));
    if (!res.ok) break;
    const j = await res.json();
    for (const s of j.results ?? []) { await enqueue({ kind: 'check-space', spaceId: String(s.id) }); n += 1; }
    const next = j._links?.next;
    url = next ? (next.startsWith('/wiki') ? next : `/wiki${next}`) : null;
  }
  return { spaces: n };
}));

// A typed name goes to DailyMed, so only those who can add a product may search.
define('searchProducts', handlers.adminOnly(async ({ payload }) => searchProducts(payload?.name, { fetch })));
define('addProduct', handlers.adminOnly(async ({ payload, context }) => addProduct(payload?.setId, { store, fetch, by: context?.accountId, known: defaultCatalog })));
define('removeProduct', handlers.adminOnly(async ({ payload, context }) => removeProduct(payload?.setId, { store, by: context?.accountId })));
define('listProducts', async () => listProducts({ store }));

export const uiResolver = resolver.getDefinitions();

// The byline title lives in its own small module (titles.js); re-exported for tests.
export { bylineProps } from './titles.js';

// --- Rovo actions (also exposed as Atlassian MCP tools) ----------------------

export async function rovoCheckText(payload) {
  console.log('rovo check-text');
  return logged('rovoCheckText', () => handlers.rovoCheckText(payload));
}

export async function rovoAnswerQuestion(payload) {
  console.log('rovo answer-question');
  return logged('rovoAnswerQuestion', () => handlers.rovoAnswerQuestion(payload));
}

export async function rovoPageFindings(payload) {
  console.log('rovo page-findings');
  return logged('rovoPageFindings', () => handlers.rovoPageFindings(payload));
}

export async function rovoSpaceFindings(payload) {
  console.log('rovo space-findings');
  return logged('rovoSpaceFindings', () => handlers.rovoSpaceFindings(payload));
}

export async function rovoPrepareFix(payload) {
  console.log('rovo prepare-fix');
  return logged('rovoPrepareFix', () => handlers.rovoPrepareFix(payload));
}

export async function rovoApplyFix(payload, context) {
  // Whether Forge named the person who confirmed (yes/no only): the fix record's "by".
  console.log(`rovo apply-fix principal ${context?.principal?.accountId ? 'yes' : 'no'}`);
  return logged('rovoApplyFix', () => handlers.rovoApplyFix(payload, context?.principal?.accountId ?? null));
}

export async function rovoWriteChart(payload) {
  console.log('rovo write-chart');
  return logged('rovoWriteChart', () => handlers.rovoWriteChart(payload));
}
