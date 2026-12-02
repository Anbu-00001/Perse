// P1b (crowd check, 2026-12-02): some labels give different days for
// strengths of one product. Hyrimoz v14 (DailyMed, effective 2025-10-17):
// 21 days for the 40 mg/0.8 mL pen, 14 days for the 40 mg/0.4 mL pen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findStrengths } from '../src/resolver/strengths.js';
import { parseSpl } from '../src/resolver/spl.js';
import { resolveClaim, STATUS } from '../src/resolver/resolve.js';

const hyrimoz = parseSpl(readFileSync(new URL('./fixtures/labels/hyrimoz-v14.xml', import.meta.url), 'utf8'));
const check = (text) => resolveClaim({ text, days: Number(text.match(/(\d+) days/)[1]) }, hyrimoz);

test('a strength is read however it is written', () => {
  assert.deepEqual(findStrengths('40 mg/0.8 mL'), ['40 mg/0.8 mL']);
  assert.deepEqual(findStrengths('40mg/0.8mL pen'), ['40 mg/0.8 mL']);
  assert.deepEqual(findStrengths('40 mg per 0.8 mL'), ['40 mg/0.8 mL']);
  assert.deepEqual(findStrengths('80 mg/.8 ml'), ['80 mg/0.8 mL']);
  assert.deepEqual(findStrengths('(20 mg/0.4 mL, 40 mg/0.8 mL)'), ['20 mg/0.4 mL', '40 mg/0.8 mL']);
  assert.deepEqual(findStrengths('100 units/mL, 40 mg/mL, 30 days'), []);
});

test('a heading that ends in a colon lends its strengths and forms to the lines under it', () => {
  const rt = hyrimoz.lines.filter((l) => l.condition.temp === 'rt');
  const d21 = rt.find((l) => l.values.includes(21));
  const d14 = rt.find((l) => l.values.includes(14));
  assert.ok(d21.strengths.includes('40 mg/0.8 mL') && !d21.strengths.includes('40 mg/0.4 mL'));
  assert.ok(d14.strengths.includes('40 mg/0.4 mL') && d14.strengths.includes('80 mg/0.8 mL'));
  assert.ok(d21.forms.some((f) => f.kind === 'pen'));
});

test('Hyrimoz: the days follow the strength the page names', () => {
  assert.equal(check('HYRIMOZ 40 mg/0.8 mL Sensoready Pen: room temperature up to 21 days').status, STATUS.CURRENT);
  assert.equal(check('HYRIMOZ 40mg/0.4mL pen: room temperature up to 14 days').status, STATUS.CURRENT);
  const wrong = check('HYRIMOZ 40 mg/0.4 mL Sensoready Pen: room temperature up to 21 days');
  assert.equal(wrong.status, STATUS.MISMATCH);
  assert.match(wrong.message, /40 mg\/0\.4 mL: the label says 14 days/);
  assert.match(wrong.message, /another line \(20 mg\/0\.4 mL, 40 mg\/0\.8 mL\)/);
});

test('Hyrimoz with no strength named goes to a person, who is told the strengths', () => {
  const r = check('HYRIMOZ pen: room temperature up to 14 days');
  assert.equal(r.status, STATUS.NEEDS_MANUAL);
  assert.match(r.message, /does not say which strength/);
  assert.match(r.message, /40 mg\/0\.8 mL .*21 days/);
});

test('a strength the label never names leaves the answer to a person', () => {
  assert.equal(check('HYRIMOZ 60 mg/0.6 mL pen: room temperature up to 14 days').status, STATUS.NEEDS_MANUAL);
});
