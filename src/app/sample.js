// A sample page a judge or a new site can create in one click. The wrong
// numbers on it were all found in public US storage charts published between
// 2015 and 2025; the right ones are there so the page is not all red.

export const SAMPLE_TITLE = 'Perse sample: patient-support storage answers';

const ROWS = [
  ['Enbrel', 'single-dose prefilled syringe', 'May be kept at room temperature up to 14 days'],
  ['Prolia', 'prefilled syringe', 'Once out of the refrigerator, use within 14 days'],
  ['Toujeo', 'SoloStar pen, in use', 'Keep at room temperature; discard after 28 days'],
  ['Soliqua', 'pen, in use', 'Keep at room temperature; discard after 14 days'],
  ['Humulin 70/30', 'KwikPen, in use', 'Keep at room temperature; discard after 31 days'],
  ['Apidra', 'SoloStar pen, in use', 'Room temperature up to 86°F; discard after 28 days'],
  ['Lantus', 'SoloStar pen, in use', 'Keep at room temperature; discard after 28 days'],
  ['Humalog', 'vial, in use', 'Keep at room temperature; discard after 28 days'],
  ['Ozempic', 'pen, after first use', 'Room temperature or refrigerator; discard after 56 days'],
];

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export function sampleBody() {
  const rows = ROWS.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
  return `<p>A sample page created by Perse. Each out-of-date number below was found in a public US storage chart published between 2015 and 2025. Open the Perse byline above to see what each label says, and since when.</p>`
    + `<table><tbody><tr><th>Product</th><th>Form</th><th>Out of the refrigerator</th></tr>${rows}</tbody></table>`;
}
