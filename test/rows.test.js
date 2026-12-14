import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rowLine, staleNote } from '../src/frontend/rows.js';
import { headline } from '../src/frontend/summary.js';

const stale = {
  raw: '14 days', days: 14, labelDays: 30, verdict: 'stale', direction: 'stricter_than_label', code: 'DIFFERS_FROM_LABEL',
  label: { version: 186 }, since: { lastRight: { version: 178, date: 'Mar 18, 2024' }, firstWrong: { version: 180, date: 'May 12, 2025', days: 30 } },
};

test('an overview row with a known changing version is one line: the change and the version', () => {
  assert.equal(rowLine(stale), '14 days → 30 days · label version 180, May 12, 2025');
});

test('without a changing version, or once a person resolved it, the row keeps the headline', () => {
  const { since, ...noSince } = stale;
  assert.equal(rowLine(noSince), headline(noSince));
  const resolved = { ...stale, resolved: { outcome: 'right' } };
  assert.equal(rowLine(resolved), headline(resolved));
});

test('the overview uses the one-line row, not headline plus Why plus When written', () => {
  const src = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  assert.match(src, /key: 'what', content: `\$\{where\[i\] \?\? ''\}\$\{rowLine\(f\)\}`/);
  assert.doesNotMatch(src, /Why: \$\{reasonOf\(f\)\}/);
});

test('when DailyMed could not be read, the Why panel still says which copy answered', () => {
  const msg = 'Out of date: the page matched label version 178. DailyMed could not be read just now, so this used Perse\'s dated copy of DailyMed, built on 2026-12-10. Perse will check again in 15 minutes.';
  assert.equal(staleNote({ ...stale, message: msg, labelStale: { fromCopy: true } }), "DailyMed could not be read just now, so this used Perse's dated copy of DailyMed, built on 2026-12-10. Perse will check again in 15 minutes.");
  assert.equal(staleNote({ ...stale, message: msg }), null);
  assert.match(staleNote({ ...stale, labelStale: { fromCopy: true } }), /stored copy/);
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(byline, /changed:[\s\S]*?\{staleNote\(f\) \? <Text>\{staleNote\(f\)\}<\/Text> : null\}[\s\S]*?\) : <Text>\{f\.message\}<\/Text>\}/);
});
