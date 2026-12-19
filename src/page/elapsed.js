// A day count that sets no limit: how long a medicine has already been out,
// how much time is left, what an old label said, or a question. "After 10 days
// at room temperature, a Humira pen still has 4 days left" is true; Perse
// called both numbers wrong, and its fix wrote "still has 14 days left"
// (blind judge 15, 2026-12-16).
//
// Returns null (a limit: check it as always), 'none' (no limit: no verdict and
// no fix), or, when the sentence does draw a conclusion from the time passed:
//   'permits'  "has been out for 10 days and can still be used"
//   'discards' "has been out for 20 days: throw it away"
// Those two are compared with the label in softly() below.

import { findDurations } from '../resolver/durations.js';

const LIMIT = /\b(?:up to|within|no (?:more|longer) than|not (?:more|longer) than|(?:more|longer) than|maximum(?: of)?|max\.?|limit(?:ed)?(?: is| of| to)?|at most|over|beyond|past|exceed\w*)\s*(?:(?:a|the)\s+)?(?:maximum of\s+|total of\s+)?$/i;
const ABOUT = String.raw`(?:(?:about|around|roughly|only|just|nearly|almost|at least|already|some)\s+)*`;
const MONTH = String.raw`(?:(?:jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(?:\d{1,2},?\s+)?`;
// "has been out of the fridge for 25 days", "was left out for 5 days", "sat on the counter for 3 days".
const PASSED = [
  new RegExp(String.raw`\b(?:has|have|had|it['’]s|['’]ve)\s+(?:already\s+|now\s+)?been\b([^.;:]*?)\s(?:for\s+)?${ABOUT}$`, 'i'),
  new RegExp(String.raw`\b(?:was|were)\s+(?:accidentally\s+|left\b|kept\b|stored\b|out\b|outside\b|sitting\b|open\b|unrefrigerated\b|at room temp)([^.;:]*?)\bfor\s+${ABOUT}$`, 'i'),
  new RegExp(String.raw`\b(?:sat|stayed|spent)\b([^.;:]*?)\s(?:for\s+)?${ABOUT}$`, 'i'),
  new RegExp(String.raw`(?<!\b(?:be|been|is|are|if|when|once|or|and|not)\s)\b(?:left|kept|stored)\s+(?:their|the|my|her|his|an?|it|them|your|our)\b([^.;:]*?)\bfor\s+${ABOUT}$`, 'i'),
];
// Between "was taken out" and the number, words that start a new statement: "... and can be kept for 30 days".
const RESTART = /\b(?:can|may|must|should|could|will|is|are|keeps?|use|discard|throw|store|within|since|limit|stable|good|you(?:['’]ve| have| get| got))\b/i;
const THROWN = /\b(?:discard\w*|throw\w*|thrown|dispos\w*|toss(?:ed)?|replace[ds]?|get rid|(?:do not|don['’]t|never|must not|should not|shouldn['’]t|cannot|can['’]t|can no longer|no longer) (?:be )?(?:use|used|inject|injected|safe|good))\b/i;
const USABLE = /\b(?:can|may|could)\s+(?:still\s+|safely\s+)*(?:be\s+)?(?:still\s+)?(?:used?|inject(?:ed)?|given|kept|return(?:ed)?)\b|\bstill\s+(?:good|fine|safe|usable|ok(?:ay)?)\b|\bis\s+(?:fine|ok(?:ay)?|safe|usable)\b|\bstill\s+within\b|\buse it as normal\b|\bkeep (?:going|using)\b/i;
// "... was out for three weeks. Told the patient this is fine", "...; we said it can still be used":
// the conclusion is in the next sentence or clause, whoever passed it on (blind judge 20).
const TELLER = String.raw`(?:(?:we|i|you|they|she|he|staff|the\s+\w+|our\s+\w+)\s+)?(?:told|advised|said|informed|reassured|assured|confirmed)(?:\s+(?:to\s+)?(?:the\s+|our\s+|a\s+|this\s+)?\w+)?\s+`;
const NEXT_SAYS = new RegExp(String.raw`^[.!?;,]?\s*(?:(?:so|and|then)\s+)?(?:${TELLER})?(?:that\s+)?(?:this|that|it|it['’]s|they|the\s+(?:vial|pen|syringe|medicine|insulin|product|dose|cartridge))\b[^.!?;]*`, 'i');
const REFUSED = /\b(?:not|no|never|cannot|if|unless)\b|n['’]t\b|\?/i;
const LEFT = /^\s*(?:(?:are|is)\s+)?(?:left|remain(?:s|ing)?|to go)\b/i;
const FORBIDS_FOR = /\b(?:do not|don['’]t|never|must not|mustn['’]t|cannot|can['’]t|should not|shouldn['’]t)\s+(?:be\s+)?(?:keep|kept|store[ds]?|leave|left|use[ds]?|let)\b([^.;:,]*)\bfor\s+$/i;

const QUOTED_TO_DENY = /(?:^|\b)(?:myths?\s*[:\-–]|misconceptions?\s*[:\-–]|(?:a\s+)?(?:common\s+)?(?:myth|misconception|mistake|error|rumou?r)\s+(?:is|says)\b|some\s+(?:websites?|sites|pages|people|sources|leaflets|forums|blogs)\s+(?:say|said|claim|claimed|state|suggest)|(?:patients|people|callers|customers|parents)\s+(?:often\s+|sometimes\s+|may\s+)?(?:ask|asked|think|believe|assume|say)\b|is it true that|it is not true that|many\s+(?:people|patients)\s+(?:think|believe))[^.;]*$/i;
const DENIED_NEXT = /^(?:It|They|That|This|You)\s+(?:cannot|can['’]t|can not|does not|doesn['’]t|do not|don['’]t|is not|isn['’]t|should not|shouldn['’]t|must not)(?:\s+(?:be|last|keep|stay|work))?(?:\s+(?:that\s+long|so\s+long|that|so))?\s*(?:[.!?]|$)|^(?:That|This)(?:['’]s| is| was)\s+(?:wrong|incorrect|false|not (?:true|right|correct))\b|^(?:Not true|False|Wrong|Incorrect)\b/i;

const sentenceOf = (text, start, end) => {
  let from = 0, to = text.length, ends = '';
  for (const m of text.matchAll(/[.!?](?=\s|$)|;|\s\|\s/g)) {
    if (m.index < start) from = m.index + m[0].length;
    else if (m.index >= end) { to = m.index; ends = m[0]; break; }
  }
  return { s: text.slice(from, to), at: start - from, ends };
};

/** @param {string} text @param {{start:number,end:number,raw:string}} d */
export function setsNoLimit(text, d) {
  const { s, at, ends } = sentenceOf(text, d.start, d.end);
  // "used to be 14 days, now 45 days": the words about the past end at "now".
  const before = s.slice(0, at);
  const past = before.slice(before.search(/\bnow\b(?!.*\bnow\b)/i) + 1);
  const after = s.slice(at + (d.end - d.start));
  // "opened 40 days ago is still within its in-use period": a conclusion, when no other number is near.
  if (/^\s*(?:ago|earlier)\b/i.test(after) && USABLE.test(after) && !THROWN.test(s) && !REFUSED.test(s) && ends !== '?' && findDurations(s).length === 1) return 'permits';
  // "3 days left of the 7 days it may stay out": the 7 is the limit.
  if (/\b(?:left|remain(?:s|ing)?|to go)\s+(?:out\s+)?of\s+(?:the|its|your|a)\s+$/i.test(before)) return null;
  // "opened 10 days ago", "4 days left", "for another 18 days".
  if (/^\s*(?:ago|earlier)\b/i.test(after) || LEFT.test(after) || (/\banother\s+$/i.test(before) && !/^\s*(?:after|from|once)\b/i.test(after))) return 'none';
  // The other number of a sentence that counts what is left: "After 10 days ..., 4 days left"
  // (not "Throw away after 42 days, even if the vial still has insulin left", Levemir's label).
  if (!LIMIT.test(before) && /\d\s*(?:days?|weeks?|months?|hours?)\s+(?:(?:are|is)\s+)?(?:left|remain(?:s|ing)?|to go)\b/i.test(s)) return 'none';
  // "14 days, not 30 days"; "does not need to be thrown away after 28 days".
  if (/\bnot\s+$/i.test(before)) return 'none';
  if (/\b(?:does not|doesn['’]t|do not|don['’]t|need not)\s+(?:need to|have to|be)\b[^.;]*$/i.test(before) && /\b(?:discard\w*|throw\w*)\b/i.test(before)) return 'none';
  // What a label said before: "changed from 14 days to 30 days", "used to keep only 14 days", "Before May 2025 the label allowed 14 days".
  if (/\bfrom\s+$/i.test(before) && /^\s*to\s+\S+/i.test(after) && /\b(?:chang|increas|extend|rais|lengthen|short|reduc|cut|lower|updat|went|mov)\w*/i.test(before)) return 'none';
  if (/\bused to\s+(?:be|keep|last|allow|say|give|have|stay|read)\b/i.test(past)) return 'none';
  // "previously 14 days, now 30 days".
  if (/\b(?:previously|formerly|originally|once|was)\s+(?:up to\s+)?$/i.test(before) && /^\s*[,;(–-]?\s*(?:but\s+|and\s+)?(?:it is\s+|is\s+)?now\b/i.test(after)) return 'none';
  // "We were told 30 days but the label says 20"; "some old leaflets say 42 days, ignore those".
  if (/\b(?:told|thought|believed|assumed|heard|old(?:er)?|earlier|previous|last year)\b[^.;]*$/i.test(past) && /^[^.;]*?\b(?:but|however|yet|although|whereas)\b[^.;]*\b(?:label|now|actually|FDA|correct|really|it['’]s|is|says?)\b/i.test(after) && findDurations(after).length) return 'none';
  if (/^[^.;]*\b(?:ignore|disregard|outdated|out of date|(?:is|are|was|were) (?:wrong|incorrect)|no longer (?:right|correct|true|current|valid|appl(?:y|ies)|holds?|stands?|in (?:effect|force)))\b/i.test(after) && !findDurations(after).length) return 'none';
  if (/\b(?:previously|formerly|originally)\s+(?:said|allowed|gave|was|listed|read|stated)\b/i.test(past)) return 'none';
  // "The old Victoza leaflet said 14 days", "Our handout (pre-2020) said 14 days": what an old paper said.
  if (/\b(?:old(?:er)?|previous|earlier|former|outdated|superseded|(?:pre-?)?(?:19|20)\d\d)\b[^.;]*\b(?:leaflets?|labels?|handouts?|inserts?|sheets?|versions?|polic(?:y|ies)|cards?|guides?|guidance|advice|charts?|instructions|FAQs?|articles?)\b[^.;]*\b(?:said|stated|gave|allowed|listed|read|had|used)\s+(?:up to\s+|only\s+|just\s+)?$/i.test(past)) return 'none';
  if (new RegExp(String.raw`\b(?:before|until|prior to)\s+(?:the\s+)?${MONTH}(?:19|20)\d\d\b[^.;]*\b(?:said|allowed|gave|was|were|listed|read|stated|could|had to)\b[^.;]*$`, 'i').test(past)) return 'none';
  // "the old limit of 30 days no longer applies", "it was 30 days before May 2025": a change note, right as written (blind judge 23).
  if (/\b(?:old(?:er)?|previous|earlier|former|outdated|superseded)\s+(?:\w+\s+){0,2}?(?:limit|rule|guidance|advice|number|figure|window|wording|instruction)s?\s+(?:of|was|were|said|stated|gave|allowed)\s+(?:up to\s+|only\s+)?$/i.test(past) && !/^[^.;]*\bstill\b/i.test(after)) return 'none';
  if (/\b(?:was|were|used to be)\s+(?:up to\s+|only\s+)?$/i.test(before) && new RegExp(String.raw`^\s*(?:before|until|prior to)\s+(?:the\s+)?(?:${MONTH}(?:19|20)\d\d|(?:19|20)\d\d\s+label|label version \d+)\b`, 'i').test(after)) return 'none';
  // "Trulicity pen out 9 days; limit is 21 days": how long it has been out, in a log's shorthand.
  if (/\bout\s+$/i.test(before) && !/\b(?:can|may|could|be|stays?|kept|keep|up to|max(?:imum)?|limit|allowed|ok(?:ay)?|fine)\b[^.;]*$/i.test(before)) return 'none';
  // A number quoted to deny it: "Myth: Humira keeps for 30 days. Fact: 14 days", "Some websites say
  // 30 days. That is wrong", "Patients ask whether it can be kept out for 30 days. It cannot."
  // Fixing it would make a right page wrong (blind judge 18).
  if (QUOTED_TO_DENY.test(past)) return 'none';
  if (DENIED_NEXT.test(text.slice(d.end + after.length).replace(/^[.!?;]\s*/, ''))) return 'none';
  // "30 days' worth of labels", "4 weeks of doses", "a 28-day supply": an amount, not a limit (blind judges 18, 19).
  if (/^\s*['’]?s?\s*worth\b|^\s*of\s+(?:doses|injections|treatment|therapy|medicine|supply)\b|^\s*['’]?s?\s+supply\b/i.test(after)) return 'none';
  // A question states nothing: "Can a Repatha pen be used after 10 days out of the fridge?"
  if (ends === '?' && !LIMIT.test(before)) return 'none';

  const passed = PASSED.some((re) => { const m = re.exec(before); return m && !RESTART.test(m[1]); });
  if (passed) {
    // "has been at room temperature for more than 14 days, throw it away" is a limit.
    if (/\b(?:more|longer) than\s*$|\b(?:over|beyond|past|up to)\s*$/i.test(before)) return THROWN.test(s) || USABLE.test(s) ? null : 'none';
    if (THROWN.test(s)) return 'discards';
    if (USABLE.test(s)) return 'permits';
    const next = NEXT_SAYS.exec(text.slice(d.end + after.length))?.[0] ?? '';
    return USABLE.test(next) && !REFUSED.test(next) && !findDurations(next).length ? 'permits' : 'none';
  }
  // "Do not keep an opened Lantus pen for 56 days".
  const no = FORBIDS_FOR.exec(before);
  if (no && !/\b(?:keep|store|use|can|may|discard|back|return|and|but|or|than|outside|above|until|unless)\b/i.test(no[1]) && !/^\s*(?:after|from|or (?:more|longer))\b/i.test(after)) return 'discards';
  return null;
}

/**
 * "left out for 25 days, which is within the 30-day limit, so it may still be used": the 30 is a
 * limit, but changing it alone leaves "within the 20-day limit, so it may still be used". True when
 * another number in the same sentence says what to do after time already out (blind judge 20).
 */
export function elapsedBeside(text, d) {
  const { s, at } = sentenceOf(text, d.start, d.end);
  const from = d.start - at;
  return findDurations(text).some((o) => o.start !== d.start && o.start >= from && o.end <= from + s.length && ['permits', 'discards'].includes(setsNoLimit(text, o)));
}

/**
 * A number from a 'permits' or 'discards' sentence, once the label's number is
 * known. 'fine' when the two can both be true ("out for 20 days: throw it
 * away", label 14), 'wrong' when they cannot ("out for 20 days, can still be
 * used", label 14). Never a fix.
 */
export const softly = (soft, direction) => ((soft === 'discards' && direction === 'looser_than_label') || (soft === 'permits' && direction === 'stricter_than_label') ? 'fine' : 'wrong');

/**
 * "You opened it 10 days ago, so 20 days remain": time used plus time left is
 * the limit the writer has in mind (30 days), and that can be checked. Only
 * when a passage holds exactly one of each.
 * @returns {{days:number, raw:string, start:number, end:number, parts:number[]}|null}
 */
export function usedAndLeft(text) {
  const ds = findDurations(text);
  if (ds.length !== 2) return null;
  const [used, left] = ds;
  const after = (d) => text.slice(d.end);
  const before = (d) => text.slice(0, d.start);
  const isLeft = LEFT.test(after(left)) || /\b(?:another|for|have)\s+$/i.test(before(left)) && (/\bmore\b/i.test(left.raw) || /\banother\s+$/i.test(before(left)));
  if (!isLeft || /\?/.test(text.slice(0, left.end))) return null;
  // The last sentence before the number, so "has been" two sentences back does not count.
  const said = before(used).split(/[.!?;]\s/).at(-1);
  const isUsed = /^\s*(?:ago|earlier)\b/i.test(after(used)) || PASSED.some((re) => { const m = re.exec(said); return m && !RESTART.test(m[1]); }) || /^\W*after\s+$/i.test(said);
  if (!isUsed || /\b(?:doses?|refills?|injections?|appointment)\b/i.test(text)) return null;
  return { days: used.days + left.days, raw: `${used.raw} used + ${left.raw.replace(/\s*more\s+/i, ' ')} left`, start: left.start, end: left.end, parts: [used.start, left.start] };
}
