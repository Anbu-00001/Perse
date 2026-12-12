import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSpl } from '../src/resolver/index.js';
import { isStorageQuote } from '../src/resolver/spl.js';
import { labelService } from '../src/app/labels.js';
import { storageChanges } from '../src/history/changes.js';

// Found 2026-12-12 while writing a test chart: the LEQEMBI label's "Infuse ...
// over approximately one hour" was read as a 1-hour storage limit (a right
// page's "4 hours at room temperature" came out Wrong: patient risk), and the
// Zurnai label's "During storage, check ZURNAI ... every 30 days" as a 30-day
// one (a page's "30 days at room temperature" came out Right on no storage line).
const INFUSE = 'Infuse the entire volume of the LEQEMBI diluted solution intravenously over approximately one hour through an intravenous line.';
const STORE4 = 'If not administered immediately, store LEQEMBI refrigerated at 2°C to 8°C (36°F to 46°F) for up to 4 hours, or at room temperature up to 30°C (86°F) for up to 4 hours.';
const CHECK = 'During storage, check ZURNAI through the viewing window of the auto-injector every 30 days.';
const spl = (paras) => `<document xmlns="urn:hl7-org:v3"><setId root="s1"/><versionNumber value="3"/><title>X</title><component><structuredBody><component><section><code code="34068-7"/><title>2 DOSAGE</title><text>${paras.map((p) => `<paragraph>${p}</paragraph>`).join('')}</text></section></component></structuredBody></component></document>`;

test('a time to give the medicine or a check interval is not a storage line', () => {
  assert.equal(isStorageQuote(INFUSE), false);
  assert.equal(isStorageQuote(CHECK), false);
  assert.equal(isStorageQuote(STORE4), true);
  assert.equal(isStorageQuote('Diluted NEUPOGEN solution can be stored at room temperature for up to 24 hours.'), true);
  assert.equal(isStorageQuote('The infusion should be completed within 4 hours after the dilution in the infusion bag.'), true, 'a limit after dilution is storage');
  const quotes = parseSpl(spl([INFUSE, STORE4, CHECK])).lines.map((l) => l.quote);
  assert.ok(quotes.some((q) => q.includes('up to 4 hours')), 'the storage sentence is still read');
  assert.ok(!quotes.some((q) => /Infuse|check ZURNAI/.test(q)), `read as storage: ${quotes.join(' / ')}`);
});

test('a label stored before the fix loses its non-storage lines when read', async () => {
  const line = (quote, values) => ({ id: 'L1', section: 'S2', forms: [], strengths: [], condition: {}, values, quote });
  const old = { version: 3, label: { setId: 's1', version: 3, lines: [line(INFUSE, [1 / 24]), line(STORE4, [4 / 24])] }, publishedDate: 'Jul 27, 2026' };
  const m = new Map([['ver:s1:3', old]]);
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const got = await labelService({ store, fetch: async () => { throw new Error('no network'); } }).version('s1', 3);
  assert.deepEqual(got.label.lines.map((l) => l.quote), [STORE4]);
  // The dated copy's changes list does not count the infusion time either.
  const copy = { format: 1, builtAt: '2026-12-10', products: { s1: { key: 'x', versions: [
    { version: 4, publishedDate: 'Aug 1, 2026', label: { setId: 's1', version: 4, lines: [line(INFUSE, [2 / 24])] } },
    { version: 3, publishedDate: 'Jul 27, 2026', label: { setId: 's1', version: 3, lines: [line(INFUSE, [1 / 24])] } },
  ] } } };
  assert.deepEqual(storageChanges(copy, (s) => s), []);
});
