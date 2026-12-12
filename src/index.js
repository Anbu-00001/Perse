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
import { buildCatalog } from './products/catalog.js';
import { labelService } from './app/labels.js';
import { checkPage, bylineTitle } from './app/check.js';
import { reopenEntry } from './app/reopen.js';
import { afterCheckRetry, dailyRetries } from './app/retry.js';
import { searchProducts, addProduct, removeProduct, listProducts } from './app/products.js';
import { runWatch } from './app/watch.js';
import { makeHandlers, contentId, PROGRESS_QUIET_MS } from './app/handlers.js';
import { versionHistory, searchLabels } from './dailymed/client.js';

// In ESM the bundler hands over the CommonJS exports object, not its default.
const api = apiModule.default ?? apiModule;
const Resolver = ResolverModule.default ?? ResolverModule;

const queue = new Queue({ key: 'perse-checks' });
const fetch = (url, opts) => api.fetch(url, opts);

const store = {
  get: (k) => kvs.get(k),
  set: (k, v) => kvs.set(k, v),
  delete: (k) => kvs.delete(k),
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
    const out = [];
    let cursor;
    do {
      let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
      if (cursor) q = q.cursor(cursor);
      const page = await q.getMany();
      out.push(...page.results);
      cursor = page.nextCursor;
    } while (cursor && out.length < 5000);
    return out;
  },
};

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
  const page = await readPage(pageId);
  const previous = await store.get(`page:${pageId}`);
  const progressKey = `progress:${pageId}`;
  const onProgress = (p) => store.set(progressKey, { state: 'reading', at: new Date().toISOString(), ...p });
  let rec;
  try {
    rec = await checkPage(page, { catalog: await catalog(), labels: labelService({ store, fetch, copy: labelCopy }), store, pageHistory: pageHistory(pageId), onProgress });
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
  const pageId = event?.content?.id;
  console.log(`page event ${event?.eventType} for ${pageId}`);
  if (!pageId) return;
  // A new page whose check is already queued (the sample page) is not queued twice.
  if (/created/.test(event?.eventType ?? '')) {
    const p = await store.get(`progress:${pageId}`);
    if (p && Date.now() - Date.parse(p.at) < PROGRESS_QUIET_MS) return;
  }
  await enqueue({ kind: 'check-page', pageId: String(pageId), reason: eventWords(event?.eventType) });
}

// The reason is shown to people (in the owner comment), so it is said in words.
export function eventWords(type) {
  if (/created/.test(type ?? '')) return 'page created';
  if (/updated/.test(type ?? '')) return 'page edited';
  return 'page event';
}

export async function checkWorker(event) {
  const body = event?.body ?? event?.payload ?? {};
  if (body.kind === 'check-page') {
    const rec = await checkOne(body.pageId, body.reason);
    console.log(`checked page ${body.pageId} (${body.reason}): ${JSON.stringify(rec.counts)}`);
    // Finding ids are hashes of the claim, so this line holds no page text;
    // the drill grader (scripts/drill-grade.js) maps them back to its rows.
    console.log(`verdicts page ${body.pageId} v${rec.pageVersion}: ${rec.findings.map((f) => `${f.id}=${f.verdict}`).join(' ')}`);
    const retry = await afterCheckRetry({ record: rec, attempt: Number(body.attempt ?? 0), store, enqueue });
    if (retry) console.log(`page ${body.pageId}: label retry ${retry}`);
  } else if (body.kind === 'check-space') {
    let url = route`/wiki/api/v2/spaces/${body.spaceId}/pages?limit=100&status=current`;
    for (let n = 0; url && n < 10; n += 1) {
      const res = await api.asApp().requestConfluence(url);
      if (!res.ok) break;
      const j = await res.json();
      for (const p of j.results ?? []) await enqueue({ kind: 'check-page', pageId: String(p.id), reason: 'space check' });
      const next = j._links?.next;
      url = next ? assumeTrustedRoute(next.startsWith('/wiki') ? next : `/wiki${next}`) : null;
    }
  } else if (body.kind === 'watch') {
    await labelWatch();
  }
}

export async function labelWatch() {
  const log = await runWatch({
    store,
    labels: labelService({ store, fetch, copy: labelCopy }),
    listKeys: store.list,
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
  log: (s) => console.log(s),
});
for (const [name, fn] of Object.entries(handlers.ui)) resolver.define(name, fn);

resolver.define('checkSite', handlers.adminOnly(async () => {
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
resolver.define('searchProducts', handlers.adminOnly(async ({ payload }) => searchProducts(payload?.name, { fetch })));
resolver.define('addProduct', handlers.adminOnly(async ({ payload, context }) => addProduct(payload?.setId, { store, fetch, by: context?.accountId, known: defaultCatalog })));
resolver.define('removeProduct', handlers.adminOnly(async ({ payload, context }) => removeProduct(payload?.setId, { store, by: context?.accountId })));
resolver.define('listProducts', async () => listProducts({ store }));

export const uiResolver = resolver.getDefinitions();

// Title shown under the page title, computed when the page loads.
export async function bylineProps(payload) {
  const pageId = contentId(payload?.context ?? payload);
  const record = pageId ? await store.get(`page:${pageId}`) : null;
  // Key names only (no values), so a title without counts can be traced to a missing page id or record.
  console.log(`byline-props page ${pageId ?? 'none'} record ${record ? 'yes' : 'no'} keys ${Object.keys(payload ?? {}).join(',')}`);
  return { title: bylineTitle(record) };
}

// --- Rovo actions (also exposed as Atlassian MCP tools) ----------------------

export async function rovoCheckText(payload) {
  console.log('rovo check-text');
  return handlers.rovoCheckText(payload);
}

export async function rovoAnswerQuestion(payload) {
  console.log('rovo answer-question');
  return handlers.rovoAnswerQuestion(payload);
}

export async function rovoPageFindings(payload) {
  console.log('rovo page-findings');
  return handlers.rovoPageFindings(payload);
}

export async function rovoSpaceFindings(payload) {
  console.log('rovo space-findings');
  return handlers.rovoSpaceFindings(payload);
}

export async function rovoPrepareFix(payload) {
  console.log('rovo prepare-fix');
  return handlers.rovoPrepareFix(payload);
}

export async function rovoApplyFix(payload, context) {
  console.log('rovo apply-fix');
  return handlers.rovoApplyFix(payload, context?.principal?.accountId ?? null);
}

export async function rovoWriteChart(payload) {
  console.log('rovo write-chart');
  return handlers.rovoWriteChart(payload);
}
