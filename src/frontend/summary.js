// The one line at the top of the byline: how many numbers are wrong, and what
// that costs (waste or patient risk), before any detail. Plain JS so it is tested.
import { showDays } from '../resolver/durations.js';
const WRONG = ['stale', 'not_in_label', 'right_for_another_line', 'warmer_than_label'];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// A number with no product Perse knows, not yet checked by a person: on a
// medicine page these are listed together under one line, not as a card each.
export const isUnnamed = (f) => f.code === 'PRODUCT_UNKNOWN' && f.verdict === 'needs_manual_verification' && !f.resolved;
export function splitUnnamed(findings = []) {
  return { cards: findings.filter((f) => !isUnnamed(f)), unnamed: findings.filter(isUnnamed) };
}
// Problems first (review P4): wrong numbers, then those a
// person must check, then the rest; right numbers are folded under one line.
const RANK = Object.fromEntries(['risk', 'wrong', 'waste', 'hand', 'beyond', 'dismissed', 'right'].map((s, i) => [s, i])); // as WORST_FIRST, with right folded last
export function orderCards(cards = []) {
  const sorted = [...cards].sort((a, b) => (RANK[stateOf(a)] ?? 9) - (RANK[stateOf(b)] ?? 9));
  return { problems: sorted.filter((f) => stateOf(f) !== 'right'), right: sorted.filter((f) => stateOf(f) === 'right') };
}
export const rightLine = (n) => `${plural(n, 'number')} ${n === 1 ? 'matches' : 'match'} the label.`;
const othersIn = (fs) => [...new Set((fs ?? []).filter((f) => isUnnamed(f) && f.other).map((f) => f.other))];
/** "about a medicine Perse does not hold (Shingrix)", when every unnamed number is about one. */
const aboutOther = (n, fs) => { const all = (fs ?? []).filter(isUnnamed); const o = othersIn(fs); return n > 0 && all.length >= n && all.every((f) => f.other) ? `about ${o.length === 1 ? 'a medicine' : 'medicines'} Perse does not hold (${o.slice(0, 3).join(', ')}${o.length > 3 ? ', ...' : ''})` : null; };
export const unnamedLine = (n, fs = null) => (aboutOther(n, fs) ? `${plural(n, 'number')} ${aboutOther(n, fs)}, so Perse did not check ${n === 1 ? 'it' : 'them'}.` : `${plural(n, 'number')} ${n === 1 ? 'names' : 'name'} no product Perse knows. To check one, name the medicine next to it.`);

// Review, bug 3: the page title, the byline and the overview said the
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

/** The Perse page's other counts, under its lists: the top names only wrong, needs a person and right (review 32). */
export function countedLine({ numbers = 0, pages = 0, beyond = 0, unnamed = 0, checkedByHand = 0 } = {}) {
  const more = [beyond ? `${beyond} ${beyond === 1 ? 'goes' : 'go'} beyond the label on purpose (the page itself says so)` : '',
    unnamed ? `${unnamed} ${unnamed === 1 ? 'names' : 'name'} no product (see each page)` : '', checkedByHand ? `${checkedByHand} checked by hand` : ''].filter(Boolean);
  return `Perse read ${plural(numbers, 'number')} on ${plural(pages, 'page')}${more.length ? `: ${more.join('; ')}` : ''}.`;
}

export function summaryLine(record) {
  if (!record) return '';
  const c = record.counts ?? {};
  const { wrong, risk, waste } = wrongCounts(record);
  const parts = [];
  // "Lantus pens may be frozen" is a wrong line with no number in it (review 20).
  const bad = (record.findings ?? []).filter((f) => ['risk', 'waste', 'wrong'].includes(stateOf(f)) && !(record.dismissed ?? []).includes(f.id));
  const noun = bad.length && bad.every((f) => f.raw != null && !/\d/.test(f.raw)) ? 'storage line' : 'number';
  if (wrong) parts.push(`${plural(wrong, noun)} ${matchPhrase(wrong, { risk, waste })}`);
  const unnamed = record.unknownProducts ?? 0;
  const hand = (c.needs_manual_verification ?? 0) - unnamed;
  if (hand) parts.push(`${hand} ${hand === 1 ? 'needs' : 'need'} manual verification`);
  if (unnamed) parts.push(`${plural(unnamed, 'number')} ${aboutOther(unnamed, record.findings) ?? 'with no product named'}`);
  if (c.beyond_label) parts.push(`${c.beyond_label} beyond the label (stated by the page)`);
  if (c.current) parts.push(`${c.current} right`);
  // A number seen but not checked is not "none found" (review 24: "Taltz: 6 days").
  const unread = (record.unread ?? []).length;
  if (!parts.length && unread) return `${plural(unread, 'number')} seen, not checked.`;
  return parts.length ? `${parts.join('; ')}.` : 'No storage numbers found.';
}

// What a reader sees first for each number: one of these states. The exact
// verdict ("Out of date", "Right for another form", ...) is shown under it.
export const STATE = {
  right: { label: 'Right', appearance: 'success' },
  waste: { label: 'Wrong: waste', appearance: 'removed' },
  risk: { label: 'Wrong: patient risk', appearance: 'removed' },
  wrong: { label: 'Wrong', appearance: 'removed' },
  // The wording used on every screen.
  hand: { label: 'Needs Manual Verification', appearance: 'inprogress' },
  beyond: { label: 'Beyond the label (stated)', appearance: 'new' },
  dismissed: { label: 'Not a drug number', appearance: 'default' },
};

/** The order a list of findings is read in: what can hurt a patient first. */
export const WORST_FIRST = ['risk', 'wrong', 'waste', 'hand', 'beyond', 'right', 'dismissed'];

export function stateOf(f) {
  if (f.verdict === 'dismissed') return 'dismissed';
  if (f.verdict === 'current') return 'right';
  if (f.verdict === 'beyond_label') return 'beyond';
  if (f.verdict === 'needs_manual_verification') return f.resolved?.outcome === 'right' ? 'right' : f.resolved?.outcome === 'wrong' ? 'wrong' : 'hand';
  if (!WRONG.includes(f.verdict)) return 'hand';
  if (f.verdict === 'warmer_than_label' || f.direction === 'looser_than_label' || f.temperature || f.code === 'FREEZE' || f.code === 'CHILL' || f.code === 'RETURN') return 'risk';
  if (f.direction === 'stricter_than_label') return 'waste';
  return 'wrong';
}

/**
 * The badge a person sees. A number that waits for a person says what it waits
 * for: a choice Perse offers, or a label sentence Perse quotes (Anbu, 2026-12-08:
 * "Needs Manual Verification" above an answer reads as giving up).
 */
export function badge(f) {
  const s = stateOf(f);
  if (s !== 'hand') return STATE[s];
  if (f.kinds || (f.code === 'PRODUCT_AMBIGUOUS' && f.family?.right.length)) return { ...STATE.hand, label: 'Which one?' };
  return f.labelSays ? { ...STATE.hand, label: 'See the label' } : STATE.hand;
}

// The byline's first view, while the check runs: never a silent spinner.
export function progressLine(p) {
  if (!p || p.state === 'queued') return 'Waiting for the check to start.';
  if (!p.total) return 'Reading the page.';
  return `Reading the FDA labels on DailyMed: ${p.done} of ${plural(p.total, 'product')} done.`;
}

// One vocabulary for the byline, the overview, the audit page, owner comments
// and Rovo (review, F4b): the state first (STATE), then why (REASON).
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
export const reasonOf = (f) => (f.code === 'TIME_PASSED' ? 'time already out; the label disagrees with what the page concludes' : f.code === 'TIME_LEFT' ? 'time used plus time left does not match the label' : f.code === 'ROOM' ? 'the label allows room temperature once in use' : f.code === 'FREEZE' ? 'the label says do not freeze' : f.code === 'RETURN' && f.verdict === 'not_in_label' ? 'the label says it must not go back in the refrigerator' : f.code === 'CHILL' && f.verdict === 'not_in_label' ? 'the label says do not refrigerate once in use' : f.kinds ? 'right for one kind, not another' : f.labelSays ? 'the label answers in words' : f.code === 'WRONG_FOR_EVERY_LABEL' ? 'wrong for every label with this name' : f.code === 'WRONG_FOR_EVERY_PRODUCT' ? 'wrong for each product named' : f.code === 'SEVERAL_PRODUCTS' ? 'one number for several products' : REASON[reasonKey(f)] ?? String(f.verdict ?? '').replace(/_/g, ' '));
/** "Wrong: waste (out of date: an older label version gave it)". */
export const stateWords = (f) => `${badge(f).label} (${reasonOf(f)})`;

// Under a day is written in hours (overview 2026-12-12: "the label says 0.1875 days").
const days = (n) => showDays(n);
// A long first sentence is cut at a clause or word, never mid-word (C10, 2026-12-05).
const HEAD_MAX = 220;
const firstSentence = (s) => {
  const t = String(s ?? '').trim(); const m = t.match(/^.*?[.!?](?=\s|$)/); const f = m ? m[0] : t;
  if (f.length <= HEAD_MAX) return f;
  const cut = f.slice(0, HEAD_MAX); const clause = cut.lastIndexOf('; '); const at = clause > HEAD_MAX / 2 ? clause : cut.lastIndexOf(' ');
  return `${cut.slice(0, at > 0 ? at : HEAD_MAX).replace(/[;,:]$/, '')} …`;
};

// When the label changed more than once (Toujeo 28 -> 42 -> 56 days), the version that first
// disagreed did not give today's number: say both (review, bug 1).
const twice = (f) => { const d = f.since?.firstWrong?.days; return d != null && f.labelDays != null && d !== f.labelDays ? d : null; };
const sinceWords = (f) => {
  const w = f.since?.firstWrong; if (!w) return '';
  const d = twice(f);
  return d != null ? ` today; version ${w.version} (${w.date}) first changed it, to ${days(d)}` : ` since version ${w.version} (${w.date})`;
};

/** What to say when a page has no storage numbers: name a line Perse skipped, if any (review). */
// The same, when the page has other numbers: one line under the cards.
const WHY_NOT = {
  temperature: 'a temperature Perse could not match to one line of the label',
  copy: 'the same number as one that was wrong on this page: read this line by hand',
  dates: 'the days between them are the time that was wrong on this page: count them again by hand',
  elapsed: 'a length of time, not a storage limit',
  abroad: 'from another country\'s label; Perse checks FDA labels',
};

const SEEN_SHOWN = 3;

export function seenNote(unread) {
  const u = (unread ?? []).slice(0, SEEN_SHOWN);
  const left = (unread ?? []).length - u.length;
  if (left > 0) return `${seenNote(u)} And ${plural(left, 'more line')} like ${left === 1 ? 'it' : 'these'}.`;
  if (!u.length) return '';
  if (u[0].why === 'nameless') return `Perse saw ${u.map((x) => x.raw).join(', ')} in ${u.length === 1 ? 'a line' : 'lines'} about storage, but no medicine it knows by name there, so it did not check ${u.length === 1 ? 'it' : 'them'}.`;
  const other = u.filter((x) => x.why).map((x) => `${x.product} and ${x.raw} (${WHY_NOT[x.why]})`);
  const words = u.filter((x) => !x.why);
  if (other.length) return [seenNote(words), `${words.length ? 'Also seen' : 'Seen'}, not checked: ${other.join('; ')}.`].filter(Boolean).join(' ');
  const list = u.map((x) => `${x.product} and ${x.raw}`).join('; ');
  return `Seen, not checked: ${list}, in ${u.length === 1 ? 'a line' : 'lines'} with no storage words, so Perse did not check ${u.length === 1 ? 'it' : 'them'}. Add the storage words (for example "at room temperature for 14 days") to have it checked.`;
}

/** "Not read: 2 pictures and 1 file; numbers in them were not checked." */
export function hiddenNote(hidden) {
  const parts = Object.entries(hidden ?? {}).map(([k, n]) => plural(n, k));
  if (!parts.length) return '';
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return `Not read: ${list}. Numbers in them were not checked.`;
}

export function emptyNote(unread, what = 'this page', hidden = null) {
  const u = (unread ?? [])[0];
  const h = hiddenNote(hidden);
  if (u?.why) return `Perse found no storage limit to check on ${what}. ${seenNote(unread)}${h ? ` ${h}` : ''}`;
  // Something was found: "none were found" beside it contradicted itself (review 35).
  if (u) return `Perse checked no storage number on ${what}. Perse saw ${u.product} and ${u.raw} in a line with no storage words (such as "stored", "room temperature", "discard" or "after opening"), so it did not check that line.${h ? ` ${h}` : ''}`;
  return h ? `No storage numbers were found in the text of ${what}. ${h}` : `No storage numbers were found on ${what}.`;
}

/** One line a reader takes in at a glance (F4a); the rest goes under "Why". */
// When the risk is the room, not the days, the card says so first: "8 days ->
// the label says 20" under "Wrong: patient risk" read as a bug (outside review
// 2026-12-07, Rystiggo).
export function headline(f) {
  const line = headlineOf(f);
  const t = f.temperature;
  if (!t || f.resolved || f.direction === 'looser_than_label' || ['current', 'warmer_than_label', 'beyond_label', 'dismissed'].includes(f.verdict)) return line;
  if (/^WRONG_FOR_EVERY_/.test(f.code ?? '')) return `Too warm: the page allows up to ${t.page}; no label it could mean allows more than ${t.label}.`;
  return `Too warm: the page allows up to ${t.page}; the label, up to ${t.label}. ${line}`;
}

function headlineOf(f) {
  const raw = f.raw ?? 'This number';
  if (f.resolved) return `${raw}: checked by a person, ${f.resolved.outcome}.`;
  const v = f.label?.version != null ? ` (label version ${f.label.version})` : '';
  switch (reasonKey(f)) {
    case 'current': return `${raw} matches the label${v}.`;
    case 'stale': if (f.cited?.fits === 'all' && f.labelDays != null) return `${raw} was right for the ${f.cited.said} label the page cites; the label says ${days(f.labelDays)}${sinceWords(f)}.`;
      return f.labelDays != null
      ? `${raw} → the label says ${days(f.labelDays)}${sinceWords(f)}.`
      : `${raw}: the label no longer gives it${f.since?.firstWrong ? ` since version ${f.since.firstWrong.version} (${f.since.firstWrong.date})` : ''}.`;
    case 'right_for_another_line': return f.labelDays != null ? `${raw} → the label says ${days(f.labelDays)}; ${raw} is for another form.` : `${raw} is the label's number for another form.`;
    case 'right_for_another_condition': return f.labelDays != null ? `${raw} → the label says ${days(f.labelDays)}; ${raw} is for another condition.` : `${raw} is the label's number for another condition.`;
    case 'not_in_label': if (f.code === 'FREEZE') return `“${raw}” → the label says do not freeze.`;
      if (f.code === 'ROOM') return `“${raw}” → the label allows room temperature once in use.`;
      if (f.code === 'RETURN') return `“${raw}” → the label says do not return it to the refrigerator.`;
      if (f.code === 'CHILL') return `“${raw}” → the label says do not refrigerate once in use.`;
      return f.labelRange ? `${raw} → the label says ${f.labelRange[0] >= 1 ? showDays(f.labelRange[0]).replace(/ days?$/, '') : days(f.labelRange[0])} to ${days(f.labelRange[1])}, depending on the form.` : f.labelDays != null ? `${raw} → the label says ${days(f.labelDays)}.` : `${raw}: the label gives no such number for this form.`;
    case 'warmer_than_label': if (f.code === 'TOO_WARM_FOR_ANY') return `Too warm: the page allows ${f.temperature?.over ? 'above' : 'up to'} ${f.temperature?.page}; the label never allows more than ${f.temperature?.label}.`;
      return f.code === 'TEMP_ONLY' ? `${f.temperature?.over ? 'Above' : 'Up to'} ${f.temperature?.page ?? raw} → the label says up to ${f.temperature?.label}.` : `${raw}: the days match, but the page allows warmer than the label.`;
    case 'beyond_label': return `${raw} is beyond the label${f.labelDays != null ? ` (it says ${days(f.labelDays)})` : ''}, as the page itself says.`;
    case 'dismissed': return `${raw}: marked "not a drug number".`;
    default:
      if (f.code === 'PRODUCT_AMBIGUOUS' && f.family) {
        const n = f.family.right.length + f.family.wrong.length + f.family.unsure.length;
        if (!f.family.right.length) return `${raw} is wrong for ${f.family.wrong.length} of ${n} products named "${f.product?.name ?? 'this'}", and Perse could not settle the rest: check by hand.`;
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
  if (f.kinds && !f.resolved) {
    return [
      ...f.kinds.right.map((name) => ({ name, outcome: 'right', text: `${name}: ${f.raw} is right` })),
      ...f.kinds.wrong.map((w) => ({ name: w.name, outcome: 'wrong', text: `${w.name}: label says ${days(w.labelDays)}` })),
    ];
  }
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
    const x = by.get(k) ?? { product: f.product?.name ?? 'a product', version: f.since.firstWrong.version, date: f.since.firstWrong.date, from: f.raw, to: f.since.firstWrong.days ?? f.labelDays, now: f.labelDays, pages: new Set() };
    x.pages.add(String(f.pageId));
    by.set(k, x);
  }
  return [...by.values()]
    .sort((a, b) => b.pages.size - a.pages.size || a.product.localeCompare(b.product))
    .map((x) => {
      const n = x.pages.size;
      return { ...x, pages: n, text: `${x.product}: label version ${x.version} (${x.date}) changed ${x.from}${x.to != null ? ` to ${days(x.to)}` : ''}${x.now != null && x.to != null && x.now !== x.to ? ` (${days(x.now)} today)` : ''}; ${n} ${n === 1 ? 'page still says' : 'pages still say'} ${x.from}.` };
    });
}

// The products a line names when it gives one number for several of them ("Lantus and Toujeo pens: 28 days").
const familyNames = (f) => {
  const names = f.family ? [...(f.family.right ?? []), ...(f.family.wrong ?? []).map((w) => w.name), ...(f.family.unsure ?? [])] : [];
  return names.length ? names.join(', ') : null;
};
export const productName = (f, none = 'product not identified') => f.product?.name ?? familyNames(f) ?? none;

// One row of the label-history table: what changed, when, and the label's own
// words before and after (dates are DailyMed publication dates).
const span = (n) => (n < 1 ? `${Math.round(n * 24)} hours` : days(n));
export function changeRow(c) {
  const notes = [
    c.republished ? 'an older label published again' : '',
    c.gap ? `DailyMed no longer has every version between ${c.before.version} and ${c.version}` : '',
  ].filter(Boolean);
  return {
    what: `${c.product}: ${c.form}, ${c.condition}`,
    change: `${span(c.from)} → ${span(c.to)}`,
    version: `version ${c.version} (${c.date})${notes.length ? `, ${notes.join('; ')}` : ''}`,
    words: `Version ${c.before.version}: “${c.before.quote}” Version ${c.version}: “${c.quoteAfter}”`,
  };
}

/**
 * Rows that would look the same (same page, product and number): for each, the
 * sentence it comes from, so a person can tell them apart. Others get null.
 */
export function whereOnPage(list) {
  const key = (f) => `${f.pageId}|${f.product?.setId ?? f.product?.name ?? ''}|${f.raw}`;
  const n = new Map();
  for (const f of list) n.set(key(f), (n.get(key(f)) ?? 0) + 1);
  return list.map((f) => (n.get(key(f)) > 1 && f.excerpt ? `In "${f.excerpt}": ` : null));
}

/** Ask an administrator about comments to page owners, until someone has chosen either way. */
export const asksOwners = (settings) => settings?.canAdmin === true && settings.notify?.on !== true && !settings.notify?.at;

/** The overview's one "Next:" line: the next thing to try, from data already loaded. */
export function nextStep(data, made = null) {
  if (!data?.numbers && made?.ok) return `Perse is checking the ${made.pages ?? 'new'} sample pages now (about a minute); this page reads the counts again by itself.${made.start?.title ? ` Meanwhile, open “${made.start.title}”.` : ''}`;
  if (!data?.numbers) return 'Create the sample below. It writes six short pages and tells you which one to open first.';
  if (data.open?.length) return "Open a page under Needs attention and click Perse under its title: it shows why the number is wrong and offers the label's number.";
  return 'Label changes → Replay shows what happens to your pages the day an FDA label changes.';
}

/** Numbers past the stored list: never called right when some are not (review 26). */
export function notShownLine(rec) {
  const n = rec.notShown, w = rec.notShownWrong ?? 0;
  if (!w) return `${n} more ${n === 1 ? 'number' : 'numbers'} on this page ${n === 1 ? 'is' : 'are'} not listed; none of them ${n === 1 ? 'is' : 'are'} wrong.`;
  return `${n} more ${n === 1 ? 'number' : 'numbers'} on this page ${n === 1 ? 'is' : 'are'} not listed, and ${w} of them ${w === 1 ? "doesn't" : "don't"} match the label. Fix the ones above, and the rest appear after the next check.`;
}
