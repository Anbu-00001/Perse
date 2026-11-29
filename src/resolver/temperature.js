// Temperature limits. A page can give the right number of days with the wrong
// temperature: "28 days at room temperature up to 86 F" when the label allows
// 28 days only up to 77 F (25 C). The limit is the matched line's own, when it
// states one; otherwise the warmest room-temperature limit the label gives
// anywhere, so a label that allows the page's limit on any line never alarms.

import { detectCondition } from './conditions.js';
import { findForms } from './forms.js';

// Limits for prepared medicine, pumps and shipping are not storage limits.
const SPECIAL = new Set(['reconstituted', 'shipping']);

const UNIT = String.raw`\s*(?:°|º|˚|degrees?|deg\.?)?\s*([CF])(?:elsius|ahrenheit)?\b`;
// "68°F to 77°F", "8°C to 30°C", "46 - 86 F": the upper end is the limit.
const RANGE = new RegExp(String.raw`(\d{2,3}(?:\.\d)?)\s*(?:(?:°|º|˚|degrees?|deg\.?)?\s*([CF])(?:elsius|ahrenheit)?\b)?\s*(?:to|-|–|and)\s*(\d{2,3}(?:\.\d)?)` + UNIT, 'g');
// "up to 86 F", "below 25°C", "not above 30°C", "at or below 77°F".
const CEILING = new RegExp(String.raw`(?:[≤<]=?|\b(?:up to|below|under|not above|not exceeding|not to exceed|no (?:warmer|higher) than|cooler than|at or below|maximum(?: of)?|max(?:imum)?\.?))\s*(\d{2,3}(?:\.\d)?)` + UNIT, 'gi');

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
    if (c >= ROOM_MIN_C) out.push({ c, raw: m[0] });
  }
  for (const m of text.matchAll(CEILING)) {
    if (taken.some(([a, b]) => m.index >= a && m.index < b)) continue;
    const c = toC(Number(m[1]), m[2]);
    if (c >= ROOM_MIN_C) out.push({ c, raw: m[0] });
  }
  return out;
}

const show = (c) => `${Math.round((c * 9) / 5 + 32)}°F (${Math.round(c)}°C)`;

/**
 * For a claim whose days match the label: does the page allow a warmer room
 * than the label ever does? Returns null when it does not, or cannot tell.
 */
export function checkTemperature(claim, label, matched = []) {
  const page = findCeilings(claim.text);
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
    message: `The days match the label, but the page allows up to ${show(pageMax.c)}; ${labelMax.own ? 'the label line for this form allows up to' : 'the warmest the label allows anywhere is'} ${show(labelMax.c)}: "${labelMax.quote}"`,
  };
}
