import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pageSegments, findClaims } from '../src/page/claims.js';
import { buildCatalog, findProducts } from '../src/products/catalog.js';
import { parseSpl, resolveClaim, STATUS } from '../src/resolver/index.js';

const catalog = buildCatalog(JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8')));
const setIdOf = (key) => catalog.entries.find((e) => e.key === key).setId;

// A storage-format page as Confluence stores it (written for this test).
const page = {
  title: 'Clinic refrigerator: out-of-fridge limits',
  body: `
<p>Updated by the pharmacy team.&nbsp;Check the label before changing anything.</p>
<ac:structured-macro ac:name="info"><ac:rich-text-body><p>Questions: call the pharmacy.</p></ac:rich-text-body></ac:structured-macro>
<h2>Biologics</h2>
<table><tbody>
<tr><th>Product</th><th>Form</th><th>Room temperature, unopened</th></tr>
<tr><td>Enbrel</td><td>prefilled syringe</td><td>14 days</td></tr>
<tr><td>Humalog Mix 50/50</td><td>vial</td><td>28 days</td></tr>
</tbody></table>
<h2>Lantus</h2>
<p>Once opened, keep the SoloStar pen at room temperature for up to 28 days.</p>
<p>Inject once daily; the dose is reviewed every 7 days.</p>
<ul><li>Lantus and Toujeo pens: discard 28 days after first use.</li></ul>
`,
};

test('segments: paragraphs, list items, and table rows with their headers', () => {
  const segs = pageSegments(page.body);
  const rows = segs.filter((s) => s.kind === 'row');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].text, 'Enbrel | Form: prefilled syringe | Room temperature, unopened: 14 days');
  assert.equal(rows[0].heading, 'Biologics');
  assert.ok(segs.some((s) => s.text.startsWith('Updated by the pharmacy team. Check')), 'nbsp becomes a space');
  assert.ok(segs.some((s) => s.text === 'Questions: call the pharmacy.'), 'macro bodies are read');
});

test('claims: product from the row, the heading, or nobody when two are named', () => {
  const claims = findClaims(page, catalog);
  const byRaw = claims.map((c) => [c.raw, c.product?.setId ?? null, c.productFrom]);
  assert.deepEqual(byRaw[0], ['14 days', setIdOf('etanercept'), 'row']);
  assert.deepEqual(byRaw[1], ['28 days', setIdOf('humalog_mix5050'), 'row']);
  assert.deepEqual(byRaw[2], ['28 days', setIdOf('lantus'), 'heading']);
  // "every 7 days" is a dosing schedule, not a storage number
  assert.ok(!claims.some((c) => c.raw === '7 days'));
  // two products before the number: a person decides
  assert.deepEqual(byRaw[3], ['28 days', null, null]);
});

test('a heading product is passed to the resolver with the claim text', () => {
  const lantus = findClaims(page, catalog).find((c) => c.productFrom === 'heading');
  assert.ok(lantus.text.startsWith('Lantus | '));
  assert.equal(lantus.text.slice(lantus.at, lantus.at + 7), '28 days');
});

test('a shorter brand name is not used when a mix or strength follows it', () => {
  const cat = buildCatalog([{ key: 'humalog', setId: 'h', names: ['Humalog'] }]);
  assert.equal(findProducts(cat, 'Humalog Mix 50/50 vial').length, 0);
  assert.equal(findProducts(cat, 'Humulin U-500, Humalog vial').length, 1);
  assert.equal(findProducts(buildCatalog([{ key: 'r', setId: 'r', names: ['Humulin R'] }]), 'HumulinR U-500 vial').length, 0);
});

test('names match with or without spaces inside them', () => {
  const cat = buildCatalog([{ key: 'm', setId: 'm', names: ['Humalog Mix75/25'] }]);
  assert.equal(findProducts(cat, 'humalog mix 75/25 KwikPen')[0].setId, 'm');
});

test('page to verdict: the Enbrel row is caught against the real label', () => {
  const enbrel = parseSpl(readFileSync(new URL('./fixtures/labels/etanercept-v218.xml', import.meta.url), 'utf8'));
  const claim = findClaims(page, catalog)[0];
  const r = resolveClaim(claim, enbrel);
  assert.equal(r.status, STATUS.MISMATCH);
  assert.equal(r.code, 'RIGHT_FOR_ANOTHER_LINE');
});

test('the longest matching name wins, whatever order the catalog lists them in', () => {
  const cat = buildCatalog([
    { key: 'short', setId: 's', names: ['Basaglar'] },
    { key: 'long', setId: 'l', names: ['Basaglar Tempo Pen'] },
  ]);
  const hits = findProducts(cat, 'Basaglar Tempo Pen: opened, 28 days');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].setId, 'l');
});
