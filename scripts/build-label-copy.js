// Builds Perse's dated copy of DailyMed: for every product in the default
// catalog, the storage lines of every label version DailyMed lists. Perse uses
// the copy when DailyMed is slow or down, and says so on every verdict it
// gives from it. Anyone can rerun this and compare the hash.
//
//   node scripts/build-label-copy.js --plan
//       count the versions only (one history request per product)
//   node scripts/build-label-copy.js [--only key,key] [--pause-ms 300]
//       fetch and parse; resumable: versions already in the copy are kept
//   node scripts/build-label-copy.js --refresh-current
//       also read each current version again, after the label parser has changed
//   node scripts/build-label-copy.js --only key --refresh-all
//       read every version of those products again (a parser change that reaches old versions)
//
// Output: src/products/label-copy.json and src/products/label-copy.sha256.
// Source: National Library of Medicine, DailyMed. Labels are submitted to the
// FDA by the companies that make the medicines.
import net from 'node:net';
// Node tries each DailyMed address for only 250 ms by default; on slow networks
// every try times out while curl works (as in scripts/check-page.js).
net.setDefaultAutoSelectFamilyAttemptTimeout(2000);
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { versionHistory, archivedVersionXml, currentLabelXml } from '../src/dailymed/client.js';
import { parseSpl } from '../src/resolver/spl.js';
import { copyEntry, copyLookup, COPY_FORMAT } from '../src/app/labelcopy.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name, d) => (args.includes(name) ? args[args.indexOf(name) + 1] : d);
const OUT = new URL('../src/products/label-copy.json', import.meta.url);
const HASH = new URL('../src/products/label-copy.sha256', import.meta.url);
const pauseMs = Number(value('--pause-ms', 300));
const only = value('--only', '') ? new Set(value('--only', '').split(',')) : null;
const pause = () => new Promise((r) => { setTimeout(r, pauseMs); });
const products = defaultCatalog.filter((e) => !only || only.has(e.key));

if (flag('--plan')) {
  let total = 0;
  for (const e of products) {
    const listed = await versionHistory(fetch, e.setId);
    total += listed.length;
    console.log(`${e.key}\t${listed.length}`);
    await pause();
  }
  console.log(`total\t${total}`);
  process.exit(0);
}

const copy = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { format: COPY_FORMAT, products: {} };
const save = () => {
  copy.builtAt = new Date().toISOString().slice(0, 10);
  copy.source = 'National Library of Medicine, DailyMed (dailymed.nlm.nih.gov). Labels are submitted to the FDA by the companies that make the medicines.';
  const text = `${JSON.stringify(copy, null, 0)}\n`;
  writeFileSync(OUT, text);
  const sha = createHash('sha256').update(text).digest('hex');
  writeFileSync(HASH, `${sha}  src/products/label-copy.json\n`);
  return sha;
};

let fetched = 0;
for (const e of products) {
  const listed = await versionHistory(fetch, e.setId);
  const have = copy.products[e.setId] ?? { key: e.key, versions: [] };
  const known = new Map(have.versions.map((v) => [v.version, v]));
  const top = Math.max(...listed.map((v) => v.version));
  if (flag('--refresh-current') && known.has(top)) {
    // Older versions that shared the current version's lines keep their own copy of them.
    const kept = copyLookup(copy);
    for (const v of have.versions) if (v.sameAs === top) known.set(v.version, { version: v.version, publishedDate: v.publishedDate, label: kept.version(e.setId, v.version).label });
    known.delete(top);
  }
  if (flag('--refresh-all')) known.clear();
  const parsed = [];
  for (const v of listed) {
    if (known.has(v.version)) { parsed.push({ ...known.get(v.version), publishedDate: v.publishedDate }); continue; }
    let xml = null;
    try {
      xml = v.version === top ? await currentLabelXml(fetch, e.setId) : await archivedVersionXml(fetch, e.setId, v.version);
    } catch (err) {
      console.error(`${e.key} v${v.version}: ${String(err.message).slice(0, 80)}`);
    }
    fetched += 1;
    parsed.push(xml ? { version: v.version, publishedDate: v.publishedDate, label: parseSpl(xml) } : { version: v.version, publishedDate: v.publishedDate, missing: true });
    await pause();
  }
  copy.products[e.setId] = copyEntry(e.key, parsed);
  const sha = save();
  console.log(`${e.key}: ${listed.length} versions (${fetched} fetched so far), copy ${sha.slice(0, 12)}`);
}
console.log(`done: ${fetched} files fetched; sha256 in src/products/label-copy.sha256`);
