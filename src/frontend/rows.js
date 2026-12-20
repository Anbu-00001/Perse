// One line per overview row (plan 2026-12-14 item 8): the full text stays in the byline's Why.
// Kept out of summary.js so the checker fingerprint, and the re-checks it triggers, do not move.
import { headline } from './summary.js';
import { showDays } from '../resolver/durations.js';

/** "14 days → 30 days · label version 180, May 12, 2025" when the changing version is known; else the headline. */
export function rowLine(f) {
  const fw = f.since?.firstWrong;
  if (fw && f.labelDays != null && !f.resolved && !f.temperature) return `${f.raw} → ${showDays(f.labelDays)} · label version ${fw.version}, ${fw.date}`;
  return brief(headline(f));
}

// A cell of the site table holds one thought; the whole sentence is in the page's popup.
const CELL_MAX = 130;
const brief = (s) => {
  if (s.length <= CELL_MAX) return s;
  const cut = s.slice(0, CELL_MAX);
  const at = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(': '));
  return `${(at > 60 ? cut.slice(0, at) : cut.slice(0, cut.lastIndexOf(' '))).replace(/[,;:.]$/, '')} …`;
};

/**
 * The sentence saying DailyMed could not be read and which copy answered. It sits at the end of
 * f.message, which the Why panel no longer shows once the label versions are known (2026-12-14),
 * so it is pulled out and shown on its own.
 */
export function staleNote(f) {
  if (!f?.labelStale) return null;
  const i = String(f.message ?? '').indexOf('DailyMed could not be read');
  return i >= 0 ? f.message.slice(i) : 'DailyMed could not be read just now, so this used a stored copy of the label.';
}

/** The copies of one number that a fix changes, in words: two are "both", more are counted. */
export const inPlaces = (n) => (n === 2 ? 'in both places' : `in all ${n} places`);

/**
 * One line at the top of the popup for the thing a person cannot see on the page: whether its
 * out-of-date numbers were wrong from the first day or went wrong later. Counts only numbers
 * whose writing date is known exactly (src/app/written.js), and says nothing when there are none.
 */
export function startLine(findings) {
  const stale = (findings ?? []).filter((f) => f.verdict === 'stale' && !f.fixed && !f.resolved);
  const n = (relation) => stale.filter((f) => f.written?.exact && f.written.relation === relation).length;
  const born = n('after_change'), later = n('before_change');
  const of = (k) => (stale.length === 1 ? 'The out-of-date number' : k === stale.length ? `${k === 2 ? 'Both' : `All ${k}`} out-of-date numbers` : `${k} of ${stale.length} out-of-date numbers`);
  const was = (k) => (stale.length === 1 || k === 1 ? 'was' : 'were');
  return [
    born ? `${of(born)} ${was(born)} already wrong the day ${born === 1 ? 'it was' : 'they were'} written: the label had changed before.` : '',
    later ? `${of(later)} ${was(later)} right when written: the label changed after.` : '',
  ].filter(Boolean).join(' ') || null;
}
