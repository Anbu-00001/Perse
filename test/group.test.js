import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupRepeats } from '../src/frontend/group.js';

const wrong = (id, extra = {}) => ({ id, raw: '30 days', verdict: 'stale', direction: 'looser_than_label', labelDays: 20, product: { name: 'rozanolixizumab-noli', setId: 'R' }, since: { firstWrong: { version: 5 } }, ...extra });

test('the site table groups repeats on one page only', () => {
  const f = (pageId, id) => ({ pageId, id, product: { setId: 's' }, raw: '14 days', verdict: 'stale', direction: 'stricter_than_label', labelDays: 30 });
  assert.deepEqual(groupRepeats([f('1', 'a'), f('1', 'b'), f('2', 'a')]).map((g) => g.ids), [['a', 'b'], ['a']]);
  assert.match(readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8'), /groupRepeats\(list\).*\(\$\{ids\.length\} places\)/s);
});

test('the popup shows one card per repeated wrong number, and keeps different ones apart', () => {
  // Run 7: Rovo's article gave the old 30 days six times.
  const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => wrong(id));
  assert.deepEqual(groupRepeats(six).map((g) => g.ids), [['a', 'b', 'c', 'd', 'e', 'f']]);
  const mixed = [
    wrong('a'),
    wrong('b', { raw: '30-day' }),
    wrong('c', { product: { name: 'denosumab', setId: 'P' } }),
    wrong('d', { verdict: 'needs_manual_verification' }),
    wrong('e', { verdict: 'needs_manual_verification' }),
    wrong('f', { labelDays: 14 }),
    wrong('g', { since: { firstWrong: { version: 6 } } }),
    wrong('h', { fixed: { to: '20 days' } }),
    wrong('i', { fixBlocked: 'Change it by hand.' }),
    wrong('j', { direction: undefined }),
    wrong('k'),
  ];
  assert.deepEqual(groupRepeats(mixed).map((g) => g.ids), [['a', 'k'], ['b'], ['c'], ['d'], ['e'], ['f'], ['g'], ['h'], ['i'], ['j']]);
  assert.equal(groupRepeats(mixed)[0].f.id, 'a', 'the card shows the first copy');
});

test('the byline groups its wrong cards and offers one change for all copies', () => {
  const src = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(src, /groupRepeats\(orderCards\(cards\)\.problems\)\.map\(\(\{ f, ids \}\) => <Finding key=\{f\.id\} f=\{f\} ids=\{ids\}/);
  assert.match(src, /n > 1 \? submit\('fixNumbers', \{ findingIds: ids \}\)/);
});
