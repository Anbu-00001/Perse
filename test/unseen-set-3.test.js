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


// What the first run on unseen set 3 (results/outside-pages-2026-12-20) led to.
const table = (title, ...rows) => `<h3>${title}</h3><table><tbody><tr><th>Product</th><th>Rule</th></tr>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>`;

test('a table headed "room-temp limits" is about storage', async () => {
  assert.deepEqual(await said(table('Denosumab products: room-temp limits', ['Bilprevda vial', '14 days'], ['Bomyntra vial', 'two weeks'])), ['14 days waste', 'two weeks right']);
});

test('a strength before the form does not hide the line under its heading', async () => {
  assert.deepEqual(await said('<h2>Wezlana: out of the fridge</h2><ul><li>Syringe: 30 days.</li><li>45 mg vial: 14 days.</li></ul>'), ['14 days waste', '30 days right']);
  assert.deepEqual(await said('<h2>Out of the fridge</h2><ul><li>Wezlana 45 mg vial: 14 days.</li></ul>'), ['14 days waste']);
  // A dose with no form after it is still a dose.
  assert.deepEqual(await said('<h2>Wezlana: out of the fridge</h2><ul><li>45 mg: 14 days.</li></ul>'), []);
});

test('"Capped syringe" is not the name of a medicine', async () => {
  const f = (await check('<h2>Tecentriq Hybreza at room temp</h2><p>Capped syringe: up to 8 hours at room temp.</p>')).findings;
  assert.equal(f[0].product?.name, 'Tecentriq Hybreza');
});

test('a fresh period each time, an event and a count of readers set no limit', async () => {
  assert.deepEqual(await said('Bimzelx can stay out of the fridge. Take it out as often as you like, each time starts a new 30-day period.'), []);
  assert.deepEqual(await said('The next Humira storage webinar is in 21 days.'), []);
  assert.deepEqual(await said('Our Humira room temperature article was read by 21 patients in 14 days.'), []);
  assert.deepEqual(await said('It takes 21 days to become a certified Humira storage trainer.'), []);
  assert.deepEqual(await said('A new Humira pen keeps for a full 21 days at room temperature.'), ['21 days risk']);
});

test('a timer spec carries the limit', async () => {
  assert.deepEqual(await said('<h2>Out-of-fridge timers</h2><ul><li>Kesimpta: warn at day 5, hard stop at day 14.</li><li>Emgality: hard stop at day 7.</li></ul>'), ['day 14 risk', 'day 7 right']);
  assert.deepEqual(await said('Ajovy: out-of-fridge timer now counts down from 10 days.'), ['10 days risk']);
  assert.deepEqual(await said('Humira keeps for 14 days at room temperature, down from 30 days.'), ['14 days right']);
});

test('"bin it" after a time out is a limit', async () => {
  assert.deepEqual(await said('If Adbry has been out of the fridge for more than 6 weeks, say to bin it.'), ['6 weeks risk']);
});

test('an infusion that runs an hour and a dose before a procedure set no limit', async () => {
  assert.deepEqual(await said('Cuvitru at room temperature keeps up to 24 months. Infusion runs about 1 hour.'), ['24 months right']);
  assert.deepEqual(await said('Keep the Ovidrel syringe at room temperature. The trigger shot goes in 36 hours before egg collection.'), []);
  assert.deepEqual(await said('Humira can be out of the fridge for up to 20 days before surgery.'), ['20 days risk']);
});

test('"opened" in the sentence before counts when a pen goes back in the fridge', async () => {
  const f = (await check('My Admelog SoloStar is open. Pop it back in the fridge and it will last 28 days.')).findings;
  assert.ok(f.some((x) => x.code === 'CHILL' && stateOf(x) === 'risk'));
  // "Opened" in the heading alone.
  const h = (await check('<h2>Opened Toujeo pens</h2><p>Store in the fridge.</p>')).findings;
  assert.ok(h.some((x) => x.code === 'CHILL' && stateOf(x) === 'risk'));
  const g = (await check('The unopened Admelog SoloStar came today. Pop it back in the fridge.')).findings;
  assert.ok(!g.some((x) => x.code === 'CHILL'));
});

test('"same as Ajovy" does not make it Ajovy\'s number', async () => {
  const f = (await check('<p>Xolair syringes can be out of the fridge for 7 days, same as Ajovy.</p>')).findings;
  assert.deepEqual(f.map((x) => [x.product.name, stateOf(x)]), [['XOLAIR', 'risk']]);
  // The medicine in the heading is meant; no change is offered, because the page gives the number for both.
  const g = (await check('<h2>Xolair quick card</h2><p>Syringes can be out of the fridge for 7 days, same as Ajovy.</p>')).findings;
  assert.deepEqual(g.map((x) => [x.product.name, stateOf(x), Boolean(x.fixBlocked)]), [['XOLAIR', 'risk', true]]);
  assert.deepEqual(await said('Same as Ajovy: 7 days at room temperature.'), ['7 days right']);
});
