// The form resolver: given a number written on a page, work out which form(s)
// of the product and which label line(s) it is about. When the page does not
// say enough to pick one answer, the result is "Needs Manual Verification",
// never a guess.

import { findDurations, sameDays, showDays } from './durations.js';
import { findForms, saysAgain, compatible, describeForm, formKey } from './forms.js';
import { detectCondition, detectOnPage, fillCondition, conditionFits, describeCondition } from './conditions.js';
import { findStrengths } from './strengths.js';
import { findCeilings } from './temperature.js';

export const STATUS = {
  CURRENT: 'current',
  MISMATCH: 'mismatch',
  NEEDS_MANUAL: 'needs_manual_verification',
};

const segmentsOf = (text) => {
  const out = [];
  let start = 0;
  for (const m of text.matchAll(/[|;\n]|\.\s+(?=[A-Z])/g)) {
    out.push([start, m.index]);
    start = m.index + m[0].length;
  }
  out.push([start, text.length]);
  return out;
};

/**
 * The page's condition for the number at `at`: read the smallest piece of text
 * around the number first, then widen (its cell, the cell before, the whole
 * text) only for what is still unsaid.
 */
// "Refrig. until open; discard after 6 wks": the refrigerator is for before
// opening, and the number after it counts from opening (chart audit S, Xalatan).
const UNTIL_OPEN = /\b(?:store\s+|keep\s+)?(?:refrig(?:erate|erated)?\.?|in\s+(?:the\s+)?(?:refrigerator|fridge))\s+until\s+(?:first\s+)?(?:open(?:ed|ing)?|used?|ready\s+to\s+use)\b/gi;

function pageCondition(text, at) {
  let untilOpen = false;
  text = text.replace(UNTIL_OPEN, (m) => {
    untilOpen = true;
    return 'opened'.padEnd(m.length); // what follows counts from opening
  });
  const own = untilOpen ? pageConditionOf(text, at, true) : null;
  const cond = pageConditionOf(text, at);
  // Wider text ("REFRIGERATE? YES") cannot put the opened product back in the fridge.
  return own ? { use: cond.use, temp: own.temp } : cond;
}

// "Prolia - 14 days RT ; Forteo - 28 days from first use" (line breaks): a later item with its own
// number speaks for itself, not for this one.
const TIMED = /\b\d+\s*(?:days?|weeks?|months?|hours?|hrs?|d|h)\b/i;
const withoutLaterItems = (text, at) => {
  const end = text.indexOf(' ; ', at);
  return end < 0 ? text : text.slice(0, end) + text.slice(end).split(' ; ').filter((x) => !TIMED.test(x)).join(' ; ');
};

// "May be returned to the fridge after being out for 4 days", "Put it back in the refrigerator within 4
// days": the days are the time out, so the fridge it goes back to is not where they run (not "once back in
// the fridge, use it within 7 days" or "returned to the refrigerator for up to 60 days").
const BACK_IN = /(?<!\b(?:once|after|when|when it['’]s|once it['’]s|while)\s(?:[\w®-]+\s){0,5})\b(?:(?:return|put|place|move)(?:ed|d|s|ned|ing)?|goes?|going|pop|stick)\b(?=[^.;,|]{0,60}\b(?:back|return\w*)\b|(?<=\breturn(?:ed|s|ing)?))[^.;,|]{0,60}?\b(?:in|into|to)\s+(?:the\s+|your\s+|a\s+)?(?:refrigerat(?:or|ion)|fridge)\b(?!(?:\s+(?!after|if|within|when|once|while)[\w-]+){0,4}\s+(?:for|and)\b)/gi;
const timeOut = (s) => s.replace(BACK_IN, 'out of the fridge');

export function pageConditionOf(whole, place, cellOnly = false) {
  // Same words, a different length: the place moves with what stands before it.
  const text = timeOut(whole);
  const at = text === whole ? place : timeOut(whole.slice(0, place)).length;
  const segs = segmentsOf(text);
  const i = Math.max(0, segs.findIndex(([s, e]) => at >= s && at <= e));
  const [s, e] = segs[i];
  const seg = text.slice(s, e);
  const local = at - s;
  // "RT: 30d - fridge: until expiry": a dash before the next "name:" ends the first value.
  const clauses = seg.replace(/ [-–] (?=[\w ]{2,20}:)/g, ' ; ').split(/,|;|:|\bor\b/);
  let pos = 0;
  let clause = seg;
  for (const c of clauses) {
    if (local >= pos && local <= pos + c.length) { clause = c; break; }
    pos += c.length + 1;
  }
  let cond = detectOnPage(clause);
  // "For insulin pump use, the total in-use time is 19 days": a pump, prepared
  // or shipping context earlier in the sentence governs the clause after it.
  const before = clause === seg ? { use: null } : detectOnPage(seg.slice(0, pos));
  if (['reconstituted', 'shipping'].includes(before.use) && (cond.use == null || cond.use === 'in_use')) cond = { ...cond, use: before.use };
  // "If unopened but stored outside of refrigerated conditions, begin in-use
  // storage for a maximum of 18 days": the clock starts unopened, which the
  // label gives as its unopened room-temperature line (open tests, T3).
  if (cond.use === 'in_use' && before.use === 'unopened' && /\bbegin(?:s|ning)?\s+(?:the\s+)?in[- ]use\b/i.test(clause)) cond = { ...cond, use: 'unopened' };
  cond = fillCondition(cond, detectOnPage(seg));
  if (cellOnly) return cond;
  // Wider text lends its use (unopened / in use) only when it is about the
  // same temperature: in "Prior to use refrigerate. May be kept at room
  // temperature for up to 30 days" the room-temperature days are not "unopened".
  const lend = (wider, near = false) => {
    const w = detectOnPage(wider, near);
    if (cond.temp && w.temp && w.temp !== cond.temp) w.use = null;
    return fillCondition(cond, w);
  };
  // "Opened: 42 days | Unopened (fridge): until expiry": the other column's refrigerator is not this one's.
  const OTHER = { in_use: 'unopened', unopened: 'in_use' };
  const rivals = (part) => OTHER[cond.use] !== undefined && detectOnPage(part, false).use === OTHER[cond.use];
  const inRow = i > 0 && text[segs[i - 1][1]] === '|';
  if (i > 0 && !(inRow && rivals(text.slice(...segs[i - 1])))) cond = lend(text.slice(...segs[i - 1]), inRow);
  // "Yesintek syringe: up to 30 days at room temperature. Diluted infusion bag: 4 hours": the mixture's own sentence, with its own time, says nothing about the syringe.
  const mixtures = segs.slice(i + 1).filter(([a, b]) => TIMED.test(text.slice(a, b)) && detectOnPage(text.slice(a, b)).use === 'reconstituted');
  const spoken = mixtures.reduceRight((t, [a, b]) => t.slice(0, a) + t.slice(b), text);
  const cells = withoutLaterItems(spoken, at).split(' | ');
  return lend((cells.length > 1 ? cells.filter((c) => !rivals(c)) : cells).join(' | '));
}

/** Strengths named nearest the number: its clause, then its cell, then the cell before, then the whole text. */
function pageStrengths(text, at) {
  const segs = segmentsOf(text);
  const i = Math.max(0, segs.findIndex(([a, b]) => at >= a && at <= b));
  const seg = text.slice(...segs[i]);
  const own = findStrengths(seg);
  if (own.length) return own;
  const prev = i > 0 ? findStrengths(text.slice(...segs[i - 1])) : [];
  return prev.length ? prev : findStrengths(text);
}

/**
 * Of the lines for a form, the ones for the strength the page names. Lines
 * naming that strength beat lines naming none; a strength no line names
 * leaves the lines as they were (a person then decides).
 */
function forStrength(lines, strengths) {
  if (!strengths.length) return lines;
  const named = lines.filter((l) => (l.strengths ?? []).some((x) => strengths.includes(x)));
  if (named.length) return named;
  const plain = lines.filter((l) => !(l.strengths ?? []).length);
  return plain.length ? plain : lines;
}

const strengthNote = (l) => ((l.strengths ?? []).length ? ` ${l.strengths.join(', ')}` : '');

/** Forms named nearest the number: its clause, then its cell, then the whole text. */
// `listed`: forms found only by widening past the number's own segment are kept
// only if this label lists them, so "Enbrel prefilled syringe ... Xgeva: 14 days"
// in one paragraph does not lend Enbrel's syringe to Xgeva (P10 dry run, 2026-12-05).
// The clause around a number: split at commas, colons and "or". A clause with two
// numbers joined by "&" or "and" is split there too, so "28 days Vials & 14 days Pen"
// gives each number its own form (a public diabetes-medicines reference sheet, sweep 2026-12-09: the vial's 28 was
// read against the pen). "Pens & vials 28 days" (one number) stays whole.
// A "/" not between digits splits the same way: "vials - 42 days / pen - 28 days"
// (PharMerica 2023 sheet, sweep 2026-12-09); "70/30" and "Pens/vials 28 days" stay whole.
function clauseAt(seg, local) {
  let start = 0;
  for (const m of [...seg.matchAll(/,|:|\bor\b/g), { index: seg.length, 0: '' }]) {
    const c = seg.slice(start, m.index);
    if (local >= start && local <= m.index) {
      const parts = [];
      let from = 0;
      for (const j of [...c.matchAll(/&|\band\b|(?<!\d\s*)\/(?!\s*\d)/g), { index: c.length, 0: '' }]) { parts.push([from, j.index]); from = j.index + j[0].length; }
      const split = parts.length > 1 && parts.every(([a, b]) => /\d/.test(c.slice(a, b)));
      const hit = split ? parts.find(([a, b]) => local - start >= a && local - start <= b) : null;
      return hit ? c.slice(...hit) : c;
    }
    start = m.index + m[0].length;
  }
  return null;
}

function pageForms(text, at, listed = () => true) {
  const segs = segmentsOf(text);
  const i = Math.max(0, segs.findIndex(([a, b]) => at >= a && at <= b));
  const [s, e] = segs[i];
  // "Up to 30 days. (The 130 mg vial gets 30 days too.)": a later sentence with a number of its own keeps its form (set 4).
  const [, end] = sentenceAround(text, at);
  const upTo = (x, i) => `${x.slice(0, i)} ${x.slice(i).split(/(?<=[.!?])\s+|\n/).filter((y) => !findDurations(y).length).join(' ')}`;
  const seg = end < e ? upTo(text.slice(s, e), end - s) : text.slice(s, e);
  const own = clauseAt(seg, at - s);
  if (own != null) {
    const f = findForms(own);
    // "Mounjaro KwikPen: throw the pen away 30 days after": "the pen" is the KwikPen just named.
    const [from, to] = sentenceAround(text, at);
    const said = text.slice(from, to), named = f.length === 1 && !f[0].device ? findForms(said).filter((d) => d.device && d.kind === f[0].kind) : [];
    const h = named.length === 1 && said.includes(own) ? { ...f[0], start: said.indexOf(own) + f[0].start } : null;
    if (h && saysAgain(said, named[0], h, [...named, h])) return named;
    if (f.length) return f;
  }
  const f = findForms(seg);
  if (f.length) return f;
  // Inside the number's own sentence or table row (cells split by "|"), a form
  // counts as found, even one this label no longer lists (a dropped form).
  const [rs, re] = sentenceAround(text, at);
  const prevCell = i > 0 && segs[i - 1][0] >= rs ? findForms(text.slice(...segs[i - 1])) : [];
  if (prevCell.length) return prevCell;
  const row = findForms(text.slice(rs, re));
  if (row.length) return row;
  // Past it, another sentence may be about another product: keep only forms this label lists.
  const prev = i > 0 ? findForms(text.slice(...segs[i - 1])).filter(listed) : [];
  if (prev.length) return prev;
  return findForms(upTo(text, re)).filter(listed);
}

// The sentence or table row around `at`: split at line breaks and sentence ends, not at "|" or ";".
function sentenceAround(text, at) {
  let start = 0;
  for (const m of text.matchAll(/\n|\.\s+(?=\(?[A-Z])/g)) {
    if (m.index >= at) return [start, m.index];
    start = m.index + m[0].length;
  }
  return [start, text.length];
}

// Mixes and strengths in a product name ("Mix 50/50", "70/30", "U-500"): a page
// about one must not be checked against the label of another.
// Lookarounds, not \b: labels write "Mix75/25" with no space.
const VARIANT = /(?<!\d)(\d{2})\s*\/\s*(\d{2})(?!\d)|\bU-?\s?(100|200|300|500)(?!\d)/gi;
const variants = (t) => [...t.matchAll(VARIANT)].map((m) => (m[1] ? `${m[1]}/${m[2]}` : `U-${m[3]}`));

function findNumber(text, days) {
  const hit = findDurations(text).find((d) => sameDays(d.days, days));
  if (hit) return hit.start;
  const bare = text.search(new RegExp(`\\b${days}\\b`));
  return bare >= 0 ? bare : 0;
}

/** Lines that apply to one form under the page's condition. Lines naming the form beat lines naming none. */
// A label line that does not say opened or unopened, fridge or room, counts for
// a page that says one only when the label speaks of it somewhere. "Xgeva vial:
// once opened, up to 30 days" is not the label's 30 days out of the fridge (a
// single-dose vial), and "Forteo pen: 28 days at room temperature" is not its
// "throw away 28 days after first use" (kept in the fridge throughout). Post-mortem,
// round 8, 2026-12-07: both were called right, and so were lines for at least 20 more medicines.
// The label speaks of a condition in a storage line, or in a sentence of its
// How Supplied text with no day count ("After first use, BYETTA can be kept at
// a temperature not to exceed 77°F").
export function silentAxes(cond, label) {
  // "Minimize the time out of the refrigerator" (Forteo) is not leave to keep it
  // at room temperature: a sentence of that text counts for room temperature
  // only with a limit (77°F) or the words themselves.
  const sentence = (t) => {
    const c = detectCondition(t);
    return ['rt', 'any'].includes(c.temp) && !findCeilings(t).length && !/room temperature|\bambient\b/i.test(t) ? { ...c, temp: null } : c;
  };
  const told = [...label.lines.map((l) => l.condition ?? {}), ...String(label.nameText || '').split(/(?<=[.;•])\s+/).map(sentence)];
  const says = (axis, vals) => told.some((c) => vals.includes(c?.[axis]));
  return {
    use: cond.use === 'in_use' && !says('use', ['in_use', 'any']),
    temp: cond.temp === 'rt' && !says('temp', ['rt', 'any']),
  };
}

// Only words in the number's own sentence make an axis silent: "Opened Toujeo
// pen: 8 weeks. Prolia: up to 14 days" does not make Prolia's line about opening.
function linesFor(form, cond, label, own = cond) {
  const silent = silentAxes({ use: ['in_use'].includes(own.use) ? cond.use : null, temp: ['rt', 'any'].includes(own.temp) ? cond.temp : null }, label);
  const fit = label.lines.filter((l) => conditionFits(cond, l.condition) && !(silent.use && l.condition?.use == null) && !(silent.temp && l.condition?.temp == null));
  // "Once you start using a pen ... 28 days": among the lines for the page's form,
  // one that says in use beats one that names no use ("store at room temperature
  // for up to three months"); Gonal-f RFF Redi-ject, a hospital's fertility page,
  // 2026-12-09. Per form: Levemir's vial line must not hide its pen's line.
  // The lines set aside are remembered, so "any form" is not claimed for them.
  const prefer = (ls) => {
    if (!(own.use && own.use !== 'any' && ls.some((l) => l.condition?.use === own.use))) return ls;
    // Only a line whose forms the use-specific lines cover: Mounjaro's single-dose
    // vial line (no use named) is not covered by its multi-dose vial's "unopened" line.
    const said = ls.filter((l) => l.condition?.use === own.use).flatMap((l) => l.forms);
    const covered = (l) => !l.forms.length || l.forms.every((f) => said.some((g) => compatible(f, g)));
    // A single-dose syringe has no "after first use": Ozempic's 28 days for the syringe is no
    // rival of the pen's 56 days "after first use".
    const doses = (k) => (label.inventory ?? []).filter((i) => i.kind === k).map((i) => i.dose).filter(Boolean);
    const oneUse = (l) => own.use === 'in_use' && l.forms.length > 0 && l.forms.every((f) => (f.dose ?? 'single') === 'single' && doses(f.kind).length > 0 && doses(f.kind).every((x) => x === 'single'));
    const kept = ls.filter((l) => l.condition?.use != null || !(covered(l) || oneUse(l)));
    if (kept.length < ls.length) kept.setAside = true;
    return kept;
  };
  const named = form ? fit.filter((l) => l.forms.some((f) => compatible(form, f))) : [];
  // A page that names a device ("FlexTouch") is about the lines for that device,
  // not also the label's lines for pens in general (Wegovy: single-dose pens
  // 28 days, FlexTouch 56; found 2026-12-05 when the answer gave no number).
  const sameDevice = form?.device ? named.filter((l) => l.forms.some((f) => f.device === form.device)) : [];
  if (sameDevice.length) return prefer(sameDevice);
  if (named.length) return prefer(named);
  if (!form) return prefer(fit); // page names no form: every line for the condition counts
  return prefer(fit.filter((l) => l.forms.length === 0));
}

const lineView = (l) => ({ id: l.id, section: l.section, quote: l.quote, values: l.values, condition: l.condition, forms: l.forms.map(describeForm), strengths: l.strengths ?? [] });

/**
 * @param {{text:string, days:number, at?:number}} claim  the page text, the number (in days) and where it sits
 * @param {ReturnType<import('./spl.js').parseSpl>} label
 */
// "Enbrel 14 days" with no form named: say which forms the number is right for
// and what the label gives the others, instead of only listing every line (C10,
// 2026-12-05: Rovo wrote "Enbrel ... up to 14 days"; 14 is the dose tray's and
// multiple-dose vial's number, 30 the syringe's, SureClick's, vial's and cartridge's).
// Only when every line names its forms, under one condition, with no strength.
function formSplit(lines, days) {
  if (!lines.length || lines.some((l) => !l.forms.length || l.strengths.length)) return null;
  if (new Set(lines.map((l) => describeCondition(l.condition))).size !== 1) return null;
  const fits = (l) => l.values.some((v) => sameDays(v, days));
  const right = lines.filter(fits);
  const wrong = lines.filter((l) => !fits(l));
  if (!wrong.length) return null;
  const forms = (ls) => [...new Set(ls.flatMap((l) => l.forms))].join(', ');
  const byValue = new Map();
  for (const l of wrong) {
    const k = l.values.map(showDays).join(' / ');
    byValue.set(k, [...new Set([...(byValue.get(k) ?? []), ...l.forms])]);
  }
  const gives = [...byValue].map(([v, f]) => `${v} for ${f.join(', ')}`).join('; ');
  const head = right.length
    ? `${showDays(days)} is right only for ${forms(right)}; the label gives ${gives}.`
    : `${showDays(days)} is not what the label gives for any form: ${gives}.`;
  return `${head} The page does not say which form it means.`;
}

// What the label gives each kind the page could mean: "Zepbound pen: 21 days" is
// right for the single-dose pen and 30 for the KwikPen. Null unless every kind has
// one number and no two kinds overlap ("pen" could be the FlexTouch pen).
function kindSplit(lines, days, form) {
  if (lines.some((l) => !l.forms.length || l.strengths?.length)) return null;
  const by = new Map();
  for (const l of lines) {
    for (const f of l.forms.filter((x) => !form || compatible(form, x))) {
      const k = by.get(describeForm(f)) ?? { form: f, values: new Set() };
      l.values.forEach((v) => k.values.add(v));
      by.set(describeForm(f), k);
    }
  }
  const all = [...by].map(([name, k]) => ({ name, ...k }));
  if (all.length < 2 || all.some((k) => k.values.size !== 1)) return null;
  if (all.some((a, i) => all.slice(i + 1).some((b) => compatible(a.form, b.form)))) return null;
  const kinds = all.map((k) => ({ name: k.name, labelDays: [...k.values][0] }));
  return { right: kinds.filter((k) => sameDays(k.labelDays, days)).map((k) => k.name), wrong: kinds.filter((k) => !sameDays(k.labelDays, days)) };
}

// "30 days for KwikPen; 14 days for vial"
function kindsGive(wrong) {
  const by = new Map();
  for (const k of wrong) by.set(showDays(k.labelDays), [...(by.get(showDays(k.labelDays)) ?? []), k.name]);
  return [...by].map(([v, names]) => `${v} for ${names.join(', ')}`).join('; ');
}

// "Humulin N: refrigerated, in use, 31 days": 31 is the vial's number; the label
// gives the KwikPen an in-use time only at room temperature (its row says "Do not
// refrigerate"). With no form named, the number is not right for every form
// (found 2026-12-09 in a published insulin chart).
function formsLeftOut(lines, cond, label) {
  if (!cond.use || cond.use === 'any' || !cond.temp || cond.temp === 'any') return [];
  if (!lines.length || lines.some((l) => !l.forms.length)) return [];
  const covered = lines.flatMap((l) => l.forms);
  const by = new Map();
  for (const l of label.lines) {
    const c = l.condition ?? {};
    if (c.use !== cond.use || !c.temp || c.temp === 'any' || c.temp === cond.temp) continue;
    for (const f of l.forms) if (!covered.some((g) => compatible(f, g)) && !by.has(describeForm(f))) by.set(describeForm(f), l);
  }
  return [...by].map(([name, l]) => ({ name, line: l }));
}

// The patient leaflet's sentence with the page's number, for a form the storage section gives none for.
const leafletLine = (label, days, forms) => (label.leaflet ?? []).find((l) => l.values.some((v) => sameDays(v, days)) && (!l.kinds.length || !forms.length || forms.some((f) => l.kinds.includes(f.kind))))?.quote ?? null;

// The label's sentence about the mixture, when it does not call it one ("from the start of the preparation"): shown, so "no number" is not all it says.
const preparedNote = (label, cond, forms) => {
  const l = cond.use === 'reconstituted' && label.lines.find((x) => !x.condition?.use && x.values.some((v) => v < 2) && /\b(?:preparation|infusion|dilut\w+|puncturing)\b/i.test(x.quote) && (!cond.temp || !x.condition?.temp || x.condition.temp === cond.temp) && (!forms.length || !x.forms.length || forms.some((f) => x.forms.some((y) => y.kind === f.kind))));
  return l ? ` The nearest sentence in it: "${l.quote}"` : '';
};

function silentNote(cond, label) {
  const s = silentAxes(cond, label);
  if (s.use) return ' It never speaks of the medicine once opened, so its own numbers are not offered in place of this one.';
  if (s.temp) return ' It never allows room temperature, so its own numbers are not offered in place of this one.';
  return '';
}

// "Discard if not administered within 8 hours", copied word for word from the part
// of a label about a mixed dose, does not say "mixed"; the label line it copies does.
const asQuoted = (claim, label) => {
  const flat = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const page = flat(claim.text);
  const l = label.lines.find((x) => x.condition?.use === 'reconstituted' && x.values.some((v) => sameDays(v, claim.days)) && flat(x.quote).length >= 25 && page.includes(flat(x.quote)));
  return l && !detectCondition(claim.text).use ? { ...claim, text: `reconstituted | ${claim.text}`, at: (claim.at ?? findNumber(claim.text, claim.days)) + 16 } : claim;
};

export function resolveClaim(asked, label) {
  const claim = asQuoted(asked, label);
  const { text, days } = claim;
  const at = claim.at ?? findNumber(text, days);
  const reasons = [];
  const base = { label: { setId: label.setId, version: label.version, effectiveDate: label.effectiveDate }, days };

  const pageVariants = new Set(variants(text));
  const labelVariants = new Set(variants(label.nameText ?? label.title ?? ''));
  // Compare mixes with mixes and strengths with strengths.
  const clash = (kind) => {
    const p = [...pageVariants].filter(kind), l = [...labelVariants].filter(kind);
    return p.length && l.length && !p.some((v) => l.includes(v)) ? [p, l] : null;
  };
  const wrongVariant = clash((v) => v.includes('/')) ?? clash((v) => v.startsWith('U-'));
  if (wrongVariant) {
    return {
      ...base,
      status: STATUS.NEEDS_MANUAL,
      code: 'PRODUCT_VARIANT_NOT_IN_LABEL',
      message: `The page is about ${wrongVariant[0].join(', ')}, but this label is for ${wrongVariant[1].join(', ')}.`,
      forms: [],
      candidates: [],
    };
  }

  const forms = pageForms(text, at, (f) => label.inventory.some((g) => compatible(f, g)));
  // "Fiasp FlexPen": the label names its pen (FlexTouch) and a bare "pen" in its prose;
  // a device the label never names is not in it (a public diabetes-medicines reference sheet, sweep 2026-12-09: the
  // number was read against the label's IV-bag line, "1 day").
  const otherDevice = (f) => f.device && label.inventory.some((g) => g.kind === f.kind && g.device) && !label.inventory.some((g) => g.kind === f.kind && g.device === f.device);
  const unknown = forms.filter((f) => otherDevice(f) || !label.inventory.some((g) => compatible(f, g)));
  if (unknown.length) {
    return {
      ...base,
      status: STATUS.NEEDS_MANUAL,
      code: 'FORM_NOT_IN_LABEL',
      message: `The page names ${[...new Set(unknown.map((f) => f.text))].join(', ')}, which this label does not list.`,
      leaflet: leafletLine(label, days, forms),
      forms: [],
      candidates: [],
    };
  }

  const cond = pageCondition(text, at);
  const own = detectOnPage(text.slice(...sentenceAround(text, at)));
  const strengths = pageStrengths(text, at);
  // One target per distinct form the page names; none named means "whichever form", resolved together.
  const targets = forms.length
    ? [...new Map(forms.map((f) => [formKey(f), f])).values()]
    : [null];

  const perForm = targets.flatMap((form) => {
    const lines = forStrength(linesFor(form, cond, label, own), strengths);
    const values = [...new Set(lines.flatMap((l) => l.values))];
    const keptForms = !form && lines.setAside ? [...new Set(lines.flatMap((l) => l.forms.map(describeForm)))].join(', ') || null : null;
    const name = `${form ? describeForm(form) : keptForms ?? 'any form'}${strengths.length ? ` ${strengths.join(', ')}` : ''}`;
    if (lines.length === 0) {
      return { form: name, status: STATUS.NEEDS_MANUAL, code: 'NO_LINE', lines: [] };
    }
    if (values.length > 1) {
      const kinds = kindSplit(lines, days, form);
      // Too long for every kind, or too short for every kind: wrong whichever is meant.
      // Only when the sentence names a form or a condition: a trial's "1 and 2 months"
      // in Enbrel's own label names neither.
      if (kinds && !kinds.right.length && (form || own.use || own.temp) && new Set(kinds.wrong.map((k) => days > k.labelDays)).size === 1) {
        return kinds.wrong.map((k) => ({ form: k.name, status: STATUS.MISMATCH, value: k.labelDays, lines: lines.filter((l) => l.forms.some((f) => describeForm(f) === k.name)).map(lineView) }));
      }
      return { form: name, status: STATUS.NEEDS_MANUAL, code: form ? 'CONDITION_UNCLEAR' : 'FORM_UNCLEAR', lines: lines.map(lineView), ...(kinds?.right.length ? { kinds } : {}) };
    }
    const left = form ? [] : formsLeftOut(lines, cond, label);
    if (left.length) {
      return { form: name, status: STATUS.NEEDS_MANUAL, code: 'FORM_UNCLEAR', lines: [...lines, ...left.map((k) => k.line)].map(lineView), leftOut: { right: lines.flatMap((l) => l.forms.map(describeForm)), value: values[0], others: left } };
    }
    const value = values[0];
    if (sameDays(value, days)) return { form: name, status: STATUS.CURRENT, value, lines: lines.map(lineView) };
    return { form: name, status: STATUS.MISMATCH, value, lines: lines.map(lineView) };
  });

  const mismatches = perForm.filter((r) => r.status === STATUS.MISMATCH);
  const unclear = perForm.filter((r) => r.status === STATUS.NEEDS_MANUAL);

  if (mismatches.length) {
    // A wrong number may still be right for another line of the same label:
    // look first among lines for the same condition, then anywhere.
    const fitting = label.lines.filter((l) => conditionFits(cond, l.condition));
    const sameCondition = fitting.find((l) => l.values.some((v) => sameDays(v, days)));
    const other = sameCondition ?? label.lines.find((l) => l.values.some((v) => sameDays(v, days)));
    // Found among lines for the same condition: another form's number. Found
    // only elsewhere: the number belongs to another condition (opened, unopened ...).
    const otherKind = other ? (sameCondition ? 'form' : 'condition') : null;
    mismatches.forEach((r) => reasons.push(`${r.form}: the label says ${showDays(r.value)}, the page says ${showDays(days)}.`));
    if (other) reasons.push(`${showDays(days)} is what the label gives for another line${strengthNote(other) ? ` (${strengthNote(other).trim()})` : ''}: "${other.quote}"`);
    return {
      ...base,
      status: STATUS.MISMATCH,
      code: other ? 'RIGHT_FOR_ANOTHER_LINE' : 'DIFFERS_FROM_LABEL',
      message: reasons.join(' '),
      condition: describeCondition(cond),
      forms: perForm,
      otherLine: other ? { ...lineView(other), kind: otherKind } : null,
      candidates: [],
    };
  }

  if (unclear.length) {
    const u = unclear[0];
    const options = u.lines
      .map((l) => `${l.forms.join(', ') || 'all forms'}${strengthNote(l)} (${describeCondition(l.condition)}): ${l.values.map(showDays).join(' / ')}`)
      .filter((v, i, a) => a.indexOf(v) === i);
    const oneUse = u.code === 'NO_LINE' && label.singleUse && silentAxes({ use: own.use === 'in_use' ? cond.use : null, temp: null }, label).use;
    const message =
      oneUse
        // The label's answer to "how long once opened?".
        ? `The label says: "${label.singleUse}" It gives no number of days once opened.`
        : u.code === 'NO_LINE'
        ? `The label gives no number for ${u.form} ${describeCondition(cond)}.${silentNote({ use: own.use === 'in_use' ? cond.use : null, temp: ['rt', 'any'].includes(own.temp) ? cond.temp : null }, label)}${preparedNote(label, cond, forms)}`
        : u.code === 'FORM_UNCLEAR' && u.lines.every((l) => l.forms.length === 0)
          ? `The label gives more than one number here (${describeCondition(cond)}), and the page does not say which one it means: ${options.join('; ')}.`
          : u.leftOut
          ? `${sameDays(u.leftOut.value, days) ? `${showDays(days)} is right only for ${[...new Set(u.leftOut.right)].join(', ')}` : `The label gives ${showDays(u.leftOut.value)} for ${[...new Set(u.leftOut.right)].join(', ')}, not ${showDays(days)}`}; the label gives ${u.leftOut.others.map((k) => k.name).join(", ")} a time only ${describeCondition(u.leftOut.others[0].line.condition)}: "${u.leftOut.others[0].line.quote}". The page does not say which form it means.`
          : u.kinds
          ? `${showDays(days)} is right only for ${u.kinds.right.join(', ')}; the label gives ${kindsGive(u.kinds.wrong)}. The page does not say which ${forms.length ? 'kind' : 'form'} it means.`
          : u.code === 'FORM_UNCLEAR'
          ? formSplit(u.lines, days) ?? `The page does not say which form it means, and the label gives different numbers: ${options.join('; ')}.`
          : !strengths.length && new Set(u.lines.map((l) => l.strengths.join(','))).size > 1
            ? `The page does not say which strength it means for ${u.form}, and the label gives different numbers: ${options.join('; ')}.`
            : new Set(u.lines.map((l) => l.forms.join(','))).size > 1
              // "Mounjaro pen": the label's single-dose pen and KwikPen differ (review).
              ? `The page does not say which kind of ${u.form} it means, and the label gives different numbers: ${options.join('; ')}.`
              : `The page does not say enough about the condition for ${u.form}, and the label gives different numbers: ${options.join('; ')}.`;
    return { ...base, ...(oneUse ? { labelSays: true } : {}), ...(u.code === 'NO_LINE' ? { leaflet: leafletLine(label, days, forms) } : {}), status: STATUS.NEEDS_MANUAL, code: u.code, message, condition: describeCondition(cond), forms: perForm, candidates: u.lines, ...(unclear.length === 1 && perForm.length === 1 && u.kinds ? { kinds: u.kinds } : {}) };
  }

  return {
    ...base,
    status: STATUS.CURRENT,
    code: 'MATCHES_LABEL',
    message: `Matches the label for ${perForm.map((r) => r.form).join(', ')} (${describeCondition(cond)}).`,
    condition: describeCondition(cond),
    forms: perForm,
    candidates: [],
  };
}
