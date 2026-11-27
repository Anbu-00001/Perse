import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { checkText, describe } from '../src/app/rovo.js';
import { VERDICT } from '../src/history/timeline.js';

const catalog = buildCatalog([{ key: 'enbrel', setId: 'ENB', names: ['Enbrel'], generics: ['etanercept'] }]);

test('a pasted sentence is checked and the answer names the verdict and the label versions', async () => {
  const labels = { verdict: async () => ({ verdict: VERDICT.STALE, direction: 'stricter_than_label', since: { lastRight: { version: 198, date: 'Jan 1, 2021' }, firstWrong: { version: 199, date: 'Jul 4, 2022' } }, current: { label: { version: 218 } } }) };
  const out = await checkText('Enbrel prefilled syringe: room temperature up to 14 days.', { catalog, labels });
  assert.match(out, /"14 days" for Enbrel: OUT OF DATE/);
  assert.match(out, /version 198 .*version 199/);
  assert.match(out, /waste/);
});

test('empty text asks for a sentence; nothing found says so', async () => {
  assert.match(await checkText('  ', { catalog, labels: {} }), /Give me the sentence/);
  assert.match(describe([]), /No storage or handling numbers/);
});

test('long answers are cut and say how many were left out', () => {
  const f = { raw: '1 day', verdict: VERDICT.CURRENT, product: { name: 'X' } };
  const out = describe(Array(15).fill(f));
  assert.match(out, /3 more not listed/);
});
