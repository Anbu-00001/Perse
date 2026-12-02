// Perse answers a plain storage question from the label (post-mortem judge,
// 2026-12-02, fix F2): the label's sentences word for word, a number only
// where Perse's own check of that line agrees, never from memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSpl } from '../src/resolver/index.js';
import { labelService } from '../src/app/labels.js';
import { buildCatalog } from '../src/products/catalog.js';
import { answerStorage, linesFor } from '../src/app/answer.js';

const fx = (f) => readFileSync(new URL(`./fixtures/labels/${f}`, import.meta.url), 'utf8');
const XML = { apidra: fx('apidra-v28.xml'), enbrel: fx('etanercept-v218.xml') };
const L = { apidra: parseSpl(XML.apidra), enbrel: parseSpl(XML.enbrel) };
const which = (u) => Object.keys(L).find((k) => u.includes(L[k].setId));
const fetch = async (u) => {
  const k = which(u);
  return u.includes('history.json')
    ? { ok: true, status: 200, json: async () => ({ data: { history: [{ spl_version: L[k].version, published_date: 'Mar 3, 2026' }] }, metadata: { total_pages: 1 } }) }
    : { ok: true, status: 200, text: async () => XML[k] };
};
const store = () => { const m = new Map(); return { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); }, list: async () => [] }; };
const catalog = buildCatalog([{ key: 'apidra', setId: L.apidra.setId, names: ['Apidra'] }, { key: 'enbrel', setId: L.enbrel.setId, names: ['Enbrel'] }]);
const ask = (q, o = {}) => answerStorage(q, { catalog, labels: labelService({ store: store(), fetch }), at: '2026-12-02T00:00:00Z', ...o });

test('an opened Apidra pen out of the fridge: 28 days, the label row quoted, with the version', async () => {
  const a = await ask('How long can an opened Apidra SoloStar pen stay out of the fridge?');
  assert.match(a, /label version 28, Mar 3, 2026/);
  assert.match(a, /SoloStar, in use, at room temperature: up to 28 days\. The label says: "3 mL single-patient-use APIDRA SoloStar prefilled pen/);
  assert.doesNotMatch(a, /vial/, 'only the form asked about');
});

test('Enbrel syringes at room temperature: one item, 30 days, both label sentences quoted', async () => {
  const a = await ask('How long can Enbrel prefilled syringes stay at room temperature?');
  assert.equal((a.match(/^- /gm) ?? []).length, 1);
  assert.match(a, /up to 30 days\. The label says: "For convenience, storage of individual single-dose prefilled syringes/);
  assert.match(a, /" and "If not used within 30 days at room temperature/);
});

test('no medicine named: Perse asks for it instead of answering', async () => {
  assert.match(await ask('How long does an opened insulin pen last?'), /could not tell which medicine/);
  assert.match(await ask(''), /Ask about one medicine/);
});

test('a generic name on several labels: Perse asks for the brand', async () => {
  const cat = buildCatalog([{ key: 'a', setId: 'A', names: ['Brand A'], generics: ['insulin lispro'] }, { key: 'b', setId: 'B', names: ['Brand B'], generics: ['insulin lispro'] }]);
  assert.match(await answerStorage('How long does opened insulin lispro last?', { catalog: cat, labels: {}, at: '2026-12-02T00:00:00Z' }), /generic name on 2 labels.*Brand A, Brand B.*brand name/);
});

test('a line Perse\'s own check does not confirm is quoted without a number', async () => {
  const label = { version: 7, effectiveDate: '2026-01-01', lines: [{ quote: 'Opened pens may be kept at room temperature for 28 days.', values: [28], forms: [], condition: { use: 'in_use', temp: 'rt' } }] };
  const labels = { current: async () => ({ label, publishedDate: null }), verdict: async () => ({ verdict: 'needs_manual_verification', message: '' }) };
  const a = await answerStorage('How long can opened Enbrel stay at room temperature?', { catalog, labels, at: '2026-12-02T00:00:00Z' });
  assert.match(a, /The label says: "Opened pens may be kept/);
  assert.doesNotMatch(a, /up to 28 days/);
});

test('DailyMed down and no copy: no number from memory', async () => {
  const labels = { current: async () => { throw new Error('503'); } };
  const a = await answerStorage('How long can Enbrel stay at room temperature?', { catalog, labels, at: '2026-12-02T00:00:00Z' });
  assert.match(a, /could not be read from DailyMed just now \(503\).*does not answer storage questions from memory/);
  assert.doesNotMatch(a, /\d+ days/);
});

test('the lines a question narrows to: form and condition, else every storage line', () => {
  const l = (quote, kind, use, temp) => ({ quote, values: [1], forms: kind ? [{ kind }] : [], condition: { use, temp } });
  const label = { lines: [l('pen open', 'pen', 'in_use', 'rt'), l('vial open', 'vial', 'in_use', 'rt'), l('pen shut', 'pen', 'unopened', 'fridge'), l('pump', null, 'reconstituted', null)] };
  assert.deepEqual(linesFor('opened pen at room temperature', label).lines.map((x) => x.quote), ['pen open']);
  assert.deepEqual(linesFor('unopened pen in the fridge', label).lines.map((x) => x.quote), ['pen shut']);
  const all = linesFor('cartridge in the freezer', label);
  assert.equal(all.narrowed, false);
  assert.ok(!all.lines.some((x) => x.quote === 'pump'), 'pump and shipping lines only when asked');
});
