// Round 8 judges (2026-12-07 and 08): the question tool had none of the checker's
// care. Asked how long Epogen keeps at room temperature it gave the 21 days of an
// opened vial kept in the fridge; asked about opened Rystiggo (a single-dose vial),
// the 20 days of a sealed one; asked about "an opened insulin pen", it offered
// "daratumumab and hyaluronidase-fihj (human recombinant) pen" as an example.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { answerStorage } from '../src/app/answer.js';
import { buildCatalog } from '../src/products/catalog.js';
import { detectCondition } from '../src/resolver/conditions.js';
import { memoryStore } from './support/fixture-dailymed.js';
import copy from '../src/products/label-copy.json' with { type: 'json' };
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const offline = async () => { throw new Error('offline in this test'); };
const labels = (store) => labelService({ store, fetch: offline, copy });
const quietly = async (f) => { const log = console.log; console.log = () => {}; try { return await f(); } finally { console.log = log; } };
const ask = (q) => quietly(() => answerStorage(q, { catalog, labels: labels(memoryStore()) }));

test('a question about something the label never speaks of gets no number, and says why', async () => {
  for (const [q, what] of [
    ['How long can Epogen stay at room temperature?', /says nothing about keeping it at room temperature/],
    ['How long can a Forteo pen stay at room temperature?', /says nothing about keeping it at room temperature/],
    ['How long does an opened Rystiggo vial last?', /says nothing about this medicine once opened/],
  ]) {
    const a = await ask(q);
    assert.match(a, what, q);
    assert.doesNotMatch(a, /: up to \d/, q);
  }
  // Byetta's room-temperature limit is in its How Supplied text, with no day count: still answered.
  assert.match(await ask('How long does an opened Byetta pen last at room temperature?'), /: up to 30 days\./);
  assert.match(await ask('How long can an opened Lantus pen stay at room temperature?'), /: up to 28 days\./);
});

test('insulin with no brand asks for the brand, with an example a person would type', async () => {
  const a = await ask('How long does an opened insulin pen last?');
  assert.match(a, /Insulins keep for different times.*needs the brand/);
  assert.match(a, /opened Lantus pen/);
  assert.match(await ask('How long does it keep?'), /could not tell which medicine.*opened Lantus pen/);
});

test('"after initial entry" is opened; "removal of the vial from the refrigerator" is room temperature', () => {
  assert.deepEqual(detectCondition('Discard 21 days after initial entry.'), { use: 'in_use', temp: null });
  assert.equal(detectCondition('The discard date is 20 days after removal of the vial from the refrigerator.').temp, 'rt');
  assert.equal(detectCondition('after removing the pen from the fridge').temp, 'rt');
  assert.equal(detectCondition('Remove the needle. Store in the refrigerator.').temp, 'fridge');
});

test('two forms in one table row: each number belongs to the cell before it', async () => {
  const store = memoryStore();
  const body = '<table><tbody><tr><td>Enbrel</td><td>prefilled syringe</td><td>30 days at room temperature</td><td>multiple-dose vial</td><td>14 days at room temperature</td></tr></tbody></table>';
  const { findings } = await quietly(() => checkPage({ pageId: 'p', title: 'FAQ', body }, { catalog, labels: labels(store), store, now: () => Date.parse('2026-12-08T10:00:00Z') }));
  assert.deepEqual(findings.map((f) => f.verdict), ['current', 'current']);
});
