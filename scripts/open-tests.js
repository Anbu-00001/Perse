// Open tests anyone can rerun, with truth that does not come from Perse
// (blind judge round 1, T).
//
// T1, a label checked against itself: each real FDA label saved in
// test/fixtures becomes a Confluence-style page (headings, paragraphs,
// tables), and Perse checks it against that same label. A label agrees with
// itself, so any "wrong" verdict is Perse's miss. "Right", "Needs Manual
// Verification" and no finding are all acceptable; the misses are listed.
//
//   npm run open-tests                write results/open-tests/T1.json
//   npm run open-tests -- --check     exit 1 if any miss
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { DOMParser } from '@xmldom/xmldom';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { net } from '../src/dailymed/client.js';
import { classOf } from './sample-grade.js';
import { fakeDailyMed, memoryStore } from '../test/support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const dir = (d) => new URL(`../test/fixtures/${d}/`, import.meta.url);

/** Every saved label file, newest version per set id. */
export function savedLabels() {
  const files = [
    ...readdirSync(dir('labels-gz')).filter((f) => f.endsWith('.xml.gz')).map((f) => ({ file: `labels-gz/${f}`, xml: gunzipSync(readFileSync(new URL(f, dir('labels-gz')))).toString('utf8') })),
    ...readdirSync(dir('labels')).filter((f) => f.endsWith('.xml')).map((f) => ({ file: `labels/${f}`, xml: readFileSync(new URL(f, dir('labels')), 'utf8') })),
  ];
  const newest = new Map();
  for (const x of files) {
    const setId = x.xml.match(/<setId root="([^"]+)"/)?.[1];
    const version = Number(x.xml.match(/<versionNumber value="(\d+)"/)?.[1]);
    if (!setId) continue;
    if (!newest.has(setId) || newest.get(setId).version < version) newest.set(setId, { ...x, setId, version });
  }
  return [...newest.values()].sort((a, b) => a.file.localeCompare(b.file));
}

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const textOf = (n) => (n.textContent ?? '').replace(/\s+/g, ' ').trim();
const kids = (n) => Array.from(n.childNodes ?? []).filter((c) => c.nodeType === 1);

/** An SPL label as a Confluence storage-format page: headings, paragraphs, tables, list items. */
export function labelAsPage(xml) {
  const doc = new DOMParser({ onError: () => {} }).parseFromString(xml, 'text/xml');
  const out = [];
  const walk = (n, depth) => {
    for (const c of kids(n)) {
      const tag = c.localName;
      if (tag === 'title' && n.localName === 'section') { const t = textOf(c); if (t) out.push(`<h${Math.min(depth + 1, 6)}>${esc(t)}</h${Math.min(depth + 1, 6)}>`); }
      else if (tag === 'section') walk(c, depth + 1);
      else if (tag === 'table') {
        const rows = Array.from(c.getElementsByTagName('tr')).map((tr) => `<tr>${kids(tr).map((td) => `<td>${esc(textOf(td))}</td>`).join('')}</tr>`);
        out.push(`<table><tbody>${rows.join('')}</tbody></table>`);
      } else if (tag === 'paragraph' || tag === 'item') { const t = textOf(c); if (t) out.push(`<p>${esc(t)}</p>`); }
      else if (tag !== 'title') walk(c, depth);
    }
  };
  const body = doc.getElementsByTagName('structuredBody')[0];
  if (body) walk(body, 1);
  return out.join('');
}

export async function runT1() {
  const labels = savedLabels();
  const rows = [];
  const counts = { labels: labels.length, numbers: 0, right: 0, manual: 0, beyond: 0, wrong: 0 };
  for (const l of labels) {
    const store = memoryStore();
    const body = labelAsPage(l.xml);
    const title = (l.xml.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? l.file).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    const rec = await checkPage({ pageId: l.setId, title, spaceId: 't1', version: 1, body }, { catalog, labels: labelService({ store, fetch: fakeDailyMed().fetch }), store, now: () => Date.parse('2026-12-02T00:00:00Z') });
    for (const f of rec.findings) {
      counts.numbers += 1;
      const cls = classOf(f.verdict);
      counts[cls] = (counts[cls] ?? 0) + 1;
      if (cls === 'wrong') rows.push({ file: l.file, version: l.version, raw: f.raw, product: f.product?.name ?? null, verdict: f.verdict, heading: f.heading ?? null, excerpt: f.excerpt?.slice(0, 160) ?? null });
    }
  }
  return { counts, misses: rows };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // The fake DailyMed logs each history read; keep the report readable.
  const log = console.log;
  console.log = () => {};
  const t1 = await runT1();
  console.log = log;
  const inputs = savedLabels().map((l) => ({ file: l.file, sha256: createHash('sha256').update(l.xml).digest('hex') }));
  mkdirSync(new URL('../results/open-tests/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../results/open-tests/T1.json', import.meta.url), `${JSON.stringify({ test: 'T1: each saved FDA label checked against itself', ran: new Date().toISOString().slice(0, 10), inputs, ...t1 }, null, 1)}\n`);
  console.log(JSON.stringify(t1.counts));
  for (const m of t1.misses) console.log(`MISS ${m.file} v${m.version}: "${m.raw}" ${m.product ?? '(no product)'} -> ${m.verdict} | ${m.heading ?? ''} | ${m.excerpt ?? ''}`);
  if (process.argv.includes('--check') && t1.misses.length) process.exit(1);
}
