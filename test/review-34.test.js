import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { VERDICT } from '../src/history/timeline.js';
import { stateOf, headline, badge } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const check = async (body, title = 'Team notes') => { const store = memoryStore(); const labels = labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }); return checkPage({ pageId: 'p', title, body: body.startsWith('<') ? body : `<p>${body}</p>` }, { catalog, labels, store }); };
const said = async (body, title) => (await check(body, title)).findings.map((f) => `${f.raw} ${stateOf(f)}`).sort();
const offered = async (body) => (await check(body)).findings.filter((f) => f.direction && !f.fixBlocked).map((f) => `${f.product.name.toLowerCase()} ${f.raw} -> ${f.labelDays}`);

import { emptyNote } from '../src/frontend/summary.js';

test('the time a person has to do something is named, not judged', async () => {
  const lines = [
    'Log every Humira temperature excursion within 24 hours of finding it.',
    'Our nurse line calls Humira patients back within 3 days of a storage question.',
    'Cosentyx pens left out of the fridge: the pharmacist decides within 1 day whether they can be used.',
    'Our team gets back to Aimovig patients within 3 days when a pen was left out of the fridge.',
    'We ring every Dupixent patient 3 days after their first delivery to ask how they store it.',
    'The nurse calls Humira patients again 10 days after their first injection to check how they store the pens.',
    'Report a Humira pen left out of the fridge within 2 days.',
    'Quarantine any Humira pen found at room temperature and contact the pharmacist within 2 hours.',
    'The courier hands over Humira within 4 hours of leaving the fridge.',
    'A supervisor approves the use of Humira pens left out of the fridge within 1 day.',
    'A refund for Humira left out of the fridge takes 10 days.',
  ];
  for (const s of lines) {
    const r = await check(s);
    assert.equal(r.findings.length, 0, s);
    assert.match(emptyNote(r.unread), /a length of time, not a storage limit/, s);
  }
});

test('a person in the sentence does not hide a storage limit', async () => {
  const lines = {
    'The nurse will tell you to discard your Humira pen after 10 days at room temperature.': '10 days waste',
    'We tell patients Humira lasts 10 days out of the fridge.': '10 days waste',
    'Our pharmacists give Humira pens a room temperature life of 10 days.': '10 days waste',
    'Check your Humira pen, then take it within 10 days of removing it from the fridge.': '10 days waste',
    'Patients should complete their Humira pen within 10 days of taking it out of the fridge.': '10 days waste',
    'The pharmacist must destroy Humira pens 20 days after they leave the fridge.': '20 days risk',
    'We replace every Lantus vial 40 days after it is opened.': '40 days risk',
    'Staff should remove opened Lantus vials within 40 days.': '40 days risk',
    'The courier keeps Humira pens at room temperature for 20 days.': '20 days risk',
    'We ship Dupixent without ice in winter since it tolerates 30 days at room temp.': '30 days risk',
    'Our agents answer: Humira can stay out of the fridge for 20 days.': '20 days risk',
  };
  for (const [s, want] of Object.entries(lines)) assert.deepEqual(await said(s), [want], s);
});

test('a reminder day is named; a day to throw away is checked', async () => {
  for (const [s, d] of [['Mounjaro single-dose pen: remind the user on day 35 after it leaves the fridge.', 'day 35'], ['Mounjaro pen at room temperature: send the reminder on day 21.', 'day 21']]) {
    const r = await check(s);
    assert.equal(r.findings.length, 0, s);
    assert.deepEqual(r.unread.map((u) => [u.raw, u.why]), [[d, 'elapsed']], s);
  }
  assert.deepEqual(await said('Set a reminder to discard the Trulicity pen on day 28 after it leaves the fridge.'), ['day 28 risk']);
  // A reminder counted from the moment the pen leaves the fridge carries the limit.
  assert.deepEqual(await said('Set a reminder 30 days after taking Humira out of the fridge.'), ['30 days risk']);
  const cell = (t) => `<table><tbody><tr><th>Medicine</th><th>Out of the fridge</th></tr><tr><td>Trulicity pen</td><td>${t}</td></tr></tbody></table>`;
  assert.deepEqual(await said(cell('Day 28: discard')), ['Day 28 risk']);
  assert.deepEqual(await said(cell('Day 14: discard')), ['Day 14 right']);
});

test('"throw a pen out 45 days after" says throw away, not out of the fridge', async () => {
  assert.deepEqual(await said('Throw a Forteo pen out 45 days after its first injection.'), ['45 days risk']);
  assert.deepEqual(await said('Throw a Forteo pen out 28 days after its first injection.'), ['28 days right']);
});

test('a call note in shorthand: time already out is not the limit', async () => {
  assert.deepEqual(await said('Humira CF pens: patient left at RT x 10 days, OK to use, stable 14 days RT per PI.'), ['14 days right']);
  assert.deepEqual(await said('Humira pen: patient left at RT x 20 days, OK to use.'), ['20 days risk']);
  assert.deepEqual(await said('My Humira was at 80F for 2 days.'), []);
  assert.deepEqual(await said('Humira pen has been out of the fridge for 20 days, OK to use.'), ['20 days risk']);
  assert.deepEqual(await said('Humira pen has been out of the fridge for 20 days, not OK to use.'), []);
});

test('a refusal quotes the words on the page', async () => {
  const r = await check('Rystiggo vials keep for 30 days (about a month) at room temperature.');
  assert.match(r.findings[0].fixBlocked, /"30 days \(about a month\)"/);
});

test('other lengths of time beside a medicine are not how long it keeps', async () => {
  for (const x of [
    'Wegovy pens: the pharmacy assistant must put them back in the fridge within 2 hours of delivery.',
    'Put Wegovy pens in the fridge within 2 hours of delivery.',
    'Patient called 3 days after opening her Ozempic pen; she keeps it in the fridge.',
    'An Enbrel autoinjector left in a hot car for 1 hour should be thrown away.',
    'Humira pens left in direct sunlight for more than 2 hours are not safe to use.',
  ]) assert.deepEqual(await said(x), [], x);
  assert.deepEqual(await said('After 14 days out of the fridge, Trulicity must be discarded and replaced within 2 days.'), ['14 days right']);
  assert.deepEqual(await said('Opened Lantus vials must be replaced within 40 days.'), ['40 days risk']);
  assert.deepEqual(await said('Use Humira pens within 30 days of delivery if they are kept at room temperature.'), ['30 days risk']);
});

test('infusion time, a battery, a pack size and a fridge without power set no limit', async () => {
  for (const x of [
    '<h2>Rystiggo storage</h2><p>Infuse over 30 minutes to 1 hour after taking the vial out of the fridge.</p>',
    'The smart cap shows when a Lantus pen was opened; its battery lasts 12 months.',
    'Praluent in the fridge: 28 days per box.',
    'Enbrel RT time is out of date here. Please update the Enbrel storage macro within 2 days.',
    'After a power cut the fridge stays cold for about 4 hours, so leave the Humira pens in it.',
  ]) assert.deepEqual(await said(x), [], x);
  assert.deepEqual(await said('<h2>Trulicity FAQ</h2><p>Pens can be out of the fridge for 14 days in total. Write the date on the box and use it within the next 13 days.</p>'), ['14 days right']);
  assert.deepEqual(await said('Once a Humira pen is out of the fridge, use it within the next 20 days.'), ['20 days risk']);
  // The same number again is the limit (a Drugs.com answer on Kesimpta).
  assert.deepEqual(await said('Kesimpta can be stored at room temperature for up to 7 days. Once out of the fridge, use it within the next 7 days.'), ['7 days right', '7 days right']);
  assert.deepEqual(await said('A Lantus vial in the fridge keeps for 40 days once opened.'), ['40 days risk']);
});

test('a timer named for a medicine is that medicine\'s number', async () => {
  assert.deepEqual(await said('The cap starts a 28 day timer when a Lantus pen is first opened and a 56 day timer for Toujeo.'), ['28 day right', '56 day right']);
});

test('"Mixed vials" is not the name of a medicine', async () => {
  const r = await check('<h2>Enbrel</h2><ul><li>Mixed vials: 14 days in the fridge</li></ul>');
  assert.equal(r.findings[0].product?.name, 'ENBREL');
});

test('quiz options and "within the last 30 days" set no limit', async () => {
  assert.deepEqual(await said('How long can a Humira pen stay at room temperature? a) 7 days b) 14 days c) 30 days. Correct answer: b.'), []);
  assert.deepEqual(await said('Humira storage on holiday: bring a letter dated within the last 30 days. Keep the pens for up to 14 days at room temperature.'), ['14 days right']);
  // One lettered line of a list is no quiz.
  assert.deepEqual(await said('b) 30 days at room temperature for a Humira pen.'), ['30 days risk']);
});

test('time that belongs to a page, a ticket, a fridge or a person sets no limit', async () => {
  for (const x of [
    "Our Humira storage policy was last changed 60 days ago.",
    "Update the Enbrel room temperature time within 2 days.",
    "Patients read about Humira storage 1 week before their first dose.",
    "Humira storage training must be repeated every 12 months.",
    "The Humira room temperature FAQ gets 300 views every 7 days.",
    "Wait 2 hours after taking Enbrel out of the fridge before you call us again.",
    "Enbrel: the pharmacist has 24 hours to answer a storage question.",
    "The Dupixent copay card is good for 12 months; keep it with your pen.",
    "Dupixent pens arrive every 4 weeks; put them straight in the fridge.",
    "Our freezer holds Dupixent samples that expired 3 months ago.",
    "If your Dupixent pen was out of the fridge, take a photo of the box and send it within 48 hours.",
    "You have 5 days to send back a Dupixent pen that was stored wrongly.",
    "Aimovig: patients get a storage leaflet 1 week before their first dose.",
    "Aimovig storage calls are kept for 90 days for quality.",
    "We audit the Aimovig fridge for 2 weeks each year.",
    "The Aimovig fridge was down for 6 hours last night; all pens were moved.",
    "Trulicity is injected once every 7 days; keep the pen in the fridge.",
    "Ozempic leaves the body in about 5 weeks. Store pens in the fridge.",
    "Ozempic pens in the fridge are counted every 30 days.",
    "Turn the Ozempic reminder off after 8 weeks.",
    "Lantus room temperature questions take our nurses about 10 minutes.",
    "The Lantus vial shortage will last 3 months, so do not throw opened vials away early.",
    "New nurses shadow the Lantus storage line for 14 days.",
    "The thermometer in the Lantus fridge is read every 8 hours.",
    "The Cosentyx storage page was wrong for 45 days before we noticed.",
    "Wash your hands for 20 seconds before taking Cosentyx out of the fridge.",
    "The Cosentyx box stays in quarantine for 3 days after a fridge alarm.",
    "A Cosentyx refill takes 10 days, so order before you open the last pen.",
    "Take Cosentyx out of the fridge 15 to 30 minutes before the injection.",
    "It took us 4 days to find the Emgality label change about room temperature.",
    "Emgality storage tickets older than 14 days are closed automatically.",
    "In a study, Emgality pens were left at room temperature for 30 days.",
    "The airline lets you carry Emgality in a cool bag on flights under 12 hours.",
    "Check the fridge temperature twice a day for 7 days after moving Emgality.",
    "Forteo treatment lasts up to 24 months; each pen stays in the fridge.",
    "The Forteo pen gives a dose a day for 28 days. Keep it in the fridge.",
    "Repatha: bring the pen to room temperature for at least 30 minutes.",
    "Repatha deliveries are left on the porch for up to 1 hour.",
    "Saxenda dose goes up every week for 5 weeks; pens stay in the fridge.",
    "Victoza starter kit: follow up with the patient 14 days after opening the first pen.",
  ]) assert.deepEqual(await offered(x), [], x);
});

test('the same words beside a real limit still give the limit', async () => {
  for (const x of [
    "Change your Lantus pen every 40 days once it is open.",
    "Once opened, Lantus vials should be thrown away every 40 days.",
    "You have 10 days to use a Humira pen once it is out of the fridge.",
    "Patients have 10 days to finish the Humira pen once out of the fridge.",
    "The Humira storage page says 10 days at room temperature.",
    "Our Humira FAQ: 10 days at room temperature.",
    "Humira storage line: pens last 10 days out of the fridge.",
    "The Humira fridge leaflet gives 10 days at room temperature.",
    "Discard Lantus vials older than 40 days after opening.",
    "Humira can be at room temperature for 10 days before use.",
    "Humira samples can stay out of the fridge for 10 days.",
    "Humira pens in the starter kit keep 10 days at room temperature.",
    "The Lantus vial lasts 40 days after opening.",
    "Opened Lantus vial: 40 days.",
    "Text reminder copy: \"Your Humira pen is good for 10 days after it leaves the fridge.\"",
    "Humira treatment: pens keep for 10 days out of the fridge.",
    "Humira takes 10 days out of the fridge at most.",
    "We keep Humira sample pens at room temperature for 10 days.",
    "Pharmacy staff leave Humira at room temperature for 10 days.",
    "Nurses can use Humira pens for 10 days once out of the fridge.",
    "Our clinics stock Humira at room temperature for 10 days.",
  ]) assert.match((await said(x)).join(), /^(?:10 days waste|40 days risk)$/, x);
});
