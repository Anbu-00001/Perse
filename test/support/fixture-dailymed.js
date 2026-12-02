// A fake DailyMed that serves only the real FDA label files saved in
// test/fixtures (see labels-gz/SOURCES.md), for tests that run page text end to
// end through the same label service the app uses.
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { zipSync, strToU8 } from 'fflate';

const dir = (d) => new URL(`../fixtures/${d}/`, import.meta.url);
const files = [
  ...readdirSync(dir('labels-gz')).filter((f) => f.endsWith('.xml.gz')).map((f) => gunzipSync(readFileSync(new URL(f, dir('labels-gz')))).toString('utf8')),
  ...['etanercept-v196.xml', 'etanercept-v198.xml', 'etanercept-v199.xml', 'etanercept-v218.xml', 'hyrimoz-v14.xml', 'prolia-v186.xml', 'apidra-v28.xml', 'humira-v2152.xml'].map((f) => readFileSync(new URL(f, dir('labels')), 'utf8')),
];
// setId -> { version -> xml }
const held = new Map();
for (const x of files) {
  const setId = x.match(/<setId root="([^"]+)"/)[1];
  const v = Number(x.match(/<versionNumber value="(\d+)"/)[1]);
  if (!held.has(setId)) held.set(setId, new Map());
  held.get(setId).set(v, x);
}
// Publication dates DailyMed gives these versions (history.json, read 2026-11-25 to 2026-12-02).
// 196 and 197 from history.json on 2026-12-02; 218 from the chart retrace of 2026-11-25 (DailyMed no longer lists it).
const PUBLISHED = { 196: 'Apr 19, 2021', 197: 'Dec 20, 2021', 198: 'May 6, 2022', 199: 'Jul 4, 2022', 218: 'May 20, 2026', 177: 'Feb 5, 2024', 180: 'May 12, 2025', 186: 'Jul 7, 2026' };

// Versions DailyMed lists whose files are not saved here: they read as "not kept".
const ALSO_LISTED = { 'a002b40c-097d-47a5-957f-7a7b1807af7f': [197] };

export function fakeDailyMed() {
  const calls = [];
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => body, json: async () => JSON.parse(body), arrayBuffer: async () => (typeof body === 'string' ? strToU8(body) : body).buffer });
  const fetch = async (url) => {
    calls.push(url);
    const setId = [...held.keys()].find((id) => url.includes(id));
    if (!setId) return reply(404, 'nf');
    const versions = held.get(setId);
    const top = Math.max(...versions.keys());
    if (url.includes('/history.json')) {
      const history = [...versions.keys(), ...(ALSO_LISTED[setId] ?? [])].sort((a, b) => b - a).map((v) => ({ spl_version: v, published_date: PUBLISHED[v] ?? `pub-${v}` }));
      return reply(200, JSON.stringify({ data: { history }, metadata: { total_pages: 1 } }));
    }
    if (url.includes('getFile.cfm')) {
      const v = Number(new URL(url).searchParams.get('version'));
      return versions.has(v) ? reply(200, zipSync({ 'label.xml': strToU8(versions.get(v)) })) : reply(404, 'nf');
    }
    if (url.endsWith('.xml')) return reply(200, versions.get(top));
    return reply(404, '');
  };
  return { fetch, calls };
}

export function memoryStore() {
  const m = new Map();
  return { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); }, list: async () => [] };
}

