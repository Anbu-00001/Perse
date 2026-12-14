import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { errorLine, logged } from '../src/app/errlog.js';

test('a failed handler logs one line with no quoted text, then throws the same error', async () => {
  const lines = [];
  const e = new Error('Confluence returned 404 for page 42: "Prolia prefilled syringe: use within 14 days"');
  await assert.rejects(logged('rovoApplyFix', async () => { throw e; }, (l) => lines.push(l)), (x) => x === e);
  assert.deepEqual(lines, ['rovoApplyFix failed: Error: Confluence returned 404 for page 42: "…"']);
  assert.equal(await logged('ok', async () => 7, (l) => lines.push(l)), 7);
  assert.equal(lines.length, 1);
  assert.ok(errorLine('x', new Error('a'.repeat(500))).length < 200);
});

test('every handler the manifest calls goes through logged()', () => {
  const src = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  for (const fn of ['rovoCheckText', 'rovoAnswerQuestion', 'rovoPageFindings', 'rovoSpaceFindings', 'rovoPrepareFix', 'rovoApplyFix', 'rovoWriteChart', 'onPageEvent', 'checkWorker', 'labelWatch']) {
    assert.match(src, new RegExp(`logged\\('${fn}'`), fn);
  }
  assert.match(src, /const define = \(name, fn\) => resolver\.define\(name, \(req\) => logged\(name, \(\) => fn\(req\)\)\);/);
  assert.doesNotMatch(src, /resolver\.define\('/);
});
