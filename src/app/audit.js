// The storage audit: one Confluence page that lists every storage number Perse
// checked on the pages the person can open, which FDA label version it was
// checked against and when, and every change, hand check and dismissal a
// person made, with who and when. Each run adds a page version, so the page
// history keeps every earlier audit. Storage-format HTML.

import { stateOf, badge } from '../frontend/summary.js';

export const AUDIT_TITLE = 'Medicine storage audit (Perse)';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const day = (t) => (t ? new Date(t).toISOString().slice(0, 10) : '');
const user = (id) => (id ? `<ac:link><ri:user ri:account-id="${esc(id)}" /></ac:link>` : 'unknown');
const pageLink = (p) => `<a href="/wiki/pages/viewpage.action?pageId=${encodeURIComponent(String(p.pageId))}">${esc(p.title ?? p.pageId)}</a>`;
const row = (cells, th = false) => `<tr>${cells.map((c) => (th ? `<th><p>${c}</p></th>` : `<td><p>${c}</p></td>`)).join('')}</tr>`;
const table = (head, rows) => `<table><tbody>${row(head, true)}${rows.join('')}</tbody></table>`;
// The date DailyMed published the version (as the byline shows it), else the label file's own date, named as such.
const version = (l, date) => (l?.version != null ? `${esc(l.version)}${date ? ` (${esc(date)})` : l.effectiveDate ? ` (label dated ${esc(l.effectiveDate)})` : ''}` : '');

/**
 * @param {object[]} records page records, already limited to what the person can open
 * @param {string} at ISO time of this audit
 * @returns {{body:string, counts:object}}
 */
export function auditBody(records, at) {
  const pages = [...records].sort((a, b) => String(a.title).localeCompare(String(b.title)));
  const counts = { pages: 0, checked: pages.length, numbers: 0, right: 0, waste: 0, risk: 0, wrong: 0, hand: 0, beyond: 0, dismissed: 0 };
  const numberRows = [];
  const fixRows = [];
  const handRows = [];
  const dismissRows = [];
  for (const p of pages) {
    if ((p.findings ?? []).length) counts.pages += 1;
    const res = p.resolutions ?? {};
    for (const f0 of p.findings ?? []) {
      const f = res[f0.id] && !f0.resolved ? { ...f0, resolved: res[f0.id] } : f0;
      const s = stateOf(f);
      counts[s] += 1;
      if (s === 'dismissed') continue;
      counts.numbers += 1;
      const quote = f.since?.firstWrong?.quote ?? f.quotes?.[0] ?? '';
      const since = f.since ? `since label version ${esc(f.since.firstWrong.version)} (${esc(f.since.firstWrong.date)})` : '';
      numberRows.push(row([
        pageLink(p), esc(f.product?.name ?? 'not identified'), esc(f.raw),
        `<strong>${esc(badge(f).label)}</strong>${since ? `, ${since}` : ''}`,
        version(f.label, f.labelDate), quote ? `“${esc(String(quote).slice(0, 240))}”` : '', esc(day(p.checkedAt)),
      ]));
    }
    for (const x of p.fixes ?? []) fixRows.push(row([esc(day(x.at)), pageLink(p), esc(x.product ?? ''), `${esc(x.from)} to ${esc(x.to)}`, esc(x.labelVersion ?? ''), esc(x.pageVersion ?? ''), user(x.by)]));
    for (const [id, r] of Object.entries(res)) {
      const f = (p.findings ?? []).find((y) => y.id === id);
      handRows.push(row([esc(day(r.at)), pageLink(p), esc(f?.raw ?? id), esc(r.outcome), esc(r.note ?? ''), esc(r.labelVersion ?? ''), user(r.by)]));
    }
    for (const id of p.dismissed ?? []) {
      const d = p.dismissals?.[id] ?? {};
      const f = (p.findings ?? []).find((y) => y.id === id);
      dismissRows.push(row([esc(day(d.at)), pageLink(p), esc(f?.raw ?? id), esc(d.reason ?? ''), user(d.by)]));
    }
  }
  const none = (what) => `<p>No ${what}.</p>`;
  const body = [
    `<p>Made by Perse on ${esc(at.slice(0, 16).replace('T', ' '))} UTC, from the pages in this space that the person who made it can open. Perse made this page private to that person; it may list pages other people cannot open. Each storage number was checked against the drug's FDA label on DailyMed, which is the manufacturer's label. Making the audit again adds a new version of this page, so its page history keeps every earlier audit.</p>`,
    `<p><strong>${counts.numbers}</strong> storage numbers on <strong>${counts.pages}</strong> pages (${counts.checked} pages checked): ${counts.right} right, ${counts.waste} wrong (waste), ${counts.risk} wrong (patient risk), ${counts.wrong} wrong (other), ${counts.hand} to check by hand${counts.beyond ? `, ${counts.beyond} beyond the label (stated by the page)` : ''}.</p>`,
    '<h2>Every number</h2>',
    numberRows.length ? table(['Page', 'Product', 'Page says', 'Result', 'Label version (published on DailyMed)', 'Label says', 'Checked'], numberRows) : none('storage numbers found'),
    '<h2>Numbers changed by a person</h2>',
    fixRows.length ? table(['Date', 'Page', 'Product', 'Change', 'Label version', 'Page version', 'Who'], fixRows) : none('numbers changed with Perse'),
    '<h2>Checked by hand</h2>',
    handRows.length ? table(['Date', 'Page', 'Page says', 'Outcome', 'Note', 'Label version', 'Who'], handRows) : none('hand checks'),
    '<h2>Marked "not a drug number"</h2>',
    dismissRows.length ? table(['Date', 'Page', 'Text', 'Reason', 'Who'], dismissRows) : none('numbers marked as not a drug number'),
    '<p>Perse reads only what the FDA label says. It does not say whether a medicine was actually stored this way.</p>',
  ].join('');
  return { body, counts };
}
