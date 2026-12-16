// "What leaves the site" is said before the first check, and stays true.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEAVES } from '../src/frontend/leaves.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('both first screens say what leaves the site, and DailyMed is the only outside address', () => {
  assert.match(LEAVES, /DailyMed only a label's id and version number, never your page text/);
  for (const p of ['src/frontend/overview.jsx', 'src/frontend/byline.jsx']) assert.match(read(p), /\{LEAVES\}/, p);
  const external = read('manifest.yml').split('external:')[1].split(/^\S/m)[0];
  assert.deepEqual([...external.matchAll(/address: (\S+)/g)].map((m) => m[1]), ['dailymed.nlm.nih.gov']);
});
