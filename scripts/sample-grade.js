// Grade the Acme sample against drill/acme-key.json, row by row id
// (page/product/days), never by row order: drill D1's order-based grader once
// scored 11 of 23 because it was off by one row.
//
//   node scripts/sample-grade.js --log forge-log.txt
//
// The Forge log gives "sample page <slug> <pageId>" for each page created and
// "verdicts page <pageId> v<n>: <findingId>=<verdict> ..." after each check.
// Finding ids are worked out again from the sample's own text, as checkPage
// numbers them, so the log needs no page text.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { findClaims } from '../src/page/claims.js';
import { findingId } from '../src/app/ids.js';
import { buildCatalog } from '../src/products/catalog.js';
import { SAMPLE_PAGES } from '../src/app/sample.js';

const WRONG = new Set(['stale', 'not_in_label', 'right_for_another_line', 'warmer_than_label']);
/** A verdict as one of the key's classes. */
export const classOf = (v) => (v === 'current' ? 'right' : WRONG.has(v) ? 'wrong' : v === 'needs_manual_verification' ? 'manual' : v === 'beyond_label' ? 'beyond' : v ?? 'none');

const norm = (s) => String(s ?? '').toLowerCase();
// A key row names products as the page does ("Apidra"); Perse's names can be longer ("Apidra SoloStar").
const sameProducts = (row, names) => row.products.length === names.length && row.products.every((p) => names.some((n) => norm(n).startsWith(norm(p))));

/**
 * @param {{rows: {id:string, page:string, products:string[], days:number, expect:string}[]}} key
 * @param {Record<string, {names:string[], days:number, verdict:string}[]>} found  findings per page slug
 */
export function gradeSample(key, found) {
  const rows = [];
  const used = new Set();
  for (const r of key.rows) {
    const list = found[r.page] ?? [];
    const i = list.findIndex((f, j) => !used.has(`${r.page}#${j}`) && f.days === r.days && (r.products.length === 0 || sameProducts(r, f.names)));
    if (i >= 0) used.add(`${r.page}#${i}`);
    const got = i >= 0 ? classOf(list[i].verdict) : 'none';
    rows.push({ id: r.id, expect: r.expect, got, ok: got === r.expect });
  }
  // A finding no row accounts for is a number Perse should not have flagged.
  const extra = Object.entries(found).flatMap(([page, list]) => list.map((f, j) => ({ page, ...f, j })).filter((f) => !used.has(`${page}#${f.j}`)).map(({ page, names, days, verdict }) => ({ page, names, days, verdict })));
  return { rows: rows.length, exact: rows.filter((r) => r.ok).length, misses: rows.filter((r) => !r.ok), extra };
}

/** The findings per page from a Forge log, using the sample's own text for the ids. */
export function foundFromLog(log, catalog) {
  const slugOf = new Map([...log.matchAll(/sample page ([a-z-]+) (\d+)/g)].map((m) => [m[2], m[1]]));
  const last = new Map();
  for (const m of log.matchAll(/verdicts page (\d+) v(\d+): ([^\n]*)/g)) last.set(m[1], m[3]);
  const found = {};
  for (const [pageId, slug] of slugOf) {
    const p = SAMPLE_PAGES.find((x) => x.slug === slug);
    const verdictOf = new Map((last.get(pageId) ?? '').trim().split(/\s+/).filter(Boolean).map((x) => x.split('=')));
    const seen = new Map();
    found[slug] = findClaims({ title: p.title, body: p.body }, catalog).map((c) => {
      const b = findingId(c);
      const n = (seen.get(b) ?? 0) + 1;
      seen.set(b, n);
      const id = n > 1 ? `${b}-${n}` : b;
      return { names: c.product ? [c.product.name] : (c.named ?? []).map((x) => x.name), days: c.days, verdict: verdictOf.get(id) ?? null };
    }).filter((f) => f.verdict);
  }
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const keyOf = (f) => JSON.parse(readFileSync(new URL(`../drill/${f}`, import.meta.url), 'utf8'));
  // drill/rovo-page-key.json keys a page the sample made until 2026-12-11; its place is now the
  // real pharmacy chart, which has no sealed key (results/real-chart-live-2026-12-11.md grades it).
  // Only pages the key covers are graded.
  const key = keyOf('acme-key.json');
  const covered = new Set(key.rows.map((r) => r.page));
  const catalog = buildCatalog(JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')));
  const found = Object.fromEntries(Object.entries(foundFromLog(readFileSync(arg('--log'), 'utf8'), catalog)).filter(([page]) => covered.has(page)));
  if (!Object.keys(found).length) { console.error('no "sample page <slug> <id>" line in the log'); process.exit(2); }
  const out = gradeSample(key, found);
  console.log(JSON.stringify(out, null, 1));
  process.exit(out.exact === out.rows && !out.extra.length ? 0 : 1);
}
