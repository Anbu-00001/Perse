// One popup card per repeated wrong number (WIN-6 move 4): a Rovo article said
// "30 days" six times, and the popup showed six identical cards. Only fixable
// Wrong states are grouped; numbers that wait for a person stay separate.
const GROUPED = ['stale', 'not_in_label', 'right_for_another_line', 'warmer_than_label'];

export function groupKey(f) {
  if (!GROUPED.includes(f.verdict) || f.fixed || f.resolved || !f.direction) return null;
  return [f.pageId ?? '', f.product?.setId ?? f.product?.name ?? '', String(f.raw ?? '').toLowerCase(), f.verdict, f.labelDays ?? '', f.since?.firstWrong?.version ?? '', f.fixBlocked ?? ''].join('|');
}

// [{ f, ids }] in the order the first of each group appears.
export function groupRepeats(findings) {
  const out = [];
  const at = new Map();
  for (const f of findings) {
    const key = groupKey(f);
    if (key !== null && at.has(key)) { out[at.get(key)].ids.push(f.id); continue; }
    if (key !== null) at.set(key, out.length);
    out.push({ f, ids: [f.id] });
  }
  return out;
}
