import fs from 'node:fs';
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

const MAX = [['Trulicity', '86°F', '14 days'], ['Humira', '77°F', '14 days'], ['Repatha', '77°F', '30 days'], ['Aimovig', '77°F', '7 days'], ['Taltz', '86°F', '5 days'], ['Stelara syringe', '86°F', '30 days']];

test('a line that allows more than the label\'s warmest is a patient risk, never right', async () => {
  for (const [n, t, d] of MAX) for (const line of [
    `${n} can be kept above ${t} for ${d}.`, `${n} is still good after ${d} at more than ${t}.`,
    `You can use ${n} if it was warmer than ${t} for up to ${d}.`, `${d} at temperatures exceeding ${t} is fine for ${n}.`,
  ]) assert.deepEqual(await said(line), [`${d} risk`], line);
  assert.deepEqual(await said('Trulicity can be stored above 86°F.'), ['86°F risk']);
  assert.deepEqual(await said('Trulicity can be kept above 86°F for 30 days.'), ['30 days risk']);
  assert.deepEqual(await said('Trulicity is fine for 14 days above 70°F.'), ['14 days right']);
});

test('what to do after it got too warm is no storage limit, and gets no change', async () => {
  for (const line of [
    'Do not use Trulicity that has been above 86°F for more than 1 hour without asking a pharmacist.',
    'Call us if Emgality has been above 86°F for more than 12 hours.', 'Quarantine Taltz that spent more than 1 hour above 86°F.',
    'Report any Aimovig that was above 77°F for 24 hours.', 'Stelara left above 86°F for over 2 hours must be discarded.',
  ]) assert.deepEqual(await said(line), [], line);
  assert.deepEqual(await said('Do not keep Trulicity above 86°F for more than 1 hour.'), ['86°F right']);
  // Days above it read as allowed until then: a person reads it.
  assert.deepEqual(await said('Humira kept above 77°F for more than 14 days must be thrown away.'), ['14 days hand']);
});

test('a limit that forbids the warm side stays a limit', async () => {
  for (const line of ['Trulicity: up to 14 days at room temperature, never above 86°F.', 'Trulicity: up to 14 days, not over 86°F.',
    'Trulicity: up to 14 days at room temperature. Throw it away if it was above 86°F.', 'Trulicity: 14 days at room temperature; if the room gets above 86°F, use a cooler.']) assert.deepEqual(await said(line), ['14 days right'], line);
  assert.deepEqual(await said('Protect Trulicity from temperatures above 86°F.'), ['86°F right']);
  assert.deepEqual(await said('Avoid temperatures above 86°F: Trulicity stays good for longer.'), []);
});

test('replacements, a course of treatment and a page\'s own upkeep set no limit', async () => {
  assert.deepEqual(await said('Keep Humira at room temperature for up to 14 days. After 30 days the pharmacy cannot replace it.'), ['14 days right']);
  assert.deepEqual(await said('Emgality keeps for 7 days at room temperature. You can ask for a replacement for 90 days.'), ['7 days right']);
  assert.deepEqual(await said('Humira: after 30 days at room temperature, replace it with a new pen.'), ['30 days risk']);
  assert.deepEqual(await said('Update this Mounjaro storage article every 6 months.'), []);
  assert.deepEqual(await said('Rystiggo is given once a week for 6 weeks. The vials come refrigerated.'), []);
});

test('a fortnight, the Enbrel Mini and a "Keep below" column are read', async () => {
  assert.deepEqual(await said('Aimovig lasts a fortnight at room temperature.'), ['a fortnight risk']);
  assert.deepEqual(await said('Enbrel Mini: 14 days at room temperature.'), ['14 days waste']);
  assert.deepEqual(await said('Enbrel Mini: 30 days at room temperature.'), ['30 days right']);
  const row = (n, t) => `<table><tbody><tr><th>Medicine</th><th>Days out</th><th>Keep below</th></tr><tr><td>${n}</td><td>14 days</td><td>${t}</td></tr></tbody></table>`;
  assert.deepEqual(await said(row('Humira', '86°F')), ['14 days risk']);
  assert.deepEqual(await said(row('Trulicity', '86°F')), ['14 days right']);
});

test('the Perse page opens with three counts; the rest stand under its lists', async () => {
  const { countedLine } = await import('../src/frontend/summary.js');
  assert.equal(countedLine({ numbers: 467, pages: 581, beyond: 5, unnamed: 8, checkedByHand: 2 }), 'Perse read 467 numbers on 581 pages: 5 go beyond the label on purpose (the page itself says so); 8 name no product (see each page); 2 checked by hand.');
  assert.equal(countedLine({ numbers: 1, pages: 1, beyond: 1, unnamed: 1 }), 'Perse read 1 number on 1 page: 1 goes beyond the label on purpose (the page itself says so); 1 names no product (see each page).');
  assert.equal(countedLine({ numbers: 3, pages: 2 }), 'Perse read 3 numbers on 2 pages.');
  const src = fs.readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  const top = src.slice(src.indexOf('? <AskOwners />'), src.indexOf('Check every page</Button>'));
  assert.deepEqual([...top.matchAll(/<Text><Strong>\{data\.(\w+)/g)].map((m) => m[1]), ['open', 'manual', 'current']);
  assert.match(src, /emptyView="Nothing marked\."\s+\/>\s+<Text>\{countedLine\(data\)\}/);
});

test('other ways to say "up to", and a room temperature with no storage word', async () => {
  assert.deepEqual(await said('Trulicity can handle 100°F heat for two weeks.'), ['two weeks risk']);
  assert.deepEqual(await said('Trulicity can handle 86°F heat for two weeks.'), ['two weeks right']);
  assert.deepEqual(await said('Ozempic pens in use survive temperatures as high as 95°F for 56 days.'), ['56 days risk']);
  assert.deepEqual(await said('Repatha: 30 days at 20-25 C in the carton.'), ['30 days right']);
  assert.deepEqual(await said('Repatha: 30 days at 20-30 C in the carton.'), ['30 days risk']);
  assert.deepEqual(await said('Emgality: no hotter than 86 degrees Fahrenheit for a week.'), ['a week right']);
});

test('what happened to one pen, and a patient\'s own heat, are no limit', async () => {
  for (const line of [
    'Stelara syringe left at 90°F for 3 hours: call the nurse line.', 'Report if Humira reached 90°F for 1 hour.',
    'Caller said the Taltz box felt warm, over 86°F for about 2 hours; asked pharmacist.',
    'Call the pharmacy if Enbrel was left at 80°F for 14 days.',
    'Humira: a fever up to 100°F for 2 days is common.', 'Dupixent: shower at 100°F for 2 days after the injection.',
  ]) assert.ok((await said(line)).every((x) => !/risk|waste|right/.test(x)), `${line} ${await said(line)}`);
});
