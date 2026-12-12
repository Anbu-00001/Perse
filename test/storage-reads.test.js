// The Forge storage read allowance is small (0.1 GB a month; half was used by
// 2026-12-12), so an archived label version that ships in the dated copy is
// read from the copy, never from storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import copy from '../src/products/label-copy.json' with { type: 'json' };

const ENBREL = 'a002b40c-097d-47a5-957f-7a7b1807af7f';

test('an archived version in the dated copy costs no storage read or write', async () => {
  const touched = [];
  const store = {
    get: async (k) => { touched.push(`get ${k}`); return undefined; },
    set: async (k) => { touched.push(`set ${k}`); },
    delete: async () => {},
  };
  const labels = labelService({ store, fetch: async () => { throw new Error('offline'); }, copy });
  const rec = await labels.version(ENBREL, 198);
  assert.equal(rec.label?.version, 198);
  assert.deepEqual(touched.filter((t) => t.includes('ver:')), []);
});

import { labelIndex, labelMeta } from '../src/app/labels.js';
import { fakeDailyMed } from './support/fixture-dailymed.js';

const mapStore = (m) => ({
  get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); },
  list: async (p) => { lists.push(p); return [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })); },
});
let lists = [];

test('the label index copies old whole labels once, then reads only the small lines', async () => {
  lists = [];
  const m = new Map([['label:s1', { checkedAt: 5, publishedDate: '2025-01-02', label: { version: 9, title: 'X LABEL', lines: ['long'] } }]]);
  const store = mapStore(m);
  assert.deepEqual(await labelIndex(store, store.list), [{ setId: 's1', version: 9, title: 'X LABEL', publishedDate: '2025-01-02', checkedAt: 5 }]);
  lists = [];
  await labelIndex(store, store.list);
  assert.deepEqual(lists, ['labelmeta:'], 'whole labels are not read again');
});

test('reading a current label writes its small line', async () => {
  const m = new Map();
  const store = mapStore(m);
  const { fetch } = fakeDailyMed();
  const labels = labelService({ store, fetch, copy });
  const rec = await labels.current(ENBREL);
  assert.deepEqual(m.get(`labelmeta:${ENBREL}`), labelMeta(rec));
  assert.equal(m.get(`labelmeta:${ENBREL}`).version, rec.label.version);
});
