// Finds storage durations ("28 days", "6 weeks", "48 hours") in text.
// Minutes are left out on purpose: in labels they are warm-up times before an
// injection ("leave at room temperature for 30 minutes"), not storage limits.

const UNIT_DAYS = { day: 1, week: 7, wk: 7, month: 30, hour: 1 / 24, hr: 1 / 24 };

// No /i flag on purpose: the lookahead must reject "dayss" but accept table
// text glued to the next cell, as in "28 daysRefrigerated".
const DURATION = /(\d+(?:\.\d+)?)(?:\s*(?:to|-|–)\s*(\d+(?:\.\d+)?))?\s*([Dd]ay|DAY|[Ww]eek|WEEK|[Ww]k|[Mm]onth|MONTH|[Hh]our|HOUR|[Hh]r)(?:s|S)?(?![a-z])/g;

/**
 * @param {string} text
 * @returns {{days:number, raw:string, start:number, end:number}[]}
 */
export function findDurations(text) {
  const out = [];
  for (const m of text.matchAll(DURATION)) {
    const n = Number(m[2] ?? m[1]); // a range counts as its upper end ("up to")
    const unit = m[3].toLowerCase();
    out.push({ days: n * UNIT_DAYS[unit], raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out;
}

export function sameDays(a, b) {
  return Math.abs(a - b) < 1e-9;
}

/** Text form of a number of days, for messages. */
export function showDays(d) {
  if (d < 1) return `${Math.round(d * 24)} hours`;
  return `${Number.isInteger(d) ? d : d.toFixed(1)} days`;
}
