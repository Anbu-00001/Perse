// Forge entry points. Everything that decides a verdict lives in the core
// modules (src/resolver, src/history, src/page, src/app) and is tested
// outside Forge; this file only connects them to Confluence and storage.

import apiModule, { route, assumeTrustedRoute } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs';
import ResolverModule from '@forge/resolver';
import { Queue } from '@forge/events';
import defaultCatalog from './products/default-catalog.json';
import { buildCatalog } from './products/catalog.js';
import { labelService } from './app/labels.js';
import { checkPage, bylineTitle } from './app/check.js';
import { checkText, describe } from './app/rovo.js';
import { searchProducts, addProduct, removeProduct, listProducts } from './app/products.js';
import { checkAsOf } from './app/asof.js';
import { runWatch } from './app/watch.js';
import { versionHistory } from './dailymed/client.js';
import { VERDICT } from './history/timeline.js';

// In ESM the bundler hands over the CommonJS exports object, not its default.
const api = apiModule.default ?? apiModule;
const Resolver = ResolverModule.default ?? ResolverModule;

const queue = new Queue({ key: 'perse-checks' });
const fetch = (url, opts) => api.fetch(url, opts);

const store = {
  get: (k) => kvs.get(k),
  set: (k, v) => kvs.set(k, v),
  delete: (k) => kvs.delete(k),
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
  return { pageId: String(p.id), title: p.title, spaceId: p.spaceId, version: p.version?.number, body: p.body?.storage?.value ?? '' };
}

async function enqueue(body) {
  await queue.push({ body });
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

async function checkOne(pageId) {
  const page = await readPage(pageId);
  const rec = await checkPage(page, { catalog: await catalog(), labels: labelService({ store, fetch }), store, pageHistory: pageHistory(pageId) });
  for (const f of rec.findings) if (f.written) console.log(`page ${pageId}: ${f.raw} ${f.verdict} written v${f.written.pageVersion} ${f.written.relation}`);
  return rec;
}

// --- Triggers -------------------------------------------------------------

export async function onPageEvent(event) {
  const pageId = event?.content?.id;
  console.log(`page event ${event?.eventType} for ${pageId}`);
  if (pageId) await enqueue({ kind: 'check-page', pageId: String(pageId), reason: event?.eventType ?? 'page event' });
}

export async function checkWorker(event) {
  const body = event?.body ?? event?.payload ?? {};
  if (body.kind === 'check-page') {
    const rec = await checkOne(body.pageId);
    console.log(`checked page ${body.pageId} (${body.reason}): ${JSON.stringify(rec.counts)}`);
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
  return runWatch({
    store,
    labels: labelService({ store, fetch }),
    listKeys: store.list,
    enqueue,
    fetchHistory: (setId) => versionHistory(fetch, setId),
  });
}

// --- UI -------------------------------------------------------------------

const resolver = new Resolver();
const contentId = (context) => context?.extension?.content?.id && String(context.extension.content.id);

resolver.define('getPage', async ({ context }) => {
  const pageId = contentId(context);
  if (!pageId) return { error: 'No page in context.' };
  const record = await store.get(`page:${pageId}`);
  if (!record) await enqueue({ kind: 'check-page', pageId, reason: 'first view' });
  return { pageId, record: record ?? null, title: bylineTitle(record) };
});

resolver.define('checkNow', async ({ context }) => {
  const pageId = contentId(context);
  if (pageId) await enqueue({ kind: 'check-page', pageId, reason: 'checked by a person' });
  return { queued: Boolean(pageId) };
});

// Only the page the person is looking at (Forge sets the context, not the caller).
resolver.define('dismiss', async ({ payload, context }) => {
  const pageId = contentId(context);
  if (!pageId) return { ok: false };
  const record = await store.get(`page:${pageId}`);
  if (!record) return { ok: false };
  const ids = new Set(record.dismissed ?? []);
  const who = { ...(record.dismissals ?? {}) };
  if (payload.undo) { ids.delete(payload.findingId); delete who[payload.findingId]; } else { ids.add(payload.findingId); who[payload.findingId] = { by: context?.accountId ?? null, at: new Date().toISOString() }; }
  record.dismissed = [...ids];
  record.dismissals = who;
  await store.set(`page:${pageId}`, record);
  await enqueue({ kind: 'check-page', pageId, reason: payload.undo ? 'dismissal undone' : 'marked not a drug number' });
  return { ok: true };
});

// The pages among `ids` the viewing person may read, asked as that person.
async function visibleTo(ids) {
  const ok = new Set();
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages?id=${batch.join(',')}&limit=250`);
    if (!res.ok) continue;
    for (const p of (await res.json()).results ?? []) ok.add(String(p.id));
  }
  return ok;
}

resolver.define('overview', async () => {
  const all = (await store.list('page:')).map((r) => r.value);
  const canSee = await visibleTo(all.map((p) => p.pageId));
  const pages = all.filter((p) => canSee.has(String(p.pageId)));
  const rows = [];
  for (const p of pages) for (const f of p.findings ?? []) rows.push({ pageId: p.pageId, pageTitle: p.title, checkedAt: p.checkedAt, ...f });
  const open = rows.filter((r) => [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL].includes(r.verdict));
  return {
    pages: pages.length,
    numbers: rows.filter((r) => r.verdict !== 'dismissed').length,
    open,
    manual: rows.filter((r) => r.verdict === VERDICT.NEEDS_MANUAL),
    current: rows.filter((r) => r.verdict === VERDICT.CURRENT).length,
    waste: open.filter((r) => r.direction === 'stricter_than_label').length,
    risk: open.filter((r) => r.direction === 'looser_than_label').length,
    watch: (await store.get('watch:last')) ?? null,
    labels: (await store.list('label:')).map((l) => ({ setId: l.key.slice(6), version: l.value.label?.version, title: l.value.label?.title?.slice(0, 90), publishedDate: l.value.publishedDate, checkedAt: l.value.checkedAt })),
  };
});

resolver.define('checkSite', async () => {
  let n = 0;
  const res = await api.asApp().requestConfluence(route`/wiki/api/v2/spaces?limit=50`);
  if (res.ok) for (const s of (await res.json()).results ?? []) { await enqueue({ kind: 'check-space', spaceId: String(s.id) }); n += 1; }
  return { spaces: n };
});

resolver.define('watchNow', async () => {
  await enqueue({ kind: 'watch' });
  return { queued: true };
});

// "Was this page right on <date>?" for the page in context. Nothing is stored.
resolver.define('asOf', async ({ payload, context }) => {
  const pageId = contentId(context);
  if (!pageId) return { error: 'No page in context.' };
  const page = await readPage(pageId);
  return checkAsOf(payload?.date, { pageHistory: pageHistory(pageId), title: page.title, catalog: await catalog(), labels: labelService({ store, fetch }) });
});

resolver.define('searchProducts', async ({ payload }) => searchProducts(payload?.name, { fetch }));
resolver.define('addProduct', async ({ payload, context }) => addProduct(payload?.setId, { store, fetch, by: context?.accountId, known: defaultCatalog }));
resolver.define('removeProduct', async ({ payload }) => removeProduct(payload?.setId, { store }));
resolver.define('listProducts', async () => listProducts({ store }));

export const uiResolver = resolver.getDefinitions();

// Title shown under the page title, computed when the page loads.
export async function bylineProps(payload) {
  const pageId = contentId(payload?.context ?? payload);
  const record = pageId ? await store.get(`page:${pageId}`) : null;
  return { title: bylineTitle(record) };
}

// --- Rovo actions -----------------------------------------------------------

export async function rovoCheckText(payload) {
  console.log('rovo check-text');
  return checkText(payload?.text, { catalog: await catalog(), labels: labelService({ store, fetch }) });
}

export async function rovoPageFindings(payload) {
  const pageId = String(payload?.pageId ?? payload?.context?.confluence?.contentId ?? '').replace(/\D/g, '');
  console.log(`rovo page-findings ${pageId}`);
  if (!pageId) return 'Tell me which page: its numeric page id.';
  if (!(await visibleTo([pageId])).has(pageId)) return 'You cannot see that page, or it does not exist.';
  const record = await store.get(`page:${pageId}`);
  if (!record) { await enqueue({ kind: 'check-page', pageId, reason: 'asked in Rovo' }); return 'Perse has not checked this page yet. It is being checked now; ask again in a minute.'; }
  const dismissed = new Set(record.dismissed ?? []);
  const shown = record.findings.filter((f) => !dismissed.has(f.id));
  return `Checked ${new Date(record.checkedAt).toISOString().slice(0, 16)} UTC against FDA labels on DailyMed.\n\n${describe(shown)}`;
}
