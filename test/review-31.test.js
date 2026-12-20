// Faults a reviewer found on 2026-12-20 (review 31). Shipped label copy, no network.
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
import { bylineTitle } from '../src/app/check.js';

test('"one month" is one number, and its fix can be made', async () => {
  assert.deepEqual(await said('Humira pens: one month at room temperature.'), ['one month risk']);
  assert.deepEqual(await offered('Humira pens: one month at room temperature.'), ['humira one month -> 14']);
  assert.deepEqual(await said('Humira pens may stay out of the fridge for up to one month.'), ['one month risk']);
});

test('"less than 45 days ago, it can be used" is a limit', async () => {
  assert.deepEqual(await said('If a Repatha pen left the refrigerator less than 45 days ago, tell the caller it can be used.'), ['45 days risk']);
  assert.deepEqual(await said('If a Repatha pen left the refrigerator less than 30 days ago, tell the caller it can be used.'), ['30 days right']);
  assert.deepEqual(await said('If the Repatha pen was taken out of the fridge more than 30 days ago, throw it away.'), ['30 days right']);
  assert.deepEqual(await said('Dupixent syringe out of the refrigerator for 20 days or less? It is still good to use.'), ['20 days risk']);
  assert.deepEqual(await said('Dupixent syringe out of the refrigerator for 14 days or less? It is still good to use.'), ['14 days right']);
  assert.deepEqual(await said('The Dupixent syringe has been out of the fridge for 20 days or less? It is still good to use.'), ['20 days risk']);
  assert.deepEqual(await said('Dupixent syringe out of the refrigerator for 20 days? Call us.'), []);
  assert.deepEqual(await said('The caller opened the Lantus pen 10 days ago.'), []);
});

test('the line under the title tells "seen, not checked" from "nothing here"', async () => {
  assert.equal(bylineTitle(await check('Ozempic stays in your system for about 5 weeks.')), 'Perse: 1 seen, not checked');
  assert.equal(bylineTitle(await check('The caller opened the Lantus pen 10 days ago.')), 'Perse');
  assert.equal(bylineTitle(await check('Lunch is at noon.')), 'Perse');
});

test('a cell whose number alone is bold gets the true reason', async () => {
  const p = await check('<table><tbody><tr><th>Medicine</th><th>Out of the fridge</th></tr><tr><td>Humira</td><td><strong>30</strong> days</td></tr></tbody></table>');
  assert.match(p.findings[0].fixBlocked, /split by formatting/);
  const head = await check('<table><tbody><tr><th>Medicine</th><th>Days out of the fridge</th></tr><tr><td>Humira</td><td>30</td></tr></tbody></table>');
  assert.match(head.findings[0].fixBlocked, /unit is in the column heading/);
});

test('a page that lets a medicine go back in the fridge is not "right" when the label text held does not say', async () => {
  assert.deepEqual(await said('Aimovig: 7 days at room temperature, then you may put it back in the fridge.'), ['7 days right', 'may put it back in the fridge hand']);
  assert.deepEqual(await said('Emgality can go back in the fridge.'), ['can go back in the fridge risk']);
  assert.deepEqual(await said('Xolair can be put back in the fridge.'), ['can be put back in the fridge right']);
  // These labels keep the opened product in the refrigerator.
  assert.deepEqual(await said('Put your Ozempic pen back in the fridge after each dose.'), []);
  assert.deepEqual(await said('Return the Lantus vial to the fridge after use.'), []);
  assert.deepEqual(await said('Forteo: after the injection, put it back in the fridge right away.'), []);
});
