// Page sentences below are written for the tests. The labels are real FDA
// labels from DailyMed (test/fixtures/labels).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSpl, resolveClaim, STATUS, findForms, findDurations } from '../src/resolver/index.js';

const load = (f) => parseSpl(readFileSync(new URL(`./fixtures/labels/${f}`, import.meta.url), 'utf8'));
const enbrel = load('etanercept-v218.xml');
const mix = load('humalog-mix-v54.xml');
const humulinR = load('humulin-r-v35.xml');
const prolia = load('prolia-v186.xml');

const resolve = (label, text, days) => resolveClaim({ text, days }, label);

test('label metadata is read', () => {
  assert.equal(enbrel.version, 218);
  assert.equal(mix.version, 54);
  assert.match(enbrel.setId, /^[0-9a-f-]{36}$/);
});

test('warm-up minutes and dosing schedules never become storage lines', () => {
  for (const l of [...enbrel.lines, ...prolia.lines]) {
    assert.ok(!/minutes/i.test(l.quote), l.quote);
    assert.ok(!/every 6 months|once weekly/i.test(l.quote), l.quote);
  }
});

test('a diluent syringe inside the dose tray is not a product form', () => {
  const tray = enbrel.lines.find((l) => /dose tray containing/.test(l.quote));
  assert.ok(tray);
  assert.ok(!tray.forms.some((f) => f.kind === 'syringe'));
});

test('Enbrel prefilled syringe, 14 days: wrong for this form, right for the dose tray', () => {
  const r = resolve(enbrel, 'Enbrel single-dose prefilled syringe: may be kept at room temperature for up to 14 days.', 14);
  assert.equal(r.status, STATUS.MISMATCH);
  assert.equal(r.code, 'RIGHT_FOR_ANOTHER_LINE');
  assert.equal(r.forms[0].value, 30);
  assert.match(r.otherLine.quote, /dose tray/);
});

test('Enbrel SureClick and syringe, 30 days at room temperature: current', () => {
  const r = resolve(enbrel, 'Enbrel SureClick autoinjector; single-use prefilled syringe | room temperature up to 30 days', 30);
  assert.equal(r.status, STATUS.CURRENT);
});

test('Enbrel "vial" with no dose type: needs manual verification (30 vs 14)', () => {
  const r = resolve(enbrel, 'Enbrel vials can be stored at room temperature for 30 days.', 30);
  assert.equal(r.status, STATUS.NEEDS_MANUAL);
  assert.equal(r.code, 'CONDITION_UNCLEAR');
  assert.match(r.message, /30 days/);
  assert.match(r.message, /14 days/);
});

test('Enbrel with no form named: needs manual verification', () => {
  const r = resolve(enbrel, 'Enbrel: stable at room temperature for 30 days.', 30);
  assert.equal(r.status, STATUS.NEEDS_MANUAL);
  assert.equal(r.code, 'FORM_UNCLEAR');
});

test('Enbrel multiple-dose vial, 14 days at room temperature: current (dose tray line)', () => {
  const r = resolve(enbrel, 'Enbrel multiple-dose vial: room temperature, 14 days.', 14);
  assert.equal(r.status, STATUS.CURRENT);
});

test('a reconstituted limit is only used when the page says reconstituted', () => {
  const r = resolve(enbrel, 'Enbrel reconstituted solution: refrigerate and use within 14 days.', 14);
  assert.equal(r.status, STATUS.CURRENT);
  const lines = r.forms.flatMap((f) => f.lines);
  assert.ok(lines.every((l) => l.condition.use === 'reconstituted'));
});

test('Humalog Mix75/25 KwikPen, 28 days: wrong (label says 10), right for the vial', () => {
  const r = resolve(mix, 'Humalog Mix75/25 KwikPen | In use (opened) | room temperature 28 days', 28);
  assert.equal(r.status, STATUS.MISMATCH);
  assert.equal(r.forms[0].value, 10);
  assert.equal(r.code, 'RIGHT_FOR_ANOTHER_LINE');
});

test('Humalog Mix75/25 "pen" means the KwikPen, the only pen on the label', () => {
  const r = resolve(mix, 'Humalog Mix75/25 pen: after first use keep at room temperature for 10 days.', 10);
  assert.equal(r.status, STATUS.CURRENT);
});

test('Humalog Mix75/25 vial and pen given one number: mismatch for the pen only', () => {
  const r = resolve(mix, 'Humalog Mix75/25 vial or KwikPen: opened, room temperature up to 28 days', 28);
  assert.equal(r.status, STATUS.MISMATCH);
  const byForm = Object.fromEntries(r.forms.map((f) => [f.form, f.status]));
  assert.equal(byForm.vial, STATUS.CURRENT);
  assert.equal(byForm.KwikPen, STATUS.MISMATCH);
});

test('a device the label does not list: needs manual verification', () => {
  const r = resolve(mix, 'Humalog Mix75/25 FlexPen: 10 days at room temperature.', 10);
  assert.equal(r.status, STATUS.NEEDS_MANUAL);
  assert.equal(r.code, 'FORM_NOT_IN_LABEL');
});

test('Humulin R vial, opened and refrigerated, 31 days: current (two-row table header)', () => {
  const r = resolve(humulinR, 'Humulin R 10 mL vial | In-use (opened) | refrigerated | 31 days', 31);
  assert.equal(r.status, STATUS.CURRENT);
});

test('Prolia out of the refrigerator: 30 days current, 14 days differs', () => {
  assert.equal(resolve(prolia, 'Prolia: once removed from the refrigerator, use within 30 days.', 30).status, STATUS.CURRENT);
  const old = resolve(prolia, 'Prolia: once removed from the refrigerator, use within 14 days.', 14);
  assert.equal(old.status, STATUS.MISMATCH);
  assert.equal(old.code, 'DIFFERS_FROM_LABEL');
});

test('every answer quotes label text that exists in the label', () => {
  const claims = [
    [enbrel, 'Enbrel prefilled syringe at room temperature 14 days', 14],
    [mix, 'Humalog Mix75/25 KwikPen opened 10 days room temperature', 10],
  ];
  for (const [label, text, days] of claims) {
    const r = resolve(label, text, days);
    for (const f of r.forms) for (const l of f.lines) assert.ok(label.lines.some((x) => x.quote === l.quote));
  }
});

test('form and duration finders', () => {
  assert.deepEqual(findForms('3 mL single-patient-use KwikPenb prefilled pen').map((f) => f.device), ['KwikPen']);
  // "Single-patient-use" is not "single-dose": a KwikPen holds several doses (judge round 6, Mounjaro).
  assert.equal(findForms('single-patient-use KwikPen')[0].dose, 'multiple');
  assert.equal(findForms('single-dose pen')[0].dose, 'single');
  assert.equal(findForms('multi-use vials')[0].dose, 'multiple');
  assert.equal(findForms('NovoLog PenFill cartridges')[0].kind, 'cartridge');
  assert.equal(findForms('Do not open the pen').length, 1);
  assert.equal(findDurations('28 daysRefrigerated').length, 1);
  assert.equal(findDurations('6 weeks')[0].days, 42);
  assert.equal(findDurations('leave for 30 minutes').length, 0);
});

const admelog = load('admelog-v11.xml');

test('a page about one mix is never checked against another mix\'s label', () => {
  const r = resolve(mix, 'Humalog Mix 50/50 vial | opened | room temperature 28 days', 28);
  assert.equal(r.status, STATUS.NEEDS_MANUAL);
  assert.equal(r.code, 'PRODUCT_VARIANT_NOT_IN_LABEL');
});

test('the form next to the number wins over other forms in the same row', () => {
  const r = resolve(mix, 'Humalog Mix75/25, KwikPen | Vial: opened, room temperature 28 days', 28);
  assert.equal(r.status, STATUS.CURRENT);
  const r2 = resolve(mix, 'Humalog Mix75/25: vial 28 days; KwikPen 10 days (opened, room temperature)', 10);
  assert.equal(r2.status, STATUS.CURRENT);
});

test('pump reservoir limits are not storage limits', () => {
  assert.ok(admelog.lines.some((l) => /reservoir/.test(l.quote) && l.condition.use === 'reconstituted'));
  const r = resolve(admelog, 'Admelog | once opened: 28 days at room temperature', 28);
  assert.equal(r.status, STATUS.CURRENT);
});

const apidra = load('apidra-v28.xml');

test('a table cell note with its own number becomes its own line (pump 48 hours)', () => {
  const cellLines = apidra.lines.filter((l) => l.source === 'table' && /in-use time/.test(l.quote));
  assert.ok(cellLines.length >= 1);
  assert.ok(apidra.lines.some((l) => l.source === 'table' && l.values.includes(2) && l.condition.use === 'reconstituted'));
  const r = resolve(apidra, 'Apidra 10 mL vial | in use (opened), room temperature | 28 days', 28);
  assert.equal(r.status, STATUS.CURRENT);
});

test('strengths are compared too: a U-500 page is not checked against a U-100 label', () => {
  const r = resolve(humulinR, 'Humulin R U-500 vial | opened | 31 days at room temperature', 31);
  assert.equal(r.status, STATUS.NEEDS_MANUAL);
  assert.equal(r.code, 'PRODUCT_VARIANT_NOT_IN_LABEL');
});

test('the cell before the number names the form when the number\'s own cell does not', () => {
  const r = resolve(mix, 'Humalog Mix75/25 KwikPen | In-use: room temperature for up to 10 days. Do not refrigerate vials.', 10);
  assert.equal(r.status, STATUS.CURRENT);
});

test('within one sentence, the form in the number\'s own clause wins', () => {
  const r = resolve(mix, 'Humalog Mix75/25: vial 28 days, KwikPen 10 days (opened, room temperature)', 10);
  assert.equal(r.status, STATUS.CURRENT);
});

test('shipping limits only fit a page about shipping', async () => {
  const { detectCondition, conditionFits } = await import('../src/resolver/conditions.js');
  const ship = detectCondition('During shipment to the patient, the bottle may be kept up to 40°C for 8 days.');
  assert.equal(ship.use, 'shipping');
  assert.equal(conditionFits({ use: 'in_use', temp: 'rt' }, ship), false);
  assert.equal(conditionFits({ use: null, temp: null }, ship), false);
  assert.equal(conditionFits(detectCondition('in transit: 8 days'), ship), true);
});

test('a repackaged label with storage only in Patient Information is still read, and tagged PPI', () => {
  const lev = parseSpl(readFileSync(new URL('./fixtures/labels/levemir-asm-v24.xml', import.meta.url), 'utf8'));
  assert.ok(lev.lines.length > 0 && lev.lines.every((l) => l.section === 'PPI'));
  const r = resolveClaim({ text: 'Levemir insulin pen: Store at room temperature. Throw away 42 days after first use.', days: 42 }, lev);
  assert.equal(r.status, STATUS.CURRENT);
  // a label with prescriber storage lines never mixes in Patient Information lines
  const enb = parseSpl(readFileSync(new URL('./fixtures/labels/etanercept-v218.xml', import.meta.url), 'utf8'));
  assert.ok(enb.lines.length > 0 && enb.lines.every((l) => l.section !== 'PPI'));
});

test('"Prior to use refrigerate. May be kept at room temperature for up to 30 days": the days are not "unopened"', () => {
  const by = parseSpl(readFileSync(new URL('./fixtures/labels/byetta-current.xml', import.meta.url), 'utf8'));
  const r = resolveClaim({ text: 'Byetta | Prior to use refrigerate. May be kept at room temperature for up to 30 days', days: 30 }, by);
  assert.equal(r.status, STATUS.CURRENT);
  // the same words without the temperature contrast still read as unopened
  const u = resolveClaim({ text: 'Byetta | Prior to use: may be kept for up to 30 days', days: 30 }, by);
  assert.notEqual(u.status, STATUS.CURRENT);
});

// "Discard if not used within the 14-day period" names no temperature; it
// belongs to the room-temperature sentence before it, not to the fridge.
test('a follow-on sentence takes the temperature of the sentence it refers to', () => {
  const humira = load('humira-v2152.xml');
  const period = humira.lines.find((l) => /14-day period/.test(l.quote));
  assert.ok(period, 'the 14-day period sentence is read');
  assert.equal(period.condition.temp, 'rt');
  assert.notEqual(resolve(humira, 'Humira pen: store at 2°C to 8°C for 14 days', 14).status, STATUS.CURRENT);
  assert.equal(resolve(humira, 'Humira pen: room temperature up to 14 days', 14).status, STATUS.CURRENT);
});

test('"out of the fridge" is room temperature, as "out of the refrigerator" is', () => {
  const enbrel = load('etanercept-v218.xml');
  for (const t of ['Enbrel SureClick: out of fridge OK for 30 days', 'Enbrel SureClick can stay out of the fridge for one month', 'Enbrel SureClick: once taken out of the fridge, use within 30 days']) {
    const r = resolve(enbrel, t, 30);
    assert.equal(r.status, STATUS.CURRENT, `${t}: ${r.message}`);
  }
});

// Chart spellings of forms: "auto injector" with a space, and the vial
// abbreviations MDV / SDV.
test('chart form spellings: auto injector, MDV, SDV', () => {
  const kinds = (t) => findForms(t).map((f) => `${f.kind}/${f.dose ?? '-'}`);
  assert.deepEqual(kinds('Enbrel auto injector: 30 days'), ['pen/-']);
  assert.deepEqual(kinds('Humulin R MDV: 31 days'), ['vial/multiple']);
  assert.deepEqual(kinds('Xgeva SDV, room temperature'), ['vial/single']);
  assert.deepEqual(kinds('MDVP training module'), [], 'not inside a longer word');
});
