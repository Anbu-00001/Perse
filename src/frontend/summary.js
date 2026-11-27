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
