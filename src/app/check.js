// Checking one page: read it, find its storage numbers, give each a verdict,
// and store the result for the byline and the overview.

import { citedLabel, citedSentence } from './cited.js';
import { findClaims, UNREAD_MAX, unreadLines, hiddenParts, pageSegments } from '../page/claims.js';
import { findLimits, judgeLimit } from '../page/limits.js';
import { maybeOnePen, notedStillGood, sentenceOf, softly, statesKeeping, saysUsable, THROWN } from '../page/elapsed.js';
import { placer, cannotChange } from '../page/fix.js';
import { replacement } from '../page/number.js';
import { VERDICT, versionStrip, DIRECTION } from '../history/timeline.js';

const excerpt = (text, at, width = 140) => {
  const start = Math.max(0, at - width / 2);
  return (start > 0 ? '…' : '') + text.slice(start, start + width).trim() + (start + width < text.length ? '…' : '');
};

export { findingId } from './ids.js';
import { findingId } from './ids.js';
import { whenWritten, writtenStory } from './written.js';
import { RETRY_NOTE } from './retry.js';
import { findDurations, showDays } from '../resolver/durations.js';
import { matchPhrase, wrongCounts } from '../frontend/summary.js';

const FIX_VERDICTS = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE];

/**
 * The page says this number is not from the label ("data on file", "not in
 * the US Prescribing Information"). A number the label disagrees with is then
 * reported beside the label's own, not called wrong, and no fix is offered.
 */
export function beyondLabel(c, t) {
  const disagrees = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL].includes(t.verdict);
  if (!c.statedBeyond || !disagrees) return t;
  const label = t.current?.label?.version != null ? ` (label version ${t.current.label.version})` : '';
  const says = Number.isInteger(t.labelDays) ? `The label says ${showDays(t.labelDays)}${label}` : `The label gives a different number${label}`;
  return {
    ...t,
    verdict: VERDICT.BEYOND_LABEL,
    direction: null,
    labelVerdict: t.verdict,
    message: `The page says this is not from the label ("${c.statedBeyond}"), so Perse shows the label beside it and does not call it wrong. ${says}.`,
  };
}

// The line is about something else than the medicines Perse holds: its number is left alone.
const otherMessage = (x) => (/^(?:insulin|antibiotic|vaccine|tablet|capsule|cream|ointment|patch|eye|ear|gel|ice|cool|cold)/i.test(x)
  ? `This line is about "${x}", and Perse cannot tell which medicine that is, so it did not check the number.`
  : `This line is about ${x}, which is not one of the medicines Perse holds, so it did not check the number. A Confluence administrator can add it from DailyMed (Apps, Perse, Products).`);

// Why the label's number alone would not make a sentence right, in words a
// reader can act on (the card shows it where the fix button would be).
const STILL = {
  warmer_than_label: 'the sentence would still allow a warmer room than the label does',
  needs_manual_verification: 'Perse still could not tell which label line the sentence means',
  right_for_another_line: 'the sentence would still give the number for another form or condition',
};
// "Ajovy: 30 days out of the fridge, same as the cholesterol shots": with 7 in its place the comparison would be false.
const LIKE_OTHERS = /\b(?:same as|just like|similar to|as with|like (?:all|most|many|every|the other|our other|any other))\s+(?!(?:in|at|on|for|before|after|when|if|it|that|this|you|always|usual|last|the (?:label|fridge|refrigerator|limit|vial|pen|syringe)s?)\b)/i;
const WORKED_DATE = /\b(?:until|till|by|on|before)\s+(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?)?(?:jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]*\b(?!\s+(?:19|20)\d\d\b)/i;
export const stillWrong = (days, verdict) => `Change it by hand: with ${days} days in its place, ${STILL[verdict] ?? 'the sentence would still not match the label'}.`;

/**
 * The fix gate: Perse offers "Use the label's N days" only when the sentence,
 * with N in its place, checks as right. "Up to 30°C (86°F) for up to 7 days"
 * with the label's 30 days put in would allow 30 days at 86°F, warmer than
 * the label. Returns null when the fix holds, else why it is not offered.
 */
export async function fixGate(c, t, labels, place = null) {
  if (!FIX_VERDICTS.includes(t.verdict) || !t.direction || t.labelDays == null) return null;
  if (!Number.isInteger(t.labelDays)) return `The label says ${showDays(t.labelDays)}. Change it by hand.`;
  if (c.besideElapsed) return 'Change it by hand: the same sentence says how long the medicine has been out and what to do, and that part would still disagree with the label.';
  // A longer limit is never offered over a number today's label also gives for the same form, or for no
  // form in particular: which of the two the sentence means is a person's call (review 26).
  if (t.direction === DIRECTION.STRICTER) {
    const also = await labels.alsoGives(c, c.product.setId);
    if (also) return `Change it by hand: today's label also gives ${showDays(c.days)}, in "${also.slice(0, 160)}", so check which of the two this sentence means.`;
  }
  if (c.sharedWith) return `Change it by hand: the page gives this number for ${c.sharedWith} too, and ${showDays(t.labelDays)} may be wrong there.`;
  // "25 days at room temp, so within the 30-day limit": with 20 in its place, 25 days would not be within it.
  const said = sentenceOf(c.text, c.at, c.at + c.raw.length);
  const lead = said.s.slice(0, said.at);
  if (/\b(?:inside|within|under|below|short of)\s+(?:the|its|our|that)\s+(?:[\w'’-]+\s+){0,2}$/i.test(lead) && findDurations(lead).some((x) => x.days > t.labelDays)) return 'Change it by hand: the same sentence says a longer time is within this limit, and that would no longer be true.';
  // "Out 25 days? Fine, the limit is 30 days.": the answer before the limit would be false.
  const asked = /[^.?!]*\?\s*(?:(?:yes|fine|ok(?:ay)?|sure|no problem|still (?:good|fine|ok(?:ay)?))\b[^.?!]*)$/i.exec(c.text.slice(0, c.at));
  if (asked && findDurations(asked[0]).some((x) => x.days > t.labelDays && x.days <= c.days)) return 'Change it by hand: the answer just before it is for a longer time, and that would no longer be true.';
  // "30 days, that is until 31 January if taken out on 1 January"; "30 days (not 20 days)".
  const rest = said.s.slice(said.at + c.raw.length);
  if (WORKED_DATE.test(rest)) return 'Change it by hand: the same sentence works out a date from this number.';
  if (findDurations(rest).some((x) => x.days === t.labelDays && /\bnot\s+(?:just\s+|only\s+)?$/i.test(rest.slice(0, x.start)))) return `Change it by hand: the same sentence says "not ${showDays(t.labelDays)}".`;
  if (LIKE_OTHERS.test(sentenceOf(c.text, c.at, c.at + c.raw.length).s)) return `Change it by hand: the sentence says this is the same for another medicine, and with ${showDays(t.labelDays)} in its place that may be false.`;
  const cannot = place && !c.inTitle && cannotChange(place, c, t.labelDays);
  if (cannot) return cannot;
  const raw = replacement(c.raw, t.labelDays) ?? c.raw;
  // The resolver reads the day count at the number's place, so the claim with the
  // label's days is the changed sentence as the label check sees it.
  const after = { ...c, raw, days: t.labelDays };
  try {
    const t2 = await labels.verdict(after, c.product.setId);
    if (t2.verdict === VERDICT.CURRENT) return null;
    return stillWrong(t.labelDays, t2.verdict);
  } catch {
    return 'Perse could not check the changed sentence, so it does not offer to change it. Change it by hand.';
  }
}

// Words that report a number instead of giving it: "RxList says 30 days; the FDA label says 20".
const REPORTS = /\b(?:says?|said|claims?|claimed|states?|stated|told|asked|listed|lists|shows?|showed|quotes?|quoted|corrected|changed|fixed|wrong(?:ly)?|incorrect\w*|mistakes?|errors?|instead|(?:sheet|page|article|chart|we) had)\b/i;
// "Your page says Humira lasts 30 days", "a competitor's leaflet gives 30 days": another writer's number.
const ELSEWHERE = /\b(?:your\s+(?:\w+\s+){0,2}(?:pages?|articles?|sites?|websites?|charts?|answers?|FAQs?)|(?:(?:a|the|our)\s+)?(?:competitors?|rivals?)['’]?s?['’]?(?:\s+\w+){0,3}|(?:another|one other|some other|a different)\s+(?:\w+\s+){0,2}(?:pages?|sites?|websites?|compan(?:y|ies)|brands?|blogs?|clinics?|pharmac(?:y|ies)))\s+(?:still\s+|also\s+|now\s+|currently\s+)?(?:says?|said|gives?|gave|states?|stated|lists?|listed|shows?|showed|claims?|claimed)\b[^.;:,]*$/i;
const STORAGE_PAGE = /\bstor(?:e|ed|age|ing)\b|\bhow long\b|\bshelf[- ]life\b|\btemperatures?\b|\bstability\b|\blimits?\b/i;
// "Patients often keep them 30 days. That is too long.", "30 days at room temperature is too long"
// (not "more than 30 days is too long", where the 30 is the limit).
const TOO_FAR = /^(?:[^.;:,?!\d]*?|\s*,\s*(?:which|and that|but that)|[^.;:,?!\d]*[.;?!]\s*(?:that|this|it)?)\s*(?:(?:is|was|are|would be|['\u2019]s)\s+)?(?:(?:far|way|much)\s+)?too\s+(long|short)\b/i;
const PAST_IT = /\b(?:(?:more|longer|greater) than|over|beyond|past|exceed(?:s|ing)?|after)\s+$/i;
/** A number the page itself calls too long or too short is held against the label, never swapped (review 41). */
function calledTooFar(c, f) {
  const word = f && !PAST_IT.test(c.text.slice(0, c.at)) && TOO_FAR.exec(c.text.slice(c.at + c.raw.length))?.[1]?.toLowerCase();
  if (!word) return f;
  if (!f.direction || f.labelDays == null) return f.verdict === VERDICT.CURRENT ? { ...f, verdict: VERDICT.NEEDS_MANUAL, code: 'NOT_SAID_TO_KEEP', direction: null, message: `The page says ${c.raw} is too ${word}, and the label gives that same time. Read it by hand.` } : f;
  if (word === 'long' ? f.labelDays < c.days : f.labelDays > c.days) return null; // the page is right
  return { ...f, fixBlocked: `Change it by hand: the page says ${c.raw} is too ${word}, and that would still be said of the label's number.` };
}

/** The number is never called wrong when its sentence does not say how long the medicine keeps. */
function saidToKeep(c, f, title = '') {
  if (!f?.direction || c.soft || !FIX_VERDICTS.includes(f.verdict)) return f;
  const own = c.own ?? 0;
  const text = c.text.slice(own);
  // Under "Storage" or "How long it keeps" the same words are a line of a chart.
  if (Number.isInteger(f.labelDays) && !/ \| /.test(text) && !STORAGE_PAGE.test(`${c.heading ?? ''} ${title}`) && maybeOnePen(text, c.at - own, c.raw)) return { ...f, verdict: VERDICT.NEEDS_MANUAL, code: 'MAY_BE_ONE_PEN', direction: null, message: `This line does not say whether ${c.raw} is allowed: it may be a note about a ${f.product?.name ?? 'medicine'} that was out that long. If it states a limit, the label says ${showDays(f.labelDays)}: change it by hand.` };
  if (/ \| /.test(text) || statesKeeping(text, c.at - own, c.raw, /\?/.test(`${c.heading ?? ''} ${c.text.slice(0, own)}`))) return f;
  return { ...f, verdict: VERDICT.NEEDS_MANUAL, code: 'NOT_SAID_TO_KEEP', direction: null, message: `This sentence does not say that ${f.product?.name ?? 'the medicine'} keeps for ${f.raw}, so Perse does not judge the number. Read it by hand.` };
}

/**
 * "If it is out for 8 days or more, ask your pharmacist" under a 7-day label is right: the eighth day is
 * the first one past the limit. And a line that throws the medicine away later than the label does is told
 * so, not "allows longer" (review 38).
 */
function pastTheLimit(c, f) {
  if (f?.direction !== DIRECTION.LOOSER || !Number.isInteger(f.labelDays)) return f;
  const { s, at } = sentenceOf(c.text, c.at, c.at + c.raw.length);
  const before = s.slice(0, at), after = s.slice(at + c.raw.length);
  const thrown = THROWN.test(s);
  if (f.days === f.labelDays + 1 && /^\s*or (?:more|longer|over)\b/i.test(after) && (thrown || /\b(?:if|when|once)\b/i.test(before)) && !/\b(?:can|may|could)\s+(?:be|stay|sit)\b[^.;,]*$/i.test(before)) {
    return { ...f, verdict: VERDICT.CURRENT, direction: null, since: null, message: `${c.raw} or more is past the label's ${showDays(f.labelDays)}, as the line says.` };
  }
  return thrown ? { ...f, message: String(f.message).replace('The page allows longer than the label', 'The page has it thrown away later than the label does') } : f;
}

/**
 * A wrong number in a paragraph that also gives the label's own number and speaks of what someone
 * says, said or corrected: likely quoted. Changing it made a true sentence false, and the page then
 * read "right" (review 27). A person reads it; no change is offered. Rows state, so they stay.
 */
function quotedBeside(c, f, jobs) {
  if (!f?.direction || !FIX_VERDICTS.includes(f.verdict) || !Number.isInteger(f.labelDays)) return f;
  const own = c.text.slice(c.own ?? 0);
  // The reporting word stands in the number's own clause: "the label used to say 14 days, but the pen
  // can now be kept out for 30 days" gives the 30 itself.
  const at = c.at - (c.own ?? 0);
  const from = Math.max(...[...own.slice(0, at).matchAll(/[.;!?]\s|,?\s(?:but|however)\s/g)].map((m) => m.index + m[0].length), 0);
  const clause = own.slice(from).split(/[.;!?](?:\s|$)|,?\s(?:but|however)\s/)[0];
  if (/ \| /.test(own)) return f;
  if (ELSEWHERE.test(own.slice(from, at))) return { ...f, verdict: VERDICT.NEEDS_MANUAL, code: 'QUOTED_BESIDE', direction: null, message: `${f.raw} does not match the label's ${showDays(f.labelDays)}, but the sentence gives it as someone else's number. Read it by hand: change it only if this page itself gives this limit.` };
  if (!REPORTS.test(clause)) return f;
  const beside = jobs.some((j) => j.c !== c && j.c.index === c.index && j.c.days === f.labelDays && j.c.product?.setId === c.product?.setId)
    || findDurations(own).some((d) => d.days === f.labelDays && /\b(?:correct|chang|fix|updat|now|label)\w*\b[^.;]{0,40}$/i.test(own.slice(0, d.start)));
  if (!beside) return f;
  return { ...f, verdict: VERDICT.NEEDS_MANUAL, code: 'QUOTED_BESIDE', direction: null, message: `${f.raw} does not match the label, but the same paragraph also gives the label's ${showDays(f.labelDays)}, so it may only be quoted there. Read it by hand: change it only if the page itself gives this limit.` };
}

/** A finding for a temperature or a freezing line that stands without a number of days. Never a fix: a person rewrites the line. */
export function limitFinding(c, base, cur) {
  const j = judgeLimit(c, cur.label);
  if (!j) return null;
  const rec = {
    ...base,
    message: j.message,
    direction: null,
    labelDays: null,
    since: null,
    label: { version: cur.label.version, effectiveDate: cur.label.effectiveDate, title: cur.label.title },
    labelDate: cur.publishedDate ?? null,
    quotes: [j.quote].filter(Boolean),
    versionsRead: 1,
    ...(cur.stale ? { labelStale: cur.stale } : {}),
  };
  if (j.state === 'right') return { ...rec, verdict: VERDICT.CURRENT, code: c.kind === 'return' ? 'RETURN' : 'TEMP_ONLY' };
  if (j.state === 'ask') return { ...rec, verdict: VERDICT.NEEDS_MANUAL, code: { chill: 'CHILL', return: 'RETURN' }[c.kind] ?? 'TEMP_ONLY' };
  if (c.kind === 'chill') return { ...rec, verdict: VERDICT.NOT_IN_LABEL, code: 'CHILL' };
  if (c.kind === 'room') return { ...rec, verdict: VERDICT.NOT_IN_LABEL, code: 'ROOM', direction: 'stricter_than_label' };
  if (c.kind === 'return') return { ...rec, verdict: VERDICT.NOT_IN_LABEL, code: 'RETURN' };
  if (c.kind === 'freeze') return { ...rec, verdict: VERDICT.NOT_IN_LABEL, code: 'FREEZE' };
  return { ...rec, verdict: VERDICT.WARMER_THAN_LABEL, code: 'TEMP_ONLY', temperature: { page: j.page, ...(j.over ? { over: true } : {}), label: j.label, quote: j.quote } };
}

/**
 * A number that says how long a medicine has been out, in a sentence that draws
 * a conclusion from it ("out for 20 days: throw it away"). It is not the limit,
 * so when the label agrees with the conclusion it is left out. When it does not
 * ("out for 25 days: still good", label 14), the sentence is wrong, but its
 * number is never changed: a person rewrites it.
 */
export function softened(c, f) {
  const flagged = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL].includes(f?.verdict);
  // "14 days out; mark day 1 and discard on day 15", "Day 15: throw away": the day after the last good one.
  if (f && flagged && /^day\s+\d/i.test(c.raw) && c.days === f.labelDays + 1 && (THROWN.test(c.text.slice(0, c.at).split(/[.;]\s/).at(-1)) || new RegExp(String.raw`^\s*[:=–—-]*\s*(?:please\s+)?(?:${THROWN.source})`, 'i').test(c.text.slice(c.at + c.raw.length)))) return null;
  // "Humira left out for 15 days should be thrown out" (label: 14 days) is true.
  if (f && flagged && c.days === f.labelDays + 1 && /\b(?:left|kept|been|was|were|is|sat)\b[^.;]*\bfor\s+$/i.test(c.text.slice(0, c.at)) && THROWN.test(c.text.slice(c.at + c.raw.length).split(/[.;]\s/)[0])) return null;
  if (!c.soft || !f || !flagged) return f;
  if (c.soft === 'sum') return { ...f, code: 'TIME_LEFT', fixBlocked: `${c.raw} adds up to ${showDays(c.days)}. Count the days again from the label's number and rewrite the sentence by hand.` };
  if (softly(c.soft, f.direction) === 'fine') return null;
  // "If it has been out for less than 28 days, the pen can be used": the 28 is a limit, so the label's number fits there (review 35).
  if (c.soft === 'permits' && /\b(?:if|when)\b[^.;:]*\b(?:(?:less|fewer) than|under)\s+$/i.test(c.text.slice(0, c.at))) return f;
  // "Out 20 days: still OK" reads as a limit too, and stays true with the label's number.
  if (c.soft === 'permits' && !/^day\s/i.test(c.raw) && notedStillGood(c.text, { start: c.at, end: c.at + c.raw.length })) return f;
  // Said as what it is, time already out, not as a limit the label lacks (review 21: Rovo read it as a limit).
  const allows = Number.isInteger(f.labelDays) ? `the label allows ${showDays(f.labelDays)}` : 'the label does not agree';
  const message = c.soft === 'permits' ? `The page says the medicine can still be used after ${c.raw} out; ${allows}.` : `The page says to throw the medicine away after ${c.raw} out; ${allows}.`;
  return { ...f, code: 'TIME_PASSED', message, fixBlocked: `${c.raw} here is how long the medicine has been out, so putting the label's number there would change what the sentence says. Rewrite it by hand.` };
}

// Raise by one whenever the checker's logic changes: a page record made by an
// older checker is shown with a note and checked again the next time it is read.
export const CHECKER_VERSION = 60;

/**
 * A quiet claim (claims.js) is shown only when an older label version gave its number, a person has
 * marked it, or a person changed a number on this page to it: three fixes then read "3 right", not 2
 * (live JSM run, 2026-12-15).
 */
export const keepsQuiet = (claim, verdict, fixes = [], wrongDays = new Set(), direction = null) => !claim.quiet || verdict === VERDICT.STALE || verdict === 'dismissed'
  || (verdict === VERDICT.CURRENT && fixes.some((x) => Number.parseInt(x.to, 10) === claim.days))
  // The same wrong number as on another line, or as one already corrected here, is a copy of it:
  // a half-fixed page read "1 right" with "less than 28 days" still on it (review 35).
  // "No more than 30 days is okay, so your pen is safe to use". A shorter time is no limit here: "out for less than 3 days, so it is safe to use" is true.
  || ((verdict === VERDICT.CURRENT || direction === DIRECTION.LOOSER) && saysUsable(claim.text ?? '', claim.at ?? 0, claim.raw ?? ''))
  || (verdict === VERDICT.NOT_IN_LABEL && (wrongDays.has(claim.days) || fixes.some((x) => daysOf(x.from) === claim.days)));
/** "14 days", "4 weeks" as days; null when the text holds no time. */
const daysOf = (text) => findDurations(String(text ?? ''))[0]?.days ?? null;

export const MAX_STORED = 120;
// Bytes of findings per stored page record; Forge allows 240 KiB per value, and the rest of the record needs room.
export const FINDINGS_BUDGET = 190 * 1024;

/**
 * @param {{pageId:string, title:string, spaceId?:string, version?:number, body:string}} page
 * @param {{catalog:object, labels:ReturnType<import('./labels.js').labelService>, store:object, now?:()=>number}} deps
 */
// `previous`: the stored record, when the caller has read it already (one read
// fewer). `freshFixes`: read the stored changes again just before writing, for
// the re-check a fix queues: the Perse agent changes several numbers in a row,
// and a re-check that started before the next change must not drop it (JSM run 7:
// the byline listed 4 of 6 changes).
export async function checkPage(page, { catalog, labels, store, now = () => Date.now(), pageHistory = null, onProgress = null, previous: given = undefined, freshFixes = false }) {
  const numbers = findClaims({ title: page.title, body: page.body }, catalog);
  // Temperatures and freezing with no number of days beside them (limits.js).
  const withDays = new Set(numbers.flatMap((c) => [c.index, ...(c.nearbyAt ?? [])]));
  // "Rystiggo vials keep 30 days at room temperature" as the page's title: read like a line of the page,
  // told only when it is wrong, and changed by renaming the page (review 29).
  const inTitle = findDurations(page.title ?? '').length ? findClaims({ title: '', body: `<p>${String(page.title).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>` }, catalog).map((c) => ({ ...c, index: -1, heading: 'Page title', inTitle: true })) : [];
  const claims = [...numbers, ...inTitle, ...findLimits({ segments: pageSegments(page.body), title: page.title }, catalog, withDays)];
  // Progress for the byline's first view: how many of the page's products have
  // had their labels read. A family name counts each product it is checked against.
  const labelsOf = (c) => (c.product?.setId ? [c.product.setId] : (c.product?.candidates ?? []).slice(0, MAX_CANDIDATES).map((k) => k.setId));
  const wanted = new Set(claims.flatMap(labelsOf));
  const read = new Set();
  const tell = async (c) => {
    if (!onProgress) return;
    const before = read.size;
    for (const s of labelsOf(c)) read.add(s);
    if (read.size !== before) {
      try { await onProgress({ done: read.size, total: wanted.size }); } catch { /* progress is a hint, never a failure */ }
    }
  };
  if (onProgress && wanted.size) { try { await onProgress({ done: 0, total: wanted.size }); } catch { /* as above */ } }
  const previous = given !== undefined ? given : ((await store.get(`page:${page.pageId}`)) ?? null);
  const dismissed = new Set(previous?.dismissed ?? []);
  const products = new Set();
  // Ids first, in page order: the same words twice on one page number their repeats.
  const seen = new Map();
  const jobs = claims.map((c) => {
    const base0 = findingId(c);
    const n = (seen.get(base0) ?? 0) + 1;
    seen.set(base0, n);
    const id = n > 1 ? `${base0}-${n}` : base0;
    return { c, id, base: { id, raw: c.raw, days: c.days, excerpt: excerpt(c.text.slice(c.own ?? 0), c.at - (c.own ?? 0)), heading: c.heading, product: c.product, productFrom: c.productFrom, ...(c.named ? { named: c.named } : {}) } };
  });
  // A change is offered only where Perse can make it.
  const place = placer(page);
  const findingFor = async ({ c, id, base }) => {
    if (dismissed.has(id)) {
      const who = previous?.dismissals?.[id];
      return { ...base, verdict: 'dismissed', dismissedBy: who?.by ?? null, dismissedAt: who?.at ?? null, dismissReason: who?.reason ?? null, message: `Marked "not a drug number" by a person${who?.at ? ` on ${who.at.slice(0, 10)}` : ''}${who?.reason ? `: "${who.reason}"` : ''}.` };
    }
    if (!c.product && c.named) return anyOf(c, base, labels, products);
    if (!c.product) {
      if (c.other) return { ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'PRODUCT_UNKNOWN', other: c.other, message: otherMessage(c.other) };
      return { ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'PRODUCT_UNKNOWN', message: 'Perse could not tell which product this number is about. If the page names a medicine Perse does not know yet, a Confluence administrator can add it from DailyMed (Apps, Perse, Products).' };
    }
    if (!c.product.setId && c.product.candidates) {
      return anyOf(c, base, labels, products);
    }
    products.add(c.product.setId);
    if (c.kind) {
      try { return limitFinding(c, base, await labels.current(c.product.setId)); } catch { return null; } // its line is then named as seen, not checked
    }
    try {
      const t1 = await labels.verdict(c, c.product.setId);
      // Out of date, and the page cites a dated label: say whether the page was right for it.
      const cited = t1.verdict === VERDICT.STALE ? await citedLabel(c, c.product.setId, labels) : null;
      const t0 = cited ? { ...t1, message: `${citedSentence(c.raw, cited, t1.since)} ${t1.message}` } : t1;
      const t = beyondLabel(c, t0);
      const fixBlocked = await fixGate(c, t, labels, place);
      return {
        ...base,
        verdict: t.verdict,
        code: t.current?.code ?? null,
        message: t.message,
        direction: t.direction ?? null,
        labelDays: t.labelDays ?? null,
        since: t.since ?? null,
        ...(cited ? { citedSaid: cited.said } : {}),
        ...(versionStrip(t) ? { strip: versionStrip(t) } : {}),
        label: t.current?.label ?? null,
        // The date DailyMed published the current version, as the byline shows it.
        labelDate: t.history?.at(-1)?.date ?? null,
        quotes: (t.current?.forms ?? []).flatMap((f) => f.lines.map((l) => l.quote)).slice(0, 4),
        otherLine: t.otherLine?.quote ?? t.current?.otherLine?.quote ?? null,
        ...((t.otherLine ?? t.current?.otherLine)?.kind ? { otherKind: (t.otherLine ?? t.current?.otherLine).kind } : {}),
        versionsRead: t.versionsRead,
        ...(t.versionsFailed ? { versionsFailed: t.versionsFailed } : {}),
        ...(t.labelStale ? { labelStale: t.labelStale } : {}),
        temperature: t.temperature ?? null,
        ...(t.verdict === VERDICT.NEEDS_MANUAL && (t.current?.labelSays || t.current?.leaflet) ? { labelSays: true } : {}),
        ...(t.labelRange ? { labelRange: t.labelRange } : {}),
        ...(t.verdict === VERDICT.NEEDS_MANUAL && t.current?.kinds ? { kinds: t.current.kinds } : {}),
        ...(t.labelVerdict ? { labelVerdict: t.labelVerdict, statedBeyond: c.statedBeyond } : {}),
        ...(fixBlocked ? { fixBlocked } : {}),
        ...(cited ? { cited } : {}),
      };
    } catch (e) {
      return { ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'LABEL_UNAVAILABLE', message: `The label could not be read just now (${String(e.message).slice(0, 120)}). ${RETRY_NOTE}` };
    }
  };
  // Different products' labels are read at the same time (the first check on a
  // new site walks each label's history); one product's numbers go in order, so
  // the second reuses what the first read.
  const results = new Array(jobs.length);
  await inGroups(jobs, (j) => j.c.product?.setId ?? j.c.product?.name ?? '', LABEL_READERS, async (j, i) => {
    results[i] = calledTooFar(j.c, saidToKeep(j.c, quotedBeside(j.c, pastTheLimit(j.c, softened(j.c, await findingFor(j))), jobs), page.title));
    await tell(j.c);
  });
  // A line that also gives one number for several products: which number belongs to which is in doubt,
  // so no change is offered on it (review 29: a fix gave one medicine another's number).
  const doubted = new Set(results.flatMap((f, i) => (f?.code === 'SEVERAL_PRODUCTS' && !/ \| /.test(jobs[i].c.text) ? [jobs[i].c.index] : [])));
  results.forEach((f, i) => {
    if (!jobs[i].c.inTitle || !f) return;
    if (!f.direction && f.verdict !== VERDICT.WARMER_THAN_LABEL) results[i] = null;
    else f.fixBlocked = 'This number is in the page title. Rename the page by hand.';
  });
  results.forEach((f, i) => { if (f?.direction && !f.fixBlocked && doubted.has(jobs[i].c.index)) f.fixBlocked = 'Change it by hand: the same line gives one number for several medicines, so check which number belongs to which.'; });
  const FLAGGED = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL];
  const wrongDays = new Set(results.flatMap((f, i) => (f?.direction && FLAGGED.includes(f.verdict) && !jobs[i].c.quiet ? [jobs[i].c.days] : [])));
  const shown = results.map((f, i) => Boolean(f) && keepsQuiet(jobs[i].c, f.verdict, previous?.fixes, wrongDays, f.direction));
  const findings = results.filter((_, i) => shown[i]);
  // A limit found and not judged is named, never dropped in silence (review 35); one that is right only
  // where nothing else was found (below), so a good page does not fill up with notes.
  const wasWrong = new Set([...wrongDays, ...(previous?.fixes ?? []).map((x) => daysOf(x.from))]);
  const passed = jobs.filter((j, i) => j.c.quiet && results[i] && !shown[i]).map((j) => j.c);
  // When was each flagged number written? Kept from the last check when known;
  // otherwise read from the page's own history (at most a few versions).
  const flagged = findings.filter((f) => FLAGGED.includes(f.verdict));
  const known = new Map((previous?.findings ?? []).filter((f) => f.written).map((f) => [f.id, f.written]));
  const toDate = flagged.filter((f) => !known.has(f.id)).map((f) => f.id);
  if (toDate.length && pageHistory) {
    try {
      const found = await whenWritten(toDate, { versions: await pageHistory.versions(), bodyAt: pageHistory.bodyAt, title: page.title, catalog });
      for (const [id, w] of found) known.set(id, { pageVersion: w.pageVersion, at: w.at, exact: w.exact });
    } catch { /* dating is a bonus: a failure leaves the finding undated */ }
  }
  for (const f of flagged) {
    const story = writtenStory(f, known.get(f.id), now());
    if (story) f.written = story;
  }

  // A person's hand check of a "check by hand" number holds while the label
  // it was made against is unchanged; a new label version reopens it.
  const resolutions = {};
  for (const f of findings) {
    const r = previous?.resolutions?.[f.id];
    if (f.verdict !== VERDICT.NEEDS_MANUAL || !r) continue;
    // A choice of product ("the page means Toujeo") holds while that product's label is unchanged.
    const version = r.meansSetId ? (f.labelsUsed ?? []).find((u) => u.setId === r.meansSetId)?.version ?? null : f.label?.version ?? null;
    if (r.labelVersion === version) { f.resolved = r; resolutions[f.id] = r; }
  }

  const counts = {};
  const countKey = (f) => (f.resolved ? (f.resolved.outcome === 'wrong' ? 'checked_wrong' : 'checked_right') : f.verdict);
  for (const f of findings) counts[countKey(f)] = (counts[countKey(f)] ?? 0) + 1;
  // Forge stores at most 240 KiB per key: keep every finding that needs
  // action, then current ones, up to MAX_STORED; the counts stay complete.
  const rank = (f) => (f.verdict === VERDICT.CURRENT || f.verdict === 'dismissed' ? 1 : 0);
  // A byte budget too (150 out-of-date rows with their quotes came to 345 KB):
  // past it, a finding keeps its verdict, numbers and versions but not the
  // label sentences, and the byline and comments say so instead of quoting.
  // Every row first as slim, then full rows back in rank order while they fit.
  const size = (x) => JSON.stringify(x).length;
  const kept = [];
  let used = 0;
  for (const f of [...findings].sort((a, b) => rank(a) - rank(b)).slice(0, MAX_STORED)) {
    const full = { ...f, message: f.message?.slice(0, 600), quotes: f.quotes?.slice(0, 2) };
    const slim = { ...full, quotes: [], otherLine: null, strip: undefined, slim: true, ...(f.since ? { since: { lastRight: { version: f.since.lastRight.version, date: f.since.lastRight.date }, firstWrong: { version: f.since.firstWrong.version, date: f.since.firstWrong.date, days: f.since.firstWrong.days ?? null }, unreadAfter: f.since.unreadAfter } } : {}) };
    if (used + size(slim) > FINDINGS_BUDGET) break;
    used += size(slim);
    kept.push({ full, slim });
  }
  for (const k of kept) {
    if (used - size(k.slim) + size(k.full) <= FINDINGS_BUDGET) { used += size(k.full) - size(k.slim); k.pick = k.full; } else k.pick = k.slim;
  }
  kept.splice(0, kept.length, ...kept.map((k) => k.pick));
  const record = {
    pageId: page.pageId,
    title: page.title,
    spaceId: page.spaceId ?? null,
    pageVersion: page.version ?? null,
    checkedAt: new Date(now()).toISOString(),
    checker: CHECKER_VERSION,
    findings: kept,
    // Lines that name a known product and a duration but no storage words:
    // said on every page, so a named medicine is never passed over in silence.
    // Elapsed time ("out for 25 days") is named only where nothing else was found.
    unread: unreadLines({ title: page.title, body: page.body }, catalog, UNREAD_MAX, new Set(jobs.filter((j, i) => shown[i] || (j.c.quiet && results[i]?.verdict === VERDICT.CURRENT && findings.length)).map((j) => j.c.index)), passed, wasWrong).filter((u) => (u.why === 'temperature' ? !findings.some((f) => f.days == null && f.raw === u.raw && f.product?.name) : u.why !== 'elapsed' || !findings.length)),
    hidden: hiddenParts(page.body),
    notShown: findings.length - kept.length,
    // Past the number of rows stored, some may be wrong too: say how many (review 26).
    notShownWrong: Math.max(0, findings.filter((f) => FLAGGED.includes(f.verdict)).length - kept.filter((f) => FLAGGED.includes(f.verdict)).length),
    counts,
    unknownProducts: findings.filter((f) => f.code === 'PRODUCT_UNKNOWN' && !f.resolved).length,
    dismissed: [...dismissed],
    dismissals: Object.fromEntries(Object.entries(previous?.dismissals ?? {}).filter(([k]) => dismissed.has(k))),
    resolutions,
    fixes: (freshFixes ? (await store.get(`page:${page.pageId}`))?.fixes : null) ?? previous?.fixes ?? [],
    products: [...products],
  };
  await store.set(`page:${page.pageId}`, record);
  // Which pages use which label: the daily watch reopens only these.
  // Each use records the label version the page was checked against, so the
  // watch can tell a page is behind even if another check refreshed the label.
  const versionOf = labelVersions(findings);
  for (const setId of products) await store.set(`use:${setId}:${page.pageId}`, { pageId: page.pageId, at: record.checkedAt, labelVersion: versionOf.get(setId) ?? null });
  for (const setId of previous?.products ?? []) if (!products.has(setId)) await store.delete(`use:${setId}:${page.pageId}`);
  return record;
}

/**
 * The label version each product on a page was checked against (setId ->
 * highest version): one product's own label, or every label a generic name
 * was checked against. The daily watch and the byline's "unchanged" line
 * both read pages through this.
 */
export function labelVersions(findings) {
  const versionOf = new Map();
  const note = (setId, v) => versionOf.set(setId, Math.max(versionOf.get(setId) ?? -1, v));
  for (const f of findings ?? []) {
    if (f.product?.setId && f.label?.version != null) note(f.product.setId, f.label.version);
    for (const u of f.labelsUsed ?? []) note(u.setId, u.version);
  }
  return versionOf;
}

// Most labels one generic name is checked against. Adalimumab has 11
// products in the catalog, ustekinumab 9.
export const MAX_CANDIDATES = 12;

// How many products' labels one check reads at once: a polite load on DailyMed.
export const LABEL_READERS = 4;

/** Run `work(item, index)` for every item; items with the same key in order, up to `limit` keys at once. */
export async function inGroups(items, keyOf, limit, work) {
  const groups = new Map();
  items.forEach((item, i) => {
    const k = keyOf(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push([item, i]);
  });
  const queue = [...groups.values()];
  const runner = async () => {
    for (let g = queue.shift(); g; g = queue.shift()) for (const [item, i] of g) await work(item, i);
  };
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, runner));
}

const listNames = (xs) => xs.map((x) => x.name).join(', ');

/**
 * A generic name several labels carry ("adalimumab", "insulin lispro"):
 * check the number against each product's label as it stands today. Current
 * only if it is current for every one; wrong if wrong for every one;
 * otherwise a person decides, told which products the number is right for
 * and which it is wrong for. A number right for some products is never
 * called a patient risk, because the page has not said which one it means.
 */
// The same check serves one number for several named products ("Lantus and
// Toujeo pens: 28 days"): there the person splits the line, so no choice is offered.
async function anyOf(c, base, labels, products) {
  const several = !c.product && c.named;
  const all = several ? c.named : c.product.candidates;
  const cands = all.slice(0, MAX_CANDIDATES);
  const left = all.length - cands.length;
  // Each product's current label, read at the same time (a family can be 11 products).
  const answers = new Array(cands.length);
  await inGroups(cands, (k) => k.setId, LABEL_READERS, async (k, i) => {
    try {
      const t = await labels.verdict({ ...c, text: `${k.name} | ${c.text}`, at: c.at + k.name.length + 3 }, k.setId, { currentOnly: true });
      products.add(k.setId);
      answers[i] = { ...k, verdict: t.verdict, labelDays: Number.isFinite(t.labelDays) ? t.labelDays : null, version: t.current?.label?.version ?? null, temperature: t.temperature ?? null };
    } catch {
      answers[i] = { ...k, verdict: 'unavailable', labelDays: null, version: null };
    }
  });
  const labelsUsed = answers.filter((a) => a.version != null).map((a) => ({ setId: a.setId, version: a.version }));
  const wrongVerdicts = [VERDICT.STALE, VERDICT.NOT_IN_LABEL, VERDICT.RIGHT_FOR_ANOTHER_LINE, VERDICT.WARMER_THAN_LABEL];
  const right = answers.filter((a) => a.verdict === VERDICT.CURRENT);
  const wrong = answers.filter((a) => wrongVerdicts.includes(a.verdict));
  const unsure = answers.filter((a) => !right.includes(a) && !wrong.includes(a));
  // Wrong ones grouped by what their label says: "Humira, Cyltezo (14 days); Idacio (28 days)".
  const byDays = new Map();
  for (const a of wrong) {
    const k = a.verdict === VERDICT.WARMER_THAN_LABEL ? `no warmer than ${a.temperature?.label}` : a.labelDays == null ? 'a different number' : showDays(a.labelDays);
    byDays.set(k, [...(byDays.get(k) ?? []), a]);
  }
  const wrongText = [...byDays].map(([days, xs]) => `${listNames(xs)} (label: ${days})`).join('; ');
  const parts = [];
  if (right.length) parts.push(`right for ${listNames(right)}`);
  if (wrong.length) parts.push(`wrong for ${wrongText}`);
  if (unsure.length) parts.push(`not settled for ${listNames(unsure)} (the label splits by strength or use, or could not be read)`);
  const tail = left > 0 ? ` ${left} more ${left === 1 ? 'product carries' : 'products carry'} this name and ${left === 1 ? 'was' : 'were'} not checked.` : '';
  const head = several
    ? `This line gives one number for ${all.length} products (${listNames(all)}), and their labels give different storage numbers.`
    : `"${c.product.name}" is the name of ${all.length} products Perse holds, and their labels give different storage numbers.`;
  const family = { right: right.map((a) => a.name), wrong: wrong.map((a) => ({ name: a.name, labelDays: a.labelDays })), unsure: unsure.map((a) => a.name), ids: Object.fromEntries(answers.map((a) => [a.name, a.setId])) };
  if (!left && answers.length && right.length === answers.length) {
    if (several) return { ...base, verdict: VERDICT.CURRENT, code: 'MATCHES_EVERY_PRODUCT', message: `The number matches the label of each product named (${listNames(answers)}).`, labelsUsed, family };
    return { ...base, verdict: VERDICT.CURRENT, code: 'MATCHES_EVERY_LABEL', message: `"${c.product.name}" is in ${answers.length} labels; the number matches every one (${listNames(answers)}).`, labelsUsed, family };
  }
  if (!left && answers.length && wrong.length === answers.length) {
    // When every label's number is on the same side of the page's, the effect is known
    // (patient risk or waste) though the product is not (review 10: a bare "Wrong" before).
    // Which number to put is not known, so no fix is offered.
    const sides = new Set(wrong.map((a) => (!Number.isFinite(a.labelDays) || !Number.isFinite(c.days) || a.labelDays === c.days ? null : c.days > a.labelDays ? DIRECTION.LOOSER : DIRECTION.STRICTER)));
    // Too warm for every label with this name is a patient risk, whatever the days say.
    const warmest = answers.every((a) => a.temperature) ? answers.map((a) => a.temperature).reduce((x, y) => (Number.parseInt(y.label, 10) > Number.parseInt(x.label, 10) ? y : x)) : null;
    const side = warmest ? { direction: null, temperature: warmest } : sides.size === 1 && !sides.has(null) ? { direction: [...sides][0], fixBlocked: several ? 'Each medicine named here has its own number. Write one sentence for each.' : 'The labels with this name give different numbers, so Perse does not pick one. Name the product, or change it by hand.' } : {};
    if (several) return { ...base, verdict: VERDICT.NOT_IN_LABEL, code: 'WRONG_FOR_EVERY_PRODUCT', ...side, message: `The number is wrong for each product named: ${wrongText}.`, labelsUsed, family };
    return { ...base, verdict: VERDICT.NOT_IN_LABEL, code: 'WRONG_FOR_EVERY_LABEL', ...side, message: `"${c.product.name}" is in ${answers.length} labels Perse holds, and the number is wrong for every one: ${wrongText}. If the page means another product, name it.`, labelsUsed, family };
  }
  if (several) return { ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'SEVERAL_PRODUCTS', direction: null, message: `${head} ${c.raw ?? 'This number'} is ${parts.join('; ')}.${tail} Give each product its own number.`, labelsUsed, family };
  return { ...base, verdict: VERDICT.NEEDS_MANUAL, code: 'PRODUCT_AMBIGUOUS', direction: null, message: `${head} ${c.raw ?? 'This number'} is ${parts.join('; ')}.${tail} The page does not say which product it means: name it, or check by hand.`, labelsUsed, family };
}

/** One-line summary for the byline under the page title. */
export function bylineTitle(record) {
  // On a page with nothing to say, the byline is just the app's name.
  if (!record) return 'Perse';
  const c = record.counts ?? {};
  const wrong = (c[VERDICT.STALE] ?? 0) + (c[VERDICT.NOT_IN_LABEL] ?? 0) + (c[VERDICT.RIGHT_FOR_ANOTHER_LINE] ?? 0) + (c[VERDICT.WARMER_THAN_LABEL] ?? 0) + (c.checked_wrong ?? 0);
  // Numbers whose product Perse could not tell stay in the panel, not in the title.
  const unknown = record.unknownProducts ?? 0;
  const manual = (c[VERDICT.NEEDS_MANUAL] ?? 0) - unknown;
  const total = Object.entries(c).filter(([k]) => k !== 'dismissed').reduce((a, [, n]) => a + n, 0) - unknown;
  // "Perse" alone means nothing was seen; a number seen but not read as a storage time is said (review 31).
  // So is a storage time of a medicine Perse does not hold: "Perse" alone read as nothing to say (review 35).
  const seen = (record.unread ?? []).filter((u) => !u.why || ['nameless', 'copy', 'dates'].includes(u.why)).length + (record.findings ?? []).filter((f) => f.code === 'PRODUCT_UNKNOWN' && f.other && !f.resolved).length;
  if (!total) return seen ? `Perse: ${seen} seen, not checked` : 'Perse';
  const parts = [];
  // The same words as the byline and the overview (summary.js).
  if (wrong) parts.push(`${wrong} ${matchPhrase(wrong, wrongCounts(record))}`);
  if (manual) parts.push(`${manual} ${manual === 1 ? 'needs' : 'need'} manual verification`);
  if (c[VERDICT.BEYOND_LABEL]) parts.push(`${c[VERDICT.BEYOND_LABEL]} beyond the label (stated)`);
  if (!parts.length && c.checked_right) parts.push(`${total - c.checked_right} right, ${c.checked_right} checked by hand`);
  if (!parts.length) parts.push(`${total} right`);
  // "1 right" alone beside a number nobody checked reads as an all-clear (review 33).
  if (seen && !wrong && !manual) parts.push(`${seen} seen, not checked`);
  return `Perse: ${parts.join(', ')}`;
}
