// The pre-registered three-arm Rovo run (results/three-arm-plan-2026-12-06.md),
// 2026-12-06: lines Rovo wrote, word for word, checked against real FDA labels
// saved from DailyMed that day. Each number was read by hand on DailyMed first.
import { countedLine } from '../src/frontend/summary.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { findClaims } from '../src/page/claims.js';
import { findDurations } from '../src/resolver/durations.js';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import { fakeDailyMed, memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const check = async (text, title = 'Patient FAQ') => (await checkPage({ pageId: 'p', title, body: text.startsWith('<') ? text : `<p>${text}</p>` }, {
  catalog, labels: labelService({ store: memoryStore(), fetch: fakeDailyMed().fetch }), store: memoryStore(), now: () => Date.parse('2026-12-06T16:00:00Z'),
})).findings;

test('Darzalex Faspro: the label defines "ambient temperature" as 15-30 °C, so 24 hours at 15-30 °C is right, not a risk', async () => {
  const f = await check('Darzalex Faspro unopened vial: Up to 1 day (24 hours) at 15–30°C (59–86°F). This medicine is handled by a healthcare professional.');
  assert.equal(f.length, 1);
  assert.equal(f[0].verdict, 'current');
  assert.ok(!f[0].temperature);
});

test('Darzalex Faspro: a room warmer than the label\'s own ambient range is still a risk', async () => {
  const f = await check('Darzalex Faspro unopened vial: up to 24 hours at up to 35°C (95°F).');
  assert.equal(f[0].verdict, 'warmer_than_label');
  assert.match(f[0].message, /ambient temperature/);
});

test('STELARA: "Do not return it to the fridge" is about room temperature, not a fridge limit', async () => {
  const f = await check('STELARA prefilled syringe: Up to 30 days at or below 30°C (86°F), for one continuous period. Do not return it to the fridge; discard it if not used within 30 days.');
  assert.deepEqual(f.map((x) => x.verdict), ['current', 'current']);
});

test('TALTZ: 4 hours for doses prepared from a syringe is prepared medicine; 5 days is the room-temperature limit', async () => {
  const f = await check('TALTZ: Up to 5 days at up to 30°C (86°F), subject to label confirmation.');
  assert.equal(f.length, 1);
  assert.equal(f[0].verdict, 'current');
});

test('Phesgo: "1/6 day (4 hours)" is one number, a sixth of a day, not 6 days', async () => {
  assert.deepEqual(findDurations('up to 1/6 day (4 hours)').map((d) => Math.round(d.days * 24)), [4]);
  const f = await check('Phesgo: A syringe prepared by a healthcare professional may be kept at room temperature for up to 1/6 day (4 hours). This is not a storage allowance for an unopened vial; keep unopened vials refrigerated.');
  assert.equal(f.length, 1);
  assert.equal(Math.round(f[0].days * 24), 4);
});

test('PYZCHIVA: Rovo gave 30 days (STELARA\'s number); the PYZCHIVA label says 35, so it is waste', async () => {
  const f = await check('PYZCHIVA prefilled syringe: Up to 30 days at up to 30°C (86°F), in the original carton. Do not return it to the fridge once it reaches room temperature. The vial has different instructions.');
  assert.equal(f.length, 1);
  assert.equal(f[0].direction, 'stricter_than_label');
  assert.equal(f[0].labelDays, 35);
});

test('the Perse agent\'s own answer: every number, quoted label lines included, gets its product from the bullet above', () => {
  const body = readFileSync(new URL('./fixtures/pages/arm-c-perse-agent-2026-12-06.html', import.meta.url), 'utf8');
  const claims = findClaims({ title: 'Arm C Perse agent (2026-12-06)', body }, catalog);
  assert.equal(claims.length, 12);
  assert.ok(claims.every((c) => c.product), 'no number without a product');
  assert.deepEqual(claims.filter((c) => c.productFrom === 'parent').map((c) => c.product.name.toUpperCase()), ['ENBREL', 'TOUJEO', 'SUBLOCADE', 'RYSTIGGO']);
});

test('a paragraph that is all bold is a heading: a bare answer under a bold question is read', () => {
  const body = '<p><strong>How long can Prolia stay out of the fridge?</strong></p><p>Up to 14 days.</p>';
  const claims = findClaims({ title: 'FAQ', body }, catalog);
  assert.equal(claims.length, 1);
  assert.equal(claims[0].product.name, 'Prolia');
});

test('a current label cached by older parsing code is read again, so the Darzalex Faspro fix reaches a site the same day', async () => {
  const store = memoryStore();
  const now = () => Date.parse('2026-12-06T16:00:00Z');
  const setId = '4bb241af-4299-4373-8762-2d6709515db0';
  // What the site held before the fix: parsed an hour earlier, without the ambient definition.
  const fresh = await labelService({ store: memoryStore(), fetch: fakeDailyMed().fetch, now }).current(setId);
  const { ambientText, ...old } = fresh.label;
  assert.ok(ambientText, 'the parser reads the definition');
  await store.set(`label:${setId}`, { checkedAt: now() - 60 * 60 * 1000, publishedDate: fresh.publishedDate, label: old });
  const f = (await checkPage({ pageId: 'p', title: 'FAQ', body: '<p>Darzalex Faspro unopened vial: Up to 1 day (24 hours) at 15–30°C (59–86°F).</p>' }, {
    catalog, labels: labelService({ store, fetch: fakeDailyMed().fetch, now }), store: memoryStore(), now,
  })).findings;
  assert.equal(f[0].verdict, 'current');
});

test('two names of one label, the second in brackets, are one product: "Simlandi (adalimumab-ryvk)"', () => {
  const body = '<p>Simlandi (adalimumab-ryvk) prefilled syringes may be stored at room temperature up to 77°F (25°C) for up to 14 days. Throw away any Simlandi kept at room temperature for more than 14 days.</p>';
  assert.deepEqual(findClaims({ title: 'KB', body }, catalog).map((c) => c.product.name), ['Simlandi', 'Simlandi']);
});

// Review 8 (2026-12-07): the Simlandi rule dropped the brand while
// the older rule dropped the generic, so 120 pairs found no medicine at all.
test('"generic (Brand)" and "Brand (generic)" both name the brand, for every pair that shares a label', () => {
  const generics = catalog.names.filter((n) => n.generic && n.setId);
  const lost = [];
  let pairs = 0;
  for (const g of generics) {
    for (const b of catalog.names.filter((n) => !n.generic && n.setId === g.setId)) {
      pairs += 1;
      for (const line of [`${g.name} (${b.name}): 30 days`, `${b.name} (${g.name}): 30 days`]) {
        if (!findProducts(catalog, line).some((h) => h.setId === b.setId)) lost.push(line);
      }
    }
  }
  assert.ok(pairs > 50, `only ${pairs} pairs: the catalogue shape changed`);
  assert.deepEqual(lost, []);
});

test('the overview says "1 page", not "1 pages"', () => {
  const src = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  assert.match(src, /\{countedLine\(data\)\}/);
  assert.match(countedLine({ numbers: 2, pages: 1 }), / on 1 page\.$/);
  assert.match(src, /data\.manual\.length === 1 \? 'needs' : 'need'/);
});
