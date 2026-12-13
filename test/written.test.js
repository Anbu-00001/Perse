import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { whenWritten, writtenStory, MAX_PAGE_READS } from '../src/app/written.js';
import { checkPage } from '../src/app/check.js';
import { findClaims } from '../src/page/claims.js';
import { findingId } from '../src/app/ids.js';
import { VERDICT } from '../src/history/timeline.js';

const catalog = buildCatalog([{ key: 'enbrel', setId: 'ENB', names: ['Enbrel'], generics: ['etanercept'] }]);
const LINE = '<p>Etanercept prefilled syringe: room temperature up to 14 days.</p>';
const OTHER = '<p>Clinic fridge log is kept by the front desk.</p>';
// 20 page versions, one a month from Jan 2020; the line appears in version 12 (Dec 2020)
const versions = Array.from({ length: 20 }, (_, i) => ({ number: i + 1, createdAt: new Date(Date.UTC(2020, i, 5)).toISOString() }));
const bodyOf = (n) => (n >= 12 ? OTHER + LINE : OTHER);

test('the first page version holding a number is found by bisection, in a few reads', async () => {
  const id = findingId(findClaims({ title: 't', body: LINE }, catalog)[0]);
  let reads = 0;
  const found = await whenWritten([id], { versions, bodyAt: async (n) => { reads += 1; return bodyOf(n); }, title: 't', catalog });
  assert.equal(found.get(id).pageVersion, 12);
  assert.equal(found.get(id).exact, true);
  assert.ok(reads <= MAX_PAGE_READS && reads <= 6, `read ${reads}`);
});

test('right when written, wrong since the label changed; or out of date the day it was written', () => {
  const f = { since: { firstWrong: { date: 'Jul 04, 2022' } } };
  const now = Date.UTC(2026, 10, 26);
  const before = writtenStory(f, { pageVersion: 12, at: '2020-12-05T00:00:00Z', exact: true }, now);
  assert.equal(before.relation, 'before_change');
  assert.match(before.message, /wrong since the label changed on 2022-07-0[34]/);
  const after = writtenStory(f, { pageVersion: 30, at: '2024-03-01T00:00:00Z', exact: true }, now);
  assert.equal(after.relation, 'after_change');
  assert.match(after.message, /out of date the day it was written/);
});

test('a page that cites the older label it copied says so in the written line, not only "out of date the day it was written"', () => {
  const f = { since: { firstWrong: { date: 'May 12, 2025' } }, cited: { fits: 'all', said: 'March 2024' } };
  const story = writtenStory(f, { pageVersion: 1, at: '2026-12-12T14:29:00Z', exact: true }, Date.UTC(2026, 11, 12));
  assert.equal(story.relation, 'after_change');
  assert.match(story.message, /from the March 2024 label it cites; that label had already been replaced on 2025-05-1[12]/);
  assert.doesNotMatch(story.message, /day it was written/);
});

test('checkPage dates a stale number once and keeps the date on later checks', async () => {
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const labels = { verdict: async () => ({ verdict: VERDICT.STALE, since: { lastRight: { version: 198, date: 'Jan 1, 2021' }, firstWrong: { version: 199, date: 'Jul 04, 2022' } }, current: { label: { version: 218 } } }) };
  let reads = 0;
  const pageHistory = { versions: async () => versions, bodyAt: async (n) => { reads += 1; return bodyOf(n); } };
  const page = { pageId: 'P', title: 't', body: OTHER + LINE };
  const rec = await checkPage(page, { catalog, labels, store, pageHistory, now: () => Date.UTC(2026, 10, 26) });
  assert.equal(rec.findings[0].written.relation, 'before_change');
  assert.equal(rec.findings[0].written.pageVersion, 12);
  const first = reads;
  await checkPage(page, { catalog, labels, store, pageHistory, now: () => Date.UTC(2026, 10, 27) });
  assert.equal(reads, first, 'no page history read the second time');
});

test('a long history stops at the read cap and says the date is approximate', async () => {
  const many = Array.from({ length: 5000 }, (_, i) => ({ number: i + 1, createdAt: new Date(Date.UTC(2010, 0, 1 + i)).toISOString() }));
  const id = findingId(findClaims({ title: 't', body: LINE }, catalog)[0]);
  let reads = 0;
  const found = await whenWritten([id], { versions: many, bodyAt: async (n) => { reads += 1; return n >= 4321 ? LINE : OTHER; }, title: 't', catalog });
  assert.equal(reads, MAX_PAGE_READS);
  assert.equal(found.get(id).exact, false);
  assert.ok(found.get(id).pageVersion >= 4321);
});
