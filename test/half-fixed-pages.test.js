// A page whose title names the medicine and whose steps repeat the number: after some copies are corrected,
// Perse never says "right" while an old copy is left, and never "none found" about a number it saw (review 35, 2026-12-21).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage, bylineTitle } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { emptyNote, seenNote, stateOf } from '../src/frontend/summary.js';
import { askFor, ASK_PAGE, FIX_PAGE } from '../src/frontend/agent.js';
import { commentBody } from '../src/app/comment.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
/** One check; `fixes`: the changes already made on the page. */
async function check(title, lines, fixes = []) {
  const store = memoryStore();
  if (fixes.length) await store.set('page:p', { pageId: 'p', findings: [], fixes });
  const labels = labelService({ store, copy, fetch: async () => { throw new Error('offline'); } });
  const body = lines.map((l) => (l.startsWith('# ') ? `<h2>${l.slice(2)}</h2>` : `<p>${l}</p>`)).join('');
  return checkPage({ pageId: 'p', title, body }, { catalog, labels, store });
}
const said = (rec) => rec.findings.map((f) => `${f.raw} ${stateOf(f)}`);
const LEFT_OUT = 'How to handle a Trulicity pen left out of the refrigerator';
const FIXED = [{ from: '28 days', to: '14 days', at: '2026-12-21' }];

test('every copy of a wrong number is called wrong, and each can be corrected', async () => {
  const rec = await check(LEFT_OUT, ['# Steps', 'If it has been less than 28 days, the pen can be used.', 'If it has been longer than 28 days, ask the customer to discard it.']);
  assert.deepEqual(said(rec), ['28 days risk', '28 days risk']);
  assert.deepEqual(rec.findings.map((f) => [f.labelDays, f.fixBlocked]), [[14, undefined], [14, undefined]]);
  const more = await check('Aimovig left at room temperature', ['Aimovig is good for up to 14 days at room temperature.', '# Decision', 'More than 14 days: stop.']);
  assert.deepEqual(said(more), ['14 days risk', '14 days risk'], 'the short line repeats the wrong number above it');
});

test('after a fix, an old copy that is left is wrong or named, never "right" alone', async () => {
  const short = await check('Aimovig left at room temperature', ['Aimovig is good for up to 7 days at room temperature.', '# Decision', 'More than 2 weeks: stop.'], [{ from: '14 days', to: '7 days' }]);
  assert.deepEqual(said(short).sort(), ['2 weeks risk', '7 days right'], 'the same time in other words');
  const other = await check('Emgality out of the fridge', ['# Triage', 'No more than 7 days: the pen is fine.', 'More than 14 days: send a replacement.'], [{ from: '14 days', to: '7 days' }]);
  assert.equal(bylineTitle(other), 'Perse: 1 right, 1 seen, not checked');
  assert.match(seenNote(other.unread), /14 days \(the same number as one that was wrong on this page: read this line by hand\)/);
  const done = await check(LEFT_OUT, ['# Steps', 'If it has been less than 14 days, the pen can be used.', 'If it has been longer than 14 days, ask the customer to discard it.'], FIXED);
  assert.equal(bylineTitle(done), 'Perse: 2 right');
  const refund = await check('Trulicity storage and refunds', ['Trulicity keeps for 14 days at room temperature.', '# Refunds', 'Refunds take up to 28 days.', '# Cards', 'A new card takes 28 days to arrive.'], FIXED);
  assert.equal(bylineTitle(refund), 'Perse: 1 right', 'how long a refund takes is no copy');
});

test('"your pen is safe to use" is a limit of the medicine whatever the heading; a late dose or a shorter time is not', async () => {
  const wrong = await check('Dupixent room temperature question', ['# Reply to send', 'Hi, no more than 30 days is okay, so your pen is safe to use.']);
  assert.deepEqual(said(wrong), ['30 days risk']);
  assert.deepEqual(said(await check('Taltz room temperature question', ['# Reply to send', 'No more than 5 days is okay, so your pen is safe to use.'])), ['5 days right']);
  for (const line of ['If it is less than 10 days late, you can use it right away.', 'No more than 3 days is okay, so your pen is safe to use.', 'We refund a pen in up to 30 days.']) {
    const rec = await check('Storing your Taltz pen', ['# Questions', line]);
    assert.deepEqual(said(rec), [], line);
  }
});

test('a number seen and not judged is named, never "no storage numbers were found"', async () => {
  const rec = await check('Enbrel left out of the refrigerator', ['# Script', 'Up to 14 days: tell them so.']);
  assert.equal(bylineTitle(rec), 'Perse: 1 seen, not checked');
  assert.match(emptyNote(rec.unread), /^Perse checked no storage number on this page\. Perse saw ENBREL and 14 days/);
  const beside = await check('Taltz storage', ['Taltz keeps for 5 days at room temperature.', '# Contact', 'Up to 5 days: tell them so.']);
  assert.equal(bylineTitle(beside), 'Perse: 1 right', 'a line that agrees with the label adds no note to a good page');
  const steps = await check('Humira left out of the refrigerator', ['# Steps', 'Four days or so: ring the nurse.']);
  assert.equal(steps.unread.length, 1, 'the title says what the steps are about');
});

test('"was out for less than 3 days, so it is safe" is what happened, not the limit', async () => {
  assert.deepEqual(said(await check('Pen log', ['The Dupixent pen was at room temperature for less than 3 days, so it is safe to use.'])), []);
  const late = await check('Pen log', ['The Dupixent pen was at room temperature for less than 20 days, so it is safe to use.']);
  assert.deepEqual(late.findings.map((f) => [stateOf(f), f.code, Boolean(f.fixBlocked)]), [['risk', 'TIME_PASSED', true]]);
});

test('a storage time of a medicine Perse does not hold is counted under the title', async () => {
  assert.equal(bylineTitle(await check('Clinic notes', ['Soliris can be kept at room temperature for 5 days.'])), 'Perse: 1 seen, not checked');
});

test('one number for two medicines: the reason says to give each its own', async () => {
  const [f] = (await check('Clinic notes', ['Dupixent and Taltz can both be kept at room temperature for up to 30 days.'])).findings;
  assert.equal(f.fixBlocked, 'Each medicine named here has its own number. Write one sentence for each.');
});

test('the popup\'s Rovo button carries the fix request when a change is ready, else the question', () => {
  const f = { direction: 'looser_than_label', labelDays: 14 };
  assert.equal(askFor([f]), FIX_PAGE);
  for (const x of [[], undefined, [{ ...f, fixBlocked: 'by hand' }], [{ ...f, fixed: { from: '28 days' } }], [{ verdict: 'current', labelDays: 14 }]]) assert.equal(askFor(x), ASK_PAGE);
  assert.match(FIX_PAGE.prompt, /^Prepare the fix for every storage number on this page .*, then apply all of the changes\. I will confirm/);
});

test('the popup can show every change, and the comment does not say a number once matched', () => {
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(byline, /rec\.fixes\.slice\(showFixes \? 0 : -5\)/);
  assert.match(byline, /`Show all \$\{rec\.fixes\.length\}`/);
  const two = commentBody({ findings: [{ id: 'a', raw: '9 days', verdict: 'not_in_label', message: 'm' }, { id: 'b', raw: '8 days', verdict: 'not_in_label', message: 'm' }] });
  assert.match(two, /^<p>2 storage numbers on this page do not match the FDA label/);
});

test('an invoice is no storage time, and a pen forgotten for 3 weeks sets no limit', async () => {
  const bill = await check('Praluent left out of the refrigerator', ['# Answer', 'Up to 45 days at room temperature.', '# Billing', 'Invoices are due in no more than 45 days.', 'Within 45 days or so.']);
  assert.deepEqual([said(bill), bill.unread], [['45 days risk'], []]);
  const plain = await check('Praluent left out', ['# Answer', '30 days, under 77 F.', '# Notes', 'Invoices are due in 30 days.']);
  assert.equal(bylineTitle(plain), 'Perse: 1 right');
  const pens = await check('Trulicity left out of the refrigerator', ['# Refunds', 'No more than 28 days: the pen is fine.']);
  assert.deepEqual(said(pens), ['28 days risk'], 'a line that speaks of the pen is read under any heading');
  const forgot = await check('Repatha FAQ', ['# Can I travel with it?', 'Repatha can be out of the fridge for up to 30 days.', '# I forgot it on the counter for 3 weeks', 'You can still use it.']);
  assert.deepEqual(said(forgot), ['30 days right']);
});

test('"longer than 28 days? No." is no question for a person', async () => {
  assert.deepEqual(said(await check('Forteo pen after first use', ['# FAQ', 'Can I use it longer than 28 days? No. After 28 days throw the pen away, even if it is not empty.'])), ['28 days right']);
});

test('dates worked out from the wrong number are named after the fix', async () => {
  const dates = async (line) => (await check('Kevzara room temperature', ['Kevzara can be kept at room temperature for 14 days.', line], [{ from: '30 days', to: '14 days' }])).unread;
  assert.deepEqual(await dates('So a pen taken out on 1 March must be used by 31 March.'), [{ product: 'Kevzara', raw: '1 March to 31 March', why: 'dates' }]);
  assert.equal((await dates('A pen taken out on December 20 must be used by January 19.')).length, 1);
  assert.deepEqual(await dates('So a pen taken out on 1 March must be used by 15 March.'), []);
});
