// Chart shorthand on real label text: each storage number in a label line is
// rewritten as charts write it ("14d", "2 weeks", "two weeks", "14-day"), and
// Perse must find it in the text and give the same answer as for the label's own wording.
// Usage: node scripts/selfcheck-shorthand.js <folder> [--out diffs.json]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSpl } from '../src/resolver/spl.js';
import { resolveClaim } from '../src/resolver/resolve.js';
import { findDurations } from '../src/resolver/durations.js';

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const word = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
const variants = (days) => {
  if (!Number.isInteger(days) || days < 1 || days > 99) return [];
  const v = [`${days}d`, `${days} d`, `${word(days)} days`, `${days}-day`];
  if (days % 7 === 0) v.push(`${days / 7} weeks`, `${days / 7} wks`);
  return v;
};

const [dir] = process.argv.slice(2);
const outAt = process.argv.indexOf('--out');
const counts = { numbers: 0, variants: 0, same: 0, differ: 0, missed: 0 };
const diffs = [];
for (const f of readdirSync(dir, { recursive: true }).filter((x) => x.endsWith('.xml'))) {
  let label;
  try { label = parseSpl(readFileSync(join(dir, f), 'utf8')); } catch { continue; }
  for (const line of label.lines) {
    for (const d of findDurations(line.quote)) {
      const vs = variants(d.days);
      if (!vs.length) continue;
      counts.numbers += 1;
      const base = resolveClaim({ text: line.quote, days: d.days }, label);
      for (const v of vs) {
        counts.variants += 1;
        const text = line.quote.slice(0, d.start) + v + line.quote.slice(d.end);
        // The app finds numbers in page text itself: a variant it cannot find is a silent miss.
        if (!findDurations(text).some((x) => x.start === d.start && Math.abs(x.days - d.days) < 1e-9)) {
          counts.missed += 1; diffs.push({ file: f, variant: v, text: text.slice(0, 220), missed: true }); continue;
        }
        const r = resolveClaim({ text, days: d.days }, label);
        if (r.status === base.status && r.code === base.code) counts.same += 1;
        else { counts.differ += 1; diffs.push({ file: f, variant: v, text: text.slice(0, 220), base: `${base.status}/${base.code}`, got: `${r.status}/${r.code}` }); }
      }
    }
  }
}
console.log(JSON.stringify(counts));
if (outAt > 0) writeFileSync(process.argv[outAt + 1], JSON.stringify(diffs, null, 1));
