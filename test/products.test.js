import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchProducts, addProduct, removeProduct, listProducts } from '../src/app/products.js';
import { buildCatalog } from '../src/products/catalog.js';
import { findClaims } from '../src/page/claims.js';

const HUMIRA = '608d4f0d-b19f-46d3-749a-7159aa5f933d';
const xml = readFileSync(new URL('./fixtures/labels/humira-v2152.xml', import.meta.url), 'utf8');
const memory = () => { const m = new Map(); return { m, get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); } }; };
const fake = (calls = []) => async (url) => {
  calls.push(url);
  if (url.includes('spls.json')) return { ok: true, json: async () => ({ data: [
    { setid: 'a06a9aec-fd5b-4c3e-a81f-eb46bb384100', title: 'HUMIRA KIT [REPACKAGER]', spl_version: 6, published_date: 'May 17, 2024' },
    { setid: HUMIRA, title: 'HUMIRA KIT [MAKER]', spl_version: 2154, published_date: 'Feb 06, 2026' },
  ] }) };
  if (url.endsWith(`${HUMIRA}.xml`)) return { ok: true, text: async () => xml };
  return { ok: false, status: 404 };
};

test('search lists the most-revised label first and needs 3 letters', async () => {
  assert.match((await searchProducts('hu', { fetch: fake() })).error, /3 letters/);
  const { results } = await searchProducts('humira', { fetch: fake() });
  assert.equal(results[0].setId, HUMIRA);
});

test('an added product is read from its label, recorded with who added it, and then found on pages', async () => {
  const store = memory();
  const { added } = await addProduct(HUMIRA, { store, fetch: fake(), by: 'acct-1', now: () => Date.UTC(2026, 10, 26) });
  assert.equal(added.setId, HUMIRA);
  assert.equal(added.addedBy, 'acct-1');
  assert.ok(added.names.some((n) => /humira/i.test(n)));
  assert.ok(added.generics.includes('adalimumab'));
  const catalog = buildCatalog(await listProducts({ store }));
  const claims = findClaims({ title: '', body: '<p>Humira pen: room temperature up to 14 days.</p>' }, catalog);
  assert.equal(claims[0]?.product?.setId, HUMIRA);
  assert.match((await addProduct(HUMIRA, { store, fetch: fake() })).error, /already/);
  assert.equal((await removeProduct(HUMIRA, { store })).removed, 1);
});

test('a set id that is not one, or has no label, is refused; a built-in product is not added twice', async () => {
  const store = memory();
  assert.match((await addProduct('x; drop', { store, fetch: fake() })).error, /Not a DailyMed set id/);
  assert.match((await addProduct('00000000-0000-0000-0000-000000000000', { store, fetch: fake() })).error, /no current label/);
  assert.match((await addProduct(HUMIRA, { store, fetch: fake(), known: [{ setId: HUMIRA }] })).error, /already/);
  assert.deepEqual(await listProducts({ store }), []);
});
