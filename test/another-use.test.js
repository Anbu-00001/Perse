// Review 36, 2026-12-21: true lines called wrong, a label change that never happened, "right" beside a
// refrigerator the label forbids, and notes about time already out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { stateOf } from '../src/frontend/summary.js';
import { detectOnPage } from '../src/resolver/conditions.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const service = (store = memoryStore()) => labelService({ store, copy, fetch: async () => { throw new Error('offline'); } });
const check = async (body, title = 'Team notes') => { const store = memoryStore(); return checkPage({ pageId: 'p', title, body: body.startsWith('<') ? body : `<p>${body}</p>` }, { catalog, labels: service(store), store }); };
const said = async (body, title) => (await check(body, title)).findings.map((f) => `${f.raw} ${stateOf(f)}`).sort();
const offered = async (body, title) => (await check(body, title)).findings.filter((f) => f.direction && !f.fixBlocked).map((f) => `${f.raw} -> ${f.labelDays}`);
const row = (cells) => `<table><tbody><tr><th>Medicine</th><th>Use</th><th>Room temperature</th></tr><tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr></tbody></table>`;

test('a true line about an infusion is never called wrong or made longer', async () => {
  for (const s of [
    'Lyumjev IV infusion: 12 hours at room temperature.',
    'Lyumjev infusion solution: 12 hours at room temperature.',
    'Lyumjev IV solution keeps 12 hours at room temperature.',
    'Lyumjev IV drip: 12 hours at room temperature.',
    'Lyumjev prepared for infusion: 12 hours at room temperature.',
    'Actemra IV infusion: 24 hours at room temperature.',
    'Humulin R solution for infusion: 48 hours at room temperature.',
    row(['Lyumjev', 'IV infusion', '12 hours']),
    row(['Humulin R', 'IV infusion', '48 hours']),
  ]) {
    const { findings } = await check(s);
    assert.equal(findings.length, 1, s);
    assert.deepEqual(findings.filter((f) => f.direction), [], s);
  }
  assert.deepEqual(await said('Apidra IV infusion: 48 hours at room temperature.'), ['48 hours right']);
});

test('a shorter number the label gives for a prepared dose goes to a person when the page does not say which it means', async () => {
  const [f] = (await check('Lyumjev: 12 hours at room temperature.')).findings;
  assert.deepEqual([stateOf(f), f.direction, f.labelDays, f.code], ['hand', null, null, 'GIVEN_FOR_ANOTHER_USE']);
  assert.match(f.message, /The label also gives 12 hours, in "Diluted LYUMJEV/);
  assert.deepEqual(await said('NovoLog opened = 19 days'), ['19 days hand']);
  // A page that says which container, or that it is unopened, has said which line it means.
  assert.deepEqual(await said('Opened Humulin R vials: up to 28 days at room temperature.'), ['28 days waste']);
  assert.deepEqual(await said('Unopened Lyumjev: 12 hours at room temperature.'), ['12 hours waste']);
});

test('the infusion words are read near the number, not from a place or another sentence', () => {
  for (const s of ['the infusion centre', 'infusion nurses', 'vials for infusion visits', 'IV infusion vials']) assert.equal(detectOnPage(s).use, null, s);
  assert.equal(detectOnPage('IV infusion:').use, 'reconstituted');
  assert.equal(detectOnPage('IV infusion:', false).use, null);
  assert.equal(detectOnPage('unopened, for the IV infusion').use, 'unopened');
});

test('a heading about infusions does not make a vial line a prepared dose', async () => {
  assert.deepEqual(await said('<h2>IV infusion</h2><p>Opened Humulin R vials: up to 28 days at room temperature.</p>'), ['28 days waste']);
  assert.deepEqual(await said('Lantus is not for IV infusion. Lantus: 14 days at room temperature.'), ['14 days waste']);
  assert.deepEqual(await said(row(['Apidra', 'IV infusion', '48 hours'])), ['48 hours right']);
  assert.deepEqual(await said('<h2>IV infusion:</h2><p>Lantus: 14 days at room temperature.</p>'), ['14 days waste']);
});

test('the label did not change where the old version holds the same sentence', async () => {
  const [f] = (await check('Taltz 80 mg syringe: 4 hours at room temperature.')).findings;
  assert.notEqual(f.verdict, 'stale');
  assert.equal(f.since ?? null, null);
  const [s] = (await check('Unopened Saxenda pens can stay at room temperature for 30 days.')).findings;
  assert.doesNotMatch(s.message, /no longer gives a number/);
  // In every older version, a sentence today's label also holds is read as it is today.
  const labels = service();
  const flat = (q) => q.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const once = (lines) => new Map(lines.filter((l) => lines.filter((x) => flat(x.quote) === flat(l.quote)).length === 1).map((l) => [flat(l.quote), l]));
  let compared = 0;
  for (const e of defaultCatalog.filter((x) => /taltz|saxenda|cosentyx|enbrel|epogen/i.test(x.names[0]))) {
    const today = once((await labels.current(e.setId)).label.lines);
    for (const v of (await labels.history(e.setId)).versions.slice(1)) {
      const old = await labels.version(e.setId, v.version, v.publishedDate);
      for (const [q, l] of once(old.label?.lines ?? [])) {
        const t = today.get(q);
        if (!t || String(t.values) !== String(l.values)) continue;
        assert.deepEqual([l.condition, l.forms], [t.condition, t.forms], `${e.names[0]} v${v.version}: ${q}`);
        compared += 1;
      }
    }
  }
  assert.ok(compared > 20, String(compared));
  // A real change is still dated.
  assert.deepEqual(await offered('Rystiggo vials: up to 30 days at room temperature.'), ['30 days -> 20']);
  assert.equal((await check('Rystiggo vials: up to 30 days at room temperature.')).findings[0].since.firstWrong.version, 5);
});

test('a number is not "right" beside a refrigerator the label forbids', async () => {
  const [f] = (await check('In-use Basaglar pens: refrigerate, discard after 28 days.')).findings;
  assert.deepEqual([stateOf(f), f.code], ['hand', 'CHILL']);
  assert.match(f.message, /Do not refrigerate/);
  assert.deepEqual(await said('Opened Basaglar KwikPens are kept in the refrigerator for 28 days.'), ['28 days hand', 'kept in the refrigerator risk']);
  // Where the label allows both, or the page keeps it out, nothing changes.
  assert.deepEqual(await said('Opened Lantus vials: 28 days in the refrigerator.'), ['28 days right']);
  assert.deepEqual(await said('In-use Basaglar pens: room temperature, discard after 28 days.'), ['28 days right']);
});

test('pens that have not been used yet are unopened', async () => {
  for (const s of ['Ozempic pens that have not been used yet can stay at room temperature for 56 days.', "Ozempic pens that haven't been used yet can stay at room temperature for 56 days.", 'Ozempic pens not yet used can stay at room temperature for 56 days.']) assert.deepEqual(await said(s), ['56 days hand'], s);
  assert.equal(detectOnPage('discard it if it has not been used within 14 days').use, null);
});

test('a note that a pen was out and is still good is not the limit, unless it is past it', async () => {
  for (const s of [
    'Humira pen left out for 10 days: still OK.',
    'Trulicity pen left out for 13 days: still OK.',
    'Rystiggo vial 12 days at room temp: ok to use.',
    'Day 10 out of the fridge: Humira still fine. Day 15: throw away.',
  ]) assert.deepEqual(await said(s), [], s);
  assert.deepEqual(await offered('Humira pen left out for 20 days: still OK.'), ['20 days -> 14']);
  assert.deepEqual(await offered('Rystiggo vial 25 days at room temp: ok to use.'), ['25 days -> 20']);
  assert.deepEqual(await said('Rystiggo vial 25 days at room temp: not ok to use.'), []);
  assert.deepEqual(await said('Rystiggo vial 12 days at room temp: not ok to use.'), ['12 days waste']);
  assert.deepEqual(await offered('Rystiggo vial 12 days at room temp: not ok to use.'), []);
  assert.deepEqual(await said('Day 20 out of the fridge: Humira still fine.'), ['Day 20 risk']);
  assert.deepEqual(await offered('Day 20 out of the fridge: Humira still fine.'), []);
  // A limit with the same words stays a limit.
  assert.deepEqual(await said('Humira can be kept at room temperature for 7 days: ok to use only within that time.'), ['7 days waste']);
  assert.deepEqual(await said('Humira pens, up to 7 days at room temp: ok to use.'), ['7 days waste']);
});

test('"warm" says out of the fridge, and a rule about putting it back is not the limit', async () => {
  assert.deepEqual(await offered('If the autoinjector has been warm for less than 45 days in total, tell the patient it can still be used.', 'Repatha for patients'), ['45 days -> 30']);
  assert.deepEqual(await offered("Return Humira to the refrigerator if it hasn't been used within 7 days."), []);
  assert.deepEqual(await offered('Return Humira to the refrigerator if it has not been used within 7 days.'), []);
});

test('the "Unopened (fridge)" column does not put the opened medicine in the refrigerator', async () => {
  const chart = (heads, cells) => `<table><tbody><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr><tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr></tbody></table>`;
  assert.deepEqual(await offered(chart(['Insulin', 'Opened', 'Unopened (fridge)'], ['Toujeo', '42 days', 'Until expiry'])), ['42 days -> 56']);
  assert.deepEqual(await offered(chart(['Insulin', 'Unopened, refrigerated', 'Opened'], ['Humalog KwikPen', 'Until expiry', '14 days'])), ['14 days -> 28']);
  assert.deepEqual(await said(chart(['Insulin', 'Unopened, refrigerated', 'Opened'], ['Humalog KwikPen', 'Until expiry', '28 days'])), ['28 days right']);
  // Said in the opened column itself, the refrigerator counts.
  assert.deepEqual(await said(chart(['Insulin', 'Opened (fridge)', 'Unopened'], ['Basaglar pen', '28 days', 'Until expiry'])), ['28 days hand']);
});

test('text straight inside a quote or a box is read, and can be changed', async () => {
  const { fixedBody } = await import('../src/page/fix.js');
  for (const tag of ['blockquote', 'div']) {
    const body = `<${tag}>Humira lasts <strong>3 weeks</strong> at room temperature.</${tag}>`;
    const [f] = (await check(body)).findings;
    assert.equal(stateOf(f), 'risk', tag);
    assert.equal(fixedBody({ page: { title: 'Team notes', body }, catalog, id: f.id, days: 14 }).body, body.replace('3 weeks', '14 days'));
    assert.deepEqual(await said(`<${tag}><p>Humira lasts 3 weeks at room temperature.</p></${tag}>`), ['3 weeks risk'], 'read once');
  }
  const { pageSegments } = await import('../src/page/claims.js');
  assert.equal(pageSegments('<blockquote><p>Humira: 14 days.</p><p>Enbrel: 30 days.</p></blockquote>').length, 2);
});

test('an old number in brackets and a date on a box are not limits; a time given twice is not half changed', async () => {
  assert.deepEqual(await said('Praluent: use within 30 days once out of the refrigerator (previously 45 days).'), ['30 days right']);
  assert.deepEqual(await said('Humira (was 30 days, corrected): 14 days at room temperature.'), ['14 days right']);
  assert.deepEqual(await said('Our stock of Repatha expires in 45 days. Repatha may be stored at room temperature for 30 days.'), ['30 days right']);
  assert.deepEqual(await said('Opened Lantus vials expire in 45 days.'), ['45 days risk']);
  const wrong = (await check('Trulicity: room temp ok, 2 weeks (21 days) total.')).findings.find((f) => f.direction);
  assert.match(wrong.fixBlocked, /gives a time twice here \("2 weeks \(21 days"\)/);
});

test('a bare number under a medicine under "Storage" is checked; one beside a storage line is named', async () => {
  const under = (top, text) => `<h1>${top}</h1><h2>Aimovig</h2><p>${text}</p>`;
  assert.deepEqual(await offered(under('Storage', '14 days')), ['14 days -> 7']);
  assert.deepEqual(await said(under('Storage limits', 'Up to 7 days.')), ['7 days right']);
  assert.deepEqual(await said(under('Dosing', '14 days')), []);
  assert.deepEqual(await said(under('Storage', 'Autoinjector, given as one injection in 14 days')), []);
  const unread = async (body) => (await check(body)).unread.map((u) => `${u.product} ${u.raw}`);
  assert.deepEqual(await unread('<h2>Emgality</h2><p>Room temperature: yes</p><p>How long: 30 days</p>'), ['Emgality 30 days']);
  assert.deepEqual(await unread('<h1>Where we store pens</h1><h2>Emgality</h2><p>How long: 30 days</p>'), ['Emgality 30 days']);
  assert.deepEqual(await unread('<h2>Emgality</h2><p>One pen a month</p><p>How long: 30 days</p>'), []);
});

test('cases with an arrow, and how long an ice pack lasts, set no limit', async () => {
  assert.deepEqual(await said('If a caller left Humira at 25 °C for 16 days → discard. 13 days → OK.'), []);
  assert.deepEqual(await said('If a caller left Humira at 25 °C for 12 days → discard. 18 days → OK.'), ['12 days waste', '18 days risk']);
  assert.deepEqual(await said('Humira RT: 20 days → OK.'), ['20 days risk']);
  assert.deepEqual(await said('Humira at room temperature: 10 days → OK.'), ['10 days waste']);
  assert.deepEqual(await said('We send Humira with ice packs good for 72 hours.'), []);
});
