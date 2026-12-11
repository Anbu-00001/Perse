// CHALLENGE-10 (2026-12-11): Steqeyma v12 gave syringes 31 days at up to 77°F;
// vials keep 15 days at up to 86°F. A page giving a syringe "15 days, up to
// 86°F" was headlined waste (too few days) because the warmth was compared with
// the vial's 86°F. The syringe's own line is what the page must meet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { stateOf } from '../src/frontend/summary.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const offline = () => labelService({ store: memoryStore(), fetch: async () => { throw new Error('offline'); }, copy });
const check = async (text) => (await checkPage({ pageId: 'p', title: 'Storage', body: `<p>${text}</p>` }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-11T03:00:00Z') })).findings;

test('a syringe page with too few days and a room warmer than the syringe line: patient risk, quoting the syringe line', async () => {
  const [f] = await check('Steqeyma prefilled syringe: may be stored at room temperature up to 30°C (86°F) for up to 15 days.');
  assert.equal(f.verdict, 'stale');
  assert.equal(stateOf(f), 'risk');
  assert.match(f.message, /the label line for this form allows up to 77°F/);
  assert.match(f.message, /pre-filled syringes/);
});

test('the vial page with the same words is only out of date for the vial, so no warmth warning', async () => {
  const [f] = await check('Steqeyma vial: may be stored at room temperature up to 30°C (86°F) for up to 15 days.');
  assert.equal(f.verdict, 'current');
  assert.equal(f.temperature, null);
});
