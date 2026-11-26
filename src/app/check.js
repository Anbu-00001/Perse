// Checking one page: read it, find its storage numbers, give each a verdict,
// and store the result for the byline and the overview.

import { findClaims } from '../page/claims.js';
import { VERDICT } from '../history/timeline.js';

const excerpt = (text, at, width = 140) => {
  const start = Math.max(0, at - width / 2);
  return (start > 0 ? '…' : '') + text.slice(start, start + width).trim() + (start + width < text.length ? '…' : '');
};

export const findingId = (c) => `${c.index}-${c.at}-${c.days}`;

/**
 * @param {{pageId:string, title:string, spaceId?:string, version?:number, body:string}} page
 * @param {{catalog:object, labels:ReturnType<import('./labels.js').labelService>, store:object, now?:()=>number}} deps
 */
export async function checkPage(page, { catalog, labels, store, now = () => Date.now() }) {
  const claims = findClaims({ title: page.title, body: page.body }, catalog);
  const previous = (await store.get(`page:${page.pageId}`)) ?? null;
  const dismissed = new Set(previous?.dismissed ?? []);
  const findings = [];
  const products = new Set();
  for (const c of claims) {
    const id = findingId(c);
    const base = { id, raw: c.raw, days: c.days, excerpt: excerpt(c.text, c.at), heading: c.heading, product: c.product, productFrom: c.productFrom };
    if (dismissed.has(id)) { findings.push({ ...base, verdict: 'dismissed', message: 'Marked "not a drug number" by a person.' }); continue; }
    if (!c.product) {
      findings.push({ ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'PRODUCT_UNKNOWN', message: 'Perse could not tell which product this number is about.' });
      continue;
    }
    products.add(c.product.setId);
    try {
      const t = await labels.verdict(c, c.product.setId);
      findings.push({
        ...base,
        verdict: t.verdict,
        code: t.current?.code ?? null,
        message: t.message,
        direction: t.direction ?? null,
        labelDays: t.labelDays ?? null,
        since: t.since ?? null,
        label: t.current?.label ?? null,
        quotes: (t.current?.forms ?? []).flatMap((f) => f.lines.map((l) => l.quote)).slice(0, 4),
        otherLine: t.otherLine?.quote ?? t.current?.otherLine?.quote ?? null,
        versionsRead: t.versionsRead,
        temperature: t.temperature ?? null,
      });
    } catch (e) {
      findings.push({ ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'LABEL_UNAVAILABLE', message: `The label could not be read just now (${String(e.message).slice(0, 120)}). Perse will try again.` });
    }
  }
  const counts = {};
  for (const f of findings) counts[f.verdict] = (counts[f.verdict] ?? 0) + 1;
  const record = {
    pageId: page.pageId,
    title: page.title,
    spaceId: page.spaceId ?? null,
    pageVersion: page.version ?? null,
    checkedAt: new Date(now()).toISOString(),
    findings,
    counts,
    dismissed: [...dismissed],
    products: [...products],
  };
  await store.set(`page:${page.pageId}`, record);
  // Which pages use which label: the daily watch reopens only these.
  for (const setId of products) await store.set(`use:${setId}:${page.pageId}`, { pageId: page.pageId, at: record.checkedAt });
  for (const setId of previous?.products ?? []) if (!products.has(setId)) await store.delete(`use:${setId}:${page.pageId}`);
  return record;
}

/** One-line summary for the byline under the page title. */
export function bylineTitle(record) {
  if (!record) return 'Perse: not checked yet';
  const c = record.counts ?? {};
  const wrong = (c[VERDICT.STALE] ?? 0) + (c[VERDICT.NOT_IN_LABEL] ?? 0) + (c[VERDICT.RIGHT_FOR_ANOTHER_LINE] ?? 0) + (c[VERDICT.WARMER_THAN_LABEL] ?? 0);
  const manual = c[VERDICT.NEEDS_MANUAL] ?? 0;
  const total = record.findings.filter((f) => f.verdict !== 'dismissed').length;
  if (!total) return 'Perse: no storage numbers';
  const parts = [];
  if (wrong) parts.push(`${wrong} out of date`);
  if (manual) parts.push(`${manual} to check by hand`);
  if (!parts.length) parts.push(`${total} current`);
  return `Perse: ${parts.join(', ')}`;
}
