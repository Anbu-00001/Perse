// Review (P5): the five-page fictional "Acme" sample, its sealed
// answer key (written from the labels, not from Perse) and the grader keyed by
// row id. The pages run end to end against real FDA label files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SAMPLE_PAGES, SAMPLE_TITLE, sampleParentBody } from '../src/app/sample.js';
import { labelService } from '../src/app/labels.js';
import { checkPage } from '../src/app/check.js';
import { buildCatalog } from '../src/products/catalog.js';
import { findClaims } from '../src/page/claims.js';
import { VERDICT } from '../src/history/timeline.js';
import { headline, stateOf } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import { gradeSample, foundFromLog } from '../scripts/sample-grade.js';
import { fakeDailyMed, memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const keyText = readFileSync(new URL('../drill/acme-key.json', import.meta.url), 'utf8');
const key = JSON.parse(keyText);
const text = (html) => html.replace(/<[^>]+>/g, ' ');

async function check(page, pageId) {
  const store = memoryStore();
  return checkPage({ pageId, title: page.title, spaceId: 's', version: 1, body: page.body }, { catalog, labels: labelService({ store, fetch: fakeDailyMed().fetch }), store, now: () => Date.parse('2026-12-02T00:00:00Z') });
}
const namesOf = (f) => (f.product ? [f.product.name] : (f.named ?? []).map((x) => x.name));
let checked = null;
const checkAll = async () => {
  checked ??= await Promise.all(SAMPLE_PAGES.filter((p) => !['rovo-draft-faq', 'real-pharmacy-chart'].includes(p.slug)).map(async (p, i) => ({ slug: p.slug, rec: await check(p, String(100 + i)) })));
  return checked;
};

test('every sample page says it is fictional and not medical advice, and none is framed as a clinic', () => {
  assert.equal(SAMPLE_PAGES.length, 7);
  for (const body of [sampleParentBody(), ...SAMPLE_PAGES.filter((p) => p.slug !== 'real-pharmacy-chart').map((p) => p.body)]) {
    assert.match(body, /Fictional sample for Perse; not medical advice/);
    assert.doesNotMatch(body, /clinic/i);
  }
  assert.match(SAMPLE_TITLE, /fictional/);
  assert.equal(findClaims({ title: SAMPLE_TITLE, body: sampleParentBody() }, catalog).length, 0, 'the parent page has no numbers of its own');
  assert.match(SAMPLE_PAGES.find((p) => p.slug === 'excursion-humira').body, /fictional, made up for this sample/, 'the made-up stability data says so in its own text');
});

test('the answer key is sealed by its hash, and every row is on its page', () => {
  const recorded = readFileSync(new URL('../drill/acme-key.sha256', import.meta.url), 'utf8').split(/\s+/)[0];
  assert.equal(createHash('sha256').update(keyText).digest('hex'), recorded);
  assert.equal(new Set(key.rows.map((r) => r.id)).size, key.rows.length, 'row ids are unique');
  for (const r of key.rows) {
    const page = SAMPLE_PAGES.find((p) => p.slug === r.page);
    assert.ok(page, r.id);
    assert.equal(r.id, `${r.page}/${r.products.join('+') || '-'}/${r.days}`);
    assert.match(text(page.body), new RegExp(`\\b${r.days} (business )?days\\b`), r.id);
    for (const name of r.products) assert.ok(text(page.body).includes(name), `${r.id}: ${name}`);
    if (r.expect !== 'none' && r.expect !== 'beyond') assert.ok(r.quote, `${r.id} quotes the label that settles it`);
  }
});

test('the five written pages, checked end to end against real FDA label files, grade exactly against the key', async () => {
  const found = Object.fromEntries((await checkAll()).map(({ slug, rec }) => [slug, rec.findings.map((f) => ({ names: namesOf(f), days: f.days, verdict: f.verdict }))]));
  const out = gradeSample(key, found);
  assert.deepEqual(out.misses, []);
  assert.deepEqual(out.extra, []);
  assert.equal(out.exact, key.rows.length);
});

test('the grader matches by row id: another order grades the same; a missed or extra number counts against Perse', () => {
  const found = {
    'app-reminder-spec': [
      { names: ['Ozempic'], days: 56, verdict: VERDICT.CURRENT },
      { names: ['Humulin 70/30'], days: 31, verdict: VERDICT.RIGHT_FOR_ANOTHER_LINE },
      { names: ['BASAGLAR'], days: 28, verdict: VERDICT.CURRENT },
      { names: ['Humalog'], days: 28, verdict: VERDICT.CURRENT },
      { names: ['Lantus'], days: 28, verdict: VERDICT.CURRENT },
    ],
  };
  const page = (o) => gradeSample({ rows: key.rows.filter((r) => r.page === 'app-reminder-spec') }, o);
  assert.equal(page(found).exact, 5);
  assert.equal(page({ 'app-reminder-spec': [...found['app-reminder-spec']].reverse() }).exact, 5);
  const missed = page({ 'app-reminder-spec': found['app-reminder-spec'].slice(1) });
  assert.deepEqual(missed.misses.map((m) => [m.id, m.got]), [['app-reminder-spec/Ozempic/56', 'none']]);
  const extra = page({ 'app-reminder-spec': [...found['app-reminder-spec'], { names: [], days: 3, verdict: VERDICT.NEEDS_MANUAL }] });
  assert.equal(extra.exact, 5);
  assert.equal(extra.extra.length, 1);
  const wrong = page({ 'app-reminder-spec': found['app-reminder-spec'].map((f) => (f.days === 31 ? { ...f, verdict: VERDICT.CURRENT } : f)) });
  assert.deepEqual(wrong.misses.map((m) => [m.id, m.expect, m.got]), [['app-reminder-spec/Humulin 70/30/31', 'wrong', 'right']]);
  // A "none" row is missed when Perse flags that number.
  const call = gradeSample({ rows: key.rows.filter((r) => r.page === 'call-guide-prolia') }, { 'call-guide-prolia': [{ names: ['Prolia'], days: 14, verdict: VERDICT.STALE }, { names: [], days: 7, verdict: VERDICT.NEEDS_MANUAL }] });
  assert.deepEqual(call.misses.map((m) => m.id), ['call-guide-prolia/-/7']);
});

test('the grader reads the Forge log: page ids from "sample page" lines, verdicts from the last check of each page', async () => {
  const all = await checkAll();
  const log = [
    ...all.map(({ slug, rec }) => `INFO sample page ${slug} ${rec.pageId}`),
    `INFO verdicts page ${all[0].rec.pageId} v1: x=current`, // an earlier check, replaced by the later one
    ...all.map(({ rec }) => `INFO verdicts page ${rec.pageId} v1: ${rec.findings.map((f) => `${f.id}=${f.verdict}`).join(' ')}`),
  ].join('\n');
  const out = gradeSample(key, foundFromLog(log, catalog));
  assert.equal(out.exact, key.rows.length);
  assert.deepEqual(out.extra, []);
});

test('one number for several named products is checked against each label; a person splits the line when they differ', async () => {
  const one = async (line) => (await check({ title: 'Training', body: `<p>${line}</p>` }, 'x')).findings;
  const [mixed] = await one('Lantus and Toujeo pens: 28 days once opened.');
  assert.equal(mixed.verdict, VERDICT.NEEDS_MANUAL);
  assert.equal(mixed.code, 'SEVERAL_PRODUCTS');
  assert.deepEqual(mixed.family.right, ['Lantus']);
  assert.deepEqual(mixed.family.wrong.map((w) => w.labelDays), [56]);
  assert.match(headline(mixed), /28 days is right for Lantus, wrong for TOUJEO: give each product on this line its own number/);
  const [both] = await one('Lantus and Basaglar pens: 28 days once opened.');
  assert.equal(both.verdict, VERDICT.CURRENT);
  assert.equal(both.code, 'MATCHES_EVERY_PRODUCT');
  const [neither] = await one('Lantus and Basaglar pens: 42 days once opened.');
  assert.equal(neither.verdict, VERDICT.NOT_IN_LABEL);
  assert.equal(neither.code, 'WRONG_FOR_EVERY_PRODUCT');
  assert.match(neither.message, /wrong for each product named/);
});

// The sixth page is Rovo's own draft, word for word; its key was sealed before
// the page was added. Graded with Perse's dated copy of DailyMed, offline.
import copy from '../src/products/label-copy.json' with { type: 'json' };
const rovoKeyText = readFileSync(new URL('../drill/rovo-page-key.json', import.meta.url), 'utf8');
const rovoKey = JSON.parse(rovoKeyText);

test('the Rovo page key is sealed by its hash, and the page is Rovo\'s text with its six numbers', () => {
  const recorded = readFileSync(new URL('../drill/rovo-page-key.sha256', import.meta.url), 'utf8').split(/\s+/)[0];
  assert.equal(createHash('sha256').update(rovoKeyText).digest('hex'), recorded);
  const page = SAMPLE_PAGES.find((p) => p.slug === 'rovo-draft-faq');
  assert.match(page.body, /Written by Rovo, Confluence's AI, on 2026-12-06 .* kept word for word/);
  for (const r of rovoKey.rows) {
    assert.match(text(page.body), new RegExp(`\\b${r.days} days\\b`), r.id);
    assert.ok(text(page.body).includes(r.products[0]), r.id);
  }
});

test('Rovo\'s page grades exactly against its key: three wrong (one a patient risk), three right', async () => {
  const page = SAMPLE_PAGES.find((p) => p.slug === 'rovo-draft-faq');
  const store = memoryStore();
  const offline = labelService({ store, fetch: async () => { throw new Error('offline'); }, copy });
  const rec = await checkPage({ pageId: '106', title: page.title, spaceId: 's', version: 1, body: page.body }, { catalog, labels: offline, store, now: () => Date.parse('2026-12-06T12:00:00Z') });
  const out = gradeSample(rovoKey, { 'rovo-draft-faq': rec.findings.map((f) => ({ names: namesOf(f), days: f.days, verdict: f.verdict })) });
  assert.deepEqual(out.misses, []);
  assert.deepEqual(out.extra, []);
  assert.equal(out.exact, 6);
  assert.equal(rec.findings.filter((f) => stateOf(f) === 'risk').length, 1, 'Rystiggo: too few days and too warm');
});
