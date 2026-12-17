// A page record keeps the verdicts of the checker that made it; Perse checks a
// page again only when CHECKER_VERSION is raised. On 2026-12-05 the checker had
// changed many times since Dec 3 with the version left at 2, so pages checked
// earlier kept their old verdicts. This test fails whenever the code a verdict
// depends on changes and the version (with its fingerprint below) does not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { CHECKER_VERSION } from '../src/app/check.js';

const PINNED = { version: 58, fingerprint: 'eb9d338d13cabd01' };

export function checkerFiles(root = 'src/app/check.js') {
  const seen = new Set();
  // labels.js turns a match into the verdict (too warm, read by a person); check.js is handed it.
  const todo = [root, 'src/app/labels.js'];
  while (todo.length) {
    const f = normalize(todo.pop());
    if (seen.has(f) || !existsSync(f)) continue;
    seen.add(f);
    for (const m of readFileSync(f, 'utf8').matchAll(/from\s+'(\.[^']+)'/g)) todo.push(join(dirname(f), m[1]));
  }
  return [...seen, 'src/products/default-catalog.json'].sort();
}

export function fingerprint(files = checkerFiles()) {
  const h = createHash('sha256');
  for (const f of files) h.update(`${f}\n`).update(readFileSync(f, 'utf8').replace(/CHECKER_VERSION = \d+/, 'CHECKER_VERSION = N'));
  return h.digest('hex').slice(0, 16);
}

test('the checker version is the pinned one', () => {
  assert.equal(CHECKER_VERSION, PINNED.version, 'CHECKER_VERSION and PINNED.version differ: set both');
});

// Under the mutant runner every mutant changes the fingerprint, so this test
// would "kill" each one by itself and hide whether a real test catches it.
test('the checker version is raised whenever the checking code changes', { skip: process.env.PERSE_MUTANT === '1' }, () => {
  const now = fingerprint();
  assert.equal(now, PINNED.fingerprint, `The checking code changed (fingerprint ${now}). Raise CHECKER_VERSION in src/app/check.js by one, so pages are checked again, and set PINNED here to that version and this fingerprint.`);
});

test('the fingerprint covers the resolver, the claim finder and the catalog', () => {
  const files = checkerFiles();
  for (const f of ['src/resolver/resolve.js', 'src/page/claims.js', 'src/products/catalog.js', 'src/products/default-catalog.json', 'src/app/labels.js', 'src/resolver/temperature.js', 'src/resolver/reading.js']) assert.ok(files.includes(f), f);
});
