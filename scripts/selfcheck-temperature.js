// Temperature spellings on real label text: each "77°F" / "25°C" in a label
// line is rewritten as charts write it ("77 F", "77F", "77 degrees F",
// "77 deg F", "77° F", "77ºF") and Perse must read the same limits.
// Usage: node scripts/selfcheck-temperature.js <folder> [--out diffs.json]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSpl } from '../src/resolver/spl.js';
import { findCeilings } from '../src/resolver/temperature.js';
import { detectCondition } from '../src/resolver/conditions.js';

const TEMP = /(\d{2,3}(?:\.\d)?)\s*°\s*([CF])\b/g;
const SPELL = [(n, u) => `${n} ${u}`, (n, u) => `${n}${u}`, (n, u) => `${n} degrees ${u}`, (n, u) => `${n} deg ${u}`, (n, u) => `${n}° ${u}`, (n, u) => `${n}º${u}`];
// The limits read, and the condition (fridge / room temperature) read.
const key = (t) => `${findCeilings(t).map((x) => Math.round(x.c)).sort().join(',')}|${detectCondition(t).temp}`;

const [dir] = process.argv.slice(2);
const outAt = process.argv.indexOf('--out');
const counts = { lines: 0, variants: 0, same: 0, differ: 0 };
const diffs = [];
for (const f of readdirSync(dir, { recursive: true }).filter((x) => x.endsWith('.xml'))) {
  let label;
  try { label = parseSpl(readFileSync(join(dir, f), 'utf8')); } catch { continue; }
  for (const { quote } of label.lines) {
    const base = key(quote);
    if (!TEMP.test(quote)) continue;
    TEMP.lastIndex = 0;
    counts.lines += 1;
    SPELL.forEach((spell, i) => {
      const text = quote.replace(TEMP, (_, n, u) => spell(n, u));
      counts.variants += 1;
      const got = key(text);
      if (got === base) counts.same += 1;
      else { counts.differ += 1; diffs.push({ file: f, spelling: i, base, got, text: text.slice(0, 200) }); }
    });
  }
}
console.log(JSON.stringify(counts));
if (outAt > 0) writeFileSync(process.argv[outAt + 1], JSON.stringify(diffs, null, 1));
