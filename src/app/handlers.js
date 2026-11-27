// The UI resolvers and Rovo actions, with Forge passed in, so they can be
// tested with fakes. `asUser(path, init)` calls Confluence as the person
// using the app; every value put into a path is encoded here.

import { bylineTitle } from './check.js';
import { checkText, describe } from './rovo.js';
import { checkAsOf } from './asof.js';
import { commentBody } from './comment.js';
import { visibleTo, overviewOf } from './overview.js';
import { SAMPLE_TITLE, sampleBody } from './sample.js';
import { VERDICT } from '../history/timeline.js';

const enc = encodeURIComponent;
const JSON_HEADERS = { 'Content-Type': 'application/json', Accept: 'application/json' };
// Forge sets the context; a caller cannot choose another page through it.
export const contentId = (context) => (context?.extension?.content?.id ? String(context.extension.content.id) : null);

/**
 * @param {{store:object, enqueue:(b:object)=>Promise<void>, asUser:(path:string, init?:object)=>Promise<Response>,
 *          readPage:(id:string)=>Promise<object>, pageHistory:(id:string)=>object, catalog:()=>Promise<object>,
 *          labels:()=>object, now?:()=>number, log?:(s:string)=>void}} deps
 */
export function makeHandlers({ store, enqueue, asUser, readPage, pageHistory, catalog, labels, now = Date.now, log = () => {} }) {
  const iso = () => new Date(now()).toISOString();

  const listVisible = async (batch) => {
    const res = await asUser(`/wiki/api/v2/pages?id=${batch.map(enc).join(',')}&limit=250`);
    if (!res.ok) { log(`visibility check: ${res.status}`); return []; }
    return ((await res.json()).results ?? []).map((p) => p.id);
  };
  const visible = (ids) => visibleTo(ids, listVisible);

  const ui = {
    async getPage({ context }) {
      const pageId = contentId(context);
      if (!pageId) return { error: 'No page in context.' };
      const record = await store.get(`page:${pageId}`);
      if (!record) await enqueue({ kind: 'check-page', pageId, reason: 'first view' });
      return { pageId, record: record ?? null, title: bylineTitle(record) };
    },

    async checkNow({ context }) {
      const pageId = contentId(context);
      if (pageId) await enqueue({ kind: 'check-page', pageId, reason: 'checked by a person' });
      return { queued: Boolean(pageId) };
    },

    async dismiss({ payload = {}, context }) {
      const pageId = contentId(context);
      if (!pageId) return { ok: false };
      const record = await store.get(`page:${pageId}`);
      if (!record) return { ok: false };
      const ids = new Set(record.dismissed ?? []);
      const who = { ...(record.dismissals ?? {}) };
      const reason = String(payload.reason ?? '').trim().slice(0, 200);
      if (!payload.undo && reason.length < 3) return { ok: false, error: 'Say why this is not a drug number.' };
      if (payload.undo) { ids.delete(payload.findingId); delete who[payload.findingId]; } else { ids.add(payload.findingId); who[payload.findingId] = { by: context?.accountId ?? null, at: iso(), reason }; }
      record.dismissed = [...ids];
      record.dismissals = who;
      await store.set(`page:${pageId}`, record);
      await enqueue({ kind: 'check-page', pageId, reason: payload.undo ? 'dismissal undone' : 'marked not a drug number' });
      return { ok: true };
    },

    async resolveManual({ payload = {}, context }) {
      const pageId = contentId(context);
      if (!pageId) return { ok: false };
      const record = await store.get(`page:${pageId}`);
      const f = record?.findings?.find((x) => x.id === payload.findingId);
      if (!f || f.verdict !== VERDICT.NEEDS_MANUAL) return { ok: false, error: 'That number does not need a hand check.' };
      const res = { ...(record.resolutions ?? {}) };
      if (payload.undo) delete res[f.id];
      else {
        if (!['right', 'wrong'].includes(payload.outcome)) return { ok: false, error: 'Say whether it is right or wrong.' };
        res[f.id] = { by: context?.accountId ?? null, at: iso(), outcome: payload.outcome, note: String(payload.note ?? '').trim().slice(0, 300), labelVersion: f.label?.version ?? null };
      }
      record.resolutions = res;
      await store.set(`page:${pageId}`, record);
      await enqueue({ kind: 'check-page', pageId, reason: 'checked by hand' });
      return { ok: true };
    },

    async overview() {
      const all = (await store.list('page:')).map((r) => r.value);
      return {
        ...overviewOf(all, await visible(all.map((p) => p.pageId))),
        watch: (await store.get('watch:last')) ?? null,
        labels: (await store.list('label:')).map((l) => ({ setId: l.key.slice(6), version: l.value.label?.version, title: l.value.label?.title?.slice(0, 90), publishedDate: l.value.publishedDate, checkedAt: l.value.checkedAt })),
      };
    },

    async watchNow() {
      await enqueue({ kind: 'watch' });
      return { queued: true };
    },

    // "Was this page right on <date>?" for the page in context. Nothing is stored.
    async asOf({ payload, context }) {
      const pageId = contentId(context);
      if (!pageId) return { error: 'No page in context.' };
      const page = await readPage(pageId);
      return checkAsOf(payload?.date, { pageHistory: pageHistory(pageId), title: page.title, catalog: await catalog(), labels: labels() });
    },

    async mySpaces() {
      const res = await asUser('/wiki/api/v2/spaces?limit=50');
      if (!res.ok) return [];
      return ((await res.json()).results ?? []).map((sp) => ({ id: String(sp.id), name: sp.name }));
    },

    async createSample({ payload }) {
      const spaceId = String(payload?.spaceId ?? '').replace(/\D/g, '');
      if (!spaceId) return { error: 'Pick a space.' };
      const title = `${SAMPLE_TITLE} (${iso().slice(0, 16).replace('T', ' ')})`;
      const res = await asUser('/wiki/api/v2/pages', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ spaceId, status: 'current', title, body: { representation: 'storage', value: sampleBody() } }) });
      log(`sample page in space ${spaceId}: ${res.status}`);
      if (!res.ok) return { error: `Confluence returned ${res.status}. You may not be able to add pages in that space.` };
      const p = await res.json();
      await enqueue({ kind: 'check-page', pageId: String(p.id), reason: 'sample page' });
      return { ok: true, title, url: p._links?.webui ? `${p._links.base ?? ''}${p._links.webui}` : null };
    },

    // One comment, posted as the person who clicked, so the page's watchers are notified.
    async postComment({ context }) {
      const pageId = contentId(context);
      if (!pageId) return { error: 'No page in context.' };
      const body = commentBody(await store.get(`page:${pageId}`));
      if (!body) return { error: 'Nothing on this page is out of date.' };
      const res = await asUser('/wiki/api/v2/footer-comments', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ pageId, body: { representation: 'storage', value: body } }) });
      log(`comment on page ${pageId}: ${res.status}`);
      return res.ok ? { ok: true } : { error: `Confluence returned ${res.status}.` };
    },
  };

  async function rovoCheckText(payload) {
    return checkText(payload?.text, { catalog: await catalog(), labels: labels() });
  }

  async function rovoPageFindings(payload) {
    const pageId = String(payload?.pageId ?? payload?.context?.confluence?.contentId ?? '').replace(/\D/g, '');
    if (!pageId) return 'Tell me which page: its numeric page id.';
    if (!(await visible([pageId])).has(pageId)) return 'You cannot see that page, or it does not exist.';
    const record = await store.get(`page:${pageId}`);
    if (!record) { await enqueue({ kind: 'check-page', pageId, reason: 'asked in Rovo' }); return 'Perse has not checked this page yet. It is being checked now; ask again in a minute.'; }
    const dismissed = new Set(record.dismissed ?? []);
    const shown = record.findings.filter((f) => !dismissed.has(f.id));
    return `Checked ${new Date(record.checkedAt).toISOString().slice(0, 16)} UTC against FDA labels on DailyMed.\n\n${describe(shown)}`;
  }

  return { ui, rovoCheckText, rovoPageFindings, visible };
}
