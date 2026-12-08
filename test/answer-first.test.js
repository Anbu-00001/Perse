// Post-mortem judge, round 8: on the medicines a judge would type, Perse mostly
// said "Needs Manual Verification". When the label has the answer, give it:
// which kind the number is right for, wrong when it is wrong for every kind, the
// label's one-time-use sentence, and the leaflet's number for a dropped form.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { answerStorage } from '../src/app/answer.js';
import { checkText } from '../src/app/rovo.js';
import { buildCatalog } from '../src/products/catalog.js';
import { parseSpl } from '../src/resolver/index.js';
import { traceClaim, VERDICT } from '../src/history/timeline.js';
import { headline, stateOf, badge, stateWords, productChoices } from '../src/frontend/summary.js';
import { memoryStore } from './support/fixture-dailymed.js';
import copy from '../src/products/label-copy.json' with { type: 'json' };
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const offline = async () => { throw new Error('offline in this test'); };
const quietly = async (f) => { const log = console.log; console.log = () => {}; try { return await f(); } finally { console.log = log; } };
const labels = (store) => labelService({ store, fetch: offline, copy });
const check = async (text) => {
  const store = memoryStore();
  return (await quietly(() => checkPage({ pageId: 'p', title: 'FAQ', body: `<p>${text}</p>` }, { catalog, labels: labels(store), store, now: () => Date.parse('2026-12-08T12:00:00Z') }))).findings[0];
};

test('"Zepbound pen: 21 days" says which pen it is right for, with a choice of each', async () => {
  const f = await check('Zepbound pen: up to 21 days at room temperature.');
  assert.equal(f.verdict, VERDICT.NEEDS_MANUAL);
  assert.deepEqual(f.kinds, { right: ['single-dose pen'], wrong: [{ name: 'KwikPen', labelDays: 30 }] });
  assert.equal(badge(f).label, 'Which one?');
  assert.equal(headline(f), '21 days is right only for single-dose pen; the label gives 30 days for KwikPen.');
  assert.deepEqual(productChoices(f).map((c) => c.text), ['single-dose pen: 21 days is right', 'KwikPen: label says 30 days']);
  assert.deepEqual(productChoices({ ...f, resolved: { outcome: 'right' } }), []);
  const text = await quietly(() => checkText('Zepbound pen: up to 21 days at room temperature.', { catalog, labels: labels(memoryStore()) }));
  assert.match(text, /right for one kind, not another/);
});

test('a number wrong for every kind is wrong, not a question; and no single number is offered', async () => {
  const long = await check('Zepbound pen: 60 days at room temperature.');
  assert.equal(stateOf(long), 'risk');
  assert.equal(headline(long), '60 days → the label says 21 to 30 days, depending on the form.');
  assert.equal(long.labelDays, null);
  const short = await check('Zepbound pen: 14 days at room temperature.');
  assert.equal(stateOf(short), 'waste');
  assert.match(short.message, /the label gives 21 days to 30 days, depending on the form/);
  // No form and no condition in the sentence: not accused.
  assert.notEqual(stateOf(await check('Keep Enbrel for 60 days.') ?? { verdict: VERDICT.NEEDS_MANUAL }), 'risk');
  // Too long for one pen and too short for the other: which pen decides, so a person does.
  assert.equal((await check('Zepbound pen: 25 days at room temperature.')).verdict, VERDICT.NEEDS_MANUAL);
});

test('kinds that overlap are never offered as a choice', async () => {
  const f = await check('Wegovy: 28 days at room temperature.');
  assert.equal(f.verdict, VERDICT.NEEDS_MANUAL);
  assert.ok(!f.kinds, JSON.stringify(f.kinds));
});

test('an opened single-use vial: the label\'s own sentence is the answer', async () => {
  const f = await check('Rystiggo vial: use within 1 day of opening.');
  assert.match(headline(f), /^The label says: "Each RYSTIGGO vial is for one-time use only\."/);
  assert.ok(!f.labelDays);
  assert.equal(stateWords(f), 'See the label (the label answers in words)');
  const a = await quietly(() => answerStorage('How long does an opened Rystiggo vial last?', { catalog, labels: labels(memoryStore()) }));
  assert.match(a, /The label says: "Each RYSTIGGO vial is for one-time use only\."/);
  assert.doesNotMatch(a, /: up to \d/);
});

const spl = (s16, leaflet) => `<document><title>Testin</title><setId root="t"/><versionNumber value="2"/><component><section><code code="34069-5"/><text><paragraph>${s16}</paragraph></text></section></component><component><section><code code="42230-3"/><text><paragraph>${leaflet}</paragraph></text></section></component></document>`;

test('a form gone from the storage section but still in the leaflet: the leaflet is quoted, nothing is called wrong', () => {
  const now = parseSpl(spl('Discard the opened pen after 28 days.', 'Throw away the opened vial after 40 days. Take your pen every 7 days.'));
  assert.deepEqual(now.lines.map((l) => l.values[0]), [28], 'the leaflet gives no verdict');
  assert.deepEqual(now.leaflet, [{ quote: 'Throw away the opened vial after 40 days.', values: [40], kinds: ['vial'] }]);
  const before = parseSpl(spl('Discard the opened pen after 28 days. Discard the opened vial after 40 days.', 'x'));
  const t = traceClaim({ text: 'Testin vial: 40 days once opened.', days: 40 }, [{ version: 1, effectiveDate: '2024-01-01', label: before }, { version: 2, effectiveDate: '2026-01-01', label: now }]);
  assert.equal(t.verdict, VERDICT.NEEDS_MANUAL);
  assert.match(t.message, /^The patient leaflet in the label says 40 days \("Throw away the opened vial after 40 days\."\)\. The page matched label version 1/);
  const other = traceClaim({ text: 'Testin vial: 40 days once opened.', days: 40 }, [{ version: 1, effectiveDate: '2024-01-01', label: before }, { version: 2, effectiveDate: '2026-01-01', label: parseSpl(spl('Discard the opened pen after 28 days.', 'Throw away the opened pen after 40 days.')) }]);
  assert.doesNotMatch(other.message, /leaflet/, 'the leaflet sentence is about another form');
});

test('the badge asks only when Perse offers the choice, and a settled number shows its outcome', () => {
  const hand = { verdict: VERDICT.NEEDS_MANUAL };
  assert.equal(badge(hand).label, 'Needs Manual Verification');
  assert.equal(badge({ ...hand, code: 'PRODUCT_AMBIGUOUS', family: { right: ['Lantus'], wrong: [], unsure: [] } }).label, 'Which one?');
  assert.equal(badge({ ...hand, code: 'PRODUCT_AMBIGUOUS', family: { right: [], wrong: [], unsure: ['Semglee'] } }).label, 'Needs Manual Verification');
  assert.equal(badge({ ...hand, kinds: { right: ['pen'], wrong: [] }, resolved: { outcome: 'wrong' } }).label, 'Wrong');
  assert.equal(badge({ verdict: VERDICT.CURRENT }).label, 'Right');
});
