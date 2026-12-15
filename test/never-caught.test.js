// Six mutant rules were never caught by any test (found 2026-12-06 reading the
// mutant logs; see docs/DETAILS.md). Four of them guard the claim finder:
// each test below is the page text the guard exists for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findClaims } from '../src/page/claims.js';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { checkAsOf } from '../src/app/asof.js';
import { labelService } from '../src/app/labels.js';
import labelCopy from '../src/products/label-copy.json' with { type: 'json' };

const catalog = buildCatalog(JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')));
const claims = (title, body) => findClaims({ title, body }, catalog).map((c) => [c.raw, c.product?.name ?? null]);

test('"keep your appointments" is not a storage word (OT2)', () => {
  assert.deepEqual(claims('Humira visits', '<p>Keep your Humira appointments: the nurse visits again in 14 days.</p>'), []);
  assert.deepEqual(claims('Humira', '<p>Keep Humira in the refrigerator for up to 14 days.</p>').map((c) => c[0]), ['14 days'], 'a real "keep" still counts');
});

test('a short chart row with a dose word is still a chart row (OT9)', () => {
  const row = '<table><tbody><tr><th><p>Medicine</p></th><th><p>When</p></th><th><p>Days</p></th></tr><tr><td><p>Ozempic</p></td><td><p>after the first dose</p></td><td><p>56 days</p></td></tr></tbody></table>';
  assert.deepEqual(claims('Storage chart', row), [['56 days', 'Ozempic']]);
});

test('a data-retention time on a medicine page is not a drug number (NM4)', () => {
  assert.deepEqual(claims('Enbrel patient support', '<p>Record retention after opening a case is 30 days.</p>'), []);
});

test('under a storage question naming one medicine, a bare answer is its number; any other short line is not (SL4)', () => {
  const q = (h, line) => claims('FAQ', `<h2>${h}</h2><p>${line}</p>`);
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'Up to 14 days.'), [['14 days', 'Prolia']]);
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'About 2 weeks, below 77°F.'), [['2 weeks', 'Prolia']]);
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'Your nurse will call within 3 days.'), []);
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'The survey closes in 10 days.'), [], 'a short line that is not an answer');
  assert.deepEqual(q('How long can Prolia stay out of the fridge?', 'We will review your form in 5 days.'), []);
  assert.deepEqual(q('How long can Prolia or Xgeva stay out of the fridge?', 'Up to 30 days.'), [], 'two medicines: the answer does not say which');
  assert.deepEqual(q('Prolia appointments', 'Up to 14 days.'), [], 'the heading is not about storage');
  assert.deepEqual(q('Prolia storage', 'Up to 14 days.'), [], 'a heading that is not a question does not say which condition the bare number answers');
  assert.deepEqual(claims('Prolia out of the fridge', '<p>Your nurse will call within 3 days.</p>'), [], 'no heading: a line must still name its medicine');
});

test('a number about logs is not the medicine\'s when the medicine is named only after the "and" (blind judge 13)', () => {
  const one = (line) => claims('Notes', `<p>${line}</p>`);
  assert.deepEqual(one('Our logs are stored for 30 days and the Prolia team meets weekly.'), []);
  assert.deepEqual(one('Prolia and its log are stored for 30 days and the team meets weekly.'), [['30 days', 'Prolia']], 'the medicine comes first');
  assert.deepEqual(one('Once opened, log the date and keep Lantus vials for 28 days.'), [['28 days', 'Lantus']], 'the number comes after the "and"');
  assert.deepEqual(one('Logs say the syringe was stored for 14 days and Prolia was discarded.'), [['14 days', 'Prolia']], 'the first half names a medicine form');
  assert.deepEqual(one('Stored for 14 days and Prolia was discarded.'), [['14 days', 'Prolia']], 'the first half is not about logs');
});

const LEFT_OUT = 'How to handle a Prolia prefilled syringe left out of the refrigerator';
const GROUPS = '<p><strong>Expected result:</strong> You can place the exposure into one of two groups: up to 14 days, or more than 14 days.</p>';

test('a limit in a line with no storage word is read on a page titled for one medicine and storage (live JSM run, 2026-12-15)', () => {
  const quiet = (title, body) => findClaims({ title, body }, catalog).filter((c) => c.quiet).map((c) => [c.raw, c.product?.name]);
  assert.deepEqual(quiet(LEFT_OUT, GROUPS), [['14 days', 'Prolia'], ['14 days', 'Prolia']]);
  assert.deepEqual(quiet('Prolia team calendar', GROUPS), [], 'the title is not about storage');
  assert.deepEqual(quiet('Prolia and Xgeva left out of the refrigerator', GROUPS), [], 'two medicines: the line does not say which');
  assert.deepEqual(quiet(LEFT_OUT, '<h2>Enbrel</h2><p>Two groups: up to 14 days, or more than 14 days.</p>'), [], 'the heading names another medicine');
  assert.deepEqual(quiet(LEFT_OUT, '<p>Answer the caller in 14 days. The report is 14 days old.</p>'), [], 'no limit word before the number');
});

test('such a number is shown only when an older label version gave it, and each one can be fixed', async () => {
  const run = async (body, previous) => {
    const m = new Map(previous ? [['page:9', previous]] : []);
    const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
    const labels = labelService({ store, fetch: async () => { throw new Error('offline'); }, copy: labelCopy });
    return checkPage({ pageId: '9', title: LEFT_OUT, body }, { catalog, labels, store });
  };
  const first = await run(GROUPS);
  assert.deepEqual(first.findings.map((f) => [f.raw, f.verdict, f.labelDays]), [['14 days', 'stale', 30], ['14 days', 'stale', 30]]);
  assert.equal(first.findings[0].fixBlocked, undefined);
  const half = await run(GROUPS.replace('up to 14', 'up to 30'));
  assert.deepEqual(half.findings.map((f) => [f.raw, f.verdict, f.fixBlocked]), [['14 days', 'stale', undefined]], 'the second can be fixed too');
  assert.deepEqual((await run(GROUPS.replace(/14/g, '30'))).findings, [], 'the label\'s own number in such a line says nothing new');
  assert.deepEqual((await run(GROUPS.replace(/14/g, '10'))).findings, [], 'a number no label version gave is not about storage');
  const fixed = await run(GROUPS.replace(/14/g, '30'), { findings: [], fixes: [{ from: '14 days', to: '30 days' }] });
  assert.deepEqual(fixed.findings.map((f) => f.verdict), ['current', 'current'], 'numbers a person fixed stay counted as right');
  assert.deepEqual((await run(GROUPS.replace(/14/g, '30'), { findings: [], fixes: [{ from: '14 days', to: '28 days' }] })).findings, []);
  const marked = await run(GROUPS, { dismissed: [first.findings[0].id], findings: [] });
  assert.ok(marked.findings.some((f) => f.verdict === 'dismissed'), 'a number a person marked stays listed');
});

test('"was this page right on" leaves such a number out: it reads one label version, not the history', async () => {
  const pageHistory = { versions: async () => [{ number: 1, createdAt: '2025-01-01T00:00:00Z' }], bodyAt: async () => GROUPS };
  const r = await checkAsOf('2025-02-01', { pageHistory, title: LEFT_OUT, catalog, labels: { asOf: async () => ({ missing: 'x' }) } });
  assert.deepEqual(r.findings, []);
});
