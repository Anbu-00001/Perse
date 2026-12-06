// The fix gate (critical-thinking judge, 2026-12-02): Perse offers "Use the
// label's N days" only when the sentence, with N in its place, checks as right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSpl } from '../src/resolver/index.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';

const xml = readFileSync(new URL('./fixtures/labels/etanercept-v218.xml', import.meta.url), 'utf8');
const LABEL = parseSpl(xml);
const store = () => {
  const m = new Map();
  return { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); }, list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
};
const fetch = async (url) => (url.includes('history.json')
  ? { ok: true, status: 200, json: async () => ({ data: { history: [{ spl_version: LABEL.version, published_date: 'pub' }] }, metadata: { total_pages: 1 } }) }
  : { ok: true, status: 200, text: async () => xml });
const catalog = buildCatalog([{ key: 'enbrel', setId: LABEL.setId, names: ['Enbrel'] }]);
const check = async (text) => {
  const s = store();
  return (await checkPage({ pageId: '9', title: 'Enbrel answers', spaceId: 's', version: 1, body: `<p>${text}</p>` }, { catalog, labels: labelService({ store: s, fetch }), store: s })).findings;
};

test('no fix is offered when the changed sentence would be warmer than the label', async () => {
  // Without "data on file" (that is the beyond-the-label state, test/beyond.test.js).
  const [f] = await check('Enbrel prefilled syringes exposed to temperatures up to 30°C (86°F) are fine for up to 7 days.');
  assert.equal(f.labelDays, 30, 'the label number Perse would have offered');
  assert.match(f.fixBlocked ?? '', /^Change it by hand: with 30 days in its place, the sentence would still allow a warmer room than the label does\.$/);
});

test('the ordinary fix is still offered: 14 days at up to 77°F becomes 30', async () => {
  const [f] = await check('Enbrel prefilled syringes can be kept at room temperature, up to 77°F, for 14 days.');
  assert.equal(f.labelDays, 30);
  assert.equal(f.fixBlocked, undefined);
});
