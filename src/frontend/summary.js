// The one line at the top of the byline: how many numbers are wrong, and what
// that costs (waste or patient risk), before any detail. Plain JS so it is tested.
const WRONG = ['stale', 'not_in_label', 'right_for_another_line', 'warmer_than_label'];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function summaryLine(record) {
  if (!record) return '';
  const c = record.counts ?? {};
  const wrong = WRONG.reduce((n, k) => n + (c[k] ?? 0), 0) + (c.checked_wrong ?? 0);
  const flagged = (record.findings ?? []).filter((f) => WRONG.includes(f.verdict) && !(record.dismissed ?? []).includes(f.id));
  const risk = flagged.filter((f) => f.verdict === 'warmer_than_label' || f.direction === 'looser_than_label').length;
  const waste = flagged.filter((f) => f.verdict !== 'warmer_than_label' && f.direction === 'stricter_than_label').length;
  const parts = [];
  if (wrong) {
    const why = [waste ? `${waste} waste` : '', risk ? `${risk} patient risk` : ''].filter(Boolean).join(', ');
    parts.push(`${plural(wrong, 'number')} wrong for the current label${why ? ` (${why})` : ''}`);
  }
  if (c.needs_manual_verification) parts.push(`${c.needs_manual_verification} to check by hand`);
  if (c.current) parts.push(`${c.current} current`);
  return parts.length ? `${parts.join('; ')}.` : 'No storage numbers found.';
}

// What a reader sees first for each number: one of four states. The exact
// verdict ("Out of date", "Right for another form", ...) is shown under it.
export const STATE = {
  right: { label: 'Right', appearance: 'success' },
  waste: { label: 'Wrong: waste', appearance: 'removed' },
  risk: { label: 'Wrong: patient risk', appearance: 'removed' },
  wrong: { label: 'Wrong', appearance: 'removed' },
  hand: { label: 'Check by hand', appearance: 'inprogress' },
  dismissed: { label: 'Not a drug number', appearance: 'default' },
};

export function stateOf(f) {
  if (f.verdict === 'dismissed') return 'dismissed';
  if (f.verdict === 'current') return 'right';
  if (f.verdict === 'needs_manual_verification') return f.resolved?.outcome === 'right' ? 'right' : f.resolved?.outcome === 'wrong' ? 'wrong' : 'hand';
  if (!WRONG.includes(f.verdict)) return 'hand';
  if (f.verdict === 'warmer_than_label' || f.direction === 'looser_than_label') return 'risk';
  if (f.direction === 'stricter_than_label') return 'waste';
  return 'wrong';
}
