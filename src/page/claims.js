// Finds the storage numbers on a Confluence page (storage format XHTML) and
// the product each one is about. Each claim keeps the text the resolver needs:
// for a table row, every cell is prefixed with its column header, so
// "Opened | 28 days" reads as "Opened: 28 days".

import { findCitation } from './citations.js';
import { DOMParser } from '@xmldom/xmldom';
import { findDurations } from '../resolver/durations.js';
import { findProducts } from '../products/catalog.js';
import { findForms } from '../resolver/forms.js';
import { detectCondition } from '../resolver/conditions.js';
import { findCeilings, temperatures } from '../resolver/temperature.js';
import { abroad, setsNoLimit, usedAndLeft, elapsedBeside } from './elapsed.js';
import { otherMedicines, ownerElsewhere } from './others.js';

// A table row whose first cell names something other than a form ("Novolin R",
// when the catalog does not know it) is about that thing, not about the
// product in the heading or title.
const rowNamesOtherThing = (text) => {
  const first = text.split(' | ')[0].replace(/^[^:|]*:\s*/, '');
  // "Room temperature limit" names a storage condition, not another product.
  return /[A-Za-z]{3,}/.test(first) && findForms(first).length === 0 && findDurations(first).length === 0 && !STORAGE.test(first);
};

const BLOCKS = new Set(['p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'td', 'th', 'tr', 'br', 'div', 'table', 'ul', 'ol', 'blockquote', 'pre']);
const name = (n) => (n.localName || n.nodeName || '').toLowerCase().replace(/^.*:/, '');
// A note panel is stored twice: its content, and a fallback copy for old readers.
const kids = (n) => Array.from(n.childNodes ?? []).filter((c) => c.nodeType === 1 && name(c) !== 'adf-fallback');
// Crossed out on the page: no longer said.
const STRUCK = new Set(['del', 's', 'strike', 'adf-fallback']);

function textOf(node) {
  if (node.nodeType === 3 || node.nodeType === 4) return node.nodeValue;
  if (node.nodeType !== 1) return '';
  if (STRUCK.has(name(node))) return ' ';
  // A line break separates, as ";" does: "Pens – 14 days<br/>Vials – 31 days"
  // in one cell is two statements (sweep 2026-12-09: a pharmacy's chart).
  if (name(node) === 'br') return ' ; ';
  const inner = Array.from(node.childNodes).map(textOf).join('');
  return BLOCKS.has(name(node)) ? ` ${inner} ` : inner;
}
const clean = (s) => s.replace(/ /g, ' ').replace(/[®™]/g, '').replace(/\s+/g, ' ').trim();

// A storage number: a duration in a sentence that talks about storage.
const SHORT_LINE = 160;
// A dose or how often to take it: not a storage line, whatever the heading says.
// A bare answer under a question heading: "Up to 14 days." under "How long can
// Prolia stay out of the fridge?" (2026-12-06: a Q&A page gave no claim).
// Only a question heading gives a bare answer its context: under "Ozempic pen" a bare
// "56 days" does not say whether it is before or after first use (T3, 2026-12-06).
const ASKS = /\?\s*$/;
const BARE_ANSWER = /^\s*(?:(?:A|Ans|Answer)\s*[:.)–-]\s*)?(?:(?:yes|no|yep|nope)[,.!]?\s+)?(?:(?:only|just)\s+)?(?:(?:for\s+)?up to|about|around|no (?:more|longer) than|at most|a maximum of)?\s*(?:\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|ten|twelve|fourteen|thirty)\s*(?:days?|weeks?|months?|hours?)\b/i;
// "The limit is 45 days.", "It is fine for 45 days.", "After 45 days you need a new pen.": an answer in
// full words under the question (review 33: 13 of 20 were passed over in silence). The words around
// the number must all come from this list, so "It takes 12 weeks to work" is not an answer.
const ANSWER_BEFORE = /^\W*(?:(?:\d+(?:\.\d+)?\s*(?:mg|mcg|units?)(?:\s*\/\s*[\d.]*\s*mL)?(?=\s+(?:(?:single|multi|multiple|pre)[\w-]*\s+)*(?:vials?|pens?|syringes?|auto-?injectors?|cartridges?)\b)|single-dose|multi(?:ple)?-dose|pre-?filled|glass|the|an?|its?|it['’]s|it['’]ll|that['’]?s?|this|they|they['’]re|you|your|yours|humans?|pens?|syringes?|vials?|cartridges?|auto-?injectors?|medicines?|injections?|insulin|limits?|answer|short|maximum|max|time|period|is|are|will|can|may|should|must|be|stays?|lasts?|keeps?|good|fine|ok|okay|safe|stable|usable|used?|in|within|next|for|up|to|about|around|roughly|approximately|only|just|no|not|more|longer|than|less|under|most|many|people|at|do|don['’]t|go|past|exceed|over|beyond|after|yes|yep|nope|but|and|so|sure|great|question|usually|generally|typically|normally|total|allowed|approved|recommended|manufacturer|maker|label|FDA|says?|gives?|allows|states?|recommends?|have|got|get|left|out)\b[\s,:;.!–—-]*)*$/i;
const ANSWER_AFTER = /^(?:\s*$|\s*[.,;:!)(–—]|\s+(?:and|then|or|if|once|but|so|is|are|total|max(?:imum)?|in total|at (?:the )?most|you need|after that|from when|from the (?:day|time|moment|date))\b)/i;
/** True when the number at `d` answers the question above it in a sentence of plain answer words. */
export function answersPlainly(text, d) {
  const from = Math.max(0, ...['. ', '! ', '? '].map((x) => { const i = text.lastIndexOf(x, d.start - 1); return i < 0 ? 0 : i + 2; }));
  return ANSWER_BEFORE.test(text.slice(from, d.start)) && ANSWER_AFTER.test(text.slice(d.end));
}
// "How long does Humira take to reach room temperature?", "How soon should I report a broken fridge?":
// the question is not how long the medicine keeps, so a bare time under it is no limit.
const NOT_KEEPING = /\breach\w*\s+room|\bwarm\w*\s+up\b|\btakes?\s+to\b|\bdoes it take\b|\bhow (?:long|soon)\b[^?]*\binject|\bhow often\b|\btrainings?\b|\breport(?:ed|ing)?\b|\bclean\w*\b/i;
// "And Cosentyx?", "What about Enbrel pens?": the question before it, about another medicine.
const FOLLOW_UP = /^\W*(?:Q\s*[.:)–-]+\s*)?(?:(?:and|or|but|(?:and )?(?:what|how) about|same for)\s+[\w®-]+(?:\s+[\w®-]+){0,3}|[\w®-]+(?:\s+[\w®-]+)?)\s*\?\s*$/i;
// "How long does Dupixent take to work?" asks something else, whatever was asked before it.
const OTHER_QUESTION = /\bto work\b|\bstart working\b|\bprescriptions?\b|\brefills?\b|\bdos(?:e|es|ing)\b|\binject(?:ed|ion|ions|ing)?\b|\bcosts?\b|\bprice\b|\bdeliver\w*|\barrives?\b|\bside effects?\b|\binsurance\b|\bcover(?:ed|age)\b|\bsupply\b/i;
// "Short answer" under a title that asks: the question stands in the title.
const ANSWER_HEADING = /^\W*(?:(?:the|our|a|in)\s+)?(?:(?:quick|short|simple)\s+)?(?:answer|short|summary|overview|at a glance|key (?:facts|points?))\W*$/i;
const DOSE_LINE = /\b\d+(?:\.\d+)?\s*(?:mg|mcg|micrograms?|milligrams?|units?|IU)\b(?!(?:\s*\/\s*[\d.]*\s*mL)?\s+(?:(?:single|multi|pre)[\w-]*\s+)*(?:vials?|pens?|syringes?|auto-?injectors?|cartridges?)\b)|\b(?:weekly|daily|monthly|every|once|twice|times a)\b|\b(?:doses?|dosing|injections? per)\b/i;
const STORAGE = /\bstor(?:e|ed|age|ing)\b|\b(?:do not|don['’]t|never)\s+use\s+(?:[\w®-]+\s+){1,4}?after\s+\d+\s*(?:days|weeks)(?:\s+of\s+use)?\s*(?=[.,;!]|$)|(?<!\b(?:he|she|they|we|I|patient|customer|caller)\s+)\bstarted\s+(?:(?:a|your|the|my)\s+)?(?:[\w®-]+\s+){1,3}(?:pen|vial|cartridge)\b|^\W*out\s*:|\bshelf[- ]life\b[^.;]*\b(?:once|after|when)\s+(?:it is\s+)?(?:start|open|use|out)\w*|\bwithout (?:any )?(?:cooling|being cooled)\b|\bsurvives?\b|\b(?:in|inside)\s+(?:your|the|a|their)\s+(?:\w+\s+)?(?:suitcase|handbag|purse|backpack|luggage|cupboard|drawer|pocket)\b|\bstart\s+(?:with\s+)?a\s+(?:new|fresh)\s+(?:pen|vial|cartridge)\s+every\b|refrigerat|fridge|room[- ]temp|\brm\.? temp\b|\bout \d+\s*(?:d|days?|wks?|weeks?|hrs?|hours?)\b|\b(?:at|to|up to|below|under|above|than)\s+\d{2,3}\s*(?:degrees?\s*)?[FC]\b|\bRT\b|\br\/t\b|discard|throw away|expir|use within|used within|\buse (?:it|them|the (?:pen|vial|syringe|cartridge)) within\b|\b(?:once|after) (?:you )?(?:start|open)\w*\b[^.;]{0,40}\bfinish (?:it|them|the (?:pen|vial|cartridge))\b|\bwithout (?:a )?cooler\b|in[- ]?use|unopened|opened|opening|open\b(?![- ]label)|(?:first|1st)[- ]use|\bpunctur(?:e|ed|ing)\b|stable(?! (?:doses?|dosing|disease|regimen))|temperature|°|\bkeep\b(?! (?:all|your|track|taking|using|appointments|going))|\bkept\b|\bkeeps (?=(?:for )?(?:up to )?(?:\d|a |one|two|three|four|six|eight))|\bbin (?:it|them|the (?:pen|vial|syringe|cartridge)s?)\b|beyond[- ]use|BUD\b|\bambient\b|\bCRT\b|excursion|reconstitut|after (?:mixing|dilution)|\bafter (?:the |your )?first injection\b|\bstart(?:ed|ing)? (?:using|to use)\b|\btoss(?:ed)?\b|\bthrow\b[^.]{0,60}\b(?:away|out)\b|\breplace (?:the|your) (?:[\w®-]+ ){0,2}(?:pen|vial|cartridge) (?:every|after)\b|\b(?:days?|weeks?) out(?=\s*(?:[.;,)]|$))|\bout (?:for )?(?:under|less than|fewer than|over|more than|up to) \d+\s*(?:days?|weeks?|hours?)\b|\bleave (?:[\w®-]+ ){1,3}out\b|\bonce you(?:['’]ve| have)? start(?:ed)? (?:it|them|using)\b|\bof (?:your|the) first (?:injection|dose)\b|\bthrown (?:away|out)\b|\b(?:be used|good|lasts?|keeps?|usable) for (?:up to )?\w+[ -]\w+ (?:from|after) (?:the |your )?first (?:injection|dose)\b|\bcold chain\b|\bon the shelf\b|\bafter (?:the )?first (?:stick|poke)\b|\bleft\s+(?:my|your|our|the|a|an|his|her|their)\s+(?:[\w®-]+\s+){1,3}out\b|\bleft (?:out )?(?:on|in) (?:the|a) (?:side|table|worktop|bench|desk|kitchen|car|bag)\b|\bgood for\b|\b(?:pens?|vials?|syringes?|cartridges?) lasts?\b|\b(?:sat|sits?|sitting|left|been|stays?|stayed|staying) out\b|\b(?:was|were|is|are|be) out (?:for|of)\b|\bleav(?:e|ing)\s+(?:[\w®-]+\s+){1,4}out (?:for|more|longer|over)\b|\b(?:been|gets?|got|gotten|left|kept|stays?|stayed|sat) warm\b|\bunrefrigerated\b|\b(?:of|after|since|upon) removal\b|\btime out\b(?! (?:after|in))|\breservoir\b|\bon (?:the|a|your) (?:kitchen )?(?:counter|nightstand|bedside table)\b/i;

// Words that say a text is about medicines. A number whose product Perse
// cannot tell is kept only when its row, sentence, heading or page title says
// this, or the page names a product Perse knows; "logs are stored for 30 days"
// on an IT page is not a drug number, and neither is "fault injection" or
// "dependency injection" (open tests, T2).
const MEDICINE = /\b(?:medicines?|medications?|meds|drugs?|insulins?|biologics?|biosimilars?|vaccines?|injections?|injectables?|pens?|vials?|syringes?|cartridges?|auto-?injectors?|doses?|dosing|pharmac\w*|prescri\w*|patients?|tablets?|capsules?|infusions?|DailyMed|FDA)\b/i;
const SOFTWARE_INJECTION = /\b(?:dependency|fault|failure|SQL|code|command|prompt|script|header|error)[- ]injections?\b/gi;
const saysMedicine = (text) => {
  const t = String(text ?? '').replace(SOFTWARE_INJECTION, ' ');
  return MEDICINE.test(t) || findForms(t).length > 0;
};

// Sentences and clauses: "Humalog: 28 days. Levemir: 42 days." is two.
const BOUNDARY = /[.;!?](?=\s)/g;
const clauseAround = (text, start, end) => {
  let from = 0, to = text.length;
  for (const m of text.matchAll(BOUNDARY)) {
    if (m.index < start) from = m.index + 1;
    else if (m.index >= end) { to = m.index; break; }
  }
  return { from, text: text.slice(from, to) };
};
// A number whose own clause is about shipping, enrolment or reminders, with
// no storage word in that clause, is not a storage number ("ships within
// 3 days; keep the box closed").
const LOGISTICS = /\b(?:ship(?:s|ped|ping)?|deliver(?:y|ed|s)?|arriv\w*|enrol\w*|calls?|valid|refills?|reminders?|orders?|dispatch\w*|mailed|appointments?|follow-?up)\b/i;
// A clause about a thing that is not a medicine ("messages expire after
// 7 days", "the portal link expires in 7 days", "certificates expire within
// 90 days") gives no drug number, even on a page titled for a medicine,
// unless the clause itself names a medicine (open tests, T2b).
const NOT_MEDICINE = /\b(?:retention|TTL|messages?|segments?|offsets?|logs?|log cleaner|topics?|tokens?|links?|passwords?|accounts?|logins?|sessions?|backups?|snapshots?|cach(?:e|es|ed)|certificates?|licen[cs]es?|subscriptions?|quer(?:y|ies)|jobs?|builds?|artifacts?|tickets?|e-?mails?|invit(?:e|es|ations?)|trainings?|payloads?|producer IDs?|brokers?|servers?|clusters?|partitions?|state entries|Kafka|portal|sharps(?: container| bin)?s?)\b/i;
// "Our logs are stored for 30 days and the Prolia team meets weekly": the number's own half is
// about logs, and the medicine is named only after the "and" (review 13).
const aboutAThing = (clause, d, products) => {
  const tail = clause.text.slice(d.start - clause.from).match(/,?\s(?:and|but|while)\s/);
  if (!tail) return false;
  const joint = d.start - clause.from + tail.index;
  const half = clause.text.slice(0, joint);
  return NOT_MEDICINE.test(half) && !saysMedicine(half) && !products.some((p) => p.start >= clause.from && p.start < clause.from + joint);
};
// A clause about dosing or a trial ("8 weeks after the first dose", "a 26-week
// study", "it takes at least 1 hour to receive the full dose") gives no storage
// time unless it says so in its own words (open tests, T1).
const DOSING = /\b(?:doses?|dosing|dosed|trials?|stud(?:y|ies)|treated|randomi[sz]ed|placebo|subjects|receive[sd]?|every (?:\d+|two|three|four|six|eight|twelve|other) (?:days?|weeks?|months?))\b/i;
// Paperwork, orders, returns, diaries and how treatment goes.
const OFFICE = /\b(?:return(?:ed|s)?\s+(?:it\s+|them\s+)?(?:within|for|policy)|returns?\s+(?:are|is)\s+(?:only\s+)?(?:accepted|allowed|possible|taken)|refund(?:s|ed)?|savings? cards?|copay|co-pay|coupons?|vouchers?|authori[sz]ations?|approvals?|insur\w*|paperwork|parcels?|packages? (?:is|was|are|were|has)|shipments?|delay(?:s|ed)?|diar(?:y|ies)|journal|prescriptions?|enrol\w*|support program|in stock|on hand|of demand|on file|waiting list|order(?:s|ed)?|deliver(?:y|ies|ed)|courier|arrives?|contact us|call (?:us|you)|tell us|let us know|(?:we|they|pharmac(?:y|ies)|manufacturer|company|clinic|store|insurer)(?:['’]ll)?(?:\s+(?:will|can|may|does|do|would))?(?:\s*(?:not|n['’]t))?(?:\s+(?:can['’]t|won['’]t))?\s+replaces?|(?:a|the|your|free|for) replacements?|your (?:\w+ )?case\b|does not work|business days|free of charge|appointments?|next (?:injection|dose)|after the last (?:one|injection|dose)|injections? at least|between (?:two |your )?(?:injections|doses)|missed|moving up|side effects?|notice\w*|to work|feel better|symptoms?|fever|short supply|waiting)\b/i;
// Words that still make such a line a storage line: "after delivery, keep at room temperature for up to 14 days".
const KEPT_SOMEWHERE = /\broom temp|refrigerat|\bfridge|°|\bdiscard\w*|\bthrow\w*\b[^.]{0,40}\baway\b|\btoss|\b(?<!un)opened\b(?! it\b)|(?:first|1st) use|\bin[- ]use\b|\b(?:left|been|stay|sat) out\b|\bstore[ds]?\b(?! (?:closed|hours|a copy|page|your details))|\bstorage\b/i;
// "Orders are stored in our system for 30 days", "store the delivery box": records and boxes,
// not the medicine (review 40). "stored" alone does not make these storage lines.
const STORED_PAPER = /\b(?:orders?|deliver(?:y|ies)|records?|details|data|files?|emails?|receipts?|shipments?|parcels?)\b(?:\s+\w+){0,3}\s+(?:is|are|were|was|get|gets|will be)\s+stored\b|\b(?:delivery|shipping|order)\s+(?:box(?:es)?|records?|details|emails?|confirmations?|receipts?)\b|\bstored\s+(?:in|on)\s+(?:our|the)\s+(?:system|database|records|files|servers?)\b|\bstored\s+at\s+(?:our|the)\s+(?:warehouse|depot|distribution)/i;
const keptHere = (t) => KEPT_SOMEWHERE.test(t) && !(STORED_PAPER.test(t) && !KEPT_SOMEWHERE.test(t.replace(/\bstore[ds]?\b/gi, '')));
// "Our team replies in 5 days", "We try three times in 10 days": what the writers do, unless they say what to keep.
const OUR_SERVICE = /^\W*(?:we|our (?:\w+ )?(?:team|nurses?|pharmacists?|staff|office))\b(?![^.;]*\b(?:tell|told|say|said|advise|recommend|keep|store|allow|suggest|use)\b)/i;
// "a 3-month supply of Taltz", "up to 90 days of Trulicity at a time".
const supplyNotLimit = (clause, d) => {
  const at = d.start - clause.from;
  // "Stored value cards expire after 30 days", "a 6 month dosing interval", "delayed up to 48 hours".
  if (/\b(?:value|gift|savings?|copay|co-pay|loyalty|discount) cards?\b/i.test(clause.text)) return true;
  if (/^\s*(?:dos(?:e|ing)|injection|treatment|refill|appointment)s?\b(?!\s+(?:may|can|must|should))/i.test(clause.text.slice(at + String(d.raw).length))) return true;
  // "I'm back in 9 days", "we are travelling for 3 weeks".
  if (/\b(?:I['’]m|I am|I['’]ll be|we['’]re|we are|we['’]ll be|they['’]re|they are)\b(?:(?!\b(?:kept|stored|good|stable|safe|fine|ok|okay|usable)\b)[^.;]){0,40}\b(?:in|for)\s*(?:about\s+)?$/i.test(clause.text.slice(0, at))) return true;
  if (/\b(?:delay(?:ed|s)?|late)\s+(?:by\s+|for\s+|of\s+)?(?:up to\s+|about\s+|more than\s+)?$/i.test(clause.text.slice(0, at))) return true;
  return /^\s*of\s+(?:\w+\s+)?(?:support|coverage|cover|therapy|treatment|help|access)\b/i.test(clause.text.slice(at + String(d.raw).length))
    || /^\s*(?:supply|supplies|kits?|packs?|(?:worth\s+)?of\s+(?:your\s+)?[A-Z][a-z]+\b(?!\s+(?:being|leaving|coming|going)\b))/.test(clause.text.slice(at + String(d.raw).length))
    // "inject it every 2 weeks", "30 days before that".
    || (/\bevery\s*$/i.test(clause.text.slice(0, at)) && /\b(?:inject\w*|one (?:pen|injection|syringe)|tak(?:e|es|en|ing)|took|giv(?:e|es|en)|dos(?:e|ed|ing)|administer\w*|used)\b/i.test(clause.text.slice(0, at)) && !/\b(?:discard|throw|replace|change|toss|new pen)\b/i.test(clause.text.slice(0, at)))
    || /^\s*(?:before that|ahead|in advance)\b/i.test(clause.text.slice(at + String(d.raw).length))
    // "Let us know within 2 days if your Taltz was left out": the time is for the call.
    || /\b(?:let us know|tell us|contact us|call us)\s+(?:within|in)\s*$/i.test(clause.text.slice(0, at));
};
// "Keep the carton for 30 days for your records", "Backups of the pharmacy wiki are
// stored for 30 days": the thing kept is paper, data or an empty pack, not the medicine,
// though a medicine, a pharmacy or a patient is named (review 25: the first was called
// a patient risk, and its number offered for change). A line that says where to keep it
// (room temperature, fridge, a temperature) or when from (opened, first use) is still read.
const PAPER = String.raw`(?:receipts?|invoices?|recordings?|transcripts?|paperwork|records?|notes|logs?|cop(?:y|ies)|leaflets?|stickers?|lot numbers?|documents?|documentation|reports?|files?|packing slips?|package inserts?|photos?|e-?mails?|messages|readings|recordings|data)`;
const EMPTY = String.raw`(?:empty\s+(?:\w+\s+)?(?:vials?|pens?|syringes?|cartridges?|cartons?|box(?:es)?|packs?|packages?|packaging|containers?))`;
const PACK = String.raw`(?:cartons?|box(?:es)?|packaging|packages?|wrappers?)`;
const FOR_PROOF = /\bfor\s+(?:your|our|the|their|my)\s+(?:own\s+)?(?:records?|files?|reference|audits?|inspections?|insur\w+|accounts)\b|\bproof of\b|\bin case of (?:a |an )?(?:recall|audit|complaint|claim|return)\b|\bfor (?:insurance|audit|inspection|reference|refund|return)s?\b/i;
const PLACE = /\broom temp|refrigerat|\bfridge\b|°|\b\d{2,3}\s*[FC]\b|\bRT\b|\b(?<!un)opened\b|(?:first|1st) use|\bin[- ]use\b|\bleft out\b/i;
const NOT_IN = String.raw`(?!(?:in|inside|into|on|with|at|out|of|from|and|or|for)\b)`;
const KEEP_IT = (thing) => new RegExp(String.raw`\b(?:keep|save|retain|store|hold on to)\s+(?:${NOT_IN}[\w'’®-]+\s+){0,4}?${thing}\b(?!\s+(?:of|with)\s+(?:\w+\s+)?(?:pens?|vials?|syringes?)\b)`, 'i');
const KEPT_IT = (thing) => new RegExp(String.raw`(?<!\b(?:in|inside|on|with|per|see|by|to|from|and|or)\s(?:\w+\s){0,2})\b${thing}\b(?:\s+(?:of|for|from|about|on)\s+[^,.;:]{1,40}?)?\s+(?:(?:(?:should|must|may|can|will)\s+)?(?:is|are|was|were|be|been)\s+(?:\w+\s+)?(?:kept|stored|saved|retained|held|archived|deleted|purged)|expires?)\b`, 'i');
const DATA = String.raw`(?:${NOT_MEDICINE.source.replace(/^\\b|\\b$/g, '')}|wikis?|recordings?|data|alerts?|alarms?|readings?|calls|tickets?|chats?|messages|emails)`;
const THINGS = [KEEP_IT(`(?:${PAPER}|${EMPTY})`), KEPT_IT(`(?:${PAPER}|${EMPTY}|${DATA})`)];
const PACKS = [KEEP_IT(PACK), KEPT_IT(PACK)];
// "Keep giving Humira for 12 weeks", "Keep the bandage on for 24 hours after Prolia": "keep" alone makes a
// storage line only when the medicine, its pen or "it" is what is kept (review 37).
const KEPT_OBJECT = /^\s*(?:(?:the|your|an?|any|all|each|every|this|these|those|its|their|both|most|opened|unopened|spare|extra|unused|new|used|full|sealed|prefilled|pre-filled|single-dose|multiple-dose|multi-dose|current|remaining|other|[\w-]*mL|[\w-]*mg)\s+)*$/i;
const KEPT_NOUN = /^\s*(?:(?:[\w®™/-]+\s+){0,3}?(?:pens?|vials?|syringes?|cartridges?|autoinjectors?|auto-injectors?|medicines?|medications?|insulins?|products?|drugs?|boxes|box|cartons?|packs?)\b|it\b|them\b|this\b|these\b|those\b|for\b|up to\b|no (?:more|longer)\b|only\b|at\b|in\b|cold\b|cool\b|\d)/i;
const keepsSomethingElse = (clause, d, products) => {
  const at = d.start - clause.from, before = clause.text.slice(0, at);
  const k = [...before.matchAll(/\bkeep\b/gi)].at(-1);
  if (!k || STORAGE.test(clause.text.replace(/\bkeep\b/gi, ' '))) return false;
  const from = k.index + k[0].length, rest = before.slice(from);
  if (!rest.trim()) return false; // "Humira: keep 30 days."
  // "Try to keep Humira 14 days after your last vaccine", "Keep up Humira for 12 weeks".
  if (/^\s*(?:after|before|from)\s+(?:(?:your|the|a|any|each)\s+)?(?:last\s+|next\s+|first\s+|live\s+)*(?:vaccin\w+|jab|surgery|operation|visit|scan|infusion)\b/i.test(clause.text.slice(at + d.raw.length))) return true;
  const p = products.find((x) => x.start >= clause.from + from && x.start < d.start);
  return !(p && KEPT_OBJECT.test(rest.slice(0, p.start - clause.from - from).split(/,|\band\b/i).at(-1))) && !(rest.split(/,|\band\b/i).some((x) => KEPT_NOUN.test(x)) && !/^\s*(?:up (?!to\b)|in (?:touch|contact|mind)\b)/i.test(rest));
};
const keepsAThing = (clause, d, products) => {
  // "Keep the receipt for 30 days in case a pen left the fridge": the words after "in case" are not where it is kept.
  if (PLACE.test(clause.text.replace(/\bin case\b.*$/i, ''))) return false;
  const at = d.start - clause.from;
  const before = clause.text.slice(0, at);
  return [...THINGS, ...PACKS].some((re) => {
    const m = re.exec(before);
    if (!m) return false;
    // A carton may hold the medicine: skipped only when the line goes on to say it is kept as a record.
    if (PACKS.includes(re) && !FOR_PROOF.test(clause.text.slice(m.index))) return false;
    // "Keep the receipt, and Rystiggo vials for 30 days": a medicine named after the thing is what is kept.
    const end = m.index + m[0].length;
    const rest = before.slice(end);
    return !findForms(rest).length && !/\b(?:keep|kept|stored?|lasts?|good|it|them)\b/i.test(rest) && !products.some((p) => p.start >= clause.from + end && p.start < d.start);
  });
};
// "The Humira temperature excursion report is due within 3 days", "we review this storage page
// every 90 days", "the fridge alarm sounds after 2 hours": what staff or a device does, and when.
// Read as a limit, each was called wrong and its number offered for change.
const STAFF = /\b(?:due|submit\w*|escalat\w*|notif(?:y|ied)|reports?|reported|respond\w*|repl(?:y|ies|ied)|review(?:s|ed|ing)?|audit(?:s|ed)?|logged|recorded|alarms?|alerts?|inspect(?:s|ed|ion)?|monitored|calibrat\w*|clean(?:ed)?|defrost\w*|train(?:ed|ing)|courses?|check(?:s|ed)?)\b([^.;]{0,70}?)\b(?:within|every|after|in)\s+(?:about\s+|the next\s+|at (?:least|most)\s+)?$/i;
const USES = /\b(?:us(?:e|ed|able)|keeps?|kept|stored?|discard\w*|throw\w*|toss\w*|bin|good|lasts?|fine|safe|expires?|opened|opening|(?:first|1st) use|left out|out of|out for|remov\w*|unrefrigerated|room temp\w*|start\w*)\b/i;
// "The cooler keeps the pens refrigerated for up to 33 hours": what a case does (a cooler shop's page).
const CASE_DOES = /\b(?:it|cooler|case|bag|pouch|wallet|box)\s+(?:will |can )?keeps?\s+(?:the |your |them )?(?:(?:pens?|vials?|insulin|medicines?|medications?|doses?|syringes?)\s+)?(?:refrigerated|cold|cool|chilled)\b/i;
// "not the same as Repatha (30 days)": that number is Repatha's own (review 38).
const OWN_NUMBER = /^\W{0,3}(?:(?:for|is|at|keeps?|lasts?|up to)\s+){0,3}\d/i;
// "Medicine | Time out of fridge | Outcome": a log of what happened to each pen, not a chart of limits (review 38).
const TIME_OUT = /\b(?:time|days|hours|how long)\s+(?:spent\s+|left\s+|it was\s+)?(?:out\b|unrefrigerated|at room temp)/i;
const LOG_COLUMN = /(?:^|\| )\W*(?:outcome|action(?: taken)?|resolution|resolved|decision|ticket|case|incident|customer|caller|patient|reported(?: by| on)?|date(?: reported)?|logged by|lot(?: number)?|batch|what we did|status|results?)\b[^|:]*:/i;
// "Humira: 14 days", a list item.
const NAME_AND_NUMBER = /^\W*[A-Z][\w®™ .-]{2,40}?\s*[:–=-]\s*(?:up to\s+)?\d+\s*(?:days?|weeks?|months?|hours?)\W*$/;
const staffDoes = (clause, d) => {
  if (CASE_DOES.test(clause.text)) return true;
  const at = d.start - clause.from;
  const m = STAFF.exec(clause.text.slice(0, at));
  return Boolean(m) && !USES.test(m[1]) && !USES.test(clause.text.slice(at + String(d.raw).length));
};
const ANY_KIND = /^(?:insulin|antibiotic|vaccine|tablet|capsule|cream|ointment|patch|eye|ear|gel|ice|cool|cold)/i;
const SENTENCE_CELL_WORDS = 7;
const PROSE_CELL = 300;
// Warming a pen before an injection ("at least 1 hour before you inject") is not a storage limit.
const WARMUP = /\bbefore (?:you )?(?:inject(?:ing|ion)?|use|using)\b|\b(?:reach|come to|warm(?:s|ed)? (?:up )?to) room temperature\b/i;

// Text that says, in its own words, that what follows is not from the label.
// Medical-information answers mix label sentences with "data on file"; such a
// number is reported beside the label's, never as wrong.
export const BEYOND = /not (?:in|included in|part of|described in|found in|covered by|stated in) the (?:approved |current )?(?:U\.?S\.? |US )?(?:Prescribing Information|PI|label(?:ing)?|package insert)|\bdata on file\b|\boff-label\b|\b(?:outside|beyond) (?:of )?the (?:approved )?label(?:ing)?\b|\bnot (?:FDA[- ])?approved\b|\bunpublished (?:stability )?data\b/i;
const beyondQuote = (text) => {
  const m = BEYOND.exec(text ?? '');
  if (!m) return null;
  const { text: clause } = clauseAround(text, m.index, m.index + m[0].length);
  return clause.trim().slice(0, 200);
};

// The DOM nodes a segment came from, kept out of sight (not enumerable) so
// that only the fix-a-number path, which needs them, sees them.
const withNodes = (seg, nodes) => Object.defineProperty(seg, 'nodes', { value: nodes, enumerable: false });

/**
 * Pull the text segments out of a storage-format page: paragraphs and list
 * items as they are, table rows as "header: cell | header: cell".
 * @returns {{kind:'text'|'row', text:string, heading:string}[]}
 */
export function pageSegments(storageXhtml) {
  try {
    return treeSegments(storageXhtml);
  } catch (e) {
    // Markup nested thousands deep overflows the walk: read the page as plain
    // text instead, one segment per block, so its numbers are still checked.
    // Those segments carry no nodes, so the fix-a-number path leaves them alone.
    if (!(e instanceof RangeError)) throw e;
    return storageXhtml
      .replace(/<\/(?:p|li|tr|h[1-6]|div|table)>|<br\s*\/?>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
      .split('\n')
      .map((x) => clean(x.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')))
      .filter(Boolean)
      .map((text) => ({ kind: 'text', text, heading: '' }));
  }
}

// A lead-in line, and the lines under it, are short; a longer paragraph ends it.
const LEAD_LINE = 120;
const QUOTE_COLUMN = /^(?:the )?(?:fda )?label says$/i;
// A row that lists a form of the medicine above it: "-Vial", "• KwikPen", "Pen".
const TEMP_IN = /\d{2,3}\s*°\s*[FC]\b/i;
const TEMP_GROUP = /[(\[]?\s*(?:[≤<>≥]|up to|below|under|not above)?\s*\d{2,3}\s*°\s*[FC](?:\s*[\[(]\s*\d{2,3}\s*°\s*[FC]\s*[\])])?\s*[)\]]?/gi;
const FORM_ROW = /^\s*[-–•·]|^(?:(?:pre-?filled|single-dose|multiple-dose|multi-dose|junior|solostar|tempo|max|\d+ ?ml|u-?\d{3}) ){0,2}(?:vials?|pens?|cartridges?|syringes?|autoinjectors?|pumps?|flexpen|flextouch|kwikpen|solostar|penfill)\b/i;

// Table rows with merged cells laid out as a reader sees them: a cell over three rows stands in
// each of them (review 26: one "30 days" merged over Enbrel, Simponi and Humira was read for
// Enbrel only, and a merged group cell moved every number one column).
const MAX_SPAN = 200;
const spanOf = (c, a) => Math.min(MAX_SPAN, Math.max(1, Number.parseInt(c.getAttribute?.(a) ?? '1', 10) || 1));
function grid(rows) {
  const below = [];
  return rows.map((tr) => {
    const out = [];
    const carried = () => { while (below[out.length]?.left > 0) { const b = below[out.length]; b.left -= 1; out.push({ cell: b.cell, again: b.again }); } };
    for (const cell of kids(tr).filter((c) => ['td', 'th'].includes(name(c)))) {
      carried();
      for (let k = 0; k < spanOf(cell, 'colspan'); k += 1) {
        if (spanOf(cell, 'rowspan') > 1) below[out.length] = { cell, left: spanOf(cell, 'rowspan') - 1, again: k > 0 };
        out.push({ cell, again: k > 0 });
      }
    }
    carried();
    return out;
  });
}

const panelTitle = (macro) => {
  const p = kids(macro).find((k) => name(k) === 'parameter' && k.getAttribute?.('ac:name') === 'title');
  const t = p ? clean(textOf(p)) : '';
  return t && t.length <= 160 ? t : '';
};

const BLOCK = /^(?:p|ul|ol|dl|table|blockquote|div|h[1-6]|task-list|layout|layout-section|layout-cell|structured-macro|rich-text-body)$/;

function treeSegments(storageXhtml) {
  const doc = new DOMParser({ onError: () => {} }).parseFromString(`<root>${storageXhtml}</root>`, 'text/html');
  const segments = [];
  let heading = '';
  // The headings above the nearest one, nearest first: "After opening" over "Toujeo".
  const levels = [];
  // "Q: How long is Mounjaro good for outside the fridge?" over "A: 30 days.": a question on a
  // line of its own heads the lines under it. `asked` keeps the last one that speaks of storage,
  // for a shorter one after it ("What about Enbrel?").
  let asked = null;
  const above = () => [...(asked && asked !== heading ? [asked] : []), ...levels.filter((x) => x.text !== heading).map((x) => x.text).reverse()];
  const asks = (t) => ASKS.test(t) && t.length <= LEAD_LINE && (STORAGE.test(t) || asked !== null);
  // The question that still holds under heading `t`: its own, or the one before a short follow-up.
  const carried = (t) => (!ASKS.test(t) || t.length > LEAD_LINE ? null : STORAGE.test(t) ? t : FOLLOW_UP.test(t) ? asked : null);
  // A paragraph that is all bold ("**How long can these stay out of the fridge?**",
  // as Rovo writes them) is a heading too.
  const allBold = (p) => {
    const ks = Array.from(p.childNodes ?? []).filter((k) => !((k.nodeType === 3 || k.nodeType === 4) && !k.nodeValue.trim()));
    return ks.length > 0 && ks.every((k) => k.nodeType === 1 && ['strong', 'b'].includes(name(k)));
  };
  // parent: the text of the list item a nested list sits under ("Enbrel: up to 30
  // days" above a quoted label line that does not repeat the name).
  // "Room temperature limits:" over a list is a heading in all but its tag: the
  // same list under a heading was read, and under this line passed over (review 16).
  let lead = false;
  const leadsIn = (t) => /:\s*$/.test(t) && t.length <= LEAD_LINE && !findDurations(t).length && (STORAGE.test(t) || findForms(t).length > 0);
  const walk = (node, parent = '', nested = parent) => {
    for (const c of kids(node)) {
      const n = name(c);
      if (/^h[1-6]$/.test(n)) {
        heading = clean(textOf(c));
        lead = false;
        // "And Cosentyx?" as a heading after "How long can Taltz be left out of the fridge?" asks the same.
        asked = carried(heading);
        while (levels.length && levels.at(-1).n >= Number(n[1])) levels.pop();
        levels.push({ n: Number(n[1]), text: heading });
        // A heading can be the statement itself ("Humira pen: 14 days at room
        // temperature"): read it as a line too (review 8).
        if (findDurations(heading).length) segments.push(withNodes({ kind: 'text', text: heading, heading: '' }, [c]));
      } else if (n === 'structured-macro' && panelTitle(c)) {
        // An expand or panel titled "Humira" heads what is inside it, and nothing after it.
        const was = { heading, lead, asked, levels: [...levels] };
        heading = panelTitle(c);
        lead = false;
        asked = null;
        levels.push({ n: 7, text: heading });
        walk(c, parent, nested);
        ({ heading, lead, asked } = was);
        levels.splice(0, levels.length, ...was.levels);
      } else if (n === 'table') {
        table(c);
      } else if (n === 'p' || n === 'task-body' || (n === 'li' && !kids(c).some((k) => ['ul', 'ol', 'p'].includes(name(k))))) {
        const t = clean(textOf(c));
        // "**The limit is 28 days.**" under a question is its answer, not a heading of its own.
        const over = heading;
        const answer = n === 'p' && heading && allBold(c) && findDurations(t).some((d) => answersPlainly(t, d));
        if (answer && /[.!]\W*$/.test(t)) lead = false;
        else if (n === 'p' && t && t.length <= 160 && allBold(c)) { heading = t; if (ASKS.test(t)) asked = carried(t); }
        else if (n === 'p' && ASKS.test(t) && t.length <= LEAD_LINE && !STORAGE.test(t) && OTHER_QUESTION.test(t)) { heading = t; lead = true; asked = null; }
        else if (n === 'p' && leadsIn(t)) { heading = t; lead = true; asked = null; } else if (n === 'p' && asks(t)) { heading = t; lead = true; if (STORAGE.test(t)) asked = t; } else if (n === 'p' && lead && t.length > LEAD_LINE) { heading = levels.at(-1)?.text ?? ''; lead = false; asked = null; }
        if (t) segments.push(withNodes({ kind: 'text', text: t, heading: answer ? over : heading, above: above(), ...(parent ? { parent } : {}) }, [c]));
      } else if (n === 'li') {
        const own = kids(c).filter((k) => name(k) === 'p').map((k) => clean(textOf(k))).join(' ');
        walk(c, parent, own || parent);
      } else if (n === 'ul' || n === 'ol') {
        walk(c, nested);
      } else if ((n === 'blockquote' || n === 'div') && !kids(c).some((k) => BLOCK.test(name(k)))) {
        // A quote or box with its text straight inside, as an import or the REST API can write it.
        const t = clean(textOf(c));
        if (t) segments.push(withNodes({ kind: 'text', text: t, heading, above: above(), ...(parent ? { parent } : {}) }, [c]));
      } else {
        walk(c, parent, nested);
      }
    }
  };
  const table = (t) => {
    const rows = [];
    const collect = (n) => kids(n).forEach((c) => (name(c) === 'tr' ? rows.push(c) : name(c) !== 'table' && collect(c)));
    collect(t);
    let header = null;
    // A chart that names the medicine on a row of its own and lists the forms
    // under it ("NPH Humulin" then "-Vial | 42 Days", "-Pen | 14 Days"): each
    // form row is about the medicine above it (a diabetes educator's insulin
    // chart, 2026-12-08). The group ends at the next row that is not a form row.
    let group = null;
    let headerAbove = false;
    for (const placed of grid(rows)) {
      const cells = placed.map((x) => x.cell);
      const isHeader = cells.length && cells.every((c) => name(c) === 'th');
      // A cell across several columns heads each of them; as a value it is said once.
      const repeat = (i) => placed[i].again && !isHeader;
      const own = cells.map((c, i) => (repeat(i) ? '' : clean(textOf(c))));
      // "Room temperature" across "Pen | Vial": both header rows name the column.
      const two = isHeader && headerAbove && header && new Set(header).size > 1;
      const texts = two ? own.map((t, i) => (header[i] && header[i] !== t ? `${header[i]} ${t}`.trim() : t)) : own;
      headerAbove = isHeader;
      // "Storage | Refrigerate at 36-46°F" as the first of two-column rows is a fact, not a header (review 29).
      if (!isHeader && !header && cells.length === 2 && /^\s*(?:refrigerat\w*|keep|store)\b|°/i.test(texts[1] ?? '')) header = [];
      if (isHeader || (!header && !texts.some((x) => findDurations(x).length))) {
        header = texts;
        group = null;
        continue;
      }
      const numbered = texts.some((x) => findDurations(x).length);
      const named = (texts[0] ?? '').match(/^(.+?)\s+[-–•]\s*\S/);
      if (!numbered && texts[0] && texts.slice(1).every((x) => !x)) group = texts[0];
      // "Novolin Regular -Vial | 42 Days", then "-Flex Pen | 28 Days".
      else if (named && !FORM_ROW.test(texts[0])) group = named[1];
      else if (!FORM_ROW.test(texts[0] ?? '')) group = null;
      // "Levemir | Days after opening" over "Vial | 42": the corner cell names the medicine.
      const parent = numbered && group && FORM_ROW.test(texts[0] ?? '') ? group : header?.[0] || null;
      // A column headed "The label says" quotes the label (Perse's own chart
      // writes one); its numbers are the label's, not the page's, so the row is
      // checked once, from its own cells.
      const keep = (i) => !QUOTE_COLUMN.test(header?.[i] ?? '') && !repeat(i);
      // A bare number under a column that names the unit ("Days at room
      // temperature | 14") is that many days (review 8).
      const unitOf = (h) => { const u = String(h ?? '').match(/\b(days?|weeks?|months?|hours?)\b/gi); return u && new Set(u.map((x) => x.toLowerCase().replace(/s$/, ''))).size === 1 ? `${u[0].toLowerCase().replace(/s$/, '')}s` : null; };
      const withUnit = (x, i) => (i > 0 && /^\d{1,3}$/.test(x) && (unitOf(header?.[i]) ?? unitOf(texts[0])) ? `${x} ${unitOf(header?.[i]) ?? unitOf(texts[0])}` : x);
      // A cell that gives its own temperature ("28 days (≤77° F [25° C])") is not
      // under its heading's ("Days Good at Room Temp (≤86° F[30°C])"): chart
      // audit 2026-12-10, five false "too warm" findings on one insulin guide.
      const head = (i) => (TEMP_IN.test(texts[i]) ? header[i].replace(TEMP_GROUP, ' ').replace(/\s{2,}/g, ' ').trim() : header[i]);
      const parts = texts.map((x, i) => (header?.[i] && i > 0 ? `${head(i)}: ${withUnit(x, i)}` : x)).filter((x, i) => x && keep(i));
      if (parts.length) segments.push(withNodes({ kind: 'row', text: parts.join(' | '), heading, ...(parent ? { parent } : {}) }, cells.filter((_, i) => keep(i))));
    }
  };
  walk(doc.documentElement);
  return segments;
}

// "You can place the exposure into one of two groups: up to 14 days, or more than 14 days"
// in an article titled "... a Prolia prefilled syringe left out of the refrigerator": no storage
// word and no medicine in the line, so it was passed over, and the article said 14 and 30 once the
// other numbers were fixed (live JSM run, 2026-12-15). On a page whose title names one medicine and
// storage, such a limit is a claim marked `quiet`: a page check keeps it only when an older label
// version gave exactly that number, which an unrelated "more than 14 days" rarely does.
const NAME_LINE_REACH = 6;
const NAME_LINE_REST = /[®™:*•\-–—.]|\b(?:pens?|vials?|syringes?|cartridges?|auto-?injectors?|injections?|prefilled|pre-filled|storage)\b/gi;
const LIMIT_WORDS = /\b(?:up to|(?:no )?(?:more|longer|less) than|over|beyond|past|at most|under|exceed(?:s|ed|ing)?)\s+$/i;

// "Humira. You have 14 days.": a limit only when the page, above it, speaks of the medicine out of
// the fridge (a travel leaflet, review 26); "you have 30 days to return the order" never is.
const OUT_OF_FRIDGE = /\bout of the (?:fridge|refrigerator)\b|\bunrefrigerated\b|\bat room temp/i;
const YOU_HAVE = /^(?:[\w®' -]{2,40}[.:]\s*)?You have (?:up to |only )?\S+ (?:days?|weeks?|months?)(?:[.,;]|$)/i;

/**
 * @param {{title:string, body:string}} page   body in storage format
 * @param {ReturnType<import('../products/catalog.js').buildCatalog>} catalog
 * @returns {{index:number, text:string, at:number, days:number, raw:string, product:{setId:string,name:string}|null, productFrom:string|null, heading:string}[]}
 */
export function findClaims(page, catalog) {
  const titleProducts = brandOverGeneric(findProducts(catalog, page.title ?? ''));
  const claims = [];
  // A table row counts when the row (with its column headers), the heading
  // above the table, or the page title says it is about storage; a dosing
  // table's "16 weeks" is not a storage limit.
  const titleSaysStorage = STORAGE.test(page.title ?? '');
  const oneMedicinePage = titleSaysStorage && titleProducts.length > 0 && Boolean(titleProducts[0].setId) && new Set(titleProducts.map((p) => p.setId)).size === 1;
  const segments = pageSegments(page.body);
  const pageSaysMedicine = titleProducts.length > 0 || saysMedicine(page.title) || segments.some((seg) => findProducts(catalog, seg.text).length > 0);
  // The one medicine the whole page names, when it names exactly one: Rovo's
  // articles name it in the opening lines and then say "the vial" (JSM run 6,
  // 2026-12-15: a title with no medicine left all 7 numbers unread).
  let onlyMedicine;
  const pageMedicine = () => {
    if (onlyMedicine !== undefined) return onlyMedicine;
    const all = segments.flatMap((seg, i) => [...findProducts(catalog, seg.text), ...findProducts(catalog, seg.heading)].map((p) => ({ p, i })));
    const keys = new Set(all.map(({ p }) => p.setId ?? `generic:${p.name}`));
    onlyMedicine = keys.size === 1 && !all[0].p.candidates ? { ...all[0].p, firstAt: all[0].i } : null;
    return onlyMedicine;
  };
  // "Humira" on a line of its own, then "Room temp: 30 days": the name heads the lines under it.
  const nameLine = (index) => {
    for (let i = index - 1; i >= Math.max(0, index - NAME_LINE_REACH); i -= 1) {
      const s = segments[i];
      if (s.kind === 'row' || s.heading !== segments[index].heading) return null;
      const ps = findProducts(catalog, s.text);
      if (ps.length) return ps.length === 1 && !s.text.replace(ps[0].text, '').replace(/\([a-z][a-z -]*\)/, '').replace(NAME_LINE_REST, '').trim() ? ps[0] : null;
      if (otherMedicines(s.text, catalog, null).length) return null;
    }
    return null;
  };
  // The last line before this one that opens on a medicine is about one Perse does not hold.
  const otherSince = (from, to) => {
    for (let i = to - 1; i > from; i -= 1) {
      if (findProducts(catalog, segments[i].text).length) return null;
      const o = otherMedicines(segments[i].text, catalog, pageMedicine()).find((x) => x.start <= 25);
      if (o) return o.name;
    }
    return null;
  };
  // A section ("<h2>Summary</h2><p>The information below is not in the PI.</p>...")
  // stays beyond the label for the rest of that heading.
  const beyondUnder = new Map();
  // The page's own label citations ("[Prescribing Information] ...; 2021"),
  // each with the products it names. One is used for a product only when it
  // is the page's only citation naming that product.
  const cites = segments.map((seg) => {
    const c = findCitation(seg.text);
    return c ? { ...c, setIds: [...new Set(findProducts(catalog, seg.text).map((p) => p.setId).filter(Boolean))] } : null;
  }).filter(Boolean);
  const citedFor = (setId) => {
    const xs = setId ? cites.filter((c) => c.setIds.includes(setId)) : [];
    return xs.length === 1 ? { raw: xs[0].raw, from: xs[0].from, to: xs[0].to, said: xs[0].said } : null;
  };
  const youHave = (i) => YOU_HAVE.test(segments[i].text) && (OUT_OF_FRIDGE.test(page.title ?? '') || segments.slice(0, i).some((x) => OUT_OF_FRIDGE.test(`${x.heading ?? ''} ${x.text}`)));
  segments.forEach((seg, index) => {
    const said = beyondQuote(seg.text) ?? beyondQuote(seg.heading);
    if (said && !beyondUnder.has(seg.heading ?? '')) beyondUnder.set(seg.heading ?? '', said);
    const beyond = said ?? beyondUnder.get(seg.heading ?? '') ?? null;
    // A short line naming a known medicine under a heading (or page title) about
    // storage is a storage line, as a table row is: "Prolia (denosumab): up to
    // 14 days." under "How long can my medicine stay out of the fridge?" (P10
    // dry run, 2026-12-05: a list like Rovo's drafts lost two of six numbers).
    const shortUnderStorage = () => seg.text.length <= SHORT_LINE && !DOSE_LINE.test(BARE_ANSWER.test(seg.text) ? seg.text.split(/[.!?](?=\s)/).slice(0, 2).join('.').slice(0, 40) : seg.text)
      && !(BARE_ANSWER.test(seg.text) && NOT_KEEPING.test(seg.heading || (page.title ?? '')))
      && (seg.heading ? STORAGE.test(seg.heading) : titleSaysStorage)
      && (findProducts(catalog, seg.text).length > 0 || otherMedicines(seg.text, catalog).length > 0 || (seg.heading && ASKS.test(seg.heading) && !OFFICE.test(seg.heading) && BARE_ANSWER.test(seg.text) && [seg.heading, ...(seg.above ?? []), page.title ?? ''].some((t) => findProducts(catalog, t).length > 0))
        || (!seg.heading && titleProducts.length > 0 && BARE_ANSWER.test(seg.text))
        || (/:\s*$/.test(seg.heading ?? '') && BARE_ANSWER.test(seg.text) && [seg.heading, ...(seg.above ?? [])].some((t) => findProducts(catalog, t).length > 0)));
    const asked = () => {
      const t = seg.heading && !ANSWER_HEADING.test(seg.heading) ? seg.heading : page.title ?? '';
      if (seg.kind === 'row' || !STORAGE.test(t) || OFFICE.test(t) || LOGISTICS.test(t) || NOT_KEEPING.test(t) || findDurations(t).length) return null;
      const says = detectCondition(t);
      if (!ASKS.test(t) && says.temp !== 'rt' && says.use !== 'in_use') return null;
      if (![seg.text, t, ...(seg.above ?? []), page.title ?? ''].some((x) => findProducts(catalog, x).length > 0)) return null;
      return findDurations(seg.text).some((d) => answersPlainly(seg.text, d)) ? t : null;
    };
    // "SoloStar pen: 42 days" under "Toujeo", on a page titled "How long insulin
    // lasts after opening": the storage words stand further up than the nearest
    // heading. Read only when those words say which condition (in use, room
    // temperature); they then go with the line (review 15).
    const under = () => {
      const listed = NAME_AND_NUMBER.test(seg.text) && findProducts(catalog, seg.text).length > 0;
      const read = Boolean(seg.heading) && (findForms(seg.text).length > 0 || BARE_ANSWER.test(seg.text));
      if (seg.kind === 'row' || (!read && !listed) || STORAGE.test(seg.heading ?? '') || seg.text.length > SHORT_LINE || DOSE_LINE.test(seg.text)) return null;
      if (!findProducts(catalog, seg.text).length && !findProducts(catalog, seg.heading).length) return null;
      // "They are all the same out of the fridge:" over "Humira: 14 days", "Idacio: 14 days": the sentence that leads the list in (set 4).
      const lead = () => { let i = index - 1; while (i >= 0 && segments[i].kind !== 'row' && segments[i].heading === seg.heading && findProducts(catalog, segments[i].text).length && findDurations(segments[i].text).length && segments[i].text.length <= SHORT_LINE) i--; const p = segments[i]; return p && p.kind !== 'row' && p.heading === seg.heading && !findProducts(catalog, p.text).length && !findDurations(p.text).length ? [p.text] : []; };
      return [...(listed ? lead() : []), ...(read ? [...(seg.above ?? []), page.title ?? ''] : [])].find((t) => {
        const c = STORAGE.test(t) && !findDurations(t).length && !LOGISTICS.test(t) ? detectCondition(t) : {};
        // "Storage" over "Aimovig" over "14 days": a bare answer under a plain storage heading.
        if (/^\W*(?:how to store|(?:\w+ )?(?:storage|storing))(?: (?:times?|limits?|information|guide|instructions?|of [\w ]{3,30}))?\W*$/i.test(t) && BARE_ANSWER.test(seg.text) && !NOT_KEEPING.test(t)) return true;
        return c.use === 'in_use' || c.use === 'unopened' || c.temp === 'rt' || c.temp === 'fridge';
      }) ?? null;
    };
    // "Repatha: 30 days at 20-25 C in the carton": a room's temperature says storage as well as the words do.
    const stores = STORAGE.test(seg.text) || (findDurations(seg.text).length > 0 && findCeilings(seg.text).some((x) => x.c <= 35));
    const answered = stores || shortUnderStorage() ? null : asked();
    const context = stores || shortUnderStorage() ? null : answered ? (answered === seg.heading ? null : answered) : under();
    const quiet = seg.kind !== 'row' && !stores && !context && !answered && !shortUnderStorage() && !usedAndLeft(seg.text) && !youHave(index);
    if (seg.kind === 'row' ? !(stores || STORAGE.test(seg.heading ?? '') || titleSaysStorage) : quiet && !oneMedicinePage) return;
    // "Syringes can be out for 7 days, same as Ajovy": the number is not Ajovy's (unseen pages, set 3).
    const found = notAnotherBrands(findProducts(catalog, seg.text), seg.text).filter((p) => !/\S.*\bsame as (?:for |with |the )?$/i.test(seg.text.slice(Math.max(0, p.start - 60), p.start)) || OWN_NUMBER.test(seg.text.slice(p.end)));
    const products = seg.kind === 'row' ? sameDrugOnce(found, seg.text) : brandInBrackets(found, seg.text);
    const headingProducts = brandOverGeneric(findProducts(catalog, seg.heading));
    const parentProducts = seg.parent ? findProducts(catalog, seg.parent) : [];
    // Only a line that names no medicine of its own (products, heading) can lean on the title.
    if (quiet && (products.length || headingProducts.length || aboutMoney(seg))) return;
    const sum = seg.kind === 'row' ? null : usedAndLeft(seg.text);
    for (const d of sum ? [sum, ...findDurations(seg.text).filter((x) => !sum.parts.includes(x.start))] : findDurations(seg.text)) {
      if (quiet && !LIMIT_WORDS.test(seg.text.slice(0, d.start))) continue;
      if (answered && !answersPlainly(seg.text, d)) continue;
      const clause = clauseAround(seg.text, d.start, d.start + d.raw.length);
      // A long table cell is prose (a Medication Guide laid out as a table), not a chart row.
      // A cell written as a sentence ("Customer reported her Prolia was out for 40 days") is read as one.
      const cellOf = () => { const a = seg.text.lastIndexOf(' | ', d.start); const b = seg.text.indexOf(' | ', d.end); return seg.text.slice(a < 0 ? 0 : a + 3, b < 0 ? undefined : b); };
      const prose = seg.kind === 'text' || seg.text.length > PROSE_CELL || cellOf().split(/\s+/).length >= SENTENCE_CELL_WORDS;
      if (prose && LOGISTICS.test(clause.text) && !STORAGE.test(clause.text)) continue;
      if (prose && DOSING.test(clause.text) && !STORAGE.test(clause.text)) continue;
      if (prose && keepsSomethingElse(clause, d, products)) continue;
      // "returned within 14 days", "savings card expires", "keep a headache diary for 3 months":
      // "unopened", "expires" and "keep" do not make these storage limits (review 16).
      if (prose && OFFICE.test(clause.text) && !keptHere(clause.text)) continue;
      if (prose && SERVICE.test(clause.text) && !OUT_OR_OPEN.test(clause.text)) continue;
      if (prose && supplyNotLimit(clause, d)) continue;
      if (prose && OUR_SERVICE.test(clause.text) && !keptHere(clause.text) && !products.some((p) => p.start >= clause.from && p.start < clause.from + clause.text.length)) continue;
      if (prose && NOT_MEDICINE.test(clause.text) && !/\b(?:first|1st) use\b|\bopened\b|room temp|fridge|refrigerat/i.test(clause.text) && !saysMedicine(clause.text) && !products.some((p) => p.start >= clause.from && p.start < clause.from + clause.text.length)) continue;
      if (prose && aboutAThing(clause, d, products)) continue;
      if (prose && keepsAThing(clause, d, products)) continue;
      if (prose && staffDoes(clause, d)) continue;
      // Time already passed, time left, an old label's number, a question: no limit, so no verdict and no fix.
      const soft = d.parts ? 'sum' : prose ? setsNoLimit(seg.text, d) : abroad(seg.text, d) ? 'none' : null;
      if (soft === 'none') continue;
      if (d.days < 1 && !/\b(?:up to|no (?:more|longer) than)\s*$/i.test(seg.text.slice(0, d.start)) && WARMUP.test(clause.text) && !/\bstor(?:e|ed|age|ing)\b|\bkept\b/i.test(clause.text)) continue;
      // The product named nearest before the number in its segment, then the
      // heading above it, then the page title. Two different products named
      // before the number in a plain sentence: leave it to a person.
      // The product named in the number's own sentence wins over one named earlier in the paragraph.
      const before0 = products.filter((p) => p.start < d.start);
      const inSentence = before0.filter((p) => p.start >= clause.from);
      // "After first use (up to 56 days): Ozempic pen should be stored ...":
      // one product named after the number in its own sentence beats one
      // named in an earlier sentence (open tests, T3; found live on MCP).
      // "... a Lantus pen ... and a 56 day timer for Toujeo": Toujeo belongs to the later number's own "for".
      const laterFor = (p) => seg.kind !== 'row' && findDurations(seg.text).some((x) => x.start > d.start && x.end <= p.start && FOR_NAME.test(seg.text.slice(x.end, p.start)));
      const after = products.filter((p) => p.start > d.start && p.start < clause.from + clause.text.length && !laterFor(p));
      const ownKeys = new Set(inSentence.map((p) => p.setId ?? `generic:${p.name}`));
      const afterKeys = new Set(after.map((p) => p.setId ?? `generic:${p.name}`));
      // "30 days for Enbrel syringes and 14 days for Humira pens": the number comes first, and the
      // medicine right behind its own "for" is the one it speaks of (review 29: read one medicine off).
      // "Patients who switch from Humira to Enbrel ask: an Enbrel syringe keeps 30 days": the medicine behind the colon.
      const colon = seg.kind === 'row' ? -1 : seg.text.lastIndexOf(': ', d.start);
      const behind = colon < clause.from ? [] : inSentence.filter((p) => p.start > colon);
      const forNext = seg.kind === 'row' ? [] : after.filter((p) => FOR_NAME.test(seg.text.slice(d.end, p.start)));
      // "Lantus 28 days, Toujeo 56 days": a product named between the previous
      // number of the clause and this one is this number's (review 8).
      const prevNumber = findDurations(seg.text).filter((x) => x.end <= d.start && x.start >= clause.from).at(-1);
      const sinceLast = prevNumber ? inSentence.filter((p) => p.start >= prevNumber.end) : [];
      // "Trulicity is one pen, one dose; if left out, it is good for two weeks": the medicine of this
      // sentence, not the ones the paragraph named before it (review 26).
      const starts = Math.max(...['. ', '! ', '? '].map((x) => seg.text.lastIndexOf(x, d.start)));
      const sameSentence = before0.filter((p) => p.start > starts);
      const listKeys = new Set(sinceLast.map((p) => p.setId ?? `generic:${p.name}`));
      const before = forNext.length ? [] : listKeys.size === 1 ? sinceLast : behind.length ? behind : ownKeys.size ? inSentence : afterKeys.size === 1 ? [] : sameSentence.length ? sameSentence : before0;
      let product = null, from = null, named = null, other = null;
      // "Discard: | Victoza: after 30 days | Ozempic: after 56 days": a chart with the
      // medicines as column headers puts each one in its number's own cell
      // (sweep 2026-12-09: a clinic's GLP-1 chart; every number was read against all three).
      const cellFrom = seg.text.lastIndexOf(' | ', d.start), cellTo = seg.text.indexOf(' | ', d.start);
      const inCell = seg.kind === 'row' ? products.filter((p) => p.start > cellFrom && (cellTo < 0 || p.start < cellTo)) : [];
      // A column headed by a medicine Perse does not hold: "Shingrix: 30 days".
      // A notes cell about dosing: "Once every 2 weeks".
      const cell = seg.text.slice(cellFrom < 0 ? 0 : cellFrom + 3, cellTo < 0 ? undefined : cellTo);
      if (seg.kind === 'row' && cellFrom >= 0 && /\b(?:every|once|twice|weekly|monthly|dos(?:e|es|ing))\b/i.test(cell) && !STORAGE.test(cell)) continue;
      // "Last reviewed: 90 days ago", "Refill interval (days): 28": another column's number (review 28).
      if (seg.kind === 'row' && cellFrom >= 0 && ((cell.includes(': ') && OTHER_COLUMN.test(cell.split(': ')[0]) && !STORAGE.test(cell.split(': ')[0])) || /^\s*ago\b/i.test(seg.text.slice(d.end)))) continue;
      if (seg.kind === 'row' && cellFrom >= 0 && cell.includes(': ') && TIME_OUT.test(cell.split(': ')[0]) && !/\b(?:max\w*|allowed|limit|permitted|up to)\b/i.test(cell) && LOG_COLUMN.test(seg.text)) continue;
      const cellOther = seg.kind === 'row' && !inCell.length && products.length ? otherMedicines(seg.text.slice(Math.max(0, cellFrom), d.start), catalog).find((o) => /^[A-Z]/.test(o.name) && !ANY_KIND.test(o.name))?.name : null;
      const ownCell = new Set(inCell.map((p) => p.setId ?? `generic:${p.name}`)).size === 1;
      if (cellOther) other = cellOther;
      else if (products.length) {
        // A table row is about one product; a sentence is about the product named before the number.
        const pool = seg.kind === 'row' ? (ownCell ? inCell : products) : before.length ? before : forNext.length ? forNext : after;
        const distinct = [...new Map(pool.map((p) => [p.setId ?? `generic:${p.name}`, p])).values()];
        if (distinct.length === 1) {
          product = seg.kind === 'row' ? pool[0] : before.length ? before.at(-1) : pool[0];
          from = seg.kind === 'row' ? 'row' : 'sentence';
        } else if (distinct.length > 1) {
          // "Lantus and Toujeo pens: 28 days": one number for several products.
          named = distinct.filter((p) => p.setId).map((p) => ({ setId: p.setId, name: p.name }));
        }
      } else if (seg.kind === 'row' && rowNamesOtherThing(seg.text)) {
        // "Advair | 30 days": the row names a medicine Perse does not hold.
        const [first] = seg.text.split(' | ');
        // A name alone under a "Medicine" heading is a medicine, known or not (review 28).
        other = otherMedicines(first, catalog)[0]?.name ?? (/\b(?:medicine|medication|drug|product|brand)s?\b/i.test(seg.parent ?? '') ? first.match(/^\s*([A-Z][A-Za-z-]{3,})[®™]?\s*$/)?.[1] : null) ?? null;
      } else {
        const key = (p) => p.setId ?? `generic:${p.name}`;
        const pp = new Set(parentProducts.map(key));
        const h = new Set(headingProducts.map(key));
        // "Taltz" over "Storage" over the line: the nearest heading above that names a medicine.
        const overs = [seg.heading ?? '', ...(seg.above ?? [])];
        const over = overs.map((x) => ({ known: findProducts(catalog, x), other: otherMedicines(x, catalog, titleProducts[0] ?? null)[0]?.name })).find((x) => x.known.length || x.other);
        const up = h.size === 0 && over?.known.length && new Set(over.known.map(key)).size === 1 ? over.known[0] : null;
        const t = new Set(titleProducts.map(key));
        if (h.size === 0 && pp.size === 0 && over && !over.known.length) other = over.other;
        else if (pp.size === 1) { product = parentProducts[0]; from = 'parent'; }
        else if (h.size === 1) { product = headingProducts[0]; from = 'heading'; }
        else if (up) { product = up; from = 'heading'; }
        else if (h.size === 0 && seg.kind !== 'row' && nameLine(index)) { product = nameLine(index); from = 'heading'; }
        else if (h.size === 0 && t.size === 1) { product = titleProducts[0]; from = 'title'; }
        else if (h.size === 0 && t.size === 0 && pp.size === 0 && seg.kind !== 'row' && pageMedicine()?.firstAt < index) {
          other = otherSince(pageMedicine().firstAt, index);
          if (!other) { product = pageMedicine(); from = 'page'; }
        }
        // "Denosumab (Prolia; Xgeva)" over "May be stored at RT ... 14 days": one number
        // for the products the heading names. Before, the number was dropped unread
        // (a health plan's 2020 chart, found 2026-12-09; Prolia's label is now 30 days).
        // "Both keep 28 days once opened" under the title "Lantus and Basaglar".
        // Only a line that speaks of storage itself: a bare "Up to 30 days." under
        // "Prolia or Xgeva?" does not say which (SL4).
        else if (h.size > 1 && pp.size === 0 && STORAGE.test(seg.text)) named = [...new Map(headingProducts.filter((p) => p.setId).map((p) => [p.setId, { setId: p.setId, name: p.name }])).values()];
        else if (h.size === 0 && t.size > 1 && pp.size === 0 && /\b(?:both|all (?:of )?(?:these|them|three|four)|each of (?:these|them)|either)\b/i.test(clause.text)) named = [...new Map(titleProducts.filter((p) => p.setId).map((p) => [p.setId, { setId: p.setId, name: p.name }])).values()];
      }
      // The number's own words name a medicine Perse does not hold.
      if (seg.kind !== 'row' && !named) {
        const elsewhere = ownerElsewhere(seg.text, d, clause, products, catalog, product);
        if (elsewhere) { product = null; from = null; other = elsewhere; }
      }
      if (!product && !other && !(named?.length > 1) && !(pageSaysMedicine || saysMedicine(seg.text) || saysMedicine(seg.heading))) continue;
      // The resolver reads the product name too (mixes, strengths), so give it the context.
      // "EXPIRATION OF INSULIN VIALS" above a table, then "...PENS" above the
      // next: the rows take the one form their heading names (a form the row
      // names itself is read first, so it still wins)
      // (sweep 2026-12-09: a health system's chart; without this a right vial
      // row was read against the pen's number and called patient risk).
      // "My Enbrel SureClick was on the porch." then "It can be at room temperature for ...": the
      // title, or the lines that name the page's one medicine, say which form "it" is.
      const formsNamed = () => (from === 'title' ? findForms(page.title) : from === 'page' && !findForms(seg.text).length ? segments.filter((x) => findProducts(catalog, x.text).length).flatMap((x) => findForms(x.text)) : []);
      const headingForms = seg.heading && findForms(seg.heading).length ? findForms(seg.heading) : seg.kind === 'row' ? [] : formsNamed();
      const formPrefix = new Set(headingForms.map((f) => f.kind)).size === 1 ? `${headingForms[0].text} | ` : '';
      const prefix = (product && from !== 'row' && from !== 'sentence' ? `${product.text} | ` : '') + (context ? `${context} | ` : '') + formPrefix;
      claims.push({
        index,
        text: prefix + seg.text,
        at: prefix.length + d.start,
        ...(apartOf(seg.text, catalog).length ? { apart: apartOf(seg.text, catalog).map(([a, b]) => [a + prefix.length, b + prefix.length]) } : {}),
        // Where the page's own words start: the excerpt shown to people skips the prefix.
        ...(prefix ? { own: prefix.length } : {}),
        days: d.days,
        raw: d.raw,
        product: product ? { setId: product.setId, name: product.name, ...(product.candidates ? { candidates: product.candidates } : {}) } : null,
        productFrom: from,
        ...(named?.length > 1 ? { named } : {}),
        ...(other ? { other } : {}),
        ...(citedFor(product?.setId) ? { cited: citedFor(product.setId) } : {}),
        heading: seg.heading,
        ...(quiet ? { quiet: true } : {}),
        ...(sharedWith(segments, index, d, product, catalog) ? { sharedWith: sharedWith(segments, index, d, product, catalog) } : {}),
        ...(soft ? { soft } : {}),
        ...(prose && !soft && elapsedBeside(seg.text, d) ? { besideElapsed: true } : {}),
        ...nearbyLimit(segments, index, seg, catalog),
        ...(beyond ? { statedBeyond: beyond } : {}),
      });
    }
  });
  return claims;
}

// "Tresiba: 8 weeks up to 86 F. Humalog stays good up to 95 F.": a sentence that
// names a medicine and gives no days is a statement of its own (limits.js reads
// it), so its temperature is not the day count's (unseen pages 2, 2026-12-17:
// Tresiba's right 8 weeks was called too warm from Lantus's 104 F).
export const SENTENCES = /[^.!?;]+(?:[.](?=\d)[^.!?;]*)*[.!?;]*/g;
// Not an instruction to warm it: "remove it from the refrigerator and equilibrate to
// ambient temperature [15°C to 30°C]" (Darzalex Faspro's own label).
const WARMING = /\b(?:equilibrat\w*|warm(?:s|ed|ing)? up|reach(?:es)? room temp\w*|remove\w*|take\w* out)\b/i;
export const standsApart = (s, catalog) => !findDurations(s).length && !WARMING.test(s) && findProducts(catalog, s).length > 0;
export function apartOf(text, catalog) {
  const out = [];
  for (const m of String(text).matchAll(SENTENCES)) if (standsApart(m[0], catalog)) out.push([m.index, m.index + m[0].length]);
  return out;
}

// "Prolia keeps 14 days, and so can Humira.", "... This also applies to Dupixent.": the number is also
// another medicine's, so a change that is right for the first makes the second wrong (review 33).
const ALSO = /\b(?:also|same|too|likewise|as well|both|similarly|equally|identical|applies|apply|goes for|holds for|true (?:of|for)|so (?:can|do|does|is|are|will))\b/i;
function sharedWith(segments, index, d, product, catalog) {
  const seg = segments[index];
  if (seg.kind === 'row' || !product?.setId) return null;
  const others = (text) => [...findProducts(catalog, text).filter((p) => (p.setId ? p.setId !== product.setId : !(p.candidates ?? []).some((c) => (c?.setId ?? c) === product.setId))).map((p) => ({ name: p.text ?? p.name, start: p.start })),
    ...otherMedicines(text, catalog).filter((o) => /^[A-Z]/.test(o.name) && !ANY_KIND.test(o.name)).map((o) => ({ name: o.name, start: text.indexOf(o.name) }))].sort((a, b) => a.start - b.start);
  const rest = seg.text.slice(d.end);
  const [own = ''] = /^[^.!?]*(?:\.\d[^.!?]*)*/.exec(rest) ?? [];
  const times = findDurations(own);
  const found = others(own);
  for (const [i, o] of found.entries()) if (!times.some((t) => t.start < (found[i + 1]?.start ?? own.length))) return o.name;
  const after = rest.slice(own.length).replace(/^[.!?\s]+/, '');
  const next = after ? after.split(/[.!?](?:\s|$)/)[0] : segments[index + 1]?.kind === 'text' && segments[index + 1].heading === seg.heading ? segments[index + 1].text.split(/[.!?](?:\s|$)/)[0] : '';
  return ALSO.test(next) && !findDurations(next).length ? others(next)[0]?.name ?? null : null;
}

// A temperature limit that stands beside the line instead of in it: in the
// heading above ("Out of the fridge, up to 86°F"), or in the lines right after
// it, up to the next line with a number of days or a medicine's name.
function nearbyLimit(segments, index, seg, catalog) {
  const ok = (t) => findCeilings(t).length > 0 && !['reconstituted', 'shipping', 'unopened'].includes(detectCondition(t).use);
  if (findCeilings(seg.text).length) return {};
  const said = [];
  const took = [];
  for (let i = index + 1; seg.kind !== 'row' && i < segments.length && i <= index + 3; i += 1) {
    const s = segments[i];
    if (s.kind === 'row' || s.heading !== seg.heading || findDurations(s.text).length || findProducts(catalog, s.text).length) break;
    if (ok(s.text)) { said.push(s.text); took.push(i); }
  }
  if (!said.length && seg.heading && ok(seg.heading)) said.push(seg.heading);
  return said.length ? { nearby: said.join(' ; '), ...(took.length ? { nearbyAt: took } : {}) } : {};
}

// "Bydureon (exenatide)": a brand Perse does not know, with its generic name in
// brackets. The generic belongs to that brand, not to the one brand Perse holds
// for it (Byetta), so it names no product Perse can check (sweep 2026-12-09:
// a pharmacy's chart had Bydureon's 28 days called wrong against Byetta's 30).
const BRAND_AFTER = /^(?:\s+[A-Z]{2,4})?\s*\(\s*([A-Z][A-Za-z0-9-]{2,})/;
const NOT_BRAND = /^(?:Generic|USP|OTC|IV|SC|SQ|IM|U-\d+)$/;
const BRAND_BEFORE = /\b([A-Z][A-Za-z0-9-]{2,}(?:[ -][A-Za-z0-9/-]+){0,2})\s*\(\s*$/;
function notAnotherBrands(products, text) {
  return products.filter((p) => {
    if (p.name !== p.name.toLowerCase()) return true; // a brand, not a generic name
    // A brand Perse knows before the brackets names the product itself.
    if (BRAND_BEFORE.test(text.slice(0, p.start))) return false;
    // "Exenatide LAR (Bydureon BCise)": a brand in brackets after the generic names
    // the product. A brand Perse knows is found by itself; one it does not know is
    // not the brand the generic is lent to (a public diabetes-medicines reference sheet, sweep 2026-12-09: Bydureon's
    // 28 days read against Byetta).
    const after = BRAND_AFTER.exec(text.slice(p.end));
    return !after || NOT_BRAND.test(after[1]);
  });
}

// "Semaglutide | Ozempic": a chart's generic and brand columns name one
// medicine. The generic name is dropped when a brand it covers is named too
// (sweep 2026-12-09: a pharmacist's GLP-1 chart lost 4 of its 13 numbers).
// Only across cells: "Prolia and other denosumab products" in one cell names more than Prolia.
function brandOverGeneric(products) {
  // "Ustekinumab biosimilar: handling for Starjemza" is about Starjemza.
  return products.filter((p) => p.setId || !products.some((b) => b.setId && (p.candidates ?? []).some((c) => (c?.setId ?? c) === b.setId)));
}

// "Semaglutide pens (Ozempic)": the brand in brackets right after the generic says which of
// its products (review 17). "Prolia and other denosumab products" names both.
function brandInBrackets(products, text) {
  return products.filter((p) => p.setId || !products.some((b) => b.setId && b.start > p.start && (p.candidates ?? []).some((c) => (c?.setId ?? c) === b.setId)
    && /^[\w\s-]{0,20}\(\s*$/.test(text.slice(p.start + String(p.text ?? '').length, b.start))));
}

function sameDrugOnce(products, text) {
  const cellOf = (p) => text.slice(0, p.start).split(' | ').length;
  return products.filter((p) => p.setId || !products.some((b) => b.setId && cellOf(b) !== cellOf(p) && (p.candidates ?? []).some((c) => (c?.setId ?? c) === b.setId)));
}

const FOR_NAME = /^\s*(?:(?:timers?|limits?|windows?|periods?|alerts?|reminders?|countdowns?|rules?)\s+(?=for\b))?(?:(?:(?:out of the (?:fridge|refrigerator)|at room temperature)\s+)?(?:for|with)\s+|\(\s*)(?:(?:for|the|your|an?|all|opened|unopened|any)\s+)*$/i;
// "Invoices are due in no more than 45 days", or a line under "Billing", on a page about one medicine:
// no storage time, so nothing is judged, changed or named there (our own pages after review 35).
const MONEY = /\b(?:invoices?|bills?|billing|billed|payments?|payable|pay|paid|refunds?|premiums?|deductibles?|appeals?|receipts?|statements?)\b/i;
const aboutMoney = (seg) => (MONEY.test(seg.text) || MONEY.test(seg.heading ?? '')) && !/\b(?:pens?|syringes?|vials?|cartridges?|inject\w*|discard|throw|refrigerat\w*|fridge|room temp\w*)\b/i.test(seg.text);
// What a line about sharps, returns, calls and reminders counts (review 29).
const SERVICE = /\bsharps\b|\b(?:accept|take)s? returns?\b|\breturns? of\b|\breturn(?:ed)?\b[^.;]{0,40}\bto\s+(?:the|a|our|your)\s+(?:store|pharmacy|shop|seller|warehouse)\b|\bif you (?:call|write|email)\b|\breminder\b[^.;]{0,20}\brepeats?\b|\b(?:answered|answer|reply|replies|respond)\b[^.;]{0,20}\b(?:within|in)\b/i;
const OUT_OR_OPEN = /\broom temp|refrigerat|\bfridge|°|(?:first|1st) use|\bin[- ]use\b|(?<!un)\bopened\b|\bout for\b|\bleft out\b/i;
const OTHER_COLUMN = /\b(?:refills?|re-?orders?|reviewed|updated|checked|audited|intervals?|frequency|schedule|lead time|deliver(?:y|ed)|turnaround|supply|warranty|returns?)\b/i;
const COLD = /\brefrigerat|\bfridge\b|(?<!server )\broom temp|\bunopened\b|\bunrefrigerated\b|\bcold chain\b/i;
const YEARS = /\b(?:\d+|one|two|three)\s+years?\b/i;
const TO_DO_BY = /\bto (?:return|pay|claim|reply|cancel|appeal|register|sign)\b/i; // "You have 30 days to return it."
// "Steps" under "Trulicity left out of the refrigerator" is about storage; "Steps" says nothing by itself (review 35).
const aboutStorage = (heading, ...others) => !NOT_KEEPING.test(heading) && (STORAGE.test(heading) || others.some((t) => STORAGE.test(t) && !NOT_KEEPING.test(t)));
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY_OF_YEAR = /\b(?:(jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})|(\d{1,2})\s+(jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]*)\b/gi;
/** The first two dates of a line and the days between them: two counts when a leap day may fall between. */
export function datesApart(text) {
  const found = [...text.matchAll(DAY_OF_YEAR)].slice(0, 2).map((m) => ({ raw: m[0], month: MONTHS.indexOf((m[1] ?? m[4]).slice(0, 3).toLowerCase()), day: Number(m[2] ?? m[3]) }));
  if (found.length < 2) return null;
  const [a, b] = found;
  const apart = (year) => { const n = (Date.UTC(year, b.month, b.day) - Date.UTC(year, a.month, a.day)) / 86400000; return n < 0 ? n + 365 : n; };
  return { raw: `${a.raw} to ${b.raw}`, days: [...new Set([apart(2026), apart(2028)])] };
}
export const UNREAD_MAX = 20;
/**
 * Lines about a known product that findClaims does not check, so the reader
 * learns what was skipped (review). `why`: 'words' (days, but no storage
 * words), 'temperature' (a temperature, but no number of days), or 'elapsed'
 * (days that set no limit: "has been out for 25 days").
 * @returns {{product:string, raw:string, why?:string}[]}
 */
export function unreadLines(page, catalog, limit = UNREAD_MAX, read = new Set(), passed = [], wasWrong = new Set()) {
  const out = [];
  // `passed`: limits the check found under a title that names the medicine, and did not judge.
  const passedAt = new Map(passed.map((c) => [c.index, c]));
  const title = findProducts(catalog, page.title ?? '');
  // `read`: the places of the lines a number was checked on; those are not "not checked".
  const all = pageSegments(page.body);
  // "Storage" over "Aimovig" over "14 days"; "Room temperature: yes" over "How long: 30 days".
  const beside = (seg) => [...(seg.above ?? []), ...(seg.text.length <= SHORT_LINE ? all.filter((x) => x !== seg && x.kind !== 'row' && x.heading && x.heading === seg.heading && x.text.length <= SHORT_LINE).map((x) => x.text) : [])];
  for (const [i, seg] of all.entries()) {
    if (read.has(i)) continue;
    const c = passedAt.get(i);
    if (c?.product) {
      out.push({ product: c.product.text ?? c.product.name, raw: c.raw, ...(wasWrong.has(c.days) ? { why: 'copy' } : {}) });
      if (out.length >= limit) break;
      continue;
    }
    const own = findProducts(catalog, seg.text)[0];
    const ds = findDurations(seg.text);
    const p = own ?? findProducts(catalog, seg.heading ?? '')[0] ?? (new Set(title.map((x) => x.setId ?? x.name)).size === 1 ? title[0] : null);
    const name = p && (p.text ?? p.name);
    // "More than 14 days: send a replacement" after the 14 above it was corrected: the old number is still
    // on the page, so it is named whatever else the line speaks of (review 35).
    const copy = p && seg.kind !== 'row' && !aboutMoney(seg) && ds.find((x) => wasWrong.has(x.days) && setsNoLimit(seg.text, x) !== 'none');
    if (copy) {
      out.push({ product: name, raw: copy.raw, why: 'copy' });
      if (out.length >= limit) break;
      continue;
    }
    // "A pen taken out on 1 March must be used by 31 March", worked out from the 30 days that were wrong above it.
    const dates = p && seg.kind !== 'row' && !ds.length && datesApart(seg.text);
    if (dates && dates.days.some((n) => wasWrong.has(n))) {
      out.push({ product: name, raw: dates.raw, why: 'dates' });
      if (out.length >= limit) break;
      continue;
    }
    const t = !ds.length && p && seg.kind !== 'row' && findCeilings(seg.text).reduce((a, b) => (!a || b.c > a.c ? b : a), null);
    if (t) out.push({ product: name, raw: temperatures(t.raw).at(-1)?.raw ?? t.raw, why: 'temperature' });
    else if (STORAGE.test(seg.text) || (seg.kind === 'row' && (STORAGE.test(seg.heading ?? '') || STORAGE.test(page.title ?? '')))) {
      const d = p && seg.kind !== 'row' && ds.find((x) => setsNoLimit(seg.text, x));
      if (d) out.push({ product: name, raw: d.raw, why: abroad(seg.text, d) ? 'abroad' : 'elapsed' });
    } else if (ds[0] && own) out.push({ product: name, raw: ds[0].raw });
    // A number under a heading about the storage of one medicine, in words Perse does not read (review 33).
    else if (ds[0] && p && seg.kind !== 'row' && !aboutMoney(seg) && !DOSE_LINE.test(seg.text) && ![DOSING, LOGISTICS, OFFICE, SERVICE, NOT_MEDICINE, TO_DO_BY].some((re) => re.test(seg.text))
      && aboutStorage(seg.heading ?? '', page.title ?? '', ...beside(seg))) {
      const d = ds.find((x) => setsNoLimit(seg.text, x) !== 'none');
      if (d) out.push({ product: name, raw: d.raw });
    }
    if (out.length >= limit) break;
  }
  // "Soliris can be kept at room temperature for 5 days": a medicine Perse does not know by name. Said
  // when the page gave nothing else, so it is never told "no storage numbers" (review 27).
  if (!out.length && !read.size) {
    for (const seg of pageSegments(page.body)) {
      const d = COLD.test(seg.text) && !NOT_MEDICINE.test(seg.text) && !findProducts(catalog, seg.text).length && (findDurations(seg.text).find((x) => !setsNoLimit(seg.text, x))?.raw ?? YEARS.exec(seg.text)?.[0]);
      if (d) out.push({ product: null, raw: d, why: 'nameless' });
      if (out.length >= limit) break;
    }
  }
  return out;
}

// Parts of a page Perse cannot read: a number in a picture, a PDF, a diagram or
// text pulled in from another page is never checked, so say so rather than
// "no numbers found" (round 8, F2 agent: pages are built for eyes).
const HIDDEN = [
  ['picture', /<ac:image\b|<img\b/gi],
  ['file', /<ac:structured-macro\b[^>]*ac:name="(?:view-?file|viewpdf|viewdoc|viewxls|viewppt|office-\w+|pdf-?\w*|multimedia|widget)"/gi],
  ['diagram', /<ac:structured-macro\b[^>]*ac:name="(?:drawio\w*|inc-drawio|gliffy|plantuml|mermaid\w*|lucidchart\w*|miro\w*)"/gi],
  ['code block', /<ac:structured-macro\b[^>]*ac:name="(?:code|noformat)"/gi],
  ['included part', /<ac:structured-macro\b[^>]*ac:name="(?:include|excerpt-include|jira|jiraissues|content-report-table|details-summary)"/gi],
];
/** How many parts of each kind the page holds that Perse does not read. */
export function hiddenParts(body) {
  const out = {};
  for (const [kind, re] of HIDDEN) {
    const n = (String(body ?? '').match(re) ?? []).length;
    if (n) out[kind] = n;
  }
  return out;
}
