// A page or question that names a device (FlexTouch, KwikPen, SoloStar) is
// about that device's label lines, not also the label's lines for pens in
// general. Found 2026-12-05: asked about Wegovy, Perse quoted both lines and
// gave no number, because "FlexTouch" also matched the single-dose pen line.
// Uses Perse's dated copy of DailyMed (Wegovy label version 19), offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelService } from '../src/app/labels.js';
import { answerStorage } from '../src/app/answer.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const offline = () => labelService({ store: memoryStore(), fetch: async () => { throw new Error('offline'); }, copy });
const check = async (text) => (await checkPage({ pageId: 'p', title: 't', body: `<p>${text}</p>` }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-05T12:00:00Z') })).findings;

test('Wegovy FlexTouch 56 days after first use is right', async () => {
  const f = await check('After first use, a Wegovy FlexTouch pen can be stored at room temperature for 56 days.');
  assert.equal(f.length, 1);
  assert.equal(f[0].verdict, 'current', f[0].message);
});

test('Wegovy FlexTouch 28 days after first use is wrong, not a question of which pen', async () => {
  const f = await check('After first use, a Wegovy FlexTouch pen can be stored at room temperature for 28 days.');
  assert.equal(f.length, 1);
  assert.notEqual(f[0].verdict, 'needs_manual_verification', f[0].message);
  assert.notEqual(f[0].verdict, 'current', f[0].message);
});

test('a plain "Wegovy pen" still needs a person: the label gives 28 days for its single-dose pens and 56 for FlexTouch', async () => {
  const f = await check('A Wegovy pen can be kept out of the fridge for up to 56 days.');
  assert.equal(f[0].verdict, 'needs_manual_verification', f[0].message);
});

test('a question naming FlexTouch gets the FlexTouch line, with its number', async () => {
  const a = await answerStorage('How long can a Wegovy FlexTouch pen be used after first use?', { catalog, labels: offline() });
  assert.match(a, /FlexTouch, in use[^:]*: up to 56 days\./, a);
  assert.doesNotMatch(a, /prior to the pen or syringe cap removal/, a);
});
