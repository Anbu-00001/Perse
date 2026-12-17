import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

// Every relative link in the documents a judge reads points at a file that exists
// (Aftermath kept a checked list of its evidence links; this is ours).
const DOCS = ['README.md', 'SECURITY.md', 'PRIVACY.md', 'docs/DETAILS.md', 'docs/EVIDENCE.md', 'docs/DECISIONS.md', 'docs/MCP-and-Rovo.md', 'docs/AUTOMATION.md', 'docs/MORE-WAYS.md'];

test('every relative link in the judge-facing documents points at a file in the repo', () => {
  const broken = [];
  for (const doc of DOCS) {
    const text = readFileSync(doc, 'utf8');
    for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1].split('#')[0];
      if (!target || /^[a-z]+:/i.test(target)) continue;
      if (!existsSync(join(dirname(doc), decodeURIComponent(target)))) broken.push(`${doc} -> ${m[1]}`);
    }
  }
  assert.deepEqual(broken, []);
});
