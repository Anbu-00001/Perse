// Open tests (blind judge round 1, T): T1 checks every saved FDA label against
// itself. A label agrees with itself, so a "wrong" verdict is Perse's miss.
// The misses left are listed here by name, so a new one fails the suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runT1 } from '../scripts/open-tests.js';
import { findClaims } from '../src/page/claims.js';
import { findDurations } from '../src/resolver/durations.js';
import { buildCatalog } from '../src/products/catalog.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const days = (body, title = 'Notes') => findClaims({ title, body }, catalog).map((c) => c.raw);

test('T1: each saved label checked against itself; the only misses left are known and listed', async () => {
  const log = console.log;
  console.log = () => {};
  let t1;
  try { t1 = await runT1(); } finally { console.log = log; }
  assert.equal(t1.counts.labels, 38);
  const misses = t1.misses.map((m) => `${m.file.split('/').pop()} ${m.raw}`);
  // Pyzchiva: "returned to the refrigerator ... during the 35-day period" reads as a refrigerator number.
  // Enbrel: its Medication Guide is one table cell that names several forms.
  assert.deepEqual([...new Set(misses)].sort(), ['etanercept-v218.xml 30 days', 'pyzchiva-v17.xml.gz 35-day']);
  assert.ok(t1.counts.wrong <= 9, `${t1.counts.wrong} wrong`);
  assert.ok(t1.counts.right >= 323, `${t1.counts.right} right: label storage numbers must still be found`);
});

test('trial and dosing times are not storage numbers, unless the sentence says so', () => {
  assert.deepEqual(days('<p>TOUJEO was evaluated in a 26-week, randomized, open-label trial.</p>'), []);
  assert.deepEqual(days('<p>Be sure to keep all scheduled follow-up appointments. You will receive Stelara 8 weeks after the first dose.</p>'), []);
  assert.deepEqual(days('<p>Patients continued on stable doses of methotrexate for 12 weeks.</p>'), []);
  assert.deepEqual(days('<p>It takes at least 1 hour to receive the full dose of medicine.</p>'), []);
  assert.deepEqual(days('<p>Humira: dosing every 2 weeks. Store the pen at room temperature for up to 14 days.</p>'), ['14 days']);
  assert.deepEqual(days('<p>Once opened, the vial is stable for 28 days.</p>'), ['28 days']);
  assert.deepEqual(days('<p>Keep the opened pen at room temperature for 28 days.</p>'), ['28 days']);
  // A long table cell is prose; a short one is a chart row.
  const cell = `${'Read this Medication Guide before you start. '.repeat(8)}You will receive Stelara 8 weeks after the first dose.`;
  assert.deepEqual(days(`<table><tbody><tr><td>Storage</td><td>${cell}</td></tr></tbody></table>`), []);
  assert.deepEqual(days('<table><tbody><tr><th>Product</th><th>Room temperature</th></tr><tr><td>Enbrel syringe</td><td>14 days</td></tr></tbody></table>'), ['14 days']);
});

test('warming a pen before the injection is not a storage limit; a stored time before injection is', () => {
  assert.deepEqual(days('<p>Take a new Toujeo pen out of the refrigerator at least 1 hour before you inject.</p>'), []);
  assert.deepEqual(days('<p>The diluted Stelara can be stored at up to 25°C (77°F) for up to 4 hours before injection.</p>'), ['4 hours']);
});

test('a step in instructions for use ("3d.") is not three days; "28d" in a chart is', () => {
  assert.deepEqual(findDurations('3d. Throw away the used vials').map((d) => d.raw), []);
  assert.deepEqual(findDurations('the full dose.10d. Look at the window').map((d) => d.raw), []);
  assert.deepEqual(findDurations('4d Keep pushing the autoinjector down').map((d) => d.raw), []);
  assert.deepEqual(findDurations('Enbrel: 14d at room temp').map((d) => d.raw), ['14d']);
  assert.deepEqual(findDurations('Keep 28d').map((d) => d.raw), ['28d']);
});

test('T2 keeps only pages with a number of days near a storage word, and reads a page body', async () => {
  const { HARD, mainContent } = await import('../scripts/open-tests-fetch.js');
  assert.ok(HARD.test('Snapshots are kept for 7 days.'));
  assert.ok(HARD.test('Logs older than 30 days are removed from storage.'));
  assert.ok(HARD.test('The retention period is 14 days'));
  assert.ok(!HARD.test('The release vote runs for 3 days.'));
  assert.ok(!HARD.test('We store the index. It takes 3 days to rebuild.'), 'a sentence break ends the match');
  assert.equal(mainContent('<div id="x"><div id="main-content" class="wiki-content"><p>a</p><div>b</div></div><div>c</div></div>'), '<p>a</p><div>b</div>');
  assert.equal(mainContent('<div>no body</div>'), null);
});

test('a number about a thing that is not a medicine is not a drug number, even on a page titled for one (T2b)', () => {
  const on = (sentence) => findClaims({ title: 'Enbrel standard response', body: `<p>${sentence}</p>` }, catalog).map((c) => c.raw);
  assert.deepEqual(on('Old messages expire after 7 days.'), []);
  assert.deepEqual(on('The portal link expires in 7 days.'), []);
  assert.deepEqual(on('Since the certificates are expired within 90 days, renewal is automatic.'), []);
  assert.deepEqual(on('The retention period can be between 1 minute and 14 days.'), []);
  // The clause names a medicine, a form or a product: still a storage number.
  assert.deepEqual(on('Once out of the fridge, the syringe expires after 30 days, whatever the portal says.'), ['30 days']);
  assert.deepEqual(on('Enbrel may be kept at room temperature for 30 days; log the date.'), ['30 days']);
  assert.deepEqual(on('Store at room temperature for up to 30 days.'), ['30 days'], 'no non-medicine word: kept');
  assert.deepEqual(findClaims({ title: 'Notes', body: '<p>Log: Humira kept at room temperature for 14 days.</p>' }, catalog).map((c) => c.raw), ['14 days']);
});

test('"failure-injection" and "dependency injection" do not make a software page about medicines (T2)', () => {
  const page = (body) => findClaims({ title: 'Design notes', body }, catalog).map((c) => c.raw);
  assert.deepEqual(page('<p>The sketch is kept for shape. A realistic GA is 12-18 months, gated by failure-injection tests.</p>'), []);
  assert.deepEqual(page('<p>Caches are kept for 7 days; we use dependency injection.</p>'), []);
  assert.deepEqual(page('<p>Caches are kept for 7 days; see the SQL injection notes.</p>'), []);
  assert.deepEqual(page('<p>After the injection, the pen may be kept at room temperature for 28 days.</p>'), ['28 days']);
});
