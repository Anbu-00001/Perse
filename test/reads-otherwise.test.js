// Blind judge, round 8 (2026-12-07): lines with the label's own number that a
// patient must not follow were called right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { parseSpl } from '../src/resolver/index.js';
import { readsOtherwise } from '../src/resolver/reading.js';
import { findDurations } from '../src/resolver/durations.js';
import { fakeDailyMed, memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const check = async (text) => (await checkPage({ pageId: 'p', title: 'FAQ', body: `<p>${text}</p>` }, {
  catalog, labels: labelService({ store: memoryStore(), fetch: fakeDailyMed().fetch }), store: memoryStore(), now: () => Date.parse('2026-12-07T14:00:00Z'),
})).findings;
const says = (text, n = 0) => { const d = findDurations(text)[n]; return readsOtherwise({ text, at: d.start, raw: d.raw }); };

test("the label's number in a sentence that turns it round goes to a person", async () => {
  for (const line of [
    'Store Humira in the freezer for up to 14 days.',
    'Humira may be stored at room temperature for more than 14 days.',
    'Humira must not be stored at room temperature for 14 days.',
    'Keep Enbrel prefilled syringes frozen for up to 30 days.',
  ]) {
    const f = await check(line);
    assert.equal(f.length, 1, line);
    assert.equal(f[0].verdict, 'needs_manual_verification', line);
    assert.equal(f[0].code, 'READS_OTHERWISE', line);
    assert.match(f[0].message, /^The number matches the label, but the sentence says "/);
  }
});

test('"at 86°F" is a temperature the page allows, as "up to 86°F" is', async () => {
  const f = await check('Apidra can be stored at 86°F for 28 days once opened.');
  assert.equal(f[0].verdict, 'warmer_than_label');
  const ok = await check('Apidra can be stored at 77°F for 28 days once opened.');
  assert.equal(ok[0].verdict, 'current');
});

test('words that turn the sentence round are found', () => {
  assert.match(says('Humira can be kept at -20°C for 14 days.'), /20/);
  assert.match(says('Freeze Humira for up to 14 days.'), /freeze/i);
  assert.match(says('Humira is stable for at least 14 days at room temperature.'), /at least/);
  assert.match(says("Humira can't be left out for 14 days."), /left out/);
});

test('a label that speaks of the freezer is not contradicted by a page that does', () => {
  const text = 'Store in the freezer for up to 14 days.';
  assert.equal(readsOtherwise({ text, at: text.indexOf('14'), raw: '14 days' }, ['Store frozen for up to 14 days.']), null);
});

test('ordinary advice is left alone', () => {
  for (const line of [
    'Do not freeze Humira. It may be kept at room temperature for up to 14 days.',
    'Humira may be stored at room temperature for up to 14 days; do not freeze.',
    'Keep Humira out of the freezer and use it within 14 days at room temperature.',
    'Never put Humira in the freezer; it can stay at room temperature for 14 days.',
    'Do not store Humira at room temperature for more than 14 days.',
    'Throw away Humira kept at room temperature for more than 14 days.',
    'Humira can be kept at room temperature for no more than 14 days.',
    'Humira can be stored at room temperature for not more than 14 days.',
    'Humira kept out for more than 14 days can be thrown away at a pharmacy.',
    'Humira has been kept at room temperature for longer than 14 days or stored above 77°F.',
    'Do not use Humira if frozen; it may be kept at room temperature up to 14 days.',
    'Do not use Humira after 14 days at room temperature.',
    'Do not use Humira 14 days after taking it out of the refrigerator.',
    'Humira: 36°F - 46°F (2°C – 8°C) unopened, or 14 days at room temperature.',
    'Humira may be stored at 2-8°C, or at room temperature for 14 days.',
    'Do not return Humira to the refrigerator and use it within 14 days.',
  ]) assert.equal(says(line), null, line);
});

test("no sentence of the saved FDA labels that gives days is read as turned round", () => {
  const at = (d) => new URL(`./fixtures/${d}/`, import.meta.url);
  const files = [
    ...readdirSync(at('labels')).filter((f) => f.endsWith('.xml')).map((f) => [f, readFileSync(new URL(f, at('labels')), 'utf8')]),
    ...readdirSync(at('labels-gz')).filter((f) => f.endsWith('.xml.gz')).map((f) => [f, gunzipSync(readFileSync(new URL(f, at('labels-gz')))).toString('utf8')]),
  ];
  const odd = [];
  let read = 0;
  for (const [file, xml] of files) {
    for (const l of parseSpl(xml).lines) {
      for (const d of findDurations(l.quote)) {
        read += 1;
        const w = readsOtherwise({ text: l.quote, at: d.start, raw: d.raw });
        if (w) odd.push(`${file}: "${w}" in "${l.quote.slice(0, 200)}"`);
      }
    }
  }
  assert.ok(read > 250, `only ${read} label numbers read`);
  assert.deepEqual(odd, []);
});

test('"do not freeze" in the number\'s own sentence is not a freezer claim; "freeze it" is (RO4, CI run 2026-12-10)', async () => {
  const { readsOtherwise } = await import('../src/resolver/reading.js');
  const c = (t) => ({ text: t, at: t.indexOf('28') });
  assert.equal(readsOtherwise(c('Do not freeze and keep at room temperature for up to 28 days.'), []), null);
  assert.ok(readsOtherwise(c('Freeze it and keep it for up to 28 days.'), []));
});
