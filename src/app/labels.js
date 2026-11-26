// Labels inside the app: the current version of each label, and older
// versions read only when a number on a page does not match today's label.
// Parsed labels are cached in storage; the raw XML never is.

import { parseSpl } from '../resolver/spl.js';
import { resolveClaim, STATUS } from '../resolver/resolve.js';
import { traceClaim } from '../history/timeline.js';
import { currentLabelXml, versionHistory, archivedVersionXml } from '../dailymed/client.js';

const DAY = 24 * 60 * 60 * 1000;
// How many older versions to read back when looking for the version a number matched.
export const MAX_VERSIONS_BACK = 12;

const slim = (label) => ({
  setId: label.setId,
  version: label.version,
  effectiveDate: label.effectiveDate,
  title: label.title,
  nameText: label.nameText,
  lines: label.lines,
  inventory: label.inventory,
});

/**
 * @param {{store: {get:Function, set:Function}, fetch: Function, now?: () => number}} deps
 */
export function labelService({ store, fetch, now = () => Date.now() }) {
  const memo = new Map(); // per invocation

  async function history(setId) {
    const key = `hist:${setId}`;
    if (memo.has(key)) return memo.get(key);
    let h = await store.get(key);
    if (!h || now() - h.checkedAt > DAY) {
      h = { checkedAt: now(), versions: await versionHistory(fetch, setId) };
      await store.set(key, h);
    }
    memo.set(key, h);
    return h;
  }

  /** The current label, refreshed at most daily (the watch refreshes it when DailyMed lists a newer version). */
  async function current(setId, { refresh = false } = {}) {
    const key = `label:${setId}`;
    if (!refresh && memo.has(key)) return memo.get(key);
    let rec = await store.get(key);
    if (refresh || !rec || now() - rec.checkedAt > DAY) {
      const label = slim(parseSpl(await currentLabelXml(fetch, setId)));
      const listed = (await history(setId)).versions.find((v) => v.version === label.version);
      rec = { checkedAt: now(), publishedDate: listed?.publishedDate ?? null, label };
      await store.set(key, rec);
      await store.set(`ver:${setId}:${label.version}`, { label, publishedDate: rec.publishedDate });
    }
    memo.set(key, rec);
    return rec;
  }

  /** One older version: parsed and cached, or {missing:true} when DailyMed does not keep it. */
  async function version(setId, v, publishedDate) {
    const key = `ver:${setId}:${v}`;
    if (memo.has(key)) return memo.get(key);
    let rec = await store.get(key);
    if (!rec) {
      const xml = await archivedVersionXml(fetch, setId, v);
      rec = xml ? { label: slim(parseSpl(xml)), publishedDate } : { missing: true };
      await store.set(key, rec);
    }
    memo.set(key, rec);
    return rec;
  }

  /**
   * Verdict for one number, with history only when today's label disagrees.
   * Walks back from the newest version until the number matches or the cap is hit.
   */
  async function verdict(claim, setId) {
    const cur = await current(setId);
    const toVersion = (r) => ({ version: r.label.version, effectiveDate: r.label.effectiveDate, publishedDate: r.publishedDate ?? undefined, label: r.label });
    const now = resolveClaim(claim, cur.label);
    const formGone = ['FORM_NOT_IN_LABEL', 'NO_LINE'].includes(now.code);
    if (now.status === STATUS.CURRENT || (now.status === STATUS.NEEDS_MANUAL && !formGone)) {
      return { ...traceClaim(claim, [toVersion(cur)]), versionsRead: 1 };
    }
    const held = [toVersion(cur)];
    const listed = (await history(setId)).versions.filter((v) => v.version < cur.label.version).sort((a, b) => b.version - a.version);
    let read = 0;
    for (const v of listed) {
      if (read >= MAX_VERSIONS_BACK) break;
      const rec = await version(setId, v.version, v.publishedDate);
      read += 1;
      if (rec.missing) continue;
      held.push(toVersion(rec));
      if (resolveClaim(claim, rec.label).status === STATUS.CURRENT) break;
    }
    return { ...traceClaim(claim, held), versionsRead: held.length, versionsTried: read + 1 };
  }

  return { current, history, version, verdict };
}
