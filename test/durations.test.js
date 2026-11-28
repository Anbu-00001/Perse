import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDurations } from '../src/resolver/durations.js';

const days = (t) => findDurations(t).map((d) => d.days);

test('chart spellings: "28-day", number words, "one month"', () => {
  assert.deepEqual(days('a 28-day limit'), [28]);
  assert.deepEqual(days('keep for two weeks'), [14]);
  assert.deepEqual(days('Twenty-eight days after opening'), [28]);
  assert.deepEqual(days('up to one month'), [30]);
  assert.deepEqual(days('fourteen (14) days'), [14]);
  assert.deepEqual(days('for 14-28 days'), [28]);
});

test('a duplicate in brackets is one number, not two', () => {
  assert.deepEqual(days('14 days (2 weeks) at room temperature'), [14]);
  assert.deepEqual(days('2 weeks (14 days)'), [14]);
  assert.deepEqual(days('14 days (or 21 days if unopened)'), [14, 21]);
  assert.deepEqual(days('28 days (4 weeks)'), [28]);
});

test('words that only look like numbers are not read', () => {
  assert.deepEqual(days('someone daily'), []);
  assert.deepEqual(days('anyone weekly'), []);
  assert.deepEqual(days('none days'), []);
});

// Blind judge 3 (2026-11-27): "14 d", "up to a month" and "PFS" were missed.
test('chart shorthand "14 d", "up to a month", and "PFS" are read', async () => {
  const { findDurations } = await import('../src/resolver/durations.js');
  const { findForms } = await import('../src/resolver/forms.js');
  const days = (t) => findDurations(t).map((d) => d.days);
  assert.deepEqual(days('Enbrel | PFS | 14 d'), [14]);
  assert.deepEqual(days('28d. at room temperature'), [28]);
  assert.deepEqual(days('may be kept up to a month'), [30]);
  assert.deepEqual(days('no longer than a week out of the fridge'), [7]);
  assert.deepEqual(days('inject once a week'), [], 'a dosing schedule is not a storage limit');
  assert.deepEqual(days('2D barcode on the carton'), []);
  assert.deepEqual(days('within one month'), [30], 'read once, not twice');
  assert.ok(findForms('Enbrel PFS: 14 days').some((f) => f.kind === 'syringe'));
});

// Found by scripts/selfcheck-shorthand.js on real labels: a footnote mark
// after the short unit ("28d*", "18d**") made the number a silent miss.
test('short "d" followed by a footnote mark', () => {
  for (const [t, days] of [['Opened: 28d*', 28], ['Unopened at room temperature 18 d**', 18], ['in use 4d† (up to 37°C)', 4]]) {
    assert.deepEqual(findDurations(t).map((d) => d.days), [days], t);
  }
  assert.deepEqual(findDurations('2nd dose'), [], 'ordinal "2nd" still not a duration');
});
