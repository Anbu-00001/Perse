import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryLine } from '../src/frontend/summary.js';
import { stateOf } from '../src/frontend/summary.js';
import { productName } from '../src/frontend/summary.js';

test('the byline opens with one line: how many are wrong, waste or risk, then the rest', () => {
  const rec = {
    counts: { stale: 4, right_for_another_line: 1, warmer_than_label: 1, current: 3 },
    findings: [
      { id: 'a', verdict: 'stale', direction: 'stricter_than_label' }, { id: 'b', verdict: 'stale', direction: 'stricter_than_label' },
      { id: 'c', verdict: 'stale', direction: 'stricter_than_label' }, { id: 'd', verdict: 'stale', direction: 'stricter_than_label' },
      { id: 'e', verdict: 'right_for_another_line', direction: 'looser_than_label' }, { id: 'f', verdict: 'warmer_than_label', direction: 'looser_than_label' },
    ],
  };
  assert.equal(summaryLine(rec), "6 numbers don't match the label (2 patient risk, 4 waste); 3 right.");
  assert.equal(summaryLine({ counts: { current: 1, needs_manual_verification: 2 }, findings: [] }), '2 need manual verification; 1 right.');
  assert.equal(summaryLine({ counts: { stale: 1 }, findings: [{ id: 'x', verdict: 'stale', direction: 'stricter_than_label' }] }), "1 number doesn't match the label (1 waste).");
  assert.equal(summaryLine({ counts: {}, findings: [] }), 'No storage numbers found.');
  assert.equal(summaryLine(null), '');
  assert.equal(summaryLine({ counts: { checked_wrong: 1, current: 2 }, findings: [] }), "1 number doesn't match the label; 2 right.", 'a number a person checked and found wrong counts as wrong');
});

test('each number shows one of four states first: right, wrong (waste or patient risk), or check by hand', () => {
  assert.equal(stateOf({ verdict: 'current' }), 'right');
  assert.equal(stateOf({ verdict: 'stale', direction: 'stricter_than_label' }), 'waste');
  assert.equal(stateOf({ verdict: 'right_for_another_line', direction: 'looser_than_label' }), 'risk');
  assert.equal(stateOf({ verdict: 'warmer_than_label', direction: 'looser_than_label' }), 'risk');
  assert.equal(stateOf({ verdict: 'warmer_than_label' }), 'risk');
  assert.equal(stateOf({ verdict: 'not_in_label' }), 'wrong');
  assert.equal(stateOf({ verdict: 'needs_manual_verification' }), 'hand');
  assert.equal(stateOf({ verdict: 'needs_manual_verification', resolved: { outcome: 'right' } }), 'right');
  assert.equal(stateOf({ verdict: 'needs_manual_verification', resolved: { outcome: 'wrong' } }), 'wrong');
  assert.equal(stateOf({ verdict: 'dismissed' }), 'dismissed');
});

// Review, bug 3: the overview header, the page title and the byline
// counted the same numbers in different words. One record, three screens, one phrase.
test('the page title, the byline and the overview say the same counts in the same words', async () => {
  const { bylineTitle } = await import('../src/app/check.js');
  const { overviewOf } = await import('../src/app/overview.js');
  const { matchPhrase } = await import('../src/frontend/summary.js');
  const findings = [
    { id: 'a', verdict: 'stale', direction: 'stricter_than_label' }, { id: 'b', verdict: 'stale', direction: 'stricter_than_label' },
    { id: 'c', verdict: 'warmer_than_label' }, { id: 'd', verdict: 'not_in_label' }, { id: 'e', verdict: 'dismissed' },
  ];
  const rec = { pageId: '1', title: 'P', counts: { stale: 2, warmer_than_label: 1, not_in_label: 1, dismissed: 1 }, findings, dismissed: ['e'] };
  const phrase = "don't match the label (1 patient risk, 2 waste, 1 other)";
  assert.equal(bylineTitle(rec), `Perse: 4 ${phrase}`);
  assert.equal(summaryLine(rec), `4 numbers ${phrase}.`);
  const o = overviewOf([rec], new Set(['1']));
  assert.equal(`${o.open.length} ${matchPhrase(o.open.length, o)}`, `4 ${phrase}`);
  assert.equal(matchPhrase(1, { waste: 1 }), "doesn't match the label (1 waste)");
  assert.equal(matchPhrase(2, {}), "don't match the label", 'no breakdown when nothing is waste or risk');
  // Marked "not a drug number" but not yet re-checked: no longer counted as waste.
  const { wrongCounts } = await import('../src/frontend/summary.js');
  assert.deepEqual(wrongCounts({ counts: {}, findings: [{ id: 'x', verdict: 'stale', direction: 'stricter_than_label' }], dismissed: ['x'] }), { wrong: 0, risk: 0, waste: 0 });
});

test('while the first check runs, the byline says what it is doing', async () => {
  const { progressLine } = await import('../src/frontend/summary.js');
  assert.equal(progressLine(null), 'Waiting for the check to start.');
  assert.equal(progressLine({ state: 'queued' }), 'Waiting for the check to start.');
  assert.equal(progressLine({ state: 'reading', done: 0, total: 0 }), 'Reading the page.');
  assert.equal(progressLine({ state: 'reading', done: 4, total: 7 }), 'Reading the FDA labels on DailyMed: 4 of 7 products done.');
  assert.equal(progressLine({ state: 'reading', done: 0, total: 1 }), 'Reading the FDA labels on DailyMed: 0 of 1 product done.');
});

// Review, F4a: each card opens with one line.
test('every verdict has a one-line headline that says what the label says', async () => {
  const { headline, reasonOf, stateWords } = await import('../src/frontend/summary.js');
  const since = { firstWrong: { version: 199, date: 'Jul 4, 2022' } };
  assert.equal(headline({ raw: '14 days', verdict: 'stale', labelDays: 30, since }), '14 days → the label says 30 days since version 199 (Jul 4, 2022).');
  assert.equal(headline({ raw: '14 days', verdict: 'stale', labelDays: null, since }), '14 days: the label no longer gives it since version 199 (Jul 4, 2022).');
  // Review, bug 1: a number that changed twice is not dated to the first change.
  const twiceSince = { firstWrong: { version: 6, date: 'Oct 6, 2015', days: 42 } };
  assert.equal(headline({ raw: '28 days', verdict: 'stale', labelDays: 56, since: twiceSince }), '28 days → the label says 56 days today; version 6 (Oct 6, 2015) first changed it, to 42 days.');
  assert.equal(headline({ raw: '28 days', verdict: 'stale', labelDays: 30, since: { firstWrong: { version: 199, date: 'Jul 4, 2022', days: 30 } } }), '28 days → the label says 30 days since version 199 (Jul 4, 2022).');
  assert.equal(headline({ raw: '28 days', verdict: 'current', label: { version: 60 } }), '28 days matches the label (label version 60).');
  assert.equal(headline({ raw: '21 days', verdict: 'right_for_another_line', labelDays: 14 }), '21 days → the label says 14 days; 21 days is for another form.');
  assert.equal(headline({ raw: '28 days', verdict: 'right_for_another_line', otherKind: 'condition', labelDays: 14 }), '28 days → the label says 14 days; 28 days is for another condition.');
  assert.equal(headline({ raw: '1 day', verdict: 'not_in_label', labelDays: 1 }), '1 day → the label says 1 day.');
  assert.equal(headline({ raw: '6 weeks', verdict: 'not_in_label' }), '6 weeks: the label gives no such number for this form.');
  assert.match(headline({ raw: '28 days', verdict: 'warmer_than_label' }), /warmer than the label/);
  assert.equal(headline({ raw: '30 days', verdict: 'beyond_label', labelDays: 14 }), '30 days is beyond the label (it says 14 days), as the page itself says.');
  assert.equal(headline({ raw: '3 days', verdict: 'dismissed' }), '3 days: marked "not a drug number".');
  assert.equal(headline({ raw: '30 days', verdict: 'needs_manual_verification', code: 'PRODUCT_AMBIGUOUS', product: { name: 'adalimumab' }, family: { right: ['A', 'B'], wrong: [{ name: 'C', labelDays: 14 }], unsure: ['D'] } }), '30 days is right for 2 of 4 products named "adalimumab": which does the page mean?');
  assert.equal(headline({ raw: '7 days', verdict: 'needs_manual_verification', message: 'The page does not say which form. The label gives two numbers.' }), 'The page does not say which form.');
  assert.equal(headline({ raw: '7 days', verdict: 'needs_manual_verification', resolved: { outcome: 'right' } }), '7 days: checked by a person, right.');
  assert.equal(reasonOf({ verdict: 'not_in_label', code: 'WRONG_FOR_EVERY_LABEL' }), 'wrong for every label with this name');
  assert.equal(stateWords({ verdict: 'needs_manual_verification' }), 'Needs Manual Verification (Perse will not guess)');
  assert.equal(stateWords({ verdict: 'stale', direction: 'stricter_than_label' }), 'Wrong: waste (out of date: an older label version gave it)');
});

test('a name several products share offers each product Perse settled, never an unsettled one', async () => {
  const { productChoices } = await import('../src/frontend/summary.js');
  const f = { raw: '28 days', verdict: 'needs_manual_verification', code: 'PRODUCT_AMBIGUOUS', family: { right: ['Lantus'], wrong: [{ name: 'Toujeo', labelDays: 56 }], unsure: ['Semglee'] } };
  assert.deepEqual(productChoices(f).map((c) => [c.name, c.outcome, c.text]), [['Lantus', 'right', 'Lantus: 28 days is right'], ['Toujeo', 'wrong', 'Toujeo: label says 56 days']]);
  assert.deepEqual(productChoices({ ...f, resolved: { outcome: 'right' } }), []);
  assert.deepEqual(productChoices({ ...f, code: 'CONDITION_UNCLEAR' }), []);
});

test('a line with one number for several products names them, not "product not identified"', () => {
  const f = { raw: '28 days', verdict: 'needs_manual_verification', code: 'SEVERAL_PRODUCTS', product: null, family: { right: ['Lantus'], wrong: [{ name: 'TOUJEO', labelDays: 56 }], unsure: [] } };
  assert.equal(productName(f), 'Lantus, TOUJEO');
  assert.equal(productName({ product: { name: 'Prolia' }, family: { right: ['X'] } }), 'Prolia');
  assert.equal(productName({ product: null }), 'product not identified');
  assert.equal(productName({}, 'an unidentified product'), 'an unidentified product');
});

// Review, bug 1: the overview's label-change line for a number that changed twice.
test('label changes name the first change and today\'s number when they differ', async () => {
  const { labelChanges } = await import('../src/frontend/summary.js');
  const [x] = labelChanges([{ verdict: 'stale', raw: '28 days', labelDays: 56, pageId: 1, product: { name: 'Toujeo' }, since: { firstWrong: { version: 6, date: 'Oct 6, 2015', days: 42 } } }]);
  assert.equal(x.text, 'Toujeo: label version 6 (Oct 6, 2015) changed 28 days to 42 days (56 days today); 1 page still says 28 days.');
});

test('the overview names one next step: the sample, then a page to open, then Replay', async () => {
  const { nextStep } = await import('../src/frontend/summary.js');
  assert.match(nextStep({ numbers: 0, open: [] }), /^Create the sample/);
  assert.match(nextStep({ numbers: 12, open: [{}] }), /^Open a page under Needs attention/);
  assert.match(nextStep({ numbers: 12, open: [] }), /^Label changes → Replay/);
});

// First-use walk 2026-12-15: the popup's heading does not wrap, and a long first line
// ran past the popup's edge. Long lines go in wrapping bold text instead.
test('a headline too long for the popup heading is shown as wrapping text', async () => {
  const { headingFits } = await import('../src/frontend/fit.js');
  const nurse = summaryLine({ counts: { stale: 1, needs_manual_verification: 1, current: 1 }, findings: [{ id: 'a', verdict: 'warmer_than_label' }, { id: 'b', verdict: 'needs_manual_verification' }] });
  assert.ok(nurse.length > 50, nurse);
  assert.equal(headingFits(nurse), false);
  assert.equal(headingFits("6 numbers don't match the label (6 patient risk)."), true, 'run 7, which fitted');
  assert.equal(headingFits(''), true);
  const { readFileSync } = await import('node:fs');
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(byline, /const line = rec \? summaryLine\(rec\) : data\.title;/, 'the popup opens on the summary line');
  assert.match(byline, /headingFits\(line\) \? <Heading as="h3">\{line\}<\/Heading> : <Text><Strong>\{line\}<\/Strong><\/Text>/);
});

// Outside test (Sam, 2026-12-19): right after Create the sample the counts still said 0 pages.
test('after Create the sample, the next step says the pages are being checked and which to open', async () => {
  const { nextStep } = await import('../src/frontend/summary.js');
  const made = { ok: true, pages: 6, start: { title: 'Acme call guide CG-07: Prolia at room temperature' } };
  assert.equal(nextStep({ numbers: 0, open: [] }, made), 'Perse is checking the 6 sample pages now (about a minute); this page reads the counts again by itself. Meanwhile, open “Acme call guide CG-07: Prolia at room temperature”.');
  assert.match(nextStep({ numbers: 0, open: [] }, { error: 'x' }), /^Create the sample/);
  assert.match(nextStep({ numbers: 12, open: [{}] }, made), /^Open a page under Needs attention/);
});

test('the byline fix and the overview say what a cited label and "beyond the label" mean (outside test, 2026-12-19)', async () => {
  const fs = await import('node:fs');
  const byline = fs.readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(byline, /\{f\.citedSaid \? ` The page also says it follows the \$\{f\.citedSaid\} label; this does not change that line/);
  const overview = fs.readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  const { countedLine } = await import('../src/frontend/summary.js');
  assert.match(overview, /\{countedLine\(data\)\}/);
  assert.match(countedLine({ beyond: 2 }), /2 go beyond the label on purpose \(the page itself says so\)/);
  assert.match(overview, /<Sample onCreated=\{sampleMade\} \/>/);
});

test('a page with only numbers seen but not checked does not say none were found (review 24)', async () => {
  const { summaryLine } = await import('../src/frontend/summary.js');
  assert.equal(summaryLine({ counts: {}, findings: [], unread: [{ product: 'Taltz', raw: '6 days' }] }), '1 number seen, not checked.');
  assert.equal(summaryLine({ counts: {}, findings: [], unread: [] }), 'No storage numbers found.');
});
