import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { parseSpl } from '../src/resolver/index.js';
import { traceClaim, VERDICT, DIRECTION } from '../src/history/timeline.js';
import { versionHistory, archivedVersionXml, currentLabelXml } from '../src/dailymed/client.js';

const version = (f) => {
  const label = parseSpl(readFileSync(new URL(`./fixtures/labels/${f}`, import.meta.url), 'utf8'));
  return { version: label.version, effectiveDate: label.effectiveDate, label };
};
const enbrel = [version('etanercept-v198.xml'), version('etanercept-v199.xml'), version('etanercept-v218.xml')];
const mix5050 = [version('humalog-mix5050-v36.xml'), version('humalog-mix5050-v55.xml')];

test('Enbrel syringe, 14 days: out of date since the 2022 change, and stricter than the label (waste)', () => {
  const t = traceClaim({ text: 'Enbrel single-dose prefilled syringe: room temperature up to 14 days', days: 14 }, enbrel);
  assert.equal(t.verdict, VERDICT.STALE);
  assert.equal(t.since.lastRight.version, 198);
  assert.equal(t.since.firstWrong.version, 199);
  assert.equal(t.direction, DIRECTION.STRICTER);
  assert.equal(t.labelDays, 30);
  assert.match(t.message, /version 198/);
});

test('versions can arrive in any order', () => {
  const t = traceClaim({ text: 'Enbrel single-dose prefilled syringe: room temperature up to 14 days', days: 14 }, [...enbrel].reverse());
  assert.equal(t.since.firstWrong.version, 199);
});

test('Enbrel syringe, 30 days: current', () => {
  const t = traceClaim({ text: 'Enbrel single-dose prefilled syringe: room temperature up to 30 days', days: 30 }, enbrel);
  assert.equal(t.verdict, VERDICT.CURRENT);
  assert.equal(t.direction, null);
});

test('Enbrel syringe, 60 days: in no version, and looser than the label (patient risk)', () => {
  const t = traceClaim({ text: 'Enbrel single-dose prefilled syringe: room temperature up to 60 days', days: 60 }, enbrel);
  assert.equal(t.verdict, VERDICT.NOT_IN_LABEL);
  assert.equal(t.direction, DIRECTION.LOOSER);
  assert.match(t.message, /3 label versions/);
});

test('Enbrel with no form named stays Needs Manual Verification, even with history', () => {
  const t = traceClaim({ text: 'Enbrel: room temperature up to 14 days', days: 14 }, enbrel);
  assert.equal(t.verdict, VERDICT.NEEDS_MANUAL);
});

test('a form the label dropped goes to a person, with the version that dropped it; never called wrong', () => {
  const t = traceClaim({ text: 'Humalog Mix50/50 vial | opened | room temperature 28 days', days: 28 }, mix5050);
  assert.equal(t.verdict, VERDICT.NEEDS_MANUAL);
  assert.match(t.message, /matched label version 36 .* By version 55 .* no longer gives a number for this form/);
  assert.ok(!t.labelDays && !t.direction, 'nothing to fix it to');
});

test('a form that was never in the label stays Needs Manual Verification', () => {
  const t = traceClaim({ text: 'Humalog Mix50/50 FlexPen | opened | 10 days', days: 10 }, mix5050);
  assert.equal(t.verdict, VERDICT.NEEDS_MANUAL);
});

// DailyMed client, with a fake fetch.
const reply = (status, body, type = 'text') => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => body,
  json: async () => JSON.parse(body),
  arrayBuffer: async () => (typeof body === 'string' ? strToU8(body) : body).buffer,
  type,
});

test('history pages are followed and versions read', async () => {
  const pages = {
    1: { data: { spl: { setid: 'abc' }, history: [{ spl_version: 218, published_date: 'May 20, 2026' }] }, metadata: { total_pages: 2 } },
    2: { data: { spl: { setid: 'abc' }, history: [{ spl_version: 199, published_date: 'Jul 04, 2022' }] }, metadata: { total_pages: 2 } },
  };
  const fake = async (url) => reply(200, JSON.stringify(pages[new URL(url).searchParams.get('page')]));
  assert.deepEqual((await versionHistory(fake, 'abc')).map((v) => v.version), [218, 199]);
});

test('an archived version is unzipped; a missing one is null, not an error', async () => {
  const zip = zipSync({ 'small.xml': strToU8('<x/>'), 'label.xml': strToU8('<document>big label</document>'), 'img.jpg': strToU8('jpg') });
  const fake = async (url) => (url.includes('version=199') ? reply(200, zip) : reply(404, 'not found'));
  assert.equal(await archivedVersionXml(fake, 'abc', 199), '<document>big label</document>');
  assert.equal(await archivedVersionXml(fake, 'abc', 203), null);
  const notZip = async () => reply(200, '<html>no such version</html>');
  assert.equal(await archivedVersionXml(notZip, 'abc', 1), null);
});

test('a failed current-label request is an error, not an empty label', async () => {
  await assert.rejects(currentLabelXml(async () => reply(500, ''), 'abc'), /500/);
});

test('when the number matched several old versions, the newest of them dates the change', () => {
  const t = traceClaim(
    { text: 'Enbrel single-dose prefilled syringe: room temperature up to 14 days', days: 14 },
    [version('etanercept-v196.xml'), ...enbrel],
  );
  assert.equal(t.history.filter((h) => h.status === 'current').length, 2);
  assert.equal(t.since.lastRight.version, 198);
});

test('the published date is shown when DailyMed gives one', () => {
  const dated = enbrel.map((v) => ({ ...v, publishedDate: { 198: '2022-05-06', 199: '2022-07-04', 218: '2026-05-20' }[v.version] }));
  const t = traceClaim({ text: 'Enbrel single-dose prefilled syringe: room temperature up to 14 days', days: 14 }, dated);
  assert.equal(t.since.lastRight.date, '2022-05-06');
  assert.equal(t.since.firstWrong.date, '2022-07-04');
});

// Found in review (2026-11-26): Toujeo went 28 -> 42 -> 56 days, and the
// message said "changed to 56 days by version 6" above a version-6 quote of 42.
test('the first changed version is described with its own number, and today\'s is added', () => {
  const v199 = readFileSync(new URL('./fixtures/labels/etanercept-v199.xml', import.meta.url), 'utf8');
  const fake199 = parseSpl(v199.replaceAll('30 days', '21 days'));
  assert.ok(fake199.lines.some((l) => l.values?.includes(21)), 'the edited label says 21 days');
  const chain = [enbrel[0], { version: 199, effectiveDate: fake199.effectiveDate, label: fake199 }, enbrel[2]];
  const t = traceClaim({ text: 'Enbrel single-dose prefilled syringe: room temperature up to 14 days', days: 14 }, chain);
  assert.equal(t.since.firstWrong.version, 199);
  assert.match(t.message, /changed to 21 days by version 199 .* and gives 30 days today/);
  assert.match(t.since.firstWrong.quote, /21 days/);
  assert.equal(t.labelDays, 30, 'the fix still uses today\'s number');
});

test('when the first changed version already gives today\'s number, it is said once', () => {
  const t = traceClaim({ text: 'Enbrel single-dose prefilled syringe: room temperature up to 14 days', days: 14 }, enbrel);
  assert.match(t.message, /changed to 30 days by version 199/);
  assert.doesNotMatch(t.message, /today/);
});
