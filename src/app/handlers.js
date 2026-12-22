// The UI resolvers and Rovo actions, with Forge passed in, so they can be
// tested with fakes. `asUser(path, init)` calls Confluence as the person
// using the app; every value put into a path is encoded here.

import { bylineTitle, CHECKER_VERSION, stillWrong } from './check.js';
import { checkText, describe } from './rovo.js';
import { answerStorage } from './answer.js';
import { checkAsOf } from './asof.js';
import { commentBody } from './comment.js';
import { visibleTo, overviewOf } from './overview.js';
import { SAMPLE_TITLE, SAMPLE_PAGES, START_SLUG, sampleParentBody } from './sample.js';
import { VERDICT } from '../history/timeline.js';
import { announce, fixedReply } from './notify.js';
import { fixedBody, placesOf } from '../page/fix.js';
import { findClaims } from '../page/claims.js';
import { labelName } from './labelname.js';
import { freshness, freshLine } from './fresh.js';
import { reopenHistory, reopenLine } from './reopen.js';
import { replayBody, replayTitle, replayReason } from './replay.js';
import { resolveClaim, STATUS } from '../resolver/index.js';
import { auditBody, AUDIT_TITLE } from './audit.js';
import { writeChart, CHART_TITLE, MAX_CHART_PRODUCTS } from './chart.js';
import { showDays, findDurations } from '../resolver/durations.js';
import { storageChanges } from '../history/changes.js';
import { findProducts, tidyName } from '../products/catalog.js';
import { genericNamer, mapStrings, dropLoneId } from './generic.js';
import { stateOf, badge, headline, productName } from '../frontend/summary.js';
import { pruneGone } from './forget.js';
import { labelIndex } from './labels.js';

// A page id from what an agent passes: the id itself, or a page link. A link's
// own digits (site name, title, dates) must not be glued onto the id, so the
// id is taken from "/pages/<id>" or "pageId=<id>", or from a lone number.
export function pageIdOf(raw) {
  const s = String(raw ?? '');
  const m = s.match(/\/pages\/(\d+)/) ?? s.match(/[?&]pageId=(\d+)/);
  if (m) return m[1];
  const runs = s.match(/\d+/g) ?? [];
  return runs.length === 1 ? runs[0] : '';
}

// A chart from chat reads its labels inside one Rovo action call.
const ROVO_CHART_MAX = 3;
// Changes the agent makes in one turn: each re-reads the page and the label and
// saves a page version (about 2 s live), and Forge stops the call at 25 s. A fixed
// cap of 5 left a Rovo article's sixth copy unchanged (JSM run 5, 2026-12-15), so
// the turn goes on while it has time.
export const ROVO_FIX_MAX = 12;
export const ROVO_FIX_BUDGET_MS = 15000;
// The reason of the re-check a fix queues; that check re-reads the stored changes.
export const FIXED_REASON = 'number fixed by a person';
// An edit event that arrives while a run of changes is under way would check a half-changed
// page and tell its owner about a number the run is about to change.
export const midRun = (record, reason, at = Date.now()) => /^(?:page|live doc) edited$/.test(reason ?? '') && Boolean(record?.fixing) && at - Date.parse(record.fixing) < ROVO_FIX_BUDGET_MS;
// The catalog entry a typed product name means: a brand or generic name, any case and spacing.
export function productNamed(cat, typed) {
  const t = String(typed ?? '').trim().toLowerCase().replace(/[\s-]+/g, '');
  if (t.length < 3) return null;
  const norm = (n) => String(n).toLowerCase().replace(/[\s-]+/g, '');
  const entries = cat.entries ?? [];
  const byName = entries.find((e) => e.names.some((n) => norm(n) === t));
  if (byName) return byName;
  // A generic name counts only when one label carries it ("insulin lispro" is several).
  const byGeneric = entries.filter((e) => (e.generics ?? []).some((g) => norm(g) === t));
  return byGeneric.length === 1 ? byGeneric[0] : null;
}

const enc = encodeURIComponent;
// A wrong number Perse can offer to change: the label gives one number for its form.
const OLDER_CHECKER = 'This page was last checked by an older version of Perse. It is being checked again now; ask again in a minute. Until then, the older check:';
const FIXABLE = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE];
// How long a check holds its claim on announcing a number (longer than one check runs).
const CLAIM_SECONDS = 300;
// Lines a person must still read that Rovo lists after a change.
const STILL_ASKED = 5;
const SPACE_LIST_PAGES = 40;
export const ADMIN_ONLY = 'Only a Confluence administrator can change this.';
export const EDITORS_ONLY = 'Only people who can edit this page can mark its numbers.';
const JSON_HEADERS = { 'Content-Type': 'application/json', Accept: 'application/json' };
// Forge sets the context; a caller cannot choose another page through it.
export const contentId = (context) => (context?.extension?.content?.id ? String(context.extension.content.id) : null);

/**
 * @param {{store:object, enqueue:(b:object)=>Promise<void>, asUser:(path:string, init?:object)=>Promise<Response>,
 *          readPage:(id:string)=>Promise<object>, pageHistory:(id:string)=>object, catalog:()=>Promise<object>,
 *          labels:()=>object, asApp?:(path:string, init?:object)=>Promise<Response>, now?:()=>number, log?:(s:string)=>void}} deps
 */
// A check that has not reported progress for this long is taken as lost and
// queued again: the worker's own time limit (manifest: 900 s). One label's
// history walk can take minutes, so a shorter wait would start a second check.
// "Check again" queues one at once.
export const PROGRESS_QUIET_MS = 15 * 60 * 1000;

export const ANSWER_WITHIN_MS = 15000;
// Lines in a space answer; the rest are counted and left to the Perse page.
export const SPACE_ROWS_MAX = 20;
export const WATCH_LINES_MAX = 10;
export const WATCH_LINES_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const WATCH_NOW_SECONDS = 600;
// A Rovo action has about 25 s; a first check that takes longer goes to the queue.
const AGENT_CHECK_MS = 15000;
/** `promise`'s value, or null if it takes longer than `ms`. */
async function withinTime(promise, ms) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), ms); });
  try { return await Promise.race([promise, late]); } finally { clearTimeout(timer); }
}

// An archived or trashed page is not counted: nobody reads it as current.
const currentIds = (json) => (json.results ?? []).filter((p) => !p.status || p.status === 'current').map((p) => p.id);


// Perse's page list stops at 5,000 records; a cut list is said, not hidden.
export const cutNote = (n) => `Perse read only the first ${n.toLocaleString('en-US')} page records on this site, so some checked pages are not listed here.`;
export function makeHandlers({ store, enqueue, asUser, asApp, readPage, pageHistory, catalog, labels, lookup = null, copy = null, checkNow = null, agentCheckMs = AGENT_CHECK_MS, now = Date.now, log = () => {} }) {
  let changesCache = null;
  const changeList = async () => {
    if (!changesCache) {
      const names = new Map(((await catalog())?.entries ?? []).map((e) => [e.setId, tidyName(e.names?.[0] ?? e.setId, e.generics)]));
      changesCache = storageChanges(copy, (s) => names.get(s) ?? s);
    }
    return changesCache;
  };
  const iso = () => new Date(now()).toISOString();
  // A person is waiting and Forge stops the function at 25 seconds: stop
  // reading older label versions after this, and say so (live run 2026-12-05:
  // NovoLog's history took 75 s and the "Check any text" spinner never ended).
  const answerLabels = () => labels({ deadline: now() + ANSWER_WITHIN_MS });
  // "Show medicines by generic name": off until an administrator turns it on.
  // Then what Perse shows, says in Rovo, comments and notes in page history names
  // no brand. Pages Perse writes keep the label's names, so it can check them again.
  const namer = async () => ((await store.get('settings:names'))?.generic === true ? genericNamer(await catalog()) : null);
  const shown = async (value) => { const n = await namer(); return n ? dropLoneId(mapStrings(value, n)) : value; };
  const named = async (text) => { const n = await namer(); return n ? n(text) : text; };

  const listVisible = async (batch) => {
    const res = await asUser(`/wiki/api/v2/pages?id=${batch.map(enc).join(',')}&limit=250`);
    if (!res.ok) { log(`visibility check: ${res.status}`); return []; }
    return currentIds(await res.json());
  };
  const visible = (ids) => visibleTo(ids, listVisible);
  const listCurrent = async (ids) => {
    const res = await asApp(`/wiki/api/v2/pages?id=${ids.map(enc).join(',')}&limit=250`);
    if (!res.ok) throw new Error(`Confluence returned ${res.status}`);
    return currentIds(await res.json());
  };
  // Records of pages that no longer exist are dropped when the overview finds them.
  const prune = (records, canSee) => (asApp ? pruneGone(records, canSee, { store, listCurrent, log }) : 0);

  // Site-wide controls are for Confluence administrators only. Confluence says
  // who is one: the "administer" operation on the application. Any failure
  // counts as "not an admin".
  const isSiteAdmin = async () => {
    try {
      const res = await asUser('/wiki/rest/api/user/current?expand=operations');
      if (!res.ok) { log(`admin check: ${res.status}`); return false; }
      return ((await res.json()).operations ?? []).some((o) => o.operation === 'administer' && o.targetType === 'application');
    } catch (e) { log(`admin check failed: ${e.message}`); return false; }
  };
  // Marking a number "not a drug number" or "checked by hand" changes what every
  // reader sees, so it needs the right to edit the page. Any failure counts as no.
  const canEdit = async (pageId) => {
    try {
      const res = await asUser(`/wiki/api/v2/pages/${enc(pageId)}/operations`);
      if (!res.ok) { log(`edit check on page ${pageId}: ${res.status}`); return false; }
      return ((await res.json()).operations ?? []).some((o) => o.operation === 'update');
    } catch (e) { log(`edit check failed: ${e.message}`); return false; }
  };
  const adminOnly = (fn) => async (req = {}) => ((await isSiteAdmin()) ? fn(req) : { error: ADMIN_ONLY });

  // A record from an older checker: queue one new check (not one per read, unless
  // the last one has gone quiet) and say so. Returns true while a new check is due.
  async function recheckIfOld(pageId, record) {
    if (record.checker === CHECKER_VERSION) return false;
    const asked = (await store.get(`recheck:${pageId}`)) ?? null;
    if (asked?.checker !== CHECKER_VERSION || now() - Date.parse(asked.at) > PROGRESS_QUIET_MS) {
      await store.set(`recheck:${pageId}`, { checker: CHECKER_VERSION, at: iso() });
      await enqueue({ kind: 'check-page', pageId, reason: 'checked by an older version of Perse' });
    }
    return true;
  }

  const ui = {
    async getPage({ context }) {
      const pageId = contentId(context);
      if (!pageId) return { error: 'No page in context.' };
      const record = await store.get(`page:${pageId}`);
      if (record) return { pageId, record, title: bylineTitle(record), fresh: freshLine(freshness(record, await store.get('watch:last'))), reopened: reopenLine(await store.get(`reopen:${pageId}`), record), ...((await recheckIfOld(pageId, record)) ? { rechecking: true } : {}) };
      // First view. The byline asks every few seconds: queue one check, not one
      // per ask, unless the last one has gone quiet (a worker that died).
      let progress = (await store.get(`progress:${pageId}`)) ?? null;
      if (!progress || now() - Date.parse(progress.at) > PROGRESS_QUIET_MS) {
        progress = { state: 'queued', at: iso() };
        await store.set(`progress:${pageId}`, progress);
        await enqueue({ kind: 'check-page', pageId, reason: 'first view' });
      }
      return { pageId, record: null, progress, title: bylineTitle(null) };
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
      if (!(await canEdit(pageId))) return { ok: false, error: EDITORS_ONLY };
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
      if (!(await canEdit(pageId))) return { ok: false, error: EDITORS_ONLY };
      const res = { ...(record.resolutions ?? {}) };
      if (payload.undo) delete res[f.id];
      else if (payload.product != null && f.kinds) {
        // "Which pen is it?": the label's number for each kind is already known.
        const name = String(payload.product);
        const wrong = f.kinds.wrong.find((w) => w.name === name);
        const outcome = f.kinds.right.includes(name) ? 'right' : wrong ? 'wrong' : null;
        if (!outcome) return { ok: false, error: 'Perse did not settle that one; check it by hand.' };
        res[f.id] = { by: context?.accountId ?? null, at: iso(), outcome, means: name, labelDays: wrong?.labelDays ?? null, note: `The page means the ${name}${wrong ? `; the label says ${wrong.labelDays} days` : ''}.`, labelVersion: f.label?.version ?? null };
      } else if (payload.product != null && f.code === 'PRODUCT_AMBIGUOUS' && f.family) {
        // "Which is it?": the person names the product; Perse already knows
        // what that product's label says, so the outcome is not theirs to type.
        const name = String(payload.product);
        const wrong = f.family.wrong.find((w) => w.name === name);
        const outcome = f.family.right.includes(name) ? 'right' : wrong ? 'wrong' : null;
        const meansSetId = f.family.ids?.[name] ?? null;
        if (!outcome || !meansSetId) return { ok: false, error: 'Perse did not settle that product; check it by hand.' };
        const labelVersion = (f.labelsUsed ?? []).find((u) => u.setId === meansSetId)?.version ?? null;
        res[f.id] = { by: context?.accountId ?? null, at: iso(), outcome, means: name, meansSetId, labelDays: wrong?.labelDays ?? null, note: `The page means ${name}${wrong?.labelDays != null ? `; its label says ${wrong.labelDays} days` : ''}.`, labelVersion };
      } else {
        if (!['right', 'wrong'].includes(payload.outcome)) return { ok: false, error: 'Say whether it is right or wrong.' };
        res[f.id] = { by: context?.accountId ?? null, at: iso(), outcome: payload.outcome, note: String(payload.note ?? '').trim().slice(0, 300), labelVersion: f.label?.version ?? null };
      }
      record.resolutions = res;
      await store.set(`page:${pageId}`, record);
      await enqueue({ kind: 'check-page', pageId, reason: 'checked by hand' });
      return { ok: true };
    },

    async overview() {
      // The same reads as before, side by side: the page shows nothing until the last one is back.
      const [listed, reopened, watch, runs, cat, index] = await Promise.all([store.list('page:'), store.list('reopen:'), store.get('watch:last'), store.list('watchrun:'), catalog(), labelIndex(store, store.list)]);
      const all = listed.map((r) => r.value);
      const canSee = await visible(all.map((p) => p.pageId));
      await prune(all, canSee);
      const reopens = new Map(reopened.map((r) => [r.key.slice('reopen:'.length), r.value]));
      return {
        ...overviewOf(all, canSee),
        ...(listed.truncated ? { cut: cutNote(listed.length) } : {}),
        watch: watch ?? null,
        reopened: reopenHistory(runs, new Map(all.map((p) => [String(p.pageId), p])), canSee, reopens),
        productCount: new Set((cat?.entries ?? []).map((e) => e.setId)).size,
        labels: index.map((l) => ({ setId: l.setId, version: l.version, title: labelName(l.title), publishedDate: l.publishedDate, checkedAt: l.checkedAt })),
      };
    },

    // Every storage number the FDA labels changed, from Perse's dated copy of
    // DailyMed, with the pages this person can open that still give the old one.
    // "Check any text" on the Perse page: the same check as a page, on text a
    // person pastes; nothing is stored. Up to TEXT_MAX characters; the answer says when more was sent.
    async checkAnyText({ payload }) {
      const text = String(payload?.text ?? '').trim();
      if (!text) return { text: 'Paste a line with a medicine name and a number of days.' };
      try {
        return { text: await checkText(text, { catalog: await catalog(), labels: answerLabels() }) };
      } catch (e) {
        return { error: `The label could not be read just now (${String(e.message).slice(0, 80)}). Try again in a minute.` };
      }
    },

    async labelHistory() {
      await changeList();
      const all = (await store.list('page:')).map((r) => r.value);
      const canSee = await visible(all.map((p) => p.pageId));
      const stale = all.filter((p) => canSee.has(String(p.pageId)))
        .flatMap((p) => (p.findings ?? []).filter((f) => f.verdict === VERDICT.STALE && !f.fixed).map((f) => ({ pageId: p.pageId, title: p.title, f })));
      return {
        builtAt: copy?.builtAt ?? null,
        changes: changesCache.map((c) => ({
          ...c,
          // Each page with the finding behind it, so the person can change it from
          // this list (the same confirmed one-number fix as on the page).
          pages: stale.filter(({ f }) => f.product?.setId === c.setId && f.days === c.from && f.since?.firstWrong?.version === c.version)
            .map(({ pageId, title, f }) => ({ pageId, title, ...(Number.isInteger(f.labelDays) && f.direction && !f.fixBlocked ? { findingId: f.id, from: f.raw ?? null, to: f.labelDays } : {}) })),
        })),
      };
    },

    // "Replay a real label change": one test page, as the person who clicked,
    // with the number the older label version gave, recorded as checked against
    // that version; then the same re-check the daily watch queues (replay.js).
    async replayChange({ payload = {} }) {
      const spaceId = String(payload.spaceId ?? '').replace(/\D/g, '');
      if (!spaceId) return { error: 'Pick a space.' };
      const c = (await changeList())[Number(payload.index)];
      if (!c || c.setId !== payload.setId || c.version !== Number(payload.version) || c.before?.version == null) return { error: 'That label change is not in the list any more. Refresh the page.' };
      const at = iso();
      const name = await named(c.product);
      const body = replayBody(c, at, name);
      // The line must name this label's product and match the older version, or it is no replay.
      const claims = findClaims({ title: '', body }, await catalog()).filter((x) => x.product?.setId === c.setId);
      if (claims.length !== 1 || claims[0].days !== c.from) return { error: 'Perse cannot write this change as one line on a page.' };
      let old;
      try { old = await labels().version(c.setId, c.before.version, c.before.date); } catch (e) { return { error: `The older label could not be read just now (${String(e.message).slice(0, 80)}).` }; }
      let matched = false;
      try { matched = Boolean(old?.label) && resolveClaim(claims[0], old.label).status === STATUS.CURRENT; } catch (e) { log(`replay gate: ${e.message}`); }
      if (!matched) return { error: 'The line does not match the older label version, so it is not replayed.' };
      const title = replayTitle(c, at, name);
      const res = await asUser('/wiki/api/v2/pages', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ spaceId, status: 'current', title, body: { representation: 'storage', value: body } }) });
      log(`replay page in space ${spaceId}: ${res.status}`);
      if (!res.ok) return { error: `Confluence returned ${res.status}. You may not be able to add pages in that space.` };
      const page = await res.json();
      const pageId = String(page.id);
      // The page-created event must not check it first; the re-check below does.
      await store.set(`progress:${pageId}`, { state: 'queued', at });
      await store.set(`use:${c.setId}:${pageId}`, { pageId, at, labelVersion: c.before.version, replay: true });
      await store.set(`watchrun:${at}`, { at, replay: true, labelsChecked: 0, errors: [], changed: [{ setId: c.setId, title: c.product, from: c.before.version, to: c.version, pages: 1, pageIds: [pageId] }] });
      await enqueue({ kind: 'check-page', pageId, reason: replayReason(c) });
      return { ok: true, title, url: page._links?.webui ? `${page._links.base ?? ''}${page._links.webui}` : null };
    },

    // Change one wrong number to the label's number, as the person who
    // clicked, with the label version in the page's version note. Never automatic.
    async fixNumber({ payload = {}, context }) {
      const pageId = contentId(context);
      if (!pageId) return { error: 'No page in context.' };
      const r = await applyFix(pageId, payload.findingId, context?.accountId);
      return r.ok ? { ok: true, ...(r.already ? { already: true } : {}), from: r.from, to: r.to } : r;
    },

    // "Use the label's N days in all 6": one call changes every copy, in page order,
    // each through the same gate; it stops at the first refusal.
    async fixNumbers({ payload = {}, context }) {
      const pageId = contentId(context);
      if (!pageId) return { error: 'No page in context.' };
      const ids = (Array.isArray(payload.findingIds) ? payload.findingIds : []).map(String);
      if (!ids.length) return { error: 'No number named.' };
      const results = await applyFixes(pageId, ids, context?.accountId, { stopAtError: true });
      const good = results.filter((x) => x.r.ok);
      const bad = results.find((x) => !x.r.ok);
      if (bad) return { error: good.length ? `Changed ${good.length} of ${ids.length}. Then: ${bad.r.error}` : bad.r.error, changed: good.length };
      return { ok: true, changed: good.length, of: ids.length, from: good[0].r.from, to: good[0].r.to };
    },

    // The same fix from the Label changes list: the person names the page and the
    // finding; Confluence decides whether they may edit it (the edit is theirs).
    async fixFromList({ payload = {}, context }) {
      const pageId = String(payload.pageId ?? '');
      if (!/^\d+$/.test(pageId)) return { error: 'No page named.' };
      const r = await applyFix(pageId, payload.findingId, context?.accountId);
      return r.ok ? { ok: true, ...(r.already ? { already: true } : {}), from: r.from, to: r.to } : r;
    },

    // "Tell page owners": off until someone turns it on; records who and when.
    async getSettings() {
      return { notify: (await store.get('settings:notify')) ?? { on: false }, lookup: (await store.get('settings:lookup')) ?? { on: true }, names: (await store.get('settings:names')) ?? { generic: false }, canAdmin: await isSiteAdmin(), removed: (await store.get('products:removed')) ?? [] };
    },

    // "Look up medicines Perse does not hold": on until an administrator turns it off.
    setLookup: adminOnly(async ({ payload = {}, context }) => {
      const value = { on: payload.on === true, by: context?.accountId ?? null, at: iso() };
      await store.set('settings:lookup', value);
      log(`DailyMed name lookup: ${value.on ? 'on' : 'off'}`);
      return { lookup: value };
    }),

    setNames: adminOnly(async ({ payload = {}, context }) => {
      const value = { generic: payload.generic === true, by: context?.accountId ?? null, at: iso() };
      await store.set('settings:names', value);
      log(`generic names: ${value.generic ? 'on' : 'off'}`);
      return { names: value };
    }),

    setNotify: adminOnly(async ({ payload = {}, context }) => {
      const value = { on: payload.on === true, by: context?.accountId ?? null, at: iso() };
      await store.set('settings:notify', value);
      log(`tell page owners: ${value.on ? 'on' : 'off'}`);
      return { notify: value };
    }),

    // Anyone may ask, so at most once in 10 minutes per site: a run reads the
    // version list of every label the site holds (review 10).
    async watchNow() {
      if (store.claim && !(await store.claim('watchnow', WATCH_NOW_SECONDS))) return { queued: false, recent: true };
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
      const all = [];
      // Every space the person can see, page by page (a list of 50 left some out).
      let url = '/wiki/api/v2/spaces?limit=250';
      for (let i = 0; url && i < SPACE_LIST_PAGES; i += 1) {
        const res = await asUser(url);
        if (!res.ok) break;
        const j = await res.json();
        all.push(...(j.results ?? []));
        const next = j._links?.next;
        url = next ? (next.startsWith('/wiki') ? next : `/wiki${next}`) : null;
      }
      all.sort((x, y) => String(x.name).localeCompare(String(y.name)));
      // Two spaces can share a name (two personal spaces of people with one name,
      // judge path 2026-12-12): those get their key, shortened, to tell them apart.
      const count = new Map();
      for (const sp of all) count.set(sp.name, (count.get(sp.name) ?? 0) + 1);
      // Personal keys start alike (~712020...), so the end tells them apart.
      const short = (k) => (String(k ?? '').length > 12 ? `…${String(k).slice(-6)}` : String(k ?? ''));
      return all.map((sp) => ({ id: String(sp.id), name: count.get(sp.name) > 1 && sp.key ? `${sp.name} (${short(sp.key)})` : sp.name }));
    },

    async createSample({ payload }) {
      const spaceId = String(payload?.spaceId ?? '').replace(/\D/g, '');
      if (!spaceId) return { error: 'Pick a space.' };
      const stamp = iso().slice(0, 16).replace('T', ' ');
      const make = (title, body, parentId) => asUser('/wiki/api/v2/pages', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ spaceId, status: 'current', title, ...(parentId ? { parentId } : {}), body: { representation: 'storage', value: body } }) });
      // Page titles are unique in a space: the first sample gets plain titles,
      // and only a title that is taken (Confluence answers 400) gets the time.
      const makeOnce = async (title, body, parentId) => {
        const first = await make(title, body, parentId);
        if (first.status !== 400) return { res: first, title };
        return { res: await make(`${title} (${stamp})`, body, parentId), title: `${title} (${stamp})` };
      };
      const { res, title } = await makeOnce(SAMPLE_TITLE, sampleParentBody());
      log(`sample parent in space ${spaceId}: ${res.status}`);
      if (!res.ok) return { error: `Confluence returned ${res.status}. You may not be able to add pages in that space.` };
      const parent = await res.json();
      const made = [];
      // The page to open first: the standard response with a wrong number
      // (judges report 2026-12-12: the parent page, which has none, was the only link).
      let start = null;
      const linkOf = (pg) => (pg._links?.webui ? `${pg._links.base ?? ''}${pg._links.webui}` : null);
      for (const p of SAMPLE_PAGES) {
        const { res: r } = await makeOnce(p.title, p.body, String(parent.id));
        if (!r.ok) { log(`sample page ${p.slug} failed: ${r.status}`); continue; }
        const child = await r.json();
        // The link text is the title up to its colon: no medicine name, so it reads
        // the same as the page's own title when generic names are on.
        if (p.slug === START_SLUG) start = { title: p.title.split(':')[0], url: linkOf(child) };
        // The grader (scripts/sample-grade.js) reads this line.
        log(`sample page ${p.slug} ${child.id}`);
        // The check starts on the click, before anyone opens the page; the
        // progress note keeps the page-created event and the first view from
        // queueing it again.
        await store.set(`progress:${child.id}`, { state: 'queued', at: iso() });
        await enqueue({ kind: 'check-page', pageId: String(child.id), reason: 'sample page' });
        made.push(String(child.id));
      }
      const url = linkOf(parent);
      // For the overview's "Ask Perse in Rovo": the agent needs the space's key, and
      // Confluence's reply already has it ("/spaces/MEDINFO/pages/123/...").
      const spaceKey = decodeURIComponent(parent._links?.webui?.match(/\/spaces\/([^/]+)\//)?.[1] ?? '') || null;
      if (made.length < SAMPLE_PAGES.length) return { ok: true, title, url, start, spaceKey, pages: made.length, error: `${SAMPLE_PAGES.length - made.length} of ${SAMPLE_PAGES.length} sample pages could not be added.` };
      return { ok: true, title, url, start, spaceKey, pages: made.length };
    },

    // The storage audit page in one space, made as the person who clicked, from
    // the pages that person can open. The same page is updated each time, so its
    // history keeps every earlier audit.
    async makeAudit({ payload, context }) {
      const spaceId = String(payload?.spaceId ?? '').replace(/\D/g, '');
      if (!spaceId) return { error: 'Pick a space.' };
      // The pages in that space the person can open. The audit page is made
      // private to that person (it may list titles others cannot see); sharing
      // it is their choice.
      const listed = await store.list('page:');
      const inSpace = listed.map((r) => r.value).filter((p) => String(p.spaceId ?? '') === spaceId);
      const seen = await visible(inSpace.map((p) => p.pageId));
      // The list holds slim summaries; the audit quotes the label, so it reads each page's full record.
      const open = (await Promise.all(inSpace.filter((x) => seen.has(String(x.pageId))).map(async (x) => (await store.get(`page:${x.pageId}`)) ?? x)));
      const { body: full, counts } = auditBody(open, iso());
      const body = listed.truncated ? `<p><strong>${cutNote(listed.length)}</strong></p>${full}` : full;
      counts.left = inSpace.length - open.length;
      const message = `Perse audit: ${counts.numbers} storage numbers on ${counts.pages} pages checked against FDA labels`;
      // Each person's audit page is private to them, so each person has their own.
      const key = `audit:${spaceId}:${String(context?.accountId ?? 'unknown').replace(/[^A-Za-z0-9:_-]/g, '')}`;
      const known = await store.get(key);
      let res = null;
      if (known?.pageId) {
        const cur = await asUser(`/wiki/api/v2/pages/${enc(known.pageId)}`);
        if (cur.ok) {
          const p = await cur.json();
          res = await asUser(`/wiki/api/v2/pages/${enc(known.pageId)}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify({ id: known.pageId, status: 'current', title: p.title, body: { representation: 'storage', value: body }, version: { number: (p.version?.number ?? 0) + 1, message } }) });
        }
      }
      if (!res) res = await asUser('/wiki/api/v2/pages?private=true', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ spaceId, status: 'current', title: `${AUDIT_TITLE} ${iso().slice(0, 10)}`, body: { representation: 'storage', value: body } }) });
      log(`audit page in space ${spaceId}: ${res.status}`);
      if (!res.ok) return { error: `Confluence returned ${res.status}. You may not be able to add or edit pages in that space.` };
      const p = await res.json();
      await store.set(key, { pageId: String(p.id ?? known?.pageId), at: iso() });
      return { ok: true, counts, title: p.title, url: p._links?.webui ? `${p._links.base ?? ''}${p._links.webui}` : null };
    },

    // The products Perse knows, for "Make a storage chart".
    async chartProducts() {
      return ((await catalog()).entries ?? []).map((e) => ({ setId: e.setId, name: tidyName(e.names[0], e.generics) })).sort((a, b) => a.name.localeCompare(b.name));
    },

    // Reads one product's current label into Perse's store before the chart is
    // written, so writing six products stays inside one UI call's time limit.
    async prepareChart({ payload }) {
      const entry = ((await catalog()).entries ?? []).find((e) => e.setId === String(payload?.setId ?? ''));
      if (!entry) return { error: 'Perse does not know that product.' };
      try { await labels().current(entry.setId); } catch (e) { return { error: `DailyMed did not answer for ${entry.names[0]}.`, name: entry.names[0] }; }
      return { ok: true, name: entry.names[0] };
    },

    // A storage chart written from the current labels, as the person who
    // clicked, in the space they picked. Only rows that pass Perse's own check
    // are written as numbers; Perse then checks the new page like any other.
    async makeChart({ payload }) {
      const spaceId = String(payload?.spaceId ?? '').replace(/\D/g, '');
      if (!spaceId) return { error: 'Pick a space.' };
      const cat = await catalog();
      const wanted = new Set((Array.isArray(payload?.setIds) ? payload.setIds : []).map(String));
      const products = (cat.entries ?? []).filter((e) => wanted.has(e.setId)).map((e) => ({ setId: e.setId, name: e.names[0] }));
      if (!products.length) return { error: 'Pick at least one product.' };
      if (products.length > MAX_CHART_PRODUCTS) return { error: `Pick at most ${MAX_CHART_PRODUCTS} products at a time.` };
      const out = await writeChart(products, { catalog: cat, labels: labels(), at: iso() });
      if (!out.rows.length && !out.left.length) return { error: `DailyMed did not answer for ${out.failed.join(', ')}. Try again in a minute.` };
      const title = `${CHART_TITLE} ${iso().slice(0, 16).replace('T', ' ')}`;
      const res = await asUser('/wiki/api/v2/pages', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ spaceId, status: 'current', title, body: { representation: 'storage', value: out.body } }) });
      log(`chart page in space ${spaceId}: ${res.status} (${out.rows.length} rows, ${out.left.length} see the label)`);
      if (!res.ok) return { error: `Confluence returned ${res.status}. You may not be able to add pages in that space.` };
      const p = await res.json();
      await enqueue({ kind: 'check-page', pageId: String(p.id), reason: 'chart written by Perse' });
      return { ok: true, title, rows: out.rows.length, left: out.left.length, failed: out.failed, url: p._links?.webui ? `${p._links.base ?? ''}${p._links.webui}` : null };
    },

    // One comment, posted as the person who clicked, so the page's watchers are notified.
    async postComment({ context }) {
      const pageId = contentId(context);
      if (!pageId) return { error: 'No page in context.' };
      const body = await named(commentBody(await store.get(`page:${pageId}`)));
      if (!body) return { error: 'Nothing on this page is wrong.' };
      const res = await asUser('/wiki/api/v2/footer-comments', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ pageId, body: { representation: 'storage', value: body } }) });
      log(`comment on page ${pageId}: ${res.status}`);
      return res.ok ? { ok: true } : { error: `Confluence returned ${res.status}.` };
    },
  };

  /**
   * After a check has stored `record`: on a site that turned "Tell page owners"
   * on, post one comment as the app for the numbers not yet announced. A failed
   * post leaves them unannounced, so the next check tries again.
   */
  async function afterCheck({ previous, record, page, reason = '' }) {
    const settings = await store.get('settings:notify');
    let commentId = null;
    const post = async (text) => {
      const body = await named(text);
      const res = await asApp('/wiki/api/v2/footer-comments', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ pageId: String(record.pageId), body: { representation: 'storage', value: body } }) });
      log(`owner comment on page ${record.pageId}: ${res.status}`);
      if (!res.ok) throw new Error(`comment ${res.status}`);
      try { commentId = (await res.json())?.id ?? null; } catch { commentId = null; }
    };
    const key = (id) => `told:${record.pageId}:${id}`;
    const claim = async (id) => (store.claim ? store.claim(key(id), CLAIM_SECONDS) : true);
    const release = async (id) => { await store.delete?.(key(id)); };
    let ids = [];
    try { ids = await announce({ previous, record, page, settings, post, reason, claim, release }); } catch (e) { log(`owner comment failed: ${e.message}`); }
    // Which comment announced which number, so a fix can answer under it.
    if (ids.length && commentId) {
      const told = (await store.get(`comment:${record.pageId}`)) ?? {};
      for (const id of ids) told[id] = String(commentId);
      await store.set(`comment:${record.pageId}`, Object.fromEntries(Object.entries(told).slice(-50)));
    }
    await store.set(`page:${record.pageId}`, record);
    return ids;
  }

  async function rovoCheckText(payload) {
    return checkText(payload?.text, { catalog: await catalog(), labels: answerLabels() });
  }

  async function rovoAnswerQuestion(payload) {
    return answerStorage(payload?.question, { catalog: await catalog(), labels: answerLabels(), lookup: (await store.get('settings:lookup'))?.on === false ? null : lookup, at: iso() });
  }

  // One wrong number changed to the label's number, as the person asking, with the
  // label version in the page's version note; from the byline or, after Rovo's
  // confirm, from the Perse agent. Never automatic.
  // Several numbers on one page, one page version each. `run` carries each number's place
  // from one change to the next: a change renames the numbers just after it (live card test,
  // 2026-12-16: "30 days. Discard the vial 30 days after" had only its first 30 changed).
  // One re-check at the end, not one per change.
  async function applyFixes(pageId, ids, accountId, { stopAtError = false } = {}) {
    const run = { findings: null, places: null, version: null, fixes: [], told: [] };
    const results = [];
    const started = now();
    try {
      for (const id of ids.slice(0, ROVO_FIX_MAX)) {
        if (results.length && now() - started > ROVO_FIX_BUDGET_MS) break;
        const r = await applyFix(pageId, id, accountId, run);
        results.push({ id, r });
        if (stopAtError && !r.ok) break;
      }
    } finally {
      if (run.told.length) await replyFixed(pageId, run.told);
      if (run.fixes.length) await enqueue({ kind: 'check-page', pageId, reason: FIXED_REASON });
    }
    return results;
  }

  async function applyFix(pageId, findingId, accountId, run = null) {
    const record = await store.get(`page:${pageId}`);
    if (run && !run.findings) run.findings = record?.findings ?? [];
    const f = (run?.findings ?? record?.findings)?.find((x) => x.id === findingId);
    if (!f || !FIXABLE.includes(f.verdict) || !f.direction) return { error: 'Perse has no label number to put here.' };
    if (f.fixed) return { ok: true, already: true, from: f.fixed.from, to: f.fixed.to };
    if (f.fixBlocked) return { error: f.fixBlocked };
    const res = await asUser(`/wiki/api/v2/pages/${enc(pageId)}?body-format=storage`);
    if (!res.ok) return { error: `Confluence returned ${res.status}. You may not be able to edit this page.` };
    const p = await res.json();
    const page = { title: p.title ?? '', body: p.body?.storage?.value ?? '' };
    const cat = await catalog();
    if (run && !run.places) { run.places = placesOf(page, cat); run.version = p.version?.number; }
    // The places hold only while the page is as this run left it; after anyone else's edit, the id decides.
    const nth = run?.fixes.length && p.version?.number === run.version ? run.places.get(f.id) ?? null : null;
    const out = fixedBody({ page, catalog: cat, id: f.id, days: f.labelDays, nth });
    if (out.error) return { error: out.error };
    // The gate again on the page as it is now: the changed sentence must check as right.
    const changed = findClaims({ title: page.title, body: out.body }, cat).find((x) => x.index === out.index && x.days === f.labelDays);
    if (!changed?.product?.setId || changed.product.setId !== f.product?.setId) return { error: 'Perse cannot place this number safely. Change it by hand.' };
    try {
      const t2 = await labels().verdict(changed, changed.product.setId);
      if (t2.verdict !== VERDICT.CURRENT) return { error: stillWrong(f.labelDays, t2.verdict) };
    } catch (e) {
      return { error: `The label could not be read just now (${String(e.message).slice(0, 80)}). The page was not changed.` };
    }
    // Dates are DailyMed publication dates; the label file's own date is named as such.
    const v = f.label?.version != null ? `FDA label version ${f.label.version}${f.labelDate ? ` (${f.labelDate})` : f.label.effectiveDate ? ` (label dated ${f.label.effectiveDate})` : ''}` : 'the current FDA label';
    const message = (await named(`Perse: ${f.product?.name ?? 'storage number'} ${out.from} -> ${out.to}, per ${v} on DailyMed`)).slice(0, 250);
    const put = await asUser(`/wiki/api/v2/pages/${enc(pageId)}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify({ id: pageId, status: 'current', title: p.title, body: { representation: 'storage', value: out.body }, version: { number: (p.version?.number ?? 0) + 1, message } }) });
    log(`fix on page ${pageId}: ${put.status}`);
    if (!put.ok) return { error: `Confluence returned ${put.status}. The page was not changed.` };
    const fix = { by: accountId ?? null, at: iso(), product: f.product?.name ?? null, from: out.from, to: out.to, labelVersion: f.label?.version ?? null, pageVersion: (p.version?.number ?? 0) + 1 };
    if (run) { run.version = fix.pageVersion; run.fixes.push(fix); }
    // A check that ran between two changes may have written an older list back; keep this run's changes.
    const kept = new Set((run?.fixes ?? []).map((x) => x.pageVersion));
    record.fixes = [...(record.fixes ?? []).filter((x) => !kept.has(x.pageVersion)), ...(run?.fixes ?? [fix])].slice(-50);
    if (run) record.fixing = iso();
    // Until the re-check replaces this record, the finding shows as changed (a second click must not try again).
    f.fixed = { from: out.from, to: out.to, by: accountId ?? null, at: iso() };
    const held = record.findings?.find((x) => x.id === f.id);
    if (held) held.fixed = f.fixed;
    await store.set(`page:${pageId}`, record);
    if (run) run.told.push({ f, out });
    else await replyFixed(pageId, [{ f, out }]);
    if (!run) await enqueue({ kind: 'check-page', pageId, reason: FIXED_REASON });
    return { ok: true, from: out.from, to: out.to, product: f.product?.name ?? null, labelVersion: f.label?.version ?? null };
}

  // Answer Perse's own comment on these numbers, as the app, while "Tell page owners" is on:
  // one reply per comment and change, not one per place (live test, 2026-12-16: two equal replies).
  // A failed reply never undoes the fix.
  async function replyFixed(pageId, changes) {
    try {
      if (!asApp) return;
      const comments = await store.get(`comment:${pageId}`);
      const replies = new Map();
      for (const { f, out } of changes) {
        const parentCommentId = comments?.[f.id];
        if (!parentCommentId) continue;
        const reply = { from: out.from, to: out.to, product: f.product?.name, version: f.label?.version, date: f.labelDate };
        const key = JSON.stringify([parentCommentId, reply]);
        replies.set(key, { parentCommentId, reply, places: (replies.get(key)?.places ?? 0) + 1 });
      }
      if (!replies.size || !(await store.get('settings:notify'))?.on) return;
      for (const { parentCommentId, reply, places } of replies.values()) {
        const value = await named(fixedReply({ ...reply, places }));
        const res = await asApp('/wiki/api/v2/footer-comments', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ parentCommentId, body: { representation: 'storage', value } }) });
        log(`fix reply on page ${pageId}: ${res.status}`);
      }
    } catch (e) { log(`fix reply failed: ${e.message}`); }
  }

  // A page record for an agent, only for a page the person can open; a string says why not.
  async function pageForAgent(payload) {
    const pageId = pageIdOf(payload?.pageId ?? payload?.context?.confluence?.contentId);
    if (!pageId) return 'Tell me which page: its numeric page id or its link.';
    if (!(await visible([pageId])).has(pageId)) return 'You cannot see that page, or it does not exist.';
    const record = await store.get(`page:${pageId}`);
    if (!record) {
      // A page no one has opened since Perse was installed (a Jira work item's link, an
      // Automation step): check it now if that is quick, else queue it (Jira run 2026-12-12).
      const fresh = checkNow ? await withinTime(checkNow(pageId, 'asked in Rovo'), agentCheckMs).catch((e) => { log(`agent check failed: ${e.message}`); return null; }) : null;
      if (fresh) return fresh;
      await enqueue({ kind: 'check-page', pageId, reason: 'asked in Rovo' });
      return 'Perse has not checked this page yet. It is being checked now; ask again in a minute.';
    }
    return (await recheckIfOld(pageId, record)) ? { ...record, olderChecker: true } : record;
  }

  async function rovoPageFindings(payload) {
    const record = await pageForAgent(payload);
    if (typeof record === 'string') return record;
    const dismissed = new Set(record.dismissed ?? []);
    const shown = record.findings.filter((f) => !dismissed.has(f.id) && !f.fixed);
    // Changed a moment ago, and the page is being checked again: not told as still wrong (review 26).
    const changed = record.findings.filter((f) => f.fixed && !dismissed.has(f.id)).map((f) => `${f.product?.name ?? 'This number'} ${f.fixed.from} -> ${f.fixed.to}`);
    const changedLine = changed.length ? `Changed since that check, and being checked again now: ${[...new Set(changed)].join('; ')}.\n\n` : '';
    // The byline's two watch lines, so the agent tells what the daily label watch did (2 reads).
    const watchLines = [reopenLine(await store.get(`reopen:${record.pageId}`), record), freshLine(freshness(record, await store.get('watch:last')))].filter(Boolean);
    return `${record.olderChecker ? `${OLDER_CHECKER}\n\n` : ''}Checked ${new Date(record.checkedAt).toISOString().slice(0, 16)} UTC against FDA labels on DailyMed.${watchLines.length ? ` ${watchLines.join(' ')}` : ''}\n\n${changedLine}${changed.length && !shown.length ? 'No other number was found.' : describe(shown, { unread: record.unread, hidden: record.hidden })}`;
  }

  // "What is out of date in this space?" (review): every number on the
  // pages in one space that this person can open and that does not match the
  // label, worst first, from Perse's last check of each page. Reads only.
  async function rovoSpaceFindings(payload) {
    const key = String(payload?.spaceKey ?? payload?.context?.confluence?.spaceKey ?? '').trim();
    if (!/^[A-Za-z0-9~_-]{1,255}$/.test(key)) return 'Tell me which space to list: its space key (for example MEDINFO).';
    const sp = await asUser(`/wiki/api/v2/spaces?keys=${enc(key)}&limit=1`);
    const space = sp.ok ? ((await sp.json()).results ?? [])[0] : null;
    if (!space) return `I cannot find a space with the key "${key}" that you can open, so I cannot list its pages.`;
    const listed = await store.list('page:');
    const inSpace = listed.map((r) => r.value).filter((p) => String(p.spaceId ?? '') === String(space.id));
    const open = await visible(inSpace.map((p) => p.pageId));
    const pages = inSpace.filter((p) => open.has(p.pageId));
    // Checks still running in this space: a page just added (sample, publish) or a
    // "Check every page" run. Until they end, "none is wrong" would be a false
    // all-clear (critical judge 14: the button is shown before the checks finish).
    const waiting = await stillChecking(space.id, inSpace);
    const later = waiting ? `${waiting} page${waiting === 1 ? ' is' : 's are'} still being checked; ask again in a minute.` : '';
    if (!pages.length) return waiting ? `Perse is still checking pages in ${key}: ${later}` : `Perse has not checked any page in ${key} that you can open yet. Pages are checked when they are created or edited.`;
    const RANK = { risk: 0, waste: 1, wrong: 2, hand: 3 };
    const rows = [];
    for (const p of pages) {
      const dismissed = new Set(p.dismissed ?? []);
      for (const f of p.findings ?? []) {
        const st = stateOf(f);
        if (dismissed.has(f.id) || f.fixed || !(st in RANK)) continue;
        rows.push({ st, line: `"${p.title ?? p.pageId}" (page ${p.pageId}): ${productName(f, 'a product not named')}, ${badge(f).label}. ${headline(f)}` });
      }
    }
    const right = pages.reduce((n, p) => n + (p.findings ?? []).filter((f) => stateOf(f) === 'right').length, 0);
    const head = `${listed.truncated ? `${cutNote(listed.length)} ` : ''}In ${key}, Perse has checked ${pages.length} page${pages.length === 1 ? '' : 's'} you can open: ${right} number${right === 1 ? ' matches' : 's match'} the label`;
    const watched = await watchRechecks(pages);
    if (!rows.length) return waiting ? `${head}, and none of those is wrong so far. ${later}${watched}` : `${head}, and none is wrong or waiting for a person.${watched}`;
    rows.sort((a, b) => RANK[a.st] - RANK[b.st]);
    const shown = rows.slice(0, SPACE_ROWS_MAX);
    const more = rows.length > shown.length ? `\n\n${rows.length - shown.length} more; the Perse page (Apps, Perse) lists them all.` : '';
    return `${head}; ${rows.length} ${rows.length === 1 ? 'needs' : 'need'} attention, worst first:\n\n${shown.map((r, i) => `${i + 1}. ${r.line}`).join('\n')}${more}${later ? `\n\n${later}` : ''}\n\nTo fix one, open the page and click Perse under its title, or ask me to prepare the changes for that page.${watched}`;
  }

  // How many pages in this space Perse is still checking: queued single pages (one
  // list read, then one page lookup for their spaces) and a "Check every page" run
  // that started less than 15 minutes ago (its pages not yet re-checked since).
  async function stillChecking(spaceId, inSpace) {
    const since = now() - PROGRESS_QUIET_MS;
    const fresh = (await store.list('progress:')).filter((r) => Date.parse(r.value?.at) >= since).map((r) => r.key.slice('progress:'.length));
    let n = 0;
    if (fresh.length) {
      const res = await asUser(`/wiki/api/v2/pages?id=${fresh.slice(0, 250).map(enc).join(',')}&limit=250`);
      if (res.ok) n = ((await res.json()).results ?? []).filter((p) => String(p.spaceId ?? '') === String(spaceId)).length;
    }
    const run = await store.get(`spacecheck:${spaceId}`);
    if (run?.at && Date.parse(run.at) >= since) {
      const done = inSpace.filter((p) => p.checkedAt && p.checkedAt >= run.at).length;
      n = Math.max(n, Math.max(0, (run.pages ?? 0) - done));
    }
    return n;
  }

  // Pages in this list whose last check was the daily label watch's, not a person's:
  // one list read of reopen: records, the last 30 days, at most 10 lines.
  async function watchRechecks(pages) {
    const byId = new Map(pages.map((p) => [String(p.pageId), p]));
    const since = now() - WATCH_LINES_DAYS * DAY_MS;
    const lines = (await store.list('reopen:'))
      .map((r) => ({ page: byId.get(r.key.slice('reopen:'.length)), entry: r.value }))
      .filter(({ page, entry }) => page && entry?.at && Date.parse(entry.at) >= since)
      .sort((a, b) => b.entry.at.localeCompare(a.entry.at))
      .map(({ page, entry }) => { const l = reopenLine(entry, page); return l ? `- "${page.title ?? page.pageId}" (page ${page.pageId}): ${l}` : null; })
      .filter(Boolean);
    if (!lines.length) return '';
    const shown = lines.slice(0, WATCH_LINES_MAX);
    return `\n\nChecked again after a label change, with no one opening the page:\n${shown.join('\n')}${lines.length > shown.length ? `\n${lines.length - shown.length} more on the Perse page (Apps, Perse), Label changes tab.` : ''}`;
  }

  // Rovo's confirm card shows an action's inputs, so the agent passes the page title and
  // the change, copied from the prepare reply; Perse refuses if they differ from what it will do.
  const daysIn = (raw) => { const d = findDurations(String(raw ?? '')).at(-1); return d ? d.days : Number((String(raw ?? '').match(/\d+/g) ?? []).at(-1)); };
  const pairOf = (f) => `${daysIn(f.raw)}>${f.labelDays}`;
  const CARD_QUOTES = 2; // with more changes than this, the card lists them without their sentences
  function changeLine(findings) {
    const groups = new Map();
    for (const f of findings) {
      const key = `${f.product?.name}|${pairOf(f)}`;
      const g = groups.get(key) ?? { f, n: 0 };
      g.n += 1; groups.set(key, g);
    }
    const said = (f) => { const x = String(f.excerpt ?? '').replace(/["\u201c\u201d]/g, '').trim(); return x && groups.size <= CARD_QUOTES ? `, in: "${x.length > 110 ? `${x.slice(0, 110).replace(/\s\S*$/, '')}...` : x}"` : ''; };
    return [...groups.values()].map(({ f, n }) => `${f.product?.name ? `${f.product.name}: ` : ''}${f.raw} -> ${showDays(f.labelDays)} in ${n} ${n === 1 ? 'place' : 'places'}${f.label?.version != null ? `, per FDA label version ${f.label.version} (current${f.since?.firstWrong?.version != null && f.since.firstWrong.version !== f.label.version ? `; changed in version ${f.since.firstWrong.version}` : ''})` : ''}${said(f)}`).join('; ');
  }
  // "Prolia: 14 days -> 30 days": the last time before each arrow, the first number after it.
  const arrows = (text) => String(text ?? '').replace(/\*+/g, '').replace(/→|=>|–>/g, '->').replace(/\b(\d+\s*(?:days?|weeks?|hours?|months?))\s+(?:to|with)\s+(?=\d+\s*(?:days?|weeks?|hours?|months?)\b)/gi, '$1 -> ');
  const pairsOf = (text) => { const xs = arrows(text).split('->'); return xs.slice(1).map((x, i) => `${daysIn(xs[i].slice(-40))}>${(x.match(/\d+/) ?? [])[0]}`); };
  const sameSet = (a, b) => { const x = new Set(a); const y = new Set(b); return x.size === y.size && [...x].every((k) => y.has(k)); };
  const plainTitle = (t) => String(t ?? '').toLowerCase().replace(/["'\u201c\u201d]/g, '').replace(/\s+/g, ' ').trim();
  // "ENBREL: 14 days -> 30 days in 2 places": a medicine or a count on the card must be the prepared one.
  // Rovo words the line its own way ("Storage time: 30 days -> 20 days", "rozanolixizumab-noli from 30 days"), so
  // only a name Perse knows, and that means another medicine, is refused. The quoted page sentence is not read.
  const beforeNumbers = (said) => arrows(said).replace(/["\u201c][^"\u201d]*["\u201d]?/g, ' ').split(';').map((part) => part.split(/\d/)[0]);
  const sameNames = (said, chosen, cat) => {
    const named = beforeNumbers(said).flatMap((x) => findProducts(cat, x));
    const means = (p, f) => p.setId === f.product?.setId || (p.candidates ?? []).some((c) => c.setId === f.product?.setId);
    return named.every((p) => chosen.some((f) => means(p, f)));
  };
  const samePlaces = (said, chosen) => { const ns = [...arrows(said).matchAll(/\bin\s+(\d+|one)\s+places?\b/gi)].map((m) => (/one/i.test(m[1]) ? 1 : Number(m[1]))); return !ns.length || ns.reduce((a, b) => a + b, 0) === chosen.length; };
  async function cardMismatch(payload, record, chosen) {
    const said = String(payload?.change ?? '').trim();
    // The card is what the person confirms: with no change on it, nothing is changed (judge 40).
    if (!said) return `Nothing was changed: the confirm card did not show the change. The prepared change is "${changeLine(chosen)}". Ask me to apply it again with that change on the card.`;
    if (!sameSet(pairsOf(said), chosen.map(pairOf)) || !sameNames(said, chosen, await catalog()) || !samePlaces(said, chosen)) return `Nothing was changed: the confirm card said "${said}", but the prepared change is "${changeLine(chosen)}". Ask me to prepare the fix again.`;
    const title = String(payload?.pageTitle ?? '').trim();
    if (title && record.title && plainTitle(title) !== plainTitle(record.title)) return `Nothing was changed: the confirm card named the page "${title}", but page ${record.pageId} is "${record.title}". Ask me to prepare the fix again.`;
    return null;
  }

  // "Fix this page" from Rovo or an outside agent: prepare the change, never make it.
  // The person applies it in the byline, where the fix gate checks it again and saves as them.
  async function rovoPrepareFix(payload) {
    const record = await pageForAgent(payload);
    if (typeof record === 'string') return record;
    const dismissed = new Set(record.dismissed ?? []);
    const wrong = record.findings.filter((f) => !dismissed.has(f.id) && FIXABLE.includes(f.verdict) && f.direction && !f.fixed);
    if (!wrong.length) return 'Perse found no number on this page to change to the label\'s number. Nothing was changed.';
    const name = (f) => f.product?.name ?? 'an unidentified product';
    const version = (f) => (f.label?.version != null ? `label version ${f.label.version}${f.labelDate ? ` (${f.labelDate})` : ''}` : 'the current label');
    const lines = wrong.map((f, i) => {
      const where = f.excerpt ? ` In: "${f.excerpt}"` : '';
      if (f.fixBlocked) return `${i + 1}. "${f.raw}" for ${name(f)}: ${f.fixBlocked.replace(/^C/, 'c')}${where}`;
      if (!Number.isInteger(f.labelDays)) return `${i + 1}. "${f.raw}" for ${name(f)}: change it by hand. The label gives no single number of days to put here.${where}`;
      return `${i + 1}. "${f.raw}" for ${name(f)} -> ${showDays(f.labelDays)}, per ${version(f)}.${f.quotes?.[0] ? ` Label: "${f.quotes[0]}"` : ''}${where} (Perse id ${f.id})`;
    });
    const ready = wrong.filter((f) => !f.fixBlocked && Number.isInteger(f.labelDays)).length;
    const how = ready
      ? 'To apply them, ask the Perse agent in Rovo chat to apply them: it changes them as you, after you confirm. Or open the page, click Perse under its title, press "Use the label\'s ... days" on that row, then "Change it". Either way Perse checks the changed sentence against the label again first and saves the page as you, with the label version in the page history.'
      : 'Perse cannot change any of these for you; change them by hand.';
    if (record.olderChecker) return 'This page was last checked by an older version of Perse. It is being checked again now; ask again in a minute for the changes to make.';
    const readyOnes = wrong.filter((f) => !f.fixBlocked && Number.isInteger(f.labelDays));
    const card = readyOnes.length ? `\n\nPage: ${record.title ?? record.pageId}\nChange: ${changeLine(readyOnes)}\nTo apply in Rovo chat, call apply-storage-fix with this page id, and pageTitle and change copied word for word from the two lines above, so the confirm card shows them. An agent without that action (any agent outside Atlassian) cannot change the page: give the person the steps above.` : '';
    // "Copied from the Prolia Prescribing Information, revised 03/2024" stays on the page after the fix (review 23).
    const cites = [...new Set(readyOnes.map((f) => f.citedSaid).filter(Boolean))];
    const citeNote = cites.length ? `\n\nThe page also says it follows the ${cites.join(' and ')} label. The fix does not change that line; update it by hand.` : '';
    return `Prepared from Perse's check of ${new Date(record.checkedAt).toISOString().slice(0, 16)} UTC. Nothing was changed.\n\n${lines.join('\n')}\n\n${how}${citeNote}${card}`;
  }

  // "Apply them" from Rovo chat, after Rovo's confirm (an UPDATE action): each
  // prepared number is changed as the person, through the same gate as the byline.
  async function rovoApplyFix(payload, accountId = null) {
    const record = await pageForAgent(payload);
    if (typeof record === 'string') return record;
    if (record.olderChecker) return 'This page was last checked by an older version of Perse. It is being checked again now; nothing was changed. Ask again in a minute.';
    const dismissed = new Set(record.dismissed ?? []);
    const ready = record.findings.filter((f) => !dismissed.has(f.id) && FIXABLE.includes(f.verdict) && f.direction && !f.fixed && !f.fixBlocked && Number.isInteger(f.labelDays));
    const asked = String(payload?.findingIds ?? '').split(/[\s,;]+/).map((x) => x.replace(/^id\s*/i, '').trim()).filter(Boolean);
    const chosen = asked.length ? ready.filter((f) => asked.includes(f.id)) : ready;
    const unknown = asked.filter((x) => !ready.some((f) => f.id === x));
    if (!chosen.length) return `Nothing was changed: ${asked.length ? `Perse has no change ready for ${asked.join(', ')} on this page` : 'Perse has no change ready on this page'}. Ask me to prepare the changes first.`;
    const mismatch = await cardMismatch(payload, record, chosen);
    if (mismatch) return mismatch;
    const done = [];
    const failed = [];
    const results = await applyFixes(record.pageId, chosen.map((f) => f.id), accountId);
    for (const { id, r } of results) {
      const f = chosen.find((x) => x.id === id);
      if (r.ok && !r.already) done.push(`- "${r.from}" -> "${r.to}" for ${r.product ?? 'the product'}, per label version ${r.labelVersion ?? 'today'}`);
      else if (r.ok) done.push(`- "${r.from}" was already changed to "${r.to}"`);
      else failed.push(`- "${f.raw}" for ${f.product?.name ?? 'the product'}: ${r.error}`);
    }
    const left = chosen.length - results.length;
    // Wrong numbers this action cannot change are still on the page: say so (review 31).
    const byHand = record.findings.filter((f) => !dismissed.has(f.id) && FIXABLE.includes(f.verdict) && !f.fixed && !ready.includes(f)).map((f) => `- "${f.raw}" for ${f.product?.name ?? 'an unidentified product'}${f.fixBlocked ? `: ${f.fixBlocked.replace(/^C/, 'c')}` : ''}`);
    // A number Perse could not place ("Discard the vial 30 days after removal", two medicines on the page) stays too (review 32).
    const ask = record.findings.filter((f) => !dismissed.has(f.id) && f.verdict === VERDICT.NEEDS_MANUAL && !f.fixed).map((f) => `- "${f.raw}"${f.excerpt ? `, in: "${f.excerpt.slice(0, 120)}"` : ''}`);
    return [done.length ? `Changed on "${record.title ?? record.pageId}", as you. Each change is its own page version, and its note names the FDA label version:\n${done.join('\n')}` : 'Nothing was changed.',
      failed.length ? `Not changed:\n${failed.join('\n')}` : '', left ? `${left} more were not changed in this turn; ask again to apply them.` : '',
      byHand.length ? `Still wrong on this page; change by hand:\n${byHand.join('\n')}` : '',
      ask.length ? `Not settled, and still on this page; a person must check:\n${ask.slice(0, STILL_ASKED).join('\n')}${ask.length > STILL_ASKED ? `\n- and ${ask.length - STILL_ASKED} more, in the popup` : ''}` : '',
      unknown.length ? `No change was ready for: ${unknown.join(', ')}.` : '', done.length ? 'Perse is checking the page again now.' : ''].filter(Boolean).join('\n\n');
  }

  // "Make a storage chart" from Rovo chat. Rovo asks the person to confirm
  // before a CREATE action runs; the page is written as that person.
  async function rovoWriteChart(payload) {
    const cat = await catalog();
    const asked = String(payload?.products ?? '').split(/[,;\n]| and /i).map((x) => x.trim()).filter(Boolean);
    const products = [];
    const unknown = [];
    for (const a of asked) {
      const e = productNamed(cat, a);
      if (!e) unknown.push(a);
      else if (!products.some((p) => p.setId === e.setId)) products.push({ setId: e.setId, name: e.names[0] });
    }
    if (!products.length) return `Perse does not know ${unknown.length ? unknown.map((u) => `"${u}"`).join(', ') : 'those products'}. Name products such as Enbrel, Lantus or Ozempic.`;
    if (products.length > ROVO_CHART_MAX) return `Name at most ${ROVO_CHART_MAX} products at a time in chat; the overview page can write up to ${MAX_CHART_PRODUCTS}.`;
    const key = String(payload?.spaceKey ?? payload?.context?.confluence?.spaceKey ?? '').trim();
    if (!/^[A-Za-z0-9~_-]{1,255}$/.test(key)) return 'Tell me which space: its space key (for example MEDINFO).';
    const sp = await asUser(`/wiki/api/v2/spaces?keys=${enc(key)}&limit=1`);
    const space = sp.ok ? ((await sp.json()).results ?? [])[0] : null;
    if (!space) return `I cannot find a space with the key "${key}" that you can open.`;
    const out = await writeChart(products, { catalog: cat, labels: labels(), at: iso() });
    if (!out.rows.length && !out.left.length) return `DailyMed did not answer for ${out.failed.join(', ')}. Try again in a minute.`;
    const title = `${CHART_TITLE} ${iso().slice(0, 16).replace('T', ' ')}`;
    const res = await asUser('/wiki/api/v2/pages', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ spaceId: String(space.id), status: 'current', title, body: { representation: 'storage', value: out.body } }) });
    log(`rovo chart page in space ${space.id}: ${res.status} (${out.rows.length} rows, ${out.left.length} see the label)`);
    if (!res.ok) return `Confluence returned ${res.status}. You may not be able to add pages in that space.`;
    const p = await res.json();
    await enqueue({ kind: 'check-page', pageId: String(p.id), reason: 'chart written by Perse' });
    const link = p._links?.webui ? `${p._links.base ?? ''}${p._links.webui}` : `page ${p.id}`;
    const lines = out.rows.map((r) => `- ${r.product}${r.form ? `, ${r.form}` : ''}, ${r.condition}: ${showDays(r.days)} (label version ${r.version}): "${r.quote}"`);
    return [`Wrote "${title}" in ${space.name}: ${link}`, `${out.rows.length} rows from the current FDA labels, each checked by Perse before writing.`, ...lines,
      out.left.length ? `${out.left.length} label lines could not be written as a number; they are listed on the page under "See the label".` : '',
      unknown.length ? `Not known to Perse: ${unknown.join(', ')}.` : '', out.failed.length ? `DailyMed did not answer for: ${out.failed.join(', ')}.` : ''].filter(Boolean).join('\n');
  }

  // Everything a person reads passes the generic-name setting on the way out.
  const out = (fn) => async (...a) => shown(await fn(...a));
  for (const k of Object.keys(ui)) ui[k] = out(ui[k]);
  return { ui, afterCheck, rovoCheckText: out(rovoCheckText), rovoAnswerQuestion: out(rovoAnswerQuestion), rovoPageFindings: out(rovoPageFindings), rovoSpaceFindings: out(rovoSpaceFindings), rovoPrepareFix: out(rovoPrepareFix), rovoApplyFix: out(rovoApplyFix), rovoWriteChart: out(rovoWriteChart), visible, adminOnly, isSiteAdmin };
}
