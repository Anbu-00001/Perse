// 2026-12-11: a page giving "14 days" twice for one product showed two rows
// that looked the same in the overview. Each now says which sentence it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whereOnPage } from '../src/frontend/summary.js';

test('two rows with the same page, product and number each name their sentence; a single row does not', () => {
  const p = { setId: 's1', name: 'X' };
  const out = whereOnPage([
    { pageId: '1', product: p, raw: '14 days', excerpt: 'Can it stay out for 14 days?' },
    { pageId: '1', product: p, raw: '14 days', excerpt: 'Yes, up to 14 days at room temperature.' },
    { pageId: '1', product: p, raw: '28 days', excerpt: 'Pens: 28 days.' },
    { pageId: '2', product: p, raw: '14 days', excerpt: 'Up to 14 days.' },
  ]);
  assert.deepEqual(out, ['In "Can it stay out for 14 days?": ', 'In "Yes, up to 14 days at room temperature.": ', null, null]);
});
