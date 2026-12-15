// JSM run 6 (2026-12-15): Rovo's article named its medicine in the opening lines
// only; the title and every sentence with "30 days" said "the vial", so all 7
// numbers were "product not identified". A page that names exactly one medicine,
// before the number, is about that medicine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { findClaims } from '../src/page/claims.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import labelCopy from '../src/products/label-copy.json' with { type: 'json' };

const entries = JSON.parse(readFileSync(new URL('../src/products/default-catalog.json', import.meta.url), 'utf8'));
const catalog = buildCatalog(entries);
const RYSTIGGO = entries.find((e) => e.key === 'rystiggo').setId;
const article = readFileSync(new URL('./fixtures/jsm6-article.html', import.meta.url), 'utf8');
const TITLE = 'How to determine room-temperature discard timing for a refrigerated vial in pharmacy handling';

test('the article from JSM run 6: all 7 numbers are read as the one medicine it names, and all are patient risk', async () => {
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const rec = await checkPage({ pageId: 'x', title: TITLE, body: article }, { catalog, labels: labelService({ store, fetch: async () => { throw new Error('offline'); }, copy: labelCopy }), store, now: Date.now });
  assert.equal(rec.findings.length, 7);
  for (const f of rec.findings) {
    assert.equal(f.product?.setId, RYSTIGGO);
    assert.equal(f.verdict, 'stale');
    assert.equal(f.direction, 'looser_than_label');
    assert.equal(f.labelDays, 20);
    assert.doesNotMatch(f.excerpt, /\|/, 'the excerpt is the page\'s own words');
  }
  assert.match(rec.findings[0].excerpt, /^Allow only a single room-temperature storage period of up to 30 days/);
});

const products = (body, title = 'Notes') => findClaims({ title, body }, catalog).map((c) => [c.raw, c.product?.setId ?? null, c.productFrom]);

test('only a medicine named earlier on the page, and the only one it names', () => {
  const intro = '<p>This article is about a rozanolixizumab-noli vial.</p>';
  const line = '<p>The vial can be stored at room temperature for up to 30 days.</p>';
  assert.deepEqual(products(intro + line), [['30 days', RYSTIGGO, 'page']]);
  assert.deepEqual(products(line + intro), [['30 days', null, null]], 'named after the number');
  assert.deepEqual(products('<p>This article is about rozanolixizumab-noli and Enbrel.</p>' + line), [['30 days', null, null]], 'two medicines');
  assert.deepEqual(products('<p>This article is about denosumab.</p>' + line)[0][2], null, 'a name seven products share');
});

test('on a page about one medicine, numbers about supplies, cards, refills, visits and sharps are not its storage', () => {
  const body = readFileSync(new URL('./fixtures/one-medicine-other-numbers.html', import.meta.url), 'utf8');
  assert.deepEqual(products(body, 'Starting treatment'), []);
});
