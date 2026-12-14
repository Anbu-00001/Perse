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
