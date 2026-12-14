// One line per overview row (plan 2026-12-14 item 8): the full text stays in the byline's Why.
// Kept out of summary.js so the checker fingerprint, and the re-checks it triggers, do not move.
import { headline } from './summary.js';
import { showDays } from '../resolver/durations.js';

/** "14 days → 30 days · label version 180, May 12, 2025" when the changing version is known; else the headline. */
export function rowLine(f) {
  const fw = f.since?.firstWrong;
  if (fw && f.labelDays != null && !f.resolved && !f.temperature) return `${f.raw} → ${showDays(f.labelDays)} · label version ${fw.version}, ${fw.date}`;
  return headline(f);
}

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
