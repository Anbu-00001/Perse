// How many of the labels Perse reads got a new version in a year, and how many of
// those versions changed a storage number. Usage: node scripts/label-churn.js [year]
import { readFileSync } from 'node:fs';
import { storageChanges } from '../src/history/changes.js';

const year = process.argv[2] ?? '2026';
const copy = JSON.parse(readFileSync(new URL('../src/products/label-copy.json', import.meta.url), 'utf8'));
const products = Object.values(copy.products);
const inYear = (d) => String(d).endsWith(`, ${year}`);
const days = (d) => (d < 1 ? `${Math.round(d * 24)} hours` : `${Math.round(d)} day${Math.round(d) === 1 ? "" : "s"}`);
let versions = 0;
let labels = 0;
for (const p of products) {
  const n = p.versions.filter((v) => inYear(v.publishedDate)).length;
  versions += n;
  if (n) labels += 1;
}
const changed = storageChanges(copy, (id) => copy.products[id]?.key ?? id).filter((c) => inYear(c.date));
const changedVersions = new Set(changed.map((c) => `${c.setId}:${c.version}`)).size;
console.log(`${year}: ${labels} of ${products.length} labels got ${versions} new versions; ${changedVersions} changed a storage number (${changed.length} numbers)`);
for (const c of changed) console.log(`- ${c.product}, ${c.form}, ${c.condition}: ${days(c.from)} -> ${days(c.to)}, version ${c.version} (${c.date})`);
