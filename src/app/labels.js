// Labels inside the app: the current version of each label, and older
// versions read only when a number on a page does not match today's label.
// Parsed labels are cached in storage; the raw XML never is.

import { parseSpl } from '../resolver/spl.js';
import { resolveClaim, STATUS } from '../resolver/resolve.js';
import { traceClaim } from '../history/timeline.js';
import { currentLabelXml, versionHistory, archivedVersionXml } from '../dailymed/client.js';

const DAY = 24 * 60 * 60 * 1000;
// The most older versions read for one number. A bisection needs about
// log2(listed) + 1 reads, so 12 covers any history DailyMed lists.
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
      rec = xml ? { version: v, label: slim(parseSpl(xml)), publishedDate } : { missing: true };
      await store.set(key, rec);
    }
    memo.set(key, rec);
    return rec;
  }

  /**
   * Verdict for one number, with history only when today's label disagrees.
   * If the oldest listed version matches, bisect between it and today's label:
   * every version read that matched is older than every version read that did
   * not, so the last match and the next version read form a true window.
   * Otherwise read back from the newest version, one by one, up to the cap.
   */
  async function verdict(claim, setId) {
    const cur = await current(setId);
    const toVersion = (r) => ({ version: r.version ?? r.label.version, effectiveDate: r.label.effectiveDate, publishedDate: r.publishedDate ?? undefined, label: r.label });
    const today = resolveClaim(claim, cur.label);
    const formGone = ['FORM_NOT_IN_LABEL', 'NO_LINE'].includes(today.code);
    if (today.status === STATUS.CURRENT || (today.status === STATUS.NEEDS_MANUAL && !formGone)) {
      return { ...traceClaim(claim, [toVersion(cur)]), versionsRead: 1 };
    }
    const held = [toVersion(cur)];
    const listed = (await history(setId)).versions.filter((v) => v.version < cur.label.version).sort((a, b) => a.version - b.version);
    let tries = 0;
    const tried = new Map(); // index -> true (matched) | false (did not) | null (not kept by DailyMed)
    const probe = async (i) => {
      if (tried.has(i)) return tried.get(i);
      if (tries >= MAX_VERSIONS_BACK) return undefined;
      tries += 1;
      const rec = await version(setId, listed[i].version, listed[i].publishedDate);
      let hit = null;
      if (!rec.missing) {
        held.push(toVersion(rec));
        hit = resolveClaim(claim, rec.label).status === STATUS.CURRENT;
      }
      tried.set(i, hit);
      return hit;
    };

    // The oldest version DailyMed still keeps (skipping up to 3 it does not).
    let lo = -1;
    for (let i = 0; i < Math.min(3, listed.length); i += 1) {
      const hit = await probe(i);
      if (hit === null) continue;
      if (hit) lo = i;
      break;
    }

    if (lo >= 0) {
      let hi = listed.length; // today's label, which does not match
      while (hi - lo > 1 && tries < MAX_VERSIONS_BACK) {
        const mid = (lo + hi) >> 1;
        // nearest index to mid between lo and hi that DailyMed keeps
        let pick = -1;
        for (let d = 0; d < hi - lo && pick < 0; d += 1) {
          for (const j of [mid + d, mid - d]) {
            if (j > lo && j < hi && tried.get(j) !== null) { pick = j; break; }
          }
        }
        if (pick < 0) break;
        const hit = await probe(pick);
        if (hit === undefined) break;
        if (hit === null) continue;
        if (hit) lo = pick; else hi = pick;
      }
    } else {
      for (let i = listed.length - 1; i >= 0; i -= 1) {
        const hit = await probe(i);
        if (hit === undefined || hit) break;
      }
    }
    return { ...traceClaim(claim, held), versionsRead: held.length, versionsTried: tries + 1 };
  }

  return { current, history, version, verdict };
}
