// Scores Perse on sentences another AI model wrote from the labels, without
// seeing this code: node scripts/outside.mjs results/outside-sentences-2026-12-17/set-1.jsonl
// No network: labels come from the copy Perse ships with.
import fs from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { labelService } from '../src/app/labels.js';
import { checkPage, bylineTitle } from '../src/app/check.js';
import { headline, stateWords } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';

net.waitMs = 0;

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const catalog = buildCatalog(read('../src/products/default-catalog.json'));
const copy = read('../src/products/label-copy.json');
const say = console.log;
const rows = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const count = {};
const misses = [];
for (const r of rows) {
  const kv = new Map();
  const store = { get: async (k) => kv.get(k), set: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } };
  const labels = labelService({ store, copy, fetch: async () => { throw new Error('no network'); } });
  console.log = () => {};
  const page = await checkPage({ pageId: 'p', title: r.title ?? '', body: r.html }, { catalog, labels, store });
  console.log = say;
  const title = bylineTitle(page);
  const got = /don't|doesn't/.test(title) ? 'wrong' : /manual/.test(title) ? 'a person' : /right/.test(title) ? 'right' : 'nothing';
  const key = `${r.expect} -> ${got}`;
  count[key] = (count[key] ?? 0) + 1;
  if ((r.expect === 'wrong') !== (got === 'wrong')) misses.push(`#${r.id} ${r.html}\n   expected ${r.expect} (${r.why}); Perse: ${page.findings.map((f) => `${stateWords(f)}: ${headline(f)}`).join(' ; ') || 'nothing'}`);
}
say(count);
say(misses.join('\n'));
