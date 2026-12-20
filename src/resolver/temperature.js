// Temperature limits. A page can give the right number of days with the wrong
// temperature: "28 days at room temperature up to 86 F" when the label allows
// 28 days only up to 77 F (25 C). The limit is the matched line's own, when it
// states one; otherwise the warmest room-temperature limit the label gives
// anywhere, so a label that allows the page's limit on any line never alarms.

import { detectCondition } from './conditions.js';
import { findForms } from './forms.js';
import { findDurations } from './durations.js';

// Limits for prepared medicine, pumps and shipping are not storage limits.
const SPECIAL = new Set(['reconstituted', 'shipping']);

// "86 degrees" with no scale is read as °F from 50 up, else as °C: no label limit lies between.
export const UNIT = String.raw`\s*(?:(?:°|º|˚|degrees?|deg\.?)?\s*([CF])(?:elsius|ahrenheit)?\b|(?:°|º|˚|degrees\b)(?!\s*(?:[CF]\b|cels|fahr|to\b|-|–)))`;
// "68°F to 77°F", "8°C to 30°C", "46 - 86 F": the upper end is the limit.
const RANGE = new RegExp(String.raw`(\d{2,3}(?:\.\d)?)\s*(?:(?:°|º|˚|degrees?|deg\.?)?\s*([CF])(?:elsius|ahrenheit)?\b|°|º|˚|degrees\b)?\s*(?:to|-|–|and)\s*(\d{2,3}(?:\.\d)?)` + UNIT, 'g');
// "up to 86 F", "below 25°C", "not above 30°C", "at or below 77°F", "at 86°F".
const CEILING = new RegExp(String.raw`(?:[≤<]=?|\b(?:up to|below|under|not above|not exceeding|not to exceed|no (?:warmer|hotter|higher|more) than|not more than|(?<!\b(?:no|not) )less than|as warm as|cooler than|at or below|at(?: about| around)?|maximum(?: of)?|max(?:imum)?\.?|(?:max(?:imum)?\.? )?(?:room )?temp(?:erature)?\.?(?: limit| maximum| max)?(?: (?:of|is))?\s*[:(]?))\s*:?\s*(\d{2,3}(?:\.\d)?)` + UNIT, 'gi');
// "Do not store above 86°F", "must not go above", "never over": the forbidden side starts at
// the limit. Only words about keeping a medicine: "do not expose to temperatures above 98.6°F"
// is a pump's line (review 15: 17 of 28 ways to allow 86°F were called right).
const FORBIDS = new RegExp(String.raw`(?:\b(?:not|never|cannot)|n['’]t)\s+(?:(?!expos)[\w'’-]+\s+){0,7}?(?:above|over|warmer than|hotter than|higher than|exceed)\s*(?:a temperature of\s+)?(\d{2,3}(?:\.\d)?)` + UNIT, 'gi');
// "above 86°F", "at more than 30°C": the side a limit forbids. A line that allows it ("can be kept above
// 86°F for 14 days") is a patient risk, and one that says what to do about it ("call us if it was above
// 86°F for 1 hour") is no storage limit (review 32: the first was called right, and the second got a fix).
const OVER = new RegExp(String.raw`\b(?:above|over|beyond|past|in excess of|(?:more|greater|warmer|hotter|higher) than|exceed(?:s|ed|ing)?)\s*(?:(?:a )?temperatures? of\s+)?(\d{2,3}(?:\.\d)?)` + UNIT, 'gi');
// "can handle 100°F heat for two weeks", "survives temperatures as high as 95°F": a page's ways to say "up to".
const BEARS = new RegExp(String.raw`\b(?:as (?:high|hot|warm) as|(?:handles?|withstands?|survives?|tolerates?|takes?|stands?)(?:\s+(?:heat|temperatures?))?(?:\s+(?:of|up to|at))?)\s*(\d{2,3}(?:\.\d)?)` + UNIT, 'gi');
const BORNE_MAX_C = 50;
// "left at 90°F for 3 hours: call the nurse line": someone asks, the hours are no limit.
const REACHED = new RegExp(String.raw`\b(?:at|reached|hit)\s*(\d{2,3}(?:\.\d)?)` + UNIT, 'gi');
const ASKS = /\b(?:calls?|contact\w*|ask(?:s|ing|ed)?|report\w*|quarantin\w*|phone|notify|escalat\w*)\b/i;
/** A patient's own heat, not a medicine's: "fever up to 100°F for 2 days", "shower at 100°F". */
export const bodyHeat = (s) => /\b(?:fever\w*|body temperature|shower\w*|baths?|bathing|hot tubs?|saunas?)\b/i.test(s) && !/\b(?:stor(?:e|ed|age|ing)|keep|kept|room temp\w*|fridge|refrigerat\w*)\b/i.test(s);
/** "Call the pharmacy if Enbrel was left at 80°F": what happened, and whom to ask. */
export const happenedSoAsk = (s) => ASKS.test(s) && /\b(?:left|was|were|been|reached|hit|got|sat)\b[^.;]{0,40}\d/i.test(s);
const NOT_OVER = /(?:\b(?:not?|never|cannot|avoid\w*|without|protect\w*|prevent\w*|stop\w*|from \w+ing)\b|n['’]t\b)[^,;|]*$/i;
const TIME_AFTER = /^\s*(?:[(\[][^)\]]{0,14}[)\]]\s*)?,?\s*(?:for|during)?\s*(?:(?:a total of|up to|(?:no |not )?(?:more|longer|less) than|over|at least|as long as|about|even|the first)\s+)*$/i;
const TIME_BEFORE = /^\s*(?:(?:out|at|in|of|spent|kept|stored|left|being|when|while|if|room|the|a|air|it|is|was)\s+)*(?:(?:temperatures?|temps?|conditions|heat|anything|places?|cars?)\s*)?(?:that (?:is|are|was|were)\s*|of\s*)?$/i;
const WHAT_TO_DO = /\b(?:calls?|contact\w*|ask(?:s|ing|ed)?|whether|report\w*|quarantin\w*|phone|notify|escalat\w*|set (?:it |them )?aside|discard\w*|throw\w*|toss\w*|bin|dispos\w*|destroy\w*|replac\w*|do not use|don['’]t use|must not be used|(?:speak|talk|check) (?:to|with)|(?:tell|told) (?:the|your|a|an|us|our|his|her|their)\b[^.;]{0,20}\b(?:pharmac\w+|nurse|doctor|us|team))\b/i;
const SPOILS = /\b(?:degrad\w*|spoil\w*|damag\w*|ruin\w*|los(?:e|es|ing)|unsafe|no longer|harm\w*|ineffective|weaken\w*|not|never|cannot)\b|n['’]t\b/i;
const ALLOWS = /\b(?:can|may|could|okay|ok|fine|safe|good|usable|lasts?|keeps?|stays?|stored?|kept)\b/i;
/**
 * @returns {{c:number, raw:string, at:number, says:'allows'|'to_do', times:{start:number,days:number,long:boolean}[]}[]}
 *   'allows' the page lets the medicine be warmer than c; 'to_do' what to do once it has been.
 */
export function overLimits(text) {
  const out = [];
  for (const m of String(text).matchAll(OVER)) {
    const c = toC(Number(m[1]), m[2]);
    if (c < ROOM_MIN_C || c > 35) continue;
    const from = Math.max(0, ...[...text.slice(0, m.index).matchAll(/[.;!?]\s| \| /g)].map((x) => x.index + x[0].length));
    const rest = text.slice(m.index + m[0].length);
    const s = text.slice(from, m.index) + m[0] + rest.slice(0, /[.;!?](?=\s|$)| \| |$/.exec(rest).index);
    const asks = ASKS.test(rest.slice(0, /[.!?](?=\s|$)| \| |$/.exec(rest).index)); // "over 86°F for 2 hours; asked the pharmacist"
    const end = m.index + m[0].length;
    const times = findDurations(text).filter((d) => d.start >= from && d.end <= from + s.length
      && (d.start >= end ? TIME_AFTER.test(text.slice(end, d.start)) : d.end <= m.index && TIME_BEFORE.test(text.slice(d.end, m.index))))
      .map((d) => ({ start: d.start, days: d.days, long: d.start >= end && /\b(?:more|longer) than\s+$|\bover\s+$/i.test(text.slice(end, d.start)) }));
    const denied = NOT_OVER.test(text.slice(from, m.index));
    if (times.length && (WHAT_TO_DO.test(s) || asks || (denied ? times.some((t) => t.long) : SPOILS.test(s)))) out.push({ c, raw: m[0], at: m.index, says: 'to_do', times });
    else if (!denied && !WHAT_TO_DO.test(s) && !SPOILS.test(s) && (times.length || ALLOWS.test(s)) && !/\b(?:if|when)\b[^.;]*$/i.test(times.length ? '' : text.slice(from, m.index))) out.push({ c, raw: m[0], at: m.index, says: 'allows', times });
  }
  return out;
}
/** "Call us if it was above 86°F for more than 1 hour": the hour is no storage limit. */
export const tooWarmRule = (text, d) => d.days <= 2 && (overLimits(text).some((x) => x.says === 'to_do' && x.times.some((t) => t.start === d.start))
  || [...text.matchAll(REACHED)].some((m) => {
    const from = Math.max(0, ...[...text.slice(0, m.index).matchAll(/[.!?]\s| \| /g)].map((x) => x.index + x[0].length));
    const s = text.slice(from).split(/[.!?](?=\s|$)| \| /)[0];
    return toC(Number(m[1]), m[2]) >= 25 && d.start >= m.index && TIME_AFTER.test(text.slice(m.index + m[0].length, d.start)) && ASKS.test(s);
  }));
// "86°F or below", "86°F (30°C) maximum".
const AFTER = new RegExp(String.raw`(\d{2,3}(?:\.\d)?)` + UNIT + String.raw`(?:\s*[(\[][^)\]]{0,12}[)\]])?,?\s*(?:or|and)?\s*(?:below|less|lower|cooler|colder|under|max(?:imum)?|at most)\b`, 'gi');
// A chart's own column: "Max °F: 86".
const COLUMN = /\bmax(?:imum)?\.?(?: (?:room )?temp(?:erature)?\.?)?\s*\(?(?:°|º|˚|degrees?\s)?\s*([CF])\)?\s*:\s*(\d{2,3})\b(?!\s*(?:°|days?))/gi;

export const toC = (n, unit) => ((unit ?? (n >= 50 ? 'F' : 'C')).toUpperCase() === 'F' ? ((n - 32) * 5) / 9 : n);
// Fridge ranges (2-8 °C, 36-46 °F) are not room-temperature limits.
const ROOM_MIN_C = 10;

/** Room-temperature limits stated in a piece of text, in °C, with the words that stated them. */
export function findCeilings(text) {
  const out = [];
  const taken = [];
  for (const m of text.matchAll(RANGE)) {
    const c = toC(Number(m[3]), m[4]);
    taken.push([m.index, m.index + m[0].length]);
    if (c >= ROOM_MIN_C) out.push({ c, raw: m[0], at: m.index });
  }
  for (const m of text.matchAll(CEILING)) {
    // "at 20°C to 25°C" starts before the range it belongs to.
    if (taken.some(([a, b]) => m.index < b && m.index + m[0].length > a)) continue;
    const c = toC(Number(m[1]), m[2]);
    taken.push([m.index, m.index + m[0].length]);
    if (c >= ROOM_MIN_C) out.push({ c, raw: m[0], at: m.index });
  }
  for (const [re, n, u] of [[FORBIDS, 1, 2], [AFTER, 1, 2], [COLUMN, 2, 1]]) {
    for (const m of text.matchAll(re)) {
      if (taken.some(([a, b]) => m.index < b && m.index + m[0].length > a)) continue;
      const c = toC(Number(m[n]), m[u]);
      taken.push([m.index, m.index + m[0].length]);
      if (c >= ROOM_MIN_C) out.push({ c, raw: m[0], at: m.index });
    }
  }
  // "up to 77°F (30°C)": the two scales disagree (77°F is 25°C). The page then allows the
  // warmer one, so that is the limit read (review 17: a wrong 30°C was passed as right).
  return out.map((x) => {
    const b = BRACKET.exec(text.slice(x.at + x.raw.length));
    const c = b ? toC(Number(b[1]), b[2]) : null;
    return c != null && c > x.c + MIXED_SCALE_C ? { ...x, c, raw: x.raw + b[0] } : x;
  });
}
// "must not be exposed to temperatures above 25°C": a room limit, unless it is the heat line of a pump (98.6°F).
export const EXPOSED = new RegExp(String.raw`\b(?:expos\w*\s+(?:\w+\s+){0,3}?(?:to\s+)?|protect(?:ed)?\s+(?:\w+\s+){0,3}?from\s+)(?:temperatures?\s+|heat\s+)?(?:that\s+)?(?:above|over|exceed(?:ing)?|greater than|higher than|warmer than)\s*(\d{2,3}(?:\.\d)?)` + UNIT, 'gi');
export const exposedLimits = (text) => [...String(text).matchAll(EXPOSED)].map((m) => ({ c: toC(Number(m[1]), m[2]), raw: m[0], at: m.index })).filter((x) => x.c <= 35 && x.c >= ROOM_MIN_C);
// A page's own limits, "exposed to temperatures above" included (review 20). Labels keep findCeilings.
const pageCeilings = (text) => {
  // "Above 86°F" allowed is warmer than 86°F: one degree more, so the label's own number is too low for it.
  const over = overLimits(text).map((x) => ({ ...x, c: x.c + 1, over: x.c }));
  const all = [...findCeilings(text).filter((x) => !over.some((y) => x.at < y.at + y.raw.length && x.at + x.raw.length > y.at)), ...over];
  for (const m of String(text).matchAll(BEARS)) {
    const c = toC(Number(m[1]), m[2]);
    if (c >= ROOM_MIN_C && c <= BORNE_MAX_C && !NOT_OVER.test(text.slice(Math.max(0, m.index - 30), m.index)) && !all.some((y) => m.index < y.at + y.raw.length && m.index + m[0].length > y.at)) all.push({ c, raw: m[0], at: m.index });
  }
  return [...all, ...exposedLimits(text).filter((x) => !all.some((y) => x.at < y.at + y.raw.length && x.at + x.raw.length > y.at))];
};
const BRACKET = /^\s*[(\[]\s*(\d{2,3}(?:\.\d)?)\s*(?:°|º|˚|degrees?)?\s*([CF])\b[^)\]]{0,4}[)\]]/i;
const MIXED_SCALE_C = 1; // more than rounding between the scales

// Every temperature in a piece of text, read as a limit or not.
const ANY_TEMP = new RegExp(String.raw`(?<![\d.])(\d{2,3}(?:\.\d)?)` + UNIT, 'g');
export const temperatures = (text) => [...String(text).matchAll(ANY_TEMP)].map((m) => ({ c: toC(Number(m[1]), m[2]), raw: m[0], at: m.index }));

// A limit belongs to the day count nearest it in its own clause: in "28 days
// at room temperature up to 77°F or 48 hours in a pump up to 98.6°F" the
// 98.6°F is the pump's, not the 28 days'. A limit in a clause with no day
// count, such as its own table cell ("Room temp: up to 86 F | Opened: 28 days"),
// applies to every number.
const CLAUSE_END = /[.;!?](?=\s)| \| /g;
export function ownCeilings(text, at, all = findCeilings(text)) {
  const ds = findDurations(text);
  if (!all.length || at == null || ds.length <= 1) return all;
  const ends = [...text.matchAll(CLAUSE_END)].map((m) => m.index);
  const gap = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);
  return all.filter((x) => {
    const from = ends.filter((e) => e < x.at).at(-1) ?? -1;
    const to = ends.find((e) => e >= x.at) ?? text.length;
    const near = ds.filter((d) => d.start > from && d.start < to);
    if (!near.length) return true;
    const dist = near.map((d) => gap(x.at, x.at + x.raw.length, d.start, d.start + d.raw.length));
    const min = Math.min(...dist);
    return near.some((d, i) => dist[i] === min && d.start === at);
  });
}

const show = (c) => `${Math.round((c * 9) / 5 + 32)}°F (${Math.round(c)}°C)`;

/**
 * For a claim whose days match the label: does the page allow a warmer room
 * than the label ever does? Returns null when it does not, or cannot tell.
 */
export function checkTemperature(claim, label, matched = []) {
  const inApart = (x) => (claim.apart ?? []).some(([a, b]) => x.at >= a && x.at < b);
  let page = ownCeilings(claim.text, claim.at, pageCeilings(claim.text)).filter((x) => !inApart(x));
  // The line gives no limit of its own: one in the heading above it or in the
  // lines right after it ("Up to 14 days at room temperature", "No warmer than 86°F").
  if (!page.length && claim.nearby) page = findCeilings(claim.nearby);
  // A temperature on the line that Perse cannot read as a limit is never passed over as right.
  // (Above 35 °C it is a warning about heat, "98.6°F in a pump", not a room.)
  const unread = page.length ? [] : ownCeilings(claim.text, claim.at, temperatures(claim.text)).filter((x) => x.c >= ROOM_MIN_C && x.c <= 35 && !inApart(x));
  if (!page.length && !unread.length) return null;
  const pageMax = [...page, ...unread].reduce((a, b) => (b.c > a.c ? b : a));
  // Storage lines, plus the How Supplied text (it holds limits stated without a day count).
  const sources = [...label.lines.map((l) => l.quote), ...String(label.nameText ?? '').split(/(?<=[.;])\s+/)]
    .filter((q) => !SPECIAL.has(detectCondition(q).use));
  let labelMax = null;
  // The line the days matched comes first: if it states its own limit, that
  // is the limit (a vial's 77 °F, not the pen's 86 °F on another line).
  for (const q of matched) {
    for (const x of findCeilings(q)) if (!labelMax || x.c > labelMax.c) labelMax = { ...x, quote: q.trim().slice(0, 300), own: true };
  }
  // A line that says only "ambient temperature": the label's own definition of it.
  if (!labelMax && label.ambientText && matched.some((q) => /\bambient temperature\b/i.test(q))) {
    for (const x of findCeilings(label.ambientText)) if (!labelMax || x.c > labelMax.c) labelMax = { ...x, quote: label.ambientText.trim().slice(0, 300), own: true };
  }
  // Otherwise the warmest limit anywhere; among lines giving that limit, quote
  // one about the page's own form (and use), not the first one listed.
  if (!labelMax) {
    const kinds = new Set(findForms(claim.text).map((f) => f.kind));
    const use = detectCondition(claim.text).use;
    const near = (q) => (findForms(q).some((f) => kinds.has(f.kind)) ? 2 : 0) + (use && detectCondition(q).use === use ? 1 : 0);
    for (const q of sources) {
      for (const x of findCeilings(q)) {
        if (!labelMax || x.c > labelMax.c + 0.01 || (Math.abs(x.c - labelMax.c) <= 0.01 && near(q) > labelMax.near)) labelMax = { ...x, quote: q.trim().slice(0, 300), near: near(q) };
      }
    }
  }
  if (!labelMax) return null;
  // 0.6 °C of slack for rounding between scales (86 °F is 30.0 °C, 30 °C is 86 °F).
  if (pageMax.c <= labelMax.c + 0.6) return null;
  if (pageMax.says === 'to_do') return { unread: true, page: show(pageMax.over), label: show(labelMax.c), message: `The line is about time spent above ${show(pageMax.over)}, which the label does not allow for any time. The label allows up to ${show(labelMax.c)}: "${labelMax.quote}" Read the line by hand.` };
  if (unread.length) {
    // A temperature the label's own storage text gives too ("98.6°F" for a pump) raises no question.
    if (sources.concat(matched, label.ambientText ?? '').some((q) => temperatures(q).some((x) => Math.abs(x.c - pageMax.c) <= 0.6))) return null;
    return { unread: true, page: show(pageMax.c), label: show(labelMax.c), message: `The days match the label, but the page also gives ${show(pageMax.c)}, and Perse cannot tell whether it is a limit. The label allows up to ${show(labelMax.c)}: "${labelMax.quote}" Read the line by hand.` };
  }
  const allows = pageMax.over != null ? `storage above ${show(pageMax.over)}` : `up to ${show(pageMax.c)}`;
  return {
    page: show(pageMax.over ?? pageMax.c),
    ...(pageMax.over != null ? { over: true } : {}),
    allows,
    label: show(labelMax.c),
    pageWords: pageMax.raw,
    quote: labelMax.quote,
    own: Boolean(labelMax.own),
    message: `The days match the label, but the page allows ${allows}; ${labelMax.own ? 'the label line for this form allows up to' : 'the warmest the label allows anywhere is'} ${show(labelMax.c)}: "${labelMax.quote}"`,
  };
}
