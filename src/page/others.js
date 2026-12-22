// A line about a medicine Perse does not hold. "Humira pens can stay out of the
// fridge for 14 days. Insulin pens can stay out for 28 days.": the 28 was read as
// Humira's, called wrong, and the fix wrote 14 into the insulin sentence (blind
// review 16, 2026-12-17). A number whose own words name something else is not the
// known medicine's: it gets no verdict and no fix, and the pop-up says why.

import { OTHER_NAMES } from '../products/other-names.js';
import { findProducts } from '../products/catalog.js';

// Kinds of medicine that are not a name: "insulin pens", "the antibiotic liquid".
const KINDS = /\b(insulins?|antibiotics?|vaccines?|eye ?drops?|ear ?drops?|tablets?|capsules?|creams?|ointments?|patch(?:es)?|gel packs?|ice packs?|cool(?:ing)? packs?|cold packs?)\b/gi;
// "Zyntax pens": a capitalised word before a form that is not one of these.
const NAMED_FORM = /\b([A-Z][a-z]{3,}|[A-Z]{4,})\s+(?:pre-?filled\s+)?(?:pens?|vials?|syringes?|auto-?injectors?|cartridges?|inhalers?|injections?)\b/g;
const NOT_NAMES = new Set(`lyophilised lyophilized unpunctured punctured undiluted diluted reconstituted leftover partially older newer current refrigerated frozen thawed warm cold returned expired damaged empty full unopened opened opening prefilled filled single multi multiple dose doses insulin store stored keep kept discard throw toss used unused spare extra each
  both these those this that your their some most many more less any all other another every glass plastic starter refrigerated frozen thawed disposable reusable loose loaded partially
  partly empty sealed backup travel clinic sample home with without once when while after before until must should leave place return take taking using check write label carry warm cold room never
  always only also then first second third last next weekly monthly daily adult pediatric child children junior maintenance loading starting started finished expired damaged patient patients
  customer pharmacy storage temperature from have does will what which where whose there here about between during under over inside outside into onto give given inject injecting remove
  removed open close closed bring move moved some several two three four five maximum minimum low high new old click easy smart sure auto ultra flex kwik solo touch medication medicine medicines
  medications drug drugs biologic biologics injectable injectables regular long short rapid fast subcutaneous intravenous standard prescription prescribed replacement office free same full half
  carton boxed wrapped clear cloudy current former dear please note important warning caution tip tips good bad safe unsafe cool dark dry light unrefrigerated chilled mixed prepared capped uncapped`.split(/\s+/));

// "Tablets" beside an injectable is another product, except for the two medicines here that come that way.
const SOLID = /^(?:tablet|capsule|eyedrop|cream|patch)/;
const HAS_SOLID = /latanoprost|semaglutide/;
const DEVICES = /^(?:SoloStar|KwikPen|FlexPen|FlexTouch|FlexPro|SureClick|Sensoready|UnoReady|Pushtronex|ClickJect|Penfill|Tempo|Symlin|ACTPen|Respimat|HandiHaler|Diskus|Ellipta|PenReady|RediTrex|Autotouch|Mini|Insulin)$/i;

const generics = (catalog, p) => (catalog.entries ?? []).filter((e) => e.setId === p?.setId || (p?.candidates ?? []).some((c) => (c?.setId ?? c) === e.setId))
  .flatMap((e) => [...(e.names ?? []), ...(e.generics ?? [])]).join(' ').toLowerCase();

/**
 * Medicines named in `text` that Perse does not hold and that are not words of
 * `product`'s own names: [{name, start, end}] in text order.
 */
export function otherMedicines(text, catalog, product = null) {
  const t = String(text ?? '');
  const known = findProducts(catalog, t);
  const own = generics(catalog, product);
  const free = (s, e) => !known.some((k) => k.start < e && s < k.end);
  const out = [];
  const add = (name, start) => { if (free(start, start + name.length) && !out.some((x) => x.start <= start && start < x.end)) out.push({ name, start, end: start + name.length }); };
  for (const m of t.matchAll(/[A-Za-z]{5,}/g)) if (OTHER_NAMES.has(m[0].toLowerCase()) && !own.includes(m[0].toLowerCase())) add(m[0], m.index);
  for (const m of t.matchAll(KINDS)) {
    const kind = m[1].toLowerCase().replace(/s$/, '').replace(/\s/g, '');
    if (own.includes(kind) || (SOLID.test(kind) && (!product || HAS_SOLID.test(own)))) continue;
    // "It keeps 14 days, so stop stressing about ice packs": a pack the line does without.
    if (/pack/.test(kind) && /\b(?:about|without|no|instead of|than|skip|forget|need)\s+(?:(?:the|an?|any|those)\s+)?$/i.test(t.slice(0, m.index))) continue;
    add(m[1], m.index);
  }
  for (const m of t.matchAll(NAMED_FORM)) if (!NOT_NAMES.has(m[1].toLowerCase()) && !DEVICES.test(m[1]) && !known.some((k) => k.end <= m.index && /^[\s®™*]{0,4}$/.test(t.slice(k.end, m.index))) && !own.includes(m[1].toLowerCase())) add(m[1], m.index);
  return out.sort((a, b) => a.start - b.start);
}

const PASSING = /\b(?:with|containing|contains|using|unlike|like|than|as)\s+(?:[\w%.]+\s+){0,3}$/i;
const SENTENCES = /[^.!?;]+(?:\.(?=\d)[^.!?;]*)*[.!?;]*/g;

/**
 * The other medicine a number belongs to, or null.
 * @param {string} text     the segment
 * @param {{start:number,end:number}} d   the number in it
 * @param {{from:number,text:string}} clause   the number's own sentence
 * @param {{start:number,end:number}[]} products   known medicines named in the segment
 */
export function ownerElsewhere(text, d, clause, products, catalog, product) {
  const to = clause.from + clause.text.length;
  const inClause = products.filter((p) => p.start >= clause.from && p.start < to);
  const others = otherMedicines(text, catalog, product);
  if (!others.length) return null;
  const here = others.filter((o) => o.start >= clause.from && o.start < to);
  const lastKnown = Math.max(-1, ...inClause.filter((p) => p.start < d.start).map((p) => p.end));
  // "30 days for Copaxone".
  const after = here.find((o) => o.start >= d.end && /^\s*(?:for|with)\s+(?:the\s+|your\s+)?$/i.test(text.slice(d.end, o.start)));
  if (after) return after.name;
  // "Serostim mixed with bacteriostatic water", "unlike Copaxone": named in passing, after the medicine the sentence is about.
  const passing = (o) => lastKnown >= 0 && PASSING.test(text.slice(lastKnown, o.start));
  const before = here.filter((o) => o.end <= d.start && o.start >= lastKnown && !passing(o));
  if (before.length) return before.at(-1).name;
  if (inClause.length) return null;
  if (here.length) return here[0].name;
  // Nothing named in the number's own sentence: the last sentence before it that opens on a medicine decides.
  for (const m of [...text.slice(0, clause.from).matchAll(SENTENCES)].reverse()) {
    const opens = (x) => x.start >= m.index && x.start < m.index + m[0].length && x.start - m.index <= 25;
    const o = others.find(opens);
    if (products.some((p) => p.start >= m.index && p.start < m.index + m[0].length)) return null;
    if (o) return o.name;
  }
  return null;
}
