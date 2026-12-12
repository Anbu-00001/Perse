// Storage reads are billed by size and the overview reads every page record,
// so records of pages that no longer exist are dropped when the overview finds them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forgetPage, pruneGone } from '../src/app/forget.js';

const mapStore = (m) => ({ get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } });

test('a forgotten page loses its record and label uses; other pages keep theirs', async () => {
  const m = new Map([
    ['page:7', { pageId: '7', products: ['a', 'b'] }], ['use:a:7', {}], ['use:b:7', {}], ['reopen:7', {}], ['comment:7', {}],
    ['page:8', { pageId: '8', products: ['a'] }], ['use:a:8', {}],
  ]);
  assert.deepEqual(await forgetPage(7, mapStore(m)), { forgot: true, uses: 2 });
  assert.deepEqual([...m.keys()].sort(), ['page:8', 'use:a:8']);
});

const site = () => new Map([
  ['page:1', { pageId: '1', products: ['a'] }], ['use:a:1', {}],
  ['page:2', { pageId: '2', products: ['a'] }], ['use:a:2', {}],
  ['page:3', { pageId: '3', products: [] }],
]);
const records = (m) => [...m.entries()].filter(([k]) => k.startsWith('page:')).map(([, v]) => v);

test('only pages hidden from the viewer and gone for the app are forgotten', async () => {
  const m = site();
  const asked = [];
  const n = await pruneGone(records(m), new Set(['1']), { store: mapStore(m), listCurrent: async (ids) => { asked.push(...ids); return ['2']; } });
  assert.equal(n, 1);
  assert.deepEqual(asked, ['2', '3'], 'pages the viewer can open are not asked about');
  assert.deepEqual([...m.keys()].sort(), ['page:1', 'page:2', 'use:a:1', 'use:a:2']);
});

test('a failed answer, or no page found among many, forgets nothing', async () => {
  const m = site();
  assert.equal(await pruneGone(records(m), new Set(), { store: mapStore(m), listCurrent: async () => { throw new Error('500'); } }), 0);
  const many = Array.from({ length: 21 }, (_, i) => ({ pageId: String(100 + i), products: [] }));
  for (const p of many) m.set(`page:${p.pageId}`, p);
  assert.equal(await pruneGone(many, new Set(), { store: mapStore(m), listCurrent: async () => [] }), 0);
  assert.equal(records(m).length, 24);
  // A few gone pages with an empty answer are forgotten (a site's last test pages).
  const few = many.slice(0, 3);
  assert.equal(await pruneGone(few, new Set(), { store: mapStore(m), listCurrent: async () => [] }), 3);
});
