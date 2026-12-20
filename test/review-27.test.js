// Faults a reviewer found on 2026-12-20 (review 27): true sentences that quote a wrong number were
// "fixed" into false ones; unknown medicines passed over in silence. Shipped label copy, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { makeHandlers } from '../src/app/handlers.js';
import { labelService } from '../src/app/labels.js';
import { VERDICT, DIRECTION } from '../src/history/timeline.js';
import { emptyNote, seenNote, stateOf } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const check = async (body) => { const store = memoryStore(); const labels = labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }); return checkPage({ pageId: 'p', title: 'Team notes', body: body.startsWith('<') ? body : `<p>${body}</p>` }, { catalog, labels, store }); };
const said = async (body) => (await check(body)).findings.map((f) => `${f.raw} ${stateOf(f)}`).sort();

test('a number someone asked about, denied or corrected is not the page\'s limit', async () => {
  const none = [
    'The pharmacist asked if Repatha is okay after 45 days at room temperature. We said no.',
    'Do not tell patients that Dupixent keeps for 30 days out of the fridge.',
    'An earlier version of this article wrongly said Trulicity pens last 28 days at room temperature.',
  ];
  for (const s of none) assert.deepEqual(await said(s), [], s);
  const one = [
    'A caller asked whether Dupixent lasts 30 days out of the fridge. The answer is no: 14 days.',
    'Customer wanted to know if Humira can be kept at room temperature for 30 days. Told her no, the limit is 14 days.',
  ];
  for (const s of one) assert.deepEqual(await said(s), ['14 days right'], s);
  assert.deepEqual(await said('Perse fixed this page: Rystiggo 30 days -&gt; 20 days at room temperature.'), ['20 days right']);
  // The same verbs around a plain limit hide nothing.
  assert.deepEqual(await said('Ask the pharmacist. Humira pens keep for 30 days at room temperature.'), ['30 days risk']);
});

test('a wrong number beside the label\'s own, in a line about what someone says, goes to a person with no fix', async () => {
  for (const s of ['RxList says 30 days for Rystiggo vials at room temperature; the FDA label says 20 days.', 'Our sheet had Rystiggo vials at 30 days at room temperature. We corrected it to 20 days.']) {
    const f = (await check(s)).findings.find((x) => x.raw === '30 days');
    assert.equal(f.verdict, VERDICT.NEEDS_MANUAL, s);
    assert.equal(f.direction, null);
    assert.match(f.message, /also gives the label's 20 days, so it may only be quoted there/);
  }
  // No reporting words, or no label number beside it, or a table row: still wrong, with the fix.
  assert.deepEqual(await said('Humira: 14 days at room temperature. Then call us. Humira may stay out for 30 days.'), ['14 days right', '30 days risk']);
  assert.deepEqual(await said('The label used to say 14 days, but Humira pens can now be kept out for 30 days.'), ['30 days risk']);
  assert.deepEqual(await said('Pharmacists say Humira pens keep for 30 days at room temperature.'), ['30 days risk']);
  assert.deepEqual(await said('<table><tbody><tr><th>Medicine</th><th>Room temperature</th><th>Note</th></tr><tr><td>Humira</td><td>30 days</td><td>Nurse said 14 days at room temperature</td></tr></tbody></table>'), ['14 days right', '30 days risk']);
});

test('a line about a medicine Perse does not know is said, not passed over', async () => {
  const p = await check('Zyntaxa can be kept at room temperature for 5 days.');
  assert.deepEqual(p.unread, [{ product: null, raw: '5 days', why: 'nameless' }]);
  const line = /^Perse (?:found no storage limit to check on this page\. Perse )?saw 5 days in a line about storage, but no medicine it knows by name/;
  assert.match(seenNote(p.unread), /^Perse saw 5 days in a line about storage, but no medicine it knows by name there, so it did not check it\.$/);
  assert.match(emptyNote(p.unread), line);
  for (const s of ['Our server room temperature logs are kept for 30 days.', 'Fridge photos are kept for 30 days in the backups.', 'Sprint retro every 14 days.']) assert.deepEqual((await check(s)).unread, [], s);
  assert.deepEqual((await check('<p>Humira pens: 14 days at room temperature.</p><p>The other one keeps 5 days in the fridge.</p>')).unread, [], 'only when nothing else was read');
});

test('"throw it out", the cold chain and the shelf are storage words; call recordings are not', async () => {
  assert.deepEqual(await said('<h2>Toujeo</h2><p>Throw the pen out after 28 days.</p>'), ['28 days waste']);
  assert.deepEqual(await said('Throw the Toujeo pen out 28 days after first use.'), ['28 days waste']);
  assert.deepEqual(await said('Cold chain break: Rystiggo vials OK if under 30 days.'), ['30 days risk']);
  assert.deepEqual(await said('A Rystiggo vial will last a month on the shelf.'), ['a month risk']);
  assert.deepEqual(await said('We keep Ozempic call recordings for 90 days.'), []);
});

test('Rovo\'s confirm card may say "30 days to 20 days" or use an arrow', async () => {
  const VIAL = '<p>Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days.</p>';
  const run = async (change) => {
    const store = memoryStore();
    const labels = () => ({ verdict: async (c) => ({ verdict: c.days === 20 ? VERDICT.CURRENT : VERDICT.STALE }) });
    let body = VIAL;
    const asUser = async (path, init) => { if (init) { body = JSON.parse(init.body).body.value; return { ok: true, status: 200, json: async () => ({}) }; } return { ok: true, status: 200, json: async () => (path.includes('pages?id=') ? { results: [{ id: '10' }] } : { id: '10', title: 'T', version: { number: 1 }, body: { storage: { value: body } } }) }; };
    const real = await checkPage({ pageId: '10', title: 'T', body: VIAL }, { catalog, labels: labelService({ store: memoryStore(), copy, fetch: async () => { throw new Error('offline'); } }), store });
    assert.equal(real.findings[0].direction, DIRECTION.LOOSER);
    const h = makeHandlers({ store, enqueue: async () => {}, asUser, asApp: async () => ({ ok: true, json: async () => ({}) }), readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels, now: Date.now });
    return { out: await h.rovoApplyFix({ pageId: '10', change }, 'a'), body };
  };
  for (const c of ['Update from 30 days to 20 days in 1 place', 'rozanolixizumab-noli: 30 days → 20 days', 'rozanolixizumab-noli: 30 days -> 20 days']) {
    const r = await run(c);
    assert.doesNotMatch(r.out, /Nothing was changed/, c);
    assert.match(r.body, /up to 20 days/);
  }
  const wrong = await run('Update from 30 days to 25 days');
  assert.match(wrong.out, /Nothing was changed/);
  assert.equal(wrong.body, VIAL);
});

test('one day is never written "1 days"', () => {
  for (const f of ['src/frontend/byline.jsx', 'src/app/rovo.js', 'src/app/check.js']) assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /labelDays\} days/, f);
});

test('what a medicine does not last, what was read online, and what a limit was replaced by', async () => {
  assert.deepEqual(await said('Humira does not last 30 days at room temperature; it lasts 14 days.'), ['14 days right']);
  assert.deepEqual(await said('Ozempic is not good for 90 days after first use: the limit is 56 days.'), ['56 days right']);
  assert.deepEqual(await said('Do not assume Trulicity is good for 28 days at room temperature.'), []);
  assert.deepEqual(await said('The caller had read online that Ozempic lasts 90 days after first use.'), []);
  assert.deepEqual(await said('The 14-day room temperature limit for Prolia was replaced by 30 days in May 2025.'), ['30 days right']);
  assert.deepEqual(await said('Corrected the Prolia room temperature limit from 14 days to 30 days.'), ['30 days right']);
  // Limits said with "not" stay limits.
  assert.deepEqual(await said('Humira does not last more than 30 days at room temperature.'), ['30 days risk']);
  assert.deepEqual(await said('Do not keep Humira at room temperature for longer than 30 days.'), ['30 days risk']);
});

test('"in the bin" and "replace the pen every 28 days" are limits', async () => {
  assert.deepEqual(await said('Tell callers that Praluent has to go in the bin if it has been out of the fridge for two weeks.'), ['two weeks waste']);
  assert.deepEqual(await said('Replace the Ozempic pen every 28 days even if there is medicine left.'), ['28 days waste']);
});

test('old advice, an open question, a wrong example and what a patient did are not limits; who said a limit does not matter', async () => {
  assert.deepEqual(await said('We used to tell callers 30 days for Humira at room temperature; since March we say 14 days.'), ['14 days right']);
  assert.deepEqual(await said('TODO: check whether Humira 30 days at room temperature is right.'), []);
  assert.deepEqual(await said('Example of a wrong answer: "Humira keeps for 30 days out of the fridge."'), []);
  assert.deepEqual(await said('If a patient tells you they kept Humira out for 30 days, offer a replacement.'), []);
  for (const s of ['Our pharmacist confirmed Humira can stay out of the fridge for 30 days.', 'Patients were told Humira can stay out of the fridge for 30 days.', 'The label says Humira keeps for 30 days at room temperature.', 'We changed the Humira limit to 30 days at room temperature.', 'If asked, say that Humira keeps for 30 days out of the fridge.', 'Remember: Humira lasts 30 days out of the fridge, not 14 days.', 'Humira kept in the carton at room temperature for 30 days is fine.']) assert.deepEqual(await said(s), ['30 days risk'], s);
});
