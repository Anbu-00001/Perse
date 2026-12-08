import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshness, freshLine } from '../src/app/fresh.js';

// The stored shapes: one product's own label (product.setId + label.version),
// or every label a generic name was checked against (labelsUsed).
const page = (used, checkedAt = '2026-12-08T10:00:00.000Z') => ({
  checkedAt,
  products: used.map((u) => u.setId),
  findings: used.map((u) => ({ product: { setId: u.setId }, label: { version: u.version } })),
});
const enbrel = { setId: 'enbrel', version: 199 };

test('a page checked before the last daily watch says its label is unchanged, with the version', () => {
  const fr = freshness(page([enbrel]), { at: '2027-01-12T03:00:00.000Z', changed: [], errors: [] });
  assert.deepEqual(fr, { state: 'current', at: '2027-01-12T03:00:00.000Z', versions: [199] });
  assert.equal(freshLine(fr), 'Labels unchanged as of 2027-01-12: the daily check found no newer FDA label version (still version 199).');
});

test('several labels: no single version is named', () => {
  const generic = { checkedAt: '2026-12-08T10:00:00.000Z', products: ['a', 'b'], findings: [{ product: { name: 'adalimumab' }, labelsUsed: [{ setId: 'a', version: 8 }, { setId: 'b', version: 12 }] }] };
  assert.deepEqual(freshness(generic, { at: '2027-01-12T03:00:00.000Z' }).versions, [8, 12]);
  const fr = freshness(page([enbrel, { setId: 'humira', version: 12 }]), { at: '2027-01-12T03:00:00.000Z' });
  assert.equal(freshLine(fr), 'Labels unchanged as of 2027-01-12: the daily check found no newer FDA label version.');
});

test('no line when the watch ran before the page check, never ran, or the page used no label', () => {
  assert.equal(freshness(page([enbrel]), { at: '2026-12-08T09:00:00.000Z' }), null);
  assert.equal(freshness(page([enbrel]), { at: '2026-12-08T10:00:00.000Z' }), null, 'same moment is not later');
  assert.equal(freshness(page([enbrel]), null), null);
  assert.equal(freshness(page([]), { at: '2027-01-12T03:00:00.000Z' }), null);
  assert.equal(freshness(null, { at: '2027-01-12T03:00:00.000Z' }), null);
  assert.equal(freshLine(null), null);
});

test('a changed label says nothing here: the page is being checked again', () => {
  assert.equal(freshness(page([enbrel]), { at: '2027-01-12T03:00:00.000Z', changed: [{ setId: 'enbrel' }] }), null);
  // Another label changing does not silence this page.
  assert.equal(freshness(page([enbrel]), { at: '2027-01-12T03:00:00.000Z', changed: [{ setId: 'other' }] }).state, 'current');
});

test('a failed DailyMed read is said plainly and never turns into a wrong verdict or an "unchanged"', () => {
  const fr = freshness(page([enbrel]), { at: '2027-01-12T03:00:00.000Z', errors: [{ setId: 'enbrel', error: 'timeout' }, { setId: null, error: 'retries' }] });
  assert.deepEqual(fr, { state: 'unreached', at: '2027-01-12T03:00:00.000Z', count: 1 });
  assert.match(freshLine(fr), /^The daily label check on 2027-01-12 could not reach DailyMed for 1 of this page's labels\. Nothing here was marked wrong/);
  assert.equal(freshness(page([enbrel]), { at: '2027-01-12T03:00:00.000Z', errors: [{ setId: 'other' }] }).state, 'current');
});

test('the byline shows the line under the check date', async () => {
  const { readFileSync } = await import('node:fs');
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(byline, /Every verdict quotes the label line it relies on\.<\/Text>\n\s*\{data\.fresh \? <Text>\{data\.fresh\}<\/Text> : null\}/);
});
