// Found by scripts/selfcheck-labels.js on 174 real labels (2026-11-27): the
// label's own pump line was called wrong, because the clause holding the
// number ("the total in-use time is 19 days") lost "For insulin pump use".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSpl } from '../src/resolver/spl.js';
import { resolveClaim, STATUS } from '../src/resolver/resolve.js';

const label = parseSpl(readFileSync(new URL('./fixtures/labels/insulin-aspart-pump.xml', import.meta.url), 'utf8'));
const PUMP = '*For insulin pump use, the total in-use time is 19 days, including 7 days pump in-use time.';

test('a pump line copied from the label is never called wrong', () => {
  assert.ok(label.lines.some((l) => l.quote === PUMP), 'fixture still has the pump line');
  const r = resolveClaim({ text: PUMP, days: 19 }, label);
  assert.notEqual(r.status, STATUS.MISMATCH, r.message);
});

test('in-use text with no pump context still reads as in use', () => {
  const r = resolveClaim({ text: 'Opened vials at room temperature: discard after 19 days', days: 19 }, label);
  assert.equal(r.status, STATUS.MISMATCH, 'the vial in-use limit is 28 days');
});

test('numbers that differ by situation, not by form, are not blamed on a missing form', () => {
  const r = resolveClaim({ text: PUMP, days: 19 }, label);
  assert.equal(r.status, STATUS.NEEDS_MANUAL);
  assert.doesNotMatch(r.message, /which form/, r.message);
  assert.match(r.message, /more than one number here \(prepared or in a pump\)/);
});
