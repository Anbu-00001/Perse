// The local copy of Perse's MCP tools (scripts/mcp-local.js) and the test bench around it: the tools must be
// the ones manifest.yml puts on Atlassian's MCP server, and the answers must be the live ones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tools, call } from '../scripts/mcp-local.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const talk = (script, env, ...asked) => spawnSync(process.execPath, [path(script)], {
  encoding: 'utf8', env: { ...process.env, ...env },
  input: [{ method: 'initialize', params: { protocolVersion: '2025-06-18' } }, ...asked].map((m, i) => `${JSON.stringify({ jsonrpc: '2.0', id: i + 1, ...m })}\n`).join(''),
}).stdout.trim().split('\n').map((l) => JSON.parse(l));

test('the local tools carry the names, words and inputs manifest.yml gives the real ones', () => {
  const yml = read('manifest.yml');
  assert.deepEqual(tools.map((t) => t.name), ['answer-storage-question', 'check-storage-text', 'page-storage-findings', 'prepare-storage-fix']);
  for (const t of tools) {
    assert.ok(t.description.length > 40 && yml.includes(`description: ${t.description}\n`), t.name);
    for (const [k, v] of Object.entries(t.inputSchema.properties)) assert.ok(yml.includes(`description: ${v.description}\n`), `${t.name} ${k}`);
    assert.equal(t.inputSchema.required.length, 1, t.name);
  }
});

test('the local copy gives the live answer of December 15 word for word', async () => {
  const live = /\n> ("14 days" for Prolia: .*)\n/.exec(read('results/mcp-check-live-2026-12-15.md'))[1];
  assert.equal(await call('check-storage-text', { text: 'Check with Perse: a Prolia prefilled syringe can be kept at room temperature for up to 14 days.' }), live);
});

test('over MCP: a client lists the tools, asks, and an unknown tool is an error', () => {
  const [hello, list, answer, none] = talk('scripts/mcp-local.js', {}, { method: 'tools/list' }, { method: 'tools/call', params: { name: 'check-storage-text', arguments: { text: 'rozanolixizumab-noli vial: up to 30 days at room temperature.' } } }, { method: 'tools/call', params: { name: 'nothing' } });
  assert.equal(hello.result.serverInfo.name, 'perse');
  assert.equal(list.result.tools.length, 4);
  assert.match(answer.result.content[0].text, /^"30 days" for rozanolixizumab-noli: Wrong: patient risk .* Do not repeat it: the label says 20 days/);
  assert.match(none.error.message, /no tool named nothing/);
});

test('the stand-in Confluence saves the page an assistant makes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'perse-ask-'));
  try {
    const made = talk('scripts/ask-first/pretend-confluence.js', { ASK_PAGES: dir }, { method: 'tools/call', params: { name: 'createConfluenceContent', arguments: { contentType: 'page', title: 'T', body: { format: 'markdown', value: '| Medicine | Days |\n|---|---|\n| A & B | 20 days |' } } } }).at(-1);
    assert.equal(JSON.parse(made.result.content[0].text).id, '3001');
    const saved = JSON.parse(readFileSync(join(dir, readdirSync(dir)[0]), 'utf8'));
    assert.equal(saved.html, '<table><tbody><tr><th>Medicine</th><th>Days</th></tr><tr><td>A &amp; B</td><td>20 days</td></tr></tbody></table>');
  } finally { rmSync(dir, { recursive: true }); }
});

test('the skill for assistants that write pages holds no storage number and names a tool Perse has', () => {
  const skill = read('skills/ask-perse-before-writing/SKILL.md');
  assert.match(skill, /^---\nname: ask-perse-before-writing\ndescription: Use before you write/);
  assert.doesNotMatch(skill, /\b\d+\s*(?:days?|weeks?|months?|°)/);
  for (const [, tool] of skill.matchAll(/`([a-z]+(?:-[a-z]+)+)`/g)) assert.ok(tools.some((t) => t.name === tool), tool);
});
