// The four "Check any text" buttons each promise what you should see. Those
// promises were typed by hand; this runs every button end to end on saved FDA
// label files and fails when a promise stops matching Perse's own reply
// (hard-code audit, 2026-12-11: "Not a medicine" promised words Perse never said).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { labelService } from '../src/app/labels.js';
import { buildCatalog } from '../src/products/catalog.js';
import { net } from '../src/dailymed/client.js';
import { fakeDailyMed, memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);

function starters() {
  const src = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  const at = src.indexOf('export const STARTERS = [');
  const list = src.slice(src.indexOf('[', at), src.indexOf('];', at) + 1);
  return Function(`return ${list}`)();
}

async function handlers(generic) {
  const { makeHandlers } = await import('../src/app/handlers.js');
  const store = memoryStore();
  if (generic) await store.set('settings:names', { generic: true });
  return makeHandlers({ store, enqueue: async () => {}, asUser: async () => ({ ok: true, json: async () => ({ results: [] }) }), readPage: async () => ({}), pageHistory: () => ({}), catalog: async () => catalog, labels: () => labelService({ store: memoryStore(), fetch: fakeDailyMed().fetch }) });
}

test('there are four starters and each promise is non-empty', () => {
  const list = starters();
  assert.equal(list.length, 4);
  for (const s of list) assert.ok(s.expect.split('; ').every((part) => part.trim().length > 3), s.label);
});

async function promisesKept(generic) {
  const h = await handlers(generic);
  for (const s of starters()) {
    const out = await h.ui.checkAnyText({ payload: { text: s.text } });
    const text = out.text ?? out.error ?? '';
    for (const part of s.expect.split('; ')) assert.ok(text.includes(part), `${s.label}: "${part}" not in: ${text.slice(0, 240)}`);
  }
}

test('every starter shows what it promises (generic names off)', () => promisesKept(false));

test('every starter shows what it promises (generic names on)', () => promisesKept(true));
