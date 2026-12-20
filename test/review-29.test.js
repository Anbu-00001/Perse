// Faults a reviewer found on 2026-12-20 (review 29). Shipped label copy, no network.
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

test('a list that gives the number first gives it to the medicine behind its own "for"', async () => {
  const right = ['At room temperature: 30 days for Enbrel syringes and 14 days for Humira pens.', 'Room temperature limits: 30 days for Enbrel syringes, 14 days for Humira, 5 days for Taltz.', 'You have 7 days out of the fridge with Emgality, 30 days with Repatha and 14 days with Trulicity.', 'At room temperature: 30 days (Enbrel syringes), 14 days (Humira pens).', 'Patients who switch from Humira to Enbrel often ask: an Enbrel syringe keeps 30 days at room temperature.'];
  for (const s of right) assert.ok((await said(s)).every((x) => x.endsWith(' right')), `${s} ${await said(s)}`);
  // The harmful save: Enbrel's old 14 became "30 days for Humira pens".
  assert.deepEqual(await offered('At room temperature: 14 days for Enbrel syringes and 14 days for Humira pens.'), ['enbrel 14 days -> 30']);
});

test('no change is offered on a line that also gives one number for several medicines', async () => {
  const p = await check('Dupixent keeps 30 days at room temperature. Humira and Enbrel syringes keep 14 days at room temperature.');
  assert.ok(p.findings.some((f) => f.code === 'SEVERAL_PRODUCTS'));
  const d = p.findings.find((f) => f.product?.name === 'Dupixent');
  assert.equal(stateOf(d), 'risk');
  assert.match(d.fixBlocked, /check which number belongs to which/);
});

test('"before you open it" and "a new pen can" are unopened', async () => {
  for (const s of ['Before you open it, an Ozempic pen can stay out of the fridge for 56 days.', 'A new Ozempic pen can stay out of the fridge for 56 days.', 'Before it is opened, a Toujeo pen can stay out of the fridge for 56 days.']) assert.ok(!(await said(s)).some((x) => x.endsWith(' right')), s);
  assert.deepEqual(await said('Once you open it, an Ozempic pen can stay out of the fridge for 56 days.'), ['56 days right']);
  assert.deepEqual(await said('Use a new Lantus pen 28 days after opening the old one.'), ['28 days right']);
});

test('returns, sharps, calls and replies are not storage limits', async () => {
  for (const s of ['Unopened Humira cartons may be returned to the store within 30 days.', 'We accept returns of unopened Humira for 30 days.', 'Keep used Repatha pens in a sharps container and discard it every 3 months.', 'We replace any Dupixent pen left out of the fridge, if you call within 2 days.', 'Cases about Taltz left out of the fridge are answered within 2 days.', 'Discard your old Lantus pens 7 days after your doctor switches you to Tresiba.']) assert.deepEqual(await said(s), [], s);
  assert.deepEqual(await said('Throw Lantus away in a sharps container 42 days after first use.'), ['42 days risk']);
  assert.deepEqual(await said('Rystiggo vials keep for 30 days at room temperature, ten days longer than the old guidance.'), ['30 days risk']);
  assert.deepEqual(await said('<table><tbody><tr><th>Medicine</th><th>Days out of the fridge</th><th>Reorder after</th></tr><tr><td>Humira pen</td><td>14 days</td><td>21 days</td></tr></tbody></table>'), ['14 days right']);
});

test('a wrong number in the page title is told, and changed by renaming the page', async () => {
  const t = 'Rystiggo vials keep 30 days at room temperature';
  const [f, ...rest] = (await check('Write the discard date on the carton.', t)).findings;
  assert.equal(rest.length, 0);
  assert.deepEqual([stateOf(f), f.heading], ['risk', 'Page title']);
  assert.match(f.fixBlocked, /in the page title\. Rename the page/);
  const both = (await check('Rystiggo vials keep 30 days at room temperature.', t)).findings;
  assert.deepEqual(both.map((x) => [x.heading, x.fixBlocked ?? null]), [['', null], ['Page title', f.fixBlocked]]);
  for (const quiet of ['Rystiggo vials keep 20 days at room temperature', 'Humira: 30-day refill reminders', 'Can Humira stay out of the fridge for 30 days?']) assert.deepEqual(await said('Write the date.', quiet), [], quiet);
});

test('a change that would leave the old time behind in other words is left to a person', async () => {
  const why = async (s) => (await check(s)).findings[0].fixBlocked;
  assert.match(await why('Rystiggo vials keep for 30 days (about a month) at room temperature.'), /gives a time twice here/);
  assert.match(await why('Rystiggo vials keep for 30 days at room temperature. If you took the vial out on June 1, throw it away on July 1.'), /works out a date/);
  assert.equal(await why('Rystiggo vials keep for 30 days at room temperature. Reviewed on June 1.'), undefined);
  assert.match(await why('<table><tbody><tr><th>Medicine</th><th>Days out of the fridge</th></tr><tr><td>Enbrel syringe</td><td>14</td></tr></tbody></table>'), /unit is in the column heading/);
});

test('short answers in words, and use times said another way, are read', async () => {
  for (const a of ['Two weeks.', 'Up to two weeks.', 'About two weeks.']) assert.deepEqual((await said(`<h3>How long can Emgality stay out of the fridge?</h3><p>${a}</p>`)).map((x) => x.split(' ').at(-1)), ['risk'], a);
  assert.deepEqual(await said('<h3>Can I leave Emgality out?</h3><p>Yes, for up to 14 days.</p>'), ['14 days risk']);
  assert.deepEqual(await said('Emgality lasts for a full month at room temperature.'), ['a full month risk']);
  assert.deepEqual(await said('Keep the Rystiggo vial at room temperature until day 30, then discard it.'), ['day 30 risk']);
  assert.deepEqual(await said('Humulin 70/30 KwikPens last 28 days once you start them.'), ['28 days risk']);
  assert.deepEqual(await said('Ozempic: use it up within 30 days of your first injection.'), ['30 days waste']);
});

test('a first row that states a fact is not taken as the table\'s header', async () => {
  const t = (n) => `<table><tbody><tr><td>Storage</td><td>Refrigerate at 36-46°F</td></tr><tr><td>Room temperature</td><td>Up to ${n} days</td></tr></tbody></table>`;
  assert.deepEqual(await said(t(30), 'Emgality'), ['30 days risk']);
  assert.deepEqual(await said(t(7), 'Emgality'), ['7 days right']);
});

test('a number right for no product of the name is not asked as "Which one?"', () => {
  const f = { verdict: VERDICT.NEEDS_MANUAL, code: 'PRODUCT_AMBIGUOUS', raw: '60 days', product: { name: 'adalimumab' }, family: { right: [], wrong: [{ name: 'Humira' }, { name: 'Cyltezo' }], unsure: ['Hadlima'] } };
  assert.match(headline(f), /^60 days is wrong for 2 of 3 products named "adalimumab", and Perse could not settle the rest/);
  assert.notEqual(badge(f).label, 'Which one?');
  assert.equal(badge({ ...f, family: { ...f.family, right: ['Yuflyma'] } }).label, 'Which one?');
});
