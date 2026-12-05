// C10 (2026-12-05): Rovo drafted a patient FAQ; Perse's manual-verification
// headline for Enbrel was cut mid-word ("(at ro"). Long headlines now end at a
// clause or word, with an ellipsis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { headline } from '../src/frontend/summary.js';

const msg = 'The page does not say which form it means, and the label gives different numbers: single-dose prefilled syringe, SureClick, single-dose vial, cartridge (at room temperature): 30 days; dose tray, multiple-dose vial (at room temperature): 14 days; dose tray (at room temperature): 14 days.';

test('a long manual-verification headline is cut at a clause, never mid-word', () => {
  const h = headline({ verdict: 'needs_manual_verification', code: 'FORM_UNCLEAR', raw: '14 days', message: msg, product: { name: 'ENBREL' } });
  assert.ok(h.endsWith(' …'), h);
  assert.ok(h.length <= 222, String(h.length));
  assert.ok(msg.startsWith(h.slice(0, -2)), h);
  assert.match(h, /30 days$|30 days …$/);
});

test('a short headline is left whole', () => {
  const h = headline({ verdict: 'needs_manual_verification', code: 'FORM_UNCLEAR', raw: '14 days', message: 'The label gives no number for vial at room temperature.' });
  assert.equal(h, 'The label gives no number for vial at room temperature.');
});

// Rovo's draft: "Enbrel ... up to 14 days" with no form. The label (v218) gives
// 30 days for the single-use forms and 14 for the dose tray / multiple-dose vial.
import { readFileSync } from 'node:fs';
import { parseSpl, resolveClaim, STATUS } from '../src/resolver/index.js';
const enbrel = parseSpl(readFileSync(new URL('./fixtures/labels/etanercept-v218.xml', import.meta.url), 'utf8'));
const say = (text, days) => resolveClaim({ text, days }, enbrel);

test('Enbrel 14 days, no form: says which forms 14 is right for and what the others get', () => {
  const r = say('Enbrel can be kept at room temperature for up to 14 days.', 14);
  assert.equal(r.status, STATUS.NEEDS_MANUAL);
  assert.match(r.message, /^14 days is right only for [^;]*multiple-dose vial[^;]*; the label gives 30 days for [^.]*prefilled syringe/, r.message);
  assert.doesNotMatch(r.message.split(';')[0], /prefilled syringe|SureClick/, r.message);
  assert.match(r.message, /The page does not say which form it means\.$/);
});

test('Enbrel 30 days, no form: right only for the single-use forms', () => {
  const r = say('Enbrel can be kept at room temperature for up to 30 days.', 30);
  assert.equal(r.status, STATUS.NEEDS_MANUAL);
  assert.match(r.message, /^30 days is right only for [^;]*prefilled syringe[^;]*; the label gives 14 days for [^.]*multiple-dose vial/, r.message);
});

test('Enbrel 21 days, no form: right for no form', () => {
  const r = say('Enbrel can be kept at room temperature for up to 21 days.', 21);
  assert.match(r.message, /^21 days is not what the label gives for any form: 30 days for [^;]*; 14 days for /, r.message);
  assert.equal(r.message.match(/14 days for/g).length, 1, r.message);
});

test('the headline of the Enbrel finding is the split, whole', () => {
  const r = say('Enbrel can be kept at room temperature for up to 14 days.', 14);
  const h = headline({ verdict: 'needs_manual_verification', code: r.code, raw: '14 days', message: r.message });
  assert.match(h, /^14 days is right only for .*; the label gives 30 days for .*\.$/, h);
});

// P10 dry run (2026-12-05): a whole FAQ in one paragraph. Forms from another
// product's sentence must not reach this product's check.
const prolia = parseSpl(readFileSync(new URL('./fixtures/labels/prolia-v186.xml', import.meta.url), 'utf8'));
const at14 = (t) => t.lastIndexOf('14 days');

test("another product's form in the same paragraph does not reach Prolia", () => {
  const t = 'Patient FAQ. Opened Toujeo SoloStar pen: up to 8 weeks at room temperature. Prolia: up to 14 days at room temperature.';
  const r = resolveClaim({ text: t, days: 14, at: at14(t) }, prolia);
  assert.notEqual(r.code, 'FORM_NOT_IN_LABEL', r.message);
  assert.equal(r.status, STATUS.MISMATCH, r.message);
});

test('a form this label does not list, named in the number\'s own sentence, is still flagged', () => {
  const t = 'Prolia SoloStar pen: up to 14 days at room temperature.';
  const r = resolveClaim({ text: t, days: 14, at: at14(t) }, prolia);
  assert.equal(r.code, 'FORM_NOT_IN_LABEL', r.message);
});

test("a form two sentences back, for another product, does not reach Prolia either", () => {
  const t = 'Opened Toujeo SoloStar pen: up to 8 weeks. Keep it cool. Prolia: up to 14 days at room temperature.';
  const r = resolveClaim({ text: t, days: 14, at: at14(t) }, prolia);
  assert.equal(r.status, STATUS.MISMATCH, r.message);
});

// P10 dry run: Rovo writes "Prolia (denosumab)". Seven products are denosumab,
// so the pair was read as two products and the number went unchecked.
import { findClaims } from '../src/page/claims.js';
import { buildCatalog } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
const catalog = buildCatalog(defaultCatalog);
const productOf = (s) => findClaims({ title: 't', body: `<p>${s}</p>` }, catalog)[0]?.product?.name ?? null;

test('a generic in brackets after its brand names the brand', () => {
  assert.equal(productOf('Prolia (denosumab): once at room temperature, use within 30 days.'), 'Prolia');
  assert.equal(productOf('Enbrel (etanercept) prefilled syringes: up to 30 days at room temperature.'), 'ENBREL');
});

test('a brand in brackets after its generic names the brand', () => {
  assert.equal(productOf('denosumab (Prolia) can be kept at room temperature for 30 days.'), 'Prolia');
});

test('a generic next to a brand but not in brackets is still its own mention', () => {
  assert.equal(productOf('Prolia and other denosumab products: up to 30 days at room temperature.'), null);
  assert.equal(productOf('Prolia or Xgeva (denosumab): up to 30 days at room temperature.'), null);
});

// P10 dry run: a list like Rovo's, under a heading about the fridge. Short
// lines naming a medicine count as storage lines, as table rows do.
const claimsOf = (body, title = 'Patient FAQ') => findClaims({ title, body }, catalog);

test('short medicine lines under a storage heading are checked', () => {
  const c = claimsOf('<h2>How long can my medicine stay out of the fridge?</h2><ul><li><p><strong>Prolia</strong> (denosumab): up to 14 days.</p></li><li><p>Rystiggo vials: up to 30 days.</p></li></ul>');
  assert.deepEqual(c.map((x) => [x.raw, x.product?.name]), [['14 days', 'Prolia'], ['30 days', 'RYSTIGGO']]);
});

test('a dose line is never a storage line, under a storage title or heading', () => {
  assert.equal(claimsOf('<p>Enbrel: 50 mg once weekly for 12 weeks.</p>', 'Patient FAQ: storing your medicines').length, 0);
  assert.equal(claimsOf('<h2>Out of the fridge</h2><p>Prolia: 60 mg every 6 months.</p>').length, 0);
});

test("a line's own heading decides, not the page title", () => {
  assert.equal(claimsOf('<h2>Side effects</h2><p>Prolia: jaw pain may last 14 days.</p>', 'Patient FAQ: storing your medicines').length, 0);
});

test('a short line with no medicine is not taken this way', () => {
  const c = claimsOf('<h2>Out of the fridge</h2><ul><li><p>Prolia: up to 14 days.</p></li><li><p>Your nurse will call within 3 days.</p></li></ul>');
  assert.deepEqual(c.map((x) => x.raw), ['14 days']);
});

test('a long line under a storage heading still needs its own storage words', () => {
  const long = 'Prolia (denosumab) is a prescription medicine used to treat osteoporosis in women after menopause who are at high risk for fracture; most people notice results within 30 days of starting treatment and talk to their doctor.';
  assert.ok(long.length > 160);
  assert.equal(claimsOf(`<h2>Out of the fridge</h2><p>${long}</p>`).length, 0);
});
