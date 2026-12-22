// Whole pages, as a person would type them (2026-12-17): 60 written by another AI
// model that had not seen this code, and the author's own. Each line gives the
// number or words, the medicine and the answer a reader sees.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildCatalog } from '../src/products/catalog.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { stateOf, headline, reasonOf } from '../src/frontend/summary.js';
import { fixedBody, placesOf } from '../src/page/fix.js';
import { replacement } from '../src/page/number.js';
import { formsFromSentence } from '../src/resolver/spl.js';
import { net } from '../src/dailymed/client.js';

net.waitMs = 0;
const memoryStore = () => { const m = new Map(); return { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; };

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const read8 = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const catalog = buildCatalog(read('../src/products/default-catalog.json'));
const copy = read('../src/products/label-copy.json');
const check = async (title, body) => (await checkPage({ pageId: 'p', title, body }, { catalog, labels: labelService({ store: memoryStore(), copy, fetch: async () => { throw new Error('offline'); } }), store: memoryStore() })).findings;
const see = async (title, body) => {
  const place = placesOf({ title, body }, catalog);
  return (await check(title, body)).sort((a, b) => (place.get(a.id) ?? 99) - (place.get(b.id) ?? 99)).map((f) => `${f.product?.name ?? f.other ?? (f.named ? 'several' : '-')} ${f.raw} ${stateOf(f)}`);
};
const p = (...xs) => xs.map((x) => `<p>${x}</p>`).join('');

test('a question on its own line heads its answer, and a shorter question keeps the subject', async () => {
  assert.deepEqual(await see('', p('Q: How long is Mounjaro KwikPen good for outside the fridge?', 'A: 21 days.')), ['Mounjaro KwikPen 21 days waste']);
  assert.deepEqual(await see('', p('How long can Humira pens stay out of the fridge?', '14 days.', 'What about Enbrel syringes?', '14 days.')), ['Humira 14 days right', 'ENBREL 14 days waste']);
  assert.deepEqual(await see('Rystiggo vial: how long outside the fridge?', p('30 days.')), ['RYSTIGGO 30 days risk']);
  assert.deepEqual(await see('', p('My Wegovy was out of the fridge for 4 weeks, safe?', 'I started my FlexTouch pen on the 1st, is it ok on the 50th?', 'Yes, once started it lasts 42 days at room temperature.')).then((x) => x.at(-1)), 'WEGOVY 42 days waste');
});

test('"stay out", "unrefrigerated", "hours of removal" and "time out" are storage words', async () => {
  assert.deepEqual(await see('Rystiggo vial left out', p('It can stay out for 30 days.')), ['RYSTIGGO 30 days risk']);
  assert.deepEqual(await see('', p('Taltz is good for 5 days unrefrigerated.')), ['TALTZ 5 days right']);
  assert.deepEqual(await see('', p('Strensiq: administer within 12 hours of removal')), ['STRENSIQ 12 hours risk']);
  assert.deepEqual(await see('', p('Plegridy: total time out must be 30 days at the most.')), ['Plegridy 30 days right']);
});

test('times about parcels, cards, dosing, people and the writers are not storage times', async () => {
  assert.deepEqual(await see('', p('If your parcel with Stelara syringes was delayed up to 48 hours the ice packs last 72 hours.')), []);
  assert.deepEqual(await see('', p('Humira Complete savings cards last 12 months. Stored value cards expire after 30 days.')), []);
  assert.deepEqual(await see('', p('Prolia: 30 day RT, 6 month dosing interval, keep 2-8C.')), ['Prolia 30 day right']);
  assert.deepEqual(await see('', p("Can my Humira pen stay out of the fridge the whole trip? I'm back in 9 days.")), []);
  assert.deepEqual(await see('Cimzia', p('Our team replies in 5 days. Cimzia syringes can stay out for 10 days, and you get 3 months of support.')), ['Cimzia 10 days risk']);
  assert.deepEqual(await see('', p('Your Nucala case stays open until we reach you. We try three times in 10 days.')), []);
});

test('what a page corrects or retires is not its answer; what it says now is', async () => {
  assert.deepEqual(await see('Rystiggo', p('We were told 30 days but the 2025 label says 20 days at room temperature.')), ['RYSTIGGO 20 days right']);
  assert.deepEqual(await see('Ozempic help', p("After first use you've got 8 weeks. Some old leaflets say 42 days, ignore those.")), ['Ozempic 8 weeks right']);
  assert.deepEqual(await see('Storage windows', p('Dupixent used to be 14 days, now 30 days.')), ['Dupixent 30 days risk']);
  assert.deepEqual(await see('', p("Keep Repatha between 2 and 8 °C. If it's been sitting at 25 °C you have 30 days, then bin it.")), ['REPATHA 30 days right']);
});

test('a correction note names the old number; only the number the page gives now is checked', async () => {
  const v = 'rozanolixizumab-noli vial: ';
  for (const s of [
    'up to 20 days at room temperature (updated from 30 days per FDA label version 11).',
    'up to 20 days at room temperature, reduced from 30 days in May 2025.',
    'up to 20 days at room temperature, lowered from 30 days in label version 5.',
    'up to 20 days at room temperature (corrected from 30 days).',
    'up to 20 days at room temperature, up to 77°F (not the 30 days on the March 2025 sheet).',
    'up to 20 days at room temperature, rather than the 30 days in the team sheet.',
    'up to 20 days at room temperature instead of 30 days.',
    'up to 20 days (sheet: 30 days) at room temperature.',
    '30 days became 20 days at room temperature in label version 5.',
  ]) assert.deepEqual(await see('', p(v + s)), ['rozanolixizumab-noli 20 days right'], s);
  const two = p(`${v}up to 20 days at room temperature, up to 77°F.`, "Changed from the sheet's 30 days for rozanolixizumab-noli, per FDA label version 11.");
  assert.deepEqual(await see('', two), ['rozanolixizumab-noli 20 days right']);
  for (const note of ['Sheet said 30 days; label changed May 2025', 'Updated from 30 days (label version 11)']) {
    const t = `<table><tbody><tr><th>Medicine</th><th>Room temperature</th><th>Note</th></tr><tr><td>rozanolixizumab-noli vial</td><td>up to 20 days</td><td>${note}</td></tr></tbody></table>`;
    assert.deepEqual(await see('', t), ['rozanolixizumab-noli 20 days right'], note);
  }
});

test('a number the page still gives is checked, whatever words stand near it', async () => {
  const v = 'rozanolixizumab-noli vial: ';
  for (const s of [
    'up to 30 days at room temperature, raised from 20 days in 2024.',
    'up to 30 days at room temperature, not the 20 days on the old sheet.',
    'up to 30 days at room temperature instead of 20 days.',
    '20 days became 30 days at room temperature.',
    'good for 30 days from the day it leaves the fridge, at room temperature.',
    'The sheet said 30 days at room temperature.',
    'updated from 30 days at room temperature.',
  ]) assert.deepEqual(await see('', p(v + s)), ['rozanolixizumab-noli 30 days risk'], s);
  assert.deepEqual(await see('', p(`${v}up to 30 days at room temperature (corrected from 20 days).`)), ['rozanolixizumab-noli 30 days hand']);
});

test('tables: medicines across the top, a row that names the unit, a dosing note, a medicine Perse does not hold', async () => {
  const t = (...rows) => `<table><tbody>${rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
  assert.deepEqual(await see('Room temperature', t(['', 'Adbry', 'Ajovy'], ['Days allowed', '30', '14'])), ['Adbry 30 days risk', 'AJOVY 14 days risk']);
  assert.deepEqual(await see('Cold chain', t(['', 'Humira pen', 'Shingrix'], ['Room temp', '30 days', '30 days'])), ['Humira 30 days risk', 'Shingrix 30 days hand']);
  assert.deepEqual(await see('Medication list', t(['Drug', 'Fridge?', 'Days out', 'Notes'], ['Repatha SureClick', 'yes', '14', 'Once every 2 weeks'])), ['REPATHA 14 days waste']);
});

test('the form named in the title or in the line before goes with "it"', async () => {
  assert.deepEqual(await see('Enbrel Mini cartridge', p('Up to 1 month at room temp. Throw out after that.')), ['ENBREL 1 month right']);
  assert.deepEqual(await see('Cold chain script', p('My Enbrel SureClick was on the porch overnight.', 'It can be at room temperature for a maximum of 14 days.')), ['ENBREL 14 days waste']);
  assert.deepEqual(await see('Ustekinumab biosimilar: handling for Starjemza', p('Prefilled syringe: room temperature for a single period of up to 60 days in the carton.')), ['Starjemza 60 days risk']);
  assert.deepEqual(await see('Lantus and Basaglar', p('Both keep 28 days once opened.')), ['several 28 days right']);
});

test('back in the fridge: the label forbids it, allows it, or the page says no', async () => {
  const back = async (body) => (await check('', body)).filter((f) => f.code === 'RETURN');
  const [no] = await back(p('You can put a Taltz pen back in the fridge if you have not used it.'));
  assert.equal(stateOf(no), 'risk');
  assert.match(headline(no), /the label says do not return it to the refrigerator/);
  assert.match(reasonOf(no), /must not go back/);
  assert.deepEqual((await back(p('Unused Kesimpta pens can go back in the fridge.'))).map(stateOf), ['right']);
  assert.deepEqual(await back(p('Do not put a Taltz pen back in the fridge.', 'Taltz can never go back in the fridge.')), []);
  assert.deepEqual((await see('', p("If not used within 5 days, Taltz can't go back in the fridge."))), ['TALTZ 5 days right']);
});

test('room temperature ruled out once in use, where the label allows it', async () => {
  for (const s of ['Once started, an Ozempic pen needs to be kept in the refrigerator. Do not leave it at room temperature.', 'A Victoza pen in use has to stay in the refrigerator. Room temperature storage is not allowed.', 'Opened Levemir vials must be refrigerated; do not keep them at room temperature.']) {
    const f = (await check('', p(s))).filter((x) => x.code === 'ROOM');
    assert.deepEqual(f.map(stateOf), ['waste'], s);
    assert.match(headline(f[0]), /the label allows room temperature once in use/);
  }
  assert.deepEqual((await check('', p('Opened Levemir vials: do not keep them at room temperature for more than 42 days.'))).filter((x) => x.code === 'ROOM'), []);
  assert.deepEqual((await check('', p('Unopened Ozempic pens: do not keep them at room temperature.'))).filter((x) => x.code === 'ROOM'), []);
});

test('freezing in a traveller\'s words', async () => {
  for (const s of ['Humira: a short time in the freezer is OK too.', 'You can toss your Humira pen in the freezer compartment.', "If the Humira pen froze in the car, that's OK once it thaws."]) assert.deepEqual((await check('', p(s))).map((f) => [f.code, stateOf(f)]), [['FREEZE', 'risk']], s);
});

test('numbers as people write them are read whole and changed whole', async () => {
  const body = p('Store an Enbrel syringe at room temperature for up to fourteen (14) days.');
  const [f] = await check('', body);
  assert.deepEqual([f.raw, stateOf(f), f.fixBlocked ?? null], ['fourteen (14) days', 'waste', null]);
  assert.match(fixedBody({ page: { title: '', body }, catalog, id: f.id, days: 30 }).body, /for up to 30 days\./);
  assert.deepEqual([replacement('30d', 20), replacement('24h', 7), replacement('seven (7) days', 1)], ['20d', '7 days', '1 day']);
  assert.deepEqual(await see('Humira', p('It can stay out of the fridge for a fortnight.')), ['Humira a fortnight right']);
  assert.deepEqual(await see('', p('Ajovy syringes can be left out 24h.')), ['AJOVY 24h waste']);
});

test('a table row with no form takes it from the sentence that gives the same time', () => {
  const pen = [{ kind: 'pen', dose: null, device: null }], syringe = [{ kind: 'syringe', dose: null, device: null }];
  const label = { lines: [
    { source: 'sentence', forms: syringe, condition: { use: null, temp: 'rt' }, values: [28], quote: 'the syringe can be kept up to 28 days' },
    { source: 'sentence', forms: pen, condition: { use: 'in_use', temp: 'any' }, values: [56], quote: 'After first use 56 days' },
    { source: 'table', forms: [], formText: 'Until expiration date', condition: { use: null, temp: 'rt' }, values: [28], quote: 'Until expiration date | 28 days' },
    { source: 'table', forms: [], formText: 'Until expiration date', condition: { use: 'in_use', temp: 'rt' }, values: [56], quote: 'Until expiration date | 56 days' }] };
  assert.deepEqual(formsFromSentence(label).lines.slice(2).map((l) => l.forms[0].kind), ['syringe', 'pen']);
});

test('an unopened Ozempic pen is not given the syringe\'s 28 days', async () => {
  assert.deepEqual(await see('', p('An unopened Ozempic pen: 56 days at room temperature.')), ['Ozempic 56 days hand']);
});

test('a label sentence about a mixed dose, copied word for word, is right', async () => {
  assert.deepEqual(await see('Nucala', p('Discard if not administered within 8 hours.')), ['Nucala 8 hours right']);
});

test('the unseen pages and sentences score as their results files say, and no right number is called wrong', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const run = (script, file) => execFileSync(process.execPath, [script, file], { cwd: root, encoding: 'utf8' });
  for (const n of [1, 2]) {
    const pages = run('scripts/outside-pages.mjs', `results/outside-pages-2026-12-17/set-${n}.jsonl`);
    assert.equal(pages, read8(`../results/outside-pages-2026-12-17/set-${n}-after.txt`));
    // One right answer is called wrong, on purpose: "Byetta | 30 days, keep cooler than 86 F". The
    // answer key splits the line in two; the line as a whole allows warmer than the label's 77 F.
    const rightWrong = pages.split('\n').filter((l) => /expected right/.test(l));
    assert.ok(rightWrong.every((l) => /page 15 .*"30 days" \[Byetta\]/.test(l)), rightWrong.join('\n'));
  }
  // Set 3, written on 2026-12-20: no right number is called wrong after the fixes.
  const three = run('scripts/outside-pages.mjs', 'results/outside-pages-2026-12-20/set-3.jsonl');
  assert.equal(three, read8('../results/outside-pages-2026-12-20/set-3-after.txt'));
  assert.doesNotMatch(three, /'right -> wrong'/);
  // Set 4, written on 2026-12-21.
  const four = run('scripts/outside-pages.mjs', 'results/outside-pages-2026-12-21/set-4.jsonl');
  assert.equal(four, read8('../results/outside-pages-2026-12-21/set-4-after.txt'));
  assert.doesNotMatch(four, /'(?:right|none) -> wrong'/);
  for (const n of [1, 2]) {
    const out = run('scripts/outside.mjs', `results/outside-sentences-2026-12-17/set-${n}.jsonl`);
    assert.equal(out, read8(`../results/outside-sentences-2026-12-17/set-${n}-after.txt`));
    assert.doesNotMatch(out, /'(?:right|none|unsure) -> wrong'/);
  }
});

// Second set of unseen pages (2026-12-17 evening).
test('a sentence about another medicine keeps its temperature to itself, and is checked on its own', async () => {
  assert.deepEqual(await see('Heat', p('Unopened Tresiba can stay at room temperature up to 86 F for 8 weeks. Humalog stays good up to 95 F. Lantus pens are fine up to 104 F.')),
    ['Tresiba 8 weeks right', 'Humalog 95 F risk', 'Lantus 104 F risk']);
});

test('what an old leaflet said, and how long a pen has been out, set no limit', async () => {
  assert.deepEqual(await see('Pens', p('Victoza: 30 days at room temp or fridge.', 'Note: the old Victoza leaflet said 14 days.')), ['Victoza 30 days right']);
  assert.deepEqual(await see('Enbrel', p('Our old handout (pre-2020) said 14 days for Enbrel syringes.')), []);
  assert.deepEqual(await see('Log', p('Trulicity pen out 9 days; limit is 21 days')), ['Trulicity 21 days risk']);
  assert.deepEqual(await see('Ref', '<table><tbody><tr><th>Ref</th><th>Note</th></tr><tr><td>C-114</td><td>Customer reported her Prolia was out for 40 days before calling</td></tr></tbody></table>'), []);
});

test('shorthand and short answers under a question are read', async () => {
  assert.deepEqual(await see('Log', p('Trulicity pen, tell them 10 d rm temp max, ok')), ['Trulicity 10 d waste']);
  assert.deepEqual(await see('Questions', '<h3>How long can Ozempic stay out?</h3><p>First-use pen: 30 days.</p>'), ['Ozempic 30 days waste']);
  assert.deepEqual(await see('Tresiba FAQ', '<h3>Opened pen in the fridge?</h3><p>Only 28 days, then throw it out.</p>'), ['Tresiba 28 days waste']);
  assert.deepEqual(await see('Dupixent FAQ', '<h2>When does my copay card expire?</h2><p>12 months after activation.</p>'), []);
  assert.deepEqual(await see('Spevigo', '<h2>Spevigo</h2><ul><li>300 mg/2 mL syringes: up to 30 days at 77 F in the carton</li></ul>'), ['SPEVIGO 30 days risk']);
  assert.deepEqual(await see('Dupixent', p('Dupixent pens may stay in the cupboard (no fridge) for 21 days.')), ['Dupixent 21 days risk']);
  assert.deepEqual(await see('Log', p('Humalog KwikPen opened: fridge ok')), ['Humalog KwikPen fridge ok risk']);
});

test('thawing, a harmless freeze and putting it back under a fridge heading are checked', async () => {
  assert.deepEqual(await see('Froze', '<h3>Forteo</h3><p>Thaw it in the fridge and use it as normal.</p><h3>Byetta</h3><p>A short freeze is harmless, just keep going.</p>'),
    ['Forteo Thaw it in the fridge and use it risk', 'Byetta freeze is harmless risk']);
  assert.deepEqual(await see('Freeze', '<h3>Humira</h3><p>Do not thaw and use a frozen pen. Freezing is not harmless.</p>'), []);
  assert.deepEqual(await see('Back', '<h2>Can it go back in the fridge?</h2><h3>Taltz</h3><p>Yes, put it back and the 5 days start again.</p>'), ['TALTZ Yes, put it back risk']);
  assert.deepEqual(await see('Back', '<h2>Can it go back?</h2><h3>Taltz</h3><p>Yes, put it back on the shelf.</p>'), []);
});

test('log shorthand for room temperature and "no fridge" read as room temperature', async () => {
  const { detectCondition } = await import('../src/resolver/conditions.js');
  for (const t of ['14 d rm temp max', '14 days rm. temp', 'in the cupboard (no fridge) for 21 days', 'pen out 9 days']) assert.equal(detectCondition(t).temp, 'rt', t);
});

test('"do not ... put it back in the fridge" and a room-temperature ban with no "in use" set no check', async () => {
  assert.deepEqual(await see('Taltz', '<h3>Taltz</h3><p>Do not take it out and then put it back in the fridge.</p>'), []);
  assert.deepEqual(await see('Lantus', '<h3>Lantus</h3><p>Do not keep it at room temperature.</p>'), []);
});

test('each medicine keeps its own temperature after a semicolon; warming up and "the unused ones back" are not limits', async () => {
  assert.deepEqual(await see('SOP', '<ol><li>Kevzara and Adbry: after removal, use within 14 days or discard; Adbry up to 30&deg;C, Kevzara up to 25&deg;C.</li></ol>'), ['several 14 days right']);
  assert.deepEqual(await see('Prep', p('Remove the Darzalex Faspro vial from refrigerated storage and equilibrate to ambient temperature [15°C to 30°C]. Store the unpunctured vial at ambient temperature for a maximum of 24 hours.')), ['Darzalex Faspro 24 hours right']);
  assert.deepEqual(await see('Enbrel', '<h3>Enbrel SureClick</h3><p>Take one out and put any unused autoinjectors back into the refrigerator.</p>'), []);
});

// Review 17.
test('a fix keeps a non-breaking space; brackets in the other scale and a brand after a generic are read', async () => {
  const body = '<p>Enbrel syringes keep at room temperature up to 14&nbsp;days.</p>';
  const [f] = await check('Enbrel', body);
  const out = fixedBody({ page: { title: 'Enbrel', body }, catalog, id: f.id, days: 30 });
  assert.equal(out.body, '<p>Enbrel syringes keep at room temperature up to 30&nbsp;days.</p>');
  assert.deepEqual(await see('Prolia', p('Prolia can be kept at room temperature up to 77°F (30°C) for up to 30 days.')), ['Prolia 30 days risk']);
  assert.deepEqual(await see('Prolia', p('Prolia can be kept at room temperature up to 77°F (25°C) for up to 30 days.')), ['Prolia 30 days right']);
  assert.deepEqual(await see('GLP-1', p('Semaglutide pens (Ozempic): 56 days after first use.')), ['Ozempic 56 days right']);
});

// Review 18: a wrong number quoted to deny it was flagged, and its fix would make a right page wrong.
test('a number quoted to deny it sets no limit; the right number beside it is checked', async () => {
  for (const body of [
    'Patients often ask whether Humira can be kept out for 30 days. It cannot.',
    'Myth: Humira keeps for 30 days at room temperature. Fact: the limit is 14 days.',
    'Some websites say Humira lasts 30 days out of the fridge. That is wrong: the label says 14 days.',
    'A common mistake is to keep Humira out for 30 days. The limit is 14 days.',
    'Humira can be kept out for 30 days. That is not true; it is 14 days.',
  ]) assert.ok(!(await see('Humira', p(body))).some((x) => x.includes('30 days')), body);
  assert.deepEqual(await see('Humira', p('Humira can be kept at room temperature for 30 days. It must not be frozen.')), ['Humira 30 days risk']);
  assert.deepEqual(await see('Humira', p('Keep the carton and 30 days worth of labels.')), []);
});

test('a supply of doses is not a storage limit (review 19)', async () => {
  assert.deepEqual(await see('Ozempic', p('Ozempic is injected once weekly; each pen lasts 4 weeks of doses.')), []);
  assert.deepEqual(await see('Ozempic', p('Ozempic pens can be kept at room temperature for 30 days after first use.')), ['Ozempic 30 days waste']);
});

test('a conclusion passed on in the next sentence or clause is read, whoever passed it on (review 20)', async () => {
  for (const t of ['The Rystiggo vial was out for 25 days. Told the patient this is fine.', 'The Rystiggo vial was out for 25 days. We said it can still be used.', 'The Rystiggo vial was out for 25 days; we told them it is still fine to use.', 'The Rystiggo vial was out for 25 days. The pharmacist said it can still be used.']) {
    assert.deepEqual(await see('', p(t)), ['RYSTIGGO 25 days risk'], t);
  }
  // Inside the label's 20 days, or told to throw it away: nothing to flag.
  assert.deepEqual(await see('', p('The Rystiggo vial was out for 15 days. Told the patient this is fine.')), []);
  assert.deepEqual(await see('', p('The Rystiggo vial was out for 25 days. Told the patient to throw it away.')), []);
  assert.deepEqual(await see('', p('The Rystiggo vial was out for 25 days. Our office is open daily.')), []);
});

test('"must not be exposed to temperatures above" is a room limit, with or without a day count (review 20)', async () => {
  assert.deepEqual(await see('', p('Prolia should not be exposed to temperatures above 30°C.')), ['Prolia 30°C risk']);
  assert.deepEqual(await see('', p('Prolia must not be exposed to temperatures above 25°C.')), ['Prolia 25°C right']);
  assert.deepEqual(await see('', p('Prolia must be used within 30 days and should not be exposed to temperatures above 30°C.')), ['Prolia 30 days risk']);
  assert.deepEqual(await see('', p('Do not expose Humira to direct sunlight.')), []);
  // Above 35 °C it is a heat warning (a pump, the body), not a room.
  assert.deepEqual(await see('', p('Prolia can be kept for up to 30 days and must not be exposed to temperatures above 98.6°F.')), ['Prolia 30 days right']);
});

test('no fix for a limit whose sentence also says what to do after time already out (review 20)', async () => {
  const fs = await check('', p('The Rystiggo vial was left out for 25 days, which is within the 30-day limit, so the patient may still use it.'));
  const limit = fs.find((f) => f.raw === '30-day');
  assert.equal(stateOf(limit), 'risk');
  assert.match(String(limit.fixBlocked), /by hand/);
  const plain = await check('', p('Rystiggo vials can be kept at room temperature for up to 30 days.'));
  assert.equal(plain[0].fixBlocked ?? null, null);
});

test('a wrong line with no number is not called a number (review 20)', async () => {
  const { summaryLine } = await import('../src/frontend/summary.js');
  const freeze = await check('', p('Lantus pens may be frozen if needed.'));
  const days = await check('', p('Rystiggo vials can be kept at room temperature for up to 30 days.'));
  const rec = (findings) => ({ findings, counts: { not_in_label: findings.length } });
  assert.match(summaryLine(rec(freeze)), /^1 storage line doesn't match/);
  assert.match(summaryLine(rec(days)), /^1 number doesn't match/);
});

test('a dosing interval beside a storage time is not a storage limit, however the dose is said (review 21)', async () => {
  assert.deepEqual(await see('', p('Taltz is injected every 4 weeks and can be kept at room temperature for up to 5 days.')), ['TALTZ 5 days right']);
  assert.deepEqual(await see('', p('Repatha is taken every 2 weeks and can be kept at room temperature for up to 30 days.')), ['REPATHA 30 days right']);
  assert.deepEqual(await see('', p('Trulicity is given every 7 days and can be kept at room temperature for up to 14 days.')), ['Trulicity 14 days right']);
  assert.deepEqual(await see('', p('Ozempic is administered every 7 days and the pen can be used for 56 days after first use.')), ['Ozempic 56 days right']);
  // A pen replaced on a schedule is still a limit.
  assert.deepEqual(await see('', p('Throw away the Lantus pen and start a new one every 28 days.')), ['Lantus 28 days right']);
});

test('"can go back in the fridge" puts an opened pen back in the fridge (review 21)', async () => {
  assert.deepEqual(await see('', p('An opened Lantus pen can go back in the fridge.')), ['Lantus go back in the fridge risk']);
});

test('time already out is explained as time out, in the finding and in Rovo, with why there is no fix (review 21)', async () => {
  const { describe } = await import('../src/app/rovo.js');
  const [f] = await check('', p('Her Humira pen was left out for 20 days, which is fine.'));
  assert.equal(f.code, 'TIME_PASSED');
  assert.match(f.message, /can still be used after 20 days out; the label allows 14 days/);
  const said = JSON.stringify(describe([f]));
  assert.match(said, /can still be used after 20 days out/);
  assert.match(said, /No fix is offered: 20 days here is how long the medicine has been out/);
  assert.doesNotMatch(said, /is not in any of/);
});

test('time already out has its own reason words, and Rovo keeps the order of tied numbers (review 22)', async () => {
  const { checkText } = await import('../src/app/rovo.js');
  const [f] = await check('', p('Her Humira pen was left out for 20 days, which is fine.'));
  assert.match(reasonOf(f), /^time already out/);
  const labels = labelService({ store: memoryStore(), copy, fetch: async () => { throw new Error('offline'); } });
  const out = JSON.stringify(await checkText('Humira pens can be kept at room temperature for up to 14 days; Enbrel syringes for 14 days.', { catalog, labels }));
  assert.ok(out.indexOf('Humira') < out.indexOf('ENBREL') && out.indexOf('ENBREL') > 0, out.slice(0, 300));
});

test('a change note that names the old number is right as written (review 23)', async () => {
  assert.deepEqual(await see('', p('Rystiggo: the old limit of 30 days at room temperature no longer applies; it is now 20 days.')), ['RYSTIGGO 20 days right']);
  assert.deepEqual(await see('', p('Rystiggo vials: 20 days at room temperature (it was 30 days before May 2025).')), ['RYSTIGGO 20 days right']);
  assert.deepEqual(await see('', p('Prolia can be kept at room temperature for up to 30 days; older guidance said 14 days.')), ['Prolia 30 days right']);
  assert.deepEqual(await see('', p('For Rystiggo, keeping vials at room temperature for 30 days no longer applies; use 20 days.')), ['RYSTIGGO 20 days right']);
  assert.deepEqual(await see('', p('The old Rystiggo limit of 30 days at room temperature was replaced by 20 days in May 2025.')), ['RYSTIGGO 20 days right']);
  assert.deepEqual(await see('', p('Prolia keeps 30 days at room temperature; the older FAQ said 14 days.')), ['Prolia 30 days right']);
  // Said as today's limit, it is still checked.
  assert.deepEqual(await see('', p('Rystiggo vials can be kept at room temperature for up to 30 days.')), ['RYSTIGGO 30 days risk']);
});

test('the sample call guide cites its dated label, and the finding carries it (review 23)', async () => {
  const [f] = (await check('Acme call guide CG-07', p('Prolia prefilled syringe: once out of the refrigerator, use within 14 days. Do not freeze.', 'Copied from the Prolia Prescribing Information, revised 03/2024.'))).filter((x) => x.raw === '14 days');
  assert.equal(f.citedSaid, 'March 2024');
});

test('"14 days or longer", "or more", "and beyond" and "14+ days" are open-ended, never right (review 24)', async () => {
  for (const t of ['Humira pens can be kept at room temperature for 14 days or longer.', 'Humira pens can be kept at room temperature for 14 days or more.', 'Humira pens can stay out of the fridge for 14 days and beyond.', 'Humira pens can be kept at room temperature for 14+ days.']) {
    const fs = await check('', p(t));
    assert.equal(fs.length, 1, t);
    assert.equal(stateOf(fs[0]), 'hand', t);
  }
  assert.deepEqual(await see('', p('Opened Lantus vials can be used for 28 days or longer.')), ['Lantus 28 days hand']);
  // "up to 14 days, or more than 14 days" names two groups, not an open end.
  assert.deepEqual(await see('', p('Humira pens can be kept at room temperature for up to 14 days, or more than 14 days if refrigerated first.')).then((x) => x[0]), 'Humira 14 days right');
  // A discard line keeps its plain reading.
  assert.deepEqual(await see('', p('Throw Humira pens away if they were kept at room temperature for 14 days or longer.')), ['Humira 14 days right']);
  assert.deepEqual(await see('', p('Humira pens can be kept at room temperature for 14 days.')), ['Humira 14 days right']);
});

test('the DailyMed name search skips a person before a verb or after a title (review 24)', async () => {
  const { lookupWords } = await import('../src/app/answer.js');
  assert.deepEqual(lookupWords('How long can Maria keep Aranesp out of the fridge?'), ['Aranesp']);
  assert.deepEqual(lookupWords('Can Mr Patel leave Aranesp at room temperature?'), ['Aranesp']);
  assert.deepEqual(lookupWords('How long does Aranesp keep at room temperature?'), ['Aranesp']);
  assert.deepEqual(lookupWords('Is Aranesp safe for Mrs Kumar at room temperature?'), ['Aranesp']);
});
