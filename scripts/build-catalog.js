// Builds src/products/default-catalog.json from label XML files:
//   node scripts/build-catalog.js <labels dir> [<labels dir> ...]
// Each dir holds <product>/vNNNN_*.xml; the newest file of each product is read
// for its set id, title and brand names.

import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { DOMParser } from '@xmldom/xmldom';
import { namesFromLabelXml } from '../src/products/catalog.js';

const dirs = process.argv.slice(2);
const newest = new Map();
for (const d of dirs) {
  for (const p of readdirSync(d)) {
    if (p.startsWith('_') || !existsSync(join(d, p)) ) continue;
    let files;
    try { files = readdirSync(join(d, p)).filter((f) => /^v\d+_.*\.xml$/.test(f)); } catch { continue; }
    for (const f of files) {
      const v = Number(f.slice(1, 5));
      if (!newest.has(p) || newest.get(p).v < v) newest.set(p, { v, path: join(d, p, f) });
    }
  }
}
const out = [];
for (const [key, { path }] of [...newest].sort()) {
  const xml = readFileSync(path, 'utf8');
  if (/<!ENTITY/i.test(xml)) continue;
  const doc = new DOMParser({ onError: () => {} }).parseFromString(xml, 'text/xml');
  const setId = doc.getElementsByTagName('setId')[0]?.getAttribute('root');
  // Brand names, minus diluents, plus each name without its device word
  // ("Humalog Mix50/50 KwikPen" -> "Humalog Mix50/50").
  const DEVICE = /\s*(?:Junior\s*)?(?:KwikPen|Kwik Pen|Tempo Pen|SoloStar|Solostar|Max|FlexPen|FlexTouch|Pen)$/i;
  const raw = namesFromLabelXml(doc).filter((n) => !/diluent|diluting|medium/i.test(n));
  const names = [...new Set([...raw, ...raw.map((n) => n.replace(DEVICE, '').trim()).filter((n) => n.length >= 3)])];
  if (setId && names.length) out.push({ key, setId, names });
}
// Two labels sharing a brand name (e.g. two set ids for one product) would make
// that name ambiguous: keep the name on neither and report it.
const owners = new Map();
for (const e of out) for (const n of e.names) owners.set(n.toLowerCase(), [...(owners.get(n.toLowerCase()) ?? []), e.key]);
// A repackager's copy of a label (key ending _asm) gives way to the maker's label.
for (const [n, ks] of owners) {
  const main = [...new Set(ks)].filter((k) => !k.endsWith('_asm'));
  if (main.length === 1) owners.set(n, main);
}
const clash = [...owners].filter(([, ks]) => new Set(ks).size > 1);
for (const e of out) e.names = e.names.filter((n) => { const o = [...new Set(owners.get(n.toLowerCase()))]; return o.length === 1 && o[0] === e.key; });
const kept = out.filter((e) => e.names.length);
writeFileSync(new URL('../src/products/default-catalog.json', import.meta.url), JSON.stringify(kept, null, 1) + '\n');
console.log(`${kept.length} products; names dropped as shared: ${clash.map(([n, ks]) => `${n} (${ks.join('/')})`).join(', ') || 'none'}`);
