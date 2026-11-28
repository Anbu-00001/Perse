// DailyMed sometimes drops a request for an old version's zip (seen on
// 2026-11-27: version 209 of Enbrel timed out while curl fetched it in 9 s).
// One failed old version must not sink a verdict, nor fake one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { labelService } from '../src/app/labels.js';
import { net, currentLabelXml } from '../src/dailymed/client.js';

net.waitMs = 0;
import { describe } from '../src/app/rovo.js';
import { ownerComment } from '../src/app/notify.js';

const ENBREL = 'a002b40c-097d-47a5-957f-7a7b1807af7f';
const L = Object.fromEntries([198, 199, 218].map((v) => [v, readFileSync(new URL(`./fixtures/labels/etanercept-v${v}.xml`, import.meta.url), 'utf8')]));
const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => body, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) });
const claim = { text: 'Enbrel single-dose prefilled syringe: room temperature up to 14 days', days: 14, product: { setId: ENBREL } };

function service(failures) {
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); } };
  const fetch = async (url) => {
    if (url.endsWith(`/spls/${ENBREL}.xml`)) return ok(L[218]);
    if (url.includes('/history.json')) return ok({ data: { history: [218, 199, 198].map((v) => ({ spl_version: String(v), published_date: { 218: 'May 11, 2026', 199: 'Jul 04, 2022', 198: 'May 06, 2022' }[v] })) }, metadata: { total_pages: '1' } });
    const v = Number((url.match(/version=(\d+)/) ?? [])[1]);
    if ((failures[v] ?? 0) > 0) { failures[v] -= 1; throw new TypeError('fetch failed'); }
    return ok(zipSync({ [`v${v}.xml`]: strToU8(L[v]) }));
  };
  return { m, labels: labelService({ store, fetch }) };
}

test('a version that fails once is fetched again, and the verdict is exact', async () => {
  const { labels } = service({ 199: 1 });
  const t = await labels.verdict(claim, ENBREL);
  assert.equal(t.verdict, 'stale');
  assert.equal(t.since.firstWrong.version, 199);
  assert.equal(t.versionsFailed, undefined);
});

test('a version that keeps failing is skipped for this check, said so, and never stored', async () => {
  const { m, labels } = service({ 199: 9 });
  const t = await labels.verdict(claim, ENBREL);
  assert.equal(t.verdict, 'stale', 'version 198 still matched, so "out of date" holds');
  assert.equal(t.since.lastRight.version, 198);
  assert.equal(t.versionsFailed, 1);
  assert.match(t.message, /1 older label version could not be read just now, so the change may be dated more widely than it is\. Perse will check again in 15 minutes/);
  assert.equal(m.has(`ver:${ENBREL}:199`), false, 'the failure is not cached as "not kept"');
  assert.equal(m.has(`ver:${ENBREL}:198`), true);
});

test('when no older version could be read, Perse says the label could not be read rather than "not in label"', async () => {
  const { labels } = service({ 199: 9, 198: 9 });
  await assert.rejects(labels.verdict(claim, ENBREL), /2 older label versions could not be read/);
});

test('a too-warm number is described as a heat risk, not as kept too long', () => {
  const f = { raw: '28 days', product: { name: 'Apidra' }, verdict: 'warmer_than_label', direction: 'looser_than_label', message: 'too warm' };
  const said = describe([f]);
  assert.match(said, /warmer than the label allows/);
  assert.doesNotMatch(said, /past its limit/);
  const c = ownerComment([{ ...f, id: 'x' }], {});
  assert.match(c, /warmer than the label allows/);
  assert.doesNotMatch(c, /past its limit/);
  assert.match(describe([{ ...f, verdict: 'stale' }]), /past its limit/, 'a number that is too long still says so');
});

const DOC = `<document><setId root="${ENBREL}"/></document>`;
test('each DailyMed request is tried twice: a dropped connection or a 5xx once is not a failure', async () => {
  const seq = (...steps) => { let i = 0; const calls = []; const f = async (u) => { calls.push(u); const s = steps[Math.min(i, steps.length - 1)]; i += 1; if (s === 'drop') throw new TypeError('fetch failed'); return { ok: s < 300, status: s, text: async () => DOC }; }; f.calls = calls; return f; };
  const dropOnce = seq('drop', 200);
  assert.equal(await currentLabelXml(dropOnce, ENBREL), DOC);
  assert.equal(dropOnce.calls.length, 2);
  const busyOnce = seq(503, 200);
  assert.equal(await currentLabelXml(busyOnce, ENBREL), DOC);
  const down = seq('drop', 'drop', 200);
  await assert.rejects(currentLabelXml(down, ENBREL), /fetch failed/);
  assert.equal(down.calls.length, 2, 'two tries, not more');
  const missing = seq(404, 200);
  await assert.rejects(currentLabelXml(missing, ENBREL), /404/);
  assert.equal(missing.calls.length, 1, 'a 404 is an answer, not retried');
});

test('the label service checks a too-warm vial against the vial line, on the real Novolin R label', async () => {
  const NR = 'aee7f1f3-612c-4027-8ce9-4fd1f41eed71';
  const xml = readFileSync(new URL('./fixtures/labels/novolin-r-current.xml', import.meta.url), 'utf8');
  const labels = labelService({ store: { get: async () => undefined, set: async () => {} }, fetch: async () => ok(xml) });
  const t = await labels.verdict({ text: 'Novolin R vial, opened: up to 86°F, 42 days', days: 42, product: { setId: NR } }, NR);
  assert.equal(t.verdict, 'warmer_than_label');
  assert.match(t.message, /label line for this form allows up to 77°F/);
});

test('a 200 answer that is not the label (an error page) is a failed read, never a label', async () => {
  const page = '<html><body>Service temporarily unavailable</body></html>';
  await assert.rejects(currentLabelXml(async () => ok(page), ENBREL), /did not return the label document/);
  const other = L[218].replaceAll(ENBREL, '00000000-0000-0000-0000-000000000000');
  await assert.rejects(currentLabelXml(async () => ok(other), ENBREL), /did not return the label document/, 'another label is not this one');
  assert.equal(await currentLabelXml(async () => ok(L[218]), ENBREL), L[218]);
});
