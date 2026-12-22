// A day count that sets no limit: how long a medicine has already been out,
// how much time is left, what an old label said, or a question. "After 10 days
// at room temperature, a Humira pen still has 4 days left" is true; Perse
// called both numbers wrong, and its fix wrote "still has 14 days left"
// (review 15, 2026-12-16).
//
// Returns null (a limit: check it as always), 'none' (no limit: no verdict and
// no fix), or, when the sentence does draw a conclusion from the time passed:
//   'permits'  "has been out for 10 days and can still be used"
//   'discards' "has been out for 20 days: throw it away"
// Those two are compared with the label in softly() below.

import { findDurations } from '../resolver/durations.js';
import { tooWarmRule, bodyHeat } from '../resolver/temperature.js';
import { aboutTheDose } from './spacing.js';

const LIMIT = /\b(?:up to|within|no (?:more|longer) than|not (?:more|longer) than|(?:more|longer) than|maximum(?: of)?|max\.?|limit(?:ed)?(?: is| of| to)?|at most|over|beyond|past|exceed\w*)\s*(?:(?:a|the)\s+)?(?:maximum of\s+|total of\s+)?$/i;
const ABOUT = String.raw`(?:(?:about|around|roughly|only|just|nearly|almost|at least|already|some)\s+)*`;
const MONTH = String.raw`(?:(?:jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(?:\d{1,2},?\s+)?`;
// "has been out of the fridge for 25 days", "was left out for 5 days", "sat on the counter for 3 days".
const PASSED = [
  new RegExp(String.raw`\b(?:they|he|she|we|i|patient|caller|customer)\s+(?:\w+ly\s+)?(?:kept|left|had|stored)\s+(?!(?:in|at|out|under|below|it in)\b)(?:[\w®’'-]+\s+){1,4}?(?:out|unrefrigerated|at room temp\w*|on the counter|at \d{2,3}\s*°?\s*[CF]\b)([^.;:]*?)\sfor\s+${ABOUT}$`, 'i'),
  new RegExp(String.raw`\b(?:has|have|had|it['’]s|['’]ve)\s+(?:(?:already|now|only|just|currently)\s+)?been\b([^.;:]*?)\s(?:for\s+)?${ABOUT}$`, 'i'),
  // "My Trulicity pen was on the counter for 3 days", "was in my bag for 3 days" (review 37).
  new RegExp(String.raw`\b(?:was|were)\s+(?:accidentally\s+)?(?:on\s+(?:the|an?|my|her|his|their)\s|in\s+(?:my|her|his|their|the|an?)\s+(?!(?:fridge|refrigerator|carton)\b)|not\s+(?:in\s+the\s+(?:fridge|refrigerator)|refrigerated)\b|without\s|at room temp|unrefrigerated\b|out of the (?:fridge|refrigerator)\b)([^.;:]*?)(?<=\s)(?:for\s+)?${ABOUT}$`, 'i'),
  // "Customer kept Humira in her handbag for 3 days at room temperature".
  new RegExp(String.raw`\b(?:they|he|she|we|i|patient|pt|caller|customer|client|member)\s+(?:(?:has|have)\s+)?(?:kept|left|had|stored|carried)\s+(?:[\w®’'-]+\s+){1,3}?(?:(?:in|on|at)\s+(?:the|an?|my|her|his|their|our)\s+(?!(?:[\w-]+\s+)?(?:fridge|refrigerator)\b)|out\b|unrefrigerated\b|at\s+(?:RT|room\s+temp\w*)\b)([^.;:]*?)(?<=\s)(?:for\s+)?${ABOUT}$`, 'i'),
  // "Pt reports Humira out of fridge x 5 days".
  new RegExp(String.raw`\b(?:pt|patient|caller|customer|client|member)\s+(?:reports?|reported|says|said|states|stated|mentions|mentioned)\b[^.;:]*\b(?:out of (?:the )?(?:fridge|refrigerator)|at RT|at room temp\w*|unrefrigerated)\b([^.;:]*?)\s(?:x|for)\s+${ABOUT}$`, 'i'),
  new RegExp(String.raw`\b(?:was|were)\s+(?:accidentally\s+|left\b|kept\b|stored\b|out\b|outside\b|sitting\b|open\b|unrefrigerated\b|at room temp|at \d{2,3}\s*°?\s*[CF]\b)([^.;:]*?)\bfor\s+${ABOUT}$`, 'i'),
  // "patient left at RT x 10 days, OK to use": a call note's shorthand.
  new RegExp(String.raw`\b(?:they|he|she|patient|pt|caller|customer)\s+(?:accidentally\s+)?left\s+(?:it\s+|them\s+)?(?:at\s+(?:RT|room\s+temp\w*)|out)\b([^.;:]*?)\s(?:x|for)\s+${ABOUT}$`, 'i'),
  new RegExp(String.raw`\b(?:sat|stayed|spent)\b([^.;:]*?)\s(?:for\s+)?${ABOUT}$`, 'i'),
  // "I forgot it on the counter for 3 weeks", a question in a help page's heading.
  new RegExp(String.raw`(?<!\b(?:if|when)\s(?:you\s|i\s|they\s)?)\bforgot\b([^.;:]*?)\bfor\s+${ABOUT}$`, 'i'),
  new RegExp(String.raw`(?<!\b(?:be|been|is|are|if|when|once|or|and|not)\s)\b(?:left|kept|stored)\s+(?:their|the|my|her|his|an?|it|them|your|our)\b([^.;:]*?)\bfor\s+${ABOUT}$`, 'i'),
];
// "Log every Humira excursion within 24 hours", "our nurse line calls Humira patients back within 3 days":
// the time a person has to do something, however many storage words stand beside it. Read as a limit,
// one click made the line say "within 14 days of finding it" (review 34). Words that say the medicine
// itself is kept, used or thrown away, between the person and the number, make it a limit again.
const ABOUT_IT = /\b(?:discard\w*|throw\w*|toss\w*|bin|binned|dispos\w*|destroy\w*|replace\w*|(?<!\bthe\s)us(?:e|ed|able|ing)|keeps?|stores?|good|lasts?|stable|tolerat\w*|withstand\w*|inject|take (?:it|them)|expir\w*|safe|fine|ok(?:ay)?|may|can|stays?|limit\w*)\b/i;
const DOES = /\b(?:log|report|record|document|notify|inform|contact|phone|ring|call|e-?mail|message|escalate|submit|file|reply|respond|answer|quarantine|review|update|amend|edit|publish|audit|inspect|investigate|decide|assess|follow up|get back|chase|arrange|check|tell|alert|fill (?:in|out)|sign|complete(?!\s+(?:your|their)\b)|collect|pick up|visit|send|post|mail)(?:s|es)?\b([^.;:]*?)\b(?:with)?in\s+$/i;
const STAFF_DOES = new RegExp(String.raw`(?:\bwe|\b(?:our|the|a|your)\s+(?:[\w-]+\s+){0,2}?(?:team|nurses?|nurse line|pharmacists?|staff|clinic|help ?(?:desk|line)|hotline|managers?|supervisors?|agents?|reps?|coordinators?|callers?|couriers?|drivers?|warehouse|technicians?|assistants?|carers?|caregivers?|doctors?|receptionists?|volunteers?|pharmacy)|\b(?:nurses|pharmacists|staff|agents|support|couriers|technicians))\s+(?:(?:will|should|must|always|then|also|usually|would|try to|aim to|need to|have to)\s+)*(?!(?:say|tell|told|said|advise|recommend|allow|suggest|give|quote|list|state|accept|permit|will|should|must|always|then|also|usually|would|try|aim|need|last|destroy|dispose|discard|replace|change|remove|take|leave|left|had|have|has|is|are|was|were|keep|kept|store|found|at|on|in|of|for|who|that|and|or)(?:s|es|d|ed)?\b)[a-z]+\b([^.;:]*)$`, 'i');
// "A refund for Humira left out of the fridge takes 10 days".
const ERRAND = new RegExp(String.raw`\b(?:refunds?|replacements?|credits?|repl(?:y|ies)|call-?backs?|reviews?|investigations?|decisions?|claims?|tickets?)\b[^.;:]*\btakes?\s+(?:up to\s+)?${ABOUT}$`, 'i');
// "The next webinar is in 21 days", "read by 21 patients in 14 days", "it takes 21 days to become a trainer".
const EVENT_IN = /\b(?:webinars?|sessions?|meetings?|trainings?|courses?|class(?:es)?|audits?|inspections?|releases?|launch(?:es)?|go-?live)\b[^.;:]*\bin\s+$|\b(?:read|viewed|visited|seen)\s+by\b[^.;:]*\b(?:in|over|within)\s+$/i;
// "Take it out as often as you like, each time starts a new 30-day period": the number is the label's, the rule is not.
const FRESH = /\b(?:new|fresh|another|full)\s+$/i;
const AGAIN = /\b(?:each|every) time\b|\bagain\b|\bput (?:it |them )?back\b|\bre-?starts?\b/i;
// "every 7 days" says how often; only replacing or throwing away every 28 days is a limit.
const EVERY = /\bevery\s+$/i;
const RENEWS = /\b(?:replac\w*|chang\w*|swap\w*|discard\w*|throw\w*|toss\w*|new|renew\w*|start\w*|finish\w*|use)\b/i;
// "The pharmacist has 24 hours to answer", "1 week before their first dose", "It took us 4 days", "Wait 2 hours".
const HAS_TO = /\b(?:has|have|had|get|gets)\s+(?:(?:about|only|just)\s+)?$/i;
const TO_ACT = /^\s*to\s+(?!(?:us(?:e|ing)|keep|store|finish|inject|take|discard|throw|get through)\b)[a-z]+/i;
const TOOK = new RegExp(String.raw`\b(?:took(?:\s+(?:us|me|him|her|them|the\s+\w+))?|wait(?:ed)?(?:\s+for)?|older than)\s+${ABOUT}$`, 'i');
const BARE = /\b(?:for|to|within|in|than|after|over|maximum|max|least|most|only|is|are|be|last|lasts|good|limit|:|=|-|–)\s*$/i;
// "36 hours before egg collection": when a dose is given.
const BEFORE_EVENT = /^\s*before\s+(?:(?:your|the|any|each)\s+)?(?:egg collection|surgery|an? (?:scan|operation|procedure)|operation|procedure|appointment|visit|scan|chemotherapy|chemo|exercise|meals?|bed(?:time)?)\b/i;
const CONTACTS = /\b(?:follow(?:s|ed)?[- ]up|checks?[- ]in|calls?|phones?|rings?|texts?|contacts?|messages?|e-?mails?|visits?|books?)\b([^.;:]*)$/i;
// "The Lantus storage line", "the Aimovig fridge", "Emgality storage tickets": the medicine only says which
// page, ticket or fridge is meant, so the time is that thing's, unless the line goes on about the medicine.
const ITS_THING = /\b(?!(?:the|an?|your|our|my|his|her|their|its|this|that|these|those|each|every|any|no|in|of|out|from|to|on|with|without|and|or|main|door|back|clinic|pharmacy|another|new|old|home|same|not|need|needs|see|per|for)\b)[\w®™-]+\s+(?:(?:storage|fridge|room[- ]temp\w*|temperature|vial|pen)\s+){0,2}(?:pages?|polic(?:y|ies)|FAQs?|articles?|macros?|leaflets?|lines?|calls?|tickets?|questions?|trainings?|courses?|fridges?|thermometers?|shortages?|outages?|recalls?|treatments?|therapy|stud(?:y|ies)|trials?|programs?|campaigns?|samples?|(?<!\b(?:vial|pen|dose|syringe)\s)kits?)\b(?!\s*[:|]|\s+(?:pens?|vials?|syringes?|autoinjectors?|cartridges?)\b)([^.;:]*)$/i;
const SAYS = /\b(?:says?|said|states?|gives?|gave|allows?|lists?|shows?|reads?|recommends?|quotes?|quoted|sets?|out|left|kept|stored|opened|unopened)\b/i;
const personDoes = (before, after, s) => {
  if (ERRAND.test(before)) return true;
  if (EVERY.test(before) && !RENEWS.test(before)) return true;
  if (HAS_TO.test(before) && TO_ACT.test(after)) return true;
  if (TOOK.test(before) && !ABOUT_IT.test(s)) return true;
  if (EVENT_IN.test(before) || (/\btakes?\s+$/i.test(before) && TO_ACT.test(after))) return true;
  if (FRESH.test(before) && AGAIN.test(s)) return true;
  // "Mixed Cimzia can sit at room temperature 6 hours before the injection": how long the mixture may stand, not a warm-up.
  if (/^\s*before\b/i.test(after) && !BARE.test(before) && !(/\b(?:mixed|reconstituted|diluted)\b/i.test(before) && /\b(?:can|may)\s+(?:sit|stay|stand|wait|be (?:left|kept))\b/i.test(before))) return true;
  if (BEFORE_EVENT.test(after) && !LIMIT.test(before)) return true;
  const c = /^\s*after\b/i.test(after) && !BARE.test(before) && CONTACTS.exec(before);
  if (c && !ABOUT_IT.test(c[1])) return true;
  const i = ITS_THING.exec(before);
  if (i && !SAYS.test(i[1]) && !ABOUT_IT.test(i[1].replace(/\b(?:will\s+)?lasts?\b/gi, ' ').replace(/\bkept\b/gi, ' '))) return true;
  const m = DOES.exec(before);
  if (m && !ABOUT_IT.test(m[1])) return true;
  const w = !LIMIT.test(before.replace(/\bwithin\s+$/i, '')) && !/\b(?:is|are|of)\s+$/i.test(before) && STAFF_DOES.exec(before);
  return Boolean(w) && !ABOUT_IT.test(w[1]);
};
// "Remind the user on day 35 after it leaves the fridge": when the reminder goes out, not how long the medicine keeps.
const REMINDS = /\bremind(?:s|ers?)?\b(?![^.;:]*\b(?:discard|throw|toss|bin|stop|dispose)\b)[^.;:]*\b(?:on|at|by)\s+$/i;
// "Patient called 3 days after opening her pen"; "left in a hot car for 1 hour"; "back in the fridge within 2 hours of delivery".
const QUARANTINE = /\bquarantined?\b[^.;:]*$/i;
const CAME = new RegExp(String.raw`\b(?:called|phoned|rang|e-?mailed|came|visited|asked|complained|noticed|developed)\s+(?:(?:us|me|in|back)\s+)?${ABOUT}$`, 'i');
const IN_HEAT = new RegExp(String.raw`\b(?:(?:hot|parked|warm|locked)\s+(?:car|van|truck|vehicle)|glove ?box|direct (?:sun|heat)(?:light)?|(?:in|to) (?:the sun|sunlight))\b[^.;:,]*?\bfor\s+(?:(?:more|longer) than\s+|over\s+)?${ABOUT}$`, 'i');
const QUIZ = /(?:^|[\s(])a[).]\s[^]*?\sb[).]\s/i;
const INFUSED = new RegExp(String.raw`\b(?:infus(?:e|ed|ion|ions)|given|administer(?:ed)?)\b[^.;:]*\b(?:over|lasts?|takes?|runs?(?: for)?)\s+(?:(?:at least|about)\s+)?(?:\d+\s*(?:minutes?|mins?|hours?|hrs?)?\s*(?:to|-|–|or)\s+)?${ABOUT}$`, 'i');
const BATTERY = new RegExp(String.raw`\b(?:batter(?:y|ies)|sensors?|warranty|charge|subscription)\b[^.;:]*\b(?:lasts?|runs?|is|works?)\s+(?:for\s+)?(?:up to\s+)?${ABOUT}$`, 'i');
const ON_ARRIVAL = /^\s*(?:of|after)\s+(?:the\s+)?(?:delivery|receipt|arrival|receiving|joining|starting work)\b/i;
const GOT_AGAIN = /\b(?:replaced|re-?ordered|collected|picked up|refunded|credited)\s+(?:with)?in\s+$/i;
// A log line with no verb: "Praluent pen out of the fridge for 10 days. Told him to throw it away." (review 28).
const OUT_FOR = new RegExp(String.raw`\b(?:out(?:side)?(?:\s+of\s+(?:(?:the|its|his|her|their)\s+)?(?:fridge|refrigerator|refrigeration))?|unrefrigerated|at\s+room\s+temp\w*|on\s+the\s+counter)\s+(?:for\s+)?${ABOUT}$`, 'i');
// Someone found, reported or acted on it: said of one pen, not as a rule.
const DID = String.raw`(?:told|advised|sent|asked|said|informed|reassured|instructed|discarded|threw|binned|tossed|replaced|refunded|credited|shipped)`;
const LOGGED_BEFORE = /^\W*(?:(?:the\s+|our\s+|a\s+)?\w+\s+)?(?:reports?|reported|found|received|brought)\b/i;
const LOGGED_AFTER = new RegExp(String.raw`^[^.;:]*?(?:,|\band|\bso)\s+(?:(?:the\s+)?\w+\s+)?${DID}\b`, 'i');
// "Customer: Humira out of the fridge 20 days. Replacement approved.": a ticket's own shape (review 38).
const SPEAKER = /^\W*(?:the\s+)?(?:customer|caller|patient|pt|parent|member|client|nurse|agent|ticket|case|call|complaint|issue|incident|problem|summary|subject|note|report)\b[^:.;]{0,20}:/i;
const MADE_GOOD = /^[^.;]*[.;,]?\s*(?:a\s+|the\s+)?(?:replacements?|refunds?|credits?|new (?:pens?|syringes?|vials?))\s+(?:(?:was|were|has been|is being)\s+)?(?:approved|sent|shipped|issued|ordered|arranged|given|offered|declined|denied|on (?:its|the) way)\b/i;
// "out of the fridge for 18 days after a power cut": what happened, with its cause.
const CAUSE = /^\s*(?:after|during|because of|due to|following|when)\s+(?:(?:a|an|the|our|their|her|his|last\s+\w+['’]s)\s+)?(?:\w+\s+)?(?:power\s+(?:cut|outage|failure)|outage|blackout|storm|hurricane|flood|(?:delivery|shipping|courier|customs)\s+(?:delay|hold|problem|error)|(?:fridge|refrigerator|freezer)\s+(?:failure|breakdown|broke|failed|died))\b/i;
// "Some patients leave Enbrel out for 14 days": what people do, not what is allowed (review 38).
const SOME_DO = /\b(?:some|many|most|a few|several)\s+(?:of our\s+)?(?:patients|people|users|customers|caregivers|clients|members)\s+(?:leave|keep|store|carry|use|have)\b(?!\s+to\b)[^.;:]*?\bfor\s+(?:about\s+)?$/i;
// A cooler seller's own line: "refrigerated for up to 32 hours with biogel packs", "keep them cool below 26C for up to 46 hours".
const COOLER_LASTS = /^[^.;]*\b(?:with|using)\s+(?:\w+\s+)?(?:bio-?gel|gel|ice|cold|cool|freezer)[\s-]*packs?\b/i;
const KEEP_COOL_FOR = /\bkeep(?:s|ing)?\s+(?:it|them|your \w+|\d+ \w+(?: \w+)?|(?:\w+ )?(?:pens?|syringes?|vials?))\s+(?:cool|cold|chilled|refrigerated)\b[^.;]*\bfor\s+(?:up to\s+|over\s+|about\s+)?$/i;
// "This cooler keeps Kesimpta pens between 36-46°F for up to 30 hours and below 80°F for up to 48 hours".
const COOLER_KEEPS = /(?<!\b(?:in|inside|without|from|with)\s(?:(?:a|an|the|your|this)\s)?(?:\w+\s)?)\b(?:coolers?|(?:travel|cooling|insulated)\s+(?:case|bag|wallet|pouch)|mini[- ]?fridge)\b[^.;]*\b(?:keeps?|fits?|holds?)\b[^.;]*\d\s*°?\s*[FC]\b[^.;]*$/i;
const LOGGED_NEXT = new RegExp(String.raw`^\s*[.;,!]?\s*(?:(?:the\s+|our\s+)?\w+\s+)?${DID}\b`, 'i');
// The advice given next: "Told him to throw it away", "Nurse said ok to use".
const ADVICE = String.raw`(?:told|advised?|said|informed|reassured|instructed|asked|tell|recommended)`;
const NEXT_THROW = new RegExp(String.raw`^[.!?;,]?\s*(?:(?:the\s+|our\s+)?\w+\s+)?${ADVICE}\b[^.;!?]*?\b(?:throw|thrown|discard(?:ed)?|toss|bin|dispose|not (?:to )?(?:use|inject))\b[^.;!?]*`, 'i');
const NEXT_USE = new RegExp(String.raw`^[.!?;,]?\s*(?:(?:the\s+|our\s+)?\w+\s+)?${ADVICE}\b[^.;!?]*?\b(?:to\s+(?:still\s+|go ahead and\s+)?(?:use|inject)\s+(?:it|them|as)\b|to\s+keep\s+using|(?:ok(?:ay)?|fine|safe)\b)[^.;!?]*`, 'i');
// "Don't throw away your Dupixent just because it was out for 20 days".
const WAS_UNDER = /^(?!.*\b(?:if|when)\b).*\b(?:was|were|has been|have been|sat)\b[^.;:]*\b(?:(?:less|fewer) than|under)\s*$/i;
// "Humira pen left out for 10 days: still OK", "Rystiggo vial 12 days at room temp: ok to use", "Day 10 out
// of the fridge: Humira still fine": a note about time already out, and its conclusion (review 36).
const NOTE_OUT = /\b(?:out|outside|unrefrigerated|room[- ]temp\w*|RT|counter|fridge|refrigerator)\b/i;
const NOTE_OK = /^(?:\s+(?:out(?:side)?(?:\s+of\s+(?:the\s+)?(?:fridge|refrigerator))?|(?:at\s+)?(?:room[- ]temp\w*|RT)|on\s+the\s+counter|unrefrigerated))?\s*(?:[:,;=–—-]|->|→)+\s*(?:(?:the\s+)?(?!(?:not|never|no|isn|aren)\b)[\w®-]+\s+)?(?:(?:it['’]?s|is|are)\s+)?(?:still\s+(?:ok(?:ay)?|good|fine|safe|usable)|(?:ok(?:ay)?|fine|safe|good)\s+to\s+(?:use|inject))(?:\s+(?:to\s+)?(?:use|inject))?\s*(?:[.;!]|$)/i;
const NOTE_LIMIT = /\b(?:up to|within|max(?:imum)?|limit|no more|no longer|can|may|must|should|keeps?|lasts?|stable|store|stored|if|when|because|was|were|has|have|had)\b/i;
// "25 days at room temp: not ok to use": true past the label's limit.
const NOTE_NOT = /^(?:\s+(?:out(?:side)?(?:\s+of\s+(?:the\s+)?(?:fridge|refrigerator))?|(?:at\s+)?(?:room[- ]temp\w*|RT)))?\s*[:,;]\s*(?:not|no longer)\s+(?:ok(?:ay)?|fine|safe|good)\s+to\s+(?:use|inject)\s*(?:[.;!]|$)/i;
/** True for a dated or counted note that a medicine out for this long is still usable. */
export function notedStillGood(text, d) {
  const { s, at } = sentenceOf(text, d.start, d.end);
  const before = s.slice(0, at), after = s.slice(at + (d.end - d.start));
  // "16 days → discard. 13 days → OK.": the arrow makes it a case, whatever it follows.
  if (/^\s*(?:->|→|=>)\s*(?:still\s+)?(?:ok(?:ay)?|fine|good|safe|usable)(?:\s+to\s+(?:use|inject))?\s*(?:[.;,!)]|$)/i.test(after)) return !NOTE_LIMIT.test(before) && !/\brt\b|\broom\b/i.test(before);
  return NOTE_OK.test(after) && NOTE_OUT.test(`${before} ${after}`) && !NOTE_LIMIT.test(before);
}
// "The limit is 14 days now", "Humira keeps for 14 days now": the rule as it stands.
const NOW_THE_RULE = /\b(?:is|are|limit|labels?|says?|keeps?|lasts?|can|may|must|should|up to|within|allows?|good|stable|store[ds]?|to|changed|max(?:imum)?|after)\b/i;
const KEEP_IT = /\b(?:do not|don['’]t|no need to|need not|should not|shouldn['’]t)\s+(?:(?:need|have)\s+to\s+)?(?:throw|discard|toss|bin)\b/i;
// "a fridge failure that lasted 3 days", "even if it was only 15 days", "28 days at one dose a week":
// how long something else took, an example past the limit, how long the doses last.
const NOT_THE_LIMIT = new RegExp(String.raw`\b(?:failure|outage|power cut|breakdown|delay|strike)\s+(?:(?:that|which)\s+)?(?:lasted|lasting|of)\s+${ABOUT}$|\beven if\b[^.;,]*\b(?:only|just)\s+$`, 'i');
const DOSES_LAST = /^\s*(?:at|with|on)\s+(?:one|a|an|1)\s+(?:(?:weekly|daily|single)\s+)?(?:dose|injection)\s+(?:a|per|every|each)\b/i;
// "so a 4-week trip is fine", "after 10 days on the counter, you can still use it".
const WEEKDAY = '(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?';
const TRIP = /^\s*(?:delays?|waits?|drives?|flights?|power cuts?|outages?|one\s+(?:is|was)\s+(?:not|fine|ok)|trips?|holidays?|vacations?|journeys?|cruises?)\b/i;
const GOOD_FOR = /\b(?:good|fine|ok(?:ay)?|safe|lasts?|keeps?)\s+(?:for|on)\s+(?:(?:an?|your|the|any)\s+)?$/i;
// "Our storage training takes 2 hours", "a cool box that keeps its temperature for 48 hours" (review 33).
const TAKES_TIME = new RegExp(String.raw`\b(?:trainings?|courses?|class(?:es)?|webinars?|workshops?|lessons?|videos?|meetings?|modules?|quiz(?:zes)?|audits?|onboarding)\b[^.;,]{0,30}\b(?:takes?|lasts?|runs?|is)\s+(?:for\s+)?${ABOUT}$`, 'i');
const FROZEN_FOR = new RegExp(String.raw`\b(?:froze|frozen|freezes)\s+(?:for\s+)?(?:more than\s+|over\s+)?${ABOUT}$`, 'i');
const PACK_LASTS = new RegExp(String.raw`\b(?:ice|gel|cold|cool|freezer)[- ]?packs?\s+(?:that\s+(?:are|is)\s+)?(?:good|fine|effective|rated|lasting|cold)\s+(?:for\s+)?(?:up to\s+)?${ABOUT}$`, 'i');
const KEEPS_COLD = new RegExp(String.raw`\b(?:(?<!(?:in|from|of) (?:a|the|your) )(?:fridge|refrigerator|freezer)(?= (?:will |can )?(?:stays?|keeps?|holds?|remains?)\b)|cool ?box(?:es)?|cooler|cool(?:ing|er)? bag|(?:insulated|thermal|travel|shipping)\s+\w+|ice packs?|gel packs?|cold packs?|packaging|shipper)\b[^.;]*\b(?:(?:keeps?|stays?|holds?|maintains?|remains?)\b[^.;]*\b(?:cold|cool|chilled|frozen|temperature)|(?:packs?)\s+(?:last|stay|keep|hold)s?(?:\s+\w+)?)\s+(?:for\s+)?(?:up to\s+)?${ABOUT}$`, 'i');
// Lines of a telehealth company's, a cooler maker's and a hospital's own help pages that were called wrong (2026-12-21):
// "the Rambler maintains temperatures between 64 and 79°F for up to 45 hours".
const HOLDS_TEMP = new RegExp(String.raw`\b(?:maintains?|holds?|regulates?)\s+(?:(?:a|the|its|safe|steady|constant|cool)\s+)*temperatures?\b[^.;]*?\s(?:for\s+)?(?:up to\s+|over\s+|more than\s+)?${ABOUT}$`, 'i');
// "Compounded tirzepatide often has a beyond-use date of 30 to 90 days": set by the pharmacy, not by the label.
const COMPOUNDED = /(?<!\b(?:unlike|than|not)\s)\bcompound(?:ed|ing)\b[^.;]*$/i;
const COMPOUNDED_BEFORE = /\bcompound(?:ed|ing)\b[^.;]*[.;]\s*$/i;
// "Depending on when it was manufactured, the window is typically 12 to 24 months": the printed date.
const PRINTED = /\b(?:manufactured|expiration dates?|expiry dates?|shelf[- ]life)\b/i;
const TAKEN_OUT = /\b(?:room|out of|outside|unrefrigerated|opened|opening|(?:first|1st) use|in[- ]use)\b/i;
// "Allergic reactions have happened up to 1 month after this drug was given".
const REACTION = /\b(?:reactions?|side effects?|symptoms?|rash|headaches?|fever)\b[^.;]*\b(?:happen\w*|occur\w*|start\w*|appear\w*|last\w*|seen|reported)\b[^.;]*$/i;
const OUT_THEN_STILL = /^\s*(?:out\b|outside\b|on (?:the|a) (?:counter|side|table)|at room temp|unrefrigerated)[^.;]*\bstill\b/i;
const ANSWER = /^\?\s*(yes|no(?!\s+(?:problem|worries|need)))\b([^.!?]*)/i;
// Between "was taken out" and the number, words that start a new statement: "... and can be kept for 30 days".
const RESTART = /\b(?:can|may|must|should|could|will|is|are|keeps?|(?<!\bin )use|discard|throw|store|within|since|limit|stable|good|lasts|(?:they|pens|vials|syringes)\s+last|you(?:['’]ve| have| get| got))\b/i;
export const THROWN = /\b(?:discard\w*|throw\w*|thrown|dispos\w*|toss(?:ed)?|(?:in|into) the (?:bin|trash)|binned|bin (?:it|them)|replace[ds]?|get rid|(?:do not|don['’]t|never|must not|should not|shouldn['’]t|cannot|can['’]t|can no longer|no longer) (?:be )?(?:use|used|inject|injected|safe|good))\b/i;
const DISCARD_LATER = /\b(?:throw|discard|toss|bin|dispose)\w*\s+(?:(?:it|them|the\s+\w+(?:\s+\w+)?)\s+)?(?:away\s+|out\s+|of\s+(?:it|them)\s+)?$/i;
// "Return the empty box and throw it away 30 days later", "the full sharps container": what goes is not the medicine.
const NOT_THE_MEDICINE = /\b(?:empty|sharps|shipping|delivery)\s+\w+\b[^.;]*$/i;
const USABLE = /\b(?:can|may|could)\s+(?:still\s+|safely\s+)*(?:be\s+)?(?:still\s+)?(?:used?|inject(?:ed)?|given|kept|return(?:ed)?)\b|\bstill\s+(?:good|fine|safe|usable|ok(?:ay)?)\b|\bis\s+(?:fine|ok(?:ay)?|safe|usable)\b|\bstill\s+within\b|\buse it as normal\b|\bkeep (?:going|using)\b|(?<!\b(?:not|never|no longer|if|whether)\s)\b(?:ok(?:ay)?|fine|safe) to (?:still )?(?:use|inject)\b/i;
// "... was out for three weeks. Told the patient this is fine", "...; we said it can still be used":
// the conclusion is in the next sentence or clause, whoever passed it on (review 20).
const TELLER = String.raw`(?:(?:we|i|you|they|she|he|staff|the\s+\w+|our\s+\w+)\s+)?(?:told|advised|said|informed|reassured|assured|confirmed)(?:\s+(?:to\s+)?(?:the\s+|our\s+|a\s+|this\s+)?\w+)?\s+`;
const NEXT_SAYS = new RegExp(String.raw`^[.!?;,]?\s*(?:(?:so|and|then)\s+)?(?:${TELLER})?(?:that\s+)?(?:this|that|it|it['’]s|they|the\s+(?:vial|pen|syringe|medicine|insulin|product|dose|cartridge))\b[^.!?;]*`, 'i');
const REFUSED = /\b(?:not|no|never|cannot|if|unless)\b|n['’]t\b|\?/i;
// "it was 7 hours out the fridge when I realised", "was left on the doorstep for two to three days" (a help page's comments).
const WAS_N_OUT = new RegExp(String.raw`\b(?:was|were)\s+(?:left\b[^.;:]*\bfor\s+)?${ABOUT}(?:(?:\d+|\w+)\s+(?:to|or|-|–)\s+)?$`, 'i');
const LEFT = /^\s*(?:(?:are|is)\s+)?(?:left|remain(?:s|ing)?|to go)\b/i;
const FORBIDS_FOR = /\b(?:do not|don['’]t|never|must not|mustn['’]t|cannot|can['’]t|should not|shouldn['’]t)\s+(?:be\s+)?(?:keep|kept|store[ds]?|leave|left|use[ds]?|let)\b([^.;:,]*)\bfor\s+$/i;

// "The pharmacist asked if it is okay after 45 days. We said no", "Do not tell patients that it keeps
// for 30 days", "an earlier version wrongly said 28 days": told about, not stated (review 27).
const ASKED_OR_DENIED = /\b(?:ask(?:s|ed|ing)?|want(?:s|ed)? to know|wonder(?:s|ed)?)\s+(?:(?:us|me|them|her|him|the \w+)\s+)?(?:if|whether)\b|\b(?:check|verify|confirm|find out|not sure|unclear|unsure)\s+(?:if|whether)\b|\b(?:wrong|incorrect|bad|outdated)\s+(?:answers?|examples?|numbers?|advice|statements?|claims?|wording)\b[^.;]*:|\b(?:do not|don['’]t|never|stop)\s+(?:tell|telling|say|saying|write|writing|repeat|repeating|assume|think|believe|expect)\b|\b(?:read|heard)\s+(?:\w+\s+){0,3}that\b|\b(?:does not|doesn['’]t|will not|won['’]t|is not|isn['’]t|are not|aren['’]t)\s+(?:last|good for|fine for|safe for|stable for|okay for|ok for)\s+(?:up to\s+)?$|\b(?:wrongly|incorrectly|mistakenly|falsely)\s+(?:said|says|stated|states|gave|gives|listed|lists|claimed|claims|allowed)\b/i;
// "30 days -> 20 days": what it was changed from.
const CHANGED_FROM = /^\s*(?:->|→|=>)\s*\d+\s*(?:days?|weeks?|months?|hours?)\b/i;
// "The 14-day limit was replaced by 30 days", "corrected from 14 days to 30 days".
const REPLACED_NEXT = /^[^.;]*\b(?:was|were|has been|have been)\s+(?:replaced|changed|raised|extended|lengthened|shortened|cut|corrected|updated)\s+(?:by|to|with)\b/i;
const FROM_TO = /\b(?:chang|correct|updat|rais|extend|lengthen|shorten|cut|mov|went)\w*\b[^.;]*\bfrom\s+(?:up to\s+)?$/i;
// An assistant's note of what it changed: "up to 20 days (updated from 30 days)", "20 days, not the 30 days on
// the sheet", "30 days became 20 days". The old number is told, and the page's own number stands beside it.
const MOVED = String.raw`(?:updat|correct|chang|rais|increas|extend|lengthen|shorten|reduc|lower|decreas|revis|cut)\w*\s+(?:down\s+|up\s+)?from`;
const THE_OLD = String.raw`\s+(?:the\s+)?(?:old(?:er)?\s+|earlier\s+|previous\s+|former\s+|[\w-]+['’]s\s+)?(?:up to\s+)?$`;
const OLD_BESIDE = new RegExp(String.raw`(?:\b(?:${MOVED}|instead of|rather than|not)|\(\s*(?:the\s+)?(?:\w+\s+)?(?:sheet|source|handout|chart)\s*(?::|said|had|gave|listed))${THE_OLD}`, 'i');
const NOTE_FROM = new RegExp(String.raw`^\W*(?:note:?\s+)?${MOVED}${THE_OLD}`, 'i');
const BECAME = /^\s*(?:became|(?:is|are) now|(?:has |have )?(?:dropped|fell|fallen|risen|rose|went (?:up|down)) to)\s+(?:up to\s+|only\s+)?\d+\s*(?:days?|weeks?|months?|hours?)\b/i;
const SHEET_SAID = /\b(?:sheet|source|handout|chart|card|document)\s+(?:said|gave|had|listed|showed)\s+(?:up to\s+)?$/i;
const LABEL_MOVED = /^\s*[;,.]\s*(?:but\s+)?(?:the\s+)?(?:current\s+)?(?:FDA\s+)?label\s+(?:has\s+)?(?:changed|was (?:changed|updated)|now)\b/i;
const QUOTED_TO_DENY = /(?:^|\b)(?:myths?\s*[:\-–]|misconceptions?\s*[:\-–]|(?:a\s+)?(?:common\s+)?(?:myth|misconception|mistake|error|rumou?r)\s+(?:is|says)\b|some\s+(?:websites?|sites|pages|people|sources|leaflets|forums|blogs)\s+(?:say|said|claim|claimed|state|suggest)|(?:patients|people|callers|customers|parents)\s+(?:often\s+|sometimes\s+|may\s+)?(?:ask|asked|think|believe|assume|say)\b|\b(?:myth|misconception|rumou?r|untrue|false|incorrect)\s+that\b|is it true that|it is not true that|many\s+(?:people|patients)\s+(?:think|believe))[^.;]*$/i;
const DENIED_NEXT = /^(?:It|They|That|This|You)\s+(?:cannot|can['’]t|can not|does not|doesn['’]t|do not|don['’]t|is not|isn['’]t|should not|shouldn['’]t|must not)(?:\s+(?:be|last|keep|stay|work))?(?:\s+(?:that\s+long|so\s+long|that|so))?\s*(?:[.!?]|$)|^(?:That|This)(?:['’]s| is| was)\s+(?:wrong|incorrect|false|not (?:true|right|correct))\b|^(?:Not true|False|Wrong|Incorrect)\b|^(?:That|This|It|which)(?:['’]s| is| was)\s+(?:now\s+)?(?:out of date|outdated|no longer (?:true|right|correct)|superseded)\b/i;

// What a medicine does, not how long it keeps: "takes 154 days to be eliminated out of your system",
// "starts working within one month", "300 mg per month for 2 months". On a real question page under
// "How long can Aimovig be out of the fridge?" these were called wrong. Only in a sentence that
// says nothing about keeping it.
const EFFECT = /\bhalf-?\s?li(?:fe|ves)\b|\beliminat\w+|\b(?:your|the) (?:system|body|blood\w*)\b|\bstart(?:s|ed|ing)? (?:to )?work\w*|\bfull (?:effects?|benefits?|dose)\b|\bimprovements?\b|\bnotice a difference\b|\bside effects?\b|\btrials?\s+(?:lasted|ran)\b|\bstudied\b|\bduration of action\b|\bpregnan\w+|\btrying for a baby\b|\btattoo\w*|\b\d+\s*mg\b[^.;]*\b(?:per|once a|every|each) (?:\d+ )?(?:days?|weeks?|months?)\b|\b(?:given|injected|taken) to cover\b/i;
const DOSED_EVERY = /\b(?:given|injected|injections?|dos(?:e|ed|ing)|administered)\b[^.;]*\bevery\s+(?:\w+\s+or\s+)?$/i;
const KEEPING = /\b(?:fridge|\w*refrigerat\w*|room[- ]temp\w*|temperatures?|stor(?:e[ds]?|age|ing)|keeps?|kept|keeping|discard\w*|throw\w*|thrown|dispos\w*|(?:un|re)?open(?:ed|ing)?|in[- ]use|(?:first|1st) use|expir\w*|left out|(?:stays?|be|been|is) out|unused|stable|good for|shelf)\b/i;
// "much longer than most other insulins that can only be left out for 28 days": another medicine's time.
const OTHERS = /\b(?:most|many|some|all|other)\s+(?:other\s+)?(?:insulins?|medicines|medications|drugs|biologics|injectables)\s+(?:that\s+|which\s+)?(?:can|may|must|should|could|lasts?|keeps?|stays?|are|is|need|have)\b[^.;,]*$/i;
const NO_FRIDGE = /\b(?:left|are|were|was|been|people|patients?|households?)\s+without\s+(?:an?\s+|the\s+|their\s+)?(?:working\s+)?(?:fridge|refrigerator|power|electricity)\s+for\s+$/i;
const SINCE_MADE = /^\s*(?:after|from)\s+(?:(?:they|it|the \w+)\s+(?:are|is|was|were)\s+|the\s+date\s+of\s+)?(?:made|manufactur\w*|production)\b/i;
const AT_A_DOSE = /^\s*(?:at|on|with|if you (?:use|inject|take))\s+(?:about\s+|only\s+)?\d+\s*(?:units?|mg|mL|doses?)\s+(?:a|per|every|each|once|twice)\b/i;
export const sentenceOf = (text, start, end) => {
  let from = 0, to = text.length, ends = '';
  for (const m of text.matchAll(/[.!?](?=\s|$)|;|\s\|\s/g)) {
    if (m.index < start) from = m.index + m[0].length;
    else if (m.index >= end) { to = m.index; ends = m[0]; break; }
  }
  return { s: text.slice(from, to), at: start - from, ends };
};

// "30 days (Canadian labeling)", "In the UK it is 14 days": another country's label, which Perse does not
// hold, so the number is named and not judged (a US health plan's list of 2020 gives both, 2026-12-20).
const LANDS = String.raw`(?:Canad(?:a|ian)|UK|U\.K\.|British|EU|Europe(?:an)?|Australian?|EMA|MHRA|TGA)`;
const ABROAD_AFTER = new RegExp(String.raw`^\s*[^.;:,()\d|]{0,25}\(?\s*(?:(?:per|in|by|from)\s+)?(?:the\s+)?${LANDS}(?![\w-])`);
const ABROAD_BEFORE = new RegExp(String.raw`\b(?:[Ii]n\s+(?:the\s+)?${LANDS}(?![\w-])|${LANDS}\s+(?:labell?ing|labels?|leaflets?|SmPC|guidance|product information|monograph)\b)([^.|]*)$`);
const US = /\b(?:US|USA|FDA|American|United States)\b|U\.S\./;
/** True when the page says the number at `d` comes from another country's label. */
export function abroad(text, d) {
  if (ABROAD_AFTER.test(text.slice(d.end))) return true;
  const m = ABROAD_BEFORE.exec(text.slice(0, d.start));
  return Boolean(m) && !US.test(m[0]) && !findDurations(m[1]).length;
}

/** @param {string} text @param {{start:number,end:number,raw:string}} d */
export function setsNoLimit(text, d) {
  if (abroad(text, d)) return 'none';
  if (tooWarmRule(text, d) || bodyHeat(sentenceOf(text, d.start, d.end).s)) return 'none';
  // "given once a week for 6 weeks": a course of treatment. "Update this storage article every 6 months": the page's own upkeep (review 32).
  if (/\b(?:once|twice|(?:one|two|three|four|\d+)\s+times?)\s+(?:a|per|each|every)\s+(?:day|week|month)\s+for\s+$/i.test(text.slice(0, d.start))) return 'none';
  if (/\b(?:update|review|re-?read|revise|audit|check)\s+(?:this|the|our|your|each|every)\s+(?:[\w-]+\s+){0,3}?(?:page|article|chart|sheet|document|guide|handout|FAQ|table|policy)\s+(?:at least\s+)?(?:every|each|after|within)\s+$/i.test(text.slice(0, d.start))) return 'none';
  const { s, at, ends: mark } = sentenceOf(text, d.start, d.end);
  // "Osenvelt can sit out 30 days, right?": said, not asked.
  const ends = mark === '?' && /,?\s+(?:right|correct)\s*$/i.test(s) ? '.' : mark;
  if (aboutTheDose(s.slice(0, at), s.slice(at + (d.end - d.start)), d.days)) return 'none';
  const at0 = d.start - at;
  // "used to be 14 days, now 45 days": the words about the past end at "now".
  const before = s.slice(0, at);
  const past = before.slice(before.search(/\bnow\b(?!.*\bnow\b)/i) + 1);
  const after = s.slice(at + (d.end - d.start));
  // "opened 40 days ago is still within its in-use period": a conclusion, when no other number is near.
  if (/^\s*(?:ago|earlier)\b/i.test(after) && USABLE.test(after) && !THROWN.test(s) && !REFUSED.test(s) && ends !== '?' && findDurations(s).length === 1) return 'permits';
  // "3 days left of the 7 days it may stay out": the 7 is the limit.
  if (/\b(?:left|remain(?:s|ing)?|to go)\s+(?:out\s+)?of\s+(?:the|its|your|a)\s+$/i.test(before)) return null;
  // "If it left the fridge less than 45 days ago, it can be used": the 45 is the limit (review 31).
  if (/^\s*(?:ago|earlier)\b/i.test(after) && /\b(?:(?:less|fewer|more|longer) than|under|over|within)\s*$/i.test(before) && (USABLE.test(s) || THROWN.test(s))) return null;
  // "The pen was out for less than 3 days, so it is safe to use": what happened, not the limit.
  if (WAS_UNDER.test(before) && /^\s*,?\s*(?:so|and)\b/i.test(after) && USABLE.test(after) && !REFUSED.test(after)) return 'permits';
  // "If your Humira has been out less than 28 days, go ahead and inject it": the 28 is the limit.
  if (/\b(?:if|as long as|when|provided)\b[^.;]*\b(?:(?:less|fewer) than|under)\s*$/i.test(before) && /^[^.;]*\b(?:go ahead|carry on|(?:can|may)\s+(?:still\s+)?(?:be\s+)?(?:used?|inject(?:ed)?)|(?:use|inject)\s+(?:it|them)|(?:is|are|it['’]s)\s+(?:still\s+)?(?:fine|ok(?:ay)?|safe|good))\b/i.test(after) && !REFUSED.test(after.replace(/\bif\b/gi, ''))) return null;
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
  if (/\bused to\s+(?:be|keep|last|allow|say|give|have|stay|read|tell|advise|quote|recommend)\b/i.test(past)) return 'none';
  // "previously 14 days, now 30 days".
  if (/\b(?:previously|formerly|originally|once|was)\s+(?:up to\s+)?$/i.test(before) && /^\s*[,;(–-]?\s*(?:but\s+|and\s+)?(?:it is\s+|is\s+)?now\b/i.test(after)) return 'none';
  // "within 30 days (previously 45 days)", "30 days (was 14)".
  if (/\(\s*(?:it\s+)?(?:previously|formerly|originally|before|was|were|used to be|up from|down from)\s*:?\s+(?:up to\s+|only\s+)?$/i.test(before) && /^[^().;]{0,30}\)/.test(after)) return 'none';
  // "Our stock of Repatha expires in 45 days": a date on a box, not how long it keeps once out.
  if (/\b(?:stock|batch(?:es)?|lots?|consignment|inventory|boxes)\b[^.;:]*\bexpir(?:es?|ing|y)\s+(?:is\s+)?(?:with)?in\s+$/i.test(before)) return 'none';
  // "Now 20 days, was 30 days"; "Removed the old Humira line (it said 30 days at room temperature)".
  if (/\b(?:now|currently|today)\b[^.;]*\b(?:was|were|previously|formerly|before that)\s+(?:up to\s+)?$/i.test(before)) return 'none';
  if (/\b(?:removed|deleted|corrected|retired|took out|replaced)\b[^.;]*\b(?:said|stated|gave|read|listed)\s+(?:up to\s+)?$/i.test(past)) return 'none';
  // "Return it to the refrigerator if it hasn't been used within 7 days": when to put it back, not how long it keeps (review 36).
  if (/^\W*(?:please\s+)?(?:return|put|place|move)\b[^.;]*\b(?:refrigerat\w*|fridge)\b[^.;]*\bif\b[^.;]*(?:\bnot|n['’]t)\s+(?:been\s+)?(?:used|opened|needed|injected)\s+(?:with)?in\s+$/i.test(before)) return 'none';
  // "We were told 30 days but the label says 20"; "some old leaflets say 42 days, ignore those".
  if (/\b(?:told|thought|believed|assumed|heard|old(?:er)?|earlier|previous|last year)\b[^.;]*$/i.test(past) && /^[^.;]*?\b(?:but|however|yet|although|whereas)\b[^.;]*\b(?:label|now|actually|FDA|correct|really|it['’]s|is|says?)\b/i.test(after) && findDurations(after).length) return 'none';
  if (/^[^.;]*\b(?:ignore|disregard|outdated|out of date|(?:is|are|was|were) (?:wrong|incorrect)|no longer (?:right|correct|true|current|valid|appl(?:y|ies)|holds?|stands?|in (?:effect|force)))\b/i.test(after) && !findDurations(after).length) return 'none';
  if (/\b(?:previously|formerly|originally)\s+(?:said|allowed|gave|was|listed|read|stated)\b/i.test(past)) return 'none';
  // "The old Victoza leaflet said 14 days", "Our handout (pre-2020) said 14 days": what an old paper said.
  if (/\b(?:old(?:er)?|previous|earlier|former|outdated|superseded|(?:pre-?)?(?:19|20)\d\d)\b[^.;]*\b(?:leaflets?|labels?|handouts?|inserts?|sheets?|versions?|polic(?:y|ies)|cards?|guides?|guidance|advice|charts?|instructions|FAQs?|articles?)\b[^.;]*\b(?:said|stated|gave|allowed|listed|read|had|used)\s+(?:[^.;\d]{0,60}?\b(?:for|be out|keeps?|lasts?)\s+)?(?:up to\s+|only\s+|just\s+)?$/i.test(past)) return 'none';
  if (new RegExp(String.raw`\b(?:before|until|prior to)\s+(?:the\s+)?${MONTH}(?:19|20)\d\d\b[^.;]*\b(?:said|allowed|gave|was|were|listed|read|stated|could|had to)\b[^.;]*$`, 'i').test(past)) return 'none';
  // "the old limit of 30 days no longer applies", "it was 30 days before May 2025": a change note, right as written (review 23).
  if (/\b(?:old(?:er)?|previous|earlier|former|outdated|superseded)\s+(?:\w+\s+){0,2}?(?:limit|rule|guidance|advice|number|figure|window|wording|instruction)s?\s+(?:of|was|were|said|stated|gave|allowed)\s+(?:up to\s+|only\s+)?$/i.test(past) && !/^[^.;]*\bstill\b/i.test(after)) return 'none';
  if (/\b(?:was|were|used to be)\s+(?:up to\s+|only\s+)?$/i.test(before) && new RegExp(String.raw`^\s*(?:before|until|prior to)\s+(?:the\s+)?(?:${MONTH}(?:19|20)\d\d|(?:19|20)\d\d\s+label|label version \d+)\b`, 'i').test(after)) return 'none';
  const next = text.slice(d.end + after.length);
  const logged = OUT_FOR.test(before) && !RESTART.test(before) && !/:/.test(before.replace(SPEAKER, '')) && (SPEAKER.test(before) || CAUSE.test(after) || MADE_GOOD.test(text.slice(d.end)) || LOGGED_BEFORE.test(before) || LOGGED_AFTER.test(after) || LOGGED_NEXT.test(after) || LOGGED_NEXT.test(next));
  const concludes = (kind, m) => (m && !findDurations(m[0]).length && !(kind === 'permits' ? REFUSED : /\b(?:if|unless)\b|n['’]t (?:throw|discard|need)|\bnot to (?:throw|discard)/i).test(m[0]) ? kind : null);
  // "Trulicity pen out 9 days; limit is 21 days": how long it has been out, in a log's shorthand.
  if (!logged && ends !== '?' && /\bout\s+$/i.test(before) && !(/\bif\b/i.test(before) && (USABLE.test(after) || THROWN.test(after))) && !/\b(?:throw|toss|chuck)\b[^.;]*\bout\s+$/i.test(before) && !/\b(?:can|may|could|be|stays?|kept|keep|up to|max(?:imum)?|limit|allowed|ok(?:ay)?|fine)\b[^.;]*$/i.test(before)) return 'none';
  // A number quoted to deny it: "Myth: Humira keeps for 30 days. Fact: 14 days", "Some websites say
  // 30 days. That is wrong", "Patients ask whether it can be kept out for 30 days. It cannot."
  // Fixing it would make a right page wrong (review 18).
  if ((OLD_BESIDE.test(before) && findDurations(before).some((x) => x.days !== d.days)) || NOTE_FROM.test(before) || BECAME.test(after)) return 'none';
  if (SHEET_SAID.test(before) && LABEL_MOVED.test(text.slice(d.end))) return 'none';
  if (QUOTED_TO_DENY.test(past) || ASKED_OR_DENIED.test(past) || CHANGED_FROM.test(after) || REPLACED_NEXT.test(after) || (FROM_TO.test(past) && /^\s*to\s/i.test(after))) return 'none';
  if (DENIED_NEXT.test(text.slice(d.end + after.length).replace(/^[.!?;]\s*/, ''))) return 'none';
  // "30 days' worth of labels", "4 weeks of doses", "a 28-day supply": an amount, not a limit (reviews 18, 19).
  if (/^\s*['’]?s?\s*worth\b|^\s*of\s+(?:doses|injections|treatment|therapy|medicine|supply|supplies|stock|insulin)\b|^\s*['’]?s?\s+supply\b|^\s*(?:per|in each|in every|in a)\s+(?:box|pack(?:age)?|carton|kit)\b/i.test(after)) return 'none';
  // "Patients left without a fridge for 3 days after the storm".
  if (NO_FRIDGE.test(before)) return 'none';
  // "Pens expire 36 months after they are made", "a pen lasts 15 days at 20 units a day".
  if (SINCE_MADE.test(after) || AT_A_DOSE.test(after)) return 'none';
  // "Infuse over 30 minutes to 1 hour", "the battery lasts 12 months".
  if (INFUSED.test(before) || BATTERY.test(before)) return 'none';
  // "Is Humira OK after 20 days at room temperature? Yes.": a question with its answer behind it.
  const answer = ends === '?' && /\bafter\s+$/i.test(before) && /\b(?:ok(?:ay)?|fine|safe|good|usable|use|used)\b/i.test(s) && !THROWN.test(s) ? ANSWER.exec(text.slice(d.end + after.length)) : null;
  if (answer && !findDurations(answer[0]).length && !REFUSED.test(answer[2])) return /^yes$/i.test(answer[1]) ? 'permits' : 'discards';
  // A question states nothing: "Can a Repatha pen be used after 10 days out of the fridge?"
  const orLess = /^\s*or (?:less|fewer|under)\b/i.test(after); // "out for 20 days or less? It is still good to use."
  // "Can I use it longer than 28 days? No." agrees with the label; the answer refuses, so it sets no limit of its own.
  if (ends === '?' && /\b(?:longer|more) than\s*$/i.test(before) && /^\s*no\b/i.test(text.slice(d.end + after.length).replace(/^\?/, ''))) return 'none';
  // "Cimzia syringe: 30 days at room temp, no problem.": it allows that long, and says nothing about longer.
  if (/^[^.;,\d]*,\s*(?:(?:that|it)(?:['’]s| is)\s+)?no problem\W*$/i.test(after) && OUT_WORDS.test(s)) return 'permits';
  // "Dupixent pen out of the fridge 5 days? Throw it away.": the page's own rule, as a question and an order.
  const order = ends === '?' && /^\s*$/.test(after) && OUT_FOR.test(before) && !/\b(?:he|she|they|was|were|customer|patient|caller)\b/i.test(before) ? text.slice(d.end + after.length).replace(/^\?\s*/, '') : '';
  if (/^(?:then\s+|please\s+)?(?:throw|toss|bin|discard|chuck)\s+(?:it|them|the|that)\b/i.test(order)) return 'discards';
  if (/^(?:(?:it|that)(?:['’]s| is)\s+)?(?:still|perfectly|totally|absolutely|completely)\s+(?:fine|ok(?:ay)?|safe|good|usable)\b(?![^.;]*\b(?:if|unless)\b)/i.test(order)) return 'permits';
  if (ends === '?' && !LIMIT.test(before) && !(orLess && USABLE.test(NEXT_SAYS.exec(text.slice(d.end + after.length))?.[0] ?? ''))) return 'none';

  // "if you call within 2 days", "answered within 2 days", "ten days longer than before", "7 days after your doctor switches you".
  if (/\b(?:calls?|write|email|answer(?:ed|s)?|repl(?:y|ies|ied)|respond(?:ed|s)?)\s+(?:us\s+)?(?:with)?in\s+$/i.test(before) || /^\s*(?:(?:longer|shorter|more|less|fewer) than|after (?:your|the) (?:doctor|nurse|pharmacist|clinic))\b/i.test(after)) return 'none';
  // "keeps for 20 days, down from 30 days".
  if (/(?<!\bcount(?:s|ing|ed)?\s)\b(?:up|down)\s+from\s+(?:the\s+old\s+)?$/i.test(before)) return 'none';
  // "30 days (the old leaflet's 14 days is gone)".
  if (/\b(?:old(?:er)?|previous|former|outdated)\s+(?:\w+\s+)?(?:leaflet|label|handout|insert|sheet|version|policy|card|guide|chart|page|article|limit|rule)(?:['’]s)?\s+(?:up to\s+|of\s+)?$/i.test(before) && !/\bstill\b/i.test(s)) return 'none';
  if (NOT_THE_LIMIT.test(before) || DOSES_LAST.test(after)) return 'none';
  if (OTHERS.test(before) || ((EFFECT.test(s) || DOSED_EVERY.test(before)) && !KEEPING.test(s))) return 'none';
  // "so a 2-week holiday is fine but a 3-week holiday is not", "A 3-week holiday needs a cooler": a trip is
  // no limit; only its own part of the sentence says whether the medicine keeps that long (review 33).
  if (TRIP.test(after)) {
    const part = `${before.split(/[,;:]|\b(?:so|but|and)\b/i).at(-1)}${after.split(/[,;:]|\b(?:but|and)\b/i)[0]}`;
    return (USABLE.test(part) || GOOD_FOR.test(before)) && !REFUSED.test(part) ? 'permits' : 'none';
  }
  // "out Mon to Wed (3 days)": counted from two weekdays.
  if (new RegExp(String.raw`\b${WEEKDAY}\s*(?:to|-|–|until|till|through)\s*${WEEKDAY}\s*\($`, 'i').test(before)) return 'none';
  // "That's 25 days at room temp, so inside the 30-day limit": the time so far, held against the limit.
  if (/^[^.;?]*\bso\s+(?:it['’]?s\s+|that['’]?s\s+|still\s+|well\s+)*(?:inside|within|under|below|short of)\s+(?:the|its|a)\b/i.test(after) && findDurations(after).length) return 'none';
  // "10 days is well inside that."
  if (/^\s*(?:is|are|would be)\s+(?:still\s+|well\s+|comfortably\s+)*(?:inside|within|under|below|short of)\s+(?:that|it|(?:the|its)\s+(?:label['’]s\s+)?(?:limit|window|\d+))\b/i.test(after)) return 'none';
  // "stays out the whole trip, about 14 days, under the 28 days allowed".
  if ((findDurations(after)[0]?.days ?? 0) >= d.days && !USABLE.test(after) && /^\s*[,(]\s*(?:which is\s+|that is\s+|still\s+|well\s+)*(?:inside|within|under|below|short of)\s+(?:the|its)\s+(?:label['’]s\s+)?\d/i.test(after)) return 'none';
  // "so 5 days out so far", "12 days out, so 2 left": time spent, counted.
  if (/^\s*(?:out\s+)?so far\b/i.test(after) || /^\s*out\b[^.;?]*\bso\s+(?:(?:you|it|they)\s+(?:have|has|['’]ve)\s+)?(?:only\s+|about\s+)?(?:\d+|one|two|three|four|five|six|seven)\s+(?:days?\s+|weeks?\s+)?(?:are\s+|is\s+)?left\b/i.test(after)) return 'none';
  // "Wednesday to the next Wednesday is 7 days."
  if (new RegExp(String.raw`\b${WEEKDAY}\s+to\s+(?:the\s+)?(?:next\s+|following\s+)?${WEEKDAY}\s+is\s+$`, 'i').test(before)) return 'none';
  // "Lab draw is 5 days after."
  if (/\b(?:lab(?:s| draws?| work| tests?)?|blood (?:draws?|tests?)|check-?ups?|calls?|appointments?|visits?)\s+(?:is|are)\s+$/i.test(before) && /^\s*(?:after|later|before)\b/i.test(after)) return 'none';
  // "Next clinic is 8 weeks out."
  if (/^\s*(?:out|away|off)\s*(?:$|[,.;!])/i.test(after) && /\b(?:clinics?|appointments?|visits?|reviews?|follow-?ups?|scans?|refills?|deliver(?:y|ies)|doses?|injections?)\s+(?:is|are)\s+(?:about\s+|still\s+|only\s+)?$/i.test(before)) return 'none';
  // "7 days or longer, don't use it. Six days, fine. Seven, no.": a shorter time that is fine sets no limit.
  if (/^\W*$/.test(before) && /^\s*,?\s*(?:is\s+|that['’]?s\s+)?(?:fine|ok(?:ay)?|no problem|good)\W*$/i.test(after)) return 'permits';
  if (HOLDS_TEMP.test(before)) return 'none';
  // "How long do Saxenda pens last at the 3 mg dose? Six days.": how long the doses in a pen last.
  if (/^\W*(?:(?:about|around|only|just)\s+)*$/i.test(before) && /\bat\s+(?:(?:the|a|your)\s+)?[\d.]+\s*(?:mg|mcg|units?)\b[^.?!]*\?\s*$/i.test(text.slice(0, at0))) return 'none';
  if (COMPOUNDED.test(before) || (/^\W*(?:these|they|this|that|it|its|their|such)\b/i.test(before) && COMPOUNDED_BEFORE.test(text.slice(0, at0)))) return 'none';
  if (d.days >= 180 && PRINTED.test(before) && !TAKEN_OUT.test(s)) return 'none';
  if (REACTION.test(before) && !THROWN.test(s)) return 'none';
  if (WAS_N_OUT.test(before) && !/\b(?:if|when|once|limit|max\w*|label|FDA)\b/i.test(before) && (/\bleft\b(?!\s+(?:out|at room|unrefrig))/i.test(before) || /^\s*out\b[^.;]*\bwhen\b/i.test(after))) return 'none';
  if (/^\W*(?:(?:i|we|then)\s+)?(?:placed|put|returned|moved)\s+(?:(?:it|them)\s+)?back\s+(?:in|into|to)\b[^.;]*\bfor\s+(?:about\s+)?$/i.test(before)) return 'none';
  if (SOME_DO.test(before) || (d.days < 7 && (COOLER_LASTS.test(after) || COOLER_KEEPS.test(before) || KEEP_COOL_FOR.test(before)))) return 'none';
  if (TAKES_TIME.test(before) || KEEPS_COLD.test(before) || PACK_LASTS.test(before)) return 'none';
  // "a letter dated within the last 30 days"; "a) 7 days b) 14 days c) 30 days" in a quiz.
  if (/\b(?:with)?in the (?:last|past)\s+$/i.test(before)) return 'none';
  if (/(?:^|[\s(])[a-e][).]\s*(?:up to\s+)?$/i.test(text.slice(0, d.start)) && QUIZ.test(text)) return 'none';
  if (personDoes(before, after, s) || REMINDS.test(before)) return 'none';
  if (CAME.test(before) || QUARANTINE.test(before) || IN_HEAT.test(before) || (ON_ARRIVAL.test(after) && !ABOUT_IT.test(before))) return 'none';
  // "... must be discarded after 14 days and replaced within 2 days": the 14 is the limit, the 2 an errand.
  if (GOT_AGAIN.test(before) && findDurations(before).length) return 'none';
  // "If frozen for 2 hours, throw it away": how long it was frozen, not how long it keeps.
  if (FROZEN_FOR.test(before) && THROWN.test(s)) return 'none';
  if (/\bafter\s+$/i.test(before) && OUT_THEN_STILL.test(after) && USABLE.test(after) && !REFUSED.test(after)) return 'permits';
  // "... you can still use it within the next 4 days": what is left after the time just named.
  if (/\bwithin the next\s+$/i.test(before) && /\d\s*(?:days?|weeks?)\b[^.;]*\bstill\b/i.test(before)) return 'none';
  // "Pens can be out for 14 days in total. ... use it within the next 13 days": the same, a sentence later.
  if (/\bwithin the next\s+$/i.test(before) && findDurations(text.slice(0, at0)).some((x) => x.days > d.days)) return 'none';

  // "Write the date you took it out; throw it away 30 days later": a discard step, the limit (review 41).
  // "on the kitchen counter, 5 days now", "out of fridge 5 days so far": a count still running, not a rule.
  // "it is now 5 days later", "at RT 5 days per pt", "for the 3 days of our trip", "day 5 out of the fridge today".
  if ((/^\s*later\b/i.test(after) && !(THROWN.test(before) && (/\b(?:once|after|when)\b[^.;]*\b(?:start|open|use|used|out)/i.test(before) || (DISCARD_LATER.test(before) && !NOT_THE_MEDICINE.test(before))))) || /^\s*,?\s*per\s+(?:the\s+)?(?:pt|patient|caller|customer|client|carer|nurse)\b/i.test(after)) return 'none';
  if (/^\s*of\s+(?:our|my|the|her|his|their|a)\s+(?:\w+\s+)?(?:trip|holiday|vacation|flight|journey|move|stay|visit|outage|power cut|storm|strike)\b/i.test(after)) return 'none';
  if (/^day\s/i.test(d.raw) && /^[^.;:]*\btoday\b/i.test(after)) return 'none';
  if (/\bovernight\s*[,(–-]?\s*$/i.test(before) || /\bopened\b[^.;:]*,\s*used\s+$/i.test(before)) return 'none';
  // "It is 5 days since I opened it", "5 days have passed since it was opened".
  if (!LIMIT.test(before) && !/\b(?:if|when|once|after)\b/i.test(before) && /^\s*(?:have|has)\s+(?:now\s+)?passed\b/i.test(after)) return 'none';
  if (/^\s*since\b/i.test(after) && /\bit(?:['’]s| is| was)\s+(?:now\s+)?$/i.test(before)) return 'none';
  // "My pen expires in 14 days", "the box expires in 3 months": a date on a box, unless it was opened or taken out.
  if (/\b(?:my|his|her|their|our|box|carton|packs?|this|these)\b[^.;:]*\bexpires?\s+in\s+$/i.test(before) && !/\b(?:open\w*|fridge|refrigerat\w*|room|out|use[ds]?|using)\b/i.test(s)) return 'none';
  if (/^\s*(?:so far|and counting)\b/i.test(after) || (/^\s*(?:now|already)\s*(?:[.;,!?)]|$)/i.test(after) && !NOW_THE_RULE.test(before))) return 'none';
  if (notedStillGood(text, d)) return 'permits';
  if (NOTE_NOT.test(after) && NOTE_OUT.test(s) && !NOTE_LIMIT.test(before)) return 'discards';
  // "For 5 days Humira was out of the fridge", "Over the past 5 days my pen has been on the counter".
  const first = /^\W*(?:for|over|during)\s+(?:the\s+(?:past|last)\s+)?$/i.test(before) && /^\s*,?\s*(?:[\w®'’-]+\s+){1,3}(?:was|were|has been|have been)\s+(?:out|left|kept|stored|sitting|on|in|at|un\w+)\b/i.test(after);
  const passed = logged || first || PASSED.some((re) => { const m = re.exec(before); return m && !RESTART.test(m[1]); });
  if (passed) {
    if (orLess && (USABLE.test(s) || USABLE.test(NEXT_SAYS.exec(next)?.[0] ?? ''))) return null;
    // "has been at room temperature for more than 14 days, throw it away" is a limit.
    if (/\b(?:more|longer) than\s*$|\b(?:over|beyond|past|up to)\s*$/i.test(before)) return THROWN.test(s) || USABLE.test(s) ? null : 'none';
    if (KEEP_IT.test(s)) return 'permits';
    if (THROWN.test(s)) return 'discards';
    if (USABLE.test(s)) return 'permits';
    const says = NEXT_SAYS.exec(next)?.[0] ?? '';
    if (USABLE.test(says) && !REFUSED.test(says) && !findDurations(says).length) return 'permits';
    const told = [after, next];
    for (const t of told) { const r = concludes('discards', NEXT_THROW.exec(t)) ?? concludes('permits', NEXT_USE.exec(t)); if (r) return r; }
    return 'none';
  }
  // "Do not keep an opened Lantus pen for 56 days".
  const no = FORBIDS_FOR.exec(before);
  if (no && !/\b(?:keep|store|use|can|may|discard|back|return|and|but|or|than|outside|above|until|unless)\b/i.test(no[1]) && !/^\s*(?:after|from|or (?:more|longer))\b/i.test(after)) return 'discards';
  return null;
}

/**
 * "left out for 25 days, which is within the 30-day limit, so it may still be used": the 30 is a
 * limit, but changing it alone leaves "within the 20-day limit, so it may still be used". True when
 * another number in the same sentence says what to do after time already out (review 20).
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

// Words that say how long the medicine itself is kept or used, or when it is thrown away. "Timer", "hard
// stop" and "change the reservoir" are how a reminder spec and a pump line say it.
const OUT_WORDS = /\b(?:room[- ]temp\w*|out(?:side)? of (?:the )?(?:fridge|refrigerator)|unrefrigerated|on the counter)\b/i;
const KEEPS_IT = /\byou(?:['’]ve| have)\s+(?:got\s+)?(?:only\s+|just\s+)?\d+\s*(?:days|weeks)\W*$|\b(?:discard\w*|throw\w*|thrown|toss\w*|bin(?:ned)?|dispos\w*|destroy\w*|us(?:e|ed|es|able|ing)|keep(?:s|ing)?|kept|stored?|stores|storing|good|lasts?|lasting|stable|stability|tolerat\w*|withstand\w*|surviv\w*|spoil\w*|go(?:es)? (?:bad|off)|expir\w*|shelf[- ]life|safe|fine|ok(?:ay)?|stay(?:s|ing)?|sits?|sitting|left|leave|leaving|limit\w*|go(?:es)?\b[^.;]*\bwithout|max(?:imum)?|up to|allow\w*|(?:more|longer) than|no later than|in[- ]use|replac\w*|chang(?:e|es|ed|ing)|lives?|remain\w*|finish\w*|inject\w*|timers?|clock|count(?:s|ing|down)?|stops?|window|warns?|need the (?:fridge|refrigerator)|(?:not|n['’]t) need (?:a |the |to be )?(?:fridge|refrigerat\w*))\b/i;
// Where or since when the time runs: "at room temperature", "out of the fridge", "once opened".
const PLACE = String.raw`(?:(?:at\s+|in\s+)?(?:a\s+)?(?:room[- ]temp\w*|r\/?t\b|ambient)|out\b|outside\b|unrefrigerated|refrigerated|in (?:the|a) (?:fridge|refrigerator|carton|box)|on (?:the|a) (?:counter|shelf|side|table)|(?:un|re)?opened|(?:in|first)[- ]use|\d+(?:\.\d+)?\s*°)`;
const PLACE_NEXT = new RegExp(String.raw`^\W*(?!of an? )(?:(?:only|total|if|when|once|while|after|from|of|or less|it is)\s+)*(?:${PLACE}|(?:opening|removal|removing|taking|mixing|reconstitut\w*|dilut\w*|thaw\w*|puncture)\b)`, 'i');
const PLACE_BEFORE = new RegExp(String.raw`${PLACE}[^.;]{0,25}$`, 'i');
// "Repatha: 14 days", "Novolin R (42 days)", "Amjevita is 14 days as well", "A: 24 hours.": the number stands as the statement.
const STATED = /(?:^\W*|[:=(|–—-]\s*|\b(?:is|are|have|has|get|gets|to|same|fresh|now|only|just|still|between \w+ and)\s+)(?:(?:about|only|just|now|for)\s+)*$/i;
const SHORT_ANSWER = 9;
/**
 * True when the number's own sentence says, in some form, how long the medicine keeps. Without it a number is
 * never called wrong and no change is offered: "A photo of the Emgality carton must reach us within 5 days of
 * the temperature excursion" holds a medicine and storage words, and is about a photo (review 34 asked for this
 * question in place of a longer list of verbs).
 */
export function statesKeeping(text, at, raw, asked = false) {
  const { s, at: n } = sentenceOf(text, at, at + raw.length);
  // "Within 45 days." under "How soon must I use Humira once it is out of the fridge?": the question says it.
  if (asked && s.trim().split(/\s+/).length <= SHORT_ANSWER) return true;
  const before = s.slice(0, n), after = s.slice(n + raw.length);
  return KEEPS_IT.test(s) || PLACE_NEXT.test(after) || PLACE_BEFORE.test(before) || STATED.test(before) || listedUnder(before);
}

// "Storage times once opened: Lantus 28 days, Tresiba 56 days, Toujeo 42 days": a list on one line, under words about keeping (review 39).
const LIST_ITEMS = String.raw`(?:[A-Z][\w®™ ./-]{1,30}?\s*[:–-]?\s*\d+(?:\.\d+)?\s*(?:days?|weeks?|months?|hours?)\s*[,;]\s*(?:and\s+)?)*[A-Z][\w®™ ./-]{1,30}?\s*[:–-]?\s*$`;
const LIST = new RegExp(String.raw`^([^:]{2,80}):\s*${LIST_ITEMS}`);
const LIST_LEAD = /\b(?:stor\w*|open\w*|in[- ]use|room[- ]temp\w*|out of the (?:fridge|refrigerator)|unrefrigerated|after (?:first )?use|discard\w*|keep\w*|last\w*|shelf)\b/i;
const listedUnder = (before) => { const m = LIST.exec(before); return Boolean(m) && LIST_LEAD.test(m[1]); };

// "Humira out of the fridge 20 days": no word says whether it may be, so it can as well be a note about one
// pen. Changing its number would make a true note false (review 38).
const SAYS_LIMIT = /\b(?:can|may|could|must|should|do not|don['’]t|never|up to|max(?:imum)?|limit\w*|allow\w*|no problem\b|within|no (?:more|longer) than|(?:more|longer) than|not exceed\w*|discard\w*|throw\w*|thrown|toss\w*|bin|keeps?|kept|stor(?:e|ed|age|ing)|lasts?|stable|stability|good|fine|safe|ok(?:ay)?|stays?|expires?|use(?:d|able)?(?! to)|if|once|after|total|only|leaves?|stocks?|holds?|says?|gives?|takes?|days? is|day)\b/i;
// "He used the Dupixent after 20 days on the counter", "found on the counter after 18 days and thrown away",
// "Case closed after 30 days", "temperature log: 21 days with no excursion": told, not allowed.
const NARRATES = /\b(?:he|she|they|we|i|(?:the\s+|our\s+|one\s+|a\s+)?(?:patient|customer|caller|nurse|courier|pharmacist|driver|clinic|carer|mother|father|wife|husband))\s+(?:\w+ly\s+|then\s+|still\s+)?(?:used|took|injected|found|kept|left|threw|discarded|returned|received|got|had|stored|gave|forgot|noticed|realised|realized)\b|\b(?:was|were|got)\s+(?:\w+ly\s+|then\s+)?(?:found|used|left|thrown|discarded|returned|replaced|injected|given|kept|stored|delivered|received|destroyed|binned|tossed)\b|\b(?:case|ticket|incident|complaint|call)\s+(?:#?\w+\s+)?(?:was\s+)?(?:closed|opened|resolved|logged)\b|\bno (?:excursions?|harm|side effects?|problems)\b|\bno problem\s+(?:was\s+)?(?:reported|found|noted)\b/i;
const RULES = /\b(?:can|may|could|must|should|shall|do not|don['’]t|never|up to|max(?:imum)?|limit\w*|allow\w*|no (?:more|longer) than|not exceed\w*|lasts?|keeps|stable|stability|expires?|if|always|label|every|each)\b/i;
export function maybeOnePen(text, at, raw) {
  const { s, at: n, ends } = sentenceOf(text, at, at + raw.length);
  const before = s.slice(0, n);
  if (ends !== '?' && NARRATES.test(s) && !RULES.test(s)) return true;
  return ends !== '?' && OUT_FOR.test(before) && !/[:|]/.test(before) && !SAYS_LIMIT.test(before) && !SAYS_LIMIT.test(s.slice(n + raw.length));
}

const A_DEVICE = String.raw`(?:pens?|syringes?|vials?|cartridges?|(?:auto-?)?injectors?|bottles?|medicines?|medications?)`;
const DEVICE_IS_FINE = new RegExp(String.raw`\b${A_DEVICE}\s+(?:is|are)\s+(?:still\s+)?(?:fine|ok(?:ay)?|safe|good|usable)\b|\b(?:fine|ok(?:ay)?|safe|good)\s+to\s+(?:still\s+)?(?:use|inject)\b|\byou\s+can\s+(?:still\s+)?(?:use|inject)\s+(?:it|them|the\s+${A_DEVICE})\b|\b(?:discard|throw\s+(?:away|out)|replace|do\s+not\s+(?:use|inject))\s+(?:the|that|this|your)\s+${A_DEVICE}\b`, 'i');
const A_LATE_DOSE = /\b(?:late|missed|overdue|doses?)\b/i;
/** "No more than 14 days: the pen is fine": a limit of the medicine itself, whatever the heading above it (review 35). */
export const saysUsable = (text, at, raw) => { const { s } = sentenceOf(text, at, at + raw.length); return DEVICE_IS_FINE.test(s) && !A_LATE_DOSE.test(s); };
