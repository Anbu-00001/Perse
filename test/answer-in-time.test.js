// Live run 2026-12-05: "Check any text" on a NovoLog line read 12 older label
// versions (75 s locally); Forge stops a UI call at 25 s, the call failed and
// the spinner never ended. When a person is waiting, Perse stops reading older
// versions at a deadline and says so; the page check (a queue job) does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { labelService } from '../src/app/labels.js';
import { net } from '../src/dailymed/client.js';

net.waitMs = 0;

const ENBREL = 'a002b40c-097d-47a5-957f-7a7b1807af7f';
const L = Object.fromEntries([198, 199, 218].map((v) => [v, readFileSync(new URL(`./fixtures/labels/etanercept-v${v}.xml`, import.meta.url), 'utf8')]));
const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => body, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) });
const claim = { text: 'Enbrel single-dose prefilled syringe: room temperature up to 14 days', days: 14, product: { setId: ENBREL } };

// Each old version takes 10 s to read on this fake clock.
function service(deadline) {
  let t = 0;
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); } };
  const reads = [];
  const fetch = async (url) => {
    if (url.endsWith(`/spls/${ENBREL}.xml`)) return ok(L[218]);
    if (url.includes('/history.json')) return ok({ data: { history: [218, 199, 198].map((v) => ({ spl_version: String(v), published_date: { 218: 'May 11, 2026', 199: 'Jul 04, 2022', 198: 'May 06, 2022' }[v] })) }, metadata: { total_pages: '1' } });
    const v = Number((url.match(/version=(\d+)/) ?? [])[1]);
    reads.push(v);
    t += 10_000;
    return ok(zipSync({ [`v${v}.xml`]: strToU8(L[v]) }));
  };
  return { reads, labels: labelService({ store, fetch, now: () => t, deadline }) };
}

test('with time left, the history is read as before', async () => {
  const { reads, labels } = service(60_000);
  const v = await labels.verdict(claim, ENBREL);
  assert.equal(v.verdict, 'stale');
  assert.equal(v.since.firstWrong.version, 199);
  assert.equal(v.outOfTime, undefined);
  assert.doesNotMatch(v.message, /stopped reading/);
  assert.deepEqual(reads.sort(), [198, 199]);
});

test('past the deadline, Perse stops reading older versions and says so', async () => {
  const { reads, labels } = service(5_000);
  const v = await labels.verdict(claim, ENBREL);
  assert.deepEqual(reads, [199], 'one read, then the clock is past the deadline');
  assert.equal(v.outOfTime, true);
  assert.match(v.message, /Perse stopped reading older label versions to answer in time; ask again and it reads further back\./);
  assert.notEqual(v.verdict, 'current', 'still wrong by today\'s label');
});

test('no deadline (a page check in the queue): no limit but the version count', async () => {
  const { reads, labels } = service(null);
  const v = await labels.verdict(claim, ENBREL);
  assert.equal(v.verdict, 'stale');
  assert.equal(reads.length, 2);
});

test('"Check any text", the Rovo check and the Rovo question pass a deadline 15 s ahead', async () => {
  const { makeHandlers, ANSWER_WITHIN_MS } = await import('../src/app/handlers.js');
  assert.equal(ANSWER_WITHIN_MS, 15000);
  const asked = [];
  const labels = (opts = {}) => { asked.push(opts); return { verdict: async () => { throw new Error('stop'); }, current: async () => { throw new Error('stop'); }, history: async () => { throw new Error('stop'); } }; };
  const h = makeHandlers({ store: { get: async () => null, set: async () => {}, list: async () => [] }, enqueue: async () => {}, asUser: async () => ({ ok: true, json: async () => ({ results: [] }) }), readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => ({ entries: [] }), labels, now: () => 1_000_000 });
  await h.ui.checkAnyText({ payload: { text: 'Lantus vials: 42 days after opening.' } });
  await h.rovoCheckText({ text: 'Lantus vials: 42 days after opening.' }).catch(() => {});
  await h.rovoAnswerQuestion({ question: 'How long is a Lantus vial good for once opened?' }).catch(() => {});
  assert.equal(asked.length, 3);
  for (const o of asked) assert.equal(o.deadline, 1_000_000 + 15000);
});

test('the "Check any text" spinner ends even when the call fails', () => {
  const src = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  const run = src.slice(src.indexOf('function CheckText'), src.indexOf('function LabelHistory'));
  assert.match(run, /try \{ setOut\(await invoke\('checkAnyText'[^]*?catch \(e\) \{ setOut\(\{ error: [^]*?finally \{ setBusy\(false\); \}/);
  const sample = src.slice(src.indexOf('function Sample'), src.indexOf('export const NO_ANSWER'));
  assert.match(sample, /onChange=\{\(o\) => \{ setSpace\(o\?\.value \?\? null\); setOut\(null\); \}\}/, 'a new space clears the old result');
  assert.match(sample, /isDisabled=\{!space \|\| busy\} onClick=\{create\}/, 'no second click while the first is writing');
});
