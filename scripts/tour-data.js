// Data for the README animation (docs/tour/tour.html), made by the same code the app runs.
// It checks the sample's Prolia call guide against live DailyMed, then the same line after
// the fix, and prints JSON. Nothing in the animation's Perse output is typed by hand.
// Usage: node scripts/tour-data.js > data.json
import net from 'node:net';
net.setDefaultAutoSelectFamilyAttemptTimeout(2000);
import { buildCatalog } from '../src/products/catalog.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { SAMPLE_PAGES } from '../src/app/sample.js';
import { summaryLine, badge, reasonOf, headline } from '../src/frontend/summary.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const page = SAMPLE_PAGES.find((p) => p.slug === 'call-guide-prolia');
const storage = page.body.slice(page.body.indexOf('<h2>If the caller asks about storage'));
const m = new Map();
const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
const deps = { catalog: buildCatalog(defaultCatalog), labels: labelService({ store, fetch }), store, now: Date.now };
const quiet = console.log; console.log = () => {};
const before = await checkPage({ pageId: 'tour', title: page.title, body: storage }, deps);
const f = before.findings[0];
const fixed = storage.replace(f.excerpt, f.excerpt.replace(f.raw, `${f.labelDays} days`));
const after = await checkPage({ pageId: 'tour', title: page.title, body: fixed }, deps);
console.log = quiet;
const strip = (s) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const lines = [...storage.matchAll(/<(h2|p)>(.*?)<\/\1>/g)].map((x) => ({ tag: x[1], text: strip(x[2]) }));
console.log(JSON.stringify({
  title: page.title,
  lines,
  raw: f.raw,
  excerpt: f.excerpt,
  fixedExcerpt: f.excerpt.replace(f.raw, `${f.labelDays} days`),
  product: f.product.name,
  badge: badge(f).label,
  reason: reasonOf(f),
  headline: headline(f),
  bylineBefore: summaryLine(before),
  bylineAfter: summaryLine(after),
  labelDays: f.labelDays,
  label: { version: f.label.version, date: f.labelDate },
  cited: f.cited.said,
  lastRight: f.since.lastRight,
  firstWrong: f.since.firstWrong,
  strip: f.strip,
  versionsRead: f.versionsRead,
  // The version note handlers.js writes on a confirmed fix (brand names on).
  note: `Perse: ${f.product.name} ${f.raw} -> ${f.labelDays} days, per FDA label version ${f.label.version} (${f.labelDate}) on DailyMed`,
  checked: new Date().toISOString().slice(0, 10),
}, null, 1));
