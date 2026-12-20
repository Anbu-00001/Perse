// Faults a reviewer found on 2026-12-19 (review 26): a right number "fixed" to a longer one,
// merged table cells, panels counted twice, text cut in silence. Shipped label copy, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage, fixGate } from '../src/app/check.js';
import { checkText, describe, TEXT_MAX } from '../src/app/rovo.js';
import { makeHandlers } from '../src/app/handlers.js';
import { labelService } from '../src/app/labels.js';
import { findDurations } from '../src/resolver/durations.js';
import { replacement } from '../src/page/number.js';
import { findClaims, hiddenParts, unreadLines } from '../src/page/claims.js';
import { fixedBody } from '../src/page/fix.js';
import { VERDICT, DIRECTION } from '../src/history/timeline.js';
import { seenNote, notShownLine, stateOf } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const service = () => { const store = memoryStore(); return { store, labels: labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }) }; };
const check = async (body) => { const { store, labels } = service(); return checkPage({ pageId: 'p', title: 'Team notes', body: body.startsWith('<') ? body : `<p>${body}</p>` }, { catalog, labels, store }); };
const said = async (body) => (await check(body)).findings.map((f) => `${f.product?.name ?? '?'} ${f.raw} ${stateOf(f)}`).sort();
const row = (...cells) => `<tr>${cells.map((c) => (c.startsWith('<') ? c : `<td>${c}</td>`)).join('')}</tr>`;
const table = (...rows) => `<table><tbody>${rows.join('')}</tbody></table>`;

test('a number the label gives for a case it does not name is never called waste or made longer', async () => {
  for (const s of ['Nucala pens must be administered within 8 hours after removal from the carton.', 'After you take the Nucala pen out of the carton, use it within 8 hours.']) {
    const [f] = (await check(s)).findings;
    assert.equal(f.verdict, VERDICT.NEEDS_MANUAL, s);
    assert.match(f.message, /8 hours in a line that does not say which case it means: "Discard if not administered within 8 hours/);
    assert.equal(f.direction, null);
    assert.equal(f.labelDays, null);
  }
  // The reconstituted dose's own line, and the carton's, still read as before.
  assert.deepEqual(await said('Reconstituted Nucala must be used within 8 hours.'), ['Nucala 8 hours right']);
  assert.deepEqual(await said('An unopened Nucala carton may stay at room temperature for up to 3 days.'), ['Nucala 3 days waste']);
});

test('the unopened carton\'s days are not offered for the medicine out of it', async () => {
  const [f] = (await check('Nucala: 12 hours once it is out of the box and out of the fridge.')).findings;
  assert.equal(f.verdict, VERDICT.NEEDS_MANUAL);
  assert.match(f.message, /7 days are for the unopened carton/);
});

test('a longer limit is not offered over a number today\'s label also gives', async () => {
  const c = { text: 'Enbrel: room temperature 14 days', at: 25, raw: '14 days', days: 14, product: { setId: 'x' } };
  const t = (direction) => ({ verdict: VERDICT.NOT_IN_LABEL, direction, labelDays: 30 });
  const labels = (also) => ({ alsoGives: async () => also, verdict: async () => ({ verdict: VERDICT.CURRENT }) });
  assert.match(await fixGate(c, t(DIRECTION.STRICTER), labels('The multiple-dose vial: 14 days.')), /also gives 14 days, in "The multiple-dose vial: 14 days\."/);
  assert.equal(await fixGate(c, t(DIRECTION.STRICTER), labels(null)), null);
  // A shorter limit is the safe side: still offered.
  assert.equal(await fixGate(c, t(DIRECTION.LOOSER), labels('The multiple-dose vial: 14 days.')), null);
  const { labels: real } = service();
  const ENB = catalog.entries.find((e) => /enbrel/i.test(e.names?.[0] ?? e.name ?? ''))?.setId;
  const claim = (text) => ({ text, at: text.indexOf('14'), days: 14 });
  assert.match(await real.alsoGives(claim('Enbrel vial at room temperature: 14 days'), ENB), /14 days/);
  assert.equal(await real.alsoGives(claim('Enbrel SureClick at room temperature: 14 days'), ENB), null, 'the other form\'s number does not count');
  assert.equal(await real.alsoGives({ ...claim('Enbrel vial at room temperature: 15 days'), days: 15 }, ENB), null);
});

test('merged cells: each row is read with the cell it shares, and a shared number is changed by hand', async () => {
  const shared = table(row('<th>Medicine</th>', '<th>Out of the fridge</th>'), row('Enbrel SureClick', '<td rowspan="3">30 days</td>'), row('Simponi'), row('Humira'));
  assert.deepEqual(await said(shared), ['ENBREL 30 days right', 'Humira 30 days risk', 'Simponi 30 days right']);
  const bad = (await check(shared)).findings.find((f) => stateOf(f) === 'risk');
  assert.match(bad.fixBlocked, /merged cell that covers several rows/);
  const grouped = table(row('<th>Group</th>', '<th>Medicine</th>', '<th>Out of the fridge</th>', '<th>Expiry on the box</th>'), row('<td rowspan="2">Biologics</td>', 'Humira', '14 days', '-'), row('Simponi', '14 days', '-'));
  assert.deepEqual(await said(grouped), ['Humira 14 days right', 'Simponi 14 days waste']);
  const { body } = fixedBody({ page: { title: 'Team notes', body: grouped }, catalog, id: (await check(grouped)).findings.find((f) => stateOf(f) === 'waste').id, days: 30 });
  assert.equal(body, grouped.replace('<td>Simponi</td><td>14 days</td>', '<td>Simponi</td><td>30 days</td>'), 'only that row changes');
});

test('a cell across two columns heads both, and as a value is read once', async () => {
  const two = table(row('<th rowspan="2">Medicine</th>', '<th colspan="2">Room temperature, in use</th>'), row('<th>Pen</th>', '<th>Vial</th>'), row('Lantus', '28 days', '30 days'));
  const p = await check(two);
  assert.deepEqual(p.findings.map((f) => `${f.raw} ${stateOf(f)}`).sort(), ['28 days right', '30 days risk']);
  assert.match(p.findings.find((f) => f.raw === '30 days').excerpt ?? '', /Vial/);
  assert.match(findClaims({ title: '', body: two }, catalog).find((c) => c.raw === '30 days').text, /Room temperature, in use Vial: 30 days/);
  assert.deepEqual(await said(table(row('<th>Medicine</th>', '<th>Unopened, out of the fridge</th>', '<th>In use</th>'), row('Lantus', '<td colspan="2">28 days</td>'))), ['Lantus 28 days right']);
});

test('a note panel\'s stored fallback copy is not a second number', async () => {
  const p = '<p>Humira pens can stay out of the fridge for 30 days.</p>';
  assert.deepEqual(await said(`<ac:adf-extension><ac:adf-node type="panel"><ac:adf-content>${p}</ac:adf-content></ac:adf-node><ac:adf-fallback><div class="panel">${p}</div></ac:adf-fallback></ac:adf-extension>`), ['Humira 30 days risk']);
});

test('a typed hyphen of any kind is read, and kept when the number changes', () => {
  for (const h of ['-', '\u2010', '\u2011', '\u2013']) {
    assert.deepEqual(findDurations(`a 30${h}day limit`).map((d) => d.days), [30], h);
    assert.equal(replacement(`30${h}day`, 14), `14${h}day`);
  }
  assert.deepEqual(findDurations('a thirty\u2011day limit').map((d) => d.days), [30]);
});

test('a draft in Markdown is read as it looks', async () => {
  const { labels } = service();
  const out = await checkText('## Out of the fridge\n\n| Medicine | Room temperature |\n|---|---|\n| Humira | **30** days |\n| Simponi | 30 days |\n\n- Cosentyx pens: `9` days at room temperature', { catalog, labels });
  assert.match(out, /"30 days" for Humira: Wrong: patient risk/);
  assert.match(out, /"30 days" for Simponi: Right/);
  assert.match(out, /"9 days" for COSENTYX: Wrong/);
  // Without outer bars too.
  assert.match(await checkText('Medicine | Room temperature\n--- | ---\nHumira | 30 days', { catalog, labels }), /"30 days" for Humira: Wrong: patient risk/);
});

test('a long text is read to the limit, and what was left out is said', async () => {
  const { labels } = service();
  const last = 'Humira pens can stay out of the fridge for 30 days.';
  const out = await checkText(`${'Humira is kept cold. '.repeat(400)}${last}`, { catalog, labels });
  assert.match(out, /"30 days" for Humira: Wrong: patient risk/);
  assert.doesNotMatch(out, /Only the first/);
  assert.match(await checkText(`${last} ${'x'.repeat(TEXT_MAX)}`, { catalog, labels }), /Only the first 20,000 characters were read/);
});

test('when the answer cannot list every number, patient risks come first and the rest are counted', () => {
  const f = (i, direction) => ({ id: String(i), raw: `${i} days`, verdict: VERDICT.NOT_IN_LABEL, direction, labelDays: 5, product: { name: `P${i}` }, message: 'm' });
  const out = describe([...Array.from({ length: 3 }, (_, i) => f(i + 1, DIRECTION.STRICTER)), f(8, DIRECTION.LOOSER), f(9, DIRECTION.LOOSER)], { limit: 1 });
  assert.match(out, /^"8 days"/);
  assert.match(out, /4 more not listed, 1 of them a patient risk/);
});

test('numbers past the stored list are never called right when some are wrong', async () => {
  assert.equal(notShownLine({ notShown: 4 }), '4 more numbers on this page are not listed; none of them is wrong.'.replace('them is', 'them are'));
  assert.match(notShownLine({ notShown: 4, notShownWrong: 2 }), /4 more numbers on this page are not listed, and 2 of them don't match the label/);
  const p = await check(Array.from({ length: 130 }, (_, i) => `<p>Humira pen note ${i}: up to 30 days at room temperature.</p>`).join(''));
  assert.ok(p.notShown > 0);
  assert.equal(p.notShownWrong, p.notShown);
});

test('lines seen and not checked are all kept; three are shown and the rest counted', () => {
  const lines = Array.from({ length: 5 }, (_, i) => `<p>Humira has been out for ${i + 20} days.</p>`).join('');
  assert.equal(unreadLines({ title: '', body: lines }, catalog).length, 5);
  const note = seenNote(Array.from({ length: 5 }, (_, i) => ({ product: 'Humira', raw: `${i + 20} days` })));
  assert.match(note, /22 days/);
  assert.doesNotMatch(note, /23 days/);
  assert.match(note, /And 2 more lines like these\.$/);
});

test('what a page says it used to say is not its limit', async () => {
  assert.deepEqual(await said('Humira room temperature limit: now 14 days, was 30 days.'), ['Humira 14 days right']);
  assert.deepEqual(await said('Removed the old Humira line (it said 30 days at room temperature).'), []);
  assert.deepEqual(await said('<p>Humira pens: <s>30 days</s> <del>21 days</del> 14 days at room temperature.</p>'), ['Humira 14 days right']);
  assert.deepEqual(await said('Humira pens are now fine for 30 days at room temperature.'), ['Humira 30 days risk']);
});

test('each medicine in a paragraph keeps its own number', async () => {
  assert.deepEqual(await said('Ozempic pens last 8 weeks from the first injection. Victoza and Saxenda last 30 days. Trulicity is one pen, one dose; if it was left out, it is good for two weeks.'), ['? 30 days right', 'Ozempic 8 weeks right', 'Trulicity two weeks right']);
});

test('"keeps for", "for the first time" and "bin it" are storage words; a tool that keeps logs is not', async () => {
  assert.deepEqual(await said('An Ozempic pen keeps for 90 days after you use it for the first time.'), ['Ozempic 90 days risk']);
  assert.deepEqual(await said('Byetta: bin the pen 40 days after the first dose.'), ['Byetta 40 days risk']);
  assert.deepEqual(await said('The sharps bin is emptied every 14 days. Humira patients call us.'), []);
});

test('a code block is named among the parts not read', () => {
  assert.deepEqual(hiddenParts('<ac:structured-macro ac:name="code"><ac:plain-text-body><![CDATA[Humira 30 days]]></ac:plain-text-body></ac:structured-macro>'), { 'code block': 1 });
});

test('after a fix, Rovo\'s page answer says what changed and does not repeat it as wrong', async () => {
  const store = memoryStore();
  const f = { id: 'a', raw: '30 days', verdict: VERDICT.NOT_IN_LABEL, direction: DIRECTION.LOOSER, labelDays: 14, product: { name: 'Humira', setId: 'x' }, message: 'm' };
  await store.set('page:10', { pageId: '10', title: 'T', checkedAt: '2026-12-19T00:00:00Z', checker: 59, findings: [{ ...f, fixed: { from: '30 days', to: '14 days' } }] });
  const h = makeHandlers({ store, enqueue: async () => {}, asUser: async () => ({ ok: true, status: 200, json: async () => ({ results: [{ id: '10' }] }) }), asApp: async () => ({ ok: true, json: async () => ({}) }), readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels: () => ({}), now: () => Date.UTC(2026, 11, 19, 1) });
  const out = await h.rovoPageFindings({ pageId: '10' });
  assert.match(out, /Changed since that check, and being checked again now: Humira 30 days -> 14 days/);
  assert.match(out, /No other number was found/);
  assert.doesNotMatch(out, /Wrong/);
});

test('the Perse page asks storage for everything at once, and names itself while it waits', async () => {
  const store = memoryStore();
  const asked = [];
  let go;
  const gate = new Promise((r) => { go = r; });
  const slow = { ...store, get: store.get, set: store.set, list: async (p) => { asked.push(p); await gate; return []; } };
  const h = makeHandlers({ store: slow, enqueue: async () => {}, asUser: async () => ({ ok: true, json: async () => ({ results: [] }) }), asApp: async () => ({}), readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels: () => ({}), now: () => 0 });
  const o = h.ui.overview();
  await new Promise((r) => { setImmediate(r); });
  assert.ok(['page:', 'reopen:', 'watchrun:'].every((p) => asked.includes(p)), asked.join());
  go();
  assert.equal((await o).pages, 0);
  const src = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  assert.match(src, /if \(!data\) return \(\s*<Stack[^>]*>\s*<Heading as="h1">Perse<\/Heading>/);
});

test('28 days for one pen is not changed to the other pen\'s 56 when the page names neither', async () => {
  const [f] = (await check('<h2>Wegovy: how long can it be out of the fridge?</h2><p>Putting it back into the fridge will not extend its shelf life beyond those 28 days.</p>')).findings;
  assert.equal(f.verdict, VERDICT.NEEDS_MANUAL);
  assert.match(f.message, /28 days in ".*" and 56 days in ".*FlexTouch/);
  assert.deepEqual(await said('An opened Wegovy FlexTouch pen can be kept for 28 days.'), ['WEGOVY 28 days waste'], 'the pen is named');
});

test('what a cooler does is not a limit of the medicine', async () => {
  assert.deepEqual(await said('<h2>Trulicity</h2><p>The cooler keeps the pens refrigerated for up to 33 hours.</p>'), []);
  assert.deepEqual(await said('Trulicity pens keep for 20 days at room temperature in a cool place.'), ['Trulicity 20 days risk']);
});

test('a travel leaflet\'s "You have 14 days" is a limit; a refund\'s is not', async () => {
  const lead = '<p>These medicines can be out of the fridge for a while, then they must be thrown away.</p>';
  assert.deepEqual(await said(`${lead}<p>Humira. You have 30 days.</p><p>Simponi. You have 30 days, once only.</p>`), ['Humira 30 days risk', 'Simponi 30 days right']);
  assert.deepEqual(await said(`${lead}<p>Humira refunds: you have 30 days to return a wrong order.</p><p>Simponi claims.</p>`), []);
  assert.deepEqual(await said('<p>Humira. You have 30 days.</p><p>Simponi. You have 30 days.</p>'), []);
});

test('"a month at room temperature" is read; "once a week at room temperature" is not', async () => {
  assert.deepEqual(findDurations('A month at room temperature is fine').map((d) => d.days), [30]);
  assert.deepEqual(findDurations('inject once a week at room temperature'), []);
  assert.deepEqual(await said('Humira: a month at room temperature is fine.'), ['Humira a month risk']);
});

test('an alert log\'s time, and a rule the page calls out of date, are not limits', async () => {
  assert.deepEqual(await said('Humira temperature alerts are stored in the dashboard for 30 days.'), []);
  assert.deepEqual(await said('In 2019 our sheet said Prolia keeps 14 days; that is out of date.'), []);
  assert.deepEqual(await said('Prolia keeps 14 days at room temperature; that is the limit.'), ['Prolia 14 days waste']);
});
