import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { checkText, describe } from '../src/app/rovo.js';
import { VERDICT } from '../src/history/timeline.js';

const catalog = buildCatalog([{ key: 'enbrel', setId: 'ENB', names: ['Enbrel'], generics: ['etanercept'] }]);

test('a pasted sentence is checked and the answer names the verdict and the label versions', async () => {
  const labels = { verdict: async () => ({ verdict: VERDICT.STALE, direction: 'stricter_than_label', since: { lastRight: { version: 198, date: 'Jan 1, 2021' }, firstWrong: { version: 199, date: 'Jul 4, 2022' } }, current: { label: { version: 218 } } }) };
  const out = await checkText('Enbrel prefilled syringe: room temperature up to 14 days.', { catalog, labels });
  assert.match(out, /"14 days" for Enbrel: OUT OF DATE/);
  assert.match(out, /version 198 .*version 199/);
  assert.match(out, /waste/);
});

test('empty text asks for a sentence; nothing found says so', async () => {
  assert.match(await checkText('  ', { catalog, labels: {} }), /Give me the sentence/);
  assert.match(describe([]), /No storage or handling numbers/);
});

test('long answers are cut and say how many were left out', () => {
  const f = { raw: '1 day', verdict: VERDICT.CURRENT, product: { name: 'X' } };
  const out = describe(Array(15).fill(f));
  assert.match(out, /3 more not listed/);
});

import { commentBody } from '../src/app/comment.js';

test('the page comment lists only flagged, undismissed numbers, escaped, with the label change', () => {
  const rec = { checkedAt: Date.UTC(2026, 10, 26), dismissed: ['x2'], findings: [
    { id: 'x1', verdict: VERDICT.STALE, raw: '14 days', product: { name: 'Enbrel <b>' }, direction: 'stricter_than_label', since: { firstWrong: { version: 199, date: 'Jul 4, 2022', quote: 'up to 30 days' } } },
    { id: 'x2', verdict: VERDICT.STALE, raw: '7 days', product: { name: 'Dismissed' } },
    { id: 'x3', verdict: VERDICT.CURRENT, raw: '28 days', product: { name: 'Current' } },
  ] };
  const html = commentBody(rec);
  assert.match(html, /^<p>1 storage number on this page no longer matches/);
  assert.match(html, /version 199 \(Jul 4, 2022\) changed it: “up to 30 days”; effect: waste/);
  assert.match(html, /Enbrel &lt;b&gt;/);
  assert.doesNotMatch(html, /Dismissed|Current/);
  assert.equal(commentBody({ findings: [rec.findings[2]] }), null);
});

// Blind judge 3 (2026-11-27): pasted text was called "the page", and the waste sentence came twice.
test('pasted text is called "the text", and the effect is said once', async () => {
  const { describe } = await import('../src/app/rovo.js');
  const f = { raw: '14 days', product: { name: 'Enbrel' }, verdict: 'stale', direction: 'stricter_than_label', message: 'Out of date: the page matched label version 198. The page is stricter than the label (14 days vs 30 days): good medicine is thrown away.' };
  const once = describe([f]);
  assert.equal(once.match(/thrown away/g).length, 1);
  assert.match(describe([{ ...f, message: 'm' }]), /Effect: waste/, 'still said when the message does not say it');
  const labels = { verdict: async () => ({ verdict: VERDICT.STALE, direction: 'stricter_than_label', message: f.message, current: { label: { version: 218 } } }) };
  const out = await checkText('Enbrel prefilled syringe: room temperature up to 14 days.', { catalog, labels });
  assert.match(out, /the text matched label version 198/);
  assert.match(out, /The text is stricter/);
  assert.doesNotMatch(out, /the page/i);
});
