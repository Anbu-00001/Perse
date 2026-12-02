// The crowd check's probe lines (blind-judge round 1, 2026-12-01), run end to
// end against real FDA label files: page text in, verdict out, through the
// same label service the app uses. DailyMed is faked; it serves only the
// label versions saved in test/fixtures (see labels-gz/SOURCES.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { zipSync, strToU8 } from 'fflate';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { VERDICT } from '../src/history/timeline.js';
import { stateOf } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

net.waitMs = 0;

const dir = (d) => new URL(`./fixtures/${d}/`, import.meta.url);
const files = [
  ...readdirSync(dir('labels-gz')).filter((f) => f.endsWith('.xml.gz')).map((f) => gunzipSync(readFileSync(new URL(f, dir('labels-gz')))).toString('utf8')),
  ...['etanercept-v196.xml', 'etanercept-v198.xml', 'etanercept-v199.xml', 'etanercept-v218.xml', 'hyrimoz-v14.xml', 'prolia-v186.xml'].map((f) => readFileSync(new URL(f, dir('labels')), 'utf8')),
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
const PUBLISHED = { 196: 'Mar 18, 2022', 198: 'May 6, 2022', 199: 'Jul 4, 2022', 218: 'Apr 1, 2025', 177: 'Feb 5, 2024', 180: 'May 12, 2025', 186: 'Jul 7, 2026' };

function fakeDailyMed() {
  const calls = [];
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => body, json: async () => JSON.parse(body), arrayBuffer: async () => (typeof body === 'string' ? strToU8(body) : body).buffer });
  const fetch = async (url) => {
    calls.push(url);
    const setId = [...held.keys()].find((id) => url.includes(id));
    if (!setId) return reply(404, 'nf');
    const versions = held.get(setId);
    const top = Math.max(...versions.keys());
    if (url.includes('/history.json')) {
      const history = [...versions.keys()].sort((a, b) => b - a).map((v) => ({ spl_version: v, published_date: PUBLISHED[v] ?? `pub-${v}` }));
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

function memoryStore() {
  const m = new Map();
  return { get: async (k) => structuredClone(m.get(k)), set: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => { m.delete(k); }, list: async () => [] };
}

const catalog = buildCatalog(defaultCatalog);
async function probe(line) {
  const store = memoryStore();
  const labels = labelService({ store, fetch: fakeDailyMed().fetch });
  const rec = await checkPage({ pageId: 'probe', title: 'Patient support answers', spaceId: 's', version: 1, body: `<p>${line}</p>` }, { catalog, labels, store, now: () => Date.parse('2026-12-02T00:00:00Z') });
  return rec.findings;
}

const one = async (line) => {
  const fs = await probe(line);
  assert.equal(fs.length, 1, `one number on: ${line}`);
  return fs[0];
};
const isRight = async (line, product) => {
  const f = await one(line);
  assert.equal(f.verdict, VERDICT.CURRENT, f.message);
  assert.equal(f.product?.name, product);
};

// Single products the page names: the number the label gives.
test('right: Humira Pen', () => isRight('Humira Pen: may be kept at room temperature for up to 14 days.', 'Humira'));
test('right: Simlandi pen', () => isRight('Simlandi pen: may be kept at room temperature for up to 30 days.', 'Simlandi'));
test('right: Adalimumab-ryvk pen', () => isRight('Adalimumab-ryvk pen: may be kept at room temperature for up to 30 days.', 'adalimumab-ryvk'));
test('right: Abrilada pen', () => isRight('Abrilada pen: may be kept at room temperature for up to 30 days.', 'ABRILADA'));
test('right: Hyrimoz Sensoready Pen 40 mg/0.8 mL', () => isRight('Hyrimoz Sensoready Pen 40 mg/0.8 mL: may be kept at room temperature for up to 21 days.', 'HYRIMOZ'));
// Found by these probes: Hadlima's label calls its pen "PushTouch", and
// Starjemza's 4-hour line is for a syringe filled from the vial.
test('right: Hadlima PushTouch', () => isRight('Hadlima PushTouch: may be kept at room temperature for up to 14 days.', 'Hadlima'));
test('right: Starjemza prefilled syringe', () => isRight('Starjemza prefilled syringe: may be kept at room temperature for up to 30 days.', 'Starjemza'));

test('wrong for its strength: Hyrimoz 40 mg/0.4 mL pen, 21 days (the label gives 14)', async () => {
  const f = await one('Hyrimoz Sensoready Pen 40 mg/0.4 mL: may be kept at room temperature for up to 21 days.');
  assert.equal(f.verdict, VERDICT.RIGHT_FOR_ANOTHER_LINE);
  assert.equal(f.labelDays, 14);
  assert.equal(stateOf(f), 'risk', '21 days is longer than the label allows');
});

// A name several products share: the list of products the number is right and wrong for.
test('"adalimumab pen: 30 days" is right for Abrilada and Simlandi, wrong for nine, and goes to a person', async () => {
  const f = await one('Adalimumab pen: may be kept at room temperature for up to 30 days.');
  assert.equal(f.code, 'PRODUCT_AMBIGUOUS');
  assert.notEqual(stateOf(f), 'risk');
  assert.deepEqual(f.family.right, ['ABRILADA', 'Simlandi']);
  const wrong = Object.fromEntries(f.family.wrong.map((w) => [w.name, w.labelDays]));
  assert.deepEqual(wrong, { 'adalimumab-fkjp': 14, AMJEVITA: 14, Cyltezo: 14, Hadlima: 14, Humira: 14, Idacio: 28, Yuflyma: 31, YUSIMRY: 14 });
  assert.deepEqual(f.family.unsure, ['HYRIMOZ'], 'Hyrimoz splits by strength; the page names none');
});

test('"ustekinumab syringe: 30 days" is right for Stelara and five more, wrong for Pyzchiva (35) and Steqeyma (31)', async () => {
  const f = await one('Ustekinumab prefilled syringe: may be kept at room temperature for up to 30 days.');
  assert.equal(f.code, 'PRODUCT_AMBIGUOUS');
  assert.deepEqual(f.family.right, ['IMULDOSA', 'Otulfi', 'Selarsdi', 'Starjemza', 'STELARA', 'WEZLANA', 'YESINTEK']);
  assert.deepEqual(f.family.wrong, [{ name: 'PYZCHIVA', labelDays: 35 }, { name: 'STEQEYMA', labelDays: 31 }]);
  assert.deepEqual(f.family.unsure, []);
});

test('"insulin glargine pen: 28 days" is right for Lantus and Basaglar, wrong for Toujeo (56)', async () => {
  const f = await one('Insulin glargine pen, once opened: use within 28 days.');
  assert.equal(f.code, 'PRODUCT_AMBIGUOUS');
  assert.deepEqual(f.family.right, ['BASAGLAR KwikPen', 'Lantus']);
  assert.deepEqual(f.family.wrong, [{ name: 'TOUJEO', labelDays: 56 }]);
});

// Out of date: dated to the label change.
test('Prolia syringe, 14 days: out of date since label version 180 (May 12, 2025), now 30', async () => {
  const f = await one('Prolia prefilled syringe: may be kept at room temperature for up to 14 days.');
  assert.equal(f.verdict, VERDICT.STALE);
  assert.equal(f.labelDays, 30);
  assert.equal(stateOf(f), 'waste');
  assert.deepEqual([f.since.firstWrong.version, f.since.firstWrong.date], [180, 'May 12, 2025']);
  assert.ok(f.since.lastRight.version < 180);
});

test('Enbrel syringe, 14 days: out of date since label version 199 (Jul 4, 2022), now 30', async () => {
  const f = await one('Enbrel prefilled syringe: may be kept at room temperature for up to 14 days.');
  assert.equal(f.verdict, VERDICT.STALE);
  assert.equal(f.labelDays, 30);
  assert.deepEqual([f.since.lastRight.version, f.since.firstWrong.version, f.since.firstWrong.date], [198, 199, 'Jul 4, 2022']);
});

// What the page says is not from the label, and lines with no number.
test('"data on file show 30 days" for Humira is shown beside the label (14), not called wrong', async () => {
  const f = await one('Humira Pen: data on file show it may be kept at room temperature for up to 30 days.');
  assert.equal(f.verdict, VERDICT.BEYOND_LABEL);
  assert.equal(f.labelDays, 14);
});

test('"contact medical information for stability data on file" has no number to check', async () => {
  assert.deepEqual(await probe('Contact medical information for stability data on file.'), []);
});

// Blind judge round 1 (P2): the first check on a new site read each product's
// label history one after another. Different products are now read at once,
// at most LABEL_READERS at a time; two asks for one file share one fetch.
test('a page with five products reads their labels at the same time, at most four at once', async () => {
  const { LABEL_READERS } = await import('../src/app/check.js');
  const dm = fakeDailyMed();
  let open = 0;
  let most = 0;
  const slow = async (url) => { open += 1; most = Math.max(most, open); await new Promise((r) => { setTimeout(r, 20); }); try { return await dm.fetch(url); } finally { open -= 1; } };
  const store = memoryStore();
  const labels = labelService({ store, fetch: slow });
  const body = ['Humira Pen', 'Simlandi pen', 'Abrilada pen', 'Yuflyma pen', 'Idacio pen'].map((p) => `<p>${p}: may be kept at room temperature for up to 14 days.</p>`).join('');
  const rec = await checkPage({ pageId: 'five', title: 'Answers', spaceId: 's', version: 1, body }, { catalog, labels, store, now: () => Date.parse('2026-12-02T00:00:00Z') });
  assert.equal(rec.findings.length, 5);
  assert.deepEqual(rec.findings.map((f) => f.product.name).sort(), ['ABRILADA', 'Humira', 'Idacio', 'Simlandi', 'Yuflyma']);
  assert.equal(rec.findings.find((f) => f.product.name === 'Humira').verdict, VERDICT.CURRENT, 'each finding is its own product\'s verdict');
  assert.equal(rec.findings.find((f) => f.product.name === 'Idacio').labelDays, 28);
  assert.ok(most > 1, `labels read one at a time (most at once: ${most})`);
  assert.ok(most <= LABEL_READERS, `more than ${LABEL_READERS} at once: ${most}`);
});

test('two checks asking for the same label at once share one fetch', async () => {
  const dm = fakeDailyMed();
  const labels = labelService({ store: memoryStore(), fetch: dm.fetch });
  const HUMIRA = defaultCatalog.find((e) => e.key === 'humira').setId;
  await Promise.all([labels.current(HUMIRA), labels.current(HUMIRA), labels.history(HUMIRA)]);
  assert.equal(dm.calls.filter((u) => u.endsWith(`${HUMIRA}.xml`)).length, 1);
  assert.equal(dm.calls.filter((u) => u.includes('/history.json')).length, 1);
});

test('items with the same key run in order; different keys run together', async () => {
  const { inGroups } = await import('../src/app/check.js');
  const log = [];
  const items = ['a1', 'b1', 'a2', 'c1', 'b2', 'a3'];
  await inGroups(items, (x) => x[0], 2, async (x, i) => { log.push(`start ${x}`); await new Promise((r) => { setTimeout(r, 5); }); log.push(`end ${x}@${i}`); });
  const ends = log.filter((l) => l.startsWith('end'));
  assert.equal(ends.length, 6);
  for (const k of ['a', 'b', 'c']) {
    const mine = ends.filter((l) => l.startsWith(`end ${k}`)).map((l) => l.slice(4, 6));
    assert.deepEqual(mine, [...mine].sort(), `${k} items in order`);
  }
  assert.ok(ends.includes('end c1@3') && ends.includes('end a3@5'), 'each item keeps its index');
  const at = (prefix) => log.findIndex((l) => l.startsWith(prefix));
  assert.ok(at('start b1') < at('end a1'), 'two keys at once');
  assert.ok(at('start c1') > at('end a1'), 'not more than two at once');
});
