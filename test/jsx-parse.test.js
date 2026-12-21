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

test('no source file uses a name it does not declare or import', () => {
  // Review 28: byline.jsx called notShownLine without importing it, so the popup of a page with more
  // than 120 numbers would have crashed. Nothing else loads the UI files.
  const GLOBALS = new Set('console Object Array Map Set WeakMap WeakSet Date Number String Boolean JSON Math Promise RegExp Error RangeError Infinity undefined NaN encodeURIComponent decodeURIComponent setTimeout clearTimeout setInterval clearInterval structuredClone URL AbortSignal AbortController TextDecoder TextEncoder Uint8Array Symbol parseInt parseFloat isNaN Intl globalThis process Buffer fetch arguments'.split(' '));
  const root = new URL('../src/', import.meta.url);
  const files = readdirSync(root, { recursive: true }).filter((f) => /\.jsx?$/.test(f));
  assert.ok(files.length >= 50);
  const missing = [];
  for (const f of files) {
    const declared = new Set(), used = [];
    const bind = (n) => {
      if (n?.type === 'Identifier') declared.add(n.name);
      for (const x of [n?.argument, n?.left, n?.value, ...(n?.properties ?? []), ...(n?.elements ?? [])]) if (x && n.type !== 'Identifier') bind(x);
    };
    const walk = (n, parent, key) => {
      if (/^Import(?:Default|Namespace)?Specifier$/.test(n.type)) { declared.add(n.local.name); return; }
      if (n.type === 'VariableDeclarator' || n.type === 'ClassDeclaration' || (/Function/.test(n.type) && n.id)) bind(n.id);
      if (/Function|Method/.test(n.type)) n.params?.forEach(bind);
      if (n.type === 'CatchClause') bind(n.param);
      const label = (/Member/.test(parent?.type) && key === 'property') || (/^Object(?:Property|Method)$/.test(parent?.type) && key === 'key');
      if (n.type === 'Identifier' && !(label && !parent.computed) && !/^(?:Export|Import|Labeled|Break|Continue)/.test(parent.type)) used.push(n);
      if (n.type === 'JSXIdentifier' && /^JSX(?:Opening)?Element$/.test(parent.type) && /^[A-Z]/.test(n.name)) used.push(n);
      for (const [k, v] of Object.entries(n)) {
        if (/^(?:loc|extra)$|Comments$/.test(k)) continue;
        for (const x of Array.isArray(v) ? v : [v]) if (typeof x?.type === 'string') walk(x, n, k);
      }
    };
    walk(parse(readFileSync(new URL(f, root), 'utf8'), { sourceType: 'module', plugins: ['jsx', 'importAttributes'] }).program, null);
    for (const n of used) if (!declared.has(n.name) && !GLOBALS.has(n.name)) missing.push(`${f}:${n.loc.start.line} ${n.name}`);
  }
  assert.deepEqual(missing, []);
});

test('the byline\'s "Ask the Perse agent" opens the agent the manifest declares, only where Rovo is on', () => {
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  const [, key, name] = manifest.match(/rovo:agent:\n\s+- key: (\S+)\n\s+name: (.+)\n/);
  const agent = readFileSync(new URL('../src/frontend/agent.js', import.meta.url), 'utf8');
  assert.match(agent, new RegExp(`agentKey: '${key}', agentName: '${name.trim()}'`));
  assert.match(byline, /rovo\.open\(request\)/);
  assert.match(byline, /rovo\.isEnabled\(\)\.then\(\(x\) => setOn\(x === true\)\)/);
  assert.match(byline, /\{rovoOn \? <AskAgent findings=\{rec\.findings\} \/> : null\}/);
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
  // Plan 2026-12-14 item 4: review 12 marked "a lot of text"; the message restated the headline.
  const byline = readFileSync(new URL('../src/frontend/byline.jsx', import.meta.url), 'utf8');
  assert.match(byline, /\{f\.since && !f\.slim \? \(\s*<Stack[\s\S]*?when the page was right[\s\S]*?changed:[\s\S]*?\) : <Text>\{f\.message\}<\/Text>\}/);
  assert.ok(byline.indexOf('when the page was right') < byline.indexOf('Label versions read:'), 'label sentences come before the version strip');
  assert.equal(byline.match(/when the page was right/g).length, 1, 'the sentences are shown once');
});
