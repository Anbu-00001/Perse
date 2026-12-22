// The "Change:" line Rovo puts on the confirm card, built from a stored page record,
// for tests that apply prepared fixes (the card must show the change, review 40).
import { VERDICT } from '../../src/history/timeline.js';

const FIXABLE = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE];
export const cardFor = (m, pageId = '10') => {
  const r = m.get(`page:${pageId}`);
  const dismissed = new Set(r.dismissed ?? []);
  return [...new Set(r.findings.filter((f) => !dismissed.has(f.id) && FIXABLE.includes(f.verdict) && f.direction && !f.fixed && !f.fixBlocked && Number.isInteger(f.labelDays))
    .map((f) => `${f.raw} -> ${f.labelDays} days`))].join('; ');
};
