// Dating on real label histories: the app reads only a few versions (gallop
// back, then bisect). For every number that a label once gave and later
// changed, compare the app's "last right / first wrong" versions with a
// brute-force read of every saved version.
// Folder layout: <dir>/<product>/vNNNN_YYYY-MM-DD.xml (saved DailyMed versions).
// Usage: node scripts/selfcheck-dating.js <dir> [--out diffs.json]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync, strToU8 } from 'fflate';
import { parseSpl, resolveClaim, STATUS } from '../src/resolver/index.js';
import { labelService } from '../src/app/labels.js';
import { traceClaim } from '../src/history/timeline.js';
import { net } from '../src/dailymed/client.js';

net.waitMs = 0;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const human = (iso) => { const [y, m, d] = iso.split('-'); return `${MONTHS[Number(m) - 1]} ${d}, ${y}`; };
const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => body, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) });

const [dir] = process.argv.slice(2);
const outAt = process.argv.indexOf('--out');
const counts = { products: 0, versions: 0, claims: 0, same: 0, differ: 0, appError: 0, versionsReadApp: 0, versionsReadBrute: 0 };
const diffs = [];

for (const product of readdirSync(dir).sort()) {
  const files = readdirSync(join(dir, product)).filter((f) => /^v\d+_\d{4}-\d{2}-\d{2}\.xml$/.test(f)).sort();
  if (files.length < 2) continue;
  const versions = files.map((f) => {
    const xml = readFileSync(join(dir, product, f), 'utf8');
    const [, v, date] = f.match(/^v(\d+)_(\d{4}-\d{2}-\d{2})/);
    return { version: Number(v), publishedDate: human(date), xml, label: parseSpl(xml) };
  });
  const latest = versions[versions.length - 1];
  const setId = latest.label.setId;
  counts.products += 1;
  counts.versions += versions.length;
  const fetch = async (url) => {
    if (url.includes('/history.json')) return ok({ data: { history: [...versions].reverse().map((v) => ({ spl_version: String(v.version), published_date: v.publishedDate })) }, metadata: { total_pages: '1' } });
    if (url.endsWith('.xml')) return ok(latest.xml);
    const v = Number((url.match(/version=(\d+)/) ?? [])[1]);
    const hit = versions.find((x) => x.version === v);
    return hit ? ok(zipSync({ [`v${v}.xml`]: strToU8(hit.xml) })) : { ok: false, status: 404 };
  };
  // Numbers an older version gave that today's label calls wrong.
  const seen = new Set();
  for (const old of versions.slice(0, -1)) {
    for (const line of old.label.lines) {
      for (const days of new Set(line.values)) {
        const key = `${line.quote}|${days}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const claim = { text: line.quote, days };
        if (resolveClaim(claim, latest.label).status !== STATUS.MISMATCH) continue;
        counts.claims += 1;
        const brute = traceClaim(claim, versions.map((v) => ({ version: v.version, publishedDate: v.publishedDate, effectiveDate: v.label.effectiveDate, label: v.label })));
        counts.versionsReadBrute += versions.length;
        let app;
        try {
          const m = new Map();
          const store = { get: async (k) => m.get(k), set: async (k, val) => { m.set(k, val); }, delete: async (k) => { m.delete(k); } };
          app = await labelService({ store, fetch }).verdict(claim, setId);
        } catch (e) {
          counts.appError += 1;
          diffs.push({ product, days, quote: claim.text.slice(0, 160), error: String(e.message).slice(0, 160) });
          continue;
        }
        counts.versionsReadApp += app.versionsRead ?? 0;
        const pick = (t) => `${t.verdict}|${t.since?.lastRight?.version ?? '-'}|${t.since?.firstWrong?.version ?? '-'}`;
        if (pick(app) === pick(brute)) counts.same += 1;
        else { counts.differ += 1; diffs.push({ product, days, quote: claim.text.slice(0, 160), app: pick(app), brute: pick(brute) }); }
      }
    }
  }
}
console.log(JSON.stringify(counts));
if (outAt > 0) writeFileSync(process.argv[outAt + 1], JSON.stringify(diffs, null, 1));
