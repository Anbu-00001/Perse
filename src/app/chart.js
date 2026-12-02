// "Make a storage chart": a Confluence table written from the current FDA
// labels, one row per storage line, each with the label's own sentence and
// version. Before it is written, the chart is checked with the same code that
// checks any page; a row that does not come out right is left out and listed
// as "see the label", so Perse never writes a number it would flag.

import { describeForm } from '../resolver/forms.js';
import { describeCondition } from '../resolver/conditions.js';
import { showDays } from '../resolver/durations.js';
import { checkPage } from './check.js';

export const CHART_TITLE = 'Medicine storage chart (Perse)';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cell = (s) => `<td><p>${s}</p></td>`;

/** The storage rows one label gives: one per form, condition and number, first quote kept. */
export function chartRows(label, product, publishedDate = null) {
  const rows = [];
  const seen = new Set();
  for (const l of label?.lines ?? []) {
    if ((l.values ?? []).length !== 1) continue; // a line with two numbers needs a person
    const form = [...new Set((l.forms ?? []).map(describeForm))].join(', ');
    const condition = describeCondition(l.condition);
    const days = l.values[0];
    const key = `${form}|${condition}|${days}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ id: `r${rows.length + 1}`, product, form, condition, days, quote: String(l.quote ?? '').slice(0, 300), version: label.version, date: publishedDate ?? label.effectiveDate ?? null });
  }
  return rows;
}

const rowHtml = (r) => `<tr>${cell(esc(r.product))}${cell(esc(r.form || 'form not named in the label sentence'))}${cell(esc(r.condition))}${cell(esc(showDays(r.days)))}${cell(`“${esc(r.quote)}”`)}${cell(`${esc(r.version)}${r.date ? ` (${esc(r.date)})` : ''}`)}</tr>`;
const HEAD = `<tr>${['Product', 'Form', 'How it is kept', 'Up to', 'The label says', 'FDA label version'].map((h) => `<th><p>${h}</p></th>`).join('')}</tr>`;

/** Storage HTML for the rows; `left` are rows Perse would not write as a number. */
export function chartBody(rows, { at, left = [] }) {
  const parts = [
    `<p>Written by Perse on ${esc(at.slice(0, 10))} from the current FDA labels on DailyMed. Each row quotes the label sentence it comes from. Perse checks this page like any other: when a label changes, the row is flagged with the version that changed it.</p>`,
    rows.length ? `<table><tbody>${HEAD}${rows.map(rowHtml).join('')}</tbody></table>` : '<p>No storage numbers could be written for these products.</p>',
  ];
  if (left.length) {
    parts.push('<h2>See the label</h2><p>For these, the label line did not come out right when Perse checked its own row (for example, the sentence covers several forms at once). Read the label sentence:</p>');
    parts.push(`<ul>${left.map((r) => `<li><p>${esc(r.product)}: “${esc(r.quote)}” (label version ${esc(r.version)})</p></li>`).join('')}</ul>`);
  }
  return parts.join('');
}

const checkRow = (r) => `<table><tbody><tr><th><p>Product</p></th><th><p>Form</p></th><th><p>How it is kept</p></th><th><p>Up to</p></th></tr><tr>${cell(esc(r.product))}${cell(esc(r.form || 'form not named in the label sentence'))}${cell(esc(r.condition))}${cell(esc(showDays(r.days)))}</tr></tbody></table>`;
// The self-check reads nothing a person stored and writes nothing.
const NO_STORE = { get: async () => null, set: async () => {}, delete: async () => {} };
// One click runs inside a UI call (about 25 s): a few labels at a time.
export const MAX_CHART_PRODUCTS = 6;

/** Does Perse's own check of this one row say it matches the label of `setId`? */
export async function rowMatchesLabel(r, setId, { catalog, labels, at }) {
  const rec = await checkPage({ pageId: 'perse-chart-self-check', title: '', body: checkRow(r) }, { catalog, labels, store: NO_STORE, now: () => Date.parse(at) });
  return rec.findings.length > 0 && rec.findings.every((f) => f.verdict === 'current' && f.product?.setId === setId);
}

/**
 * Rows for the chosen products from their current labels, each one kept only
 * if Perse's own check of that row says it matches the label.
 * @param {{setId:string, name:string}[]} products
 */
export async function writeChart(products, { catalog, labels, at, max = MAX_CHART_PRODUCTS }) {
  const rows = [];
  const left = [];
  const failed = [];
  for (const p of products.slice(0, max)) {
    let label;
    let published;
    try { ({ label, publishedDate: published } = await labels.current(p.setId)); } catch { failed.push(p.name); continue; }
    // The date DailyMed published this version, the same date the byline shows.
    for (const r of chartRows(label, p.name, published)) {
      (await rowMatchesLabel(r, p.setId, { catalog, labels, at }) ? rows : left).push(r);
    }
  }
  return { rows, left, failed, body: chartBody(rows, { at, left }) };
}
