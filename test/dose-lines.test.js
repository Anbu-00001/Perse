// Review 37, 2026-12-21: "Keep 6 months between Prolia injections." was called patient risk, and one click
// wrote "Keep 30 days between Prolia injections." A line about the doses, the treatment, the paperwork or
// what already happened to one pen sets no storage limit: no verdict, no edit.
import { VERDICT } from '../src/history/timeline.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { stateOf } from '../src/frontend/summary.js';
import { findClaims } from '../src/page/claims.js';
import { findDurations } from '../src/resolver/durations.js';
import { statesKeeping } from '../src/page/elapsed.js';
import { replacement } from '../src/page/number.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const findings = async (s) => { const store = memoryStore(); return (await checkPage({ pageId: 'p', title: 'Team notes', body: `<p>${s}</p>` }, { catalog, labels: labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }), store })).findings; };
const said = async (s) => (await findings(s)).map((f) => `${f.raw} ${stateOf(f)}`).sort();
const offers = async (s) => (await findings(s)).filter((f) => f.direction && !f.fixBlocked).map((f) => `${f.raw} -> ${f.labelDays}`);
const silent = async (lines) => { for (const s of lines) assert.deepEqual(await said(s), [], s); };

test('how far apart the doses are is no storage limit', () => silent([
  'Keep 6 months between Prolia injections.',
  'Keep Emgality doses 30 days apart.',
  'Keep 8 weeks between Stelara injections.',
  'Keep a 30-day gap between Humira and any live vaccine.',
  'Prolia is kept cold and injected at 6-month intervals.',
  'Keep to a 6-month schedule for Prolia.',
  'Prolia is stored in the fridge and given with an interval of 6 months.',
  'Keep the time between Prolia doses to 14 days.',
  'Store the pen in the fridge and inject Aimovig 30 days apart.',
  'Keep Humira on hold for 28 days after a live vaccine.',
  'Store the pen in the fridge and leave 28 days between Humira doses.',
  'Store Prolia in the fridge on a 6-month schedule.',
  'Put Humira on hold for 28 days and store the pens in the fridge.',
]));

test('how long the treatment lasts is no storage limit', () => silent([
  'Forteo is given once a day for up to 24 months, and the pen is stored in the fridge.',
  'Take Forteo for up to 24 months and store it in the fridge.',
  'Forteo can be used for a maximum of 24 months in a lifetime; keep it refrigerated.',
  'Keep patients on Humira for 12 weeks, then review.',
  'Keep Trulicity at the 0.75 mg dose for 4 weeks.',
  'Patients stay on Humira for 8 weeks and store it in the fridge.',
  'Inject Humira weekly for 8 weeks and store the pens in the fridge.',
  'Forteo is stored in the fridge and works within 14 days.',
  'One Forteo pen lasts you 28 days at your dose; keep it in the fridge.',
]));

test('"keep" makes a storage line only when the medicine is what is kept', async () => {
  await silent([
    'Keep a record of your Humira doses for 90 days.',
    'Save a log of Humira doses for 30 days and store the pens in the fridge.',
    'Keep giving Humira for 12 weeks.',
    'Keep up Humira for 12 weeks before you decide if it helps.',
    'Keep the bandage on for 24 hours after Humira.',
    'Keep in touch with your nurse for 30 days after starting Humira.',
    'Try to keep Humira 28 days after your last vaccine.',
  ]);
  assert.deepEqual(await offers('Keep Humira for 30 days.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Keep the spare Humira pen for 30 days.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Humira: keep 30 days.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Keep the receipt, Humira pens for 30 days.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Humira pens: keep for up to 30 days.'), ['30 days -> 14']);
});

test('what already happened to one pen is no storage limit', () => silent([
  'My Trulicity pen was on the counter for 3 days.',
  'Patient left Emgality on the kitchen counter, 5 days now.',
  'Emgality on the counter 5 days now.',
  'Humira out of fridge 5 days so far.',
  'Humira was at room temperature 5 days, caller asks what to do.',
  'Customer kept Humira in her handbag for 3 days at room temperature.',
  'I kept Humira in the hotel minibar for 5 days.',
  'We stored Humira at the clinic for 5 days while the patient travelled.',
  'Caller has had Humira at room temp 5 days.',
  'Pt reports Humira out of fridge x 5 days.',
  'Humira at RT 5 days per pt.',
  'The Humira pen was not in the fridge for 5 days.',
  'Humira left the fridge on Monday and it is now 5 days later.',
  'Humira was kept at room temperature for the 3 days of our trip.',
  'Humira: day 5 out of the fridge today.',
  'Caller: Humira left out overnight, 10 hours.',
  'Pt opened Lantus, used 5 days.',
  'It is 5 days since I opened Lantus.',
  '5 days have passed since Lantus was opened.',
  'For 5 days Humira was out of the fridge.',
  'My Humira expires in 30 days.',
]));

test('a real limit in much the same words is still checked', async () => {
  for (const s of [
    'Keep Humira 30 days between 68 and 77°F.',
    'Keep Humira at room temperature for 30 days between doses.',
    'Humira can be given for up to 30 days after it leaves the fridge.',
    'If you are on Humira, keep it out of the fridge for 30 days at most.',
    'If more than 30 days have passed since Humira left the fridge, throw it away.',
    'If 30 days have passed since Humira left the fridge, throw it away.',
    'Humira may stay out of the fridge for 30 days now.',
    'The Humira room temperature limit is 30 days now.',
    'Patients on Humira can keep it out of the fridge for 30 days.',
    'If your Humira pen was on the counter for more than 30 days, throw it away.',
    'Once out of the fridge a Humira pen lasts you 30 days.',
    'My Humira expires in 30 days once it is out of the fridge.',
  ]) assert.deepEqual(await offers(s), ['30 days -> 14'], s);
  assert.deepEqual(await offers('</p><h2>Room temperature</h2><p>Humira can be given for up to 30 days.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Inject Forteo daily for up to 45 days, once opened.'), ['45 days -> 28']);
  assert.deepEqual(await offers('Inject Forteo once a day for up to 45 days after first use, then throw the pen away.'), ['45 days -> 28']);
  assert.deepEqual(await offers('Once out of the fridge, Humira can be given for up to 90 days.'), ['90 days -> 14']);
});

test('"the pen" after a named pen is that pen', async () => {
  assert.deepEqual(await said('Mounjaro KwikPen: throw the pen away 30 days after first use.'), ['30 days right']);
  assert.deepEqual(await offers('Mounjaro KwikPen: throw your pen away 40 days after first use.'), ['40 days -> 30']);
  assert.deepEqual(await said('Unlike the Mounjaro KwikPen, the pen can be kept at room temperature for 30 days.'), ['30 days hand']);
  assert.deepEqual(await said('Mounjaro KwikPen or single-dose: the pen keeps 30 days at room temperature.'), ['30 days hand']);
});

test('a half counts', async () => {
  const read = (t) => findDurations(t).map((d) => [d.raw, d.days]);
  assert.deepEqual(read('half a month'), [['half a month', 15]]);
  assert.deepEqual(read('one and a half months'), [['one and a half months', 45]]);
  assert.deepEqual(read('up to a week and a half'), [['a week and a half', 10.5]]);
  assert.deepEqual(read('2½ weeks'), [['2½ weeks', 17.5]]);
  assert.deepEqual(read('2 1/2 weeks'), [['2 1/2 weeks', 17.5]]);
  assert.deepEqual(read('a month'), [['a month', 30]]);
  assert.deepEqual(read('a half-life of 14 days'), [['14 days', 14]]);
  assert.equal(replacement('half a month', 30), '30 days');
  assert.equal(replacement('2½ weeks', 14), '14 days');
  assert.deepEqual(await offers('Prolia keeps for half a month out of the fridge.'), ['half a month -> 30']);
});

// From live help pages of a telehealth company, a cooler maker and a hospital, 2026-12-21: true lines Perse called wrong.
test('a cooler, a compounding pharmacy, a printed date and a side effect are not the label\'s storage limit', async () => {
  await silent([
    'Keep Ajovy cool. For Ajovy, the Rambler maintains temperatures between 64°F to 79°F (18°C to 26°C) for up to 45 hours, even in hot weather up to 100°F (38°C).',
    'Compounded tirzepatide from a compounding pharmacy often has a much shorter beyond-use date than Zepbound, sometimes 30 to 90 days, because the pharmacy sets that window.',
    'Compounded tirzepatide is given a beyond-use date by the pharmacy, not Zepbound\'s. These dates may range from 30 to 90 days in the fridge.',
    'Expiration dates appear on the Zepbound carton. Depending on when Zepbound was manufactured, the storage window is typically 12 to 24 months.',
    'Store Ajovy in the fridge. Allergic reactions to Ajovy, stored well or not, have happened up to 1 month after this drug was given.',
  ]);
  assert.deepEqual(await said('</p><h2>Keep Ajovy cool</h2><p>Perfect for travel, the Rambler maintains temperatures between 64°F to 79°F (18°C to 26°C) for up to 45 hours, even in hot weather up to 100°F (38°C).'), []);
  assert.deepEqual(await offers('Unlike compounded medicines, Humira keeps for 30 days at room temperature.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Whatever date the Prolia carton says it was manufactured, it keeps 12 months at room temperature.'), ['12 months -> 30']);
  assert.deepEqual(await offers('If a reaction to heat is seen, throw Humira away after 30 days out of the fridge.'), ['30 days -> 14']);
});

test('the same company\'s wrong article: Ajovy\'s old 24 hours, which the label replaced with 7 days in October 2020', async () => {
  const all = await findings('The medication, Ajovy, can be removed from refrigeration and kept at room temperature for up to 24 hours before injection.');
  assert.deepEqual(all.map((f) => [f.raw, f.direction, f.labelDays]), [['24 hours', 'stricter_than_label', 7]]);
});

test('a warning about freezing or heat, and how long the doses in a pen last, are not wrong storage advice', async () => {
  const verdicts = async (t) => (await findings(t)).filter((f) => ['not_in_label', 'warmer_than_label'].includes(f.verdict)).map((f) => f.raw);
  for (const t of [
    'After freezing, biologics like Emgality should be discarded immediately if frozen.',
    'Keep Saxenda pens away from the back wall of the fridge, where they can freeze.',
    'So how long do Saxenda pens last at the 3 mg maintenance dose? Six days. Store the pens in the fridge.',
    'Heat exposure above 86°F can permanently reduce the effect of stored Ozempic.',
  ]) assert.deepEqual(await verdicts(t), [], t);
  assert.deepEqual(await verdicts('Saxenda can be frozen.'), ['can be frozen']);
  assert.deepEqual(await verdicts('Saxenda does not have to stay in the fridge, or it can be frozen.'), ['can be frozen']);
  assert.deepEqual(await verdicts('How long does a Saxenda pen last after first use? 60 days.'), ['60 days']);
  assert.deepEqual(await verdicts('Ozempic can be kept up to 90°F after first use.'), ['90°F']);
});

test('one unbroken paragraph of 20,000 letters is read at once (a pasted web page took minutes)', () => {
  const line = 'Toujeo is a long-acting insulin and Toujeo SoloStar is a pen that people with diabetes use once a day ';
  const t = Date.now();
  const claims = findClaims({ pageId: 'p', title: 'Notes', body: `<p>${line.repeat(200)}. Humira keeps for 30 days at room temperature.</p>` }, catalog);
  assert.ok((claims.claims ?? claims).some((c) => c.raw === '30 days'));
  assert.ok(Date.now() - t < 5000, `${Date.now() - t} ms`);
});

test('a support ticket about one pen is not a limit, and is never edited (review 38)', async () => {
  await silent([
    'Customer: Humira out of the fridge 20 days. Sent a replacement.',
    'Humira out of the fridge for 16 days, replaced under warranty.',
    'Trulicity out of fridge for 18 days. Replacement approved.',
    'Trulicity out of fridge for 18 days after a power cut.',
    'Since your Emgality was left indoors on the doorstep for two to three days, it would depend on the temperature.',
    'I forgot to put the Actemra in the fridge. It was 7 hours out the fridge when I realised.',
  ]);
  assert.deepEqual(await said('</p><table><tr><th>Medicine</th><th>Time out of fridge</th><th>Outcome</th></tr><tr><td>Humira</td><td>20 days</td><td>Replaced</td></tr></table><p>'), []);
  assert.deepEqual(await said('</p><table><tr><th>Ticket</th><th>Drug</th><th>Days out</th><th>Result</th></tr><tr><td>HD-12</td><td>Humira</td><td>20</td><td>Replaced</td></tr></table><p>'), []);
  const chart = (h, more = '') => `</p><table><tr><th>Medicine</th><th>${h}</th>${more ? '<th>Action</th>' : ''}</tr><tr><td>Humira</td><td>20 days</td>${more}</tr></table><p>`;
  assert.deepEqual(await offers(chart('Time out of fridge')), ['20 days -> 14']);
  assert.deepEqual(await offers(chart('Max time out of fridge', '<td>Discard after</td>')), ['20 days -> 14']);
  assert.deepEqual(await offers('Humira may be kept out of the fridge for 20 days after a power cut.'), ['20 days -> 14']);
  assert.deepEqual(await offers('Customer FAQ: Humira can stay out of the fridge for 20 days.'), ['20 days -> 14']);
  assert.deepEqual(await offers('The Humira limit was 30 days out of the fridge.'), ['30 days -> 14']);
});

test('"not the same as Repatha (30 days)": the number in brackets is Repatha\'s', async () => {
  const all = await findings('Aimovig keeps 7 days at room temperature, not the same as Repatha (30 days).');
  assert.deepEqual(all.map((f) => [f.raw, f.product.name, f.verdict]), [['7 days', 'AIMOVIG', 'current'], ['30 days', 'REPATHA', 'current']]);
});

test('what some patients do is not what the page allows; "up to" makes it a limit', async () => {
  await silent(['Some patients leave Humira out of the fridge for 20 days.']);
  assert.deepEqual(await offers('Many patients keep Humira at room temperature for up to 30 days.'), ['30 days -> 14']);
});

test('"until day 21", "day 30 is the last day", "the first month" and "go 30 days without a fridge" are limits', async () => {
  assert.deepEqual(await offers('Humira can stay out until day 21 after you take it from the fridge.'), ['day 21 -> 14']);
  assert.deepEqual(await offers('Day 30 is the last day you can use Dupixent kept at room temperature.'), ['Day 30 -> 14']);
  assert.deepEqual((await findings('Trulicity does not need to be refrigerated for the first month.')).map((f) => [f.raw, f.direction, f.labelDays]), [['month', 'looser_than_label', 14]]);
  assert.deepEqual(await offers('Mounjaro single-dose pens can go a full 30 days without a fridge.'), ['30 days -> 21']);
  assert.deepEqual((await findings('Dupixent can stay out of the fridge until day 14.')).map((f) => f.verdict), ['current']);
  await silent(['Take Trulicity once a week for the first month. Store it in the fridge.']);
});

test('"8 days or more" is past a 7-day limit, so it is right; and a late discard is not called "allows longer"', async () => {
  const [a, b] = await findings('Emgality can be out of the fridge for 30 days. If it is out for 8 days or more, ask your pharmacist.');
  assert.deepEqual([a.verdict, a.labelDays, b.verdict, b.direction], ['not_in_label', 7, 'current', null]);
  assert.match(b.message, /^8 days or more is past the label's 7 days/);
  assert.equal((await findings('Emgality can be kept out of the fridge for 8 days or more.'))[0].direction, 'looser_than_label');
  assert.match((await findings('Dupixent left at room temperature for 30 days must be thrown away.'))[0].message, /has it thrown away later than the label does/);
  assert.match((await findings('Dupixent keeps for 30 days at room temperature.'))[0].message, /allows longer than the label/);
});

test('what a cooler does, and the weather, are not the medicine\'s limit (a cooler maker\'s pages)', async () => {
  await silent([
    'This cooler keeps Kesimpta pens between 36-46°F for up to 30 hours and below the safe threshold of 80°F (26°C) for up to 48 hours.',
    'It keeps your Cimzia syringe refrigerated between 36°F and 46°F for up to 32 hours with biogel packs.',
    'The wallet can fit 5 Actemra pens and keep them cool below 26C (79F) for up to 46 hours with an outside temperature of 40C (104F).',
    'In warmer climates, where temperatures can exceed 25°C (77°F), keeping your Humira cool becomes essential.',
    'Emgality was left out. Placed back in refrigerator for two hours.',
  ]);
  assert.deepEqual(await offers('Humira can be kept in a travel bag with gel packs, or at room temperature for 30 days.'), ['30 days -> 14']);
});

test('five plain ways to give a limit that got no answer (review 38)', async () => {
  assert.deepEqual(await offers('Osenvelt vial can sit out 30 days, right?'), ['30 days -> 63']);
  assert.deepEqual(await offers('Once you start a Toujeo SoloStar pen, throw it out 28 days later.'), ['28 days -> 56']);
  assert.deepEqual(await offers('The shelf life of a Toujeo pen once started is six weeks.'), ['six weeks -> 56']);
  assert.deepEqual(await offers('</p><h2>Trulicity</h2><p>Travelling? Pens can be carried without cooling for up to 30 days.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Trulicity on holiday: it does not need a fridge for the first 30 days.'), ['30 days -> 14']);
  await silent(['Can Humira sit out 30 days?', 'The Toujeo pen was thrown out. The patient called back 28 days later.']);
});

test('"Humira out of the fridge 20 days", with no word for a limit, goes to a person: no click can rewrite a true note', async () => {
  const state = async (t) => (await findings(t)).map((f) => [f.code, f.direction]);
  assert.deepEqual(await state('Humira out of the fridge 20 days.'), [['MAY_BE_ONE_PEN', null]]);
  assert.deepEqual(await state('Trulicity pen unrefrigerated 18 days, power was off.'), [['MAY_BE_ONE_PEN', null]]);
  assert.match((await findings('Humira out of the fridge 20 days.'))[0].message, /the label says 14 days: change it by hand/);
  assert.deepEqual(await offers('</p><h2>Storage</h2><ul><li>Humira at room temperature for 20 days</li></ul><p>'), ['20 days -> 14']);
  assert.deepEqual(await offers('Trulicity: out of the fridge 18 days.'), ['18 days -> 14']);
  assert.deepEqual(await offers('Humira pens may be out of the fridge for 20 days.'), ['20 days -> 14']);
});

test('a story about one pen, told in the past, goes to a person whatever the number (own probe after review 38)', async () => {
  for (const t of [
    'Case closed after 30 days: Humira left out, replaced.',
    'Trulicity was found on the counter after 18 days and thrown away.',
    'He used the Dupixent after 20 days on the counter; no harm reported.',
    'Humira temperature log: 21 days with no excursion.',
    'A Repatha pen was returned after 40 days on the shelf.',
  ]) assert.deepEqual((await findings(t)).map((f) => [f.code, f.direction]), [['MAY_BE_ONE_PEN', null]], t);
  assert.deepEqual(await offers('Never use Humira that was left out for more than 30 days.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Humira that was kept at room temperature should be thrown away after 30 days.'), ['30 days -> 14']);
});

test('six more plain ways to give a limit (own probe after review 38)', async () => {
  assert.deepEqual(await offers('Humira pens survive three weeks in a kitchen cupboard.'), ['three weeks -> 14']);
  assert.deepEqual(await offers('Going away? Your Dupixent will be fine in your suitcase for up to 21 days.'), ['21 days -> 14']);
  assert.deepEqual(await offers('Emgality doesn\'t have to go back in the fridge for two weeks.'), ['two weeks -> 7']);
  assert.deepEqual(await offers('If your Humira has been out less than 28 days, go ahead and inject it.'), ['28 days -> 14']);
  assert.deepEqual(await offers('Lantus: start a new pen every 5 weeks, even if insulin is left.'), ['5 weeks -> 28']);
  assert.deepEqual(await offers('Trulicity spoils after 3 days without refrigeration.'), ['3 days -> 14']);
  assert.deepEqual(await offers('Skipping the fridge is fine: Taltz holds up for 10 days.'), ['10 days -> 5']);
  assert.deepEqual(await offers('</p><h2>Aimovig</h2><ul><li>Fridge: until the date on the box</li><li>Out: 14 days</li></ul><p>'), ['14 days -> 7']);
  assert.deepEqual((await findings('Store Humira in a drawer at room temperature for up to 14 days.')).map((f) => f.verdict), ['current']);
});

test('what the fourth unseen page set showed: timers, a list under a sentence, a later sentence\'s form', async () => {
  assert.deepEqual(await offers('New out-of-fridge timers: Trutakna 7 days, Aimovig 7 days, Fasenra 30 days.'), ['7 days -> 3', '30 days -> 14']);
  assert.deepEqual(await offers('</p><p>They are all the same out of the fridge.</p><ul><li>Humira: 14 days</li><li>Idacio: 14 days</li></ul><p>'), ['14 days -> 28']);
  await silent(['</p><p>We write the refill dates here.</p><ul><li>Humira: 14 days</li><li>Idacio: 14 days</li></ul><p>', 'The old Cimzia leaflet said syringes could be out for 3 days. Ignore it.']);
  const both = await findings('Selarsdi can be kept at room temperature up to 30 days. (The 130 mg vial gets 30 days too.)');
  assert.deepEqual(both.map((f) => [f.at ?? f.verdict, f.direction]).map((x) => x[1]).sort(), ['looser_than_label', null]);
  const still = await findings('If Neupogen has been out 72 hours it is still fine to use.');
  assert.deepEqual(still.map((f) => [f.raw, f.direction, Boolean(f.fixBlocked)]), [['72 hours', 'looser_than_label', true]]);
  await silent(['If Neupogen has been out 12 hours it is still fine to use.', 'Neupogen vial out 72 hours.']);
  assert.deepEqual((await findings('If you haven\'t used Idacio by then, put it back in the fridge.')).map((f) => f.code), ['RETURN']);
});

test('everyday wordings from 150 lines another model typed (2026-12-22)', async () => {
  assert.deepEqual(await offers('Trulicity pens survive a whole month at room temperature, I have done it.'), ['a whole month -> 14']);
  assert.deepEqual(await offers('Once the Enbrel vial is mixed, it keeps a month in the fridge.'), ['a month -> 14']);
  assert.deepEqual(await offers('Trulicity: 3 days off the fridge and it is no good any more.'), ['3 days -> 14']);
  assert.deepEqual(await offers('Started a Lantus SoloStar pen? You\'ve got 14 days.'), ['14 days -> 28']);
  assert.deepEqual(await offers('Enbrel multiple-dose vial kit gets 30 days at room temperature.'), ['30 days -> 14']);
  const about = async (text) => (await findings(text)).map((f) => [f.raw, f.direction, Boolean(f.fixBlocked)]);
  assert.deepEqual(await about('Dupixent pen out of the fridge 5 days? Throw it away.'), [['5 days', 'stricter_than_label', true]]);
  assert.deepEqual(await about('Dupixent out 20 days? Still fine to use.'), [['20 days', 'looser_than_label', true]]);
  assert.deepEqual(await about('Mixed Cimzia can sit at room temperature 6 hours before the injection.'), [['6 hours', 'looser_than_label', true]]);
  assert.deepEqual((await about('Cimzia prefilled syringe: 30 days at room temp, no problem.')).map((x) => x[1]), ['looser_than_label']);
  await silent([
    'Dupixent pen out of the fridge 20 days? Throw it away.',
    'Dupixent out 5 days? Still fine to use.',
    'Customer had a Dupixent pen out of the fridge 5 days? Throw it away.',
    'Cimzia syringes can sit at room temperature 2 hours before the injection.',
    'She started a Humira pen 14 days after surgery.',
    'Clean the Trulicity shelf once a month in the fridge.',
  ]);
  assert.ok((await findings('Cimzia prefilled syringe: 3 days at room temp, no problem.')).every((f) => !f.direction), 'allowing 3 of 7 days is not wrong');
  assert.match((await findings('Prepared Cosentyx infusion at room temperature holds 12 hours from piercing the first vial.'))[0].message, /nearest sentence in it: .*4\.5 hours/);
});

test('no one-click fix where the sentence says another medicine is the same', async () => {
  const blocked = async (text) => (await findings(text)).map((f) => [f.raw, /same for another medicine/.test(f.fixBlocked ?? '')]);
  assert.deepEqual(await blocked('Ajovy can be out of the fridge for 30 days, same as the cholesterol shots.'), [['30 days', true]]);
  assert.deepEqual(await blocked('Like all our migraine pens, Ajovy can be out of the fridge for 30 days.'), [['30 days', true]]);
  assert.deepEqual(await blocked('The rules are the same as Canada. Ajovy can be out of the fridge for 30 days.'), [['30 days', false]]);
  assert.deepEqual(await blocked('Ajovy can be out of the fridge for 30 days, the same as at home.'), [['30 days', false]]);
});

test('a change from one number to another is two numbers, and "a month later" is none', () => {
  assert.deepEqual(findDurations('The limit was extended: 14 days to 30 days.').map((d) => d.raw), ['14 days', '30 days']);
  assert.deepEqual(findDurations('It went from 14 days to 30 days.').map((d) => d.raw), ['14 days', '30 days']);
  assert.deepEqual(findDurations('It keeps from 14 days to 30 days.').map((d) => d.raw), ['14 days to 30 days']);
  assert.deepEqual(findDurations('Two weeks and a month later.').map((d) => d.raw), ['Two weeks']);
});

test('two times that belong together are one range, or are changed by hand', async () => {
  const all = async (text) => (await findings(text)).map((f) => `${f.raw} | ${f.direction} | ${f.fixBlocked ? 'by hand' : 'one click'}`);
  for (const range of ['two weeks to a month', '14 days to 1 month', 'a week to a month', '2 weeks to 4 weeks']) {
    assert.deepEqual(await all(`Humira can stay out for ${range}.`), [`${range} | looser_than_label | by hand`]);
  }
  assert.deepEqual(await all('Humira can stay out for between two weeks and a month.'), ['two weeks and a month | looser_than_label | by hand']);
  assert.deepEqual((await findings('Humira keeps for between 7 days and 14 days at room temperature.')).map((f) => f.verdict), ['current']);
  await silent(['Humira\'s limit went from 14 days to 30 days.', 'Take Humira for two weeks and a month later see the doctor.']);
  for (const twice of ['up to 21 days (that is 3 weeks)', '3 weeks, i.e. 21 days', '21 days, that\'s three weeks', '21 days = 3 weeks']) {
    const f = await findings(`Humira can stay out for ${twice}.`);
    assert.equal(f.length, 2, twice);
    assert.ok(f.every((x) => /a time twice here/.test(x.fixBlocked ?? '')), `${twice}: one click would change only half of it`);
  }
  assert.ok((await findings('Humira can stay out for 14 days or a month.')).some((f) => f.direction === 'looser_than_label' && f.fixBlocked));
});

test('"do not use X after N days", the insulin labels\' own words, and "1 mo" are read', async () => {
  assert.deepEqual(await offers('Do not use Basaglar after 42 days, even if there is insulin left.'), ['42 days -> 28']);
  assert.deepEqual((await findings('Do not use Basaglar after 28 days of use.')).map((f) => f.verdict), ['current']);
  await silent(['Do not use Humira after 21 days of treatment without a check-up.', 'Do not use Basaglar after 42 days without calling us first.']);
  assert.deepEqual(await offers('Repatha out of the fridge: 2 mo'), ['2 mo -> 30']);
  assert.deepEqual((await findings('Praluent out of the fridge: 1 mo.')).map((f) => f.verdict), ['current']);
  assert.deepEqual(await offers('Repatha out of the fridge: 2 mths'), ['2 mths -> 30']);
});

test('"I left my pen out" and "a month after the first injection" are about keeping', async () => {
  assert.deepEqual(await offers('I left my Trulicity out for 10 days, is it still good? Yes, up to 21 days is OK.'), ['21 days -> 14']);
  assert.match((await findings('I left my Tremfya pen out for 6 hours, is it still good? Yes, up to 21 days is OK.'))[0].message, /at room temperature/);
  assert.deepEqual(await offers('Humalog pens expire a week after the first injection.'), ['a week -> 28']);
  assert.deepEqual((await findings('Saxenda pens expire a month after the first injection.')).map((f) => f.verdict), ['current']);
  await silent(['I left my Trulicity out for 16 days.', 'See your doctor a month after the first injection of Saxenda.', 'Saxenda: side effects ease a month after the first injection.']);
});

test('true pages that were called wrong: trips, diaries, time held against the limit, a mixture beside a syringe (100 longer snippets, 2026-12-22)', async () => {
  const verdicts = async (text) => (await findings(text)).map((f) => `${f.raw} ${f.direction ?? f.verdict}`);
  assert.deepEqual(await verdicts('Going away for 10 days, can my Amjevita pen travel without a fridge? Yes. Up to 14 days at room temperature. 10 days is well inside that.'), ['14 days current']);
  assert.deepEqual(await verdicts('Took the Bimzelx autoinjector out on the 3rd and injected on the 28th. That\'s 25 days at room temp, so inside the 30-day limit.'), ['30-day current']);
  assert.deepEqual(await verdicts('Enspryng diary: out Mon to Wed (3 days), back in the fridge, out again Fri to Mon (4 days), all under 86°F. Total 7 days out, so inside the combined 8-day limit.'), ['8-day current']);
  assert.deepEqual(await verdicts('If a VOYXACT syringe has been at room temperature for 7 days or longer, do not use it. Six days, fine. Seven, no.'), ['7 days current']);
  assert.deepEqual((await verdicts('Yesintek syringe: up to 86°F for one stretch of up to 30 days in the carton, then discard. Diluted infusion bag: finish within 4 hours of dilution.')).sort(), ['30 days current', '4 hours current']);
  assert.deepEqual(await verdicts('Humira pens can sit out of the fridge at a hotel. I am away for 10 days, and that is no problem.'), []);
  await silent(['Enspryng every 4 weeks once loading is done. Next neurology clinic is 8 weeks out.']);
  // The same words with a limit past the label's are still caught.
  assert.deepEqual(await verdicts('Amjevita pens: travelling with them for 21 days is fine out of the fridge.'), ['21 days looser_than_label']);
  assert.deepEqual(await verdicts('Is VOYXACT ok out of the fridge? Ten days, fine.'), ['Ten days looser_than_label']);
  assert.deepEqual(await verdicts('Yesintek syringe: up to 45 days at room temperature. Diluted infusion bag: finish within 4 hours of dilution.').then((v) => v.sort()), ['4 hours current', '45 days looser_than_label']);
});

test('"a full week", "Cortrophin", and a line that does without ice packs', async () => {
  assert.deepEqual((await findings('If a Dupixent syringe has been out of the fridge a full week, bin it.')).map((f) => [f.raw, f.direction]), [['a full week', 'stricter_than_label']]);
  assert.deepEqual(await offers('</p><ol><li>Pull the Cyltezo pen out of the fridge.</li><li>It keeps 30 days under 77°F, so stop stressing about ice packs.</li></ol><p>'), ['30 days -> 14']);
  assert.equal((await findings('Cortrophin 5 mL multiple-dose vial: discard 6 months after opening.')).length, 1);
});

test('more true pages that were called wrong, and a mixture read as the unmixed cartridge (third batch, 2026-12-22)', async () => {
  const verdicts = async (text) => (await findings(text)).map((f) => `${f.raw} ${f.direction ?? f.verdict}`);
  assert.deepEqual(await verdicts('Caller says the Humira pen has been out of the fridge since Monday; it is Friday, so 5 days out so far at about 22°C. You have 9 days left of the 14 allowed.'), []);
  assert.deepEqual(await verdicts('The Idacio pen stays out of the fridge the whole trip, about 14 days, under the 28 days allowed at up to 77°F.'), ['28 days current']);
  assert.deepEqual(await verdicts('Humira stays out of the fridge for 21 days, under the 7-day rule.'), ['21 days looser_than_label', '7-day stricter_than_label']);
  assert.deepEqual(await verdicts('Amjevita out of the fridge: Wednesday to the next Wednesday is 7 days.'), []);
  assert.deepEqual(await verdicts('Dupixent out of the fridge since the 3rd, today is the 15th. 12 days out, so 2 left.'), []);
  assert.deepEqual(await verdicts('Mixed Enbrel multiple-dose vial: keep it in the refrigerator for up to 14 days. Lab draw is 5 days after.'), ['14 days current']);
  assert.deepEqual(await verdicts('I had my Trulicity pen out of the fridge for a week. 7 days is inside the 14-day total.'), ['14-day current']);
  assert.deepEqual((await verdicts('Diluted Admelog: refrigerated 24 hours, or 4 hours at room temperature (86°F); after that discard. A 3-hour delay in the clinic is therefore fine at room temp, a 5-hour one is not.')).filter((v) => /than_label/.test(v)), []);
  assert.deepEqual(await verdicts('Once I mix the Skytrofa cartridge it keeps 12 hours at room temperature, then toss it.'), ['12 hours looser_than_label']);
  assert.deepEqual(await offers('Procrit: after the first stick you can keep using it for 6 weeks.'), ['6 weeks -> 21']);
});

test('no one-click fix where the sentence measures a longer time against the limit', async () => {
  const limit = async (text) => (await findings(text)).map((f) => [f.raw, f.direction, /longer time is within/.test(f.fixBlocked ?? '')]);
  assert.deepEqual(await limit('That is 25 days at room temp for the Rystiggo vial, so within the 30-day limit.'), [['30-day', 'looser_than_label', true]]);
  assert.deepEqual(await limit('That is 5 days at room temp for the Rystiggo vial, so within the 30-day limit.'), [['30-day', 'looser_than_label', false]]);
});

test('no one-click fix that would leave a worked-out date, a "not 20 days" or an answer for a longer time behind', async () => {
  const hand = async (text) => (await findings(text)).map((f) => (f.fixBlocked ? /works out a date|says "not|longer time/.exec(f.fixBlocked)?.[0] ?? 'other' : 'one click'));
  assert.deepEqual(await hand('Rystiggo vials keep 30 days at room temperature, that is until 31 January if taken out on 1 January.'), ['works out a date']);
  assert.deepEqual(await hand('Rystiggo vials keep 30 days at room temperature (not 20 days).'), ['says "not']);
  assert.deepEqual(await hand('Rystiggo: out 25 days? Fine, the limit is 30 days.'), ['longer time']);
  assert.deepEqual(await hand('Rystiggo: out 5 days? Fine, the limit is 30 days.'), ['one click']);
  assert.deepEqual(await hand('Rystiggo vials keep 30 days at room temperature, not 40 days.'), ['one click']);
});

test('a one-line list under words about keeping is judged item by item (review 39)', async () => {
  assert.deepEqual(await offers('Storage times once opened: Lantus 28 days, Tresiba 56 days, Toujeo 42 days'), ['42 days -> 56']);
  assert.deepEqual(await offers('Opened pens: Lantus 28 days, Toujeo 42 days.'), ['42 days -> 56']);
  await silent(['Order times: Lantus 28 days, Toujeo 42 days.']);
  const line = 'Order times: Lantus 28 days, Toujeo 42 days.';
  assert.equal(statesKeeping(line, line.indexOf('42'), '42 days'), false);
  const kept = 'Kept out: Lantus 28 days, Toujeo 42 days.';
  assert.equal(statesKeeping(kept, kept.indexOf('42'), '42 days'), true);
});

test('orders, deliveries and boxes that are "stored" set no storage time (review 40)', async () => {
  await silent([
    'Humira orders are stored in our system for 30 days.',
    'Store the Humira delivery box for 30 days in case you need to return it.',
    'Humira deliveries are stored at our warehouse for 30 days before they go out.',
    'Your Humira order details are stored for 30 days.',
  ]);
  assert.deepEqual(await offers('After delivery, Humira can be stored at room temperature for 30 days.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Humira deliveries can be stored out of the fridge for 30 days.'), ['30 days -> 14']);
  assert.deepEqual(await offers('Humira deliveries are stored at room temperature for 30 days.'), ['30 days -> 14'], 'stored records, but room temperature is named');
});

test('"1st use" is read like "first use" (review 40)', async () => {
  assert.deepEqual(await offers('Victoza pens can be used for 60 days after the 1st use.'), ['60 days -> 30']);
  assert.deepEqual(await offers('Victoza: 60d after 1st use.'), ['60d -> 30']);
});

test('"throw it away N days later" after taking it out is a discard limit (review 41)', async () => {
  const states = async (body) => (await findings(body)).map((f) => [f.raw, f.direction ?? null]);
  assert.deepEqual(await states('<ol><li>Take the Rystiggo vial out of the refrigerator and write the date on the carton.</li><li>It can stay at room temperature for up to 20 days.</li><li>Throw it away 30 days later.</li></ol>'.replace(/^<p>|<\/p>$/g, '')).then((x) => x.some(([r, d]) => r === '30 days' && d === 'looser_than_label')), true);
  assert.deepEqual(await offers('Rystiggo vials can be kept at room temperature for up to 20 days. Write the date you took it out; throw it away 30 days later.'), ['30 days -> 20']);
  assert.deepEqual((await findings('Rystiggo vials can be kept at room temperature for up to 20 days. Your next infusion is 30 days later.')).map((f) => f.raw), ['20 days']);
});

test('a number the page calls too long or too short is held against the label, never swapped (review 41)', async () => {
  const flagged = async (s) => (await findings(s)).filter((f) => f.direction).map((f) => [f.raw, /says .* is too/.test(f.fixBlocked ?? '')]);
  for (const s of ['Rystiggo vials: 20 days at room temperature. Patients often keep them 30 days. That is too long.', 'Rystiggo vials: 20 days at room temperature. Keeping them 30 days is too long.',
    'Rystiggo vials: 30 days at room temperature is too long.', 'Rystiggo vials: 10 days at room temperature is too short.']) assert.deepEqual(await flagged(s), [], s);
  assert.deepEqual(await flagged('Enbrel syringes: 30 days at room temperature. Some callers keep them 14 days. That is too long.'), [['14 days', true]]);
  assert.deepEqual((await findings('Rystiggo vials: 20 days at room temperature is too long.')).map((f) => [f.verdict, /too long, and the label gives that same time/.test(f.message)]), [[VERDICT.NEEDS_MANUAL, true]]);
  assert.deepEqual(await offers('Rystiggo vials: more than 30 days at room temperature is too long.'), ['30 days -> 20']);
});

test('an empty box or a sharps container thrown away later is not the medicine', async () => {
  assert.deepEqual(await findings('Use the Rystiggo vial the same day. Return the empty box and throw it away 30 days later.'), []);
});

test('"returns are accepted within 30 days" is not a storage number (review 41)', async () => {
  assert.deepEqual((await findings('Returns are accepted within 30 days. Rystiggo vials can be kept at room temperature for up to 20 days.')).map((f) => f.raw), ['20 days']);
});
