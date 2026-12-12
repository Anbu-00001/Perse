// "Replay a real label change": a test page with the older version's number,
// recorded as checked against that version, then the watch's own re-check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHandlers } from '../src/app/handlers.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { reopenEntry, reopenLine, reopenHistory, isLabelReason } from '../src/app/reopen.js';
import { replayReason, isReplay } from '../src/app/replay.js';
import { memoryStore } from './support/fixture-dailymed.js';
import { VERDICT } from '../src/history/timeline.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const offline = () => labelService({ store: memoryStore(), fetch: async () => { throw new Error('offline'); }, copy });

function setup() {
  const m = new Map();
  const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })), delete: async (k) => { m.delete(k); } };
  const queued = [];
  const posts = [];
  const asUser = async (path, init) => {
    if (init?.method === 'POST' && path === '/wiki/api/v2/pages') { posts.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({ id: '90', _links: { base: 'https://x/wiki', webui: '/p/90' } }) }; }
    return { ok: true, status: 200, json: async () => ({ results: [] }) };
  };
  const h = makeHandlers({ store, enqueue: async (b) => { queued.push(b); }, asUser, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels: offline, copy, now: () => Date.UTC(2026, 11, 12, 6) });
  return { h, m, queued, posts };
}

test('a replay writes one labelled test page with the old number, recorded against the older version, and queues the watch\'s re-check', async () => {
  const { h, m, queued, posts } = setup();
  const { changes } = await h.ui.labelHistory();
  const index = changes.findIndex((c) => c.version === 199 && c.from === 14 && c.to === 30 && c.before?.version === 198);
  assert.ok(index >= 0, 'the etanercept change of version 199 is in the list');
  const c = changes[index];
  assert.match((await h.ui.replayChange({ payload: { index, setId: c.setId, version: c.version } })).error, /Pick a space/);
  assert.match((await h.ui.replayChange({ payload: { spaceId: '42', index, setId: 'other', version: c.version } })).error, /not in the list/);
  const out = await h.ui.replayChange({ payload: { spaceId: '42', index, setId: c.setId, version: c.version } });
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.equal(out.url, 'https://x/wiki/p/90');
  assert.equal(posts.length, 1);
  assert.match(posts[0].title, /^Replay: /);
  assert.match(posts[0].body.value, /Replay test page/);
  assert.match(posts[0].body.value, /<td><p>14 days<\/p><\/td>/, 'the number version 198 gave');
  assert.match(posts[0].title, / UTC$/);
  const intro = posts[0].body.value.split('</p>')[0];
  assert.doesNotMatch(intro, /\d+ (days?|hours?)/, 'the intro gives no number Perse would read');
  assert.deepEqual({ ...m.get(`use:${c.setId}:90`), at: null }, { pageId: '90', at: null, labelVersion: 198, replay: true });
  assert.equal(m.get('progress:90').state, 'queued', 'the page-created event does not check it first');
  const run = [...m].find(([k]) => k.startsWith('watchrun:'))[1];
  assert.equal(run.replay, true);
  assert.deepEqual(run.changed[0].pageIds, ['90']);
  assert.equal(queued.length, 1);
  assert.equal(queued[0].pageId, '90');
  assert.equal(queued[0].reason, replayReason(c));
  assert.ok(isLabelReason(queued[0].reason) && isReplay(queued[0].reason));

  // The re-check itself, as the queue runs it: the number is out of date since version 199.
  const rec = await checkPage({ pageId: '90', title: posts[0].title, body: posts[0].body.value }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.UTC(2026, 11, 12, 6) });
  const [f] = rec.findings;
  assert.equal(f.verdict, VERDICT.STALE);
  assert.equal(f.since?.firstWrong?.version, 199);
  const entry = reopenEntry(queued[0].reason, rec, 'Perse: 1 doesn\'t match the label');
  assert.match(reopenLine(entry, rec), /^Replay on 2026-12-12: a person clicked Replay, and Perse checked this page again the way its daily label watch does, because the .* label changed \(version 198 to 199\)\. The label change is real; its timing here is a replay\.$/);
  const list = reopenHistory([{ key: `watchrun:${run.at}`, value: run }], new Map([['90', { ...rec, title: posts[0].title }]]), new Set(['90']), new Map([['90', entry]]));
  assert.equal(list[0].replay, true);
  assert.equal(list[0].shown[0].result, 'Perse: 1 doesn\'t match the label');
});

test('a watch reopen is never called a replay', () => {
  const rec = { checkedAt: '2026-12-12T00:00:00Z' };
  assert.match(reopenLine(reopenEntry('the Enbrel label changed (version 218 to 219)', rec, 'x'), rec), /^Checked again on 2026-12-12 without anyone opening or editing it/);
  assert.equal(reopenHistory([{ key: 'watchrun:a', value: { at: '2026-12-12T00:00:00Z', changed: [{ title: 'x', from: 1, to: 2, pageIds: [] }] } }], new Map(), new Set(), new Map())[0].replay, undefined);
});

test('no replay when the older label version does not give that number, or cannot be read', async () => {
  for (const version of [async () => ({ label: { lines: [] } }), async () => { throw new Error('DailyMed down'); }]) {
    const { h, m, queued, posts } = setup();
    const { changes } = await h.ui.labelHistory();
    const index = changes.findIndex((c) => c.version === 199 && c.from === 14 && c.before?.version === 198);
    const c = changes[index];
    const h2 = makeHandlers({ store: { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, list: async () => [] }, enqueue: async (b) => { queued.push(b); }, asUser: async () => { posts.push(1); return { ok: true, json: async () => ({ id: '91' }) }; }, readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels: () => ({ version }), copy });
    const out = await h2.ui.replayChange({ payload: { spaceId: '42', index, setId: c.setId, version: c.version } });
    assert.match(out.error, /does not match the older label version|could not be read/);
    assert.equal(posts.length, 0, 'no page written');
    assert.equal(queued.length, 0);
  }
});

test('with generic names on, the replay page\'s title and intro use the generic name; its row is still read for that label', async () => {
  const { h, m, posts, queued } = setup();
  m.set('settings:names', { generic: true });
  const { changes } = await h.ui.labelHistory();
  const index = changes.findIndex((c) => c.version === 199 && c.from === 14 && c.before?.version === 198);
  const c = changes[index];
  assert.equal((await h.ui.replayChange({ payload: { spaceId: '42', index, setId: c.setId, version: c.version } })).ok, true);
  assert.doesNotMatch(posts[0].title, /enbrel/i, posts[0].title);
  assert.match(posts[0].title, /etanercept/);
  assert.doesNotMatch(posts[0].body.value.split('</p>')[0], /enbrel/i);
  assert.equal(queued.length, 1);
});
