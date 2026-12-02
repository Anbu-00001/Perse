// "Beyond the label (stated)" (critical-thinking judge, 2026-12-02): a number
// the page itself says is not from the label is shown beside the label's,
// never called wrong, and gets no fix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSpl } from '../src/resolver/index.js';
import { labelService } from '../src/app/labels.js';
import { checkPage, bylineTitle } from '../src/app/check.js';
import { findClaims } from '../src/page/claims.js';
import { buildCatalog } from '../src/products/catalog.js';
import { stateOf, STATE, summaryLine } from '../src/frontend/summary.js';
import { auditBody } from '../src/app/audit.js';
import { describe } from '../src/app/rovo.js';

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
const check = async (body) => {
  const s = store();
  return checkPage({ pageId: '9', title: 'Enbrel: temperature excursion (standard response)', spaceId: 's', version: 1, body }, { catalog, labels: labelService({ store: s, fetch }), store: s });
};

const EXCURSION = '<h2>Summary</h2><p>The information below is not in the US Prescribing Information. The company has data on file for Enbrel prefilled syringes exposed to temperatures up to 30°C (86°F) for up to 7 days.</p><h2>Labeled storage</h2><p>Enbrel prefilled syringes may be stored at room temperature 68°F to 77°F (20°C to 25°C) for a maximum single period of 30 days.</p>';

test('a number the page says is beyond the label is shown beside it, not wrong, with no fix', async () => {
  const rec = await check(EXCURSION);
  const [seven, thirty] = rec.findings;
  assert.equal(seven.raw, '7 days');
  assert.equal(seven.verdict, 'beyond_label');
  assert.equal(seven.direction, null, 'no waste or risk effect, so no fix button');
  assert.equal(seven.labelDays, 30, 'the label number is still given');
  assert.match(seven.message, /not in the US Prescribing Information.*The label says 30 days/);
  assert.equal(seven.fixBlocked, undefined);
  assert.equal(thirty.verdict, 'current', 'the labeled-storage section is checked as usual');
  assert.equal(bylineTitle(rec), 'Perse: 1 beyond the label (stated)');
  assert.equal(stateOf(seven), 'beyond');
  assert.equal(STATE.beyond.label, 'Beyond the label (stated)');
  assert.match(summaryLine(rec), /1 beyond the label/);
  assert.doesNotMatch(summaryLine(rec), /wrong/);
});

test('the statement covers the rest of its section, but not the next heading', () => {
  const claims = findClaims({ title: 'Enbrel answers', body: '<h2>Results</h2><p>These results are not in the label.</p><p>Enbrel syringes held at 30°C were stable for 7 days.</p><h2>Storage</h2><p>Enbrel: room temperature for up to 14 days.</p>' }, catalog);
  assert.deepEqual(claims.map((c) => [c.raw, Boolean(c.statedBeyond)]), [['7 days', true], ['14 days', false]]);
});

test('without such words the same number is still wrong', async () => {
  const rec = await check('<p>Enbrel prefilled syringes exposed to temperatures up to 30°C (86°F) are fine for up to 7 days.</p>');
  assert.notEqual(rec.findings[0].verdict, 'beyond_label');
});

test('a number that matches the label stays "current" even in a data-on-file section', async () => {
  const rec = await check('<p>Data on file aside, Enbrel prefilled syringes may be stored at room temperature 68°F to 77°F for a maximum single period of 30 days.</p>');
  assert.equal(rec.findings[0].verdict, 'current');
});

test('the audit page and Rovo say it in the same words', async () => {
  const rec = await check(EXCURSION);
  assert.match(auditBody([{ ...rec, pageId: '9', title: 'x' }], '2026-12-02T00:00:00Z').body, /1 beyond the label \(stated by the page\)/);
  assert.match(describe(rec.findings), /Beyond the label \(stated\) \(beyond the label, as the page says\)/);
});
