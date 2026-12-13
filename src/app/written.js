// When was a number written? Find the first page version that holds the same
// finding (same product, number and the words just before it), by bisecting
// the page's version list. Then set that date against the label's history:
// right when written and wrong since the label changed, or already out of
// date when someone wrote it (copied from an older source).

import { findClaims } from '../page/claims.js';
import { findingId } from './ids.js';

export const MAX_PAGE_READS = 8;
const DAY = 24 * 60 * 60 * 1000;

/** Finding ids in one page body (repeats numbered the same way checkPage numbers them). */
function idsIn(title, body, catalog) {
  const seen = new Map();
  const out = new Set();
  for (const c of findClaims({ title, body }, catalog)) {
    const b = findingId(c);
    const n = (seen.get(b) ?? 0) + 1;
    seen.set(b, n);
    out.add(n > 1 ? `${b}-${n}` : b);
  }
  return out;
}

/**
 * @param {string[]} ids   finding ids to date
 * @param {{versions:{number:number, createdAt:string}[], bodyAt:(n:number)=>Promise<string>, title:string, catalog:object}} page
 * @returns {Promise<Map<string, {pageVersion:number, at:string, exact:boolean}>>}
 */
export async function whenWritten(ids, { versions, bodyAt, title, catalog }) {
  const out = new Map();
  const list = [...versions].sort((a, b) => a.number - b.number);
  if (!list.length || !ids.length) return out;
  const cache = new Map();
  let reads = 0;
  const holds = async (i) => {
    if (!cache.has(i)) {
      if (reads >= MAX_PAGE_READS) return undefined;
      reads += 1;
      cache.set(i, idsIn(title, await bodyAt(list[i].number), catalog));
    }
    return cache.get(i);
  };
  for (const id of ids) {
    // The newest version holds it (that is where it was found). Bisect for
    // the first version that holds it, assuming it stayed once written.
    const first = await holds(0);
    if (first?.has(id)) { out.set(id, { pageVersion: list[0].number, at: list[0].createdAt, exact: true }); continue; }
    let lo = 0, hi = list.length - 1, exact = true;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      const h = await holds(mid);
      if (h === undefined) { exact = false; break; }
      if (h.has(id)) hi = mid; else lo = mid;
    }
    out.set(id, { pageVersion: list[hi].number, at: list[hi].createdAt, exact });
  }
  return out;
}

/** How a written date relates to the label change behind a finding. */
export function writtenStory(finding, written, now = Date.now()) {
  if (!written) return null;
  const w = Date.parse(written.at);
  const changed = finding.since?.firstWrong?.date ? Date.parse(finding.since.firstWrong.date) : NaN;
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  const by = written.exact ? '' : 'by ';
  if (Number.isFinite(changed) && Number.isFinite(w)) {
    if (w >= changed) {
      // A page that names the older label it copied (the sample's call guide, "revised 03/2024")
      // was faithful to its source; say that rather than only "out of date the day it was written".
      if (finding.cited?.fits === 'all') {
        return { ...written, relation: 'after_change', daysWrong: Math.floor((now - w) / DAY), message: `Written ${by}${day(w)} (page version ${written.pageVersion}) from the ${finding.cited.said} label it cites; that label had already been replaced on ${day(changed)}, so the page was out of date from the start.` };
      }
      return { ...written, relation: 'after_change', daysWrong: Math.floor((now - w) / DAY), message: `Written ${by}${day(w)} (page version ${written.pageVersion}), after the label had already changed on ${day(changed)}: it was out of date the day it was written.` };
    }
    return { ...written, relation: 'before_change', daysWrong: Math.floor((now - changed) / DAY), message: `Right when written ${by}${day(w)} (page version ${written.pageVersion}); wrong since the label changed on ${day(changed)}: ${Math.floor((now - changed) / DAY)} days.` };
  }
  if (!Number.isFinite(w)) return null;
  return { ...written, relation: 'unknown', daysWrong: Math.floor((now - w) / DAY), message: `On the page since ${by}${day(w)} (page version ${written.pageVersion}).` };
}
