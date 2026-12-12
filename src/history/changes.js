// Every storage number the FDA label changed, for the products in Perse's
// dated copy of DailyMed (review, 2026-12-04).
//
// For each product, walk its versions oldest first. When a version's storage
// lines differ from the one before, compare the two line by line: a form and
// condition that both versions give with one number each, and the number
// differs, is a change. It is dated to the first version that carried it.
// A line for several forms that the next version splits per form is compared
// form by form. Lines that give two numbers, or appear in only one version, are left out:
// they are rewordings more often than changes, and a person would have to read
// them.

import { describeForm } from '../resolver/forms.js';
import { isStorageQuote } from '../resolver/spl.js';
import { describeCondition } from '../resolver/conditions.js';

const formId = (f) => `${f.kind}/${f.dose ?? ''}/${f.device ?? ''}`;
const keyOf = (l) => `${[...new Set((l.forms ?? []).map(formId))].sort().join('+')}|${JSON.stringify(l.condition ?? {})}`;

/** form+condition -> {value, quote, forms, condition}, only where every line with that key gives the same single number. */
function numbersOf(label) {
  const out = new Map();
  const bad = new Set();
  for (const l of label?.lines ?? []) {
    if (!(l.values ?? []).length || !isStorageQuote(l.quote)) continue;
    const k = keyOf(l);
    if ((l.values ?? []).length !== 1) { bad.add(k); continue; }
    const had = out.get(k);
    if (had && had.value !== l.values[0]) bad.add(k);
    else if (!had) out.set(k, { value: l.values[0], quote: String(l.quote ?? '').slice(0, 300), forms: l.forms ?? [], condition: l.condition ?? {} });
  }
  for (const k of bad) out.delete(k);
  return out;
}

/**
 * @param {{products: Object<string, {versions: object[]}>}} copy  label-copy.json
 * @param {(setId:string) => string} nameOf
 * @returns {{setId, product, form, condition, from, to, version, date, before:{version, date, quote}, quoteAfter, republished, gap}[]} newest first
 */
export function storageChanges(copy, nameOf = (s) => s) {
  const rows = [];
  for (const [setId, p] of Object.entries(copy?.products ?? {})) {
    const byVersion = new Map(p.versions.map((v) => [v.version, v]));
    const byLabel = new Map(p.versions.filter((v) => v.label).map((v) => [v.version, v]));
    // Follow a pointer to the version holding the lines; a pointer to a pointer
    // happens when the copy was built over several runs.
    const labelOf = (v) => {
      const seen = new Set();
      for (let id = v.sameAs; !v.label && id != null && !seen.has(id); id = byVersion.get(id)?.sameAs) {
        seen.add(id);
        if (byLabel.has(id)) return byLabel.get(id).label;
      }
      return v.label ?? null;
    };
    let prev = null; // {version, date, id, label}
    let gap = false;
    for (const v of [...p.versions].sort((a, b) => a.version - b.version)) {
      const label = v.missing ? null : labelOf(v);
      if (!label) { if (prev) gap = true; continue; }
      const id = label; // versions that share their lines share this object
      if (prev && id !== prev.id) {
        const was = numbersOf(prev.label), now = numbersOf(label);
        for (const [k, a] of was) {
          // One line for several forms that the new version splits into one line
          // per form (Steqeyma v6 -> v12): compare each form on its own.
          const pairs = now.has(k) ? [[a.forms, now.get(k)]] : [...new Set(a.forms.map(formId))].length > 1
            ? a.forms.map((f) => [[f], now.get(keyOf({ forms: [f], condition: a.condition }))])
            : [];
          for (const [forms, b] of pairs) {
          if (!b || b.value === a.value) continue;
          rows.push({
            setId,
            product: nameOf(setId),
            form: [...new Set(forms.map(describeForm))].join(', ') || 'form not named in the sentence',
            condition: describeCondition(a.condition),
            from: a.value,
            to: b.value,
            version: v.version,
            date: v.publishedDate ?? label.effectiveDate ?? null,
            before: { version: prev.version, date: prev.date, quote: a.quote },
            quoteAfter: b.quote,
            // An older label published again (its own date is earlier than the
            // version before it): the change is real on DailyMed, but undoes one.
            republished: Boolean(label.effectiveDate && prev.label.effectiveDate && label.effectiveDate < prev.label.effectiveDate),
            // DailyMed no longer has a version between the two: the change came
            // in one of them, not necessarily this one.
            gap,
          });
          }
        }
      }
      prev = { version: v.version, date: v.publishedDate ?? label.effectiveDate ?? null, id, label };
      gap = false;
    }
  }
  return rows.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) || a.product.localeCompare(b.product));
}
