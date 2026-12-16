// Telling the page's owner, only on a site where someone turned it on.
// After a check, each newly wrong number is announced once, in one footer
// comment that mentions the page owner and its last editor (Confluence then
// notifies them). A number already announced is never announced again while
// it stays wrong; if it is fixed and goes wrong again, it is new again.

import { stateWords, productName } from '../frontend/summary.js';
import { VERDICT } from '../history/timeline.js';

const FLAGGED = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL];
const EFFECT = { stricter_than_label: 'waste: good medicine thrown away early', looser_than_label: 'patient risk: medicine kept past its limit' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ACCOUNT = /^[A-Za-z0-9:_-]{1,128}$/;

const isWrong = (f, dismissed) => (FLAGGED.includes(f.verdict) || f.resolved?.outcome === 'wrong') && !dismissed.has(f.id);

/** Wrong numbers in `record` not yet announced. */
export function toAnnounce(record) {
  const dismissed = new Set(record?.dismissed ?? []);
  const done = new Set(record?.notified ?? []);
  return (record?.findings ?? []).filter((f) => isWrong(f, dismissed) && !done.has(f.id));
}

/** Announced ids that are still wrong (a fixed number drops out, so it can be announced again). */
export function stillAnnounced(previous, record) {
  const dismissed = new Set(record?.dismissed ?? []);
  const wrong = new Set((record?.findings ?? []).filter((f) => isWrong(f, dismissed)).map((f) => f.id));
  return (previous?.notified ?? []).filter((id) => wrong.has(id));
}

/** The comment, as Confluence storage HTML. */
export function ownerComment(findings, { mentions = [], reason = '' } = {}) {
  const who = [...new Set(mentions)].filter((id) => ACCOUNT.test(String(id)))
    .map((id) => `<ac:link><ri:user ri:account-id="${esc(id)}" /></ac:link>`).join(' ');
  // Six copies of one number (a Rovo article, JSM run 5) read as six identical
  // lines: each says where it is, and the label sentence is quoted once.
  const quoted = new Set();
  const items = findings.map((f) => {
    const parts = [`<strong>${esc(f.raw)}</strong> (${esc(productName(f))}): ${esc(stateWords(f))}`];
    if (f.excerpt) parts.push(`in “${esc(f.excerpt)}”`);
    const change = f.since?.firstWrong ? `${f.product?.setId ?? productName(f)}:${f.since.firstWrong.version}` : null;
    const again = change && quoted.has(change);
    if (change) quoted.add(change);
    if (f.since?.firstWrong) parts.push(`the label changed in version ${esc(f.since.firstWrong.version)} (${esc(f.since.firstWrong.date)})${f.slim || again ? '' : `: “${esc(f.since.firstWrong.quote ?? 'no number for this form')}”`}`);
    else if (f.resolved?.outcome === 'wrong') parts.push(`checked by hand and found wrong${f.resolved.note ? `: “${esc(f.resolved.note)}”` : ''}`);
    else parts.push(esc(f.message));
    if (f.quotes?.[0] && !f.since?.firstWrong) parts.push(`label now: “${esc(f.quotes[0])}”`);
    if (f.verdict === 'warmer_than_label' || f.temperature) parts.push('patient risk: medicine kept warmer than the label allows');
    if (f.verdict !== 'warmer_than_label' && EFFECT[f.direction]) parts.push(EFFECT[f.direction]);
    return `<li>${parts.join('; ')}</li>`;
  });
  const n = findings.length;
  return `<p>${who ? `${who}: ` : ''}${n} storage number${n > 1 ? 's' : ''} on this page ${n > 1 ? 'do' : 'does'} not match the current FDA label on DailyMed${reason ? ` (checked because: ${esc(reason)})` : ''}.</p><ul>${items.join('')}</ul><p>Posted by Perse because this site turned on “Tell page owners”. It is posted once per number. To stop these comments, turn the setting off on the Perse overview page.</p>`;
}

/**
 * After a check. `post(body)` posts the footer comment and throws on failure.
 * Returns the ids announced now; `record.notified` is updated and must be stored.
 */
export async function announce({ previous, record, page, settings, post, reason = '', claim = async () => true, release = async () => {} }) {
  record.notified = stillAnnounced(previous, record);
  if (!settings?.on) return [];
  // Two checks of one page can run at once (an edit and the fix's own re-check):
  // only the check that claims a number posts it; the other counts it as told.
  const fresh = [];
  for (const f of toAnnounce(record)) {
    if (await claim(f.id)) fresh.push(f);
    else record.notified.push(f.id);
  }
  if (!fresh.length) return [];
  const mentions = [page?.ownerId, page?.lastEditorId].filter(Boolean);
  try {
    await post(ownerComment(fresh, { mentions, reason }));
  } catch (e) {
    await Promise.all(fresh.map((f) => release(f.id)));
    throw e;
  }
  record.notified = [...record.notified, ...fresh.map((f) => f.id)];
  return fresh.map((f) => f.id);
}

/**
 * The reply under Perse's own comment once a person changed the number with
 * Perse's fix, so the page does not keep a "does not match" comment unanswered.
 */
export function fixedReply({ from, to, product, version, date, places = 1 }) {
  const label = version != null ? `FDA label version ${esc(version)}${date ? ` (${esc(date)})` : ''}` : 'the current FDA label';
  return `<p>Fixed: <strong>${esc(from)}</strong>${product ? ` (${esc(product)})` : ''} is now <strong>${esc(to)}</strong>${places > 1 ? ` in ${places} places` : ''}, per ${label} on DailyMed. The page history names the change. Posted by Perse because this site turned on “Tell page owners”.</p>`;
}
