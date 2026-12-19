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
import { setsNoLimit, usedAndLeft, elapsedBeside } from './elapsed.js';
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
const kids = (n) => Array.from(n.childNodes ?? []).filter((c) => c.nodeType === 1);
const name = (n) => (n.localName || n.nodeName || '').toLowerCase().replace(/^.*:/, '');

function textOf(node) {
  if (node.nodeType === 3 || node.nodeType === 4) return node.nodeValue;
  if (node.nodeType !== 1) return '';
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
const BARE_ANSWER = /^\s*(?:(?:A|Ans|Answer)\s*[:.)–-]\s*)?(?:(?:yes|no|yep|nope)[,.!]?\s+)?(?:(?:only|just)\s+)?(?:(?:for\s+)?up to|about|around|no (?:more|longer) than|at most|a maximum of)?\s*\d+(?:\.\d+)?\s*(?:days?|weeks?|months?|hours?)\b/i;
const DOSE_LINE = /\b\d+(?:\.\d+)?\s*(?:mg|mcg|micrograms?|milligrams?|units?|IU)\b|\b(?:weekly|daily|monthly|every|once|twice|times a)\b|\b(?:doses?|dosing|injections? per)\b/i;
const STORAGE = /\bstor(?:e|ed|age|ing)\b|refrigerat|fridge|room temp|\brm\.? temp\b|\bout \d+\s*(?:d|days?|wks?|weeks?|hrs?|hours?)\b|\b(?:at|to|up to|below|under|above|than)\s+\d{2,3}\s*(?:degrees?\s*)?[FC]\b|\bRT\b|discard|throw away|expir|use within|used within|in[- ]?use|unopened|opened|opening|open\b(?![- ]label)|first[- ]use|\bpunctur(?:e|ed|ing)\b|stable(?! (?:doses?|dosing|disease|regimen))|temperature|°|\bkeep\b(?! (?:all|your|track|taking|using|appointments|going))|\bkept\b|beyond[- ]use|BUD\b|\bambient\b|\bCRT\b|excursion|reconstitut|after (?:mixing|dilution)|\bafter (?:the |your )?first injection\b|\bstart(?:ed|ing)? (?:using|to use)\b|\btoss(?:ed)?\b|\bthrow\b[^.]{0,60}\baway\b|\bgood for\b|\b(?:pens?|vials?|syringes?|cartridges?) lasts?\b|\b(?:sat|sits?|sitting|left|been|stays?|stayed|staying) out\b|\b(?:was|were|is|are|be) out (?:for|of)\b|\bunrefrigerated\b|\b(?:of|after|since|upon) removal\b|\btime out\b(?! (?:after|in))|\breservoir\b|\bon (?:the|a|your) (?:kitchen )?(?:counter|nightstand|bedside table)\b/i;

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
// about logs, and the medicine is named only after the "and" (blind judge 13).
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
const OFFICE = /\b(?:return(?:ed|s)?\s+(?:it\s+|them\s+)?(?:within|for|policy)|refund(?:s|ed)?|savings? cards?|copay|co-pay|coupons?|vouchers?|authori[sz]ations?|approvals?|insur\w*|paperwork|parcels?|packages? (?:is|was|are|were|has)|shipments?|delay(?:s|ed)?|diar(?:y|ies)|journal|prescriptions?|enrol\w*|support program|on file|waiting list|order(?:s|ed)?|deliver(?:y|ies|ed)|courier|arrives?|contact us|call (?:us|you)|tell us|let us know|we(?:['’]ll| will| can)? replace|your (?:\w+ )?case\b|does not work|business days|free of charge|appointments?|next (?:injection|dose)|after the last (?:one|injection|dose)|injections? at least|between (?:two |your )?(?:injections|doses)|missed|moving up|side effects?|notice\w*|to work|feel better|symptoms?|fever|short supply|waiting)\b/i;
// Words that still make such a line a storage line: "after delivery, keep at room temperature for up to 14 days".
const KEPT_SOMEWHERE = /\broom temp|refrigerat|\bfridge|°|\bdiscard\w*|\bthrow\w*\b[^.]{0,40}\baway\b|\btoss|\b(?<!un)opened\b(?! it\b)|first use|\bin[- ]use\b|\b(?:left|been|stay|sat) out\b|\bstore[ds]?\b(?! (?:closed|hours|a copy|page|your details))|\bstorage\b/i;
// "Our team replies in 5 days", "We try three times in 10 days": what the writers do, unless they say what to keep.
const OUR_SERVICE = /^\W*(?:we|our (?:\w+ )?(?:team|nurses?|pharmacists?|staff|office))\b(?![^.;]*\b(?:tell|told|say|said|advise|recommend|keep|store|allow|suggest|use)\b)/i;
// "a 3-month supply of Taltz", "up to 90 days of Trulicity at a time".
const supplyNotLimit = (clause, d) => {
  const at = d.start - clause.from;
  // "Stored value cards expire after 30 days", "a 6 month dosing interval", "delayed up to 48 hours".
  if (/\b(?:value|gift|savings?|copay|co-pay|loyalty|discount) cards?\b/i.test(clause.text)) return true;
  if (/^\s*(?:dos(?:e|ing)|injection|treatment|refill|appointment)s?\b(?!\s+(?:may|can|must|should))/i.test(clause.text.slice(at + String(d.raw).length))) return true;
  // "I'm back in 9 days", "we are travelling for 3 weeks".
  if (/\b(?:I['’]m|I am|I['’]ll be|we['’]re|we are|we['’]ll be|they['’]re|they are)\b(?:(?!\b(?:kept|stored|good|stable)\b)[^.;]){0,40}\b(?:in|for)\s*(?:about\s+)?$/i.test(clause.text.slice(0, at))) return true;
  if (/\b(?:delay(?:ed|s)?|late)\s+(?:by\s+|for\s+|of\s+)?(?:up to\s+|about\s+|more than\s+)?$/i.test(clause.text.slice(0, at))) return true;
  return /^\s*of\s+(?:\w+\s+)?(?:support|coverage|cover|therapy|treatment|help|access)\b/i.test(clause.text.slice(at + String(d.raw).length))
    || /^\s*(?:supply|supplies|kits?|packs?|(?:worth\s+)?of\s+(?:your\s+)?[A-Z][a-z]+\b(?!\s+being))/.test(clause.text.slice(at + String(d.raw).length))
    // "inject it every 2 weeks", "30 days before that".
    || (/\bevery\s*$/i.test(clause.text.slice(0, at)) && /\b(?:inject\w*|one (?:pen|injection|syringe)|tak(?:e|es|en|ing)|took|giv(?:e|es|en)|dos(?:e|ed|ing)|administer\w*|used)\b/i.test(clause.text.slice(0, at)) && !/\b(?:discard|throw|replace|change|toss|new pen)\b/i.test(clause.text.slice(0, at)))
    || /^\s*(?:before that|ahead|in advance)\b/i.test(clause.text.slice(at + String(d.raw).length))
    // "Let us know within 2 days if your Taltz was left out": the time is for the call.
    || /\b(?:let us know|tell us|contact us|call us)\s+(?:within|in)\s*$/i.test(clause.text.slice(0, at));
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
  // A paragraph that is all bold ("**How long can these stay out of the fridge?**",
  // as Rovo writes them) is a heading too.
  const allBold = (p) => {
    const ks = Array.from(p.childNodes ?? []).filter((k) => !((k.nodeType === 3 || k.nodeType === 4) && !k.nodeValue.trim()));
    return ks.length > 0 && ks.every((k) => k.nodeType === 1 && ['strong', 'b'].includes(name(k)));
  };
  // parent: the text of the list item a nested list sits under ("Enbrel: up to 30
  // days" above a quoted label line that does not repeat the name).
  // "Room temperature limits:" over a list is a heading in all but its tag: the
  // same list under a heading was read, and under this line passed over (blind judge 16).
  let lead = false;
  const leadsIn = (t) => /:\s*$/.test(t) && t.length <= LEAD_LINE && !findDurations(t).length && (STORAGE.test(t) || findForms(t).length > 0);
  const walk = (node, parent = '', nested = parent) => {
    for (const c of kids(node)) {
      const n = name(c);
      if (/^h[1-6]$/.test(n)) {
        heading = clean(textOf(c));
        lead = false;
        asked = null;
        while (levels.length && levels.at(-1).n >= Number(n[1])) levels.pop();
        levels.push({ n: Number(n[1]), text: heading });
        // A heading can be the statement itself ("Humira pen: 14 days at room
        // temperature"): read it as a line too (round 8 blind judge).
        if (findDurations(heading).length) segments.push(withNodes({ kind: 'text', text: heading, heading: '' }, [c]));
      } else if (n === 'table') {
        table(c);
      } else if (n === 'p' || n === 'task-body' || (n === 'li' && !kids(c).some((k) => ['ul', 'ol', 'p'].includes(name(k))))) {
        const t = clean(textOf(c));
        if (n === 'p' && t && t.length <= 160 && allBold(c)) heading = t;
        else if (n === 'p' && leadsIn(t)) { heading = t; lead = true; asked = null; } else if (n === 'p' && asks(t)) { heading = t; lead = true; if (STORAGE.test(t)) asked = t; } else if (n === 'p' && lead && t.length > LEAD_LINE) { heading = levels.at(-1)?.text ?? ''; lead = false; asked = null; }
        if (t) segments.push(withNodes({ kind: 'text', text: t, heading, above: above(), ...(parent ? { parent } : {}) }, [c]));
      } else if (n === 'li') {
        const own = kids(c).filter((k) => name(k) === 'p').map((k) => clean(textOf(k))).join(' ');
        walk(c, parent, own || parent);
      } else if (n === 'ul' || n === 'ol') {
        walk(c, nested);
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
    for (const tr of rows) {
      const cells = kids(tr).filter((c) => ['td', 'th'].includes(name(c)));
      const texts = cells.map((c) => clean(textOf(c)));
      const isHeader = cells.length && cells.every((c) => name(c) === 'th');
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
      const keep = (i) => !QUOTE_COLUMN.test(header?.[i] ?? '');
      // A bare number under a column that names the unit ("Days at room
      // temperature | 14") is that many days (round 8 blind judge).
      const unitOf = (h) => { const u = String(h ?? '').match(/\b(days?|weeks?|months?)\b/gi); return u && new Set(u.map((x) => x.toLowerCase().replace(/s$/, ''))).size === 1 ? `${u[0].toLowerCase().replace(/s$/, '')}s` : null; };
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
const LIMIT_WORDS = /\b(?:up to|(?:no )?(?:more|longer|less) than|over|beyond|past|at most|under|exceed(?:s|ed|ing)?)\s+$/i;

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
  segments.forEach((seg, index) => {
    const said = beyondQuote(seg.text) ?? beyondQuote(seg.heading);
    if (said && !beyondUnder.has(seg.heading ?? '')) beyondUnder.set(seg.heading ?? '', said);
    const beyond = said ?? beyondUnder.get(seg.heading ?? '') ?? null;
    // A short line naming a known medicine under a heading (or page title) about
    // storage is a storage line, as a table row is: "Prolia (denosumab): up to
    // 14 days." under "How long can my medicine stay out of the fridge?" (P10
    // dry run, 2026-12-05: a list like Rovo's drafts lost two of six numbers).
    const shortUnderStorage = () => seg.text.length <= SHORT_LINE && !DOSE_LINE.test(BARE_ANSWER.test(seg.text) ? seg.text.split(/[.!?](?=\s)/).slice(0, 2).join('.').slice(0, 40) : seg.text)
      && (seg.heading ? STORAGE.test(seg.heading) : titleSaysStorage)
      && (findProducts(catalog, seg.text).length > 0 || otherMedicines(seg.text, catalog).length > 0 || (seg.heading && ASKS.test(seg.heading) && !OFFICE.test(seg.heading) && BARE_ANSWER.test(seg.text) && [seg.heading, ...(seg.above ?? []), page.title ?? ''].some((t) => findProducts(catalog, t).length > 0))
        || (!seg.heading && titleProducts.length > 0 && BARE_ANSWER.test(seg.text))
        || (/:\s*$/.test(seg.heading ?? '') && BARE_ANSWER.test(seg.text) && [seg.heading, ...(seg.above ?? [])].some((t) => findProducts(catalog, t).length > 0)));
    // "SoloStar pen: 42 days" under "Toujeo", on a page titled "How long insulin
    // lasts after opening": the storage words stand further up than the nearest
    // heading. Read only when those words say which condition (in use, room
    // temperature); they then go with the line (blind judge 15).
    const under = () => {
      if (seg.kind === 'row' || !seg.heading || STORAGE.test(seg.heading) || seg.text.length > SHORT_LINE || DOSE_LINE.test(seg.text)) return null;
      if (!(findForms(seg.text).length || BARE_ANSWER.test(seg.text))) return null;
      if (!findProducts(catalog, seg.text).length && !findProducts(catalog, seg.heading).length) return null;
      return [...(seg.above ?? []), page.title ?? ''].find((t) => {
        const c = STORAGE.test(t) && !findDurations(t).length && !LOGISTICS.test(t) ? detectCondition(t) : {};
        return c.use === 'in_use' || c.use === 'unopened' || c.temp === 'rt' || c.temp === 'fridge';
      }) ?? null;
    };
    const context = STORAGE.test(seg.text) || shortUnderStorage() ? null : under();
    const quiet = seg.kind !== 'row' && !STORAGE.test(seg.text) && !context && !shortUnderStorage() && !usedAndLeft(seg.text);
    if (seg.kind === 'row' ? !(STORAGE.test(seg.text) || STORAGE.test(seg.heading ?? '') || titleSaysStorage) : quiet && !oneMedicinePage) return;
    const found = notAnotherBrands(findProducts(catalog, seg.text), seg.text);
    const products = seg.kind === 'row' ? sameDrugOnce(found, seg.text) : brandInBrackets(found, seg.text);
    const headingProducts = brandOverGeneric(findProducts(catalog, seg.heading));
    const parentProducts = seg.parent ? findProducts(catalog, seg.parent) : [];
    // Only a line that names no medicine of its own (products, heading) can lean on the title.
    if (quiet && (products.length || headingProducts.length)) return;
    const sum = seg.kind === 'row' ? null : usedAndLeft(seg.text);
    for (const d of sum ? [sum, ...findDurations(seg.text).filter((x) => !sum.parts.includes(x.start))] : findDurations(seg.text)) {
      if (quiet && !LIMIT_WORDS.test(seg.text.slice(0, d.start))) continue;
      const clause = clauseAround(seg.text, d.start, d.start + d.raw.length);
      // A long table cell is prose (a Medication Guide laid out as a table), not a chart row.
      // A cell written as a sentence ("Customer reported her Prolia was out for 40 days") is read as one.
      const cellOf = () => { const a = seg.text.lastIndexOf(' | ', d.start); const b = seg.text.indexOf(' | ', d.end); return seg.text.slice(a < 0 ? 0 : a + 3, b < 0 ? undefined : b); };
      const prose = seg.kind === 'text' || seg.text.length > PROSE_CELL || cellOf().split(/\s+/).length >= SENTENCE_CELL_WORDS;
      if (prose && LOGISTICS.test(clause.text) && !STORAGE.test(clause.text)) continue;
      if (prose && DOSING.test(clause.text) && !STORAGE.test(clause.text)) continue;
      // "returned within 14 days", "savings card expires", "keep a headache diary for 3 months":
      // "unopened", "expires" and "keep" do not make these storage limits (blind judge 16).
      if (prose && OFFICE.test(clause.text) && !KEPT_SOMEWHERE.test(clause.text)) continue;
      if (prose && supplyNotLimit(clause, d)) continue;
      if (prose && OUR_SERVICE.test(clause.text) && !KEPT_SOMEWHERE.test(clause.text) && !products.some((p) => p.start >= clause.from && p.start < clause.from + clause.text.length)) continue;
      if (prose && NOT_MEDICINE.test(clause.text) && !/\bfirst use\b|\bopened\b|room temp|fridge|refrigerat/i.test(clause.text) && !saysMedicine(clause.text) && !products.some((p) => p.start >= clause.from && p.start < clause.from + clause.text.length)) continue;
      if (prose && aboutAThing(clause, d, products)) continue;
      // Time already passed, time left, an old label's number, a question: no limit, so no verdict and no fix.
      const soft = d.parts ? 'sum' : prose ? setsNoLimit(seg.text, d) : null;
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
      const after = products.filter((p) => p.start > d.start && p.start < clause.from + clause.text.length);
      const ownKeys = new Set(inSentence.map((p) => p.setId ?? `generic:${p.name}`));
      const afterKeys = new Set(after.map((p) => p.setId ?? `generic:${p.name}`));
      // "Lantus 28 days, Toujeo 56 days": a product named between the previous
      // number of the clause and this one is this number's (round 8 blind judge).
      const prevNumber = findDurations(seg.text).filter((x) => x.end <= d.start && x.start >= clause.from).at(-1);
      const sinceLast = prevNumber ? inSentence.filter((p) => p.start >= prevNumber.end) : [];
      const listKeys = new Set(sinceLast.map((p) => p.setId ?? `generic:${p.name}`));
      const before = listKeys.size === 1 ? sinceLast : ownKeys.size === 1 ? inSentence : ownKeys.size === 0 && afterKeys.size === 1 ? [] : before0;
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
      const cellOther = seg.kind === 'row' && !inCell.length && products.length ? otherMedicines(seg.text.slice(Math.max(0, cellFrom), d.start), catalog).find((o) => /^[A-Z]/.test(o.name) && !ANY_KIND.test(o.name))?.name : null;
      const ownCell = new Set(inCell.map((p) => p.setId ?? `generic:${p.name}`)).size === 1;
      if (cellOther) other = cellOther;
      else if (products.length) {
        // A table row is about one product; a sentence is about the product named before the number.
        const pool = seg.kind === 'row' ? (ownCell ? inCell : products) : before.length ? before : after;
        const distinct = [...new Map(pool.map((p) => [p.setId ?? `generic:${p.name}`, p])).values()];
        if (distinct.length === 1) {
          product = seg.kind === 'row' ? pool[0] : before.length ? before.at(-1) : after[0];
          from = seg.kind === 'row' ? 'row' : 'sentence';
        } else if (distinct.length > 1) {
          // "Lantus and Toujeo pens: 28 days": one number for several products.
          named = distinct.filter((p) => p.setId).map((p) => ({ setId: p.setId, name: p.name }));
        }
      } else if (seg.kind === 'row' && rowNamesOtherThing(seg.text)) {
        // "Advair | 30 days": the row names a medicine Perse does not hold.
        other = otherMedicines(seg.text.split(' | ')[0], catalog)[0]?.name ?? null;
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
// its products (blind judge 17). "Prolia and other denosumab products" names both.
function brandInBrackets(products, text) {
  return products.filter((p) => p.setId || !products.some((b) => b.setId && b.start > p.start && (p.candidates ?? []).some((c) => (c?.setId ?? c) === b.setId)
    && /^[\w\s-]{0,20}\(\s*$/.test(text.slice(p.start + String(p.text ?? '').length, b.start))));
}

function sameDrugOnce(products, text) {
  const cellOf = (p) => text.slice(0, p.start).split(' | ').length;
  return products.filter((p) => p.setId || !products.some((b) => b.setId && cellOf(b) !== cellOf(p) && (p.candidates ?? []).some((c) => (c?.setId ?? c) === b.setId)));
}

/**
 * Lines about a known product that findClaims does not check, so the reader
 * learns what was skipped (review). `why`: 'words' (days, but no storage
 * words), 'temperature' (a temperature, but no number of days), or 'elapsed'
 * (days that set no limit: "has been out for 25 days").
 * @returns {{product:string, raw:string, why?:string}[]}
 */
export function unreadLines(page, catalog, limit = 3, read = new Set()) {
  const out = [];
  const title = findProducts(catalog, page.title ?? '');
  // `read`: the places of the lines a number was checked on; those are not "not checked".
  for (const [i, seg] of pageSegments(page.body).entries()) {
    if (read.has(i)) continue;
    const own = findProducts(catalog, seg.text)[0];
    const ds = findDurations(seg.text);
    const p = own ?? findProducts(catalog, seg.heading ?? '')[0] ?? (new Set(title.map((x) => x.setId ?? x.name)).size === 1 ? title[0] : null);
    const name = p && (p.text ?? p.name);
    const t = !ds.length && p && seg.kind !== 'row' && findCeilings(seg.text).reduce((a, b) => (!a || b.c > a.c ? b : a), null);
    if (t) out.push({ product: name, raw: temperatures(t.raw).at(-1)?.raw ?? t.raw, why: 'temperature' });
    else if (STORAGE.test(seg.text) || (seg.kind === 'row' && (STORAGE.test(seg.heading ?? '') || STORAGE.test(page.title ?? '')))) {
      const d = p && seg.kind !== 'row' && ds.find((x) => setsNoLimit(seg.text, x));
      if (d) out.push({ product: name, raw: d.raw, why: 'elapsed' });
    } else if (ds[0] && own) out.push({ product: name, raw: ds[0].raw });
    if (out.length >= limit) break;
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
