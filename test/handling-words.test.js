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

test('putting it back, freezing it and chilling it are read in the words people use', async () => {
  assert.deepEqual(await said('Taltz can stay out 5 days. Then put it back.'), ['5 days right', 'put it back risk']);
  assert.deepEqual(await said('Taltz can stay out 5 days. After that, return it to the refrigerator.'), ['5 days right', 'return it to the refrigerator risk']);
  assert.deepEqual(await said('Taltz can be re-refrigerated.'), ['can be re-refrigerated risk']);
  assert.deepEqual(await said('Xolair may be refrigerated again if the total time out is under 2 days.'), ['2 days right', 'may be refrigerated again right']);
  assert.deepEqual(await said('If frozen, Humalog can be thawed and used.'), ['can be thawed and used risk']);
  assert.deepEqual(await said('Opened Lantus SoloStar pens go in the fridge between doses.'), ['go in the fridge risk']);
  assert.deepEqual(await said('Keep the Lantus SoloStar pen you are using in the fridge.'), ['Keep the Lantus SoloStar pen you are using in the fridge risk']);
});

test('the same words about the carton, a cap, a shelf or the reader are not about storing the medicine', async () => {
  for (const line of [
    'Enbrel: take one syringe out and put the carton back in the fridge.',
    'Take the Humalog KwikPen out of the fridge. Prime it, then put the cap back.',
    'Lantus vials can be kept out of the fridge. Wipe the top, then put it back on the shelf.',
    'Taltz can be left out. Put it back in the box to protect it from light.',
    'Enbrel can be left out. Go back to the fridge section for details.',
    'Opened Lantus SoloStar pens should not go in the fridge.',
    'Opened Humalog vials go in the fridge.',
    'Aimovig must not be refrigerated again once warm.',
    'Do not thaw Humalog: a thawed pen may not be used.',
  ]) assert.deepEqual(await said(line), [], line);
});
