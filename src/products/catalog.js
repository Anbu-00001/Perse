// Which product a piece of page text names. A catalog entry ties brand names
// to one DailyMed label (set id). Longer names win ("Humalog Mix75/25" before
// "Humalog"), and spacing inside a name is optional ("Mix 75/25" = "Mix75/25").

// U-100 is the standard strength, not a variant: "Humulin R U-100" is Humulin R.
const VARIANT_NEXT = /^[\s-]*(?:mix\b|\d{2}\s*\/\s*\d{2}|u-?\s?(?!100\b)\d{3}\b)/i;
const VARIANT_IN = /mix|\d{2}\/\d{2}|u-?\s?\d{3}/i;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

function namePattern(name) {
  // split into letter, digit and punctuation runs, allow optional spaces/hyphens between them
  // a case change is a word break too: "NovolinR" matches "Novolin R"
  const parts = name.trim().replace(/([a-z])([A-Z])/g, '$1 $2').match(/[A-Za-z]+|\d+|[^A-Za-z\d\s]/g) ?? [];
  const plain = parts.map(escape).join('[\\s-]?');
  // "Insulin glargine + lixisenatide" is the two-ingredient generic "insulin glargine and lixisenatide".
  const joined = plain.replace(/\[\\s-\]\?and\[\\s-\]\?/gi, '(?:[\\s-]?and[\\s-]?|\\s*[+&]\\s*)');
  // Charts spell the human insulins out: "NPH Humulin", "Humulin NPH",
  // "Novolin Regular" (a diabetes educator's chart, 2026-12-08).
  const human = name.trim().match(/^(Humulin|Novolin)\s?([NR])$/i);
  if (!human) return joined;
  const word = human[2].toUpperCase() === 'N' ? 'NPH' : 'Regular';
  return `(?:${plain}|${human[1]}[\\s-]${word}|${word}[\\s-]${human[1]})`;
}

const pattern = (n) => new RegExp(`(?<![A-Za-z\\d])${namePattern(n)}(?![A-Za-z\\d])`, 'gi');

// openFDA glues some brand names ("HumalogKwikPen", "NovolinR"): show them spaced,
// match them as written (review).
const DEVICE_STEMS = new Set(['ACT', 'Kwik', 'Flex', 'Solo', 'Ultra', 'Auto', 'Smart', 'Sure', 'Easy', 'Click', 'Touch', 'Inj']);
export const tidyName = (n, generics = []) => generics
  .map((g) => g.match(/-([a-z]{4})$/)?.[1]).filter(Boolean)
  .reduce((s, sfx) => s.replace(new RegExp(`^([A-Z]{3,})${sfx}$`), '$1'), n)
  .replace(/\b(\w+?)(KwikPen|SoloStar|FlexPen|FlexTouch|Pen)\b/g, (m, a, b) => (DEVICE_STEMS.has(a) ? m : `${a} ${b}`))
  .replace(/([A-Z]{3,})(Junior)\b/g, '$1 $2')
  .replace(/^(Novolin|Humulin)([NR])\b/, '$1 $2');

/**
 * Brand names point at one label. A generic name ("etanercept") points at
 * every label that carries it: one label, it works like a brand; several
 * ("insulin lispro"), the hit has setId null and lists its candidates.
 * @param {{setId:string, title?:string, names:string[], generics?:string[]}[]} entries
 */
export function buildCatalog(entries) {
  const names = [];
  for (const e of entries) {
    for (const n of e.names) {
      if (n.trim().length < 3) continue;
      const tidy = tidyName(n, e.generics);
      names.push({ name: tidy, setId: e.setId, re: pattern(n) });
      // openFDA's glued "NYPOZItxid" is written "NYPOZI" on pages: match that too.
      if (tidy.replace(/\s+/g, '').toLowerCase() !== n.replace(/\s+/g, '').toLowerCase()) names.push({ name: tidy, setId: e.setId, re: pattern(tidy) });
    }
  }
  const brands = new Set(names.map((n) => n.name.toLowerCase()));
  const generic = new Map();
  for (const e of entries) {
    for (const g of e.generics ?? []) {
      const k = g.toLowerCase().trim();
      if (k.length < 4 || brands.has(k)) continue;
      if (!generic.has(k)) generic.set(k, { name: g.trim(), labels: new Map() });
      generic.get(k).labels.set(e.setId, tidyName(e.names[0], e.generics));
    }
  }
  // "erenumab" for a label that only says "erenumab-aooe" (review 30): when no product holds the plain
  // name, it names the labels that carry it with the FDA's four-letter ending.
  for (const e of entries) {
    for (const g of e.generics ?? []) {
      const plain = g.toLowerCase().trim().replace(/-[a-z]{4}$/, '');
      if (plain === g.toLowerCase().trim() || plain.length < 4 || brands.has(plain) || (generic.has(plain) && !generic.get(plain).plain)) continue;
      if (!generic.has(plain)) generic.set(plain, { name: plain, labels: new Map(), plain: true });
      generic.get(plain).labels.set(e.setId, tidyName(e.names[0], e.generics));
    }
  }
  for (const { name, labels } of generic.values()) {
    const candidates = [...labels].map(([setId, brand]) => ({ setId, name: brand }));
    names.push({ name, generic: true, setId: candidates.length === 1 ? candidates[0].setId : null, candidates: candidates.length > 1 ? candidates : null, re: pattern(name) });
  }
  names.sort((a, b) => b.name.length - a.name.length);
  // Strengths each label carries ("U-300"), read from the label text when the
  // catalog was built: charts name insulins by generic and strength.
  const strengths = new Map(entries.filter((e) => e.strengths).map((e) => [e.setId, e.strengths]));
  return { entries, names, strengths };
}

// One page check asks about the same sentence many times, and each answer tries every name Perse knows.
const answers = new WeakMap(); // the catalog's names -> text -> mentions
const ANSWERS_MAX = 2000;
/** Every product mention in text: [{setId, name, start, end}], longest match first, no overlaps. */
export function findProducts(catalog, text) {
  if (!answers.has(catalog.names)) answers.set(catalog.names, new Map());
  const known = answers.get(catalog.names);
  if (!known.has(text)) {
    if (known.size >= ANSWERS_MAX) known.clear();
    known.set(text, readProducts(catalog, text));
  }
  return [...known.get(text)];
}

function readProducts(catalog, text) {
  const hits = [];
  for (const n of catalog.names) {
    for (const m of text.matchAll(n.re)) {
      const s = m.index, e = s + m[0].length;
      if (hits.some((h) => s < h.end && e > h.start)) continue;
      // "Insulin glargine U-300" or "Humalog U-200": a strength after the name
      // picks the product(s) whose label carries it. Toujeo is the only
      // glargine at U-300 (post-mortem judge, round 9: "insulin glargine
      // U-300: 42 days" named no product, so the 2018 Toujeo change was missed).
      const u = text.slice(e, e + 18).match(/^[\s-]*\(?\s*u-?\s?(\d{3})\b\s*\)?/i);
      if (u && u[1] !== '100' && catalog.strengths?.size) {
        const pool = n.candidates ?? (n.setId ? [{ setId: n.setId, name: n.name }] : []);
        const fit = pool.filter((c) => catalog.strengths.get(c.setId)?.includes(`U-${u[1]}`));
        if (fit.length) {
          const end = e + u[0].replace(/\s+$/, '').length;
          if (hits.some((h) => s < h.end && end > h.start)) continue;
          const hit = { setId: fit.length === 1 ? fit[0].setId : null, name: fit.length === 1 ? fit[0].name : n.name, text: text.slice(s, end), start: s, end, ...(fit.length > 1 ? { candidates: fit } : {}) };
          if (n.generic) GENERIC.add(hit);
          hits.push(hit);
          continue;
        }
      }
      // "Humalog" followed by "Mix 50/50" or "U-500" is a different product
      // whose name we do not hold: do not settle for the shorter name.
      // Charts shorten the mixes ("Novolog 70/30", "Humalog 75/25"): the brand's own
      // mix with that ratio is the one named, shown by its shortest name (names run
      // longest first). PharMerica 2023 sheet, sweep 2026-12-09.
      if (VARIANT_NEXT.test(text.slice(e, e + 16)) && !VARIANT_IN.test(n.name)) {
        const mix = !n.generic && text.slice(e, e + 16).match(/^[\s-]*(?:mix\s*)?(\d{2})\s*\/\s*(\d{2})(?!\d)/i);
        const base = n.name.toLowerCase();
        const own = mix && catalog.names.findLast((o) => !o.generic && o.name.toLowerCase().startsWith(base) && o.name.includes(`${mix[1]}/${mix[2]}`));
        if (!own) continue;
        const end = e + mix[0].length;
        if (hits.some((h) => s < h.end && end > h.start)) continue;
        hits.push({ setId: own.setId, name: own.name, text: text.slice(s, end), start: s, end });
        continue;
      }
      // "etanercept-szzs" is a biosimilar, not the product named "etanercept"
      if (n.generic && /^-[a-z]{4}\b/i.test(text.slice(e, e + 6))) continue;
      // "tbo-filgrastim" (Granix) is not "filgrastim" (Neupogen): chart audit 2026-12-10.
      if (n.generic && /\b[a-z]{2,4}-$/i.test(text.slice(Math.max(0, s - 5), s))) continue;
      const hit = { setId: n.setId, name: n.name, text: m[0], start: s, end: e, ...(n.candidates ? { candidates: n.candidates } : {}) };
      if (n.generic) GENERIC.add(hit);
      hits.push(hit);
    }
  }
  hits.sort((a, b) => a.start - b.start);
  // "Prolia (denosumab)" or "denosumab (Prolia)": a generic name in brackets
  // next to its own brand restates that brand, so the brand is the one named
  // (P10 dry run, 2026-12-05: denosumab is seven products, and the pair was
  // read as two products and left unchecked).
  const covers = (g, b) => g.setId === b.setId || (g.candidates ?? []).some((c) => c.setId === b.setId);
  // Anywhere in the bracket that opens right after the name: "Humalog Mix 75/25
  // (insulin lispro protamine + insulin lispro)" (Corum chart, 2026-12-10).
  const bracketed = (a, b) => /^\s*\([^()|]*$/.test(text.slice(a.end, b.start));
  // A table's generic column restates the brand in the cell before it: "Novolin R
  // vial | Generic: Insulin human (regular)" (chart audit 2026-12-10).
  // The name right before the bracket ("Granix™ Injection (", "Bydureon BCise ("),
  // or the whole first cell of a table row.
  const BRAND_WORD = /^(?!(?:Insulin|Injection|Generic|Brand|Medication|Medicine|Product|Name|Store|Keep|Discard|Once|After|Before|Unopened|Opened|Room|Refrigerate|Refrigerated|Use|Each|Vials?|Pens?|Solution|Tablets?)\b)[A-Z][A-Za-z]{3,}/;
  const describesUnknown = (h) => {
    const before = text.slice(Math.max(0, h.start - 120), h.start);
    const open = before.match(/([A-Za-z®™]+(?:\s+(?:[A-Z][A-Za-z®™]*|injection))?)[®™]?(?:\s+\d+\/\d+)?\s*\(([^()]*)$/); // "Ryzodeg 70/30 (insulin aspart + degludec)"
    const cell = !open && text.slice(0, h.start).match(/^([^|]*)\|\s*(?:[^|:]{0,60}:\s*)?$/);
    if (open) {
      const at = h.start - open[0].length;
      return BRAND_WORD.test(open[1]) && !hits.some((x) => x !== h && !GENERIC.has(x) && x.end <= h.start && x.end >= at - 2);
    }
    if (cell) return cell[1].trim().split(/\s+/).some((w) => BRAND_WORD.test(w)) && !hits.some((x) => x !== h && x.end <= cell[1].length);
    return false;
  };
  // The brand named in a row's first cell, for a generic in a later cell.
  const firstCellBrand = (h) => {
    const cell = text.slice(0, h.start).match(/^([^|]*)\|/);
    return cell && hits.some((b) => b !== h && !GENERIC.has(b) && b.setId && b.end <= cell[1].length && covers(h, b));
  };
  const nextCell = (a, b) => /^[^|]{0,40}\|\s*(?:[^|:]{0,60}:\s*)?$/.test(text.slice(a.end, b.start));
  return hits.filter((h, i) => {
    const prev = hits[i - 1], next = hits[i + 1];
    // "Simlandi (adalimumab-ryvk)": two names of one label, the second in
    // brackets, are one product named once (sample page, 2026-12-07).
    // A brand after its generic stays: the rule below drops the generic.
    if (prev && h.setId && prev.setId === h.setId && bracketed(prev, h) && !(GENERIC.has(prev) && !GENERIC.has(h))) return false;
    if (!GENERIC.has(h)) return true;
    // A generic that describes a brand Perse does not hold names that brand, not
    // one Perse holds: "Bydureon BCise (exenatide ...)" is not Byetta, "DuoNeb
    // (ipratropium bromide and albuterol sulfate)" is not Ventolin, and a
    // "Bydureon BCise | Generic: Exenatide" row neither (chart audit 2026-12-10).
    if (describesUnknown(h)) return false;
    const brand = (b) => b && !GENERIC.has(b) && b.setId && covers(h, b);
    // The brand may be further back in the same bracket, past another generic.
    const lastBrand = hits.slice(0, i).findLast((b) => !GENERIC.has(b));
    return !((brand(lastBrand) && bracketed(lastBrand, h)) || (brand(next) && (bracketed(h, next) || nextCell(h, next))) || firstCellBrand(h));
  });
}
const GENERIC = new WeakSet();

/** Generic names for a catalog entry (diluents and water left out). */
export function genericNamesFromLabelXml(doc) {
  const out = new Set();
  for (const g of Array.from(doc.getElementsByTagName('genericMedicine'))) {
    for (const n of Array.from(g.childNodes).filter((c) => c.localName === 'name')) {
      const t = n.textContent.replace(/\s+/g, ' ').trim().toLowerCase();
      if (!t || t.length > 60 || /water|sodium chloride|diluent|alcohol|swab/.test(t)) continue;
      out.add(t);
      // "enoxaparin sodium" is written "enoxaparin" too
      const bare = t.replace(/\s+(?:sodium|acetate|hydrochloride|injection)$/, '');
      if (bare !== t && bare.length >= 4) out.add(bare);
    }
  }
  return [...out];
}

/** Brand names for a catalog entry, read from a label's product data. */
export function namesFromLabelXml(doc) {
  const out = new Set();
  for (const p of Array.from(doc.getElementsByTagName('manufacturedProduct'))) {
    for (const n of Array.from(p.childNodes).filter((c) => c.localName === 'name')) {
      const t = n.textContent.replace(/[®™]/g, '').replace(/\s+/g, ' ').trim();
      if (t && t.length <= 60) out.add(t);
    }
  }
  return [...out];
}

// Brand names, minus diluents, plus each name without its device word
// ("Humalog Mix50/50 KwikPen" -> "Humalog Mix50/50"). A fixed-ratio
// combination ("Soliqua 100/33") is also named without its ratio; a premix
// is not ("Humulin 70/30" without its ratio would be every Humulin, and
// "Humalog Mix75/25" is a different product from Mix50/50). A premix ratio
// adds up to 100; a fixed-ratio combination's does not.
const DEVICE = /\s*(?:Junior\s*)?(?:KwikPen|Kwik Pen|Tempo Pen|SoloStar|Solostar|Max|FlexPen|FlexTouch|Pen)$/i;
const RATIO = /\s*\d+(?:\.\d+)?\/\d+(?:\.\d+)?$/;
const premix = (n) => { const m = n.match(/(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/); return Boolean(m) && Number(m[1]) + Number(m[2]) === 100; };

/** A catalog entry from a parsed label document, or null. */
export function entryFromLabelDoc(doc, key) {
  const setId = doc.getElementsByTagName('setId')[0]?.getAttribute('root');
  const raw = namesFromLabelXml(doc).filter((n) => !/diluent|diluting|medium/i.test(n));
  const bare = raw.map((n) => n.replace(DEVICE, '').trim());
  const unratioed = bare.filter((n) => RATIO.test(n) && !/mix\s*\d/i.test(n) && !premix(n)).map((n) => n.replace(RATIO, '').trim());
  const names = [...new Set([...raw, ...bare, ...unratioed].filter((n) => n.length >= 3))];
  if (!setId || !names.length) return null;
  return { key, setId, names, generics: genericNamesFromLabelXml(doc) };
}
