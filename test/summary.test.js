import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryLine } from '../src/frontend/summary.js';
import { stateOf } from '../src/frontend/summary.js';

test('the byline opens with one line: how many are wrong, waste or risk, then the rest', () => {
  const rec = {
    counts: { stale: 4, right_for_another_line: 1, warmer_than_label: 1, current: 3 },
    findings: [
      { id: 'a', verdict: 'stale', direction: 'stricter_than_label' }, { id: 'b', verdict: 'stale', direction: 'stricter_than_label' },
      { id: 'c', verdict: 'stale', direction: 'stricter_than_label' }, { id: 'd', verdict: 'stale', direction: 'stricter_than_label' },
      { id: 'e', verdict: 'right_for_another_line', direction: 'looser_than_label' }, { id: 'f', verdict: 'warmer_than_label', direction: 'looser_than_label' },
    ],
  };
  assert.equal(summaryLine(rec), '6 numbers wrong for the current label (4 waste, 2 patient risk); 3 current.');
  assert.equal(summaryLine({ counts: { current: 1, needs_manual_verification: 2 }, findings: [] }), '2 to check by hand; 1 current.');
  assert.equal(summaryLine({ counts: { stale: 1 }, findings: [{ id: 'x', verdict: 'stale', direction: 'stricter_than_label' }] }), '1 number wrong for the current label (1 waste).');
  assert.equal(summaryLine({ counts: {}, findings: [] }), 'No storage numbers found.');
  assert.equal(summaryLine(null), '');
  assert.equal(summaryLine({ counts: { checked_wrong: 1, current: 2 }, findings: [] }), '1 number wrong for the current label; 2 current.', 'a number a person checked and found wrong counts as wrong');
});

test('each number shows one of four states first: right, wrong (waste or patient risk), or check by hand', () => {
  assert.equal(stateOf({ verdict: 'current' }), 'right');
  assert.equal(stateOf({ verdict: 'stale', direction: 'stricter_than_label' }), 'waste');
  assert.equal(stateOf({ verdict: 'right_for_another_line', direction: 'looser_than_label' }), 'risk');
  assert.equal(stateOf({ verdict: 'warmer_than_label', direction: 'looser_than_label' }), 'risk');
  assert.equal(stateOf({ verdict: 'warmer_than_label' }), 'risk');
  assert.equal(stateOf({ verdict: 'not_in_label' }), 'wrong');
  assert.equal(stateOf({ verdict: 'needs_manual_verification' }), 'hand');
  assert.equal(stateOf({ verdict: 'needs_manual_verification', resolved: { outcome: 'right' } }), 'right');
  assert.equal(stateOf({ verdict: 'needs_manual_verification', resolved: { outcome: 'wrong' } }), 'wrong');
  assert.equal(stateOf({ verdict: 'dismissed' }), 'dismissed');
});
