// Adds products to src/products/default-catalog.json from a list of DailyMed set ids:
//   node scripts/widen-catalog.js <ids.txt> <xml dir> [--dry]
// Each label's current XML is saved in <xml dir>/<setId>.xml (reused when present),
// and its names are read with the same code as build-catalog.js and "Add a product".
// Products already in the catalog keep every name they have. A name a new label
// shares with a product already in the catalog, or with another new label, goes to
// no new label (it would be ambiguous), nor does a generic name or one that starts
// with it; a new label left with no name is skipped.
import net from 'node:net';
net.setDefaultAutoSelectFamilyAttemptTimeout(2000);
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DOMParser } from '@xmldom/xmldom';
import { entryFromLabelDoc } from '../src/products/catalog.js';
import { currentLabelXml } from '../src/dailymed/client.js';

const [idsFile, dir] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const dry = process.argv.includes('--dry');
if (!idsFile || !dir) { console.error('usage: node scripts/widen-catalog.js <ids.txt> <xml dir> [--dry]'); process.exit(2); }
mkdirSync(dir, { recursive: true });
const CATALOG = new URL('../src/products/default-catalog.json', import.meta.url);
const catalog = JSON.parse(readFileSync(CATALOG, 'utf8'));
const known = new Set(catalog.map((e) => e.setId));
const ids = [...new Set(readFileSync(idsFile, 'utf8').split(/\s+/).filter(Boolean))].filter((id) => !known.has(id));

const fresh = [];
const failed = [];
for (const setId of ids) {
  const file = join(dir, `${setId}.xml`);
  try {
    if (!existsSync(file)) {
      writeFileSync(file, await currentLabelXml(fetch, setId));
      await new Promise((r) => setTimeout(r, 300));
    }
    const xml = readFileSync(file, 'utf8');
    if (/<!ENTITY/i.test(xml)) { failed.push(`${setId} (entity)`); continue; }
    const e = entryFromLabelDoc(new DOMParser({ onError: () => {} }).parseFromString(xml, 'text/xml'), null);
    if (e) fresh.push(e); else failed.push(`${setId} (no names)`);
  } catch (err) {
    failed.push(`${setId} (${String(err.message).slice(0, 60)})`);
  }
}

const lower = (n) => n.toLowerCase();
const taken = new Set(catalog.flatMap((e) => e.names.map(lower)));
const count = new Map();
for (const e of fresh) for (const n of new Set(e.names.map(lower))) count.set(n, (count.get(n) ?? 0) + 1);
const keys = new Set(catalog.map((e) => e.key));
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const added = [];
const generic = new Set([...catalog, ...fresh].flatMap((e) => (e.generics ?? []).map(lower)));
const dropped = [];
for (const e of fresh) {
  // A generic name, or one that starts with it ("Insulin Lispro KwikPen"), stays with the family check.
  const isGeneric = (n) => [...generic].some((g) => lower(n) === g || lower(n).startsWith(`${g} `));
  const names = e.names.filter((n) => !taken.has(lower(n)) && count.get(lower(n)) === 1 && !isGeneric(n));
  dropped.push(...e.names.filter((n) => !names.includes(n)));
  if (!names.length) continue;
  let key = slug(names[0]);
  for (let i = 2; keys.has(key); i += 1) key = `${slug(names[0])}_${i}`;
  keys.add(key);
  added.push({ key, setId: e.setId, names, generics: e.generics });
}
const out = [...catalog, ...added].sort((a, b) => a.key.localeCompare(b.key));
if (!dry) writeFileSync(CATALOG, JSON.stringify(out, null, 1) + '\n');
console.log(`${ids.length} new set ids; ${added.length} products added (${out.length} in all); ${fresh.length - added.length} left with no unshared name; ${failed.length} failed`);
console.log(`added: ${added.map((e) => e.key).join(', ')}`);
if (failed.length) console.log(`failed: ${failed.join(', ')}`);
console.log(`names dropped as shared: ${[...new Set(dropped)].length}`);
