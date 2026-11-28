// Grade a drill: Perse's own log line ("verdicts page <id> v<n>: <findingId>=<verdict> ...")
// against the answer key written by drill-seed.js. Finding ids are worked out
// again here from the same page text, so the log needs no page text.
// Usage: node scripts/drill-grade.js --key key.json --page page.xhtml --log forge-log.txt
import { readFileSync } from 'node:fs';
import { findClaims, pageSegments } from '../src/page/claims.js';
import { findingId } from '../src/app/ids.js';
import { buildCatalog } from '../src/products/catalog.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const key = JSON.parse(readFileSync(arg('--key'), 'utf8'));
const body = readFileSync(arg('--page'), 'utf8');
const log = readFileSync(arg('--log'), 'utf8');
const catalog = buildCatalog(JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')));

// The last verdicts line in the log is the newest check.
const lines = [...log.matchAll(/verdicts page (\d+) v(\d+): ([^\n]*)/g)];
if (!lines.length) { console.error('no "verdicts page" line in the log'); process.exit(2); }
const last = lines.at(-1);
const verdictOf = new Map(last[3].trim().split(/\s+/).filter(Boolean).map((p) => p.split('=')));

// Same numbering of repeats as checkPage.
const claims = findClaims({ title: key.title, body }, catalog);
const seen = new Map();
// Table rows in page order, header first; the key's rows follow the header.
const rowSegs = pageSegments(body).map((sg, i) => (sg.kind === 'row' ? i : -1)).filter((i) => i >= 0).slice(1);
const byRow = new Map();
for (const c of claims) {
  const b = findingId(c);
  const n = (seen.get(b) ?? 0) + 1;
  seen.set(b, n);
  const id = n > 1 ? `${b}-${n}` : b;
  byRow.set(c.index, [...(byRow.get(c.index) ?? []), { id, days: c.days }]);
}

const WRONG = new Set(['stale', 'not_in_label', 'right_for_another_line', 'warmer_than_label']);
const cls = (v) => (v == null ? 'missed' : v === 'current' ? 'right' : WRONG.has(v) ? 'wrong' : v === 'needs_manual_verification' ? 'manual' : v);
const table = { right: { right: 0, wrong: 0, manual: 0, missed: 0 }, wrong: { right: 0, wrong: 0, manual: 0, missed: 0 } };
const rows = [];
key.rows.forEach((r, i) => {
  const seg = rowSegs[i];
  const f = (byRow.get(seg) ?? []).find((x) => x.days === r.days) ?? (byRow.get(seg) ?? [])[0];
  const v = f ? verdictOf.get(f.id) : null;
  const got = cls(v);
  table[r.expect][got] = (table[r.expect][got] ?? 0) + 1;
  rows.push({ row: r.row, fact: r.fact, text: r.text, expect: r.expect, verdict: v ?? 'no finding', ok: got === r.expect });
});
// Decoys: claims outside the table rows.
const extra = claims.filter((c) => !rowSegs.includes(c.index));
console.log(JSON.stringify({ page: last[1], pageVersion: last[2], seed: key.seed, rows: key.rows.length, exact: rows.filter((r) => r.ok).length, table, decoyFindings: extra.filter((c) => verdictOf.has(findingId(c))).length, wrongCalledRight: table.wrong.right, rightCalledWrong: table.right.wrong }, null, 1));
for (const r of rows.filter((x) => !x.ok)) console.log(`row ${r.row} ${r.fact} "${r.text}" expected ${r.expect}, Perse said ${r.verdict}`);
