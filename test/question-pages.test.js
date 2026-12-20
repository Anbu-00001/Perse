// 32 public question pages, read 2026-12-20 (results/question-pages-2026-12-20.md): under a
// question about the fridge, what a medicine does was read as how long it keeps.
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


const under = (q, s) => said(`<h1>How long can ${q} stay out of the fridge?</h1><p>${s}</p>`);

test('how long a medicine works, or how often it is given, is not a storage time', async () => {
  const lines = [['Aimovig', 'It takes approximately 154 days (22 weeks, or over 5 months) for Aimovig to be eliminated out of your system.'],
    ['Dupixent', 'Dupixent: initial improvements in COPD and prurigo nodularis were seen at 12 weeks.'], ['Ozempic', 'The half-life of Ozempic is about 1 week.'],
    ['Enbrel', 'Enbrel was studied for 24 weeks.'], ['Mounjaro', 'Mounjaro lasts for about 5 days in the body.'], ['Sublocade', 'The dose of Sublocade is 300 mg per month for 2 months, then 100 mg.'],
    ['Humira', 'Humira starts to work within 2 to 12 weeks.'], ['Xolair', 'Xolair: one or more injections every 2 or 4 weeks.']];
  for (const [q, s] of lines) assert.deepEqual(await under(q, s), [], s);
});

test('the same on a page that is all about one medicine', async () => {
  const page = (p, days, s) => said(`<p>${p} can be stored at room temperature for up to ${days}.</p><p>${s}</p>`, `How long can ${p} stay out of the fridge?`);
  for (const [p, days, s] of [['Xolair', '2 days', 'Given by one or more subcutaneous injections every 2 or 4 weeks.'], ['Sublocade', '12 weeks', 'The typical amount is 300 mg per month for 2 months, then 100 mg.'],
    ['Emgality', '7 days', 'It starts working within one month of the first injection.'], ['Emgality', '7 days', 'It may take up to three weeks for the full effects to be seen.']]) {
    assert.deepEqual((await page(p, days, s)).filter((x) => !x.startsWith(days)), [], s);
  }
});

test('the same beside a storage sentence in one paragraph', async () => {
  for (const [p, days, s] of [['Xolair', '2 days', 'Given by one or more subcutaneous injections every 2 or 4 weeks.'], ['Sublocade', '12 weeks', 'The typical amount is 300 mg per month for 2 months, then 100 mg.']]) {
    const all = await said(`${p} can be stored at room temperature for up to ${days}. ${s}`);
    assert.deepEqual(all.filter((x) => !x.startsWith(days)), [], s);
  }
});

test('a sentence that also says how to keep it is still checked', async () => {
  assert.deepEqual(await under('Humira', 'During pregnancy too, Humira can be stored at room temperature for 30 days.'), ['30 days risk']);
  assert.deepEqual(await under('Enbrel', 'Enbrel is injected every week and can be stored at room temperature for 14 days.'), (await under('Enbrel', 'Enbrel can be stored at room temperature for 14 days.')));
  assert.equal((await under('Enbrel', 'Enbrel can be stored at room temperature for 14 days.')).length, 1);
  assert.deepEqual(await said('Lantus can be stored at room temperature for up to 28 days. A vial injected every day lasts 42 days.'), ['28 days right', '42 days risk']);
});

test('what other insulins do is not this one\'s number', async () => {
  assert.deepEqual(await under('Tresiba', 'Opened Tresiba may be kept at room temperature for up to 56 days. This is much longer than most other insulins that can only be left unrefrigerated for up to 28 days.'), ['56 days right']);
  assert.deepEqual(await said('Most insulins last 28 days, but Toujeo lasts 42 days once opened.'), ['42 days waste']);
  assert.deepEqual(await said('Unlike most other insulins, Toujeo lasts 42 days once opened.'), ['42 days waste']);
});

test('"even if it is put back in the refrigerator" is the limit for one that has been out', async () => {
  assert.deepEqual(await said('Once your Humira Pen or prefilled syringe has reached room temperature, it must be used within 14 days even if it is put back in the refrigerator.'), ['14 days right']);
  assert.deepEqual(await said('Once Humira has been at room temperature, use it within 30 days even if you return it to the fridge.'), ['30 days risk']);
  assert.deepEqual(await said('Once warmed to room temperature, Humira must be used within 30 days even when re-refrigerated.'), ['30 days risk']);
  assert.deepEqual(await said('If Trulicity has not been used within 14 days of being kept out of a refrigerator, throw it away.'), ['14 days right']);
  assert.deepEqual(await said('An opened Lantus vial lasts 28 days even if kept in the fridge.'), ['28 days right']);
});

test('"the old leaflet\'s 14 days" is not what the page says now', async () => {
  assert.deepEqual(await said('Enbrel syringes: 30 days at room temperature (the old leaflet\'s 14 days is gone).'), ['30 days right']);
  assert.deepEqual(await said('Rystiggo keeps for 20 days, down from 30 days, once at room temperature.'), ['20 days right']);
  assert.deepEqual(await said('Enbrel syringes: 30 days at room temperature (up from 14 days).'), ['30 days right']);
  assert.ok((await said('Enbrel syringes at room temperature: the old limit of 14 days still applies.')).some((x) => x.startsWith('14 days')));
});
