import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findClaims } from '../src/page/claims.js';
import { bylineTitle } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const raws = (title, body) => findClaims({ title, body }, catalog).map((c) => c.raw);

test('an ordinary IT or HR page has no storage numbers (post-mortem, 2026-12-02)', () => {
  const body = ['Application logs are stored for 30 days.', 'Backups are kept for 90 days.', 'Pull requests left open for more than 14 days are closed.', 'Your temporary password expires in 7 days.']
    .map((t) => `<p>${t}</p>`).join('');
  assert.deepEqual(raws('Team wiki', body), []);
});

test('a number with no known product still counts when the text says it is about medicine', () => {
  assert.equal(raws('Team wiki', '<p>Opened insulin pens can be kept at room temperature for 28 days.</p>').length, 1, 'the sentence');
  assert.equal(raws('Team wiki', '<h2>Vaccines</h2><p>Discard 30 days after opening.</p>').length, 1, 'the heading');
  assert.equal(raws('Medication storage', '<p>Discard 30 days after opening.</p>').length, 1, 'the title');
});

test('a page that names a known product keeps its other numbers', () => {
  assert.equal(raws('Fridge notes', '<p>Lantus: opened, 28 days at room temperature.</p><p>Discard the other one 30 days after opening.</p>').length, 2);
});

test('the byline title is just the name when there is nothing to say', () => {
  assert.equal(bylineTitle(null), 'Perse');
  assert.equal(bylineTitle({ counts: {} }), 'Perse');
  assert.equal(bylineTitle({ counts: { needs_manual_verification: 2 }, unknownProducts: 2 }), 'Perse', 'numbers whose product is unknown stay out of the title');
  assert.equal(bylineTitle({ counts: { needs_manual_verification: 3, stale: 1 }, unknownProducts: 2 }), "Perse: 1 doesn't match the label, 1 needs manual verification");
});
