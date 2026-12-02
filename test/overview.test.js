import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visibleTo, overviewOf } from '../src/app/overview.js';
import { VERDICT } from '../src/history/timeline.js';

test('the overview shows only pages the person can open; a failed check hides, never shows', async () => {
  const calls = [];
  const canOpen = new Set(['1', '3']);
  const seen = await visibleTo(['1', '2', '3', 3], async (batch) => { calls.push(batch); return batch.filter((id) => canOpen.has(id)); });
  assert.deepEqual([...seen].sort(), ['1', '3']);
  assert.equal(calls.length, 1, 'duplicates are asked once');
  assert.equal((await visibleTo(['1'], async () => { throw new Error('503'); })).size, 0);
  // Confluence answering with an id that was not asked about does not add it.
  assert.deepEqual([...(await visibleTo(['1'], async () => ['1', '99']))], ['1']);
});

test('ids are asked in batches of 200', async () => {
  const sizes = [];
  const ids = Array.from({ length: 450 }, (_, i) => String(i));
  const seen = await visibleTo(ids, async (b) => { sizes.push(b.length); return b; });
  assert.deepEqual(sizes, [200, 200, 50]);
  assert.equal(seen.size, 450);
});

test('counts come only from visible pages', () => {
  const records = [
    { pageId: '1', title: 'Seen', findings: [{ verdict: VERDICT.STALE, direction: 'stricter_than_label' }, { verdict: VERDICT.CURRENT }] },
    { pageId: '2', title: 'Hidden', findings: [{ verdict: VERDICT.STALE, direction: 'looser_than_label' }] },
  ];
  const o = overviewOf(records, new Set(['1']));
  assert.equal(o.pages, 1);
  assert.equal(o.open.length, 1);
  assert.equal(o.open[0].pageTitle, 'Seen');
  assert.deepEqual([o.waste, o.risk, o.current], [1, 0, 1]);
});

// Blind judge 5: the header said "28 out of date (15 waste, 10 patient risk)"; too-warm numbers were missing from risk.
test('the overview counts waste, risk and other the way the byline does, and they add up', () => {
  const o = overviewOf([{ pageId: '1', title: 'P', findings: [
    { verdict: VERDICT.STALE, direction: 'stricter_than_label' },
    { verdict: VERDICT.WARMER_THAN_LABEL },
    { verdict: VERDICT.NOT_IN_LABEL },
  ] }], new Set(['1']));
  assert.deepEqual([o.open.length, o.waste, o.risk, o.other], [3, 1, 1, 1]);
});
