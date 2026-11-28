// Self-check on real labels: every storage line Perse reads from a label is
// fed back as if a page had copied it word for word. Such a number must never
// be called wrong ("mismatch"); "current" or "needs manual verification" are
// both acceptable. Labels are read from a folder of DailyMed SPL XML files.
// Usage: node scripts/selfcheck-labels.js <folder> [--out mismatches.json]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSpl } from '../src/resolver/spl.js';
import { resolveClaim, STATUS } from '../src/resolver/resolve.js';

const [dir] = process.argv.slice(2);
const outAt = process.argv.indexOf('--out');
const counts = { labels: 0, parseErrors: 0, labelsWithLines: 0, lines: 0, numbers: 0, [STATUS.CURRENT]: 0, [STATUS.NEEDS_MANUAL]: 0, [STATUS.MISMATCH]: 0, thrown: 0 };
const bad = [];
for (const f of readdirSync(dir, { recursive: true }).filter((x) => x.endsWith('.xml'))) {
  counts.labels += 1;
  let label;
  try { label = parseSpl(readFileSync(join(dir, f), 'utf8')); } catch (e) { counts.parseErrors += 1; bad.push({ file: f, error: String(e.message) }); continue; }
  if (label.lines.length) counts.labelsWithLines += 1;
  for (const line of label.lines) {
    counts.lines += 1;
    for (const days of new Set(line.values)) {
      counts.numbers += 1;
      try {
        const r = resolveClaim({ text: line.quote, days }, label);
        counts[r.status] += 1;
        if (r.status === STATUS.MISMATCH) bad.push({ file: f, title: label.title.slice(0, 60), quote: line.quote, days, code: r.code, message: r.message.slice(0, 300) });
      } catch (e) {
        counts.thrown += 1;
        bad.push({ file: f, quote: line.quote, days, error: String(e.message) });
      }
    }
  }
}
console.log(JSON.stringify(counts));
if (outAt > 0) writeFileSync(process.argv[outAt + 1], JSON.stringify(bad, null, 1));
