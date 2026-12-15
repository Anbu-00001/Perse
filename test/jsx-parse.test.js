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
  const agent = readFileSync(new URL('../src/frontend/agent.js', import.meta.url), 'utf8');
  assert.match(agent, new RegExp(`agentKey: '${key}', agentName: '${name.trim()}'`));
  assert.match(byline, /rovo\.open\(ASK_PAGE\)/);
  assert.match(byline, /rovo\.isEnabled\(\)\.then\(\(x\) => setOn\(x === true\)\)/);
  assert.match(byline, /\{rovoOn \? <AskAgent \/> : null\}/);
  assert.match(byline, /if \(!data \|\| rovoOn === null\) return <Spinner/, 'the popup waits for the Rovo check, so nothing moves after it is drawn');
});

test('a card\'s headline sits in its own Text, so a long one wraps inside the panel', () => {
  // 2026-12-10: as a bare item of the Lozenge row, RYSTIGGO's "Too warm: ...
  // up to 77°F (25°C). 8 days -> the label says 20 days." ran past the edge.
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(byline, /<Text><Strong>\{headline\(f\)\}<\/Strong><\/Text>/);
  assert.doesNotMatch(byline, /<\/Lozenge>\s*<Strong>\{headline\(f\)\}/);
});

test('every row in the byline popup may wrap, so nothing pushes the popup wider than its frame', () => {
  // 2026-12-10: the popup still showed a sideways scrollbar after the headline fix.
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  const rows = byline.match(/<Inline\b[^>]*>/g);
  assert.ok(rows.length >= 10);
  for (const r of rows) assert.match(r, /shouldWrap/, r);
});

test('Why leads with the two label sentences when the changing version is known, not the message that repeats the headline', () => {
  // Plan 2026-12-14 item 4: BLIND-12 marked "a lot of text"; the message restated the headline.
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(byline, /\{f\.since && !f\.slim \? \(\s*<Stack[\s\S]*?when the page was right[\s\S]*?changed:[\s\S]*?\) : <Text>\{f\.message\}<\/Text>\}/);
  assert.ok(byline.indexOf('when the page was right') < byline.indexOf('Label versions read:'), 'label sentences come before the version strip');
  assert.equal(byline.match(/when the page was right/g).length, 1, 'the sentences are shown once');
});
