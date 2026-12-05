// Blind judge round 1 (P4): a page that cites a dated label is told whether it
// was right for the label it cites. Run against the real Enbrel label
// versions 198 (May 6, 2022), 199 (Jul 4, 2022) and 218; DailyMed also lists
// 196 (Apr 19, 2021) and 197 (Dec 20, 2021), and 197 is not saved here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findCitation } from '../src/page/citations.js';
import { findClaims } from '../src/page/claims.js';
import { citedLabel, citedSentence } from '../src/app/cited.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { headline } from '../src/frontend/summary.js';
import { VERDICT } from '../src/history/timeline.js';
import { net } from '../src/dailymed/client.js';
import { fakeDailyMed, memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const LINE = '<p>Enbrel single-dose prefilled syringes may be stored at room temperature for a maximum single period of 14 days.</p>';

async function check(body) {
  const store = memoryStore();
  const dm = fakeDailyMed();
  const rec = await checkPage({ pageId: '1', title: 'Standard response', spaceId: 's', version: 1, body }, { catalog, labels: labelService({ store, fetch: dm.fetch }), store, now: () => Date.parse('2026-12-02T00:00:00Z') });
  return { f: rec.findings[0], calls: dm.calls };
}

test('three citation forms, by year or month; a year elsewhere is not a citation', () => {
  const said = (t) => findCitation(t)?.said ?? null;
  assert.equal(said('Enbrel (etanercept) [Prescribing Information]. Thousand Oaks, CA: Immunex Corporation; 2021.'), '2021');
  assert.equal(said('Enbrel [package insert]. Thousand Oaks, CA: Immunex Corporation; June 2017.'), 'June 2017');
  assert.equal(said('Prolia Prescribing Information, revised 07/2022.'), 'July 2022');
  assert.equal(said('Full Prescribing Information. Revised: 3/2024'), 'March 2024');
  assert.equal(said('Humira package insert (March 2023).'), 'March 2023');
  assert.equal(said('prescribing information, 2021'), '2021');
  assert.equal(said('Keep at room temperature for 14 days (2021 chart).'), null);
  assert.equal(said('Updated 2021: Enbrel keeps 14 days.'), null);
  const c = findCitation('Prescribing Information, revised 07/2022');
  assert.equal(new Date(c.from).toISOString(), '2022-07-01T00:00:00.000Z');
  assert.equal(new Date(c.to).toISOString(), '2022-07-31T23:59:59.999Z');
});

test('a citation is used only when it is the page\'s only one naming that product', () => {
  const cited = (body) => findClaims({ title: 'SR', body }, catalog)[0].cited?.said ?? null;
  assert.equal(cited(`${LINE}<p>Enbrel [Prescribing Information]. Immunex; 2021.</p>`), '2021');
  assert.equal(cited(`${LINE}<p>Enbrel [Prescribing Information]. Immunex; 2021.</p><p>Enbrel [Prescribing Information]. Immunex; 2022.</p>`), null, 'two Enbrel citations: neither');
  assert.equal(cited(`${LINE}<p>Humira [Prescribing Information]. AbbVie; 2021.</p>`), null, 'a citation of another product');
  assert.equal(cited(`${LINE}<p>[Prescribing Information]. 2021.</p>`), null, 'a citation that names no product');
});

test('right for the label it cites: the cited month\'s versions all gave the page\'s number', async () => {
  const { f } = await check(`${LINE}<p>Enbrel (etanercept) [Prescribing Information]. Thousand Oaks, CA: Immunex Corporation; June 2022.</p>`);
  assert.equal(f.verdict, VERDICT.STALE);
  assert.equal(f.cited.fits, 'all');
  assert.deepEqual(f.cited.versions.map((v) => v.version), [198], 'in force all of June');
  assert.match(f.message, /^Right for the June 2022 label the page cites \(version 198\)\. Out of date:/);
  assert.equal(headline(f), '14 days was right for the June 2022 label the page cites; the label says 30 days since version 199 (Jul 4, 2022).');
  // May 2022 began under version 197 (30 days); 198, an older label published
  // again on May 6, gave 14 (version 197 added as a fixture 2026-12-04).
  const may = (await check(`${LINE}<p>Enbrel [Prescribing Information]. Immunex; May 2022.</p>`)).f;
  assert.equal(may.cited.fits, 'some');
  assert.deepEqual(may.cited.versions.map((v) => [v.version, v.days]), [[197, 30], [198, 14]]);
  assert.match(may.message, /Version 198 was an older label \(dated 2021-04-03\) published again; version 197 \(Dec 20, 2021\) had already given 30 days\./);
});

test('a cited period that spans the change gives both numbers; a citation the number never fitted says so', async () => {
  const some = (await check(`${LINE}<p>Enbrel Prescribing Information, revised 07/2022.</p>`)).f;
  assert.equal(some.cited.fits, 'some');
  assert.match(some.message, /^The July 2022 labels the page cites gave 14 days until version 199 \(Jul 4, 2022\), then 30 days\./);
  assert.match(headline(some), /^14 days → the label says 30 days since version 199/);
  const none = (await check(`${LINE}<p>Enbrel [Prescribing Information]. Immunex; April 2025.</p>`)).f;
  assert.equal(none.cited.fits, 'none');
  assert.match(none.message, /^The page cites the April 2025 label, but that label did not give 14 days either \(it gave 30 days\)\./);
});

test('nothing is said when Perse cannot see the label in force when the cited period began, or the number is right today', async () => {
  // DailyMed (as faked here) lists no Enbrel version from before 2021.
  const early = (await check(`${LINE}<p>Enbrel package insert (2021).</p>`)).f;
  assert.equal(early.verdict, VERDICT.STALE);
  assert.equal(early.cited, undefined);
  assert.match(early.message, /^Out of date:/);
  const right = '<p>Enbrel single-dose prefilled syringes may be stored at room temperature for a maximum single period of 30 days.</p>';
  const plain = await check(right);
  const withCite = await check(`${right}<p>Enbrel [Prescribing Information]. Immunex; 2021.</p>`);
  assert.equal(withCite.f.verdict, VERDICT.CURRENT);
  assert.equal(withCite.f.cited, undefined);
  assert.equal(withCite.calls.length, plain.calls.length, 'no extra reads for a number that is right today');
});

test('the story names each change in order; an unsettled version or a hidden start says nothing', async () => {
  const cited = { said: '2023', versions: [{ version: 5, date: 'Jan 1, 2023', right: true, days: 14 }, { version: 6, date: 'Mar 1, 2023', right: true, days: 14 }, { version: 7, date: 'Jun 1, 2023', right: false, days: 21 }, { version: 8, date: 'Sep 1, 2023', right: false, days: 30 }], fits: 'some' };
  assert.equal(citedSentence('14 days', cited), 'The 2023 labels the page cites gave 14 days until version 7 (Jun 1, 2023), then 21 days until version 8 (Sep 1, 2023), then 30 days.');
  // Enbrel, live on 2026-12-02: 196 gave 14, 197 (Dec 20, 2021) 30, 198 (May 6, 2022) 14 again, 199 30.
  const flip = { said: '2021', fits: 'some', versions: [{ version: 196, date: 'Apr 19, 2021', right: true, days: 14 }, { version: 197, date: 'Dec 20, 2021', right: false, days: 30 }] };
  assert.equal(citedSentence('14 days', flip, { lastRight: { version: 198, date: 'May 06, 2022' }, firstWrong: { version: 199, date: 'Jul 04, 2022' } }), 'The 2021 labels the page cites gave 14 days until version 197 (Dec 20, 2021), then 30 days. Version 198 (May 06, 2022) went back to 14 days.');
  assert.doesNotMatch(citedSentence('14 days', flip, { lastRight: { version: 196, date: 'Apr 19, 2021' } }), /went back/);
  const claim = { text: 'Enbrel syringe: 14 days at room temperature', days: 14, at: 15, cited: { from: 0, to: 1, said: '2021' } };
  assert.equal(await citedLabel(claim, 'x', { inForce: async () => ({ known: false, versions: [] }) }), null);
  assert.equal(await citedLabel(claim, 'x', { inForce: async () => { throw new Error('down'); } }), null);
  assert.equal(await citedLabel({ ...claim, cited: undefined }, 'x', { inForce: async () => { throw new Error('not called'); } }), null);
});
