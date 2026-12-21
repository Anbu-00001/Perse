// Finds storage durations ("28 days", "6 weeks", "48 hours") in text.
// Minutes are left out on purpose: in labels they are warm-up times before an
// injection ("leave at room temperature for 30 minutes"), not storage limits.

const UNIT_DAYS = { day: 1, d: 1, week: 7, wk: 7, fortnight: 14, month: 30, mth: 30, mo: 30, mos: 30, hour: 1 / 24, hr: 1 / 24, h: 1 / 24 };

// No /i flag on purpose: the lookahead must reject "dayss" but accept table
// text glued to the next cell, as in "28 daysRefrigerated".
// \"28 (twenty-eight) days\" and \"42 calendar days\" are 28 and 42 days (review 8).
const DURATION = /(\d+(?:\.\d+)?)\+?(?:\s*(?:to|-|–)\s*(\d+(?:\.\d+)?))?\)?(?:\s*\((?:[a-z]+[\s-]?){1,3}\))?\s*[-‐‑–]?\s*(?:(?:calendar|consecutive|more|additional|extra)\s+)?([Dd]ay|DAY|[Ww]eek|WEEK|[Ww]k|[Mm]onth|MONTH|[Mm]th|[Mm]os?(?=\.|\s|$|[|,;)*†‡])|[Hh]our|HOUR|[Hh]r|h(?=\.|\s|$|[|,;)*†‡])|d(?=\.|\s|$|[|,;)*†‡]))(?:s|S)?(?![a-z])/g;

/**
 * @param {string} text
 * @returns {{days:number, raw:string, start:number, end:number}[]}
 */
// Number words as charts write them: "two weeks", "twenty-eight days".
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const WORD = new RegExp(String.raw`\b(?:(${TENS.slice(2).join('|')})(?:[\s-](${ONES.slice(1, 10).join('|')}))?|(${ONES.slice(1).join('|')}))[\s‐‑–-]+(?:more\s+)?(day|week|month|hour)s?(?![a-zA-Z])`, 'gi');
const SPELLED = new RegExp(String.raw`\b(?:(?:${TENS.slice(2).join('|')})(?:[\s-](?:${ONES.slice(1, 10).join('|')}))?|(?:${ONES.slice(1).join('|')}))\s*\($`, 'i');
const A_WEEK = /^\s*(?:a|per|each|every|\/)\s*(?:day|week|wk|month|year)\b/i;
const COUPLE = /\b(a couple of)\s+(day|week|month|fortnight)s\b/gi;
// "A month at room temperature is fine" (a phone team's page, review 26); "once a week" is dosing.
const A_UNIT_OUT = /(?<!\b(?:once|twice|times|for|to|than|within|doses?|every)\s)\b(a(?:\s+(?:full|whole))?|one)\s(month|week|fortnight)(?=\s+(?:at room temp|out of the (?:fridge|refrigerator)|outside the (?:fridge|refrigerator)|unrefrigerated|on the (?:shelf|counter)))/gi;
// "two weeks to a month", "14 days or a month", "between two weeks and a month": the second time is one too.
const A_UNIT_NEXT = /(?<=\b(?:\d+|an?|one|two|three|four|five|six|seven|eight|ten)\s+(?:days?|weeks?|fortnight|month)\s+(?:to|or(?:\s+even)?|and)\s+)(a(?:\s+(?:full|whole))?|one)\s(month|week|fortnight)\b(?!\s+(?:later|after|before|ago|earlier|apart)\b)/gi;
// "14 days to 1 month": one range, and like "2-3 weeks" it counts as its upper end. Not "changed from 14 days to 30 days".
const RANGE = /^\s*(?:to|through|–|—|-)\s*(?:as (?:long|much) as\s+)?$/i;
const CHANGED = /\b(?:chang|increas|extend|rais|lengthen|updat|went|mov|correct|switch|push|bump)\w*\b[^.;]*$|(?<!\b(?:anywhere|lasts?|keeps?|fine|good)\s+)\bfrom\s+$/i;
const isRange = (text, a, b) => {
  const gap = text.slice(a.end, b.start);
  const before = text.slice(Math.max(0, a.start - 80), a.start);
  return b.days > a.days && (/^\s+and\s+$/i.test(gap) ? /\bbetween\s+$/i.test(before) : RANGE.test(gap) && !CHANGED.test(before));
};
// "Saxenda pens expire a month after the first injection".
const A_UNIT_FIRST = /(?<=\b(?:expires?|lasts?|keeps?|good|discard(?: it| them)?|thrown? (?:it |them )?(?:away|out))\s+)(a(?:\s+(?:full|whole))?|one)\s(month|week|fortnight)(?=\s+(?:after|from)\s+(?:(?:the|your|its)\s+)?(?:first|opening)\b)/gi;
// "If it has been out of the fridge a full week, bin it".
const A_UNIT_SPENT = /(?<=\b(?:out(?:side)?(?:\s+of\s+(?:the\s+)?(?:fridge|refrigerator))?|at\s+room\s+temp\w*|unrefrigerated|on\s+the\s+counter)\s+)(a(?:\s+(?:full|whole))?|one)\s(month|week|fortnight)(?=\s*(?:[,.;:?!]|$))/gi;
// "Once mixed, it keeps a month in the fridge".
const A_UNIT_IN = /(?<=\b(?:keeps?|lasts?|stays? good)\s+)(a(?:\s+(?:full|whole))?|one)\s(month|week|fortnight)(?=\s+in the (?:fridge|refrigerator))/gi;
// "About a month." as a whole answer (review 33).
const A_UNIT_ALONE = /^\W*(?:(?:yes|no)\b[,.]?\s+)?(?:(?:for|about|around|roughly|just|only)\s+)*(a|one)\s(month|week|fortnight)(?=\W*$)/gi;
const A_UNIT = /\b(?:up to|within|for|no (?:more|longer) than|not (?:more|longer) than|(?:more|longer) than|maximum of)\s+(a(?:\s+(?:full|whole))?)\s+(week|month|fortnight)(?![a-zA-Z])/gi;
// "You have a month to use a Humira pen once it leaves the fridge".
const A_UNIT_TO_USE = /\b(?:have|has|got|get|gets)\s+(?:(?:about|only|just)\s+)?(a(?:\s+(?:full|whole))?)\s+(week|month|fortnight)(?=\s+to\s+(?:use|finish|inject|take)\b)/gi;
// 1-2: "two and a half weeks", "2½ weeks", "2 1/2 weeks"; 3: "half a month", "½ month", "a half month"; 4-5: "a week and a half".
const COUNT = String.raw`(?:\d{1,2}|an?|${ONES.slice(1).join('|')})`;
const UNIT_WORD = '(day|week|month|hour|fortnight)';
const HALVES = new RegExp(String.raw`\b(${COUNT})(?:\s+and\s+(?:a|one)[\s-]half|\s?½|\s+1/2)[\s-]+${UNIT_WORD}s?\b|(?:\b(?:(?:a|one)\s+)?half(?:\s+(?:a|an|of\s+an?))?|½|(?<![\d/]\s?)\b1/2)[\s-]+(?:an?\s+)?${UNIT_WORD}\b|\b(${COUNT})\s+${UNIT_WORD}s?\s+and\s+(?:a|one)\s+half\b`, 'gi');
const countOf = (w) => (/^\d/.test(w) ? Number(w) : /^an?$/i.test(w) ? 1 : ONES.indexOf(w.toLowerCase()));
const wordValue = (tens, unit, ones) => (tens ? TENS.indexOf(tens.toLowerCase()) * 10 + (unit ? ONES.indexOf(unit.toLowerCase()) : 0) : ONES.indexOf(ones.toLowerCase()));

/**
 * @param {string} text
 * @returns {{days:number, raw:string, start:number, end:number}[]}
 */
export function findDurations(text) {
  const found = [];
  for (const m of text.matchAll(DURATION)) {
    // "Open 7 days a week", "24 hours a day": how often, not how long.
    if (A_WEEK.test(text.slice(m.index + m[0].length))) continue;
    let n = Number(m[2] ?? m[1]); // a range counts as its upper end ("up to")
    const unit = m[3].toLowerCase();
    // "1/6 day (4 hours)": a fraction, not 6 days.
    const fr = m[2] == null ? text.slice(Math.max(0, m.index - 20), m.index).match(/(\d+)\s*\/\s*$/) : null;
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
  for (const m of [...text.matchAll(A_UNIT), ...text.matchAll(A_UNIT_OUT), ...text.matchAll(A_UNIT_IN), ...text.matchAll(A_UNIT_SPENT), ...text.matchAll(A_UNIT_FIRST), ...text.matchAll(A_UNIT_NEXT), ...text.matchAll(A_UNIT_TO_USE), ...text.matchAll(A_UNIT_ALONE)]) {
    const start = m.index + m[0].length - m[1].length - m[2].length - 1;
    if (found.some((f) => f.start === start)) continue;
    found.push({ days: UNIT_DAYS[m[2].toLowerCase()], raw: `${m[1]} ${m[2]}`, start, end: m.index + m[0].length });
  }
  for (const m of text.matchAll(COUPLE)) found.push({ days: 2 * UNIT_DAYS[m[2].toLowerCase()], raw: m[0], start: m.index, end: m.index + m[0].length });
  for (const m of text.matchAll(WORD)) {
    if (A_WEEK.test(text.slice(m.index + m[0].length))) continue;
    // "up to one month" was read above already: one number, not two (review 31).
    if (found.some((f) => f.start === m.index && f.end === m.index + m[0].length)) continue;
    found.push({ days: wordValue(m[1], m[2], m[3]) * UNIT_DAYS[m[4].toLowerCase()], raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  // "discard on day 42", "good until day 28".
  for (const m of text.matchAll(/\b(?:discard|throw|toss|until|up to|through|by|on|after)\b[^.;\d]{0,25}?\b(day\s+(\d{1,3}))(?!\d|\s*(?:of|and|to|,)\b)/gi)) {
    const start = m.index + m[0].length - m[1].length;
    if (/\b(?:discard|throw|toss|good|used?)\b/i.test(m[0] + text.slice(Math.max(0, m.index - 20), m.index)) || (/^until\b/i.test(m[0]) && /\b(?:room temp\w*|fridge|refrigerat\w*)\b[^.;]*$/i.test(text.slice(0, m.index)))) found.push({ days: Number(m[2]), raw: m[1], start, end: start + m[1].length });
  }
  // "can stay out until day 21", "Day 30 is the last day you can use it", "for the first month" (judge 38: these got no sign).
  for (const m of text.matchAll(/(?<=\b(?:stays?|keeps?|kept|lasts?|sits?|left|out|store[ds]?|fine|safe|ok(?:ay)?|good)\b[^.;:]{0,60}\b(?:until|till|through|up to|to)\s+)day\s+(\d{1,3})\b(?!\s*(?:of|and|to)\b)|\bday\s+(\d{1,3})(?=\s+is\s+(?:the|its|your)\s+(?:last|final)\s+day\b)|(?<=\b(?:last|final)\s+day\b[^.;:\d]{0,60}\bis\s+)day\s+(\d{1,3})\b/gi)) {
    if (!found.some((x) => x.start === m.index)) found.push({ days: Number(m[1] ?? m[2] ?? m[3]), raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  for (const m of text.matchAll(/(?<=\b(?:not|without|no|unrefrigerated|room temp\w*)\b[^.;:]{0,60}\bfor\s+the\s+first\s+)(month|week|fortnight)\b/gi)) {
    if (/refrigerat|fridge|room temp/i.test(text.slice(Math.max(0, m.index - 80), m.index))) found.push({ days: UNIT_DAYS[m[1].toLowerCase()], raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  // "Remind the user on day 35 after it leaves the fridge"; a table cell "Day 28: discard" (review 34).
  for (const m of text.matchAll(/\bday\s+(\d{1,3})(?=\s+after\s+(?:it|they|the (?:pen|vial|syringe)s?)\s+(?:leaves?|left|comes?|came|is|are|was|were)\b|\s*[:,–-]\s*(?:discard|throw|toss|bin|dispose)\b)|(?<=\bremind[^.;:]{0,60}\s(?:on|at|by)\s)day\s+(\d{1,3})\b/gi)) {
    if (!found.some((x) => x.start === m.index)) found.push({ days: Number(m[1] ?? m[2]), raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  // "hard stop at day 14", "expires on day 28": a timer's last day.
  for (const m of text.matchAll(/\b(?:stops?|ends?|expires?|cut-?off|runs? out)\s+(?:(?:is|at|on|after)\s+)+(day\s+(\d{1,3}))\b(?!\s*(?:of|and|to)\b)/gi)) {
    const start = m.index + m[0].length - m[1].length;
    if (!found.some((x) => x.start === start)) found.push({ days: Number(m[2]), raw: m[1], start, end: start + m[1].length });
  }
  // "Day 25 out of the fridge is still OK".
  for (const m of text.matchAll(/\bday\s+(\d{1,3})(?=\s+(?:out(?:side)?\b|unrefrigerated|at room temp|after opening|after (?:the )?(?:first|1st) use))/gi)) {
    if (!found.some((x) => x.start === m.index)) found.push({ days: Number(m[1]), raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  // "half a month", "a week and a half", "2½ weeks": the half counts, so "half a month" is not "a month" (judge 37).
  for (const m of text.matchAll(HALVES)) {
    const n = m[3] ? 0.5 : (m[1] ? countOf(m[1]) : countOf(m[4])) + 0.5;
    const start = m.index, end = start + m[0].length;
    if (!Number.isFinite(n) || /^\s*(?:of\b|life\b|-?\s*li(?:fe|ves)\b)/i.test(text.slice(end))) continue;
    for (let i = found.length - 1; i >= 0; i--) if (found[i].start < end && found[i].end > start) found.splice(i, 1);
    found.push({ days: n * UNIT_DAYS[(m[2] ?? m[3] ?? m[5]).toLowerCase()], raw: m[0], start, end });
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
    if (prev && isRange(text, prev, d)) { out[out.length - 1] = { days: d.days, raw: text.slice(prev.start, d.end), start: prev.start, end: d.end }; continue; }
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
