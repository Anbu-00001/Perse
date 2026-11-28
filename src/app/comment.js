// One page comment, posted by a person who asks for it (never automatically),
// so that Confluence notifies the page's watchers. Storage-format HTML.

import { VERDICT } from '../history/timeline.js';

const FLAGGED = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const EFFECT = { stricter_than_label: 'waste', looser_than_label: 'patient risk' };

/** The comment for a page record, or null when nothing on the page is flagged. */
export function commentBody(record) {
  const dismissed = new Set(record?.dismissed ?? []);
  const flagged = (record?.findings ?? []).filter((f) => FLAGGED.includes(f.verdict) && !dismissed.has(f.id));
  if (!flagged.length) return null;
  const items = flagged.map((f) => {
    const parts = [`<strong>${esc(f.raw)}</strong> (${esc(f.product?.name ?? 'product not identified')})`];
    if (f.since) parts.push(`label version ${esc(f.since.firstWrong.version)} (${esc(f.since.firstWrong.date)}) changed it${f.slim ? '' : `: “${esc(f.since.firstWrong.quote ?? 'no number for this form')}”`}`);
    else parts.push(esc(f.message));
    if (EFFECT[f.direction]) parts.push(`effect: ${EFFECT[f.direction]}`);
    return `<li>${parts.join('; ')}</li>`;
  });
  const n = flagged.length;
  return `<p>${n} storage number${n > 1 ? 's' : ''} on this page no longer match${n > 1 ? '' : 'es'} the FDA label on DailyMed (checked ${esc(String(record.checkedAt ? new Date(record.checkedAt).toISOString().slice(0, 10) : ''))}):</p><ul>${items.join('')}</ul><p>Posted with Perse. Each finding quotes the label; open the Perse byline on this page for the full label sentences.</p>`;
}
