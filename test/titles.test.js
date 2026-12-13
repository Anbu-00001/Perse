// The byline title is the first thing a reader waits for. Its function must not
// load index.js or the 3.5 MB label copy on a cold start (JSM run, 2026-12-12).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function imports(entry) {
  const seen = new Set();
  const stack = [resolve(root, entry)];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    if (!f.endsWith('.js')) continue;
    for (const m of readFileSync(f, 'utf8').matchAll(/^\s*(?:import|export)[^'"]*from\s+['"](\.[^'"]+)['"]/gm)) stack.push(resolve(dirname(f), m[1]));
  }
  return [...seen].map((f) => f.slice(root.length + 1));
}

test('the byline title function has its own small entry module', () => {
  const manifest = readFileSync(resolve(root, 'manifest.yml'), 'utf8');
  assert.match(manifest, /- key: byline-props\n\s+handler: titles\.bylineProps\n/);
  const files = imports('src/titles.js');
  assert.ok(files.includes('src/app/check.js'), files.join(', '));
  assert.deepEqual(files.filter((f) => f.endsWith('.json') || f === 'src/index.js' || f.endsWith('handlers.js')), []);
});
