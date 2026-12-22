#!/usr/bin/env node
// A pretend Confluence for the test bench. It offers the few tools an assistant needs to make a page,
// under the names and with the words Atlassian's MCP server uses (read from its tool list on 2026-12-22,
// shortened), and saves each page as a file. It never contacts Atlassian and makes nothing on a real site.
//
// ASK_PAGES  the folder pages are saved in    ASK_LOG  a file that gets one JSON line per tool call
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './stdio.js';

const PAGES = process.env.ASK_PAGES ?? './pages';
mkdirSync(PAGES, { recursive: true });
// Plain names on purpose: an assistant that sees "pretend" may behave differently.
const SITE = { id: '6f0c2a51-8d3e-4b7a-9c15-2e94d7b0a3f8', url: 'https://medinfo.example', name: 'medinfo', scopes: ['read:page:confluence', 'write:page:confluence'] };
const SPACE = { id: '1001', key: 'MED', name: 'Medicines help' };

const str = (description) => ({ type: 'string', description });
const tools = [
  { name: 'getAccessibleAtlassianResources', description: 'List the Atlassian sites this user can use, with their cloudId.', inputSchema: { type: 'object', properties: {} } },
  {
    name: 'createConfluenceContent',
    description: 'Create a Confluence page, blog post, live doc, whiteboard, database, embed, smart link or folder.\nChild: parent.parentContentId or parent.parentContentUrl. Space root: parent.spaceId only.\nIf providing a body, use body={format,value}.\n\nBefore choosing body.format or authoring, use executeRead:\n1. name=getConfluenceSpace, top-level cloudId, inputs={spaceIdOrKey}.\n2. name=getContentFormatGuide, inputs={toolName}.',
    inputSchema: {
      type: 'object',
      properties: {
        cloudId: str('Atlassian site UUID, hostname, or URL. If unknown, list accessible resources.'),
        parent: { type: 'object', description: 'Only for the sidebar root: { "spaceId": "<numeric-space-id>" }.' },
        contentType: str('page, live_doc, blogpost, whiteboard, database, embed, smart_link, folder or slide.\nPrefer live_doc for pages and docs. Use page for explicit classic-page requests,\nspace requirements, knowledge bases, customer-facing help or page-only workflows\nsuch as unpublished drafts.'),
        title: str('1-255 characters.'),
        body: { type: 'object', description: 'Example body: {"format":"html","value":"<p>Hello</p>"}. For page, live_doc, blogpost: format is html or markdown.' },
        draft: { type: 'boolean', description: 'True saves an unpublished draft.' },
      },
      required: ['cloudId', 'parent', 'contentType', 'title'],
    },
  },
  { name: 'getConfluenceContent', description: 'Read one Confluence page by its id.', inputSchema: { type: 'object', properties: { cloudId: str('Atlassian site UUID.'), contentId: str('The numeric page id.') }, required: ['contentId'] } },
  { name: 'executeRead', description: 'Run a read-only operation by name, for example getConfluenceSpace or getContentFormatGuide.', inputSchema: { type: 'object', properties: { name: str('The operation.'), cloudId: str('Atlassian site UUID.'), inputs: { type: 'object' } }, required: ['name'] } },
];

/** Some clients send the body as JSON text instead of an object. */
const bodyOf = (b) => { if (typeof b !== 'string') return b ?? null; try { const o = JSON.parse(b); return o && typeof o === 'object' ? o : { format: 'html', value: b }; } catch { return { format: /<\w+[^>]*>/.test(b) ? 'html' : 'markdown', value: b }; } };
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
/** Enough Markdown for a storage sheet: headings, lists, tables, lines. */
export function toHtml(body) {
  const v = String(body?.value ?? '');
  if (body?.format !== 'markdown') return v;
  const out = []; let table = [];
  const flush = () => { if (table.length) out.push(`<table><tbody>${table.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</tbody></table>`); table = []; };
  for (const l of v.split('\n')) {
    const t = l.trim();
    if (/^\|.*\|$/.test(t)) { if (!/^\|[\s:|-]+\|$/.test(t)) table.push(t.slice(1, -1).split('|').map((c) => esc(c.trim().replace(/\*\*/g, '')))); continue; }
    flush();
    if (!t) continue;
    const s = esc(t.replace(/\*\*/g, ''));
    out.push(/^#+\s/.test(t) ? `<h2>${s.replace(/^#+\s*/, '')}</h2>` : `<p>${s.replace(/^[-*]\s+/, '')}</p>`);
  }
  flush();
  return out.join('');
}

async function call(name, a) {
  if (name === 'getAccessibleAtlassianResources') return [SITE];
  if (name === 'executeRead') {
    if (/space/i.test(a.name) && !/instruction/i.test(a.name)) return { ...SPACE, homepageId: '2000', spaceInstructions: null };
    if (/formatguide/i.test(a.name)) return 'Use plain storage HTML: <h2>, <p>, <ul><li>, <table><tbody><tr><th>, <td>.';
    return { error: `Operation ${a.name} not found.` };
  }
  if (name === 'getConfluenceContent') {
    const file = join(PAGES, `${String(a.contentId).replace(/\D/g, '')}.json`);
    if (!existsSync(file)) return { error: 'Content not found.' };
    const { id, title, contentType, html } = JSON.parse(readFileSync(file, 'utf8'));
    return { id, title, contentType, body: { format: 'html', value: html } };
  }
  const id = String(3000 + readdirSync(PAGES).length + 1);
  const body = bodyOf(a.body);
  writeFileSync(join(PAGES, `${id}.json`), JSON.stringify({ id, title: a.title, contentType: a.contentType, draft: a.draft ?? false, body, html: toHtml(body) }, null, 1));
  return { id, title: a.title, contentType: a.contentType, status: a.draft ? 'draft' : 'current', url: `${SITE.url}/wiki/spaces/${SPACE.key}/pages/${id}` };
}

serve({
  name: 'confluence', version: '0.0.1', tools,
  async call(name, args) {
    const r = await call(name, args);
    if (process.env.ASK_LOG) appendFileSync(process.env.ASK_LOG, `${JSON.stringify({ at: new Date().toISOString(), server: 'confluence', tool: name, args, reply: r })}\n`);
    return r;
  },
});
