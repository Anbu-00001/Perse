// A one-table storage chart (Perse's first sample page, until 2026-12-02): nine
// numbers, three of them "14 days", for tests of changing one number among equal ones.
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
export function chartBody() {
  const rows = ROWS.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
  return `<p>A storage chart.</p><table><tbody><tr><th>Product</th><th>Form</th><th>Out of the refrigerator</th></tr>${rows}</tbody></table>`;
}
