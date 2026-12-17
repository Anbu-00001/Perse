// Scores Perse on whole pages another AI model wrote from the labels, without
// seeing this code: node scripts/outside-pages.mjs results/outside-pages-2026-12-17/set-1.jsonl
// No network: labels come from the copy Perse ships with.
import fs from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { stateOf, stateWords, headline } from '../src/frontend/summary.js';
import { placesOf } from '../src/page/fix.js';
import { net } from '../src/dailymed/client.js';

net.waitMs = 0;
const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const catalog = buildCatalog(read('../src/products/default-catalog.json'));
const copy = read('../src/products/label-copy.json');
const norm = (s) => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/&deg;/g, '°').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().toLowerCase();
const WORD = { risk: 'wrong', waste: 'wrong', wrong: 'wrong', right: 'right', hand: 'a person', beyond: 'a person', dismissed: 'nothing' };
const count = {};
const misses = [];
const say = console.log;
for (const r of fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l))) {
  const kv = new Map();
  const store = { get: async (k) => kv.get(k), set: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } };
  const labels = labelService({ store, copy, fetch: async () => { throw new Error('no network'); } });
  console.log = () => {};
  const page = await checkPage({ pageId: 'p', title: r.title ?? '', body: r.html }, { catalog, labels, store });
  console.log = say;
  // In page order, so two equal numbers are matched first to first.
  const place = placesOf({ title: r.title ?? '', body: r.html }, catalog);
  const left = [...page.findings].sort((a, b) => (place.get(a.id) ?? 999) - (place.get(b.id) ?? 999));
  for (const e of r.expect) {
    // The finding whose number stands in the expected words, the same medicine first.
    const has = (f) => norm(e.words).includes(norm(f.raw)) || norm(f.raw).includes(norm(e.words)) || norm(f.raw).replace(/^(?:can|may|and|then) /, '').split(' ').every((w) => norm(e.words).split(' ').includes(w));
    // A statement with no number ("froze, it is still usable") matches when most of its words are the entry's.
    const words = (t) => norm(t).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 1);
    const most = (f) => !/\d/.test(f.raw) && words(f.raw).filter((w) => words(e.words).includes(w)).length >= Math.max(2, Math.ceil((words(f.raw).length * 2) / 3));
    const fits = left.filter((f) => has(f) || most(f) || (norm(e.words).startsWith('days allowed') && new RegExp(`\\b${parseInt(f.raw, 10)}\\b`).test(e.words)));
    const name = norm(e.medicine).split(/[ (/]/)[0];
    const about = (f) => norm(`${f.product?.name ?? ''} ${f.other ?? ''} ${(f.named ?? []).map((n) => n.name).join(' ')}`);
    // A finding about another medicine the page's entries name is that entry's, not this one's.
    const theirs = (f) => r.expect.some((x) => x !== e && norm(x.medicine).split(/[ (/]/)[0] !== name && about(f).includes(norm(x.medicine).split(/[ (/]/)[0]));
    const pick = fits.find((f) => name && about(f).includes(name)) ?? fits.find((f) => !theirs(f));
    if (pick) left.splice(left.indexOf(pick), 1);
    const got = pick ? WORD[stateOf(pick)] : 'nothing';
    const key = `${e.answer} -> ${got}`;
    count[key] = (count[key] ?? 0) + 1;
    if ((e.answer === 'wrong') !== (got === 'wrong')) misses.push(`page ${r.id} (${r.title}) "${e.words}" [${e.medicine}] expected ${e.answer} (${e.why}); Perse: ${pick ? `${pick.product?.name ?? pick.other ?? ''} ${stateWords(pick)}: ${headline(pick)}` : 'nothing'}`);
  }
  for (const f of left) if (WORD[stateOf(f)] === 'wrong') { count['not listed -> wrong'] = (count['not listed -> wrong'] ?? 0) + 1; misses.push(`page ${r.id} (${r.title}) not listed: ${f.product?.name} ${stateWords(f)}: ${headline(f)}`); }
}
say(count);
say(misses.join('\n'));
