// Blind judge round 1 (P2): Perse's dated copy of DailyMed. Old label versions
// come from the copy (DailyMed never changes an archived version); the current
// label is read live, and the copy stands in only when DailyMed cannot be read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { zipSync, strToU8 } from 'fflate';
import { labelService } from '../src/app/labels.js';
import { copyEntry, copyLookup, COPY_FORMAT } from '../src/app/labelcopy.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { parseSpl } from '../src/resolver/spl.js';
import { VERDICT } from '../src/history/timeline.js';
import { net } from '../src/dailymed/client.js';

net.waitMs = 0;
const fx = (f) => readFileSync(new URL(`./fixtures/labels/${f}`, import.meta.url), 'utf8');
const FILES = { 196: 'etanercept-v196.xml', 198: 'etanercept-v198.xml', 199: 'etanercept-v199.xml', 218: 'etanercept-v218.xml' };
const DATES = { 196: 'Apr 19, 2021', 198: 'May 6, 2022', 199: 'Jul 4, 2022', 218: 'May 20, 2026' };
const ENBREL = parseSpl(fx(FILES[218])).setId;
const catalog = buildCatalog([{ key: 'enbrel', setId: ENBREL, names: ['Enbrel'] }]);
const LINE = '<p>Enbrel prefilled syringe: may be kept at room temperature for up to 14 days.</p>';

const builtCopy = (versions = [218, 199, 198, 196]) => ({
  format: COPY_FORMAT,
  builtAt: '2026-12-02',
  products: { [ENBREL]: copyEntry('enbrel', versions.map((v) => ({ version: v, publishedDate: DATES[v], label: parseSpl(fx(FILES[v])) }))) },
});

function memoryStore() {
  const m = new Map();
  return { m, get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); }, list: async () => [] };
}

// listed: versions DailyMed lists; down: every request fails.
function dailyMed({ listed = [218, 199, 198, 196], down = false } = {}) {
  const calls = [];
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => body, json: async () => JSON.parse(body), arrayBuffer: async () => (typeof body === 'string' ? strToU8(body) : body).buffer });
  const fetch = async (url) => {
    calls.push(url);
    if (down) return reply(503, 'unavailable');
    if (url.includes('/history.json')) return reply(200, JSON.stringify({ data: { history: listed.map((v) => ({ spl_version: v, published_date: DATES[v] ?? `pub-${v}` })) }, metadata: { total_pages: 1 } }));
    if (url.includes('getFile.cfm')) {
      const v = Number(new URL(url).searchParams.get('version'));
      return FILES[v] ? reply(200, zipSync({ 'label.xml': strToU8(fx(FILES[v])) })) : reply(404, 'nf');
    }
    if (url.endsWith('.xml')) return reply(200, fx(FILES[Math.max(...listed)]));
    return reply(404, '');
  };
  return { fetch, calls };
}

const check = async (dm, copy) => {
  const store = memoryStore();
  const rec = await checkPage({ pageId: '1', title: 'Biologics', spaceId: 's', version: 1, body: LINE }, { catalog, labels: labelService({ store, fetch: dm.fetch, copy }), store, now: () => Date.parse('2026-12-02T00:00:00Z') });
  return rec.findings[0];
};

test('the copy keeps a version once when its storage lines did not change, and gives it back whole', () => {
  const copy = builtCopy();
  const entry = copy.products[ENBREL].versions;
  assert.deepEqual(entry.map((v) => v.version), [218, 199, 198, 196]);
  assert.ok(entry.some((v) => v.sameAs != null), 'at least one version points at an equal newer one');
  const look = copyLookup(copy);
  for (const v of [218, 199, 198, 196]) {
    const got = look.version(ENBREL, v);
    assert.equal(got.label.version, v);
    assert.deepEqual(got.label.lines, parseSpl(fx(FILES[v])).lines, `version ${v} comes back with its own lines`);
  }
  assert.equal(look.version(ENBREL, 197), null);
  assert.equal(look.latest(ENBREL).label.version, 218);
  assert.deepEqual(copyLookup({ format: 99, products: copy.products }).history(ENBREL), [], 'a copy in another format is not used');
});

test('with the copy, an out-of-date number is dated without reading any archived version', async () => {
  const live = await check(dailyMed(), null);
  const dm = dailyMed();
  const f = await check(dm, builtCopy());
  assert.equal(f.verdict, VERDICT.STALE);
  assert.deepEqual(f.since, live.since, 'the same dating as reading DailyMed');
  assert.equal(dm.calls.filter((u) => u.includes('getFile.cfm')).length, 0);
  assert.equal(dm.calls.filter((u) => u.endsWith('.xml')).length, 1, 'the current label is still read live');
  assert.ok(!f.labelStale);
});

test('when DailyMed is down and Perse has read nothing yet, the copy answers and the verdict says so', async () => {
  const f = await check(dailyMed({ down: true }), builtCopy());
  assert.equal(f.verdict, VERDICT.STALE);
  assert.equal(f.since.firstWrong.version, 199);
  assert.equal(f.labelStale.fromCopy, true);
  assert.match(f.message, /DailyMed could not be read just now, so this used Perse's dated copy of DailyMed, built on 2026-12-02/);
  const none = await check(dailyMed({ down: true }), null);
  assert.equal(none.code, 'LABEL_UNAVAILABLE', 'without a copy it says the label could not be read');
});

test('a version newer than the copy is read live; the watch never takes the copy for the current label', async () => {
  const dm = dailyMed();
  const f = await check(dm, builtCopy([199, 198, 196]));
  assert.equal(f.verdict, VERDICT.STALE);
  assert.equal(f.label.version, 218, 'the live current label, not the copy\'s newest');
  assert.equal(dm.calls.filter((u) => u.includes('getFile.cfm')).length, 0);
  const labels = labelService({ store: memoryStore(), fetch: dailyMed({ down: true }).fetch, copy: builtCopy() });
  await assert.rejects(labels.current(ENBREL, { refresh: true }));
});

test('the copy in the repo matches its recorded hash', () => {
  const text = readFileSync(new URL('../src/products/label-copy.json', import.meta.url), 'utf8');
  const copy = JSON.parse(text);
  assert.equal(copy.format, COPY_FORMAT);
  if (!copy.builtAt) return; // not built yet: nothing to hash
  const recorded = readFileSync(new URL('../src/products/label-copy.sha256', import.meta.url), 'utf8').split(/\s+/)[0];
  assert.equal(createHash('sha256').update(text).digest('hex'), recorded);
});

test('the shipped copy holds every product in the default catalog, each version dated, none lost', async () => {
  const copy = JSON.parse(readFileSync(new URL('../src/products/label-copy.json', import.meta.url), 'utf8'));
  if (!copy.builtAt) return; // not built yet
  const { default: catalogEntries } = await import('../src/products/default-catalog.json', { with: { type: 'json' } });
  const look = copyLookup(copy);
  for (const e of catalogEntries) {
    const listed = look.history(e.setId);
    assert.ok(listed.length > 0, `${e.key} is in the copy`);
    assert.ok(listed.every((v) => Number.isFinite(Date.parse(v.publishedDate))), `${e.key}: every version has its DailyMed date`);
    assert.ok(look.latest(e.setId)?.label?.lines, `${e.key}: the newest version has its storage lines`);
  }
  // A date read by hand from DailyMed's history on 2026-12-02.
  assert.equal(look.history(ENBREL).find((v) => v.version === 196)?.publishedDate, 'Apr 19, 2021');
});
