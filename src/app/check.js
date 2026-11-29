// Checking one page: read it, find its storage numbers, give each a verdict,
// and store the result for the byline and the overview.

import { findClaims } from '../page/claims.js';
import { VERDICT, versionStrip } from '../history/timeline.js';

const excerpt = (text, at, width = 140) => {
  const start = Math.max(0, at - width / 2);
  return (start > 0 ? '…' : '') + text.slice(start, start + width).trim() + (start + width < text.length ? '…' : '');
};

export { findingId } from './ids.js';
import { findingId } from './ids.js';
import { whenWritten, writtenStory } from './written.js';
import { RETRY_NOTE } from './retry.js';

export const MAX_STORED = 120;
// Bytes of findings per stored page record; Forge allows 240 KiB per value, and the rest of the record needs room.
export const FINDINGS_BUDGET = 190 * 1024;

/**
 * @param {{pageId:string, title:string, spaceId?:string, version?:number, body:string}} page
 * @param {{catalog:object, labels:ReturnType<import('./labels.js').labelService>, store:object, now?:()=>number}} deps
 */
export async function checkPage(page, { catalog, labels, store, now = () => Date.now(), pageHistory = null }) {
  const claims = findClaims({ title: page.title, body: page.body }, catalog);
  const previous = (await store.get(`page:${page.pageId}`)) ?? null;
  const dismissed = new Set(previous?.dismissed ?? []);
  const findings = [];
  const products = new Set();
  const seen = new Map();
  for (const c of claims) {
    // the same words twice on one page: number the repeats
    const base0 = findingId(c);
    const n = (seen.get(base0) ?? 0) + 1;
    seen.set(base0, n);
    const id = n > 1 ? `${base0}-${n}` : base0;
    const base = { id, raw: c.raw, days: c.days, excerpt: excerpt(c.text, c.at), heading: c.heading, product: c.product, productFrom: c.productFrom };
    if (dismissed.has(id)) {
      const who = previous?.dismissals?.[id];
      findings.push({ ...base, verdict: 'dismissed', dismissedBy: who?.by ?? null, dismissedAt: who?.at ?? null, dismissReason: who?.reason ?? null, message: `Marked "not a drug number" by a person${who?.at ? ` on ${who.at.slice(0, 10)}` : ''}${who?.reason ? `: "${who.reason}"` : ''}.` });
      continue;
    }
    if (!c.product) {
      findings.push({ ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'PRODUCT_UNKNOWN', message: 'Perse could not tell which product this number is about.' });
      continue;
    }
    if (!c.product.setId && c.product.candidates) {
      findings.push(await anyOf(c, base, labels, products));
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
        ...(versionStrip(t) ? { strip: versionStrip(t) } : {}),
        label: t.current?.label ?? null,
        quotes: (t.current?.forms ?? []).flatMap((f) => f.lines.map((l) => l.quote)).slice(0, 4),
        otherLine: t.otherLine?.quote ?? t.current?.otherLine?.quote ?? null,
        ...((t.otherLine ?? t.current?.otherLine)?.kind ? { otherKind: (t.otherLine ?? t.current?.otherLine).kind } : {}),
        versionsRead: t.versionsRead,
        ...(t.versionsFailed ? { versionsFailed: t.versionsFailed } : {}),
        ...(t.labelStale ? { labelStale: t.labelStale } : {}),
        temperature: t.temperature ?? null,
      });
    } catch (e) {
      findings.push({ ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'LABEL_UNAVAILABLE', message: `The label could not be read just now (${String(e.message).slice(0, 120)}). ${RETRY_NOTE}` });
    }
  }
  // When was each flagged number written? Kept from the last check when known;
  // otherwise read from the page's own history (at most a few versions).
  const FLAGGED = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL];
  const flagged = findings.filter((f) => FLAGGED.includes(f.verdict));
  const known = new Map((previous?.findings ?? []).filter((f) => f.written).map((f) => [f.id, f.written]));
  const toDate = flagged.filter((f) => !known.has(f.id)).map((f) => f.id);
  if (toDate.length && pageHistory) {
    try {
      const found = await whenWritten(toDate, { versions: await pageHistory.versions(), bodyAt: pageHistory.bodyAt, title: page.title, catalog });
      for (const [id, w] of found) known.set(id, { pageVersion: w.pageVersion, at: w.at, exact: w.exact });
    } catch { /* dating is a bonus: a failure leaves the finding undated */ }
  }
  for (const f of flagged) {
    const story = writtenStory(f, known.get(f.id), now());
    if (story) f.written = story;
  }

  // A person's hand check of a "check by hand" number holds while the label
  // it was made against is unchanged; a new label version reopens it.
  const resolutions = {};
  for (const f of findings) {
    const r = previous?.resolutions?.[f.id];
    if (f.verdict !== VERDICT.NEEDS_MANUAL || !r) continue;
    if (r.labelVersion === (f.label?.version ?? null)) { f.resolved = r; resolutions[f.id] = r; }
  }

  const counts = {};
  const countKey = (f) => (f.resolved ? (f.resolved.outcome === 'wrong' ? 'checked_wrong' : 'checked_right') : f.verdict);
  for (const f of findings) counts[countKey(f)] = (counts[countKey(f)] ?? 0) + 1;
  // Forge stores at most 240 KiB per key: keep every finding that needs
  // action, then current ones, up to MAX_STORED; the counts stay complete.
  const rank = (f) => (f.verdict === VERDICT.CURRENT || f.verdict === 'dismissed' ? 1 : 0);
  // A byte budget too (150 out-of-date rows with their quotes came to 345 KB):
  // past it, a finding keeps its verdict, numbers and versions but not the
  // label sentences, and the byline and comments say so instead of quoting.
  // Every row first as slim, then full rows back in rank order while they fit.
  const size = (x) => JSON.stringify(x).length;
  const kept = [];
  let used = 0;
  for (const f of [...findings].sort((a, b) => rank(a) - rank(b)).slice(0, MAX_STORED)) {
    const full = { ...f, message: f.message?.slice(0, 600), quotes: f.quotes?.slice(0, 2) };
    const slim = { ...full, quotes: [], otherLine: null, strip: undefined, slim: true, ...(f.since ? { since: { lastRight: { version: f.since.lastRight.version, date: f.since.lastRight.date }, firstWrong: { version: f.since.firstWrong.version, date: f.since.firstWrong.date }, unreadAfter: f.since.unreadAfter } } : {}) };
    if (used + size(slim) > FINDINGS_BUDGET) break;
    used += size(slim);
    kept.push({ full, slim });
  }
  for (const k of kept) {
    if (used - size(k.slim) + size(k.full) <= FINDINGS_BUDGET) { used += size(k.full) - size(k.slim); k.pick = k.full; } else k.pick = k.slim;
  }
  kept.splice(0, kept.length, ...kept.map((k) => k.pick));
  const record = {
    pageId: page.pageId,
    title: page.title,
    spaceId: page.spaceId ?? null,
    pageVersion: page.version ?? null,
    checkedAt: new Date(now()).toISOString(),
    findings: kept,
    notShown: findings.length - kept.length,
    counts,
    dismissed: [...dismissed],
    dismissals: Object.fromEntries(Object.entries(previous?.dismissals ?? {}).filter(([k]) => dismissed.has(k))),
    resolutions,
    fixes: previous?.fixes ?? [],
    products: [...products],
  };
  await store.set(`page:${page.pageId}`, record);
  // Which pages use which label: the daily watch reopens only these.
  // Each use records the label version the page was checked against, so the
  // watch can tell a page is behind even if another check refreshed the label.
  const versionOf = new Map();
  const note = (setId, v) => versionOf.set(setId, Math.max(versionOf.get(setId) ?? -1, v));
  for (const f of findings) {
    if (f.product?.setId && f.label?.version != null) note(f.product.setId, f.label.version);
    for (const u of f.labelsUsed ?? []) note(u.setId, u.version);
  }
  for (const setId of products) await store.set(`use:${setId}:${page.pageId}`, { pageId: page.pageId, at: record.checkedAt, labelVersion: versionOf.get(setId) ?? null });
  for (const setId of previous?.products ?? []) if (!products.has(setId)) await store.delete(`use:${setId}:${page.pageId}`);
  return record;
}

// Most labels one generic name is checked against.
export const MAX_CANDIDATES = 6;

/**
 * A generic name several labels carry ("insulin lispro"): check the number
 * against each. Current only if it is current for every one of them;
 * otherwise a person decides, with each label's answer listed.
 */
async function anyOf(c, base, labels, products) {
  const cands = c.product.candidates.slice(0, MAX_CANDIDATES);
  const answers = [];
  for (const k of cands) {
    try {
      const t = await labels.verdict({ ...c, text: `${k.name} | ${c.text}`, at: c.at + k.name.length + 3 }, k.setId);
      products.add(k.setId);
      answers.push({ ...k, verdict: t.verdict, version: t.current?.label?.version ?? null });
    } catch {
      answers.push({ ...k, verdict: 'unavailable', version: null });
    }
  }
  const labelsUsed = answers.filter((a) => a.version != null).map((a) => ({ setId: a.setId, version: a.version }));
  const list = answers.map((a) => `${a.name}: ${a.verdict.replace(/_/g, ' ')}`).join('; ');
  if (c.product.candidates.length <= MAX_CANDIDATES && answers.every((a) => a.verdict === VERDICT.CURRENT)) {
    return { ...base, verdict: VERDICT.CURRENT, code: 'MATCHES_EVERY_LABEL', message: `"${c.product.name}" is in ${answers.length} labels; the number matches every one (${answers.map((a) => a.name).join(', ')}).`, labelsUsed };
  }
  const wrong = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL];
  if (c.product.candidates.length <= MAX_CANDIDATES && answers.every((a) => wrong.includes(a.verdict))) {
    return { ...base, verdict: VERDICT.NOT_IN_LABEL, code: 'WRONG_FOR_EVERY_LABEL', message: `"${c.product.name}" is in ${answers.length} labels Perse holds, and the number is wrong for every one (${list}). If the page means another product, name it.`, labelsUsed };
  }
  return { ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'PRODUCT_AMBIGUOUS', message: `"${c.product.name}" is in ${c.product.candidates.length} labels, and they do not all agree with this number (${list}). Name the brand to check it.`, labelsUsed };
}

/** One-line summary for the byline under the page title. */
export function bylineTitle(record) {
  if (!record) return 'Perse: not checked yet';
  const c = record.counts ?? {};
  const wrong = (c[VERDICT.STALE] ?? 0) + (c[VERDICT.NOT_IN_LABEL] ?? 0) + (c[VERDICT.RIGHT_FOR_ANOTHER_LINE] ?? 0) + (c[VERDICT.WARMER_THAN_LABEL] ?? 0) + (c.checked_wrong ?? 0);
  const manual = c[VERDICT.NEEDS_MANUAL] ?? 0;
  const total = Object.entries(c).filter(([k]) => k !== 'dismissed').reduce((a, [, n]) => a + n, 0);
  if (!total) return 'Perse: no storage numbers';
  const parts = [];
  // "Out of date" only for numbers the label once gave; the rest (too warm,
  // another form's number, never in the label) are wrong but not dated.
  const stale = c[VERDICT.STALE] ?? 0;
  if (wrong && wrong === stale) parts.push(`${wrong} out of date`);
  else if (wrong) parts.push(`${wrong} ${wrong > 1 ? "don't" : "doesn't"} match the label${stale ? ` (${stale} out of date)` : ''}`);
  if (manual) parts.push(`${manual} to check by hand`);
  if (!parts.length && c.checked_right) parts.push(`${total - c.checked_right} current, ${c.checked_right} checked by hand`);
  if (!parts.length) parts.push(`${total} current`);
  return `Perse: ${parts.join(', ')}`;
}
