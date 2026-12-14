// Data for the video's full-screen cards (docs/tour/cards.html), made from the repo's own
// label copy and catalog, with generic names. Usage:
//   node scripts/video-cards-data.js [as-of YYYY-MM-DD] > cards.json
// The public-chart counts are not computed here: they come from results/ and are checked
// against the README's wording, so a stale number fails loudly instead of reaching the video.
import { readFileSync } from 'node:fs';
import { storageChanges } from '../src/history/changes.js';
import { genericName } from '../src/app/generic.js';

const asOf = process.argv[2] ?? '2026-12-18';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const copy = JSON.parse(read('src/products/label-copy.json'));
const catalog = JSON.parse(read('src/products/default-catalog.json'));
const entries = Array.isArray(catalog) ? catalog : Object.values(catalog.products ?? catalog);
const entry = (key) => entries.find((p) => p.key === key);
const changes = storageChanges(copy, (id) => copy.products[id]?.key ?? id);

// Shot 2 and 12: the insulin pen chart (42 days) against its label (56 since version 10).
const pen = changes.find((c) => c.product === 'toujeo' && c.form === 'SoloStar' && c.from === 42 && c.to === 56);
if (!pen) throw new Error('the 42 -> 56 day change is not in the label copy');
const days = Math.round((Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${pen.date} UTC`)) / 86400000);

// Shot 8: label churn in 2026 (same count as scripts/label-churn.js).
const year = '2026';
const inYear = (d) => String(d).endsWith(`, ${year}`);
let versions = 0; let labels = 0;
for (const p of Object.values(copy.products)) {
  const n = p.versions.filter((v) => inYear(v.publishedDate)).length;
  versions += n; if (n) labels += 1;
}
const changedVersions = new Set(changes.filter((c) => inYear(c.date)).map((c) => `${c.setId}:${c.version}`)).size;

// Shot 14: public charts (results/charts-sealed.md, results/stale-age-2026-12-12.md).
const readme = read('README.md');
const charts = { wrong: 17, fromDayOne: 10, wroteTo: 5, fixed: 0, checked: '2026-12-14' };
for (const phrase of ['of 17 wrong numbers on public US charts, at least 10', `All ${charts.wroteTo} charts whose publishers we wrote to were unchanged on ${charts.checked}`]) {
  if (!readme.includes(phrase)) throw new Error(`README no longer says: ${phrase}`);
}

console.log(JSON.stringify({
  asOf,
  clock: {
    medicine: genericName(entry('toujeo')),
    page: pen.from, label: pen.to, version: pen.version, since: pen.date, days,
    quoteBefore: pen.before.quote.split('|').pop().trim(), quoteAfter: pen.quoteAfter.split('|').pop().trim(),
  },
  churn: { year, labels, of: Object.keys(copy.products).length, versions, changed: changedVersions },
  charts,
}, null, 1));
