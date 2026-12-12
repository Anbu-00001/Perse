// How Perse writes a limit on every screen, in comments and in charts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showDays } from '../src/resolver/durations.js';
import { findDurations } from '../src/resolver/durations.js';

test('one day and one hour are written in the singular, and read back as the same limit', () => {
  assert.deepEqual([1, 30, 1.5, 0.5, 1 / 24, 2 / 24, 0.1875].map(showDays), ['1 day', '30 days', '1.5 days', '12 hours', '1 hour', '2 hours', '4.5 hours']);
  for (const d of [1, 1 / 24, 30]) assert.equal(findDurations(`keep for up to ${showDays(d)}`)[0]?.days, d, showDays(d));
});

test('a card under a day says hours, and a range gives both ends with units', async () => {
  const { headline } = await import('../src/frontend/summary.js');
  assert.equal(headline({ raw: '5 hours', verdict: 'stale', labelDays: 0.1875, since: null }), '5 hours → the label says 4.5 hours.');
  assert.doesNotMatch(headline({ raw: '5 hours', verdict: 'stale', labelDays: 0.1875 }), /0\.1875/);
  assert.match(headline({ raw: '60 days', verdict: 'not_in_label', labelRange: [0.5, 30] }), /the label says 12 hours to 30 days, depending on the form/);
});
