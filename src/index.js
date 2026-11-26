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

async function checkOne(pageId) {
  const page = await readPage(pageId);
  return checkPage(page, { catalog: await catalog(), labels: labelService({ store, fetch }), store });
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

resolver.define('dismiss', async ({ payload, context }) => {
  const pageId = contentId(context) ?? payload?.pageId;
  const record = await store.get(`page:${pageId}`);
  if (!record) return { ok: false };
  const ids = new Set(record.dismissed ?? []);
  if (payload.undo) ids.delete(payload.findingId); else ids.add(payload.findingId);
  record.dismissed = [...ids];
  await store.set(`page:${pageId}`, record);
  await enqueue({ kind: 'check-page', pageId, reason: payload.undo ? 'dismissal undone' : 'marked not a drug number' });
  return { ok: true };
});

resolver.define('overview', async () => {
  const pages = (await store.list('page:')).map((r) => r.value);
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

export const uiResolver = resolver.getDefinitions();

// Title shown under the page title, computed when the page loads.
export async function bylineProps(payload) {
  const pageId = contentId(payload?.context ?? payload);
  const record = pageId ? await store.get(`page:${pageId}`) : null;
  return { title: bylineTitle(record) };
}
