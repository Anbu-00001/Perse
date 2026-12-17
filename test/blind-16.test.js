// Blind judge 16 (2026-12-17): another medicine's number read as the known one's
// and "fixed"; a fix offered on "two weeks" and then refused; returns and savings
// cards called wrong; a list under "Room temperature limits:" passed over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { checkText } from '../src/app/rovo.js';
import { labelService } from '../src/app/labels.js';
import { otherMedicines } from '../src/page/others.js';
import { replacement } from '../src/page/number.js';
import { stateOf, summaryLine, unnamedLine, splitUnnamed, seenNote } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')));
const deps = () => { const m = new Map(); const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; return { catalog, store, labels: labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }) }; };
const page = (body, title = '') => checkPage({ pageId: 'p', title, body }, deps());
const p = (s) => `<p>${s}</p>`;
/** "28 days Insulin" for a medicine Perse does not hold, "14 days Humira right" for one it does. */
const seen = async (body, title) => (await page(body, title)).findings.map((f) => `${f.raw} ${f.product ? `${f.product.name} ${stateOf(f)}` : f.other ?? '?'}`).sort();

test('a number in a line about a medicine Perse does not hold is not read as the known one\'s', async () => {
  const taltz = 'Taltz can be kept at room temperature for up to 5 days.';
  assert.deepEqual(await seen(p('Humira pens can stay out of the fridge for 14 days. Insulin pens can stay out of the fridge for 28 days.')), ['14 days Humira right', '28 days Insulin']);
  for (const title of ['Cold chain quick answers', 'Taltz quick answers']) {
    for (const [body, other] of [
      [p(taltz) + p('Copaxone can be kept at room temperature for up to 30 days.'), '30 days Copaxone'],
      [p(`${taltz} Copaxone can be kept at room temperature for up to 30 days.`), '30 days Copaxone'],
      [`<h2>Taltz</h2>${p('Can be kept at room temperature for up to 5 days.')}<h2>Copaxone</h2>${p('Can be kept at room temperature for up to 30 days.')}`, '30 days Copaxone'],
      [`<h2>Taltz</h2>${p(taltz)}<h2>Copaxone</h2><h3>Storage</h3>${p('Can be kept at room temperature for up to 30 days.')}`, '30 days Copaxone'],
      [p(taltz) + p('Copaxone is different.') + p('It can be kept at room temperature for up to 30 days.'), '30 days Copaxone'],
      [p(taltz) + p('Keep glatiramer syringes at room temperature for up to 30 days.'), '30 days glatiramer'],
      [p(taltz) + p('Gardasil 9 can be kept at room temperature for up to 3 days.'), '3 days Gardasil'],
      [p(taltz) + p('Zyntax pens can be kept at room temperature for up to 30 days.'), '30 days Zyntax'],
      [p(taltz) + p('The gel packs can be kept at room temperature for 90 days.'), '90 days gel packs'],
    ]) {
      if (title.startsWith('Taltz') && body.includes('It can be kept')) continue; // a title that names the medicine decides
      assert.deepEqual((await seen(body, title)).filter((x) => !x.includes('TALTZ')), [other], `${title}: ${body}`);
    }
  }
  assert.deepEqual(await seen(p('Taltz keeps for 5 days at room temperature, and 30 days for Copaxone.')), ['30 days Copaxone', '5 days TALTZ right']);
  assert.deepEqual(await seen(`<h2>Ozempic</h2>${p('Keep the pen at room temperature for up to 56 days after first use.')}<h2>Amoxicillin liquid</h2>${p('Keep in the fridge and throw away after 14 days.')}`), ['14 days Amoxicillin', '56 days Ozempic right']);
});

test('the known medicine keeps its numbers when another is only mentioned, and under its own headings', async () => {
  assert.deepEqual(await seen(p('Taltz, unlike Copaxone, can be kept at room temperature for up to 5 days.')), ['5 days TALTZ right']);
  assert.deepEqual(await seen(p('SEROSTIM 4 mg vial mixed with bacteriostatic water may be refrigerated for up to 14 days.')), ['14 days Serostim right']);
  assert.deepEqual(await seen(`<h2>Taltz</h2><h3>Storage</h3>${p('Can be kept at room temperature for up to 5 days.')}<h2>Emgality</h2><h3>Storage</h3>${p('Can be kept at room temperature for up to 7 days.')}`), ['5 days TALTZ right', '7 days EMGALITY right']);
  assert.deepEqual(otherMedicines('Unopened pens, SoloStar pens, Wegovy tablets and KwikPen cartridges', catalog), []);
  assert.deepEqual(otherMedicines('Keep tablets apart', catalog, { setId: 'x' }).map((o) => o.name), ['tablets']);
});

test('a page about a medicine Perse does not hold says so, not "no storage numbers"', async () => {
  const rec = await page(p('Shingrix can be kept at room temperature for up to 30 days after it leaves the fridge.'));
  assert.equal(summaryLine(rec), '1 number about a medicine Perse does not hold (Shingrix).');
  assert.equal(unnamedLine(1, splitUnnamed(rec.findings).unnamed), '1 number about a medicine Perse does not hold (Shingrix), so Perse did not check it.');
  assert.match(rec.findings[0].message, /^This line is about Shingrix, which is not one of the medicines Perse holds/);
  assert.match((await page(p('Once opened, keep your insulin at room temperature and use it within 28 days.'))).findings[0].message, /about "insulin", and Perse cannot tell which medicine/);
  assert.match(await checkText('Copaxone can be left out for 30 days.', deps()), /no medicine it holds in this text \(it is about Copaxone\)/);
});

test('the label\'s number takes the page\'s shape, or is not offered', async () => {
  for (const [raw, days, to] of [['14 days', 30, '30 days'], ['14-day', 30, '30-day'], ['two weeks', 30, '30 days'], ['2 weeks', 30, '30 days'], ['two-week', 30, '30-day'], ['24 hours', 7, '7 days'], ['a month', 20, '20 days'], ['day 42', 28, 'day 28'], ['14', 7, '7'], ['7 days', 1, '1 day'], ['two weeks', 1, '1 day'],
    ['10 to 14 days', 30, null], ['16 more days', 30, null], ['four more weeks', 30, null], ['two weeks', 0.5, null]]) assert.equal(replacement(raw, days), to, raw);
  const block = async (s) => (await page(p(s))).findings.find((f) => f.direction)?.fixBlocked ?? null;
  for (const s of ['two weeks', '2 weeks', '14&nbsp;days', 'fourteen days']) assert.equal(await block(`Enbrel SureClick pens can stay at room temperature for up to ${s}.`), null, s);
  assert.match(await block('Enbrel SureClick pens can stay at room temperature for up to <strong>14</strong> days.'), /split by formatting/);
  assert.match(await block('Enbrel SureClick pens can stay at room temperature for up to 14 days (2 weeks).'), /twice/);
  assert.match(await block('Enbrel SureClick pens can stay at room temperature for 10 to 14 days.'), /cannot rewrite "10 to 14 days"/);
});

test('returns, savings cards, paperwork, diaries and dosing are not storage limits', async () => {
  for (const s of ['Unopened Wegovy pens can be returned within 14 days of delivery.', 'Your Trulicity savings card expires 24 months after you activate it.', 'Prolia patients: book the next injection 6 months after the last one and keep the appointment card.', 'Keep a headache diary for the first 3 months while you use Emgality.', 'Start using Forteo within 30 days of your approval letter.',
    'Let us know within 2 days if your Taltz was left out of the fridge by the courier.', 'You can keep a 3-month supply of Taltz in the refrigerator.', 'We can send up to 90 days of Trulicity at a time; refrigerate it as soon as it arrives.', 'Keep Dupixent in the fridge and inject it every 2 weeks.', 'Prior authorization for Stelara expires after 6 months. Start the renewal 30 days before that.']) assert.deepEqual(await seen(p(s)), [], s);
  assert.deepEqual(await seen(p('After delivery, keep Taltz at room temperature for up to 5 days.')), ['5 days TALTZ right']);
  assert.deepEqual(await seen(p('Replace your Forteo pen every 30 days after the first injection.')), ['30 days Forteo risk']);
  assert.deepEqual(await seen(p('Prolia at room temperature: previously 14 days, now 30 days.')), ['30 days Prolia right']);
});

test('a lead-in line is read as a heading; a line that was checked is not "not checked"', async () => {
  const list = '<ul><li>Taltz: 14 days</li><li>Humira: 30 days</li><li>Copaxone: 30 days</li></ul>';
  const rec = await page(p('Room temperature limits:') + list);
  assert.deepEqual(rec.findings.map((f) => f.product?.name ?? f.other).sort(), ['Copaxone', 'Humira', 'TALTZ']);
  assert.equal(seenNote(rec.unread), '');
  assert.deepEqual(await seen(`<h2>Prolia</h2>${p('At room temperature:')}<ul><li>up to 14 days</li></ul>`), ['14 days Prolia waste']);
  assert.deepEqual((await page(`<h2>How long out of the fridge?</h2>${list}`)).unread, []);
});

test('everyday wordings the judge tried', async () => {
  for (const [s, out] of [
    ['A Saxenda pen lasts two months once you have given the first injection.', ['two months Saxenda risk']],
    ['Taltz can stay out of the fridge for 5 days but Emgality can stay out for 14.', ['14 EMGALITY risk', '5 days TALTZ right']],
    ['Kesimpta Sensoready pens can be kept at room temperature for up to 30 days.', ['30 days KESIMPTA risk']],
    ['Plegridy pens can be kept at room temperature for up to 30 days.', ['30 days Plegridy right']],
    ['Rebif prefilled syringes can be kept at room temperature for up to 60 days.', ['60 days Rebif risk']],
    ['After first use, Ozempic is good for 56 days at room temperature.', ['56 days Ozempic right']],
    ['If your Taltz autoinjector froze in the cool box, let it thaw and inject as usual.', ['autoinjector froze']],
    ['Between doses, put your Lantus SoloStar pen back in the refrigerator.', ['put']],
  ]) {
    const got = await seen(p(s));
    if (/froze|put/.test(out[0])) assert.match(got.join(), /Taltz risk|Lantus Solostar risk/i, s); else assert.deepEqual(got, out, s);
  }
  assert.deepEqual(await seen(`<h2>Basaglar KwikPen</h2>${p('In use: discard on day 42.')}`), ['day 42 BASAGLAR KwikPen risk']);
});

test('a brand sentence lent one form goes back to every form only while a form has no warm time of its own', async () => {
  const { unlendForms } = await import('../src/resolver/spl.js');
  const label = (kinds) => ({ inventory: kinds.map((kind) => ({ kind })), lines: [{ source: 'sentence', values: [7], forms: [{ kind: 'syringe' }], condition: { temp: 'rt', use: null }, quote: 'KESIMPTA may be stored at room temperature for 7 days.' }] });
  assert.deepEqual(unlendForms(label(['syringe', 'pen'])).lines[0].forms, []);
  const covered = label(['syringe']);
  assert.equal(unlendForms(covered), covered, 'the label covers its only form already');
});
