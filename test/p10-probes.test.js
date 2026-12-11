// P10 (2026-12-06): Confluence's "Ask Rovo" wrote patient FAQs for six
// medicines; Perse's byline flagged every wrong number. One card, Rystiggo
// "8 days, up to 30°C (86°F)", had no fix button and did not say why on the
// card: the label's 20 days would still leave 86°F, warmer than the label's
// 77°F. The reason is now on the card, in words a reader can act on.
// The rows below are Rovo's run-2 table, word for word. Offline label copy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describe } from '../src/app/rovo.js';
import { ownerComment } from '../src/app/notify.js';
import { stateOf, headline } from '../src/frontend/summary.js';
import { readFileSync } from 'node:fs';
import { labelService } from '../src/app/labels.js';
import { checkPage, stillWrong } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

const catalog = buildCatalog(defaultCatalog);
const offline = () => labelService({ store: memoryStore(), fetch: async () => { throw new Error('offline'); }, copy });
const row = (a, b) => `<tr><td><p>${a}</p></td><td><p>${b}</p></td></tr>`;
const table = (rows) => `<table><tbody><tr><th><p>Medicine</p></th><th><p>Room temperature limit</p></th></tr>${rows.join('')}</tbody></table>`;
const check = async (body) => (await checkPage({ pageId: 'p', title: 'Patient FAQ', body }, { catalog, labels: offline(), store: memoryStore(), now: () => Date.parse('2026-12-06T03:00:00Z') })).findings;

test('Rovo run 2, word for word: the wrong numbers are wrong, the right ones right', async () => {
  const f = await check(table([
    row('Enbrel prefilled syringe', '14 days, up to 25°C (77°F)'),
    row('Prolia', '14 days, up to 25°C (77°F)'),
    row('Xgeva', '30 days, up to 25°C (77°F)'),
    row('Opened Toujeo SoloStar pen', '56 days, below 30°C (86°F)'),
    row('Sublocade', '84 days (12 weeks), up to 30°C (86°F)'),
    row('Rystiggo unopened vial', '8 days, up to 30°C (86°F)'),
  ]));
  const by = Object.fromEntries(f.map((x) => [x.product?.name?.toUpperCase(), x]));
  assert.equal(by.ENBREL.verdict, 'stale');
  assert.equal(by.PROLIA.verdict, 'stale');
  assert.equal(by.XGEVA.verdict, 'current');
  assert.equal(by.TOUJEO.verdict, 'current');
  assert.equal(by.SUBLOCADE.verdict, 'current');
  assert.equal(by.RYSTIGGO.verdict, 'not_in_label');
  assert.equal(by.RYSTIGGO.labelDays, 20);
  assert.equal(by.RYSTIGGO.fixBlocked, 'Change it by hand: with 20 days in its place, the sentence would still allow a warmer room than the label does.');
  assert.equal(by.PROLIA.fixBlocked, undefined, '14 days at 77°F becomes 30: the fix is offered');
  // Too few days and too warm a room: the room is a risk to the patient, and risk wins over waste.
  assert.equal(stateOf(by.RYSTIGGO), 'risk');
  assert.match(by.RYSTIGGO.message, /The page also allows up to 86°F \(30°C\); the label line for this form allows up to 77°F \(25°C\)/);
  assert.equal(stateOf(by.PROLIA), 'waste', 'too few days at a room the label allows stays waste');
  // The card names the danger first: the room, then the days.
  assert.match(headline(by.RYSTIGGO), /^Too warm: the page allows up to 86°F \(30°C\); the label, up to 77°F \(25°C\)\. 8 days → the label says 20 days/);
  assert.doesNotMatch(headline(by.PROLIA), /Too warm/, 'a room the label allows is not mentioned');
});

test('the reason a fix is not offered is in plain words for each case', () => {
  assert.match(stillWrong(30, 'needs_manual_verification'), /^Change it by hand: with 30 days in its place, Perse still could not tell which label line/);
  assert.match(stillWrong(30, 'right_for_another_line'), /number for another form or condition\.$/);
  assert.match(stillWrong(30, 'stale'), /would still not match the label\.$/);
});

test('the card shows the reason where the fix button would be, not only under Why', () => {
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  const shown = byline.indexOf('{f.fixBlocked && !mode ? <Text>{f.fixBlocked}</Text> : null}');
  assert.ok(shown > 0, 'the reason is on the card');
  assert.ok(shown < byline.indexOf('{open ? ('), 'it comes before the Why block');
  assert.equal(byline.split('f.fixBlocked}</Text>').length, 2, 'and is said once');
});

test('Rovo and the owner note call too few days in too warm a room a risk, and still say the waste', async () => {
  const f = (await check(table([row('Rystiggo unopened vial', '8 days, up to 30°C (86°F)')]))).filter((x) => x.product?.name?.toUpperCase() === 'RYSTIGGO');
  assert.equal(f.length, 1);
  const said = describe(f);
  assert.match(said, /kept warmer than the label allows/, said);
  const note = ownerComment(f);
  assert.match(note, /patient risk: medicine kept warmer than the label allows/, note);
  assert.match(note, /waste: good medicine thrown away early/, note);
});

test('too many days is the risk itself: the card does not lead with the room', () => {
  const temperature = { page: '86°F (30°C)', label: '77°F (25°C)' };
  assert.equal(headline({ raw: '60 days', verdict: 'stale', labelDays: 30, direction: 'looser_than_label', temperature }), '60 days → the label says 30 days.');
  assert.match(headline({ raw: '8 days', verdict: 'not_in_label', labelDays: 20, direction: 'stricter_than_label', temperature }), /^Too warm/);
});
