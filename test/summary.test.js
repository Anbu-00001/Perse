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
  assert.equal(summaryLine(rec), "6 numbers don't match the label (2 patient risk, 4 waste); 3 current.");
  assert.equal(summaryLine({ counts: { current: 1, needs_manual_verification: 2 }, findings: [] }), '2 to check by hand; 1 current.');
  assert.equal(summaryLine({ counts: { stale: 1 }, findings: [{ id: 'x', verdict: 'stale', direction: 'stricter_than_label' }] }), "1 number doesn't match the label (1 waste).");
  assert.equal(summaryLine({ counts: {}, findings: [] }), 'No storage numbers found.');
  assert.equal(summaryLine(null), '');
  assert.equal(summaryLine({ counts: { checked_wrong: 1, current: 2 }, findings: [] }), "1 number doesn't match the label; 2 current.", 'a number a person checked and found wrong counts as wrong');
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

// Blind judge 5, bug 3: the overview header, the page title and the byline
// counted the same numbers in different words. One record, three screens, one phrase.
test('the page title, the byline and the overview say the same counts in the same words', async () => {
  const { bylineTitle } = await import('../src/app/check.js');
  const { overviewOf } = await import('../src/app/overview.js');
  const { matchPhrase } = await import('../src/frontend/summary.js');
  const findings = [
    { id: 'a', verdict: 'stale', direction: 'stricter_than_label' }, { id: 'b', verdict: 'stale', direction: 'stricter_than_label' },
    { id: 'c', verdict: 'warmer_than_label' }, { id: 'd', verdict: 'not_in_label' }, { id: 'e', verdict: 'dismissed' },
  ];
  const rec = { pageId: '1', title: 'P', counts: { stale: 2, warmer_than_label: 1, not_in_label: 1, dismissed: 1 }, findings, dismissed: ['e'] };
  const phrase = "don't match the label (1 patient risk, 2 waste, 1 other)";
  assert.equal(bylineTitle(rec), `Perse: 4 ${phrase}`);
  assert.equal(summaryLine(rec), `4 numbers ${phrase}.`);
  const o = overviewOf([rec], new Set(['1']));
  assert.equal(`${o.open.length} ${matchPhrase(o.open.length, o)}`, `4 ${phrase}`);
  assert.equal(matchPhrase(1, { waste: 1 }), "doesn't match the label (1 waste)");
  assert.equal(matchPhrase(2, {}), "don't match the label", 'no breakdown when nothing is waste or risk');
  // Marked "not a drug number" but not yet re-checked: no longer counted as waste.
  const { wrongCounts } = await import('../src/frontend/summary.js');
  assert.deepEqual(wrongCounts({ counts: {}, findings: [{ id: 'x', verdict: 'stale', direction: 'stricter_than_label' }], dismissed: ['x'] }), { wrong: 0, risk: 0, waste: 0 });
});

test('while the first check runs, the byline says what it is doing', async () => {
  const { progressLine } = await import('../src/frontend/summary.js');
  assert.equal(progressLine(null), 'Waiting for the check to start.');
  assert.equal(progressLine({ state: 'queued' }), 'Waiting for the check to start.');
  assert.equal(progressLine({ state: 'reading', done: 0, total: 0 }), 'Reading the page.');
  assert.equal(progressLine({ state: 'reading', done: 4, total: 7 }), 'Reading the FDA labels on DailyMed: 4 of 7 products done.');
  assert.equal(progressLine({ state: 'reading', done: 0, total: 1 }), 'Reading the FDA labels on DailyMed: 0 of 1 product done.');
});
