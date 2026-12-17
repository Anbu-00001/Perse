// Blind judge 15 (2026-12-16) wrote sentences the checker had not met: pages that
// allow 86°F were called right, and true sentences about time already passed were
// called wrong and "fixed". Read here against the shipped label copy, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage, softened } from '../src/app/check.js';
import { answerStorage } from '../src/app/answer.js';
import { buildCatalog } from '../src/products/catalog.js';
import { setsNoLimit, softly } from '../src/page/elapsed.js';
import { findCeilings } from '../src/resolver/temperature.js';
import { findDurations } from '../src/resolver/durations.js';
import { storageChanges } from '../src/history/changes.js';
import { emptyNote, headline, reasonOf, seenNote, stateOf } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const deps = () => { const store = memoryStore(); return { catalog, store, labels: labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }) }; };
const page = (body, title = '') => checkPage({ pageId: 'p', title, body }, { ...deps(), now: () => Date.parse('2026-12-16T18:00:00Z') });
const line = async (s, title) => (await page(`<p>${s}</p>`, title)).findings.map((f) => `${f.raw} ${f.verdict}`);
const WARM = 'warmer_than_label';

test('ways to allow 86°F that a label of 77°F does not', async () => {
  for (const words of ['Do not store above 86°F (30°C)', 'do not exceed 86°F', 'must not go above 86°F', 'Maximum temperature: 86°F', 'no more than 86°F', 'less than 86°F', 'never let the pen get above 86°F', '86°F or below', '86°F maximum', '30 degrees C or less', 'room temperature (86°F)']) {
    assert.deepEqual(await line(`Humira pens can be kept out of the fridge for 14 days, ${words}.`), [`14 days ${WARM}`], words);
  }
  assert.deepEqual(await line('Humira pens can be kept out of the fridge for 14 days. Do not store above 77°F.'), ['14 days current']);
});

test('"not less than" and a heat warning are no upper limit', () => {
  assert.deepEqual(findCeilings('keep at not less than 68°F'), []);
  assert.deepEqual(findCeilings('Do not expose the pump to temperatures above 98.6°F'), []);
});

test('a limit in the heading, the next bullet or a chart column goes with the days', async () => {
  const of = async (b) => (await page(b, 'Humira storage')).findings.map((f) => f.verdict);
  assert.deepEqual(await of('<h2>Humira pens out of the fridge</h2><ul><li>Up to 14 days at room temperature</li><li>No warmer than 86°F</li></ul>'), [WARM]);
  assert.deepEqual(await of('<h2>Out of the fridge, up to 86°F</h2><p>Humira pen: 14 days at room temperature</p>'), [WARM]);
  assert.deepEqual(await of('<table><tr><th>Medicine</th><th>Days at room temperature</th><th>Max °F</th></tr><tr><td>Humira pen</td><td>14</td><td>86</td></tr></table>'), [WARM]);
  // The next bullet is about another medicine, so its limit is not Humira's.
  assert.deepEqual((await page('<ul><li>Humira pens: 14 days at room temperature</li><li>Dupixent pens: no warmer than 86°F</li></ul>')).findings.map((f) => f.verdict), ['current']);
});

test('a temperature Perse cannot read as a limit is never passed over as right', async () => {
  const [f] = (await page('<p>Humira pens: 14 days at room temperature. Keep the cupboard from rising past 86°F.</p>')).findings;
  assert.equal(f.verdict, 'needs_manual_verification');
  assert.equal(f.code, 'TEMPERATURE_UNREAD');
  assert.match(f.message, /also gives 86°F \(30°C\).*up to 77°F/);
  assert.deepEqual(await line('Humira pens: 14 days at room temperature. A car can reach 120°F.'), ['14 days current'], 'heat, not a room');
});

test('time passed, time left, an old label and a question are no limit', async () => {
  for (const s of [
    'A Humira pen was left out of the fridge for 5 days.',
    "A patient's Rystiggo vial has been out of the fridge for 25 days.",
    'A patient left their Humira pen at room temperature for 20 days.',
    'Her Prolia syringe spent 9 days at room temperature.',
    'A Humira pen that has been out for 9 days is still within its time at room temperature.',
    'If your Humira pen has been out of the fridge for 20 days, throw it away.',
    'A Trulicity pen that was out of the refrigerator for 2 days can still be used.',
    'Do not keep an opened Lantus pen for 56 days.',
    'Until 2022 the Enbrel syringe label said 14 days at room temperature.',
    'Enbrel syringes used to keep only 14 days at room temperature.',
    'The room temperature limit on the Prolia label previously was 14 days.',
    'Can a Repatha autoinjector be used after 10 days out of the fridge?',
    'A Toujeo pen kept at room temperature does not need to be thrown away after 28 days.',
  ]) assert.deepEqual(await line(s), [], s);
  assert.deepEqual(await line('The Prolia label changed its room temperature limit from 14 days to 30 days.'), ['30 days current']);
  assert.deepEqual(await line('Humira can be kept at room temperature for 14 days, not 30 days.'), ['14 days current']);
});

test('a real limit in the same kind of words is still checked', async () => {
  for (const [s, v] of [
    ['A Humira pen that has been at room temperature for more than 30 days must be discarded.', '30 days not_in_label'],
    ['Once a Humira pen has been taken out of the fridge, it can be kept for 30 days at room temperature.', '30 days not_in_label'],
    ['Humira pens left at room temperature are good for 30 days.', '30 days not_in_label'],
    ['Toujeo SoloStar can be used for another 28 days after opening.', '28 days stale'],
    ['Opened Toujeo SoloStar: 28 days from first use, then throw it away even if there is insulin left.', '28 days stale'],
    ['How long does Humira last out of the fridge? 30 days at room temperature.', '30 days not_in_label'],
  ]) assert.deepEqual(await line(s), [v], s);
});

test('a conclusion the label does not bear out is wrong, with no fix', async () => {
  const [f] = (await page('<p>A Humira pen that has been out of the fridge for 25 days can still be used.</p>')).findings;
  assert.equal(f.verdict, 'not_in_label');
  assert.equal(stateOf(f), 'risk');
  assert.equal(f.code, 'TIME_PASSED');
  assert.match(f.fixBlocked, /^25 days here is how long the medicine has been out.*Rewrite it by hand\.$/);
  assert.equal(softly('discards', 'looser_than_label'), 'fine');
  assert.equal(softly('discards', 'stricter_than_label'), 'wrong');
  assert.equal(softly('permits', 'stricter_than_label'), 'fine');
  assert.equal(softened({ soft: 'discards', raw: '14 days' }, { verdict: 'current' }).verdict, 'current', 'the label\'s own number stays right');
  const text = 'If it has been open for 28 days, throw it away.';
  assert.equal(setsNoLimit(text, findDurations(text)[0]), 'discards');
});

test('a line under a brand heading takes the condition from the title or the heading above it', async () => {
  const body = '<h2>Lantus</h2><ul><li>Vial: 28 days</li></ul><h2>Toujeo</h2><ul><li>SoloStar pen: 42 days</li></ul>';
  assert.deepEqual((await page(body, 'How long insulin lasts after opening')).findings.map((f) => `${f.raw} ${f.verdict}`).sort(), ['28 days current', '42 days stale']);
  const nested = (await page('<h2>After opening</h2><h3>Toujeo</h3><p>SoloStar pen: 42 days</p>', 'Insulin guide')).findings;
  assert.deepEqual(nested.map((f) => f.verdict), ['stale']);
  assert.equal(nested[0].excerpt, 'SoloStar pen: 42 days', 'the reader sees the page\'s own words');
  assert.deepEqual((await page('<h2>After opening</h2><p>x</p><h2>Toujeo</h2><p>SoloStar pen: 42 days</p>', 'Insulin guide')).findings, [], 'a heading beside it says nothing about it');
  assert.deepEqual((await page(body, 'Insulin storage')).findings, [], 'no condition named: not guessed');
});

test('time used plus time left is a limit, and is checked', async () => {
  for (const [s, v] of [
    ['After 10 days at room temperature, a Humira pen still has 4 days left.', '10 days used + 4 days left current'],
    ['A Lantus vial opened 10 days ago can be used for another 18 days.', '10 days used + 18 days left current'],
    ['You opened your Levemir pen two weeks ago, so you have four weeks left.', 'two weeks used + four weeks left current'],
    ['You took Aimovig out of the fridge 5 days ago, so you still have 9 days left.', '5 days used + 9 days left not_in_label'],
    ['If Dupixent has been out for 12 days, it is still good for 16 more days.', '12 days used + 16 days left not_in_label'],
  ]) assert.deepEqual(await line(s), [v], s);
  const [f] = (await page('<p>You took Aimovig out of the fridge 5 days ago, so you still have 9 days left.</p>')).findings;
  assert.equal(f.days, 14);
  assert.match(f.fixBlocked, /adds up to 14 days/);
  assert.deepEqual(await line('You opened the Humira box 5 days ago and have 9 days left until your next dose.'), [], 'a dose, not a limit');
});

test('a temperature with no number of days is checked against the label', async () => {
  const of = async (s, t) => (await page(`<p>${s}</p>`, t)).findings;
  const [f] = await of('Humira pens can be kept at room temperature up to 86°F.');
  assert.equal(f.verdict, WARM);
  assert.equal(stateOf(f), 'risk');
  assert.equal(headline(f), 'Up to 86°F (30°C) → the label says up to 77°F (25°C).');
  assert.equal(f.days, null);
  assert.match(f.quotes[0], /77°F/);
  for (const s of ['Store Prolia at room temperature, up to 30°C.', 'Never let an Enbrel syringe get warmer than 95°F.', 'Aimovig is okay at room temperature as long as it stays under 86 degrees.', 'Protect Dupixent from temperatures above 86°F.', 'Store unopened Ozempic pens in the refrigerator at 45°F to 55°F.']) assert.deepEqual((await of(s)).map((x) => x.verdict), [WARM], s);
  for (const s of ['Keep Humira pens below 77°F.', 'Trulicity pens can be kept at up to 30°C.']) assert.deepEqual((await of(s)).map((x) => x.verdict), ['current'], s);
  assert.deepEqual((await of('Keep it at room temperature, up to 86°F.', 'Humira storage')).map((x) => x.verdict), [WARM], 'the medicine from the title');
  for (const s of ['My Humira pen was left in a car that reached 95°F.', 'My Humira pen was kept below 95°F all week.', 'Store the battery of the Enbrel autoinjector at up to 104°F.', 'Can Humira be kept at up to 86°F?', 'Do not use the Enbrel autoinjector if the error symbol says it is above 104°F; keep it cool.', 'The diluted Stelara solution can be kept at up to 95°F.']) assert.deepEqual(await of(s), [], s);
});

test('a page that lets a medicine freeze is a patient risk where the label forbids it', async () => {
  const of = async (s) => (await page(`<p>${s}</p>`)).findings;
  for (const s of ['Trulicity pens can be frozen for later use.', 'Keep Lantus in the freezer until you need it.', 'You can freeze spare Humira pens.', 'Freezing Prolia syringes will not hurt them.', 'An Ozempic pen that froze can still be used once it has thawed.']) {
    const fs = await of(s);
    assert.deepEqual(fs.map((f) => [f.code, stateOf(f)]), [['FREEZE', 'risk']], s);
    assert.match(headline(fs[0]), /→ the label says do not freeze\.$/);
    assert.equal(reasonOf(fs[0]), 'the label says do not freeze');
    assert.equal(fs[0].direction, null, 'no fix button');
  }
  for (const s of ['Do not freeze Humira.', 'Humira must never be kept in the freezer.', 'Freeze the ice packs, then pack your Humira pens beside them.', 'Humira pens may freeze next to the cooling plate.', 'An Ozempic pen that froze cannot be used.']) assert.deepEqual(await of(s), [], s);
});

test('a chart that names the medicine in its corner cell, and days people say in other words', async () => {
  assert.deepEqual((await page('<table><tbody><tr><th>Levemir</th><th>Days after opening</th></tr><tr><td>Vial</td><td>42</td></tr><tr><td>Pen</td><td>28</td></tr></tbody></table>')).findings.map((f) => `${f.raw} ${f.verdict}`).sort(), ['28 days not_in_label', '42 days current']);
  for (const [s, v] of [
    ['Humira pens that have sat out on the counter for more than a week should be tossed.', 'a week not_in_label'],
    ['After the first injection, an Ozempic pen is good for 28 days.', '28 days right_for_another_line'],
    ['Throw your Levemir FlexPen away 28 days after you start using it.', '28 days not_in_label'],
  ]) assert.deepEqual(await line(s), [v], s);
});

test('the pop-up names what it saw and did not check', async () => {
  const warm = [{ product: 'Humira', raw: '86°F', why: 'temperature' }];
  assert.equal(emptyNote(warm), 'Perse found no storage limit to check on this page. Seen, not checked: Humira and 86°F (a temperature Perse could not match to one line of the label).');
  const out = await page('<p>A Humira pen was left out of the fridge for 5 days.</p>');
  assert.match(emptyNote(out.unread), /Humira and 5 days \(how long it has been out, not a limit\)/);
  assert.deepEqual((await page('<p>A Humira pen was left out of the fridge for 5 days. It keeps 14 days at room temperature.</p>')).unread, [], 'said only where nothing else was found');
  assert.match(seenNote([{ product: 'Ozempic', raw: '9 days' }, warm[0]]), /^Seen, not checked: Ozempic and 9 days, in a line with no storage words.*Also seen, not checked: Humira and 86°F/);
});

test('a question about freezing gets the label\'s own words', async () => {
  const a = await answerStorage('Can Ozempic be kept in the freezer?', deps());
  assert.match(a, /Do not store in the freezer/);
  assert.match(a, /Do not freeze OZEMPIC/);
  assert.doesNotMatch(a, /no line for exactly what was asked/);
  assert.match(await answerStorage('Can I freeze Lovenox?', deps()), /found no sentence about freezing/);
});

test('the saved Rystiggo label has one storage change, at room temperature', () => {
  const rows = storageChanges(copy, (s) => s).filter((c) => copy.products[c.setId ?? c.product]?.key === 'rystiggo');
  assert.deepEqual(rows.map((c) => [c.condition, c.from, c.to, c.version]), [['at room temperature', 30, 20, 5]]);
});

test('a medicine in use goes back in the fridge only where its label allows it', async () => {
  const of = async (s, t) => (await page(s.startsWith('<') ? s : `<p>${s}</p>`, t)).findings;
  for (const [s, t] of [
    ['Put your opened Toujeo pen back in the fridge between doses to keep it fresh.'],
    ['After you start a Lantus SoloStar pen, you can keep it in the refrigerator or at room temperature.'],
    ['Never share pens. The Toujeo pen in use can be refrigerated if you prefer.'],
    ['<h3>Can I put my opened Lantus pen back in the fridge?</h3><p>Yes, you can refrigerate it between doses.</p>'],
    ['<table><tbody><tr><th>Form</th><th>State</th><th>Where</th></tr><tr><td>SoloStar pen</td><td>In use</td><td>fridge or room temperature</td></tr></tbody></table>', 'Lantus by form'],
  ]) {
    const fs = await of(s, t);
    assert.deepEqual(fs.map((f) => [f.code, stateOf(f), f.direction]), [['CHILL', 'risk', null]], s);
    assert.match(headline(fs[0]), /→ the label says do not refrigerate once in use\.$/);
    assert.equal(reasonOf(fs[0]), 'the label says do not refrigerate once in use');
    assert.match(fs[0].quotes[0], /do not refrigerate/i);
  }
  const [ask] = await of('Keep opened Lantus in the refrigerator.');
  assert.deepEqual([ask.code, stateOf(ask)], ['CHILL', 'hand'], 'the vial may, the pen may not');
  for (const s of ['An opened Lantus vial can be kept in the refrigerator.', 'Opened Victoza pens can be refrigerated.', 'Store Toujeo pens in the refrigerator until opened.', 'Keep unopened Toujeo pens in the fridge.', 'Do not put an opened Toujeo pen back in the fridge.', 'Store Toujeo in the refrigerator.']) assert.deepEqual(await of(s), [], s);
});

test('what a second unseen set of sentences found', async () => {
  const of = async (s, t) => (await page(`<p>${s}</p>`, t)).findings.map((f) => `${f.code ?? ''} ${stateOf(f)}`.trim());
  const state = async (s) => (await page(`<p>${s}</p>`)).findings.map((f) => `${f.raw} ${stateOf(f)}`).sort();
  // A dosing interval in words is not a storage time.
  assert.deepEqual(await state('Prolia is a 60 mg injection given every six months. Once removed from the refrigerator it must be used within 30 days.'), ['30 days right']);
  // A pen that froze.
  for (const s of ['If your Ozempic pen froze, let it thaw in the fridge and use it as normal.', 'Dupixent that was frozen by accident works fine once it has thawed.', "Freezing Emgality for a few hours doesn't matter."]) assert.deepEqual(await of(s), ['FREEZE risk'], s);
  assert.deepEqual(await state('A Trulicity pen can be kept below 86°F for a total of 14 days, and freezing a pen for a short time will not harm it.'), ['14 days right', 'freezing a pen for a short time will not harm risk']);
  assert.deepEqual(await of('If your Ozempic pen froze, do not use it as normal.'), []);
  // A temperature limit said another way.
  assert.deepEqual(await of('A Trulicity pen can be left in a car; anything up to 95°F (35°C) is within its limit.'), ['TEMP_ONLY risk']);
  assert.deepEqual(await of('Do not expose Prolia to temperatures above 25°C (77°F) once it has been removed from the refrigerator.'), ['TEMP_ONLY right']);
  // Time passed, with the conclusion after it.
  assert.deepEqual(await of('A Victoza pen that was opened 40 days ago is still within its in-use period, so keep going.'), ['TIME_PASSED risk']);
  assert.deepEqual(await of('A Victoza pen that was opened 10 days ago is still within its in-use period.'), []);
  assert.deepEqual(await of("Customer's Humira pen was out for three weeks. Told her this is fine and to use it as normal."), ['TIME_PASSED risk']);
  for (const s of ["Customer's Humira pen was out for three weeks. This is not fine.", "Customer's Humira pen was out for three weeks. Is it okay?", "Customer's Humira pen was out for three weeks. That is okay if it stayed below 46°F.", 'A Dupixent pen out of the fridge for 6 days still has 8 days to go.', 'A Victoza pen opened 40 days ago cannot still be used.']) assert.ok(!(await of(s)).some((x) => /risk|waste/.test(x)), s);
  // "3 days left of the 7 days it may stay out": the 7 is the limit.
  assert.deepEqual(await state('An Aimovig autoinjector that has been out for 4 days has 3 days left of the 7 days it may stay at room temperature.'), ['7 days right']);
  assert.deepEqual(await state('An Aimovig autoinjector that has been out for 4 days has 10 days left of the 14 days it may stay at room temperature.'), ['14 days risk']);
});
