import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visibleTo, overviewOf } from '../src/app/overview.js';
import { VERDICT } from '../src/history/timeline.js';
import { readFileSync } from 'node:fs';
import { pageUrl } from '../src/frontend/page-url.js';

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

// Review: the header said "28 out of date (15 waste, 10 patient risk)"; too-warm numbers were missing from risk.
test('the overview counts waste, risk and other the way the byline does, and they add up', () => {
  const o = overviewOf([{ pageId: '1', title: 'P', findings: [
    { verdict: VERDICT.STALE, direction: 'stricter_than_label' },
    { verdict: VERDICT.WARMER_THAN_LABEL },
    { verdict: VERDICT.NOT_IN_LABEL },
  ] }], new Set(['1']));
  assert.deepEqual([o.open.length, o.waste, o.risk, o.other], [3, 1, 1, 1]);
});

// Review, P3: the Label changes tab, one line per change.
test('the label changes behind out-of-date numbers are listed once each, with how many pages still say the old number', () => {
  const since = (v, date) => ({ firstWrong: { version: v, date } });
  const o = overviewOf([
    { pageId: '1', title: 'A', findings: [{ id: 'a', raw: '14 days', product: { name: 'Enbrel' }, verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, since: since(199, 'Jul 4, 2022') }] },
    { pageId: '2', title: 'B', findings: [
      { id: 'b', raw: '14 days', product: { name: 'Enbrel' }, verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, since: since(199, 'Jul 4, 2022') },
      { id: 'c', raw: '14 days', product: { name: 'Prolia' }, verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30, since: since(180, 'May 12, 2025') },
      { id: 'd', raw: '31 days', product: { name: 'Humira' }, verdict: VERDICT.NOT_IN_LABEL, direction: 'looser_than_label', labelDays: 14 },
    ] },
    { pageId: '3', title: 'Hidden', findings: [{ id: 'e', raw: '14 days', product: { name: 'Enbrel' }, verdict: VERDICT.STALE, labelDays: 30, since: since(199, 'Jul 4, 2022') }] },
  ], new Set(['1', '2']));
  assert.deepEqual(o.changes.map((c) => c.text), [
    'Enbrel: label version 199 (Jul 4, 2022) changed 14 days to 30 days; 2 pages still say 14 days.',
    'Prolia: label version 180 (May 12, 2025) changed 14 days to 30 days; 1 page still says 14 days.',
  ]);
});

test('every page the Perse screen names is a link to that page', () => {
  assert.equal(pageUrl('https://x.atlassian.net', '42'), 'https://x.atlassian.net/wiki/pages/viewpage.action?pageId=42');
  assert.equal(pageUrl('https://x.atlassian.net/', 42), 'https://x.atlassian.net/wiki/pages/viewpage.action?pageId=42');
  assert.equal(pageUrl(undefined, '42'), '/wiki/pages/viewpage.action?pageId=42');
  assert.ok(pageUrl('https://x.atlassian.net', '4&x=1').endsWith('pageId=4%26x%3D1'), 'an id cannot add to the address');
  const src = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  assert.equal(src.match(/<PageLink /g).length, 4, 'the findings table, the label changes, the dismissed list and the pages checked again after a label change');
  assert.doesNotMatch(src, /content: \w+\.pageTitle|p\.title\)\.join/, 'no page title as plain text in a table');
  assert.match(src, /const \[d\] = await Promise\.all\(\[ask\('overview'\), where\]\);[\s\S]*const where = [^\n]*site = c\.siteUrl[^\n]*\n\s*load\(where\);/, 'the address is known before the rows are drawn');
});

test('the Tools tab opens on Check any text and the sample; the chart writer and audit wait behind More tools', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  const more = src.slice(src.indexOf('function MoreTools()'), src.indexOf('function LabelsRead('));
  assert.match(more, /useState\(false\)/, 'folded until clicked');
  assert.match(more, /<Chart \/><Audit \/>/);
  const app = src.slice(src.indexOf('function App()'));
  assert.doesNotMatch(app, /<Chart \/>|<Audit \/>/, 'not drawn directly in the tabs');
  assert.match(app, /<CheckText \/>[\s\S]*<MoreTools \/>/);
});
