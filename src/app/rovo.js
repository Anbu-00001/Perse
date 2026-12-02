// Rovo actions: answer in plain text an agent can quote. Each line names the
// number, the verdict, and the label sentence (with version) it rests on.

import { checkPage } from './check.js';
import { VERDICT } from '../history/timeline.js';

const SAY = {
  [VERDICT.CURRENT]: 'matches the current FDA label',
  [VERDICT.STALE]: 'OUT OF DATE: it matched an older version of the label',
  [VERDICT.NOT_IN_LABEL]: 'NOT IN THE LABEL: no version of the label gives this number for this form',
  [VERDICT.RIGHT_FOR_ANOTHER_LINE]: 'right for another form, not the one named',
  right_for_another_condition: 'right for another condition (for example opened instead of unopened), not the one named',
  [VERDICT.WARMER_THAN_LABEL]: 'TOO WARM: the days match but the temperature is above the label limit',
  [VERDICT.BEYOND_LABEL]: 'BEYOND THE LABEL, AS THE PAGE ITSELF SAYS: not called wrong; the label\'s number is given beside it',
  [VERDICT.NEEDS_MANUAL]: 'needs manual verification (Perse will not guess)',
  dismissed: 'marked by a person as not a drug number',
};
// A too-warm number has the right days; its risk is heat, not time.
const WARM_EFFECT = 'Effect: patient risk (medicine kept warmer than the label allows).';
const EFFECT = { stricter_than_label: 'Effect: waste (good medicine thrown away).', looser_than_label: 'Effect: patient risk (medicine kept past its limit).' };
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** One paragraph per finding. */
// A number right only for another condition is not "right for another form".
export const verdictKey = (f) => (f.verdict === 'right_for_another_line' && f.otherKind === 'condition' ? 'right_for_another_condition' : f.verdict);

export function describe(findings, { limit = 12 } = {}) {
  if (!findings.length) return 'No storage or handling numbers with a known product were found.';
  const out = findings.slice(0, limit).map((f) => {
    // A generic name on several labels: older versions may give the number, so
    // "no version gives it" would be untrue; say what was checked.
    const head = f.code === 'WRONG_FOR_EVERY_LABEL' ? 'WRONG FOR EVERY LABEL with this name: no current label gives this number' : SAY[verdictKey(f)] ?? f.verdict;
    const parts = [`"${f.raw}" for ${f.product?.name ?? 'an unidentified product'}: ${head}.`];
    if (f.message) parts.push(f.message);
    // The label message often states the effect already; say it once.
    const said = /thrown away|after it should be/.test(f.message ?? '');
    if (f.verdict === 'warmer_than_label') parts.push(WARM_EFFECT);
    else if (f.direction && EFFECT[f.direction] && !said) parts.push(EFFECT[f.direction]);
    if (f.since) parts.push(`Last right in label version ${f.since.lastRight.version} (${f.since.lastRight.date}); changed in version ${f.since.firstWrong.version} (${f.since.firstWrong.date}).`);
    // The two label sentences, word for word, so the agent can quote them instead of paraphrasing.
    if (f.since?.lastRight?.quote) parts.push(`Version ${f.since.lastRight.version} said: "${f.since.lastRight.quote}"`);
    if (f.since?.firstWrong?.quote) parts.push(`Version ${f.since.firstWrong.version} says: "${f.since.firstWrong.quote}"`);
    if (f.since?.unreadAfter) parts.push(`${f.since.unreadAfter} later label versions were not read; it was wrong in every later version that was.`);
    else if (f.quotes?.[0]) parts.push(`Label: "${f.quotes[0]}"`);
    if (f.written?.message) parts.push(f.written.message);
    return parts.join(' ');
  });
  if (findings.length > limit) out.push(`${findings.length - limit} more not listed.`);
  return out.join('\n\n');
}

/** Check a sentence someone pasted (or an AI wrote). Nothing is stored. */
export async function checkText(text, { catalog, labels, now = Date.now }) {
  const clean = String(text ?? '').trim().slice(0, 4000);
  if (!clean) return 'Give me the sentence to check, with the product name and the number of days.';
  const m = new Map();
  const scratch = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const rec = await checkPage({ pageId: 'rovo', title: '', body: clean.split(/\n+/).map((l) => `<p>${esc(l)}</p>`).join('') }, { catalog, labels, store: scratch, now });
  // Pasted text is not a page: say "the text" in the label messages.
  const asText = (msg) => (msg ? msg.replace(/\b([Tt])he page\b/g, (_, t) => `${t}he text`) : msg);
  return describe(rec.findings.map((f) => ({ ...f, message: asText(f.message) })));
}
