// "Was this page right on <date>?" Reads the page as it stood on that date
// and each number's label as it stood on that date. Nothing is stored.

import { findClaims } from '../page/claims.js';
import { resolveClaim, STATUS } from '../resolver/index.js';

/**
 * @param {string} when  a date, e.g. "2024-03-01"
 * @param {{versions:()=>Promise<{number:number, createdAt:string}[]>, bodyAt:(n:number)=>Promise<string>}} pageHistory
 */
export async function checkAsOf(when, { pageHistory, title, catalog, labels }) {
  const t = Date.parse(`${String(when).slice(0, 10)}T23:59:59Z`);
  if (!Number.isFinite(t)) return { error: 'Give a date like 2024-03-01.' };
  const versions = (await pageHistory.versions()).filter((v) => Date.parse(v.createdAt) <= t).sort((a, b) => b.number - a.number);
  if (!versions.length) return { date: when, pageVersion: null, findings: [], note: 'The page did not exist yet on that date.' };
  const pv = versions[0];
  const claims = findClaims({ title, body: await pageHistory.bodyAt(pv.number) }, catalog);
  const findings = [];
  for (const c of claims) {
    // Kept only when an older label version gave it (claims.js); this view reads one version.
    if (c.quiet) continue;
    const base = { raw: c.raw, excerpt: c.text.slice(Math.max(0, c.at - 60), c.at + 40), product: c.product?.name ?? null };
    if (!c.product?.setId) { findings.push({ ...base, verdict: 'manual', message: c.product ? 'More than one label uses this name.' : 'Product not identified.' }); continue; }
    let label;
    try { label = await labels.asOf(c.product.setId, new Date(t).toISOString()); } catch { label = { missing: 'DailyMed could not be reached.' }; }
    if (label.missing) { findings.push({ ...base, verdict: 'manual', message: label.missing }); continue; }
    const r = resolveClaim(c, label.label);
    const at = `label version ${label.version} (${label.publishedDate})${label.exact ? '' : ', the newest listed then; DailyMed does not list every version'}`;
    const quote = (r.forms ?? []).flatMap((f) => f.lines ?? [])[0]?.quote ?? r.otherLine?.quote ?? null;
    if (r.status === STATUS.CURRENT) findings.push({ ...base, verdict: 'right', labelVersion: label.version, message: `Right then: matched ${at}.`, quote });
    else if (r.status === STATUS.NEEDS_MANUAL) findings.push({ ...base, verdict: 'manual', labelVersion: label.version, message: `${r.message} (${at})`, quote });
    else findings.push({ ...base, verdict: 'wrong', labelVersion: label.version, message: `Wrong already then: ${r.message} (${at})`, quote });
  }
  return { date: when, pageVersion: pv.number, pageVersionAt: pv.createdAt, findings };
}
