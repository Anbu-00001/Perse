// Which product a piece of page text names. A catalog entry ties brand names
// to one DailyMed label (set id). Longer names win ("Humalog Mix75/25" before
// "Humalog"), and spacing inside a name is optional ("Mix 75/25" = "Mix75/25").

const VARIANT_NEXT = /^[\s-]*(?:mix\b|\d{2}\s*\/\s*\d{2}|u-?\s?\d{3}\b)/i;
const VARIANT_IN = /mix|\d{2}\/\d{2}|u-?\s?\d{3}/i;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

function namePattern(name) {
  // split into letter, digit and punctuation runs, allow optional spaces/hyphens between them
  const parts = name.trim().match(/[A-Za-z]+|\d+|[^A-Za-z\d\s]/g) ?? [];
  return parts.map(escape).join('[\\s-]?');
}

/**
 * @param {{setId:string, title?:string, names:string[]}[]} entries
 */
export function buildCatalog(entries) {
  const names = [];
  for (const e of entries) {
    for (const n of e.names) {
      if (n.trim().length < 3) continue;
      names.push({ name: n, setId: e.setId, re: new RegExp(`(?<![A-Za-z\\d])${namePattern(n)}(?![A-Za-z\\d])`, 'gi') });
    }
  }
  names.sort((a, b) => b.name.length - a.name.length);
  return { entries, names };
}

/** Every product mention in text: [{setId, name, start, end}], longest match first, no overlaps. */
export function findProducts(catalog, text) {
  const hits = [];
  for (const n of catalog.names) {
    for (const m of text.matchAll(n.re)) {
      const s = m.index, e = s + m[0].length;
      if (hits.some((h) => s < h.end && e > h.start)) continue;
      // "Humalog" followed by "Mix 50/50" or "U-500" is a different product
      // whose name we do not hold: do not settle for the shorter name.
      if (VARIANT_NEXT.test(text.slice(e, e + 16)) && !VARIANT_IN.test(n.name)) continue;
      hits.push({ setId: n.setId, name: n.name, text: m[0], start: s, end: e });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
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
