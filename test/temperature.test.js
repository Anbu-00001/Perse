import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSpl, resolveClaim, STATUS } from '../src/resolver/index.js';
import { findCeilings, checkTemperature } from '../src/resolver/temperature.js';
import { labelService } from '../src/app/labels.js';
import { checkPage, bylineTitle } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { VERDICT, DIRECTION } from '../src/history/timeline.js';
import { headline, stateOf } from '../src/frontend/summary.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

const fx = (f) => readFileSync(new URL(`./fixtures/labels/${f}`, import.meta.url), 'utf8');
const APIDRA = parseSpl(fx('apidra-v28.xml'));
const ADMELOG = parseSpl(fx('admelog-v11.xml'));
const near = (cs) => cs.map((x) => Math.round(x.c));

test('room-temperature limits are read in either scale; fridge ranges are not limits', () => {
  assert.deepEqual(near(findCeilings('Store at 20°C to 25°C (68°F to 77°F)')), [25, 25]);
  assert.deepEqual(near(findCeilings('stored at room temp up to 86 F')), [30]);
  assert.deepEqual(near(findCeilings('After first use, keep at a temperature not to exceed 77°F (25°C).')), [25]);
  assert.deepEqual(near(findCeilings('keep your pen at a temperature cooler than 77°F')), [25]);
  assert.deepEqual(findCeilings('Store in the refrigerator at 36°F to 46°F (2°C to 8°C).'), []);
});

const SOLOSTAR_86 = 'Apidra SoloStar pen: once opened, keep at room temperature up to 86 F and discard after 28 days.';

test('right days, too warm: Apidra allows 77 °F, the page says 86 °F (a real 2025 chart error)', () => {
  assert.equal(resolveClaim({ text: SOLOSTAR_86, days: 28 }, APIDRA).status, STATUS.CURRENT);
  const t = checkTemperature({ text: SOLOSTAR_86 }, APIDRA);
  assert.equal(t.label, '77°F (25°C)');
  assert.equal(t.page, '86°F (30°C)');
  assert.match(t.quote, /77/);
});

test('the pump limit (98.6 °F) does not excuse a warm room limit for a pen', () => {
  assert.ok(APIDRA.lines.some((l) => /98\.6/.test(l.quote)), 'fixture has the pump line');
  assert.ok(checkTemperature({ text: SOLOSTAR_86 }, APIDRA));
});

test('no alarm when the label allows the page limit, or the page gives none', () => {
  assert.equal(checkTemperature({ text: 'Admelog pen: room temperature up to 86°F (30°C) for 28 days.' }, ADMELOG), null);
  assert.equal(checkTemperature({ text: 'Apidra SoloStar pen: room temperature, 28 days.' }, APIDRA), null);
  assert.equal(checkTemperature({ text: 'Apidra SoloStar pen: below 25°C for 28 days.' }, APIDRA), null);
});

test('in the app the finding is "too warm": it does not match the label, and it is patient risk', async () => {
  const m = new Map();
  const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); }, list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
  const fetch = async (url) => (url.includes('history.json')
    ? { ok: true, status: 200, json: async () => ({ data: { history: [{ spl_version: APIDRA.version, published_date: 'pub' }] }, metadata: { total_pages: 1 } }) }
    : { ok: true, status: 200, text: async () => fx('apidra-v28.xml') });
  const catalog = buildCatalog([{ key: 'apidra', setId: APIDRA.setId, names: ['Apidra'] }]);
  const rec = await checkPage({ pageId: '7', title: 'Insulin', spaceId: 's', version: 1, body: `<p>${SOLOSTAR_86}</p>` }, { catalog, labels: labelService({ store, fetch }), store });
  const f = rec.findings[0];
  assert.equal(f.verdict, VERDICT.WARMER_THAN_LABEL);
  assert.equal(f.direction, DIRECTION.LOOSER);
  assert.equal(f.temperature.label, '77°F (25°C)');
  assert.equal(bylineTitle(rec), "Perse: 1 doesn't match the label (1 patient risk)");
});

import { detectCondition } from '../src/resolver/conditions.js';

test('chart shorthand for room temperature is read as room temperature', () => {
  assert.equal(detectCondition('stored at room temp up to 86 F').temp, 'rt');
  assert.equal(detectCondition('Good for 10 days after opening or removing from refrigerator').temp, 'rt');
  assert.equal(detectCondition('25°C up to 14 days').temp, 'rt');
  assert.equal(detectCondition('Store in the refrigerator at 2°C to 8°C').temp, 'fridge');
});

// Found in review (2026-11-27): "Novolin R vial, opened: up to 86°F,
// 42 days" came out current. The vial row says 77 °F; 86 °F is the FlexPen's.
test('the matched line\'s own limit is used when it states one', () => {
  const NOVOLIN = { lines: [
    { quote: '10 mL multiple-dose vial | In-use (Opened) | 42 days up to 77°F (25°C)' },
    { quote: '3 mL single-patient-use FlexPen | In-use (Opened) | 28 days up to 86°F (30°C)' },
  ], nameText: '' };
  const vial = '10 mL multiple-dose vial | In-use (Opened) | 42 days up to 77°F (25°C)';
  const t = checkTemperature({ text: 'Novolin R vial, opened: up to 86°F, 42 days' }, NOVOLIN, [vial]);
  assert.ok(t, 'flagged');
  assert.match(t.page, /86°F/);
  assert.match(t.message, /the label line for this form allows up to 77°F/);
  assert.equal(checkTemperature({ text: 'Novolin R vial, opened: up to 77°F, 42 days' }, NOVOLIN, [vial]), null);
  assert.equal(checkTemperature({ text: 'Novolin R FlexPen, opened: up to 86°F, 28 days' }, NOVOLIN, [NOVOLIN.lines[1].quote]), null);
  assert.equal(checkTemperature({ text: 'Novolin R vial, opened: up to 86°F, 42 days' }, NOVOLIN), null, 'without the matched line, the old rule (any line) still applies');
});

// Found by scripts/selfcheck-temperature.js on real labels: "86 deg F" was
// not read as a temperature at all.
test('"deg" as the unit word', () => {
  assert.deepEqual(findCeilings('Room temperature (up to 86 deg F [30 deg C])').map((x) => Math.round(x.c)), [30], 'same as "up to 86°F [30°C]"');
  assert.deepEqual(findCeilings('store at 68 deg. F to 77 deg. F').map((x) => Math.round(x.c)), [25]);
});

// Found by scripts/selfcheck-temperature.js: "86 F", "86F", "86ºF" and
// "36 deg F to 46 deg F" were not read as room temperature / refrigerator.
test('room and fridge temperatures without a degree sign', () => {
  for (const t of ['stored at 86 F for 14 days', 'stored at 86F', 'kept at 30ºC']) assert.equal(detectCondition(t).temp, 'rt', t);
  assert.equal(detectCondition('keep at 36 deg F to 46 deg F').temp, 'fridge');
  assert.equal(detectCondition('30 Capsules per bottle').temp, null, '"30 C..." in a word is not a temperature');
});

test('chart condition words: ambient, CRT, 1st use', () => {
  assert.equal(detectCondition('ambient temperature: 14 days').temp, 'rt');
  assert.equal(detectCondition('store at CRT up to 30 days').temp, 'rt');
  assert.equal(detectCondition('Opened pens: room temp, 28 days').temp, 'rt', '"room temp" with no number');
  assert.equal(detectCondition('after 1st use discard after 28 days').use, 'in_use');
  assert.equal(detectCondition('before 1st use keep refrigerated').use, 'unopened');
});

test('too warm: the quote is a line about the page\'s own form, not the first warm line listed', () => {
  const t = checkTemperature({ text: 'Apidra SoloStar pen in use (opened), room temperature up to 86°F up to 28 days' }, APIDRA);
  assert.equal(t.label, '77°F (25°C)');
  assert.match(t.quote, /SoloStar/);
  assert.doesNotMatch(t.quote, /vial/);
  const v = checkTemperature({ text: 'Apidra vial, opened: room temperature up to 86°F, 28 days' }, APIDRA);
  assert.match(v.quote, /vial/);
});

// Review (2026-12-02): Apidra's own storage table,
// checked against Apidra's label, came out "too warm" because the vial cell also
// gives the pump's 98.6 °F (for 48 hours), and the warmest limit in the row won.
const APIDRA_TABLE = '<table><tbody><tr><th></th><th>Not in-use (unopened) Refrigerated (36°F-46°F [2°C-8°C])</th><th>Not in-use (unopened) Room Temperature (up to 77°F [25°C])</th><th>In-use (opened) (See temperature below)</th></tr>'
  + '<tr><td>10 mL multiple-dose vial</td><td>Until expiration date</td><td>28 days</td><td>28 days. The in-use time for multiple-dose vial is either 28 days at room temperature up to 77°F (25°C) or 48 hours in insulin pump up to 98.6°F (37°C). Refrigerated or room temperature</td></tr>'
  + '<tr><td>3 mL single-patient-use APIDRA SoloStar prefilled pen</td><td>Until expiration date</td><td>28 days</td><td>28 days, Room temperature (Do not refrigerate)</td></tr></tbody></table>';

test("a limit belongs to its own day count: the pump's 98.6 °F does not make the vial's 28 days too warm", async () => {
  const m = new Map();
  const store = { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); }, list: async (p) => [...m].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })) };
  const fetch = async (url) => (url.includes('history.json')
    ? { ok: true, status: 200, json: async () => ({ data: { history: [{ spl_version: APIDRA.version, published_date: 'pub' }] }, metadata: { total_pages: 1 } }) }
    : { ok: true, status: 200, text: async () => fx('apidra-v28.xml') });
  const catalog = buildCatalog([{ key: 'apidra', setId: APIDRA.setId, names: ['Apidra'] }]);
  const rec = await checkPage({ pageId: '8', title: 'Apidra storage', spaceId: 's', version: 1, body: APIDRA_TABLE }, { catalog, labels: labelService({ store, fetch }), store });
  assert.deepEqual(rec.findings.filter((f) => f.verdict === VERDICT.WARMER_THAN_LABEL).map((f) => f.excerpt), []);
  assert.ok(rec.findings.length >= 4, 'the table is still read');
});

test('a limit in its own cell still applies to every number in the row', () => {
  const text = 'Apidra SoloStar pen | Room temp: up to 86 F | Unopened at room temperature: 28 days | Opened: 28 days';
  for (const at of [text.indexOf('28 days'), text.lastIndexOf('28 days')]) {
    assert.equal(checkTemperature({ text, at }, APIDRA)?.page, '86°F (30°C)', `the 28 days at ${at}`);
  }
});

test("in one sentence, a limit goes with the nearest day count: the pump's 98.6 °F is the 48 hours'", () => {
  const text = 'Apidra vial: either 28 days at room temperature up to 77°F (25°C) or 48 hours in insulin pump up to 98.6°F (37°C).';
  assert.equal(checkTemperature({ text, at: text.indexOf('28 days') }, APIDRA), null);
});

const everyLabel = buildCatalog(defaultCatalog);
const oneLine = async (line) => {
  const m = new Map();
  const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const labels = labelService({ store, copy, fetch: async () => { throw new Error('offline'); } });
  return (await checkPage({ pageId: 'p', title: 'Team notes', body: `<p>${line}</p>` }, { catalog: everyLabel, labels, store })).findings;
};

// Review 25 (2026-12-19): "Which one?" for the days, and nothing about the 95°F.
test('too warm for every form is a patient risk even when the page does not say which form it means', async () => {
  for (const line of [
    'Mounjaro pens can be unrefrigerated for up to 21 days at up to 95°F.',
    'Mounjaro pens can be unrefrigerated for up to 30 days at up to 95°F.',
    'Mounjaro pens can be kept for up to 21 days below 35°C.',
    'Enbrel: may store at room temperature (up to 95°F) for up to 14 days.',
    'Humulin N: 31 days at room temperature up to 95°F.',
    // The label gives no number of days for this use, so its older versions are read first.
    'Trulicity pens after first use: 20 days at up to 95°F.',
  ]) {
    const [f, ...more] = await oneLine(line);
    assert.equal(more.length, 0);
    assert.equal(f.verdict, VERDICT.WARMER_THAN_LABEL, line);
    assert.equal(stateOf(f), 'risk', line);
    assert.equal(f.labelDays, null, 'no number is offered: which form is meant is still open');
    assert.match(headline(f), /^Too warm: the page allows up to 95°F \(35°C\); the label never allows more than (?:86°F \(30°C\)|77°F \(25°C\))\.$/);
  }
  const [f] = await oneLine('Mounjaro pens can be unrefrigerated for up to 21 days at up to 95°F.');
  assert.match(f.message, /the warmest the label allows anywhere is 86°F \(30°C\).*The number of days needs a look too: 21 days is right only for single-dose pen/);
  assert.ok(!/days match/.test(f.message));
});

test('within the label\'s warmest limit, an unclear form is still a question for a person', async () => {
  for (const line of ['Mounjaro pens can be unrefrigerated for up to 21 days at up to 86°F.', 'Mounjaro pens can be unrefrigerated for up to 21 days.', 'Enbrel: may store at room temperature (up to 77°F) for up to 14 days.']) {
    assert.equal((await oneLine(line))[0].verdict, VERDICT.NEEDS_MANUAL, line);
  }
});

test('too warm for every label a generic name could mean is a patient risk', async () => {
  for (const line of ['Adalimumab pens may be kept at room temperature up to 95°F for 14 days.', 'Insulin glargine pens: 28 days at up to 95°F.']) {
    const [f] = await oneLine(line);
    assert.equal(f.code, 'WRONG_FOR_EVERY_LABEL', line);
    assert.equal(stateOf(f), 'risk', line);
    assert.match(headline(f), /no label it could mean allows more than 86°F/);
  }
  const [a] = await oneLine('Adalimumab pens may be kept at room temperature up to 95°F for 14 days.');
  assert.match(a.message, /label: no warmer than 77°F/);
  assert.equal((await oneLine('Adalimumab pens may be kept at room temperature up to 77°F for 14 days.'))[0].code, 'PRODUCT_AMBIGUOUS');
});

test('a label that does not cover the page\'s strength says nothing about its temperature', async () => {
  const svc = labelService({ store: { get: async () => undefined, set: async () => {} }, copy, fetch: async () => { throw new Error('offline'); } });
  const toujeo = everyLabel.names.find((n) => n.name.toLowerCase() === 'toujeo').setId;
  const text = 'U-100 pen: 28 days at up to 95°F.';
  const v = await svc.verdict({ text, days: 28, raw: '28 days', at: text.indexOf('28') }, toujeo);
  assert.equal(v.current.code, 'PRODUCT_VARIANT_NOT_IN_LABEL');
  assert.equal(v.verdict, VERDICT.NEEDS_MANUAL);
});
