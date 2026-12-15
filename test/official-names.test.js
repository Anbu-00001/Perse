// Critical judge 14: 19 of 180 medicines were not known by the official US name
// their own label prints ("rozanolixizumab-noli"), and "after the vials left the
// refrigerator" was read as time in the refrigerator.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import labelCopy from '../src/products/label-copy.json' with { type: 'json' };

const entries = JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8'));
const catalog = buildCatalog(entries);
const RYSTIGGO = entries.find((e) => e.key === 'rystiggo').setId;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('every official name a label prints for its generic ("adalimumab-ryvk") is in the catalogue', () => {
  const titles = new Map();
  for (const p of Object.values(labelCopy.products)) for (const v of p.versions) if (v.label) titles.set(v.label.setId, `${titles.get(v.label.setId) ?? ''} ${v.label.title ?? ''} ${(v.label.nameText ?? '').slice(0, 800)}`);
  const missing = [];
  let seen = 0;
  for (const e of entries) {
    const known = new Set([...e.names, ...e.generics].map((n) => n.toLowerCase()));
    for (const g of e.generics) {
      if (/-[a-z]{4}$/i.test(g)) continue;
      for (const m of (titles.get(e.setId) ?? '').matchAll(new RegExp(`\\b${esc(g)}-[a-z]{4}\\b`, 'gi'))) {
        seen += 1;
        if (!known.has(m[0].toLowerCase())) missing.push(`${e.key}: ${m[0]}`);
      }
    }
  }
  assert.ok(seen >= 38, `only ${seen} official names found in the label copy`);
  assert.deepEqual([...new Set(missing)], []);
});

async function verdicts(text) {
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const deps = { catalog, labels: labelService({ store, fetch: async () => { throw new Error('offline'); }, copy: labelCopy }), store, now: Date.now };
  const rec = await checkPage({ pageId: 'x', title: 'Notes', body: `<p>${text}</p>` }, deps);
  return rec.findings.map((f) => [f.product?.setId === RYSTIGGO ? 'RYSTIGGO' : f.product?.name ?? null, f.verdict, f.direction ?? null, f.labelDays ?? null]);
}

test('the official name finds its medicine: a 30-day vial the label cut to 20 is a patient risk', async () => {
  assert.deepEqual(await verdicts('Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days.'), [['RYSTIGGO', 'stale', 'looser_than_label', 20]]);
});

test('a name two labels share stays two products', async () => {
  const [[, verdict]] = await verdicts('Denosumab-bnht syringes keep 14 days at room temperature.');
  assert.equal(verdict, 'current');
});

test('"after it left the refrigerator" is time out of the refrigerator', async () => {
  assert.deepEqual(await verdicts('Discard rozanolixizumab-noli vials 30 days after the vials left the refrigerator.'), [['RYSTIGGO', 'stale', 'looser_than_label', 20]]);
  assert.deepEqual((await verdicts('Discard Prolia 14 days after leaving the fridge.')).map((r) => r[1]), ['stale']);
});
