// What a page check says when DailyMed cannot be reached: the app's own checker,
// its shipped label copy, and a fetch that fails for every request.
// Usage: node scripts/offline-run.js   (prints JSON; no network is used)
import { buildCatalog } from '../src/products/catalog.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { SAMPLE_PAGES } from '../src/app/sample.js';
import { summaryLine, headline } from '../src/frontend/summary.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import labelCopy from '../src/products/label-copy.json' with { type: 'json' };

let calls = 0;
const down = async (url) => { calls++; throw new Error(`getaddrinfo ENOTFOUND (blocked for this run: ${new URL(url).host})`); };
const m = new Map();
const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
const deps = { catalog: buildCatalog(defaultCatalog), labels: labelService({ store, fetch: down, copy: labelCopy }), store, now: Date.now };
const page = SAMPLE_PAGES.find((p) => p.slug === 'call-guide-prolia');
const quiet = console.log; console.log = () => {};
const rec = await checkPage({ pageId: 'offline', title: page.title, body: page.body }, deps);
console.log = quiet;
console.log(JSON.stringify({
  ranAt: new Date().toISOString(),
  fetchesTried: calls,
  byline: summaryLine(rec),
  findings: rec.findings.map((f) => ({ raw: f.raw, product: f.product?.name, verdict: f.verdict, headline: headline(f), labelStale: f.labelStale ?? null, message: f.message, labelVersion: f.label?.version ?? null })),
  notes: rec.notes ?? rec.warnings ?? null,
}, null, 1));
