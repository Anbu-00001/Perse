// Check AI-written storage answers, one line at a time, with the same code
// the Rovo check-text action runs, against live DailyMed. Nothing is written
// except the TSV on stdout.
// Usage: node scripts/check-ai-answers.js <answers.txt>   (one answer per line)
import net from 'node:net';
// Node tries each DailyMed address for only 250 ms by default; on slow networks
// every try times out (ETIMEDOUT in under a second) while curl works.
net.setDefaultAutoSelectFamilyAttemptTimeout(2000);
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const file = process.argv[2];
if (!file) { console.error('usage: node scripts/check-ai-answers.js <answers.txt>'); process.exit(2); }
const lines = readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const m = new Map(); // one store for every line: each label is fetched once
const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
const labels = labelService({ store, fetch });
const catalog = buildCatalog(defaultCatalog);
const cell = (s) => String(s ?? '').replace(/[\t\n]+/g, ' ');

console.log(['line', 'answer', 'number', 'product', 'verdict', 'code', 'effect', 'last_right', 'first_wrong', 'label_quote'].join('\t'));
for (const [i, text] of lines.entries()) {
  const rec = await checkPage({ pageId: `ai-${i}`, title: '', body: `<p>${esc(text)}</p>` }, { catalog, labels, store, now: Date.now });
  if (!rec.findings.length) { console.log([i + 1, cell(text), '', '', 'no_number', '', '', '', '', ''].join('\t')); continue; }
  for (const f of rec.findings) {
    const s = f.since;
    console.log([i + 1, cell(text), cell(f.raw), cell(f.product?.name), f.verdict, cell(f.code), cell(f.direction),
      s ? `v${s.lastRight?.version} ${s.lastRight?.date ?? ''}` : '', s ? `v${s.firstWrong?.version} ${s.firstWrong?.date ?? ''}` : '',
      cell(s?.firstWrong?.quote ?? f.quotes?.[0] ?? f.otherLine ?? '')].join('\t'));
  }
}
