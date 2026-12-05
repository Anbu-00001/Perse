import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Twelve mutant rules had gone stale by 2026-12-02 (their text no longer in
// the code), so they tested nothing. Every rule's text must appear exactly once.
// Rule lines look like: ('NAME', 'file', "old", "new"), one rule per line.
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const unescape = (s) => s.replace(/\\(n|\\|"|')/g, (_, c) => ({ n: '\n', '\\': '\\', '"': '"', "'": "'" })[c]);

// Skipped inside a mutant run: a mutated copy never holds its rule's old text,
// so this test would fail for every mutant and count it as caught.
test('every mutant rule names text that is in the code exactly once', { skip: process.env.PERSE_MUTANT === '1' }, () => {
  const src = read('scripts/mutants.py');
  const rules = [...src.matchAll(/^ \('([^']+)', '([^']+)', (r?)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'),/gm)];
  const total = (src.match(/^ \('/gm) ?? []).length;
  assert.equal(rules.length, total, 'every rule line is read');
  const stale = [];
  const names = new Set();
  for (const [, name, file, raw, quoted] of rules) {
    assert.ok(!names.has(name), `rule name used twice: ${name}`);
    names.add(name);
    const body = quoted.slice(1, -1);
    // As scripts/mutants.py reads it: after Python's escapes, every backslash-n left is a line break.
    const text = (raw ? body : unescape(body)).split('\\n').join('\n');
    const n = read(file).split(text).length - 1;
    if (n !== 1) stale.push(`${name} (${n})`);
  }
  assert.deepEqual(stale, []);
});
