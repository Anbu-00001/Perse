import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rowLine } from '../src/frontend/rows.js';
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
