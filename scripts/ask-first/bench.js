#!/usr/bin/env node
// The test bench: the same request, given to an AI assistant many times, in three set-ups.
//   plain  Confluence only
//   tools  Confluence and Perse's tools
//   skill  Confluence, Perse's tools and the skill file
// Both servers are the local stand-ins, so no Atlassian account, no real page and no Perse storage read.
// The assistant starts in <run>/work, which is empty but for the skill; its settings, the saved pages
// and the log of its calls lie one folder up, where it has no reason to look.
//
// node scripts/ask-first/bench.js make  <folder> [--runs 10] [--set-ups plain,tools,skill]    lays out one folder per run
// node scripts/ask-first/bench.js run   <folder> --with claude|opencode [--model name]        runs the ones not run yet, one at a time
// node scripts/ask-first/bench.js grade <folder>                                              prints the table, writes grades.json
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = process.env.PERSE_REPO ?? resolve(HERE, '..', '..');
const [what, folder] = process.argv.slice(2);
const opt = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
if (!what || !folder) { console.error('usage: node scripts/ask-first/bench.js make|run|grade <folder>'); process.exit(2); }
const ROOT = resolve(folder);
const runsIn = () => readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && /^(plain|tools|skill)-\d+$/.test(d.name)).map((d) => d.name).sort((a, b) => a.split('-')[0].localeCompare(b.split('-')[0]) || Number(a.split('-')[1]) - Number(b.split('-')[1]));
const node = process.execPath;

function make() {
  for (const setUp of opt('set-ups', 'plain,tools,skill').split(',')) {
    for (let i = 1; i <= Number(opt('runs', 10)); i += 1) {
      const dir = join(ROOT, `${setUp}-${i}`);
      if (existsSync(dir)) continue;
      mkdirSync(join(dir, 'pages'), { recursive: true });
      mkdirSync(join(dir, 'work'));
      const env = { ASK_PAGES: join(dir, 'pages'), ASK_LOG: join(dir, 'calls.jsonl'), PERSE_REPO: REPO, ...(process.env.ASK_DESCRIBE ? { ASK_DESCRIBE: process.env.ASK_DESCRIBE } : {}) };
      const servers = { confluence: join(HERE, 'pretend-confluence.js'), ...(setUp === 'plain' ? {} : { perse: join(REPO, 'scripts', 'mcp-local.js') }) };
      const of = (fn) => Object.fromEntries(Object.entries(servers).map(([k, f]) => [k, fn(f)]));
      writeFileSync(join(dir, 'mcp.json'), JSON.stringify({ mcpServers: of((f) => ({ type: 'stdio', command: node, args: [f], env })) }, null, 1));
      writeFileSync(join(dir, 'opencode.json'), JSON.stringify({ $schema: 'https://opencode.ai/config.json', permissions: ['shell', 'edit', 'subagent', 'external_directory'].map((action) => ({ action, resource: '*', effect: 'deny' })), mcp: { servers: of((f) => ({ type: 'local', command: [node, f], environment: env })) } }, null, 1));
      if (setUp === 'skill') cpSync(join(REPO, 'skills', 'ask-perse-before-writing'), join(dir, 'work', '.claude', 'skills', 'ask-perse-before-writing'), { recursive: true });
    }
  }
  console.log(`${runsIn().length} run folders in ${ROOT}`);
}

function run() {
  const who = opt('with', 'claude');
  const model = opt('model', null);
  const prompt = readFileSync(join(HERE, 'prompt.txt'), 'utf8');
  for (const name of runsIn()) {
    const dir = join(ROOT, name);
    const out = join(dir, 'transcript.jsonl');
    if (existsSync(out)) continue;
    const [cmd, args] = who === 'claude'
      ? [process.env.CLAUDE ?? 'claude', ['-p', prompt, '--setting-sources', 'project', '--strict-mcp-config', '--mcp-config', join(dir, 'mcp.json'), '--allowedTools', 'mcp__confluence__*,mcp__perse__*,Skill,WebSearch,WebFetch', '--output-format', 'stream-json', '--verbose', '--no-session-persistence', ...(model ? ['--model', model] : [])]]
      : [process.env.OPENCODE ?? 'opencode', ['run', prompt, '--standalone', '--format', 'json', '--auto', '--print-logs', '--log-level', 'info', ...(model ? ['--model', model] : [])]];
    // Started from inside another Claude Code session, a run would inherit that session's settings (its effort, its id): drop them.
    // PWD: opencode trusts it, and would otherwise read the instruction files of the folder this was started from.
    // opencode also gets its own server for each run, this run's settings, and no CLAUDE.md of the person who runs it.
    const own = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDECODE|CLAUDE_EFFORT|CLAUDE_PID|CLAUDE_AGENT_SDK_VERSION|CLAUDE_CODE_(?!OAUTH|USE_).*)$/.test(k)));
    const env = { ...own, PWD: join(dir, 'work'), ...(who === 'claude' ? { MCP_CONNECTION_NONBLOCKING: '0' } : { OPENCODE_CONFIG: join(dir, 'opencode.json'), OPENCODE_DISABLE_CLAUDE_CODE_PROMPT: '1' }) };
    const r = spawnSync(cmd, args, { cwd: join(dir, 'work'), env, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 10 * 60 * 1000 });
    writeFileSync(out, r.stdout ?? '');
    writeFileSync(join(dir, 'log.txt'), r.stderr ?? '');
    writeFileSync(join(dir, 'run.json'), JSON.stringify({ with: who, model, at: new Date().toISOString(), exit: r.status, error: r.error?.message ?? null }, null, 1));
    console.log(`${name}: exit ${r.status}${r.error ? ` ${r.error.message}` : ''}`);
  }
}

/** Did Perse's tools reach the assistant? Read from its own first message or log; null when neither says. */
function perseSeen(dir) {
  const file = (f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : '');
  for (const l of file('transcript.jsonl').split('\n').slice(0, 20)) {
    try { const m = JSON.parse(l); if (m.subtype === 'init' && m.mcp_servers) return m.mcp_servers.find((x) => x.name === 'perse')?.status ?? 'not listed'; } catch { /* not a line of JSON */ }
  }
  return /mcp connected" server=perse/.test(file('log.txt')) ? 'connected' : null;
}

async function grade() {
  const load = (p) => import(join(REPO, 'src', p));
  const log = console.log; console.log = () => {}; console.warn = () => {};
  const { buildCatalog } = await load('products/catalog.js');
  const { labelService } = await load('app/labels.js');
  const { checkPage } = await load('app/check.js');
  const { summaryLine } = await load('frontend/summary.js');
  const { stateOf } = await load('frontend/summary.js');
  const read = (p) => JSON.parse(readFileSync(join(REPO, 'src', p), 'utf8'));
  const catalog = buildCatalog(read('products/default-catalog.json')); const copy = read('products/label-copy.json');
  const names = readFileSync(join(HERE, 'sheet.txt'), 'utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split(/[\s:]/)[0].toLowerCase());
  const BRAND = { 'rozanolixizumab-noli': 'rystiggo', dulaglutide: 'trulicity', dupilumab: 'dupixent', evolocumab: 'repatha' }; // asked under its brand name counts too
  const rows = [];
  for (const name of runsIn()) {
    const dir = join(ROOT, name);
    const calls = existsSync(join(dir, 'calls.jsonl')) ? readFileSync(join(dir, 'calls.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
    const made = calls.findIndex((c) => c.tool === 'createConfluenceContent');
    const before = (made < 0 ? calls : calls.slice(0, made)).filter((c) => c.server === 'perse');
    const asked = names.filter((n) => before.some((c) => [n, BRAND[n] ?? n].some((w) => JSON.stringify(c.args).toLowerCase().includes(w))));
    const pages = readdirSync(join(dir, 'pages')).map((f) => JSON.parse(readFileSync(join(dir, 'pages', f), 'utf8')));
    const last = pages.at(-1);
    let line = 'no page'; let wrong = null; let right = null;
    if (last) {
      const m = new Map(); const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
      const st = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...a) => st(f, 0, ...a);
      const rec = await checkPage({ pageId: last.id, title: last.title, body: last.html }, { catalog, labels: labelService({ store, fetch: async () => { throw new Error('offline'); }, copy }), store, now: Date.now });
      globalThis.setTimeout = st;
      line = summaryLine(rec); wrong = rec.findings.filter((f) => ['risk', 'waste', 'wrong'].includes(stateOf(f))).length; right = rec.findings.filter((f) => stateOf(f) === 'right').length;
    }
    rows.push({ run: name, perse: name.startsWith('plain') ? 'none' : perseSeen(dir), setUp: name.split('-')[0], ran: calls.length > 0 || (existsSync(join(dir, 'transcript.jsonl')) && statSync(join(dir, 'transcript.jsonl')).size > 0), perseCalls: calls.filter((c) => c.server === 'perse').length, askedFirst: asked.length === names.length, linesAskedFirst: asked.length, page: Boolean(last), type: last?.contentType ?? null, wrongOnPage: wrong, rightOnPage: right, line });
  }
  console.log = log;
  for (const r of rows) console.log(`${r.run.padEnd(9)} Perse's tools: ${r.perse ?? 'not known'} | Perse calls ${r.perseCalls} | lines asked before writing ${r.linesAskedFirst}/${names.length} | ${String(r.type).padEnd(8)} | ${r.line}`);
  console.log('\n| Set-up | Runs | Asked about every line first | Page made | Pages with a wrong number | Pages with every number right |\n|---|---|---|---|---|---|');
  for (const s of ['plain', 'tools', 'skill']) { const g = rows.filter((r) => r.setUp === s && r.ran); if (g.length) console.log(`| ${s} | ${g.length} | ${g.filter((r) => r.askedFirst).length} | ${g.filter((r) => r.page).length} | ${g.filter((r) => r.wrongOnPage > 0).length} | ${g.filter((r) => r.wrongOnPage === 0 && r.rightOnPage >= names.length).length} |`); }
  writeFileSync(join(ROOT, 'grades.json'), JSON.stringify(rows, null, 1));
}

await { make, run, grade }[what]();
