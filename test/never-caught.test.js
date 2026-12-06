// Six mutant rules were never caught by any test (found 2026-12-06 reading the
// mutant logs; see docs/DETAILS.md). Four of them guard the claim finder:
// each test below is the page text the guard exists for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findClaims } from '../src/page/claims.js';
import { buildCatalog } from '../src/products/catalog.js';

const catalog = buildCatalog(JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')));
const claims = (title, body) => findClaims({ title, body }, catalog).map((c) => [c.raw, c.product?.name ?? null]);

test('"keep your appointments" is not a storage word (OT2)', () => {
  assert.deepEqual(claims('Humira visits', '<p>Keep your Humira appointments: the nurse visits again in 14 days.</p>'), []);
  assert.deepEqual(claims('Humira', '<p>Keep Humira in the refrigerator for up to 14 days.</p>').map((c) => c[0]), ['14 days'], 'a real "keep" still counts');
});

test('a short chart row with a dose word is still a chart row (OT9)', () => {
  const row = '<table><tbody><tr><th><p>Medicine</p></th><th><p>When</p></th><th><p>Days</p></th></tr><tr><td><p>Ozempic</p></td><td><p>after the first dose</p></td><td><p>56 days</p></td></tr></tbody></table>';
  assert.deepEqual(claims('Storage chart', row), [['56 days', 'Ozempic']]);
});

test('a data-retention time on a medicine page is not a drug number (NM4)', () => {
  assert.deepEqual(claims('Enbrel patient support', '<p>Record retention after opening a case is 30 days.</p>'), []);
});

test('under a storage question naming one medicine, a bare answer is its number; any other short line is not (SL4)', () => {
  const q = (h, line) => claims('FAQ', `<h2>${h}</h2><p>${line}</p>`);
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'Up to 14 days.'), [['14 days', 'Prolia']]);
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'About 2 weeks, below 77°F.'), [['2 weeks', 'Prolia']]);
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'Your nurse will call within 3 days.'), []);
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'The survey closes in 10 days.'), [], 'a short line that is not an answer');
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'We will review your form in 5 days.'), []);
  assert.deepEqual(q('How long can Prolia or Xgeva stay out of the fridge?', 'Up to 30 days.'), [], 'two medicines: the answer does not say which');
  assert.deepEqual(q('Prolia appointments', 'Up to 14 days.'), [], 'the heading is not about storage');
  assert.deepEqual(q('Prolia storage', 'Up to 14 days.'), [], 'a heading that is not a question does not say which condition the bare number answers');
  assert.deepEqual(claims('Prolia out of the fridge', '<p>Your nurse will call within 3 days.</p>'), [], 'no heading: a line must still name its medicine');
});
