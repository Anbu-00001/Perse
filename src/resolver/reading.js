// A sentence can hold the label's own number and still say something the label
// does not: "Store Humira in the freezer for up to 14 days", "for more than 14
// days", "must not be stored ... for 14 days" (review 8,
// 2026-12-07: all three were called right). Perse does not call such a line
// right; a person reads it.

const NOT = /\b(?:not|never|no|avoid|without|cannot)\b|n['’]t\b|\b(?:out of|away from)\s+(?:the\s+)?$/i;
const DISCARD = /\b(?:discard|throw|thrown|dispos\w*|destroy\w*|get rid|replace[ds]?|expire[ds]?|unusable|if|unless|whichever)\b/i;

// The sentence, list item, table cell or row part the number is in.
function sentenceOf(text, at) {
  let start = 0;
  let end = text.length;
  for (const m of text.matchAll(/[|;\n]|[.!?](?=\s|$)/g)) {
    if (m.index >= at) { end = m.index; break; }
    start = m.index + m[0].length;
  }
  return { s: text.slice(start, end), at: at - start };
}

const FROZEN = [
  /\bin(?:to)?\s+(?:the\s+|a\s+|your\s+)?(?:deep[- ])?freezer\b/gi,
  /\b(?:store[ds]?|keep|kept|stay|stays|leave|left|remain|remains|be)\s+(?:[\w-]+\s+){0,4}frozen\b/gi,
  /(?<![\w'’])freeze\b/gi,
  // "-20°C" after a space; "2-8°C" and "2 °C - 8 °C" are ranges.
  /(?<=[\s(])(?<![\d°º˚CF]\s)[-−–]\d{1,2}\s*(?:°|º|˚|degrees?)\s*[CF]\b/gi,
];
// Permission, not "has been kept ... for longer than 14 days" (a reason to throw it away on real labels).
const PERMITS = /\b(?:may|can|could|ok|okay|fine|safe|stable|good|lasts?)\b|^\W*(?:store|keep|use|leave)\b/i;

/**
 * Words in the number's own sentence that turn it away from what the label
 * says, or null. `quotes` are the label lines the number matched: a label that
 * itself speaks of the freezer is not contradicted by a page that does.
 */
export function readsOtherwise(claim, quotes = []) {
  if (claim.at == null) return null;
  const { s, at } = sentenceOf(claim.text, claim.at);
  const before = s.slice(0, at);
  if (!quotes.some((q) => /freez|frozen/i.test(q))) {
    for (const re of FROZEN) {
      for (const m of s.matchAll(re)) {
        if (NOT.test(s.slice(Math.max(0, m.index - 40), m.index)) || /\b(?:if|was|were|been|has|have|from)\b[^,]*$/i.test(s.slice(0, m.index))) continue;
        return m[0].trim();
      }
    }
  }
  // "for more than 14 days" is the label's limit only where the sentence forbids or discards.
  const past = /\b(?:more than|longer than|at least|no less than|not less than|a minimum of|minimum of|beyond|over)\s*$/i.exec(before);
  // "two groups: up to 14 days, or more than 14 days" names one limit twice; it permits nothing past it.
  const twoGroups = past && /\bup to\s+\d+\s*\w+\s*,?\s*(?:or|and|versus|vs\.?)\s*$/i.test(before.slice(0, past.index));
  if (past && !twoGroups && !DISCARD.test(s) && PERMITS.test(s)) {
    const forbids = NOT.test(before.slice(0, past.index));
    if (!forbids) return `${past[0].trim()} ${claim.raw ?? ''}`.trim();
  }
  // "14 days or longer", "28 days or more", "14 days and beyond": the same open end, after the number (review 24).
  const after = s.slice(at + String(claim.raw ?? '').length);
  // "14+ days" carries its open end inside the number.
  const openEnd = /^\d+\+/.test(String(claim.raw ?? '')) ? [''] : /^\s*(?:\+|,?\s*(?:or|and)\s+(?:longer|more|beyond|over|above|greater|after)\b(?!\s+(?:than|\d)))/i.exec(after);
  if (openEnd && !DISCARD.test(s) && PERMITS.test(s) && !NOT.test(before)) return `${claim.raw ?? ''}${openEnd[0].replace(/^\s*,?/, ' ').replace(/^\s+\+/, '+')}`.trim();
  // "14 days, then put back in the fridge and used for another 14 days": the label's number, twice over.
  const again = /\b(?:for|and|then)\s+(?:then\s+)?(?:for\s+)?(?:another|a further|an additional|an extra)\s+(?:\d+|[a-z]+)\s+(?:hours?|days?|weeks?|months?)\b/i.exec(s);
  const first = again ? s.slice(0, again.index) : '';
  // Only a number given before it in the sentence: "opened 10 days ago ... another 18 days" is time used and left.
  if (again && at < again.index + again[0].length && (at < again.index || !/\b(?:ago|already)\b/i.test(s)) && /\d\s*-?(?:hours?|days?|weeks?|months?)\b/i.test(first) && !NOT.test(first) && !/\b(?:discard|throw\w*|dispos\w*)\b/i.test(s)) return again[0];
  // "up to 30 days, as many times as you like": the label allows one period, not any number of them (review 33).
  const often = /\b(?:as (?:many times|often) as|any number of times|over and over|again and again|repeatedly)\b/i.exec(s);
  if (often && PERMITS.test(s) && !NOT.test(s.slice(0, often.index))) return often[0];
  // "must not be stored at room temperature for 14 days": no limit word between, so it denies the label's number.
  const deny = /(?:\bnot|\bnever|\bcannot|n['’]t)\s+(?:be\s+)?(?:stored?|kept|keep|left|leave|used?|stay|last)\b([^,:]*)$/i.exec(before);
  if (deny && !/\b(?:more|longer|beyond|exceed\w*|past|over|after|within|until|unless|except|outside|above|than|back|return\w*|and|but|or)\b/i.test(deny[1]) && !/^\S+\s*(?:days?|weeks?|months?|hours?)?\s*(?:after|from|past|later|or more|or longer)\b/i.test(s.slice(at))) {
    return deny[0].trim().slice(0, 80);
  }
  return null;
}
