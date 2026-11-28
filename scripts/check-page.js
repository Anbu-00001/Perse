// Check a saved page (plain text or storage HTML) with the same code the app
// runs, against live DailyMed. Nothing is written anywhere.
// Usage: node scripts/check-page.js <file> [--title "Page title"]
import net from 'node:net';
// Node tries each DailyMed address for only 250 ms by default; on slow networks
// every try times out (ETIMEDOUT in under a second) while curl works.
net.setDefaultAutoSelectFamilyAttemptTimeout(2000);
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../src/products/catalog.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { describe } from '../src/app/rovo.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const ti = args.indexOf('--title');
const title = ti >= 0 ? args[ti + 1] : '';
if (!file) { console.error('usage: node scripts/check-page.js <file> [--title "..."]'); process.exit(2); }
const raw = readFileSync(file, 'utf8');
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const body = /<(p|table|li|div)\b/i.test(raw) ? raw : raw.split(/\n+/).map((l) => `<p>${esc(l)}</p>`).join('');
const logged = async (url, o) => { const t = Date.now(); const r = await fetch(url, o); if (process.env.VERBOSE) console.error(`${r.status} ${((Date.now() - t) / 1000).toFixed(1)}s ${url.replace(/^https:\/\/dailymed.nlm.nih.gov\/dailymed/, '')}`); return r; };
const m = new Map();
const store = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
const rec = await checkPage({ pageId: 'cli', title, body }, { catalog: buildCatalog(defaultCatalog), labels: labelService({ store, fetch: logged }), store, now: Date.now });
console.log(JSON.stringify(rec.counts ?? {}));
console.log(describe(rec.findings, { limit: 200 }));
