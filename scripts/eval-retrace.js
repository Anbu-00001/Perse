// Runs the form resolver over a set of chart rows and counts how often it
// agrees with each row's recorded verdict. In our sets those verdicts were
// made by a separate AI model that read only label sentences; no pharmacist
// checked them.
// The rows file is kept outside this repo; pass its path.
//
//   node scripts/eval-retrace.js --rows verdicts.csv --labels <dir> [--labels <dir>] [--out results.csv] [--map "<product prefix>=<label_dir>"]
// --map fixes rows whose label_dir points at the wrong label (e.g. a U-500 row paired with the U-100 label).
//
// Each labels dir holds <label_dir>/vNNNN_YYYY-MM-DD.xml; the newest version is used.
// Verdict codes in the rows: V1 matches the current label; V2 matches only an
// older version; V3 matches another line; V4 matches no version.

import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSpl, resolveClaim, STATUS } from '../src/resolver/index.js';
import { checkTemperature } from '../src/resolver/temperature.js';

const args = process.argv.slice(2);
const opt = (k) => args.flatMap((a, i) => (a === k ? [args[i + 1]] : []));
const [rowsPath] = opt('--rows');
const labelDirs = opt('--labels');
const [outPath] = opt('--out');
const remap = opt('--map').map((m) => m.split('='));
if (!rowsPath || !labelDirs.length) {
  console.error('usage: --rows verdicts.csv --labels <dir> [--labels <dir>] [--out results.csv]');
  process.exit(2);
}

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const cache = new Map();
function labelFor(dir) {
  if (cache.has(dir)) return cache.get(dir);
  const files = labelDirs
    .map((d) => join(d, dir))
    .filter(existsSync)
    .flatMap((d) => readdirSync(d).filter((f) => /^v\d+_.*\.xml$/.test(f)).map((f) => join(d, f)));
  files.sort((a, b) => Number(a.match(/v(\d+)_[^/]*$/)[1]) - Number(b.match(/v(\d+)_[^/]*$/)[1]));
  const label = files.length ? parseSpl(readFileSync(files.at(-1), 'utf8')) : null;
  cache.set(dir, label);
  return label;
}

const rows = parseCsv(readFileSync(rowsPath, 'utf8'));
const out = [];
const tally = {};
const bump = (k) => { tally[k] = (tally[k] ?? 0) + 1; };

for (const row of rows) {
  const days = Number(row.claim_days);
  const dir = remap.find(([prefix]) => row.product.startsWith(prefix))?.[1] ?? row.label_dir;
  const label = labelFor(dir);
  let r;
  if (!label || !Number.isFinite(days)) {
    r = { status: 'no_label', code: label ? 'NO_NUMBER' : 'NO_LABEL', message: '' };
  } else {
    r = resolveClaim({ text: `${row.product} | ${row.claim_quote}`, days }, label);
    // --temperature: a matching number with a warmer limit than the label is flagged too.
    const t = args.includes('--temperature') && r.status === STATUS.CURRENT ? checkTemperature({ text: `${row.product} | ${row.claim_quote}` }, label, (r.forms ?? []).flatMap((f) => (f.lines ?? []).map((l) => l.quote))) : null; // same matched lines as the app
    if (t) r = { status: STATUS.MISMATCH, code: 'WARMER_THAN_LABEL', message: t.message };
  }
  const truthCurrent = row.verdict === 'V1';
  let outcome;
  if (r.status === STATUS.CURRENT) outcome = truthCurrent ? 'agree_current' : 'WRONGLY_CURRENT';
  else if (r.status === STATUS.MISMATCH) outcome = truthCurrent ? 'false_alarm' : 'agree_flagged';
  else if (r.status === STATUS.NEEDS_MANUAL) outcome = 'needs_manual';
  else outcome = r.status;
  bump(outcome);
  bump(`code:${r.code}`);
  out.push({ row_id: row.row_id, product: row.product, form: row.form, condition: row.condition, days, verdict: row.verdict, label_dir: dir, label_version: label?.version ?? '', status: r.status, code: r.code, outcome, message: r.message ?? '' });
}

const n = rows.length;
const pct = (k) => `${tally[k] ?? 0} (${(((tally[k] ?? 0) / n) * 100).toFixed(1)}%)`;
console.log(`rows: ${n}`);
for (const k of ['agree_current', 'agree_flagged', 'needs_manual', 'false_alarm', 'WRONGLY_CURRENT', 'no_label']) console.log(`${k.padEnd(16)} ${pct(k)}`);
console.log('codes:', Object.entries(tally).filter(([k]) => k.startsWith('code:')).map(([k, v]) => `${k.slice(5)}=${v}`).join(' '));
if (outPath) {
  const cols = Object.keys(out[0]);
  const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  writeFileSync(outPath, [cols.join(','), ...out.map((o) => cols.map((c) => esc(o[c])).join(','))].join('\n') + '\n');
  console.log(`per-row results: ${outPath}`);
}
process.exitCode = tally.WRONGLY_CURRENT ? 1 : 0;
