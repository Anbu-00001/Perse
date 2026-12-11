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

const UNIT = String.raw`\s*(?:°|º|˚|degrees?|deg\.?)?\s*([CF])(?:elsius|ahrenheit)?\b`;
// "68°F to 77°F", "8°C to 30°C", "46 - 86 F": the upper end is the limit.
const RANGE = new RegExp(String.raw`(\d{2,3}(?:\.\d)?)\s*(?:(?:°|º|˚|degrees?|deg\.?)?\s*([CF])(?:elsius|ahrenheit)?\b)?\s*(?:to|-|–|and)\s*(\d{2,3}(?:\.\d)?)` + UNIT, 'g');
// "up to 86 F", "below 25°C", "not above 30°C", "at or below 77°F", "at 86°F".
const CEILING = new RegExp(String.raw`(?:[≤<]=?|\b(?:up to|below|under|not above|not exceeding|not to exceed|no (?:warmer|higher) than|cooler than|at or below|at(?: about| around)?|maximum(?: of)?|max(?:imum)?\.?))\s*(\d{2,3}(?:\.\d)?)` + UNIT, 'gi');

const toC = (n, unit) => (unit.toUpperCase() === 'F' ? ((n - 32) * 5) / 9 : n);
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
    if (c >= ROOM_MIN_C) out.push({ c, raw: m[0], at: m.index });
  }
  return out;
}

// A limit belongs to the day count nearest it in its own clause: in "28 days
// at room temperature up to 77°F or 48 hours in a pump up to 98.6°F" the
// 98.6°F is the pump's, not the 28 days'. A limit in a clause with no day
// count, such as its own table cell ("Room temp: up to 86 F | Opened: 28 days"),
// applies to every number.
const CLAUSE_END = /[.;!?](?=\s)| \| /g;
export function ownCeilings(text, at) {
  const all = findCeilings(text);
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
  const page = ownCeilings(claim.text, claim.at);
  if (!page.length) return null;
  const pageMax = page.reduce((a, b) => (b.c > a.c ? b : a));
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
  return {
    page: show(pageMax.c),
    label: show(labelMax.c),
    pageWords: pageMax.raw,
    quote: labelMax.quote,
    own: Boolean(labelMax.own),
    message: `The days match the label, but the page allows up to ${show(pageMax.c)}; ${labelMax.own ? 'the label line for this form allows up to' : 'the warmest the label allows anywhere is'} ${show(labelMax.c)}: "${labelMax.quote}"`,
  };
}
