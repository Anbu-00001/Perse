// CHALLENGE-10 item 11 (2026-12-11): 20 old versions in the dated copy pointed
// at a version that itself pointed further on, so Perse fetched them live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyLookup, COPY_FORMAT } from '../src/app/labelcopy.js';
import copy from '../src/products/label-copy.json' with { type: 'json' };

const lines = [{ id: 'L1', forms: [], condition: {}, values: [28], quote: 'up to 28 days' }];
const made = {
  format: COPY_FORMAT,
  builtAt: '2026-12-10',
  products: {
    s: { key: 'x', versions: [
      { version: 19, publishedDate: 'Jan 1, 2026', label: { version: 19, lines } },
      { version: 18, publishedDate: 'Jan 1, 2025', sameAs: 19 },
      { version: 17, publishedDate: 'Jan 1, 2024', sameAs: 18 },
      { version: 3, publishedDate: 'Jan 1, 2020', sameAs: 3 },
    ] },
  },
};

test('a pointer to a pointer leads to the version holding the lines', () => {
  const v = copyLookup(made).version('s', 17);
  assert.equal(v.version, 17);
  assert.equal(v.label.version, 17);
  assert.deepEqual(v.label.lines, lines);
});

test('a pointer loop answers nothing, so the version is read live', () => {
  assert.equal(copyLookup(made).version('s', 3), null);
});

test('in the shipped copy, every pointer but one duplicated entry leads to lines', () => {
  const L = copyLookup(copy);
  const bad = [];
  for (const [id, p] of Object.entries(copy.products)) for (const v of p.versions) if (v.sameAs != null && !L.version(id, v.version)) bad.push(`${p.key}:${v.version}`);
  assert.deepEqual(bad, ['cetrotide:1', 'cetrotide:1']);
});
