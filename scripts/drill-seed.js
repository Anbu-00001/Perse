// A drill page for a made-up medical-information team, built from drill/facts.json and a seed.
// Each row is right or wrong by construction (the facts quote the label), so
// the answer key does not come from Perse's own code. The key's SHA-256 is
// printed so it can be committed before the page is created.
// Usage: node scripts/drill-seed.js --seed 42 --out <dir>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const seed = Number(arg('--seed', Date.now() % 100000));
const out = arg('--out', '.');
const facts = JSON.parse(readFileSync(new URL('../drill/facts.json', import.meta.url), 'utf8'));

// mulberry32: small, seeded, reproducible
let s = seed >>> 0;
const rand = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rand() * a.length)];
const words = { 10: 'ten', 14: 'fourteen', 28: 'twenty-eight', 30: 'thirty', 31: 'thirty-one', 42: 'forty-two', 56: 'fifty-six' };
const weeks = { 14: '2 weeks', 28: '4 weeks', 42: '6 weeks', 56: '8 weeks' };
const say = (n) => pick([`${n} days`, `${n} days`, `${n}d`, `${n}-day`, `up to ${n} days`, words[n] ? `${words[n]} days` : `${n} days`, weeks[n] ?? `${n} days`]);
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const rows = [];
for (const f of facts.facts) {
  // every fact once right and once wrong; a warm variant where the fact has one
  rows.push({ fact: f.key, product: f.product, form: f.form, storage: f.storage, days: f.right, expect: 'right' });
  rows.push({ fact: f.key, product: f.product, form: f.form, storage: f.storage, days: pick(f.wrong), expect: 'wrong' });
  if (f.warm) rows.push({ fact: f.key, product: f.product, form: f.form, storage: f.warm, days: f.right, expect: 'wrong', why: 'too warm' });
}
for (let i = rows.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
rows.forEach((r, i) => { r.row = i + 1; r.text = say(r.days); });

const body = [
  '<p>Acme medical information (a made-up company, for a Perse drill; not medical advice). Medicines out of the refrigerator: how long each may stay at room temperature.</p>',
  '<table><tbody><tr><th>Product</th><th>Form</th><th>Storage</th><th>Time</th></tr>',
  ...rows.map((r) => `<tr><td>${esc(r.product)}</td><td>${esc(r.form)}</td><td>${esc(r.storage)}</td><td>${esc(r.text)}</td></tr>`),
  '</tbody></table>',
  ...facts.decoys.map((d) => `<p>${esc(d)}</p>`),
].join('');
const title = `Acme medical information: room-temperature times (drill seed ${seed})`;
const key = { seed, title, made: new Date().toISOString(), rows: rows.map(({ row, fact, product, form, storage, days, text, expect, why }) => ({ row, fact, product, form, storage, days, text, expect, ...(why ? { why } : {}) })), decoys: facts.decoys.length };
mkdirSync(out, { recursive: true });
const keyText = `${JSON.stringify(key, null, 1)}\n`;
writeFileSync(join(out, `key-${seed}.json`), keyText);
writeFileSync(join(out, `page-${seed}.xhtml`), body);
console.log(JSON.stringify({ seed, rows: rows.length, title, keySha256: createHash('sha256').update(keyText).digest('hex') }));
