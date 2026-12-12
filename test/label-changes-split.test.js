// CHALLENGE-10 (2026-12-11): Steqeyma v6 gave vials and syringes one line,
// "15 days" at up to 86°F; v12 (Apr 14, 2026) split it, syringes 31 days at
// up to 77°F, vials still 15. The Label changes list missed it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { storageChanges } from '../src/history/changes.js';

const copy = JSON.parse(readFileSync(new URL('../src/products/label-copy.json', import.meta.url), 'utf8'));

test('a line for vials and syringes that the next version splits per form: the syringe change is listed, the vial is not', () => {
  const rows = storageChanges(copy).filter((c) => c.setId === '66085e17-e3f2-4196-8c81-87448e804b0c');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].version, 12);
  assert.equal(rows[0].from, 15);
  assert.equal(rows[0].to, 31);
  assert.match(rows[0].form, /syringe/);
  assert.doesNotMatch(rows[0].form, /vial/);
  assert.match(rows[0].before.quote, /vials and prefilled syringes/);
});

test('in 2026, four label versions changed a storage number (five numbers)', () => {
  const in2026 = storageChanges(copy).filter((c) => String(c.date).endsWith(', 2026'));
  // Selarsdi version 18 changed two: 4 to 7 hours at room temperature, and the
  // infusion to be completed within 4 to 8 hours (shown once the "infuse over"
  // line stopped counting as storage, 2026-12-12).
  assert.equal(in2026.length, 5);
  assert.equal(new Set(in2026.map((c) => `${c.setId}:${c.version}`)).size, 4);
});
