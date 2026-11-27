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
