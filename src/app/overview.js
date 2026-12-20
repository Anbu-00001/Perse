// The site overview, limited to the pages the viewing person can open.

import { VERDICT } from '../history/timeline.js';
import { WORST_FIRST, stateOf, labelChanges } from '../frontend/summary.js';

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
  const open = rows.filter((r) => OPEN.includes(r.verdict) || r.resolved?.outcome === 'wrong')
    // What can hurt a patient comes first (review 28: two risks sat among the waste rows).
    .sort((a, b) => WORST_FIRST.indexOf(stateOf(a)) - WORST_FIRST.indexOf(stateOf(b)));
  return {
    pages: pages.length,
    numbers: rows.filter((r) => r.verdict !== 'dismissed').length,
    open,
    // Numbers that name no product Perse knows are counted, not listed: each
    // page's byline lists its own under one line.
    manual: rows.filter((r) => r.verdict === VERDICT.NEEDS_MANUAL && !r.resolved && r.code !== 'PRODUCT_UNKNOWN'),
    unnamed: rows.filter((r) => r.verdict === VERDICT.NEEDS_MANUAL && !r.resolved && r.code === 'PRODUCT_UNKNOWN').length,
    checkedByHand: rows.filter((r) => r.resolved).length,
    // Every "not a drug number" mark, with who and why, so a silenced flag can be reviewed.
    dismissed: pages.flatMap((p) => (p.dismissed ?? []).map((id) => {
      const f = (p.findings ?? []).find((x) => x.id === id);
      const d = p.dismissals?.[id] ?? {};
      return { pageId: p.pageId, pageTitle: p.title, id, raw: f?.raw ?? null, product: f?.product ?? null, by: d.by ?? null, at: d.at ?? null, reason: d.reason ?? null };
    })),
    current: rows.filter((r) => r.verdict === VERDICT.CURRENT).length,
    beyond: rows.filter((r) => r.verdict === VERDICT.BEYOND_LABEL).length,
    // The same four states the byline shows, so the two screens agree.
    waste: open.filter((r) => stateOf(r) === 'waste').length,
    risk: open.filter((r) => stateOf(r) === 'risk').length,
    other: open.filter((r) => !['waste', 'risk'].includes(stateOf(r))).length,
    // The label changes behind the out-of-date numbers, for the Label changes tab.
    changes: labelChanges(open),
  };
}
