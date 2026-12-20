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

const table = (head, ...rows) => `<table><tbody><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

test('a column headed "Hours at room temp" gives its bare numbers their unit', async () => {
  assert.deepEqual((await said(table(['Product', 'Hours at room temp'], ['Emgality', '336'], ['Aimovig', '168']))).sort(), ['168 hours right', '336 hours risk']);
  assert.deepEqual(await said(table(['Medicine', 'Hours to warm up before injection'], ['Dupixent pen', '1'])), []);
});

test('a temperature row with the medicines across the top is checked for each of them', async () => {
  const body = table(['', 'Enbrel syringe', 'Humira pen'], ['Days at room temperature', '30', '14'], ['Max temperature', '77°F', '86°F']);
  assert.deepEqual((await said(body)).sort(), ['14 days right', '30 days right', '77°F right', '86°F risk']);
  assert.deepEqual(await said(table(['', 'Ozempic pen', 'Trulicity pen'], ['Clinic hours', '9', '10'])), []);
});

test('lines split by a line break keep their own condition', async () => {
  assert.deepEqual((await said('<p>Prolia - 14 days RT<br/>Evenity - 30 days RT<br/>Forteo - keep cold, 28 days from first use</p>')).sort(), ['14 days waste', '28 days hand', '30 days right']);
  assert.deepEqual((await said('<p>Once opened:<br/>Ozempic - 56 days<br/>Victoza - 30 days</p>')).sort(), ['30 days right', '56 days right']);
  assert.deepEqual(await said('<p>Prolia - 30 days RT<br/>(all unopened, in the carton)</p>'), ['30 days right']);
  // A note with no number of its own still speaks for the lines above it.
  assert.deepEqual((await said('<p>Ozempic pen - 56 days<br/>Victoza pen - 30 days<br/>(all once opened)</p>')).sort(), ['30 days right', '56 days right']);
  assert.deepEqual(await said('<p>Ozempic pen - 56 days<br/>(all unopened)</p>'), ['56 days hand']);
});

test('"Yes" under "Can I put it back in the fridge?" is an answer about the fridge', async () => {
  assert.deepEqual(await said('<h3>Can I put Taltz back in the fridge after a day out?</h3><p>Yes, that is fine.</p>'), ['Yes, that is fine risk']);
  assert.deepEqual(await said('<p>Can Enbrel be returned to the refrigerator? Yes.</p>'), ['Yes risk']);
  assert.deepEqual(await said('<h3>Can I put Taltz back in the fridge after a day out?</h3><p>No, throw it away after 5 days.</p>'), ['5 days right']);
  assert.deepEqual(await said('<p>Can I return unused Enbrel to the pharmacy? Yes.</p>'), []);
  assert.deepEqual(await said('<h3>Can Taltz go back in the fridge?</h3><p>Yes, you can put it back.</p>'), ['can put it back risk']);
});
