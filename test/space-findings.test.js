// "What is out of date in this space?" as a
// Rovo action. Reads Perse's last check of each page in the space that the
// person can open; worst first; changes nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHandlers, SPACE_ROWS_MAX } from '../src/app/handlers.js';

function setup(pages, { canSee = null, extra = [], spaceOf = {} } = {}) {
  const m = new Map([...pages.map((p) => [`page:${p.pageId}`, p]), ...extra]);
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, list: async (pre) => [...m].filter(([k]) => k.startsWith(pre)).map(([key, value]) => ({ key, value })) };
  const asUser = async (url) => {
    if (url.startsWith('/wiki/api/v2/spaces?keys=MEDINFO')) return { ok: true, json: async () => ({ results: [{ id: '77', key: 'MEDINFO' }] }) };
    if (url.startsWith('/wiki/api/v2/spaces')) return { ok: true, json: async () => ({ results: [] }) };
    if (url.startsWith('/wiki/api/v2/pages?id=')) {
      const ids = decodeURIComponent(url.slice('/wiki/api/v2/pages?id='.length).split('&')[0]).split(',');
      return { ok: true, json: async () => ({ results: ids.filter((id) => !canSee || canSee.includes(id)).map((id) => ({ id, spaceId: spaceOf[id] ?? '77' })) }) };
    }
    throw new Error(`unexpected ${url}`);
  };
  return makeHandlers({ store, enqueue: async () => {}, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({ entries: [] }), labels: () => ({}) });
}

const waste = { id: 'a', raw: '14 days', verdict: 'stale', direction: 'stricter_than_label', labelDays: 30, product: { name: 'ENBREL' }, since: { firstWrong: { version: 199, date: 'Jul 04, 2022' } }, label: { version: 219 } };
const risk = { id: 'b', raw: '30 days', verdict: 'stale', direction: 'looser_than_label', labelDays: 20, product: { name: 'RYSTIGGO' }, since: { firstWrong: { version: 5, date: 'May 08, 2025' } }, label: { version: 11 } };
const right = { id: 'c', raw: '28 days', verdict: 'current', product: { name: 'Lantus' }, label: { version: 36 } };
const hand = { id: 'd', raw: '28 days', verdict: 'needs_manual_verification', code: 'FORM_UNCLEAR', product: { name: 'Toujeo' } };

test('lists every wrong number in the space, patient risk first, with the label version', async () => {
  const h = setup([
    { pageId: '1', spaceId: '77', title: 'SR-014', findings: [waste, right] },
    { pageId: '2', spaceId: '77', title: 'Vial guide', findings: [risk, hand] },
    { pageId: '3', spaceId: '99', title: 'Other space', findings: [waste] },
  ]);
  const out = await h.rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  assert.match(out, /^In MEDINFO, Perse has checked 2 pages you can open: 1 number matches the label; 3 need attention, worst first:/);
  const lines = out.split('\n').filter((l) => /^\d+\. /.test(l));
  assert.equal(lines.length, 3);
  assert.match(lines[0], /^1\. "Vial guide" \(page 2\): RYSTIGGO, Wrong: patient risk\. 30 days → the label says 20 days since version 5/);
  assert.match(lines[1], /^2\. "SR-014" \(page 1\): ENBREL, Wrong: waste\. 14 days → the label says 30 days since version 199/);
  assert.match(lines[2], /Toujeo, Needs Manual Verification/);
  assert.doesNotMatch(out, /Other space/);
});

test('the space comes from the Rovo context when not named; pages the person cannot open are left out', async () => {
  const h = setup([
    { pageId: '1', spaceId: '77', title: 'Open page', findings: [right] },
    { pageId: '2', spaceId: '77', title: 'Restricted page', findings: [risk] },
  ], { canSee: ['1'] });
  const out = await h.rovoSpaceFindings({ context: { confluence: { spaceKey: 'MEDINFO' } } });
  assert.equal(out, 'In MEDINFO, Perse has checked 1 page you can open: 1 number matches the label, and none is wrong or waiting for a person.');
});

test('fixed and dismissed numbers are not listed; an unknown space and a missing key say so', async () => {
  const h = setup([{ pageId: '1', spaceId: '77', title: 'p', dismissed: ['a'], findings: [waste, { ...risk, fixed: true }] }]);
  assert.match(await h.rovoSpaceFindings({ spaceKey: 'MEDINFO' }), /none is wrong or waiting for a person/);
  assert.equal(await h.rovoSpaceFindings({ spaceKey: 'NOPE' }), 'I cannot find a space with the key "NOPE" that you can open, so I cannot list its pages.');
  assert.match(await h.rovoSpaceFindings({}), /^Tell me which space to list/);
  assert.match(await h.rovoSpaceFindings({ spaceKey: 'MED INFO&type=x' }), /^Tell me which space to list/);
});

test(`at most ${SPACE_ROWS_MAX} lines; the rest are counted`, async () => {
  const findings = Array.from({ length: SPACE_ROWS_MAX + 3 }, (_, i) => ({ ...waste, id: `w${i}` }));
  const out = await setup([{ pageId: '1', spaceId: '77', title: 'Long', findings }]).rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  assert.equal(out.split('\n').filter((l) => /^\d+\. /.test(l)).length, SPACE_ROWS_MAX);
  assert.match(out, /\n\n3 more; the Perse page \(Apps, Perse\) lists them all\./);
});

test('the manifest declares the action for the agent, not for outside MCP agents', async () => {
  const { readFileSync } = await import('node:fs');
  const m = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  assert.match(m, /actions:\n(?:\s+- \S+\n)*\s+- space-storage-findings\n/);
  assert.match(m, /- key: rovo-space-findings\n\s+handler: index\.rovoSpaceFindings/);
  const mcp = m.slice(m.indexOf('rovo:mcp:'), m.indexOf('\n  action:'));
  assert.doesNotMatch(mcp, /space-storage-findings/);
});

test('the agent says which pages the daily label watch checked again, in this space only, current and recent only', async () => {
  const base = Date.now();
  const ago = (d) => new Date(base - d * 86400000).toISOString();
  const why = 'the ENBREL label changed (version 218 to 219)';
  const h = setup([
    { pageId: '1', spaceId: '77', title: 'SR-014', checkedAt: ago(2), findings: [right] },
    { pageId: '2', spaceId: '77', title: 'Checked since by a person', checkedAt: ago(1), findings: [right] },
    { pageId: '3', spaceId: '99', title: 'Other space', checkedAt: ago(2), findings: [right] },
    { pageId: '4', spaceId: '77', title: 'Old recheck', checkedAt: ago(40), findings: [right] },
    { pageId: '5', spaceId: '77', title: 'Restricted', checkedAt: ago(2), findings: [right] },
  ], { canSee: ['1', '2', '3', '4'], extra: [
    ['reopen:1', { at: ago(2), reason: why, result: '1 wrong' }],
    ['reopen:2', { at: ago(3), reason: why, result: '' }],
    ['reopen:3', { at: ago(2), reason: why, result: '' }],
    ['reopen:4', { at: ago(40), reason: why, result: '' }],
    ['reopen:5', { at: ago(2), reason: why, result: '' }],
  ] });
  const out = await h.rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  const tail = out.split('Checked again after a label change, with no one opening the page:\n')[1];
  assert.ok(tail, out);
  assert.deepEqual(tail.split('\n'), [`- "SR-014" (page 1): Checked again on ${ago(2).slice(0, 10)} without anyone opening or editing it, because ${why}.`]);
  assert.match(await h.rovoPageFindings({ pageId: '1' }), new RegExp(`UTC against FDA labels on DailyMed\\. Checked again on ${ago(2).slice(0, 10)} without anyone`));
  assert.doesNotMatch(await h.rovoPageFindings({ pageId: '2' }), /Checked again on/);
});

test('the watch lines stop at ten, newest first, and say how many more', async () => {
  const base = Date.now();
  const at = (i) => new Date(base - (i + 1) * 3600000).toISOString();
  const pages = Array.from({ length: 12 }, (_, i) => ({ pageId: String(i + 1), spaceId: '77', title: `P${i + 1}`, checkedAt: at(i), findings: [waste] }));
  const h = setup(pages, { extra: pages.map((p, i) => [`reopen:${p.pageId}`, { at: at(i), reason: 'a label changed', result: '' }]).reverse() });
  const out = await h.rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  const lines = out.split('\n').filter((l) => l.startsWith('- "'));
  assert.equal(lines.length, 10);
  assert.match(lines[0], /^- "P1" /);
  assert.match(out, /\n2 more on the Perse page \(Apps, Perse\), Label changes tab\.$/);
});

// Critical judge 14: the "Ask Perse in Rovo" button shows as soon as the sample
// pages exist; asked then, the agent said "none is wrong" with 5 pages unchecked.
test('pages still being checked in the space are said, never a false "none is wrong"', async () => {
  const at = new Date().toISOString();
  const old = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const page = { pageId: '1', spaceId: '77', title: 'Done', checkedAt: at, findings: [right] };
  const queued = (id) => [`progress:${id}`, { state: 'queued', at }];
  let out = await setup([page], { extra: [queued('8'), queued('9'), queued('5')], spaceOf: { 5: '99' } }).rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  assert.equal(out, 'In MEDINFO, Perse has checked 1 page you can open: 1 number matches the label, and none of those is wrong so far. 2 pages are still being checked; ask again in a minute.');
  out = await setup([page], { extra: [[`progress:8`, { state: 'queued', at: old }], queued('5')], spaceOf: { 5: '99' } }).rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  assert.match(out, /none is wrong or waiting for a person\.$/, 'a stale progress note or one in another space does not count');
  out = await setup([], { extra: [queued('8')] }).rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  assert.equal(out, 'Perse is still checking pages in MEDINFO: 1 page is still being checked; ask again in a minute.');
  out = await setup([{ ...page, findings: [risk] }], { extra: [queued('8')] }).rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  assert.match(out, /\n\n1 page is still being checked; ask again in a minute\.\n\nTo fix one/);
});

test('a "Check every page" run counts its pages until each is checked again', async () => {
  const start = new Date(Date.now() - 60 * 1000).toISOString();
  const before = new Date(Date.now() - 2 * 86400000).toISOString();
  const pages = [
    { pageId: '1', spaceId: '77', title: 'Re-checked', checkedAt: new Date().toISOString(), findings: [right] },
    { pageId: '2', spaceId: '77', title: 'Not yet', checkedAt: before, findings: [right] },
  ];
  let out = await setup(pages, { extra: [['spacecheck:77', { at: start, pages: 3 }]] }).rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  assert.match(out, /none of those is wrong so far\. 2 pages are still being checked/);
  out = await setup(pages, { extra: [['spacecheck:77', { at: before, pages: 3 }]] }).rovoSpaceFindings({ spaceKey: 'MEDINFO' });
  assert.match(out, /none is wrong or waiting for a person\.$/, 'an old run is over');
});
