// "Replay a real label change" (post-mortem and blind judges, 2026-12-12): the
// label watch acts only when DailyMed publishes a new version, so a judge on a
// fresh site never sees it. A replay writes one test page with the number an
// older label version gave, records the page as checked against that version,
// and lets the same re-check the daily watch queues run on it. The page, the
// byline and the Perse page all say "replay"; the label change itself is real.

import { showDays } from '../resolver/durations.js';

export const REPLAY = 'replay of a real label change';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cell = (s) => `<td><p>${esc(s)}</p></td>`;

/** The test page's title. */
export const replayTitle = (c, at, name = c.product) => `Replay: the ${name} label change of ${c.date} (version ${c.before.version} to ${c.version}), ${String(at).slice(0, 16).replace('T', ' ')} UTC`;

/** The test page: what it is, then the one line as the older version gave it. */
// The intro names the product but gives no number: a number beside the name would be
// read as a line to check (live run 2026-12-12: "Seen, not checked: ... 30 days").
// `name` is what Perse shows (the generic name when that setting is on); the table row
// keeps the label's own name, so the row is read for the right label.
export function replayBody(c, at, name = c.product) {
  return `<p><strong>Replay test page</strong>, made by Perse on ${esc(String(at).slice(0, 10))} when a person clicked “Replay”. The line below gives the number that the ${esc(name)} label gave in version ${esc(c.before.version)} (${esc(c.before.date)}). Version ${esc(c.version)} (${esc(c.date)}) changed that number. Perse records this page as checked against version ${esc(c.before.version)}, then checks it again the way its daily label watch does when DailyMed publishes a new version. The change is real; the page and its timing are a replay. Not medical advice.</p>`
    + `<table><tbody><tr><th><p>Product</p></th><th><p>Form</p></th><th><p>How it is kept</p></th><th><p>Up to</p></th></tr><tr>${cell(c.product)}${cell(c.form || 'form not named in the label sentence')}${cell(c.condition)}${cell(showDays(c.from))}</tr></tbody></table>`;
}

/** The reason the re-check gives; it ends like the watch's, so the reopen list and byline find it. */
export const replayReason = (c) => `${REPLAY}: the ${c.product} label changed (version ${c.before.version} to ${c.version})`;
export const isReplay = (reason) => String(reason ?? '').startsWith(REPLAY);
