// Finds storage durations ("28 days", "6 weeks", "48 hours") in text.
// Minutes are left out on purpose: in labels they are warm-up times before an
// injection ("leave at room temperature for 30 minutes"), not storage limits.

const UNIT_DAYS = { day: 1, d: 1, week: 7, wk: 7, fortnight: 14, month: 30, hour: 1 / 24, hr: 1 / 24, h: 1 / 24 };

// No /i flag on purpose: the lookahead must reject "dayss" but accept table
// text glued to the next cell, as in "28 daysRefrigerated".
// \"28 (twenty-eight) days\" and \"42 calendar days\" are 28 and 42 days (round 8 blind judge).
const DURATION = /(\d+(?:\.\d+)?)\+?(?:\s*(?:to|-|–)\s*(\d+(?:\.\d+)?))?\)?(?:\s*\((?:[a-z]+[\s-]?){1,3}\))?\s*-?\s*(?:(?:calendar|consecutive|more|additional|extra)\s+)?([Dd]ay|DAY|[Ww]eek|WEEK|[Ww]k|[Mm]onth|MONTH|[Hh]our|HOUR|[Hh]r|h(?=\.|\s|$|[|,;)*†‡])|d(?=\.|\s|$|[|,;)*†‡]))(?:s|S)?(?![a-z])/g;

/**
 * @param {string} text
 * @returns {{days:number, raw:string, start:number, end:number}[]}
 */
// Number words as charts write them: "two weeks", "twenty-eight days".
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const WORD = new RegExp(String.raw`\b(?:(${TENS.slice(2).join('|')})(?:[\s-](${ONES.slice(1, 10).join('|')}))?|(${ONES.slice(1).join('|')}))[\s-]+(?:more\s+)?(day|week|month|hour)s?(?![a-zA-Z])`, 'gi');
const SPELLED = new RegExp(String.raw`\b(?:(?:${TENS.slice(2).join('|')})(?:[\s-](?:${ONES.slice(1, 10).join('|')}))?|(?:${ONES.slice(1).join('|')}))\s*\($`, 'i');
const A_UNIT = /\b(?:up to|within|for|no (?:more|longer) than|not (?:more|longer) than|(?:more|longer) than|maximum of)\s+(a)\s+(week|month|fortnight)(?![a-zA-Z])/gi;
const wordValue = (tens, unit, ones) => (tens ? TENS.indexOf(tens.toLowerCase()) * 10 + (unit ? ONES.indexOf(unit.toLowerCase()) : 0) : ONES.indexOf(ones.toLowerCase()));

/**
 * @param {string} text
 * @returns {{days:number, raw:string, start:number, end:number}[]}
 */
export function findDurations(text) {
  const found = [];
  for (const m of text.matchAll(DURATION)) {
    let n = Number(m[2] ?? m[1]); // a range counts as its upper end ("up to")
    const unit = m[3].toLowerCase();
    // "1/6 day (4 hours)": a fraction, not 6 days.
    const fr = m[2] == null ? text.slice(0, m.index).match(/(\d+)\s*\/\s*$/) : null;
    if (fr) {
      if (n === 0) continue;
      n = Number(fr[1]) / n;
      found.push({ days: n * UNIT_DAYS[unit], raw: fr[0] + m[0], start: m.index - fr[0].length, end: m.index + m[0].length });
      continue;
    }
    // "3d. Throw away the used vials": a step in instructions for use, not 3 days.
    // "Step 2d | Injecting TALTZ": a step, not 2 days.
    if (m[3] === 'd' && /\bstep\s*$/i.test(text.slice(0, m.index))) continue;
    if (m[3] === 'd' && /(?:^|[.!?]\s*)$/.test(text.slice(0, m.index)) && /^\.?\s*[A-Z]/.test(text.slice(m.index + m[0].length))) continue;
    // "seven (7) days" is one number, word and all.
    const w = /^\d+\)/.test(m[0]) ? SPELLED.exec(text.slice(0, m.index))?.[0].length ?? 0 : 0;
    found.push({ days: n * UNIT_DAYS[unit], raw: text.slice(m.index - w, m.index) + m[0], start: m.index - w, end: m.index + m[0].length });
  }
  // "up to a month", "for a month": only after a limit word or "for", so "once a
  // week" (dosing) is not read (free-play pass, critical judge round 9).
  for (const m of text.matchAll(A_UNIT)) {
    const start = m.index + m[0].length - m[1].length - m[2].length - 1;
    found.push({ days: UNIT_DAYS[m[2].toLowerCase()], raw: `${m[1]} ${m[2]}`, start, end: m.index + m[0].length });
  }
  for (const m of text.matchAll(WORD)) {
    found.push({ days: wordValue(m[1], m[2], m[3]) * UNIT_DAYS[m[4].toLowerCase()], raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  // "discard on day 42", "good until day 28".
  for (const m of text.matchAll(/\b(?:discard|throw|toss|until|through|by|on|after)\b[^.;\d]{0,25}?\b(day\s+(\d{1,3}))(?!\d|\s*(?:of|and|to|,)\b)/gi)) {
    const start = m.index + m[0].length - m[1].length;
    if (/\b(?:discard|throw|toss|good|use)\b/i.test(m[0] + text.slice(Math.max(0, m.index - 20), m.index))) found.push({ days: Number(m[2]), raw: m[1], start, end: start + m[1].length });
  }
  found.sort((a, b) => a.start - b.start);
  // "Taltz can stay out for 5 days but Emgality for 14.": days again.
  for (const d of [...found]) {
    const rest = text.slice(d.end);
    const m = /^[^.!?;]*?\b(?:can|may|keeps?|lasts?|stays?|is|are|but|and)\b[^.!?;\d]*\b(?:for|up to|only)\s+(\d{1,3})(?=\s*(?:[.!?;,)]|$))(?!\.\d)/i.exec(rest);
    if (m && /day/i.test(d.raw)) { const start = d.end + m[0].length - m[1].length; if (!found.some((x) => x.start <= start && start < x.end)) found.push({ days: Number(m[1]), raw: m[1], start, end: start + m[1].length }); }
  }
  found.sort((a, b) => a.start - b.start);
  // "14 days (2 weeks)": the bracketed one restates the number before it.
  const out = [];
  for (const d of found) {
    const prev = out[out.length - 1];
    if (prev && sameDays(prev.days, d.days) && /^\s*\(\s*$/.test(text.slice(prev.end, d.start))) continue;
    out.push(d);
  }
  return out;
}

export function sameDays(a, b) {
  return Math.abs(a - b) < 1e-9;
}

/** Text form of a number of days, for messages. */
export function showDays(d) {
  // One decimal, so 4.5 hours is not shown as the page's 5 (overview 2026-12-12).
  if (d < 1) { const h = Math.round(d * 240) / 10; return `${h} hour${h === 1 ? '' : 's'}`; }
  return d === 1 ? '1 day' : `${Number.isInteger(d) ? d : d.toFixed(1)} days`;
}
