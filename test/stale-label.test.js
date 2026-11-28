// DailyMed down, but Perse read the label two days ago: check against that
// copy and say so, instead of leaving the page with no verdict.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { labelService } from '../src/app/labels.js';
import { net } from '../src/dailymed/client.js';
import { unreadable } from '../src/app/retry.js';

net.waitMs = 0;
const ENBREL = 'a002b40c-097d-47a5-957f-7a7b1807af7f';
const XML = readFileSync(new URL('./fixtures/labels/etanercept-v218.xml', import.meta.url), 'utf8');
const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => body });
const claim = { text: 'Enbrel single-dose prefilled syringe: room temperature up to 30 days', days: 30, product: { setId: ENBREL } };
const DAY = 24 * 3600 * 1000;

function setup() {
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); } };
  const net = { down: false };
  const fetch = async (url) => {
    if (net.down || (net.historyDown && url.includes('/history.json'))) throw new TypeError('fetch failed');
    if (url.endsWith(`/spls/${ENBREL}.xml`)) return ok(XML);
    if (url.includes('/history.json')) return ok({ data: { history: [{ spl_version: '218', published_date: 'May 11, 2026' }] }, metadata: { total_pages: '1' } });
    throw new Error(`unexpected ${url}`);
  };
  let t = Date.parse('2026-11-25T06:00:00Z');
  const make = () => labelService({ store, fetch, now: () => t });
  return { m, net, make, later: (ms) => { t += ms; } };
}

test('DailyMed down: the saved copy gives the verdict, the message says so, and the page is retried', async () => {
  const s = setup();
  assert.equal((await s.make().verdict(claim, ENBREL)).verdict, 'current');
  s.later(2 * DAY);
  s.net.down = true;
  const t = await s.make().verdict(claim, ENBREL);
  assert.equal(t.verdict, 'current');
  assert.ok(t.labelStale, 'marked as checked against the saved copy');
  assert.match(t.message, /could not be read just now, so this used Perse's copy of the label read on 2026-11-25/);
  assert.equal(unreadable({ findings: [{ labelStale: t.labelStale }] }).length, 1, 'retry picks it up');
  assert.equal(s.m.get(`label:${ENBREL}`).stale, undefined, 'the stale mark is never stored');
});

test('DailyMed up: no stale mark', async () => {
  const s = setup();
  await s.make().verdict(claim, ENBREL);
  s.later(2 * DAY);
  const t = await s.make().verdict(claim, ENBREL);
  assert.equal(t.labelStale, undefined);
  assert.doesNotMatch(t.message, /copy of the label/);
});

test('no saved copy, or a newer version known: still no verdict from a copy', async () => {
  const s = setup();
  s.net.down = true;
  await assert.rejects(s.make().verdict(claim, ENBREL));
  s.net.down = false;
  const labels = s.make();
  await labels.verdict(claim, ENBREL);
  s.net.down = true;
  await assert.rejects(labels.current(ENBREL, { refresh: true }));
});

test('the version list down but the label readable: the list read earlier still serves', async () => {
  const s = setup();
  await s.make().verdict(claim, ENBREL);
  s.later(2 * DAY);
  s.net.historyDown = true;
  const t = await s.make().verdict(claim, ENBREL);
  assert.equal(t.verdict, 'current');
  assert.equal(t.labelStale, undefined, 'the label itself was read fresh');
});
