// Open test T2: ordinary public Confluence pages that say "days" near a
// storage word ("stored", "keep", "retention") but are not about medicines.
// Perse should find nothing to flag on them; each finding is a false alarm.
//
// The pages are not copied into this repo. This script fetches them into a
// cache folder outside it, and results/open-tests/T2-inputs.json keeps each
// page's URL and the SHA-256 of the body that was checked, so anyone can
// fetch the same pages and see whether they changed since.
//
//   node scripts/open-tests-fetch.js apache <cache-dir>          Apache wiki, via its public search API (2 s apart)
//   node scripts/open-tests-fetch.js heldout <cache-dir>         a second Apache set, other queries (held out)
//   node scripts/open-tests-fetch.js nci <cache-dir> <urls.txt>  NIH NCI wiki page URLs, 15 s apart (its robots.txt)
//   node scripts/open-tests-fetch.js list <cache-dir> <urls.txt> <source> <inputs.json>
//                                    any public pages, 3 s apart; kept only when they give a
//                                    number of days near a storage word (T3 keeps its list outside the repo)
//   node scripts/open-tests-fetch.js recheck <cache-dir> [inputs.json]   refetch every listed page (T2 list by default), report changed hashes, cache the unchanged ones
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';

// Node's default 250 ms per address times out on slow links where curl does not.
setDefaultAutoSelectFamilyAttemptTimeout(3000);

const UA = 'Perse open-test fetcher (one page at a time; robots.txt respected)';
const INPUTS = new URL('../results/open-tests/T2-inputs.json', import.meta.url);
const APACHE = 'https://cwiki.apache.org/confluence';
// Fixed queries, oldest pages first, so the sample does not drift with new pages.
export const APACHE_QUERIES = [
  'type=page AND text~"days" AND text~"stored" order by created asc',
  'type=page AND text~"days" AND text~"keep" order by created asc',
  'type=page AND text~"retention" AND text~"days" order by created asc',
  'type=page AND text~"kept for" AND text~"days" order by created asc',
  'type=page AND text~"expire" AND text~"days" order by created asc',
  'type=page AND text~"backup" AND text~"days" order by created asc',
  'type=page AND text~"room temperature" order by created asc',
  'type=page AND text~"refrigerator" order by created asc',
];
// Held out: different queries, fetched after the not-a-medicine rule was
// written from the first set, so its count is not tuned to these pages.
export const APACHE_HELDOUT = [
  'type=page AND text~"deleted after" AND text~"days" order by created asc',
  'type=page AND text~"purge" AND text~"days" order by created asc',
  'type=page AND text~"cleanup" AND text~"days" order by created asc',
  'type=page AND text~"expires after" order by created asc',
  'type=page AND text~"stored for" AND text~"weeks" order by created asc',
  'type=page AND text~"retained for" order by created asc',
  'type=page AND text~"older than" AND text~"days" order by created asc',
  'type=page AND text~"archive" AND text~"days" order by created asc',
  'type=page AND text~"expiry" AND text~"days" order by created asc',
  'type=page AND text~"kept for" AND text~"weeks" order by created asc',
];
// A page is kept only when it has a number of days or weeks within 80
// characters of a storage word: the sentences Perse has to leave alone.
export const HARD = /\b(?:stor(?:e|ed|age|ing)|keep|kept|retain(?:ed)?|retention|expire[sd]?|refrigerat\w*|room temperature)\b[^.<]{0,80}?\b\d+\s*(?:days?|weeks?)\b|\b\d+\s*(?:days?|weeks?)\b[^.<]{0,80}?\b(?:stor(?:e|ed|age|ing)|keep|kept|retain(?:ed)?|retention|expire[sd]?|refrigerat\w*|room temperature)\b/i;
const PER_QUERY = 25;
const PAGES_PER_QUERY = 4; // up to 100 results per query

const sha = (s) => createHash('sha256').update(s).digest('hex');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json, text/html' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

/** The page body of a Confluence Server/DC page as served to a browser. */
export function mainContent(html) {
  const start = html.search(/<div[^>]*id="main-content"[^>]*>/);
  if (start < 0) return null;
  // Walk nested divs to the matching close.
  const re = /<div\b|<\/div>/g;
  re.lastIndex = start + 1;
  let depth = 1;
  let m;
  while ((m = re.exec(html))) {
    depth += m[0] === '</div>' ? -1 : 1;
    if (depth === 0) return html.slice(html.indexOf('>', start) + 1, m.index);
  }
  return null;
}

/** A public web page's own content: <main> if it has one, else <body>, without scripts, styles, navigation, header or footer. */
export function pageContent(html) {
  const main = html.match(/<main\b[^>]*>([\s\S]*)<\/main>/i)?.[1] ?? html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  return main.replace(/<(script|style|noscript|nav|header|footer|svg)\b[\s\S]*?<\/\1>/gi, '');
}

const titleOf = (html) => (html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').replace(/\s+/g, ' ').trim();

function readInputs() {
  return existsSync(INPUTS) ? JSON.parse(readFileSync(INPUTS, 'utf8')) : { test: 'T2: ordinary public Confluence pages; every finding is a false alarm', pages: [] };
}

function save(cache, page, inputs) {
  const file = `${page.source}-${page.id}.json`;
  writeFileSync(join(cache, file), `${JSON.stringify(page)}\n`);
  inputs.pages = inputs.pages.filter((p) => p.url !== page.url);
  inputs.pages.push({ source: page.source, url: page.url, title: page.title, fetched: page.fetched, sha256: sha(page.body), file });
}

async function apache(cache, queries = APACHE_QUERIES, source = 'apache') {
  const inputs = readInputs();
  const seen = new Set();
  let fetched = 0;
  inputs.pages = inputs.pages.filter((p) => p.source !== source);
  for (const cql of queries) for (let n = 0; n < PAGES_PER_QUERY; n += 1) {
    const url = `${APACHE}/rest/api/content/search?${new URLSearchParams({ cql, start: String(n * PER_QUERY), limit: String(PER_QUERY), expand: 'body.storage' })}`;
    const data = await (await get(url)).json();
    for (const r of data.results ?? []) {
      if (seen.has(r.id) || (source !== 'apache' && inputs.pages.some((p) => p.url.endsWith(`pageId=${r.id}`)))) continue;
      seen.add(r.id);
      const body = r.body?.storage?.value ?? '';
      fetched += 1;
      if (!HARD.test(body.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' '))) continue;
      save(cache, { source, id: r.id, url: `${APACHE}/pages/viewpage.action?pageId=${r.id}`, title: r.title, fetched: new Date().toISOString().slice(0, 10), query: cql, body }, inputs);
    }
    console.log(`apache: ${data.results?.length ?? 0} pages for ${cql} (from ${n * PER_QUERY})`);
    await wait(2000);
    if ((data.results?.length ?? 0) < PER_QUERY) break;
  }
  inputs[source] = { queries, perQuery: PER_QUERY * PAGES_PER_QUERY, fetched, kept: inputs.pages.filter((p) => p.source === source).length, rule: HARD.source };
  return inputs;
}

const NCI_ALLOWED = /^https:\/\/wiki\.nci\.nih\.gov\/spaces\/[^/]+\/pages\//;

async function nci(cache, listFile) {
  const inputs = readInputs();
  const urls = readFileSync(listFile, 'utf8').split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));
  for (const [i, url] of urls.entries()) {
    if (!NCI_ALLOWED.test(url)) { console.log(`skip (robots.txt): ${url}`); continue; }
    if (i) await wait(15000);
    try {
      const html = await (await get(url)).text();
      const body = mainContent(html);
      if (!body) { console.log(`no page body: ${url}`); continue; }
      const id = url.match(/\/pages\/(\d+)/)?.[1] ?? sha(url).slice(0, 12);
      save(cache, { source: 'nci', id, url, title: titleOf(html), fetched: new Date().toISOString().slice(0, 10), body }, inputs);
      console.log(`nci: ${url}`);
    } catch (e) { console.log(`failed: ${e.message}`); }
  }
  return inputs;
}

async function list(cache, listFile, source, inputsFile) {
  const out = existsSync(inputsFile) ? JSON.parse(readFileSync(inputsFile, 'utf8')) : { pages: [] };
  out.pages = out.pages.filter((p) => p.source !== source);
  const urls = readFileSync(listFile, 'utf8').split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('#'));
  let fetched = 0;
  for (const [i, url] of urls.entries()) {
    if (i) await wait(3000);
    try {
      const html = await (await get(url)).text();
      fetched += 1;
      const body = pageContent(html);
      if (!HARD.test(body.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' '))) continue;
      const id = sha(url).slice(0, 12);
      const file = `${source}-${id}.json`;
      writeFileSync(join(cache, file), `${JSON.stringify({ source, id, url, title: titleOf(html), fetched: new Date().toISOString().slice(0, 10), body })}\n`);
      out.pages.push({ source, url, title: titleOf(html), fetched: new Date().toISOString().slice(0, 10), sha256: sha(body), file });
    } catch (e) { console.log(`failed: ${e.message}`); }
  }
  out[source] = { listed: urls.length, fetched, kept: out.pages.filter((p) => p.source === source).length, rule: HARD.source };
  out.pages.sort((a, b) => a.url.localeCompare(b.url));
  writeFileSync(inputsFile, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`${source}: ${fetched} fetched, ${out[source].kept} kept -> ${inputsFile}`);
}

async function recheck(cache, inputsFile) {
  const inputs = inputsFile ? JSON.parse(readFileSync(inputsFile, 'utf8')) : readInputs();
  mkdirSync(cache, { recursive: true });
  let changed = 0;
  for (const p of inputs.pages) {
    await wait(p.source === 'nci' ? 15000 : 2000);
    let body;
    if (p.source === 'nci') body = mainContent(await (await get(p.url)).text());
    else if (/pageId=\d+/.test(p.url)) {
      const id = p.url.match(/pageId=(\d+)/)[1];
      body = (await (await get(`${APACHE}/rest/api/content/${id}?expand=body.storage`)).json()).body.storage.value;
    } else body = pageContent(await (await get(p.url)).text()); // T3: a drug maker's page
    if (sha(body ?? '') !== p.sha256) { changed += 1; console.log(`changed since ${p.fetched}: ${p.url}`); }
    // Refill the cache, so T2 can be run again on the pages as they were listed.
    else writeFileSync(join(cache, p.file), `${JSON.stringify({ source: p.source, id: p.file.replace(/^[a-z]+-|\.json$/g, ''), url: p.url, title: p.title, fetched: p.fetched, body })}\n`);
  }
  console.log(`${inputs.pages.length - changed} of ${inputs.pages.length} pages unchanged`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [mode, cache, list_] = process.argv.slice(2);
  if (!mode || !cache) { console.log('usage: open-tests-fetch.js apache|nci|recheck <cache-dir> [urls.txt]'); process.exit(2); }
  mkdirSync(cache, { recursive: true });
  if (mode === 'recheck') await recheck(cache, list_);
  else if (mode === 'list') await list(cache, list_, process.argv[5], process.argv[6]);
  else {
    const inputs = mode === 'apache' ? await apache(cache) : mode === 'heldout' ? await apache(cache, APACHE_HELDOUT, 'heldout') : await nci(cache, list_);
    inputs.pages.sort((a, b) => a.url.localeCompare(b.url));
    mkdirSync(new URL('../results/open-tests/', import.meta.url), { recursive: true });
    writeFileSync(INPUTS, `${JSON.stringify(inputs, null, 1)}\n`);
    console.log(`${inputs.pages.length} pages listed in results/open-tests/T2-inputs.json`);
  }
}
