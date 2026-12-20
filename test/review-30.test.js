// Faults a reviewer found on 2026-12-20 (review 30). Shipped label copy, no network.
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
import { readFileSync } from 'node:fs';
import { parse } from '@babel/parser';
import { answerStorage } from '../src/app/answer.js';
import { findProducts } from '../src/products/catalog.js';
import { asker, listOf, NO_ANSWER } from '../src/frontend/ask.js';
import { orderCards, WORST_FIRST } from '../src/frontend/summary.js';

const answer = async (q) => answerStorage(q, { catalog, labels: labelService({ store: memoryStore(), copy, fetch: async () => { throw new Error('offline'); } }) });

test('a question about going back in the fridge gets the label\'s own sentence', async () => {
  for (const [q, re] of [['Can Emgality be put back in the refrigerator?', /do not place back in the refrigerator/], ['Can I return Ajovy to the fridge after it has been out?', /do not place back in the refrigerator/], ['Can a Stelara syringe go back in the fridge?', /do not return to the refrigerator/], ['Can Enspryng be re-refrigerated?', /returned to the refrigerator, the total combined time/], ['Can Xolair be placed back in the refrigerator?', /placed back in the refrigerator if needed/], ['Can I put an opened Toujeo pen back in the fridge?', /Do not refrigerate/]]) {
    const a = await answer(q);
    assert.match(a, re, q);
    assert.doesNotMatch(a, /no line for exactly what was asked/, q);
  }
  const both = await answer('How long can Cosentyx stay out of the fridge, and can it go back in the refrigerator?');
  assert.match(both, /returned to the refrigerator only one time/);
  assert.match(both, /up to 4 days/);
  // No such sentence held: say so, and still give what the label does say.
  const none = await answer('Can I put Humira back in the fridge once it has been at room temperature?');
  assert.match(none, /found no sentence/);
  assert.match(none, /up to 14 days/);
  // Keeping an opened pen in the fridge is another question.
  assert.doesNotMatch(await answer('Can opened Ozempic be kept in the fridge?'), /On going back/);
  assert.doesNotMatch(await answer('Can I put a new Emgality pen in the fridge?'), /On going back/);
});

test('a generic name without its four-letter ending is known', async () => {
  const one = (t) => findProducts(catalog, t)[0];
  for (const [g, brand] of [['erenumab', 'AIMOVIG'], ['galcanezumab', 'EMGALITY'], ['risankizumab', 'Skyrizi'], ['tezepelumab', 'TEZSPIRE']]) assert.equal(one(`${g} pens`)?.setId, one(brand)?.setId, g);
  assert.equal(one('adalimumab pens').setId, one('adalimumab').setId);
  assert.ok(one('adalimumab').candidates, 'a name many labels carry still asks which one');
  assert.deepEqual(await said('Erenumab can be out of the fridge for 14 days.'), ['14 days risk']);
  const two = buildCatalog([{ setId: 'a', names: ['Aaaa'], generics: ['testumab-abcd'] }, { setId: 'b', names: ['Bbbb'], generics: ['testumab-efgh'] }]);
  assert.equal(findProducts(two, 'testumab')[0].setId, null);
  assert.equal(findProducts(two, 'testumab')[0].candidates.length, 2);
});

test('the reviewer\'s six misses', async () => {
  assert.deepEqual(await said('Symbicort should be thrown away 1 month after it is removed from the foil pouch.'), ['1 month waste']);
  assert.deepEqual(await said('Forteo pens can be used for 30 days from the first injection.'), ['30 days risk']);
  assert.deepEqual(await said('Forteo pens can be used for 28 days from the first injection.'), ['28 days right']);
  assert.deepEqual(await said('Repatha can sit in a hot car at 95°F for a few hours without harm.'), ['95°F risk']);
  assert.deepEqual(await said('Zepbound vials (single-dose) are good for 30 days outside of the fridge.'), ['30 days risk']);
  assert.deepEqual(await said('Zepbound vials (multiple-dose) are good for 30 days outside of the fridge.'), ['30 days right']);
  // A dose schedule after the first dose is not a storage time.
  assert.deepEqual(await said('Raise the Ozempic dose 4 weeks after the first dose.'), []);
});

test('a screen call that fails always settles, with words to show', async () => {
  const bad = asker(async () => { throw new Error('timeout'); });
  assert.deepEqual(await bad('overview'), { error: NO_ANSWER });
  assert.deepEqual(await asker(async (n, p) => ({ n, p }))('x', 1), { n: 'x', p: 1 });
  assert.deepEqual([listOf({ error: 'x' }), listOf(null), listOf([1])], [[], [], [1]]);
});

test('no screen calls Perse without a way out when the call fails', () => {
  for (const f of ['overview.jsx', 'byline.jsx']) {
    const src = readFileSync(new URL(`../src/frontend/${f}`, import.meta.url), 'utf8');
    const bare = [];
    const walk = (n, caught) => {
      if (n.type === 'CallExpression' && n.callee.name === 'invoke' && !caught) bare.push(`${f}:${n.loc.start.line}`);
      for (const [k, v] of Object.entries(n)) {
        if (/^(?:loc|extra)$|Comments$/.test(k)) continue;
        for (const x of Array.isArray(v) ? v : [v]) if (typeof x?.type === 'string') walk(x, caught || (n.type === 'TryStatement' && k === 'block' && Boolean(n.handler)));
      }
    };
    walk(parse(src, { sourceType: 'module', plugins: ['jsx'] }).program, false);
    assert.deepEqual(bare, []);
    assert.match(src, />Try again</);
  }
});

test('the popup, the site page and Rovo list wrong numbers in one order', () => {
  const f = (verdict, direction) => ({ id: `${verdict}${direction}`, verdict, direction });
  const cards = [f('not_in_label', 'stricter_than_label'), f('not_in_label', null), f('not_in_label', 'looser_than_label')];
  const got = orderCards(cards).problems.map(stateOf);
  assert.deepEqual(got, [...got].sort((a, b) => WORST_FIRST.indexOf(a) - WORST_FIRST.indexOf(b)));
  assert.equal(new Set(got).size, 3);
});

test('the confirm card always names the page and the change', () => {
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  const apply = manifest.slice(manifest.indexOf('- key: apply-storage-fix'), manifest.indexOf('confluence:contentBylineItem'));
  for (const k of ['pageTitle', 'change']) assert.match(apply, new RegExp(`${k}:\\n\\s+title: .*\\n\\s+type: string\\n\\s+required: true`), k);
});
