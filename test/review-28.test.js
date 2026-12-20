// Faults found around the twenty-eighth review (2026-12-20). Shipped label copy, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { VERDICT } from '../src/history/timeline.js';
import { stateOf, asksOwners } from '../src/frontend/summary.js';
import { overviewOf } from '../src/app/overview.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const check = async (body) => { const store = memoryStore(); const labels = labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }); return checkPage({ pageId: 'p', title: 'Team notes', body: body.startsWith('<') ? body : `<p>${body}</p>` }, { catalog, labels, store }); };
const said = async (body) => (await check(body)).findings.map((f) => `${f.raw} ${stateOf(f)}`).sort();

test('a number the sentence gives as another writer\'s is for a person to read, never changed', async () => {
  for (const s of [
    'Your page says Humira pens last 30 days out of the fridge.',
    'Hi, your help article says Humira can be kept at room temperature for 30 days. Is that right?',
    "A competitor's leaflet gives 30 days at room temperature for Humira.",
    'Another website says Humira pens can stay out of the fridge for 30 days.',
  ]) {
    const { findings } = await check(s);
    assert.deepEqual(findings.map((f) => [f.verdict, f.code, f.direction]), [[VERDICT.NEEDS_MANUAL, 'QUOTED_BESIDE', null]], s);
    assert.match(findings[0].message, /the label's 14 days, but the sentence gives it as someone else's number/);
  }
  // Right numbers stay right, whoever says them; this page's own limits stay checked.
  assert.deepEqual(await said('Your page says Humira pens last 14 days out of the fridge.'), ['14 days right']);
  for (const s of [
    "The manufacturer's leaflet says Humira can stay out of the fridge for 30 days.",
    'Our page says Humira can stay out of the fridge for 30 days.',
    'Your page says to check the date. Humira pens can stay out of the fridge for 30 days.',
    'If another pharmacy told you otherwise, note that Humira can stay out of the fridge for 30 days.',
  ]) assert.deepEqual(await said(s), ['30 days risk'], s);
});

test('a log line about time already out is never offered a new number, and a wrong conclusion is called wrong', async () => {
  const wrong = {
    'Praluent pen out of the fridge for 10 days. Told him to throw it away.': 'waste',
    'Enbrel syringe out of fridge 12 days, advised patient to discard.': 'waste',
    'Repatha out of the fridge for 9 days, so we sent a replacement and asked her to discard the old one.': 'waste',
    'Found two Evenity syringes unrefrigerated for 11 days and discarded them.': 'waste',
    'Customer left Humira out for 10 days. Advise them to throw it away.': 'waste',
    'Dupixent out of the refrigerator for 20 days. Nurse said ok to use.': 'risk',
    'Trulicity left out 20 days. Told to use it.': 'risk',
    "Don't throw away your Dupixent just because it was out of the fridge for 20 days: it is still good.": 'risk',
  };
  for (const [s, state] of Object.entries(wrong)) {
    const { findings } = await check(s);
    assert.deepEqual(findings.map((f) => [f.code, stateOf(f)]), [['TIME_PASSED', state]], s);
    assert.match(findings[0].fixBlocked, /how long the medicine has been out/);
  }
  for (const s of [
    'Patient reports Stelara syringe at room temperature for 12 days; discarded.',
    'Customer left Humira out for 20 days. Told them not to use it.',
    'Ozempic pen out of the fridge for 70 days, told her not to throw it away.',
    "Don't throw away your Humira just because it was out of the fridge for 5 days: it is still good.",
  ]) assert.deepEqual((await check(s)).findings.filter((f) => f.direction), [], s);
  // Rules stay rules, whoever they were passed on to.
  for (const s of [
    'Humira: out of the fridge for 30 days, then discard. We told the nurses.',
    'Humira is good out of the fridge for 30 days. Told to all staff.',
    'Humira pens at room temperature for 30 days must be discarded.',
    'Keep Humira at room temperature for 30 days, and advise patients.',
  ]) {
    const { findings } = await check(s);
    assert.deepEqual(findings.map((f) => [stateOf(f), f.labelDays, f.fixBlocked ?? null]), [['risk', 14, null]], s);
  }
});

test('"left on the side" is out of the fridge', async () => {
  assert.deepEqual(await said('Emgality left on the side for ten days is still safe to inject.'), ['ten days risk']);
});

test('freezing waved away, and "put it back in the fridge" after room temperature, are read', async () => {
  const codes = async (s) => (await check(s)).findings.map((f) => `${f.code} ${stateOf(f)}`);
  assert.deepEqual(await codes('If your Repatha freezes, let it thaw and use it as normal.'), ['FREEZE risk']);
  assert.deepEqual(await codes('Do not worry if your Ozempic pen froze overnight; it will still work.'), ['FREEZE risk']);
  assert.deepEqual(await codes('If you do not use your Simponi after it has been at room temperature, put it back in the fridge.'), ['RETURN risk']);
  for (const s of ['Do not worry if the ice packs are frozen when your Ozempic arrives.', 'Do not worry if the ice pack froze to your Ozempic box.', 'Do not use Ozempic if it freezes.', 'If your Simponi has been at room temperature, do not put it back in the fridge.']) assert.deepEqual(await codes(s), [], s);
});

test('a medicine Perse does not hold is named in a table too, and a limit in years is not "no storage numbers"', async () => {
  const p = await check('<table><tbody><tr><th>Medicine</th><th>OK at room temperature for</th></tr><tr><td>Humira</td><td>14 days</td></tr><tr><td>Soliris</td><td>3 days</td></tr><tr><td>Zyntaxa</td><td>4 days</td></tr></tbody></table>');
  assert.deepEqual(p.findings.map((f) => f.other ?? f.product?.name).sort(), ['Humira', 'Soliris', 'Zyntaxa']);
  const ward = await check('<table><tbody><tr><th>Ward</th><th>OK at room temperature for</th></tr><tr><td>Maple</td><td>3 days</td></tr></tbody></table>');
  assert.ok(ward.findings.every((f) => !f.other), 'a ward is not a medicine');
  assert.deepEqual((await check('Betaseron vials can be stored at room temperature for 2 years.')).unread, [{ product: null, raw: '2 years', why: 'nameless' }]);
});

test('the overview lists what can hurt a patient first', () => {
  const f = (id, direction) => ({ id, raw: '30 days', verdict: VERDICT.NOT_IN_LABEL, direction });
  const o = overviewOf([{ pageId: '1', title: 'T', findings: [f('a', 'stricter_than_label'), f('b', 'looser_than_label'), f('c', 'stricter_than_label'), f('d', 'looser_than_label')] }], new Set(['1']));
  assert.deepEqual(o.open.map((r) => r.id), ['b', 'd', 'a', 'c']);
});

test('an administrator is asked once who should hear about a wrong page, until someone chooses', () => {
  assert.equal(asksOwners({ canAdmin: true, notify: { on: false } }), true);
  assert.equal(asksOwners({ canAdmin: false, notify: { on: false } }), false);
  assert.equal(asksOwners({ canAdmin: true, notify: { on: false, at: '2026-12-20T00:00:00Z' } }), false);
  assert.equal(asksOwners({ canAdmin: true, notify: { on: true, at: '2026-12-20T00:00:00Z' } }), false);
});

test('"taken from the refrigerator" is out of it, and "RT: 30d - fridge: until expiry" gives 30 days at room temperature', async () => {
  assert.deepEqual(await said('Take Humira from the fridge and use it within 30 days.'), ['30 days risk']);
  assert.deepEqual(await said('Prolia 60 mg syringe: use within 30 days once taken from the refrigerator.'), ['30 days right']);
  assert.deepEqual(await said('Dupixent (dupilumab) - RT: 30d - fridge: until expiry'), ['30d risk']);
  assert.deepEqual(await said('Dupixent (dupilumab) - RT: 14d - fridge: until expiry'), ['14d right']);
  assert.deepEqual(await said('Ozempic pen in use, fridge: 56 days; RT: 30 days'), ['30 days waste', '56 days right']);
});

test('true lines that only mention another length of time raise no alarm', async () => {
  const right = {
    'Humira pens may be kept out for 14 days; mark day 1 on the carton and discard on day 15.': ['14 days right'],
    'A new Ozempic pen lasts 28 days at one dose a week; once opened it keeps for 56 days.': ['56 days right'],
    'If Trulicity was out of the fridge for more than 14 days, throw it away, even if it was only 15 days.': ['14 days right'],
    'Enbrel SureClick can be stored at room temperature for 30 days, so a 4-week trip is fine.': ['30 days right'],
    'We replaced 14 Humira pens after a fridge failure that lasted 3 days.': [],
    'If you find your Humira after 10 days on the counter, you can still use it within the next 4 days.': [],
    'Humira citrate-free pens: 14 days out. Enbrel Mini: 30 days out. Simponi: 30 days out.': ['14 days right', '30 days right', '30 days right'],
  };
  for (const [s, want] of Object.entries(right)) assert.deepEqual(await said(s), want, s);
  // The same shapes with a wrong limit are still caught.
  assert.deepEqual(await said('Humira pens may be kept out for 30 days; mark day 1 on the carton and discard on day 31.'), ['30 days risk', 'day 31 risk']);
  for (const s of ['Once out of the fridge, use Humira within the next 30 days.', 'Humira pens: 30 days out.', 'Throw Humira away after 30 days, even if only one dose was used.', 'After 30 days on the counter, Humira can still be used.']) assert.deepEqual(await said(s), ['30 days risk'], s);
  const trip = (await check('Humira can stay at room temperature, so a 4-week trip is fine.')).findings;
  assert.deepEqual(trip.map((f) => [stateOf(f), f.code]), [['risk', 'TIME_PASSED']], 'a trip is never given the label number');
});

test('a table column about something else is not a storage limit; a name line with its generic heads the lines under it', async () => {
  const table = (head, ...rows) => `<table><tbody><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  assert.deepEqual(await said(table(['Medicine', 'Last reviewed', 'RT limit'], ['Humira', '90 days ago', '14 days'], ['Dupixent', '10 days ago', '21 days'])), ['14 days right', '21 days risk']);
  assert.deepEqual(await said(table(['Medicine', 'Stable at RT (days)', 'Refill interval (days)'], ['Humira', '14', '28'], ['Stelara', '14', '84'])), ['14 days right', '14 days waste']);
  assert.deepEqual(await said(table(['Medicine', 'Room temperature', 'Notes'], ['Humira', '14 days', 'Page checked 30 days ago'])), ['14 days right']);
  assert.deepEqual(await said('<h2>Storage</h2><p>Humira (adalimumab)</p><p>Unopened: 2-8C until expiry. May be held at up to 25C for 14 days.</p><p>Simponi (golimumab)</p><p>Unopened: 2-8C until expiry. May be held at up to 25C for 60 days.</p>'), ['14 days right', '60 days risk']);
  assert.deepEqual(await said('<ol><li>Humira: if out under 30 days, reassure. If over, replace.</li><li>Dupixent: if out under 14 days, reassure. If over, replace.</li></ol>'), ['14 days right', '30 days risk']);
});

test('"has only been out for 5 days" is time passed; a question answered Yes or No is read with its answer', async () => {
  assert.deepEqual(await said('Good news: your Repatha has only been out for 5 days and it lasts 30 days at room temperature.'), ['30 days right']);
  const codes = async (s) => (await check(s)).findings.map((f) => `${f.raw} ${stateOf(f)} ${f.code ?? ''}`.trim());
  assert.deepEqual(await codes('Your Humira has been out for the last 5 days.'), []);
  assert.deepEqual(await codes('Is Humira OK after 20 days at room temperature? Yes.'), ['20 days risk TIME_PASSED']);
  assert.deepEqual(await codes('Is Humira OK after 10 days at room temperature? No.'), ['10 days waste TIME_PASSED']);
  for (const s of ['Is Humira OK after 10 days at room temperature? Yes.', 'Is Humira OK after 20 days at room temperature? No.', 'Is Humira OK after 20 days at room temperature? Yes, but only if a pharmacist agrees.', 'Is Humira OK after 10 days at room temperature? No problem.', 'Is Humira OK after 20 days at room temperature?']) assert.deepEqual(await codes(s), [], s);
  assert.deepEqual(await said('Is Humira OK after 20 days at room temperature? No, the limit is 14 days.'), ['14 days right']);
});
