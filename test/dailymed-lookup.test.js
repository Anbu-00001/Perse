// A medicine Perse does not hold is looked up on DailyMed by name, and answered
// from that label only when the name finds one product (post-mortem judge, round 9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerStorage } from '../src/app/answer.js';
import { labelService } from '../src/app/labels.js';
import { buildCatalog } from '../src/products/catalog.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

const tresiba = defaultCatalog.find((e) => e.key === 'tresiba');
const withoutTresiba = buildCatalog(defaultCatalog.filter((e) => e.key !== 'tresiba'));
const labels = () => labelService({ store: memoryStore(), fetch: async () => { throw new Error('offline'); }, copy });
const ask = (q, lookup) => answerStorage(q, { catalog: withoutTresiba, labels: labels(), lookup });

test('a product Perse does not hold is answered from the label its name finds on DailyMed, and says so', async () => {
  const asked = [];
  const lookup = async (w) => { asked.push(w); return [{ setId: tresiba.setId, title: 'TRESIBA (INSULIN DEGLUDEC) INJECTION, SOLUTION [NOVO NORDISK]', version: 14 }]; };
  const a = await ask('How long can an opened Tresiba pen stay at room temperature?', lookup);
  assert.deepEqual(asked, ['Tresiba']);
  assert.match(a, /^TRESIBA is not one of the products Perse holds, so Perse looked the name up on DailyMed and read this label: TRESIBA \(INSULIN DEGLUDEC\)/);
  assert.match(a, new RegExp(`set id ${tresiba.setId}`));
  assert.match(a, /56 days/);
});

test('a name that finds two different products on DailyMed gets the choices, not a guess', async () => {
  const lookup = async () => [
    { setId: tresiba.setId, title: 'TRESIBA (INSULIN DEGLUDEC) INJECTION, SOLUTION [NOVO NORDISK]', version: 14 },
    { setId: '00000000-0000-0000-0000-000000000001', title: 'TRESIBA (INSULIN DEGLUDEC) TABLET [SOMEONE]', version: 30 },
  ];
  const a = await ask('How long can Tresiba stay at room temperature?', lookup);
  assert.match(a, /DailyMed lists more than one product under that name: TRESIBA \(INSULIN DEGLUDEC\) INJECTION, SOLUTION; TRESIBA \(INSULIN DEGLUDEC\) TABLET\. Perse does not guess/);
  assert.doesNotMatch(a, /\d+ days/);
});

test('repackagers of one product are one product: the most-revised label is read', async () => {
  const lookup = async () => [
    { setId: '00000000-0000-0000-0000-000000000002', title: 'TRESIBA (INSULIN DEGLUDEC) INJECTION, SOLUTION [A REPACKAGER]', version: 2 },
    { setId: tresiba.setId, title: 'TRESIBA (INSULIN DEGLUDEC) INJECTION, SOLUTION [NOVO NORDISK]', version: 14 },
  ];
  const a = await ask('How long can Tresiba stay at room temperature?', lookup);
  assert.match(a, new RegExp(`\\[NOVO NORDISK\\] \\(set id ${tresiba.setId}\\)`));
});

test('a search hit whose name is not the word asked is not used; a failed search falls back to asking for the name', async () => {
  const other = async () => [{ setId: tresiba.setId, title: 'XULTOPHY 100/3.6 (INSULIN DEGLUDEC AND LIRAGLUTIDE) [NOVO NORDISK]', version: 9 }];
  assert.match(await ask('How long can Tresiba stay at room temperature?', other), /^Perse could not tell which medicine/);
  const down = async () => { throw new Error('DailyMed down'); };
  assert.match(await ask('How long can Tresiba stay at room temperature?', down), /^Perse could not tell which medicine/);
});

test('question words are never searched for: "How long can it stay out of the fridge once opened?"', async () => {
  const asked = [];
  await ask('How long can it stay out of the fridge once opened?', async (w) => { asked.push(w); return []; });
  assert.deepEqual(asked, []);
});

test('a word that reads as a person is never sent to DailyMed (WIN-3, 2026-12-11)', async () => {
  const { lookupWords } = await import('../src/app/answer.js');
  assert.deepEqual(lookupWords('Maria asked how long her Ryzodeg pen lasts out of the fridge'), ['Ryzodeg']);
  assert.ok(!lookupWords("Is Maria's Tresiba pen still good after 6 weeks?").includes('Maria'));
  assert.equal(lookupWords('How long can Tresiba stay at room temperature?')[0], 'Tresiba');
  const asked = [];
  await ask('John says his Tresiba pen was left out. How long can it stay at room temperature?', async (w) => { asked.push(w); return []; });
  assert.ok(!asked.includes('John'), JSON.stringify(asked));
});

test('with the lookup turned off, the Rovo answer action sends nothing to DailyMed', async () => {
  const { makeHandlers } = await import('../src/app/handlers.js');
  const m = new Map([['settings:lookup', { on: false }]]);
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, list: async () => [] };
  const asked = [];
  const h = makeHandlers({ store, enqueue: async () => {}, asUser: async () => ({}), asApp: async () => ({}), readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => withoutTresiba, labels: labels, lookup: async (w) => { asked.push(w); return []; } });
  await h.rovoAnswerQuestion({ question: 'How long can Tresiba stay at room temperature?' });
  assert.deepEqual(asked, []);
  m.set('settings:lookup', { on: true });
  await h.rovoAnswerQuestion({ question: 'How long can Tresiba stay at room temperature?' });
  assert.deepEqual(asked, ['Tresiba']);
});
