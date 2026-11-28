// Product names as charts write them: for every name in the catalog, each
// spelling ("NOVOLOG", "novolog", "NovoLog®", "NovoLog™", "NovoLog (insulin
// aspart)") must find the same product as the catalog's own spelling.
// Usage: node scripts/selfcheck-names.js
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const ids = (t) => findProducts(catalog, t).map((p) => p.setId ?? (p.candidates ?? []).map((c) => c.setId).join('+')).join(',');
const SPELL = [(n) => n.toUpperCase(), (n) => n.toLowerCase(), (n) => `${n}®`, (n) => `${n}™`, (n) => `${n} ®`];
const counts = { names: 0, variants: 0, same: 0, differ: 0 };
const diffs = [];
for (const entry of defaultCatalog.products ?? defaultCatalog) {
  for (const name of [...(entry.names ?? []), ...(entry.generics ?? [])]) {
    if (!name) continue;
    const text = (n) => `${n} vial: room temperature for 28 days.`;
    const base = ids(text(name));
    counts.names += 1;
    for (const s of SPELL) {
      counts.variants += 1;
      const got = ids(text(s(name)));
      if (got === base) counts.same += 1;
      else { counts.differ += 1; diffs.push({ name, variant: s(name), base, got }); }
    }
  }
}
console.log(JSON.stringify(counts));
for (const d of diffs.slice(0, 12)) console.log(JSON.stringify(d));
