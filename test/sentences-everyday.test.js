// Sentences and page shapes written to look for wrong answers (2026-12-19, 216 in
// all): office lines called wrong with a fix offered, and real limits passed over
// because they were put in everyday words. Read against the shipped label copy, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog } from '../src/products/catalog.js';
import { checkPage } from '../src/app/check.js';
import { labelService } from '../src/app/labels.js';
import { findDurations } from '../src/resolver/durations.js';
import { detectCondition } from '../src/resolver/conditions.js';
import { stateOf } from '../src/frontend/summary.js';
import { net } from '../src/dailymed/client.js';
import { memoryStore } from './support/fixture-dailymed.js';
import defaultCatalog from '../src/products/default-catalog.json' with { type: 'json' };
import copy from '../src/products/label-copy.json' with { type: 'json' };

net.waitMs = 0;
const catalog = buildCatalog(defaultCatalog);
const states = async (body) => {
  const store = memoryStore();
  const labels = labelService({ store, copy, fetch: async () => { throw new Error('offline'); } });
  return (await checkPage({ pageId: 'p', title: 'Team notes', body: body.startsWith('<') ? body : `<p>${body}</p>` }, { catalog, labels, store })).findings.map(stateOf);
};
const all = async (want, lines) => { for (const l of lines) assert.deepEqual(await states(l), want, l); };

test('what staff or a device does, and when, is not a storage limit', async () => {
  await all([], [
    'The Humira temperature excursion report is due within 3 days.',
    'We review this Humira storage page every 90 days.',
    'Our fridge alarm for the Humira stock sounds after 2 hours.',
    'Fridge temperature for Humira stock is logged every 12 hours.',
    'Pharmacy replies to Humira storage questions within 2 days.',
    'The pharmacy fridge holding Humira is cleaned every 14 days.',
  ]);
});

test('the same words beside a real limit hide nothing', async () => {
  await all(['risk'], [
    'Humira pens are checked weekly and discarded after 21 days.',
    'Check the Humira pen, then discard it after 21 days.',
    'Reminder alert: after 21 days at room temperature, throw away the Humira pen.',
    'Alert: Humira pens can stay out of the fridge for 21 days.',
    'Update: Humira pens, after 21 days out of the fridge, must be binned.',
  ]);
});

test('"7 days a week" and "24 hours a day" say how often, not how long', async () => {
  assert.deepEqual(findDurations('open 7 days a week, 24 hours a day, two days per week, 5 days/week'), []);
  assert.deepEqual(findDurations('good for 7 days at room temperature').map((d) => d.days), [7]);
  await all([], ['Our pharmacy is open 7 days a week and stocks Humira.', 'Ozempic clinic: room 14, open 5 days a week.']);
});

test('everyday ways to say "out of the fridge" are read as room temperature', async () => {
  await all(['risk'], [
    "Humira doesn't need the fridge for the first 21 days.",
    "Humira pens don't need refrigeration for up to 30 days.",
    "Humira pens don't have to be refrigerated for up to 21 days.",
    'Humira pens can travel without a cooler for up to 21 days.',
    'humira pens r/t x 21 days',
  ]);
  await all(['right'], ["Humira pens don't need the fridge for up to 14 days.", 'Humira pens can travel without a cooler for up to 14 days.', 'Humira pens r/t 14 days.']);
});

test('each of those ways gives the condition by itself', () => {
  for (const s of ['travels without a cooler', "doesn't need the fridge", "don't have to be refrigerated", 'pens r/t']) assert.equal(detectCondition(s).temp, 'rt', s);
  assert.equal(detectCondition('needs the fridge').temp, 'fridge');
});

test('a limit said as "a couple of months", "day 30", "finish it in" or "use it within" is read', async () => {
  await all(['risk'], [
    'Humira pens are good for a couple of months outside the fridge.',
    'Rystiggo vials can be used up to day 30 out of the fridge.',
    'Rystiggo vials left out of the fridge can be used up to day 30.',
    'Day 25 out of the fridge is still OK for Rystiggo.',
    'Once you start a Lantus SoloStar, finish it in 42 days.',
    '<ol><li>Take the Humira pen out of the fridge.</li><li>Use it within 21 days.</li></ol>',
  ]);
  await all(['right'], ['Humira pens can be used up to day 14 out of the fridge.']);
});

test('the label\'s number used twice over goes to a person', async () => {
  // The number, and putting it back: two questions.
  await all(['hand', 'hand'], ['Humira can be left out for 14 days, then put back in the fridge and used for another 14 days.']);
  await all(['right'], ['Humira pens can be left out for 14 days. Do not use a pen for another 14 days: throw it away.']);
});

test('an expand or panel titled with a medicine heads what is inside it, and nothing after', async () => {
  const panel = (title, inside) => `<ac:structured-macro ac:name="expand"><ac:parameter ac:name="title">${title}</ac:parameter><ac:rich-text-body>${inside}</ac:rich-text-body></ac:structured-macro>`;
  await all(['risk'], [panel('Humira', '<p>Room temperature: 30 days</p>'), `<h2>Humira</h2>${panel('Note', '<p>Room temperature: 30 days</p>')}`]);
  // A heading inside the panel ends with it: "Storage" below is Humira's again.
  await all(['risk'], [`<h2>Humira</h2>${panel('Note', '<h2>Rystiggo</h2><p>Keep it cold.</p>')}<h3>Storage</h3><p>Room temperature: 20 days</p>`]);
  await all(['right'], [`<h2>Trulicity</h2>${panel('Humira', '<p>Keep it cold.</p>')}<p>Room temperature: 14 days</p>`, `<h2>Rystiggo</h2>${panel('Humira', '<p>Keep it cold.</p>')}<p>Room temperature: 20 days</p>`]);
});

test('a medicine on a line of its own heads the lines under it', async () => {
  await all(['risk', 'right'], ['<p>Humira</p><p>Room temp: 30 days</p><p>Trulicity pen:</p><p>Room temp: 14 days</p>']);
  await all(['hand'], ['<p>We stock Humira</p><p>Trulicity is out of stock</p><p>Room temp: 30 days</p>']);
});

test('a myth is quoted to be denied; a right page gets no fix that makes it wrong', async () => {
  await all(['right'], ["It's a myth that Humira lasts 30 days at room temperature; it lasts 14 days."]);
  await all([], ["It's a myth that Humira only lasts 14 days at room temperature."]);
});

test('"leave it out for more than" is a limit; clinic notes and stock are not', async () => {
  await all(['risk'], ['Never leave Humira out for more than 30 days.']);
  await all(['right'], ['Never leave Humira out for more than 14 days.']);
  await all([], ['Humira clinic notes are kept for 30 days.', 'We keep Humira in stock for 30 days of demand.']);
});
