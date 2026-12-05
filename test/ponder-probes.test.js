// Probe pages from the critical-thinking judge (2026-12-02, vault PONDER.md
// appendix). Each line is "number@product" as findClaims reads it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findClaims } from '../src/page/claims.js';
import { buildCatalog } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const read = (title, body) => findClaims({ title, body }, catalog).map((c) => `${c.raw}@${c.product?.name ?? '-'}`);

test('a shipping time is not a storage number, even next to "keep the box closed"', () => {
  assert.deepEqual(read('Patient support: call guide', '<ul><li>Nurse calls within 2 days of enrolment.</li><li>If a patient keeps Humira out of the fridge, it can stay at room temperature for up to 14 days.</li><li>Specialty pharmacy ships within 3 days; keep the box closed until it arrives.</li></ul>'), ['14 days@Humira']);
});

test('a table row named "Room temperature limit" takes the product from the title', () => {
  assert.deepEqual(read('Enbrel: shipping and refills', '<table><tr><th>Step</th><th>Timing</th></tr><tr><td>Refill reminder</td><td>7 days before the last dose</td></tr><tr><td>Room temperature limit</td><td>30 days</td></tr></table>'), ['30 days@ENBREL']);
});

test('each sentence keeps its own product when a paragraph names two', () => {
  assert.deepEqual(read('Training', '<p>Humalog KwikPen: discard 28 days after first use. Levemir FlexPen: discard after 42 days.</p>'), ['28 days@Humalog KwikPen', '42 days@Levemir']);
});

test('two products in one sentence before the number still go to a person', () => {
  assert.deepEqual(read('Training', '<p>Humalog KwikPen and Levemir FlexPen: discard after 28 days.</p>'), ['28 days@-']);
});

test('pages the judge used as controls stay as they were', () => {
  assert.deepEqual(read('Biologics: dosing', '<table><tr><th>Product</th><th>Dose</th><th>Interval</th><th>Course</th></tr><tr><td>Humira</td><td>40 mg</td><td>every 14 days</td><td>16 weeks</td></tr></table>'), []);
  assert.deepEqual(read('Travelling with Enbrel', '<p>Pack Enbrel in a cooler. On a trip of more than 14 days, ask your pharmacy to ship to your destination.</p>'), []);
  assert.deepEqual(read('Expenses policy', '<p>Submit expenses within 30 days. Keep receipts for 7 years.</p>'), []);
});

test('a clause about shipping that also says how to store still counts', () => {
  assert.deepEqual(read('Patient support', '<p>Once the pharmacy ships it, keep Humira at room temperature for up to 14 days.</p>'), ['14 days@Humira']);
});
