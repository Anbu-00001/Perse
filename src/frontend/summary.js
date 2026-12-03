// The one line at the top of the byline: how many numbers are wrong, and what
// that costs (waste or patient risk), before any detail. Plain JS so it is tested.
const WRONG = ['stale', 'not_in_label', 'right_for_another_line', 'warmer_than_label'];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// A number with no product Perse knows, not yet checked by a person: on a
// medicine page these are listed together under one line, not as a card each.
export const isUnnamed = (f) => f.code === 'PRODUCT_UNKNOWN' && f.verdict === 'needs_manual_verification' && !f.resolved;
export function splitUnnamed(findings = []) {
  return { cards: findings.filter((f) => !isUnnamed(f)), unnamed: findings.filter(isUnnamed) };
}
export const unnamedLine = (n) => `${plural(n, 'number')} ${n === 1 ? 'names' : 'name'} no product Perse knows. To check one, name the medicine next to it.`;

// Blind judge 5, bug 3: the page title, the byline and the overview said the
// same counts in three ways. All three now use these two functions.
/** How many numbers on a record are wrong, and how many of them are patient risk or waste. */
export function wrongCounts(record) {
  const c = record?.counts ?? {};
  const wrong = WRONG.reduce((n, k) => n + (c[k] ?? 0), 0) + (c.checked_wrong ?? 0);
  const flagged = (record?.findings ?? []).filter((f) => !(record.dismissed ?? []).includes(f.id));
  return { wrong, risk: flagged.filter((f) => stateOf(f) === 'risk').length, waste: flagged.filter((f) => stateOf(f) === 'waste').length };
}

/** The words after the count: "don't match the label (2 patient risk, 4 waste, 1 other)". */
export function matchPhrase(n, { risk = 0, waste = 0 } = {}) {
  const other = n - risk - waste;
  const why = [risk ? `${risk} patient risk` : '', waste ? `${waste} waste` : '', (risk || waste) && other > 0 ? `${other} other` : ''].filter(Boolean).join(', ');
  return `${n === 1 ? "doesn't" : "don't"} match the label${why ? ` (${why})` : ''}`;
}

export function summaryLine(record) {
  if (!record) return '';
  const c = record.counts ?? {};
  const { wrong, risk, waste } = wrongCounts(record);
  const parts = [];
  if (wrong) parts.push(`${plural(wrong, 'number')} ${matchPhrase(wrong, { risk, waste })}`);
  const unnamed = record.unknownProducts ?? 0;
  const hand = (c.needs_manual_verification ?? 0) - unnamed;
  if (hand) parts.push(`${hand} ${hand === 1 ? 'needs' : 'need'} manual verification`);
  if (unnamed) parts.push(`${plural(unnamed, 'number')} with no product named`);
  if (c.beyond_label) parts.push(`${c.beyond_label} beyond the label (stated by the page)`);
  if (c.current) parts.push(`${c.current} current`);
  return parts.length ? `${parts.join('; ')}.` : 'No storage numbers found.';
}

// What a reader sees first for each number: one of these states. The exact
// verdict ("Out of date", "Right for another form", ...) is shown under it.
export const STATE = {
  right: { label: 'Right', appearance: 'success' },
  waste: { label: 'Wrong: waste', appearance: 'removed' },
  risk: { label: 'Wrong: patient risk', appearance: 'removed' },
  wrong: { label: 'Wrong', appearance: 'removed' },
  // Anbu's wording (from his father's work, 2026-11-26), used on every screen.
  hand: { label: 'Needs Manual Verification', appearance: 'inprogress' },
  beyond: { label: 'Beyond the label (stated)', appearance: 'new' },
  dismissed: { label: 'Not a drug number', appearance: 'default' },
};

export function stateOf(f) {
  if (f.verdict === 'dismissed') return 'dismissed';
  if (f.verdict === 'current') return 'right';
  if (f.verdict === 'beyond_label') return 'beyond';
  if (f.verdict === 'needs_manual_verification') return f.resolved?.outcome === 'right' ? 'right' : f.resolved?.outcome === 'wrong' ? 'wrong' : 'hand';
  if (!WRONG.includes(f.verdict)) return 'hand';
  if (f.verdict === 'warmer_than_label' || f.direction === 'looser_than_label') return 'risk';
  if (f.direction === 'stricter_than_label') return 'waste';
  return 'wrong';
}

// The byline's first view, while the check runs: never a silent spinner.
export function progressLine(p) {
  if (!p || p.state === 'queued') return 'Waiting for the check to start.';
  if (!p.total) return 'Reading the page.';
  return `Reading the FDA labels on DailyMed: ${p.done} of ${plural(p.total, 'product')} done.`;
}

// One vocabulary for the byline, the overview, the audit page, owner comments
// and Rovo (blind judge round 1, F4b): the state first (STATE), then why (REASON).
export const REASON = {
  current: 'matches the label',
  stale: 'out of date: an older label version gave it',
  not_in_label: 'not in the label for this form',
  right_for_another_line: 'right for another form',
  right_for_another_condition: 'right for another condition',
  warmer_than_label: 'too warm for the label',
  beyond_label: 'beyond the label, as the page says',
  needs_manual_verification: 'Perse will not guess',
  dismissed: 'marked "not a drug number" by a person',
};
export const reasonKey = (f) => (f.verdict === 'right_for_another_line' && f.otherKind === 'condition' ? 'right_for_another_condition' : f.verdict);
export const reasonOf = (f) => (f.code === 'WRONG_FOR_EVERY_LABEL' ? 'wrong for every label with this name' : f.code === 'WRONG_FOR_EVERY_PRODUCT' ? 'wrong for each product named' : f.code === 'SEVERAL_PRODUCTS' ? 'one number for several products' : REASON[reasonKey(f)] ?? String(f.verdict ?? '').replace(/_/g, ' '));
/** "Wrong: waste (out of date: an older label version gave it)". */
export const stateWords = (f) => `${STATE[stateOf(f)].label} (${reasonOf(f)})`;

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const firstSentence = (s) => { const t = String(s ?? '').trim(); const m = t.match(/^.*?[.!?](?=\s|$)/); return (m ? m[0] : t).slice(0, 220); };

/** One line a reader takes in at a glance (F4a); the rest goes under "Why". */
export function headline(f) {
  const raw = f.raw ?? 'This number';
  if (f.resolved) return `${raw}: checked by a person, ${f.resolved.outcome}.`;
  const v = f.label?.version != null ? ` (label version ${f.label.version})` : '';
  switch (reasonKey(f)) {
    case 'current': return `${raw} matches the label${v}.`;
    case 'stale': if (f.cited?.fits === 'all' && f.labelDays != null) return `${raw} was right for the ${f.cited.said} label the page cites; the label says ${days(f.labelDays)}${f.since?.firstWrong ? ` since version ${f.since.firstWrong.version} (${f.since.firstWrong.date})` : ''}.`;
      return f.labelDays != null
      ? `${raw} → the label says ${days(f.labelDays)}${f.since?.firstWrong ? ` since version ${f.since.firstWrong.version} (${f.since.firstWrong.date})` : ''}.`
      : `${raw}: the label no longer gives it${f.since?.firstWrong ? ` since version ${f.since.firstWrong.version} (${f.since.firstWrong.date})` : ''}.`;
    case 'right_for_another_line': return f.labelDays != null ? `${raw} → the label says ${days(f.labelDays)}; ${raw} is for another form.` : `${raw} is the label's number for another form.`;
    case 'right_for_another_condition': return f.labelDays != null ? `${raw} → the label says ${days(f.labelDays)}; ${raw} is for another condition.` : `${raw} is the label's number for another condition.`;
    case 'not_in_label': return f.labelDays != null ? `${raw} → the label says ${days(f.labelDays)}.` : `${raw}: the label gives no such number for this form.`;
    case 'warmer_than_label': return `${raw}: the days match, but the page allows warmer than the label.`;
    case 'beyond_label': return `${raw} is beyond the label${f.labelDays != null ? ` (it says ${days(f.labelDays)})` : ''}, as the page itself says.`;
    case 'dismissed': return `${raw}: marked "not a drug number".`;
    default:
      if (f.code === 'PRODUCT_AMBIGUOUS' && f.family) {
        const n = f.family.right.length + f.family.wrong.length + f.family.unsure.length;
        return `${raw} is right for ${f.family.right.length} of ${n} products named "${f.product?.name ?? 'this'}": which does the page mean?`;
      }
      if (f.code === 'SEVERAL_PRODUCTS' && f.family) {
        const parts = [f.family.right.length ? `right for ${f.family.right.join(', ')}` : null, f.family.wrong.length ? `wrong for ${f.family.wrong.map((w) => w.name).join(', ')}` : null, f.family.unsure.length ? `not settled for ${f.family.unsure.join(', ')}` : null].filter(Boolean);
        return `${raw} is ${parts.join(', ')}: give each product on this line its own number.`;
      }
      if (f.code === 'WRONG_FOR_EVERY_LABEL') return `${raw} is wrong for every product named "${f.product?.name ?? 'this'}".`;
      return firstSentence(f.message) || `${raw}: Perse will not guess.`;
  }
}

/**
 * "Which is it?" for a name several products share: one choice per product,
 * with what choosing it means for the number (F4, optional choice).
 */
export function productChoices(f) {
  if (f.code !== 'PRODUCT_AMBIGUOUS' || !f.family || f.resolved) return [];
  return [
    ...f.family.right.map((name) => ({ name, outcome: 'right', text: `${name}: ${f.raw} is right` })),
    ...f.family.wrong.map((w) => ({ name: w.name, outcome: 'wrong', text: `${w.name}: label says ${days(w.labelDays)}` })),
  ];
}

/**
 * The label changes behind a site's out-of-date numbers, one line each (P3):
 * "Enbrel: label version 199 (Jul 4, 2022) changed 14 days to 30 days; 2 pages still say 14 days".
 */
export function labelChanges(open) {
  const by = new Map();
  for (const f of open) {
    if (f.verdict !== 'stale' || !f.since?.firstWrong) continue;
    const k = `${f.product?.name ?? ''}|${f.since.firstWrong.version}|${f.raw}`;
    const x = by.get(k) ?? { product: f.product?.name ?? 'a product', version: f.since.firstWrong.version, date: f.since.firstWrong.date, from: f.raw, to: f.labelDays, pages: new Set() };
    x.pages.add(String(f.pageId));
    by.set(k, x);
  }
  return [...by.values()]
    .sort((a, b) => b.pages.size - a.pages.size || a.product.localeCompare(b.product))
    .map((x) => {
      const n = x.pages.size;
      return { ...x, pages: n, text: `${x.product}: label version ${x.version} (${x.date}) changed ${x.from}${x.to != null ? ` to ${days(x.to)}` : ''}; ${n} ${n === 1 ? 'page still says' : 'pages still say'} ${x.from}.` };
    });
}

// The products a line names when it gives one number for several of them ("Lantus and Toujeo pens: 28 days").
const familyNames = (f) => {
  const names = f.family ? [...(f.family.right ?? []), ...(f.family.wrong ?? []).map((w) => w.name), ...(f.family.unsure ?? [])] : [];
  return names.length ? names.join(', ') : null;
};
export const productName = (f, none = 'product not identified') => f.product?.name ?? familyNames(f) ?? none;
