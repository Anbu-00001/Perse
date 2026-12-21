// A number is called wrong only when its own sentence says how long the medicine keeps (review 34 asked for
// this question in place of a longer list of verbs). From our own fresh lines, 2026-12-21.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { statesKeeping } from '../src/page/elapsed.js';
import { pageConditionOf } from '../src/resolver/resolve.js';
import { findClaims } from '../src/page/claims.js';
import { stateOf } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const check = async (body) => { const store = memoryStore(); const labels = labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }); return checkPage({ pageId: 'p', title: 'Team notes', body: `<p>${body}</p>` }, { catalog, labels, store }); };
const said = async (body) => (await check(body)).findings.map((f) => `${f.raw} ${stateOf(f)}`).sort();
const offered = async (body) => (await check(body)).findings.filter((f) => f.direction && !f.fixBlocked).map((f) => `${f.raw} -> ${f.labelDays}`);

test('a number about a photo, a parcel or a new starter is left to a person, with no change offered', async () => {
  for (const x of [
    'A photo of the Emgality carton must reach us within 5 days of the temperature excursion.',
    'The Cosentyx carton photo must arrive within 3 days of the fridge failure.',
    'A second Aimovig pen ships within 2 days of a room temperature report.',
  ]) {
    const { findings } = await check(x);
    assert.deepEqual(findings.map((f) => [f.code, stateOf(f), f.direction]), [['NOT_SAID_TO_KEEP', 'hand', null]], x);
    const asked = `<h2>How long can it be out of the fridge?</h2><p>${x}</p>`;
    assert.deepEqual(await offered(asked.replace(/^<h2>/, '</p><h2>').replace(/<\/p>$/, '')), [], asked);
    assert.match(findings[0].message, /does not say that \w+ keeps for \d days/);
  }
});

test('an amount, a person without a fridge, a pen\'s age, a dose rate and old e-mails set no limit', async () => {
  for (const x of [
    'Tresiba emergency supply: keep 14 days of insulin in the fridge at home.',
    'Repatha: 60 days of stock at room temperature shelves is too much; the store manager reorders.',
    'Patients should have 7 days of Trulicity in the refrigerator at home before a holiday.',
    'Praluent: patients left without a fridge for 3 days after the storm can call us.',
    'Ozempic pens expire 36 months after they are made.',
    'A 3 mL Tresiba pen lasts 15 days at 20 units a day.',
    'We keep Humira excursion emails for 90 days.',
    'Keep the Repatha receipt for 30 days in case a pen left the fridge.',
    'Humira left out for 15 days should be thrown out.',
  ]) assert.deepEqual(await said(x), [], x);
});

test('the short ways of saying it still count', async () => {
  for (const [x, want] of [
    ['Humira pen: 30 days', true], ['Humira pens (30 days), Enbrel (14 days)', true], ['Humira is 30 days as well.', true],
    ['Humira: hard stop at day 30.', true], ['Humira pens r/t 30 days.', true], ['Humira doesn\'t need the fridge for the first 30 days.', true],
    ['Humira 30 days unrefrigerated', true], ['The Humira parcel reached us 30 days later.', false], ['Room temperature, Humira: about 30 days', true],
  ]) { const raw = /\bday 30\b|30 days/.exec(x)[0]; assert.equal(statesKeeping(x, x.indexOf(raw), raw), want, x); }
  assert.deepEqual(await offered('You have a month to use a Humira pen once it leaves the fridge.'), ['a month -> 14']);
  assert.deepEqual(await said('You have a month to use a Repatha pen once it leaves the fridge.'), ['a month right']);
  assert.deepEqual(await offered('Use the pen within 30 days of Humira leaving the fridge.'), ['30 days -> 14']);
  assert.deepEqual(await said('Trulicity can be refrozen if it thaws.'), ['can be refrozen risk']);
  assert.deepEqual(await said('Trulicity cannot be refrozen.'), []);
  assert.deepEqual(await said('Humira left out for 20 days should be thrown out.'), ['20 days risk']);
});

test('days before a pen goes back in the fridge are days out of it', async () => {
  // Each right sentence was called wrong, and one click made it "after being out for 1 day" (Cosentyx).
  for (const x of ['A Cosentyx pen may be returned to the fridge after being out for 4 days.', 'Put the Cosentyx pen back in the fridge within 4 days.']) {
    assert.deepEqual(await offered(x), [], x);
    assert.ok((await said(x)).includes('4 days right'), x);
  }
  assert.deepEqual(await offered('A Cosentyx pen may be returned to the fridge after being out for 10 days.'), ['10 days -> 4']);
  assert.deepEqual(await said('Once back in the fridge, use Cosentyx within 1 day.'), ['1 day right']);
  // Days after it goes back, or days spent there, still run in the fridge.
  assert.equal(pageConditionOf('Once returned to the fridge, use the pen within 1 day', 45).temp, 'fridge');
  assert.equal(pageConditionOf('Return the pen to the refrigerator one time only for a maximum of 60 days', 65).temp, 'fridge');
  assert.equal(pageConditionOf('Return the pen to the refrigerator within 35 days', 44).temp, 'rt');
});

test('almost no statement of the unseen sets lacks these words', async () => {
  const { readFileSync } = await import('node:fs');
  let all = 0, without = 0;
  for (const f of ['pages-2026-12-17/set-1', 'pages-2026-12-17/set-2', 'pages-2026-12-20/set-3']) {
    for (const l of readFileSync(new URL(`../results/outside-${f}.jsonl`, import.meta.url), 'utf8').trim().split('\n')) {
      const r = JSON.parse(l);
      for (const c of findClaims({ title: r.title, body: r.html }, catalog)) {
        if (/ \| /.test(c.text)) continue;
        all += 1; if (!statesKeeping(c.text, c.at, c.raw)) without += 1;
      }
    }
  }
  assert.ok(all > 200 && without <= 5, `${without} of ${all}`);
});

test('a sentence asked about twice gets the same medicines, in a list of its own', () => {
  const first = findProducts(catalog, 'Humira and Enbrel pens');
  assert.deepEqual(first.map((p) => p.name.toLowerCase()), ['humira', 'enbrel']);
  first.pop();
  assert.equal(findProducts(catalog, 'Humira and Enbrel pens').length, 2);
  assert.deepEqual(findProducts(buildCatalog([]), 'Humira and Enbrel pens'), []);
});
