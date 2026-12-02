import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPage, bylineTitle } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { VERDICT } from '../src/history/timeline.js';

const catalog = buildCatalog([{ key: 'enbrel', setId: 'ENB', names: ['Enbrel'] }]);
const page = { pageId: 'P', title: 't', body: '<p>Enbrel: room temperature up to 14 days.</p>' };
const memory = () => { const m = new Map(); return { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); } }; };
const manualAt = (version) => ({ verdict: async () => ({ verdict: VERDICT.NEEDS_MANUAL, current: { code: 'FORM_UNCLEAR', label: { version } }, message: 'which form?' }) });

test('a hand check holds while the label is unchanged, and a new label version reopens it', async () => {
  const store = memory();
  const first = await checkPage(page, { catalog, labels: manualAt(218), store });
  const id = first.findings[0].id;
  assert.equal(bylineTitle(first), 'Perse: 1 needs manual verification');
  const rec = await store.get('page:P');
  rec.resolutions = { [id]: { by: 'acct-3', at: '2026-11-26T12:00:00Z', outcome: 'wrong', note: 'vial only', labelVersion: 218 } };
  await store.set('page:P', rec);

  const same = await checkPage(page, { catalog, labels: manualAt(218), store });
  assert.equal(same.findings[0].resolved.outcome, 'wrong');
  assert.equal(same.counts.checked_wrong, 1);
  assert.equal(bylineTitle(same), "Perse: 1 doesn't match the label", 'a person found it wrong');
  assert.ok((await store.get('page:P')).resolutions[id], 'kept on later checks');

  const newer = await checkPage(page, { catalog, labels: manualAt(219), store });
  assert.equal(newer.findings[0].resolved, undefined);
  assert.equal(bylineTitle(newer), 'Perse: 1 needs manual verification');
  assert.deepEqual((await store.get('page:P')).resolutions, {});
});

test('a hand check marked right counts as checked, not as needing a check', async () => {
  const store = memory();
  const first = await checkPage(page, { catalog, labels: manualAt(5), store });
  const rec = await store.get('page:P');
  rec.resolutions = { [first.findings[0].id]: { outcome: 'right', labelVersion: 5 } };
  await store.set('page:P', rec);
  const again = await checkPage(page, { catalog, labels: manualAt(5), store });
  assert.equal(again.counts.checked_right, 1);
  assert.equal(again.counts[VERDICT.NEEDS_MANUAL], undefined);
  assert.equal(bylineTitle(again), 'Perse: 0 current, 1 checked by hand');
});

import { overviewOf } from '../src/app/overview.js';
test('in the overview, a hand-checked number leaves the manual list; one found wrong joins the out-of-date list', () => {
  const recs = [{ pageId: '1', findings: [
    { verdict: VERDICT.NEEDS_MANUAL, resolved: { outcome: 'wrong' } },
    { verdict: VERDICT.NEEDS_MANUAL, resolved: { outcome: 'right' } },
    { verdict: VERDICT.NEEDS_MANUAL },
  ] }];
  const o = overviewOf(recs, new Set(['1']));
  assert.equal(o.manual.length, 1);
  assert.equal(o.open.length, 1);
  assert.equal(o.checkedByHand, 2);
});
