import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { checkText, describe } from '../src/app/rovo.js';
import { VERDICT } from '../src/history/timeline.js';

const catalog = buildCatalog([{ key: 'enbrel', setId: 'ENB', names: ['Enbrel'], generics: ['etanercept'] }]);

test('a pasted sentence is checked and the answer names the verdict and the label versions', async () => {
  const labels = { verdict: async () => ({ verdict: VERDICT.STALE, direction: 'stricter_than_label', since: { lastRight: { version: 198, date: 'Jan 1, 2021' }, firstWrong: { version: 199, date: 'Jul 4, 2022' } }, current: { label: { version: 218 } } }) };
  const out = await checkText('Enbrel prefilled syringe: room temperature up to 14 days.', { catalog, labels });
  assert.match(out, /"14 days" for Enbrel: Wrong: waste \(out of date: an older label version gave it\)/);
  assert.match(out, /version 198 .*version 199/);
  assert.match(out, /waste/);
});

test('empty text asks for a sentence; nothing found says so', async () => {
  assert.match(await checkText('  ', { catalog, labels: {} }), /Give me the sentence/);
  assert.match(describe([]), /No storage or handling numbers/);
});

test('long answers are cut and say how many were left out', () => {
  const f = { raw: '1 day', verdict: VERDICT.CURRENT, product: { name: 'X' } };
  const out = describe(Array.from({ length: 15 }, (_, i) => ({ ...f, raw: `${i + 1} days` })));
  assert.match(out, /3 more not listed/);
});

test('the same number, product and verdict said twice is one finding, with the count', () => {
  const f = { raw: '10 days', verdict: VERDICT.CURRENT, product: { name: 'Humulin 70/30 KwikPen' }, message: 'Matches the label.' };
  const out = describe([f, { ...f }, { ...f, raw: '28 days' }]);
  assert.equal(out.match(/"10 days"/g).length, 1);
  assert.match(out, /"10 days" for Humulin 70\/30 KwikPen \(written 2 times\): Right/);
  assert.doesNotMatch(out, /"28 days"[^\n]*written/);
  assert.equal(describe(Array.from({ length: 20 }, () => ({ ...f }))).includes('more not listed'), false, 'repeats do not count against the limit');
});

import { commentBody } from '../src/app/comment.js';

test('the page comment lists only flagged, undismissed numbers, escaped, with the label change', () => {
  const rec = { checkedAt: Date.UTC(2026, 10, 26), dismissed: ['x2'], findings: [
    { id: 'x1', verdict: VERDICT.STALE, raw: '14 days', product: { name: 'Enbrel <b>' }, direction: 'stricter_than_label', since: { firstWrong: { version: 199, date: 'Jul 4, 2022', quote: 'up to 30 days' } } },
    { id: 'x2', verdict: VERDICT.STALE, raw: '7 days', product: { name: 'Dismissed' } },
    { id: 'x3', verdict: VERDICT.CURRENT, raw: '28 days', product: { name: 'Current' } },
  ] };
  const html = commentBody(rec);
  assert.match(html, /^<p>1 storage number on this page does not match the FDA label/);
  assert.match(html, /version 199 \(Jul 4, 2022\) changed it: “up to 30 days”/);
  assert.match(html, /<strong>14 days<\/strong> \(Enbrel[^)]*\): Wrong: waste \(out of date/);
  assert.match(html, /Enbrel &lt;b&gt;/);
  assert.doesNotMatch(html, /Dismissed|Current/);
  assert.equal(commentBody({ findings: [rec.findings[2]] }), null);
});

// Review (2026-11-27): pasted text was called "the page", and the waste sentence came twice.
test('pasted text is called "the text", and the effect is said once', async () => {
  const { describe } = await import('../src/app/rovo.js');
  const f = { raw: '14 days', product: { name: 'Enbrel' }, verdict: 'stale', direction: 'stricter_than_label', message: 'Out of date: the page matched label version 198. The page is stricter than the label (14 days vs 30 days): good medicine is thrown away.' };
  const once = describe([f]);
  assert.equal(once.match(/thrown away/g).length, 1);
  assert.match(describe([{ ...f, message: 'm' }]), /Good medicine is thrown away early/, 'still said when the message does not say it');
  const labels = { verdict: async () => ({ verdict: VERDICT.STALE, direction: 'stricter_than_label', message: f.message, current: { label: { version: 218 } } }) };
  const out = await checkText('Enbrel prefilled syringe: room temperature up to 14 days.', { catalog, labels });
  assert.match(out, /the text matched label version 198/);
  assert.match(out, /The text is stricter/);
  assert.doesNotMatch(out, /the page/i);
});

// Review (2026-11-27): a number right for another condition was called "right for another form".
test('a number right only for another condition says so; one right for another form says that', async () => {
  const { resolveClaim } = await import('../src/resolver/resolve.js');
  const vial = { kind: 'vial', dose: null, device: null };
  const pen = { kind: 'pen', dose: null, device: null };
  const line = (id, quote, v, use, form) => ({ id, section: '16', quote, values: [v], condition: { use, temp: 'rt' }, forms: [form] });
  const label = { lines: [
    line('a', 'Vial | Not in-use (unopened) Room Temperature | 28 days', 28, 'unopened', vial),
    line('b', 'Vial | In-use (opened) Room Temperature | 42 days', 42, 'in_use', vial),
    line('c', 'Pen | In-use (opened) Room Temperature | 14 days', 14, 'in_use', pen),
  ], inventory: [vial, pen] };
  const byCondition = resolveClaim({ text: 'Insulin vial, in use (opened), at room temperature: 28 days', days: 28 }, label);
  assert.equal(byCondition.code, 'RIGHT_FOR_ANOTHER_LINE');
  assert.equal(byCondition.otherLine.kind, 'condition');
  const byForm = resolveClaim({ text: 'Insulin vial, in use (opened), at room temperature: 14 days', days: 14 }, label);
  assert.equal(byForm.code, 'RIGHT_FOR_ANOTHER_LINE');
  assert.equal(byForm.otherLine.kind, 'form');
  const f = { raw: '28 days', product: { name: 'X' }, verdict: 'right_for_another_line', otherKind: 'condition', message: 'm' };
  assert.match(describe([f]), /right for another condition/);
  assert.match(describe([{ ...f, otherKind: 'form' }]), /right for another form/);
});

test('the check keeps which kind of other line it was, so the answer can say "another condition"', async () => {
  const labels = { verdict: async () => ({ verdict: 'right_for_another_line', direction: 'stricter_than_label', message: 'm', otherLine: { quote: 'Vial unopened 28 days', kind: 'condition' }, current: { label: { version: 3 } } }) };
  const out = await checkText('Enbrel prefilled syringe: room temperature up to 14 days.', { catalog, labels });
  assert.match(out, /right for another condition/);
});

test('a row stored without its label sentences gets no made-up sentence in either comment', async () => {
  const { ownerComment } = await import('../src/app/notify.js');
  const f = { id: 's1', verdict: VERDICT.STALE, raw: '14 days', product: { name: 'Enbrel' }, slim: true, since: { lastRight: { version: 198, date: 'May 6, 2022' }, firstWrong: { version: 199, date: 'Jul 4, 2022' } } };
  for (const html of [commentBody({ findings: [f] }), ownerComment([f])]) {
    assert.match(html, /version 199 \(Jul 4, 2022\)/);
    assert.doesNotMatch(html, /no number for this form/);
  }
});

test('an out-of-date number gives the agent both label sentences word for word', async () => {
  const { describe } = await import('../src/app/rovo.js');
  const text = describe([{ id: 'q1', verdict: VERDICT.STALE, raw: '14 days', product: { name: 'ENBREL' }, direction: 'stricter_than_label',
    since: { lastRight: { version: 198, date: 'May 06, 2022', quote: 'up to 14 days' }, firstWrong: { version: 199, date: 'Jul 04, 2022', quote: 'up to 30 days' } } }]);
  assert.match(text, /Version 198 said: "up to 14 days"/);
  assert.match(text, /Version 199 changed it to: "up to 30 days"/);
});

test('a generic name wrong for every label it is on is not said to be absent from every label version', () => {
  const out = describe([{ raw: '42 days', product: { name: 'insulin glargine' }, verdict: VERDICT.NOT_IN_LABEL, code: 'WRONG_FOR_EVERY_LABEL', message: '"insulin glargine" is in 3 labels Perse holds, and the number is wrong for every one (TOUJEO: stale).' }]);
  assert.match(out, /Wrong \(wrong for every label with this name\)/);
  assert.doesNotMatch(out, /no version of the label gives/);
});

test('the agent names the products of a several-product line', () => {
  const f = { raw: '28 days', product: null, verdict: VERDICT.NEEDS_MANUAL, code: 'SEVERAL_PRODUCTS', message: 'Give each product its own number.', family: { right: ['Lantus'], wrong: [{ name: 'TOUJEO', labelDays: 56 }], unsure: [] } };
  assert.match(describe([f]), /^"28 days" for Lantus, TOUJEO:/);
});

test('each answer first says whether an agent may repeat the number, with the label version', () => {
  const said = (f) => describe([{ raw: '14 days', product: { name: 'Enbrel' }, label: { version: 219 }, labelDate: 'Nov 25, 2026', ...f }]);
  assert.match(said({ verdict: VERDICT.CURRENT }), /: Right \(matches the label\)\. You may repeat it \(label version 219, Nov 25, 2026\)\./);
  assert.match(said({ verdict: VERDICT.STALE, direction: 'stricter_than_label', labelDays: 30 }), /\. Do not repeat it: the label says 30 days \(label version 219, Nov 25, 2026\)\./);
  assert.match(said({ verdict: VERDICT.WARMER_THAN_LABEL, direction: 'looser_than_label', labelDays: 14 }), /Do not repeat it: the label allows a lower room temperature/);
  assert.match(said({ verdict: VERDICT.NEEDS_MANUAL }), /Do not repeat it until a person checks\./);
  assert.match(describe([{ raw: '14 days', product: { name: 'Enbrel' }, verdict: VERDICT.CURRENT, label: { version: 219, effectiveDate: '2024-10-31' } }]), /You may repeat it \(label version 219, Oct 31, 2024\)/);
  assert.doesNotMatch(said({ verdict: 'beyond_label' }), /repeat it/);
});

test('pasted numbers are answered in the order they were given', async () => {
  const cat = buildCatalog([{ key: 'enbrel', setId: 'ENB', names: ['Enbrel'] }, { key: 'humira', setId: 'HUM', names: ['Humira'] }]);
  const labels = { verdict: async ({ setId }) => (setId === 'ENB' ? { verdict: VERDICT.STALE, direction: 'stricter_than_label', current: { label: { version: 218 } } } : { verdict: VERDICT.CURRENT, current: { label: { version: 5 } } }) };
  const out = await checkText('Humira pen: room temperature up to 14 days.\nEnbrel prefilled syringe: room temperature up to 14 days.', { catalog: cat, labels });
  assert.ok(out.indexOf('for Humira') < out.indexOf('for Enbrel'), out);
});

// An assistant asked before it wrote a page, and sent the whole sheet as one line (test bench, 2026-12-22):
// every medicine came back with the form of the one before or after it, and nothing could be used.
test('a sheet sent as one line is read medicine by medicine', async () => {
  const fs = await import('node:fs');
  const { labelService } = await import('../src/app/labels.js');
  const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
  const whole = buildCatalog(read('../src/products/default-catalog.json'));
  const copy = read('../src/products/label-copy.json');
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const ask = async (text) => (await checkText(text, { catalog: whole, labels: labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }) })).split('\n\n').map((x) => x.split('. ')[0]);
  const [a, b, c] = ['rozanolixizumab-noli vial: up to 30 days at room temperature, up to 77°F', 'dulaglutide pen: up to 14 days at room temperature, up to 86°F', 'dupilumab pen: up to 14 days at room temperature, up to 77°F'];
  const wanted = ['"30 days" for rozanolixizumab-noli: Wrong: patient risk (out of date: an older label version gave it)', '"14 days" for dulaglutide: Right (matches the label)', '"14 days" for dupilumab: Right (matches the label)'];
  for (const text of [[a, b, c].join('\n'), `${[a, b, c].join('. ')}.`, [a, b, c].join(', '), [a, b, c].join('; '), [a, b, c].join(' - '), [a, b, c].join(' / '), [a, b, c].join(' '), `1) ${a} 2) ${b} 3) ${c}`]) assert.deepEqual(await ask(text), wanted, text);
  // A condition said once for the whole line stays with every medicine on it.
  assert.deepEqual(await ask('Trulicity pen: 14 days, Dupixent pen: 14 days, both at room temperature'), ['"14 days" for Trulicity: Right (matches the label)', '"14 days" for Dupixent: Right (matches the label)']);
  assert.deepEqual(await ask('Trulicity pen: 14 days. dupilumab pen: 14 days, both at room temperature'), ['"14 days" for Trulicity: Right (matches the label)', '"14 days" for dupilumab: Right (matches the label)']);
});

test('a text with nothing Perse can check is not called clean', async () => {
  const out = await checkText('{"room_temp_days": 30}', { catalog, labels: {} });
  assert.match(out, /^No storage or handling numbers with a known product were found\. That is not an all-clear: send each number in a sentence with the medicine's name/);
});
