// The label's number in the page's own shape. "14 days" -> "30 days", "14-day" ->
// "30-day", "two weeks" -> "30 days", "day 42" -> "day 28". Null for a shape a
// person has to rewrite ("5 to 7 days", "16 more days"). One function for the
// offer and for the edit: the pop-up offered "Use the label's 30 days" on "two
// weeks" and then refused it (review 16).

const DAY = /^(\d{1,3})(\s|[-‐‑–])?(days?)$/i;
const OTHER = /^(?:\d{1,4}|a|[a-z]+(?:[\s-][a-z]+)?)([\s-])(days?|weeks?|wks?|months?|mths?|mos?|hours?|hrs?)$/i;
const HOURS = /^\d{1,3}\s?h$/;

export function replacement(raw, days) {
  const r = String(raw ?? '').replace(/\u00a0/g, ' ');
  if (!Number.isInteger(days) || days <= 0 || days > 999) return null;
  const s = days === 1 ? '' : 's';
  const m = DAY.exec(r);
  if (m) {
    // "1 day" becomes "7 days" and "14 days" becomes "1 day" (review 11);
    // "14-day" stays as typed, since "a 30-day supply" is singular.
    const unit = /[-‐‑–]/.test(m[2] ?? '') ? m[3] : `${m[3].replace(/s$/i, '')}${s && (m[3] === m[3].toUpperCase() ? 'S' : 's')}`;
    return `${days}${m[2] ?? ''}${unit}`;
  }
  // "Max 30d RT".
  const short = /^\d{1,3}(\s?)(d)$/i.exec(r);
  if (short) return `${days}${short[1]}${short[2]}`;
  if (/^\d{1,3}$/.test(r)) return String(days);
  const on = /^(day\s+)\d{1,3}$/i.exec(r);
  if (on) return `${on[1]}${days}`;
  // "fourteen (14) days" -> "30 days".
  if (/^[a-z]+(?:[\s-][a-z]+)?\s*\(\d{1,3}\)\s*(?:days?|weeks?|months?|hours?)$/i.test(r)) return `${days} day${s}`;
  if (HOURS.test(r)) return `${days} day${s}`;
  // "half a month", "a week and a half", "2½ weeks": the whole phrase goes.
  if (/\bhalf\b|½|\d 1\/2\b/i.test(r)) return `${days} day${s}`;
  const o = OTHER.exec(r);
  if (!o || /\b(?:more|additional|extra|another)\b/i.test(r)) return null;
  // "two weeks" -> "30 days"; "a two-week limit" and "a 2-week limit" -> "a 30-day limit".
  return o[1] === '-' && !/s$/i.test(o[2]) ? `${days}-day` : `${days} day${s}`;
}

export const BY_HAND = (raw) => `Perse cannot rewrite "${raw}" safely. Change it by hand.`;
