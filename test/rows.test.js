import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inPlaces, rowLine, staleNote, startLine } from '../src/frontend/rows.js';
import { askSpace, ASK_PAGE } from '../src/frontend/agent.js';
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

test('the Label changes tab says when the daily watch last ran before anything else it lists', () => {
  const src = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  const lastRun = src.indexOf('`Last run ${new Date(data.watch.at)');
  assert.ok(lastRun > 0 && lastRun < src.indexOf('(data.reopened ?? []).length') && lastRun < src.indexOf('Label changes behind out-of-date numbers'));
});

test('the popup says whether the out-of-date numbers were wrong from the first day', () => {
  const w = (relation, exact = true) => ({ ...stale, written: { relation, exact } });
  const born = w('after_change'), later = w('before_change');
  assert.equal(startLine([born]), 'The out-of-date number was already wrong the day it was written: the label had changed before.');
  assert.equal(startLine([born, born]), 'Both out-of-date numbers were already wrong the day they were written: the label had changed before.');
  assert.equal(startLine([born, born, born]), 'All 3 out-of-date numbers were already wrong the day they were written: the label had changed before.');
  assert.equal(startLine([later]), 'The out-of-date number was right when written: the label changed after.');
  assert.equal(startLine([born, later, later]), '1 of 3 out-of-date numbers was already wrong the day it was written: the label had changed before. 2 of 3 out-of-date numbers were right when written: the label changed after.');
  assert.equal(startLine([{ ...born, fixed: { from: '14 days' } }]), null, 'a fixed number is no longer out of date');
  assert.equal(startLine([w('after_change', false)]), null, 'a date known only as "by" proves nothing about the first day');
  assert.equal(startLine([{ ...born, verdict: 'current' }]), null);
  assert.equal(startLine(undefined), null);
  assert.equal(inPlaces(2), 'in both places');
  assert.equal(inPlaces(6), 'in all 6 places');
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(byline, /Use the label's \{showDays\(f\.labelDays\)\}\{n > 1 \? ` \$\{inPlaces\(n\)\}` : ''\}<\/Button>/);
  assert.match(byline, /\{startLine\(rec\.findings\) \? <Text>\{startLine\(rec\.findings\)\}<\/Text> : null\}/);
});

test('after the sample, the overview offers the Perse agent with the space already named', () => {
  assert.equal(askSpace('MEDINFO').prompt, 'What is out of date in the Confluence space MEDINFO? Check its storage numbers against the FDA label.');
  assert.deepEqual([askSpace('X').type, askSpace('X').agentKey, ASK_PAGE.agentKey], ['forge', 'perse-agent', 'perse-agent']);
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  assert.match(manifest, /rovo:agent:\s+- key: perse-agent\n/, 'the key the button opens is the agent the manifest ships');
  const src = readFileSync(new URL('../src/frontend/overview.jsx', import.meta.url), 'utf8');
  assert.match(src, /out\?\.ok && rovoOn && out\.spaceKey \? .*rovo\.open\(askSpace\(out\.spaceKey\)\)/);
});

test('a long message is cut at a clause in the site table; the popup keeps all of it', () => {
  const long = { raw: '30 days', verdict: 'needs_manual_verification', message: '30 days is right only for single-dose prefilled syringe, SureClick, single-dose vial, cartridge; the label gives 14 days for dose tray, multiple-dose vial. Name the form.' };
  assert.ok(headline(long).length > 130);
  assert.equal(rowLine(long), '30 days is right only for single-dose prefilled syringe, SureClick, single-dose vial, cartridge …');
  const noStop = { ...long, message: `${'word '.repeat(40)}end` };
  assert.ok(rowLine(noStop).length <= 132);
  assert.match(rowLine(noStop), /word …$/);
});
