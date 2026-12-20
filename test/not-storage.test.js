import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSpl } from '../src/resolver/index.js';
import { isStorageQuote } from '../src/resolver/spl.js';
import { labelService } from '../src/app/labels.js';
import { storageChanges } from '../src/history/changes.js';
import { checkPage } from '../src/app/check.js';
import { findClaims } from '../src/page/claims.js';
import { buildCatalog } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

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

const catalog = buildCatalog(defaultCatalog);
const offline = () => { const m = new Map(); const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; return { catalog, store, labels: labelService({ store, copy, fetch: async () => { throw new Error('offline'); } }) }; };
const numbers = (line) => findClaims({ title: 'Team notes', body: `<p>${line}</p>` }, catalog).map((c) => c.raw);

// Review 25 (2026-12-19): "keep the carton for 30 days for your records" was
// called a patient risk, and its number offered for change.
test('paper, data and empty packs kept for a number of days are not storage limits', () => {
  for (const line of [
    'Rystiggo: keep the carton for 30 days for your records.',
    'Keep the Rystiggo box for 30 days as proof of purchase.',
    'Rystiggo: keep the packaging for 30 days in case of a recall.',
    'Rystiggo: keep the receipt for 30 days.',
    'Rystiggo: keep a copy of the invoice for 30 days.',
    'Rystiggo: keep the empty vial for 30 days.',
    'Rystiggo: the empty carton should be kept for 30 days.',
    'Rystiggo: records are kept for 30 days.',
    'Backups of the pharmacy wiki are stored for 30 days.',
    'Patient messages are kept for 30 days.',
    'Pharmacist accounts expire after 90 days.',
  ]) assert.deepEqual(numbers(line), [], line);
});

test('the medicine itself is still read beside such words: a line skipped here is a missed patient risk', async () => {
  for (const line of [
    'Rystiggo: keep the carton at room temperature for 30 days, and note the date for your records.',
    'Rystiggo: keep in the carton for 30 days for your records.',
    'Rystiggo: keep the carton for up to 30 days.',
    'For reference, keep the Rystiggo box for 30 days.',
    'Keep the receipt and keep Rystiggo vials for 30 days.',
    'Keep the receipt, Rystiggo vials for 30 days.',
    'Rystiggo: keep the receipt, the vials for 30 days.',
    'Rystiggo: keep the receipt and store for 30 days.',
    'Our records show Rystiggo can be stored for 30 days.',
    'Rystiggo, see links, can be stored for 30 days.',
    'Rystiggo vials in closed accounts are stored for 30 days.',
    'Rystiggo: records say it can be kept for 30 days.',
    'Rystiggo: patients can log in to the portal and keep the vial for 30 days.',
  ]) {
    const { findings } = await checkPage({ pageId: 'p', title: 'Team notes', body: `<p>${line}</p>` }, offline());
    assert.deepEqual(findings.map((f) => `${f.raw} ${f.direction}`), ['30 days looser_than_label'], line);
  }
  assert.deepEqual(numbers('The pharmacy stores opened vials for 28 days.'), ['28 days']);
});
