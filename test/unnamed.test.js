// Numbers that name no product (critical-thinking judge, 2026-12-02): on a
// medicine page they are one line, not a card each, and the overview counts them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitUnnamed, unnamedLine, summaryLine } from '../src/frontend/summary.js';
import { overviewOf } from '../src/app/overview.js';

const unknown = (id) => ({ id, raw: '30 days', verdict: 'needs_manual_verification', code: 'PRODUCT_UNKNOWN' });
const findings = [
  { id: 'a', raw: '14 days', verdict: 'stale', direction: 'stricter_than_label' },
  { id: 'b', raw: '28 days', verdict: 'needs_manual_verification', code: 'PRODUCT_AMBIGUOUS' },
  unknown('c'), unknown('d'),
  { ...unknown('e'), resolved: { outcome: 'right' } },
];

test('unnamed numbers are split from the cards; ambiguous and hand-checked ones stay cards', () => {
  const { cards, unnamed } = splitUnnamed(findings);
  assert.deepEqual(cards.map((f) => f.id), ['a', 'b', 'e']);
  assert.deepEqual(unnamed.map((f) => f.id), ['c', 'd']);
  assert.equal(unnamedLine(2), '2 numbers name no product Perse knows. To check one, name the medicine next to it.');
  assert.equal(unnamedLine(1), '1 number names no product Perse knows. To check one, name the medicine next to it.');
});

test('the summary line counts them apart from the ones that need manual verification', () => {
  assert.equal(summaryLine({ counts: { needs_manual_verification: 3, current: 1 }, unknownProducts: 2, findings: [] }), '1 needs manual verification; 2 numbers with no product named; 1 current.');
});

test('the overview lists only named numbers for manual checking and counts the rest', () => {
  const o = overviewOf([{ pageId: '1', title: 'P', findings }], new Set(['1']));
  assert.deepEqual(o.manual.map((f) => f.id), ['b']);
  assert.equal(o.unnamed, 2);
});
