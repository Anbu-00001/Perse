import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from '@babel/parser';

// The UI files are JSX, which no other test loads: a syntax error there would
// only show at deploy. Parse each one.
test('every UI file parses as JSX', () => {
  const dir = new URL('../src/frontend/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.jsx'));
  assert.ok(files.length >= 2);
  for (const f of files) {
    assert.doesNotThrow(() => parse(readFileSync(new URL(f, dir), 'utf8'), { sourceType: 'module', plugins: ['jsx'] }), f);
  }
});

test('the byline\'s "Ask the Perse agent" opens the agent the manifest declares, only where Rovo is on', () => {
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  const [, key, name] = manifest.match(/rovo:agent:\n\s+- key: (\S+)\n\s+name: (.+)\n/);
  assert.match(byline, new RegExp(`agentKey: '${key}', agentName: '${name.trim()}'`));
  assert.match(byline, /rovo\.isEnabled\(\)\.then\(\(x\) => setOn\(x === true\)\)/);
  assert.match(byline, /\{rovoOn \? <AskAgent \/> : null\}/);
  assert.match(byline, /if \(!data \|\| rovoOn === null\) return <Spinner/, 'the popup waits for the Rovo check, so nothing moves after it is drawn');
});
