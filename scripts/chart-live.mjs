// Writes a storage chart from today's DailyMed labels, as the app's chart tool does, and checks
// it again: node scripts/chart-live.mjs etanercept lantus toujeo [out.html]
// Live DailyMed reads; nothing is written to Confluence.
import { readFileSync, writeFileSync } from 'node:fs';
import { writeChart } from '../src/app/chart.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { buildCatalog } from '../src/products/catalog.js';

const cat = JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8'));
const args = process.argv.slice(2);
const outFile = args.find((a) => a.endsWith('.html'));
const want = args.filter((a) => a !== outFile);
const products = cat.filter((e) => want.includes(e.key)).map((e) => ({ setId: e.setId, name: e.names[0] }));
const m = new Map();
const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); }, list: async () => [] };
const labels = labelService({ store, fetch });
const t = Date.now();
const out = await writeChart(products, { catalog: buildCatalog(cat), labels, at: new Date().toISOString() });
console.log('secs', ((Date.now() - t) / 1000).toFixed(1), 'rows', out.rows.length, 'left', out.left.length, 'failed', out.failed);
for (const r of out.rows) console.log('ROW ', r.product, '|', r.form, '|', r.condition, '|', r.days, '| v', r.version);
for (const r of out.left) console.log('LEFT', r.product, '|', r.form, '|', r.condition, '|', r.days);
const rec = await checkPage({ pageId: 'x', title: '', body: out.body }, { catalog: buildCatalog(cat), labels, store: { get: async () => null, set: async () => {} }, now: Date.now });
console.log('final page check', JSON.stringify(rec.counts));
if (outFile) writeFileSync(outFile, out.body);
