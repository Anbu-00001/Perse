#!/usr/bin/env node
// Perse's four MCP tools on this computer, for tests. The names, words and inputs come from
// manifest.yml; the replies come from the app's own checking code and its dated label copy
// (src/products/label-copy.json). No network, no Atlassian account, nothing stored.
// It is a stand-in: the real tools are at https://mcp.atlassian.com/forge/<app id>.
//
// Usage: node mcp-local.js                     speaks MCP on stdin and stdout (any MCP client can start it)
//        node mcp-local.js --say "sentence"    prints what check-storage-text answers, and stops
//
// PERSE_REPO    another copy of this repo to answer from (default: this one)
// ASK_PAGES     a folder where ask-first/pretend-confluence.js saves pages, for page-storage-findings
// ASK_LOG       a file that gets one JSON line per tool call
// ASK_DESCRIBE  JSON { "tool-name": "other description" }, to try another wording before a deploy
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { serve } from './ask-first/stdio.js';

const REPO = process.env.PERSE_REPO ?? fileURLToPath(new URL('..', import.meta.url));
const load = (p) => import(join(REPO, 'src', p));
// The app logs with console.log; stdout belongs to the protocol.
const quiet = () => { console.log = () => {}; console.warn = () => {}; };

const json = (p) => JSON.parse(readFileSync(join(REPO, 'src', p), 'utf8'));

// The label copy takes a moment to read. An assistant must see the tools at once, so the
// tool list never waits for it: it is loaded in the background and awaited by the first call.
let ready;
const app = () => { ready ??= (async () => {
  const { buildCatalog } = await load('products/catalog.js');
  const { labelService, LABEL_PARSE } = await load('app/labels.js');
  const { copyLookup } = await load('app/labelcopy.js');
  const { checkText, describe } = await load('app/rovo.js');
  const { answerStorage } = await load('app/answer.js');
  const { checkPage } = await load('app/check.js');
  const copy = json('products/label-copy.json');
  return { labelService, LABEL_PARSE, checkText, describe, answerStorage, checkPage, copy, held: copyLookup(copy), catalog: buildCatalog(json('products/default-catalog.json')) };
})(); return ready; };

/** The app's label service over the dated copy, as if DailyMed had just answered with it. */
function labels({ labelService, LABEL_PARSE, copy, held }) {
  const m = new Map();
  const now = Date.now();
  const store = {
    async get(k) {
      if (m.has(k)) return m.get(k);
      const [kind, setId] = k.split(':');
      if (kind === 'label') { const c = held.latest(setId); return c ? { checkedAt: now, publishedDate: c.publishedDate, label: c.label, parse: LABEL_PARSE } : undefined; }
      if (kind === 'hist') { const versions = held.history(setId); return versions.length ? { checkedAt: now, versions } : undefined; }
      return undefined;
    },
    async set(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
  return { store, service: labelService({ store, fetch: async () => { throw new Error('no network in the local copy'); }, copy }) };
}

/** The four tools as manifest.yml words them: rovo:mcp's list, then each action's own lines. */
export function toolsFromManifest(yml) {
  const listed = /rovo:mcp:[\s\S]*?tools:\n((?:\s+- [\w-]+\n)+)/.exec(yml)[1].match(/- ([\w-]+)/g).map((x) => x.slice(2));
  const actions = /\n {2}action:\n([\s\S]*?)\n {2}\S/.exec(yml)[1].split(/\n(?= {4}- key: )/);
  const line = (s, k) => new RegExp(`^\\s+${k}: (.*)$`, 'm').exec(s)?.[1].trim();
  return listed.map((key) => {
    const a = actions.find((x) => new RegExp(`- key: ${key}\\s*$`, 'm').test(x));
    const [head, inputs = ''] = a.split(/\n {6}inputs:\n/);
    const properties = {}; const required = [];
    for (const part of inputs.split(/\n(?= {8}\S)/)) {
      const name = /^ {8}([\w-]+):/.exec(part)?.[1];
      if (!name) continue;
      properties[name] = { title: line(part, 'title'), type: line(part, 'type'), description: line(part, 'description') };
      if (line(part, 'required') === 'true') required.push(name);
    }
    return { name: key, description: line(head, 'description'), inputSchema: { type: 'object', properties, required, additionalProperties: false } };
  });
}

const other = JSON.parse(process.env.ASK_DESCRIBE ?? '{}');
export const tools = toolsFromManifest(readFileSync(join(REPO, 'manifest.yml'), 'utf8')).map((t) => ({ ...t, description: other[t.name] ?? t.description }));

export async function call(name, args) {
  const loaded = await app();
  const { checkText, describe, answerStorage, checkPage, catalog } = loaded;
  const { store, service } = labels(loaded);
  if (name === 'check-storage-text') return checkText(args.text, { catalog, labels: service });
  if (name === 'answer-storage-question') return answerStorage(args.question, { catalog, labels: service });
  if (name === 'page-storage-findings') {
    const file = join(process.env.ASK_PAGES ?? '', `${String(args.pageId).replace(/\D/g, '')}.json`);
    if (!process.env.ASK_PAGES || !existsSync(file)) return `I cannot find a page with the id ${args.pageId} that you can open.`;
    const page = JSON.parse(readFileSync(file, 'utf8'));
    const rec = await checkPage({ pageId: String(args.pageId), title: page.title, body: page.html }, { catalog, labels: service, store, now: Date.now });
    return describe(rec.findings);
  }
  if (name === 'prepare-storage-fix') return 'This local copy prepares no fix. Nothing was changed.';
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  quiet();
  const say = process.argv.indexOf('--say');
  if (say > 0) {
    process.stdout.write(`${await call('check-storage-text', { text: process.argv[say + 1] })}\n`);
  } else {
    setTimeout(app, 50);
    serve({
      name: 'perse', version: '0.0.1', tools,
      async call(name, args) {
        const text = await call(name, args);
        if (process.env.ASK_LOG) appendFileSync(process.env.ASK_LOG, `${JSON.stringify({ at: new Date().toISOString(), server: 'perse', tool: name, args, reply: text })}\n`);
        return text;
      },
    });
  }
}
