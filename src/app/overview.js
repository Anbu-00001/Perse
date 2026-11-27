// The site overview, limited to the pages the viewing person can open.

import { VERDICT } from '../history/timeline.js';

const OPEN = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL];
const BATCH = 200;

/**
 * The ids among `ids` that the person can open. `listVisible(batch)` asks
 * Confluence as that person and returns the ids it answered with. A failed
 * batch counts as "cannot see": the filter fails closed.
 */
export async function visibleTo(ids, listVisible) {
  const ok = new Set();
  const uniq = [...new Set(ids.map(String))];
  for (let i = 0; i < uniq.length; i += BATCH) {
    let seen = [];
    try { seen = (await listVisible(uniq.slice(i, i + BATCH))) ?? []; } catch { seen = []; }
    const asked = new Set(uniq.slice(i, i + BATCH));
    for (const id of seen) if (asked.has(String(id))) ok.add(String(id));
  }
  return ok;
}

/** Counts and rows for the pages in `canSee` only. */
export function overviewOf(records, canSee) {
  const pages = records.filter((p) => canSee.has(String(p.pageId)));
  const rows = [];
  for (const p of pages) for (const f of p.findings ?? []) rows.push({ pageId: p.pageId, pageTitle: p.title, checkedAt: p.checkedAt, ...f });
  const open = rows.filter((r) => OPEN.includes(r.verdict) || r.resolved?.outcome === 'wrong');
  return {
    pages: pages.length,
    numbers: rows.filter((r) => r.verdict !== 'dismissed').length,
    open,
    manual: rows.filter((r) => r.verdict === VERDICT.NEEDS_MANUAL && !r.resolved),
    checkedByHand: rows.filter((r) => r.resolved).length,
    current: rows.filter((r) => r.verdict === VERDICT.CURRENT).length,
    waste: open.filter((r) => r.direction === 'stricter_than_label').length,
    risk: open.filter((r) => r.direction === 'looser_than_label').length,
  };
}
