// Open tests anyone can rerun, with truth that does not come from Perse
// (blind judge round 1, T).
//
// T1, a label checked against itself: each real FDA label saved in
// test/fixtures becomes a Confluence-style page (headings, paragraphs,
// tables), and Perse checks it against that same label. A label agrees with
// itself, so any "wrong" verdict is Perse's miss. "Right", "Needs Manual
// Verification" and no finding are all acceptable; the misses are listed.
//
// T2, ordinary pages: public Confluence pages that say "days" near "stored"
// or "keep" but are not about medicines (scripts/open-tests-fetch.js lists
// them, with hashes, in results/open-tests/T2-inputs.json). Every finding on
// them is a false alarm. The pages are not in this repo; T2 runs when the
// cache folder is given.
//
//   npm run open-tests                write results/open-tests/T1.json
//   npm run open-tests -- --check     exit 1 if any miss
//   npm run open-tests -- --t2 <cache-dir>   also write results/open-tests/T2.json
//   npm run open-tests -- --t3 <inputs.json> <cache-dir> <out.json>   T3 (list kept outside the repo)
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { DOMParser } from '@xmldom/xmldom';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { net } from '../src/dailymed/client.js';
import { classOf } from './sample-grade.js';
import { fakeDailyMed, memoryStore } from '../test/support/fixture-dailymed.js';
import { HARD } from './open-tests-fetch.js';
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

/** T2: each cached ordinary page checked; every finding is listed as a false alarm. */
export async function runT2(cacheDir) {
  const inputs = JSON.parse(readFileSync(new URL('../results/open-tests/T2-inputs.json', import.meta.url), 'utf8'));
  const counts = { pages: 0, changed: 0, findings: 0, wrong: 0, manual: 0, right: 0, beyond: 0 };
  const alarms = [];
  for (const p of inputs.pages) {
    const file = `${cacheDir}/${p.file}`;
    if (!existsSync(file)) continue;
    const page = JSON.parse(readFileSync(file, 'utf8'));
    if (createHash('sha256').update(page.body).digest('hex') !== p.sha256) { counts.changed += 1; continue; }
    counts.pages += 1;
    const store = memoryStore();
    const rec = await checkPage({ pageId: `t2-${p.source}-${page.id}`, title: page.title, spaceId: 't2', version: 1, body: page.body }, { catalog, labels: labelService({ store, fetch: fakeDailyMed().fetch }), store, now: () => Date.parse('2026-12-03T00:00:00Z') });
    for (const f of rec.findings) {
      counts.findings += 1;
      const cls = classOf(f.verdict);
      counts[cls] = (counts[cls] ?? 0) + 1;
      alarms.push({ url: p.url, title: p.title, raw: f.raw, product: f.product?.name ?? null, verdict: f.verdict, code: f.code ?? null, excerpt: f.excerpt?.slice(0, 200) ?? null });
    }
  }
  // T2b: the same sentences on a medicine page. Each sentence with a number of
  // days near a storage word goes on a page titled for Enbrel, under one right
  // Enbrel line; anything flagged besides that line is a false alarm.
  const onMedicinePage = {};
  const medAlarms = [];
  const ENBREL = 'Enbrel single-dose prefilled syringes may be stored at room temperature for a maximum single period of 30 days.';
  for (const p of inputs.pages) {
    const file = `${cacheDir}/${p.file}`;
    if (!existsSync(file)) continue;
    const text = JSON.parse(readFileSync(file, 'utf8')).body.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');
    const tally = (onMedicinePage[p.source] ??= { sentences: 0, findings: 0, wrong: 0, manual: 0, right: 0, beyond: 0 });
    for (const sentence of hardSentences(text)) {
      tally.sentences += 1;
      const store = memoryStore();
      const rec = await checkPage({ pageId: `t2b-${p.source}-${tally.sentences}`, title: 'Enbrel standard response', spaceId: 't2b', version: 1, body: `<p>${esc(ENBREL)}</p><p>${esc(sentence)}</p>` }, { catalog, labels: labelService({ store, fetch: fakeDailyMed().fetch }), store, now: () => Date.parse('2026-12-03T00:00:00Z') });
      for (const f of rec.findings.filter((x) => !ENBREL.includes((x.excerpt ?? '').replace(/…/g, '').trim()))) {
        tally.findings += 1;
        const cls = classOf(f.verdict);
        tally[cls] = (tally[cls] ?? 0) + 1;
        medAlarms.push({ source: p.source, url: p.url, sentence: sentence.slice(0, 240), raw: f.raw, verdict: f.verdict, code: f.code ?? null });
      }
    }
  }
  return { counts, alarms, onMedicinePage, medAlarms };
}

/**
 * T3: manufacturers' own public US pages that give storage numbers, checked
 * against the live DailyMed label (the shipped copy only if DailyMed is down).
 * The truth is the label: a "wrong" is either Perse's miss or a page out of
 * date, and each one is read by hand before anything is said about it.
 */
export async function runT3(inputsFile, cacheDir, copy = null) {
  const inputs = JSON.parse(readFileSync(inputsFile, 'utf8'));
  const store = memoryStore();
  const labels = labelService({ store, fetch: (url, opts) => fetch(url, opts), copy });
  const counts = { pages: 0, changed: 0, numbers: 0, right: 0, wrong: 0, manual: 0, beyond: 0 };
  const rows = [];
  for (const p of inputs.pages) {
    const file = `${cacheDir}/${p.file}`;
    if (!existsSync(file)) continue;
    const page = JSON.parse(readFileSync(file, 'utf8'));
    if (createHash('sha256').update(page.body).digest('hex') !== p.sha256) { counts.changed += 1; continue; }
    counts.pages += 1;
    const rec = await checkPage({ pageId: `t3-${p.file}`, title: page.title, spaceId: 't3', version: 1, body: page.body }, { catalog, labels, store, now: () => Date.now() });
    for (const f of rec.findings) {
      counts.numbers += 1;
      const cls = classOf(f.verdict);
      counts[cls] = (counts[cls] ?? 0) + 1;
      rows.push({ source: p.source, url: p.url, raw: f.raw, product: f.product?.name ?? null, verdict: f.verdict, code: f.code ?? null, excerpt: f.excerpt?.slice(0, 220) ?? null, quote: f.quotes?.[0] ?? null, message: f.message?.slice(0, 300) ?? null });
    }
  }
  return { counts, rows };
}

/** Sentences of a page that give a number of days near a storage word. */
export function hardSentences(text) {
  return text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length <= 400 && HARD.test(s));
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
  const t2At = process.argv.indexOf('--t2');
  if (t2At > 0) {
    console.log = () => {};
    const t2 = await runT2(process.argv[t2At + 1]);
    console.log = log;
    writeFileSync(new URL('../results/open-tests/T2.json', import.meta.url), `${JSON.stringify({ test: 'T2: ordinary public Confluence pages; every finding is a false alarm', ran: new Date().toISOString().slice(0, 10), inputs: 'results/open-tests/T2-inputs.json', ...t2 }, null, 1)}\n`);
    console.log(`T2 ${JSON.stringify(t2.counts)}`);
    console.log(`T2b ${JSON.stringify(t2.onMedicinePage)}`);
    for (const a of t2.medAlarms) console.log(`MED-ALARM ${a.source} "${a.raw}" -> ${a.verdict} ${a.code ?? ''} | ${a.sentence}`);
    for (const a of t2.alarms) console.log(`ALARM ${a.url} "${a.raw}" ${a.product ?? '(no product)'} -> ${a.verdict} ${a.code ?? ''} | ${a.excerpt ?? ''}`);
  }
  const t3At = process.argv.indexOf('--t3');
  if (t3At > 0) {
    const copy = JSON.parse(readFileSync(new URL('../src/products/label-copy.json', import.meta.url), 'utf8'));
    net.waitMs = 1000;
    console.log = () => {};
    const t3 = await runT3(process.argv[t3At + 1], process.argv[t3At + 2], copy);
    console.log = log;
    writeFileSync(process.argv[t3At + 3], `${JSON.stringify({ test: 'T3: manufacturers\' public US storage pages vs the live DailyMed label', ran: new Date().toISOString().slice(0, 10), ...t3 }, null, 1)}\n`);
    console.log(`T3 ${JSON.stringify(t3.counts)}`);
  }
  if (process.argv.includes('--check') && t1.misses.length) process.exit(1);
}
