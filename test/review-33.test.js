// What blind judge 33 found (2026-12-20): answers passed over in silence, a change that made a second
// medicine's number wrong, lengths of time that are no limit, and two wrong lines called right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { bylineTitle, checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { emptyNote, stateOf } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const check = async (body, title = 'Team notes') => { const store = memoryStore(); const labels = labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }); return checkPage({ pageId: 'p', title, body: body.startsWith('<') ? body : `<p>${body}</p>` }, { catalog, labels, store }); };
const said = async (body, title) => (await check(body, title)).findings.map((f) => `${f.raw} ${stateOf(f)}`).sort();
const offered = async (body) => (await check(body)).findings.filter((f) => f.direction && !f.fixBlocked).map((f) => `${f.product.name.toLowerCase()} ${f.raw} -> ${f.labelDays}`);

const blocked = async (body) => (await check(body)).findings.filter((f) => f.direction).map((f) => f.fixBlocked ?? 'offered');
const Q = '<h2>How long can Humira be out of the fridge?</h2>';

test('an answer in full words under a question is read', async () => {
  for (const s of ['The limit is 45 days.', 'It lasts up to 45 days.', 'Yes, but only for 45 days.', 'The maximum is 45 days.', 'It is fine for 45 days.', 'Do not go past 45 days.',
    'After 45 days you need a new pen.', 'It should be used in the next 45 days.', 'Your pen is safe for 45 days.', 'They are fine for 45 days.', 'You have 45 days.', 'Great question! The answer is 45 days.',
    'The manufacturer says 45 days.', 'For most people, 45 days is fine.', 'Not more than 45 days.']) {
    assert.deepEqual(await said(`${Q}<p>${s}</p>`), ['45 days risk'], s);
    assert.deepEqual(await said(`<p>${s}</p>`, 'How long can Humira be out of the fridge?'), ['45 days risk'], `title: ${s}`);
    assert.deepEqual(await said(`${Q}<p>${s.replace('45', '14')}</p>`), ['14 days right'], s);
  }
  assert.deepEqual(await said(`${Q}<p>About a month.</p>`), ['a month risk']);
  assert.deepEqual(await said('<h2>Humira out of the fridge</h2><p>The limit is 45 days.</p>'), ['45 days risk']);
  assert.deepEqual(await said('<h2>Short answer</h2><p>The limit is 45 days.</p>', 'How long can Humira be out of the fridge?'), ['45 days risk']);
});

test('what is no answer stays unread, and a number in other words is named, never "none found"', async () => {
  for (const s of ['It takes 12 weeks to work.', 'Our pharmacist will reply within 2 days.', 'Take your injection every 14 days.', 'You have 30 days to return it.']) {
    const r = await check(`${Q}<p>${s}</p>`);
    assert.deepEqual([r.findings.length, r.unread.length], [0, 0], s);
  }
  assert.deepEqual(await said('<h2>Is Humira on your insurance list?</h2><p>The limit is 45 days.</p>'), []);
  // The answer is read; the effect beside it is not.
  assert.deepEqual(await said(`${Q}<p>The limit is 14 days. Our next review of this answer is in 12 weeks.</p>`), ['14 days right']);
  assert.deepEqual(await said(`${Q}<p>My neighbour swears by 45 days. The limit is 14 days.</p>`), ['14 days right']);
  assert.deepEqual(await said(`${Q}<p>My neighbour swears by 45 days.</p>`), []);
  const r = await check(`${Q}<p>Most customers find that 45 days works well.</p>`);
  assert.equal(bylineTitle(r), 'Perse: 1 seen, not checked');
  assert.match(emptyNote(r.unread), /Perse saw Humira and 45 days/);
  const two = await check(`<p>Enbrel SureClick keeps 30 days at room temperature.</p>${Q}<p>Most customers find that 45 days works well.</p>`);
  assert.equal(bylineTitle(two), 'Perse: 1 right, 1 seen, not checked');
});

test('a time under a question about something else is no limit', async () => {
  for (const [q, s] of [['How long does refrigerated Humira take to reach room temperature?', 'Up to 2 hours.'], ['How long does refrigerated Humira take to reach room temperature?', 'The time is 2 hours.'],
    ['How soon should I report a broken fridge with Humira in it?', 'Within 2 days.'], ['What is the storage training for Humira?', 'It is 2 hours.'], ['How long after taking Humira out of the fridge can I inject?', 'After 1 hour.'],
    ['How long does refrigerated Humira take to reach room temperature?', 'Most customers find that 2 hours works well.']]) {
    const r = await check(`<h2>${q}</h2><p>${s}</p>`);
    assert.deepEqual([r.findings.length, r.unread.length], [0, 0], `${q} ${s}`);
  }
  assert.deepEqual(await said('<h2>How soon must I use Humira once it is out of the fridge?</h2><p>Within 45 days.</p>'), ['45 days risk']);
});

test('no change is offered when the page gives the same number for a second medicine', async () => {
  for (const s of ['Prolia can be kept at room temperature for 14 days, and so can Humira.', 'Keep Praluent out of the fridge for no more than 14 days, as with Dupixent.',
    'Stelara syringes can stay at room temperature for 14 days. This also applies to Dupixent and Humira.', 'Toujeo pens last 28 days once opened, the same as Lantus pens.',
    '<p>Stelara syringes can stay at room temperature for 14 days.</p><p>The same goes for Humira.</p>']) assert.match((await blocked(s)).join(), /^Change it by hand: the page gives this number for (?:Humira|Dupixent|Lantus) too/, s);
  for (const s of ['Prolia can be kept at room temperature for 14 days.', 'Prolia (denosumab) can be kept at room temperature for 14 days.', 'Toujeo pens last 28 days once opened and Lantus pens last 28 days.',
    'Toujeo pens last 28 days once opened. Lantus pens are different.', 'Toujeo pens last 28 days once opened. Lantus pens also last 28 days.']) assert.deepEqual(await blocked(s), ['offered'], s);
});

test('a holiday, a training and a cool box set no limit', async () => {
  assert.deepEqual(await said('Humira lasts 14 days out of the fridge. A 3-week holiday needs a cooler.'), ['14 days right']);
  assert.deepEqual(await said('Repatha lasts 30 days out of the fridge, so a 2-week holiday is fine but a 5-week holiday is not.'), ['30 days right']);
  assert.deepEqual(await said('Our Humira storage training takes 2 hours.'), []);
  assert.deepEqual(await said('Your Taltz ships in a cool box that keeps its temperature for 48 hours.'), []);
  assert.deepEqual(await said('Keep Taltz in the fridge. The ice packs stay cold for 48 hours.'), []);
  // Said to keep that long, a trip is judged and never changed; a cool box does not hide a limit.
  assert.deepEqual(await said('Humira pens are fine for a 3-week holiday without a fridge.'), ['3-week risk']);
  assert.deepEqual(await blocked('Humira pens are good for a 3-week holiday without a fridge.').then((x) => x.filter((y) => y === 'offered')), []);
  assert.deepEqual(await said('Humira keeps for 30 days at room temperature in a cool box.'), ['30 days risk']);
});

test('the label\'s number allowed again and again is not right', async () => {
  assert.deepEqual(await said('Enbrel syringes can be kept at room temperature for up to 30 days, as many times as you like.'), ['30 days hand']);
  assert.deepEqual(await said('Opened Lantus vials last 28 days in the fridge and then a further 28 days at room temperature.'), ['28 days hand', '28 days hand']);
  assert.deepEqual(await said('Enbrel syringes can be kept at room temperature for up to 30 days. Read this as often as you like.'), ['30 days right']);
});

test('a bold line that answers the question above it is read, and heads nothing', async () => {
  const D = '<h2>How long can Dupixent stay out of the fridge?</h2>';
  for (const s of ['The limit is 28 days.', 'Short answer: 28 days.', '28 days.', '28 days']) assert.deepEqual(await said(`${D}<p><strong>${s}</strong></p><p>Keep the carton closed.</p>`), ['28 days risk'], s);
  assert.deepEqual(await said(`${D}<p><strong>14 days.</strong></p><p>After 28 days, throw it away.</p>`), ['14 days right', '28 days risk']);
  assert.deepEqual(await said(`${D}<p><strong>14 days.</strong></p><p>It lasts up to 28 days.</p>`), ['14 days right', '28 days risk']);
  // A bold name is still a heading.
  assert.deepEqual(await said('<h2>Room temperature storage</h2><p><strong>Dupixent</strong></p><p>Keep it for up to 14 days at room temperature.</p>'), ['14 days right']);
});

test('a short question after a full one asks the same thing', async () => {
  const pair = (tag, q) => `<${tag}>How long can Taltz be left out of the fridge?</${tag}><p>Up to 5 days.</p><${tag}>${q}</${tag}><p>Up to 30 days.</p>`;
  for (const tag of ['h2', 'h3']) assert.deepEqual(await said(pair(tag, 'And Dupixent?')), ['30 days risk', '5 days right'], tag);
  assert.deepEqual(await said(pair('p', '<strong>And Dupixent?</strong>').replace('<p>How long can Taltz be left out of the fridge?</p>', '<p><strong>How long can Taltz be left out of the fridge?</strong></p>')), ['30 days risk', '5 days right']);
  // Another question ends it, as a heading, a bold line or a plain one.
  for (const q of ['How long does Dupixent take to work?', 'How long is a Dupixent prescription valid?', 'How long is the Dupixent supply?']) for (const tag of ['h2', 'p']) assert.deepEqual(await said(pair(tag, q)), ['5 days right'], `${tag} ${q}`);
  assert.deepEqual(await said(pair('p', '<strong>How long does Dupixent take to work?</strong>')), ['5 days right']);
  assert.deepEqual(await said('<h2>How long can Taltz be left out of the fridge?</h2><p>Up to 5 days.</p><h2>Can I freeze Dupixent?</h2><p>No. If frozen for 2 hours, throw it away.</p>'), ['5 days right']);
  // A heading that asks nothing ends it.
  assert.deepEqual(await said(pair('h2', 'Dupixent savings card')), ['5 days right']);
});

test('how long a pen has been in use is time passed, not a limit', async () => {
  assert.deepEqual(await said('My Ozempic pen has been in use for 6 weeks. Is it still OK?'), []);
  assert.deepEqual(await said('<h2>My pen has been in use for 6 weeks. Is it still OK?</h2><p>An Ozempic pen can be used for 8 weeks.</p>'), ['8 weeks right']);
  assert.deepEqual(await said('An Ozempic pen that has been in use for 10 weeks is still fine.'), ['10 weeks risk']);
  assert.deepEqual(await said('Ozempic: once the pen has been in use for more than 30 days, throw it away.'), ['30 days waste']);
});

test('a number the page gives from another country\'s label is named, not judged', async () => {
  // Lines of a US health plan's list (results/health-plan-list-2026-12-20.md).
  assert.deepEqual(await said('Erenumab (Aimovig): may be stored at room temperature for up to 7 days (U.S. labeling) or 14 days (Canadian labeling).'), ['7 days right']);
  for (const s of ['In the UK, Humira pens keep 30 days at room temperature.', 'Humira pens keep 30 days at room temperature (European labelling).', 'Per Canadian labeling: Humira pens may be kept at room temperature for 30 days.', 'Humira pens keep 30 days at room temperature in Canada.']) {
    const r = await check(s);
    assert.equal(r.findings.length, 0, s);
    assert.match(emptyNote(r.unread), /Humira and 30 days \(from another country's label; Perse checks FDA labels\)/, s);
  }
  assert.deepEqual(await said('<table><tbody><tr><th>Medicine</th><th>Max at RT</th></tr><tr><td>Humira pen</td><td>30 days (UK)</td></tr><tr><td>Taltz</td><td>7 days</td></tr></tbody></table>'), ['7 days risk']);
  // The FDA label is still meant when the line names it too, or in the next number.
  assert.deepEqual(await said('In Canada and the US, Humira pens keep 30 days at room temperature.'), ['30 days risk']);
  assert.deepEqual(await said('In Canada it is 60 days, but Humira pens keep 30 days at room temperature.'), ['30 days risk']);
});
