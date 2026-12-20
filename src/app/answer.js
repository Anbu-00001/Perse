// "How long can an opened Lantus pen stay out of the fridge?": answered from
// the current FDA label, never from memory. Perse picks the label's storage
// lines for the product, form and condition the question names, quotes each
// one word for word with the label version, and states a number only where
// its own check of that row agrees with the label (as the chart writer does).

import { findProducts } from '../products/catalog.js';
import { findForms, describeForm } from '../resolver/forms.js';
import { detectCondition, describeCondition } from '../resolver/conditions.js';
import { showDays } from '../resolver/durations.js';
import { silentAxes } from '../resolver/resolve.js';
import { rowMatchesLabel } from './chart.js';
import { returnLines } from '../page/limits.js';

const MAX_PRODUCTS = 3;
const MAX_LINES = 6;
const SPECIAL = new Set(['reconstituted', 'shipping']);
const fits = (asked, line) => !asked || !line || line === asked || line === 'any' || asked === 'any';

/** The label lines a question asks about; `narrowed` is false when Perse fell back to every storage line. */
export function linesFor(question, label) {
  const lines = (label?.lines ?? []).filter((l) => l.quote);
  const kinds = new Set(findForms(question).map((f) => f.kind));
  const asked = detectCondition(question);
  const formOk = (l) => !kinds.size || !(l.forms ?? []).length || l.forms.some((f) => kinds.has(f.kind));
  const useOk = (l) => (SPECIAL.has(l.condition?.use) ? l.condition.use === asked.use : fits(asked.use, l.condition?.use));
  const exact = lines.filter((l) => formOk(l) && useOk(l) && fits(asked.temp, l.condition?.temp));
  // "a Wegovy FlexTouch pen": that device's lines, not also the label's lines for pens in general.
  const devices = new Set(findForms(question).map((f) => f.device).filter(Boolean));
  const sameDevice = devices.size ? exact.filter((l) => (l.forms ?? []).some((f) => devices.has(f.device))) : [];
  if (sameDevice.length) return { lines: sameDevice, narrowed: true };
  if (exact.length) return { lines: exact, narrowed: Boolean(kinds.size || asked.use || asked.temp) };
  const plain = lines.filter((l) => !SPECIAL.has(l.condition?.use));
  const byForm = plain.filter(formOk);
  return { lines: byForm.length ? byForm : plain.length ? plain : lines, narrowed: false };
}

const EXAMPLE = '"How long can an opened Lantus pen stay at room temperature?"';
const productHelp = (q) => (/\binsulins?\b/i.test(q)
  ? `Insulins keep for different times (an opened Lantus pen and an opened Toujeo pen are both insulin glargine, and their labels differ), so Perse needs the brand. Ask again with it, for example ${EXAMPLE}`
  : `Perse could not tell which medicine the question is about. Name it (brand or generic), for example ${EXAMPLE}`);

// A medicine Perse does not hold: look its name up on DailyMed (post-mortem judge,
// round 9: a judge's own medicine got "could not tell which medicine"). Answer from
// that label only when every label found under the name is the same product, so
// "Ozempic" (an injection and a tablet are both listed under it) is never guessed.
const ASK_WORDS = new Set(['how', 'long', 'can', 'could', 'does', 'stay', 'kept', 'keep', 'room', 'temperature', 'fridge', 'refrigerator', 'refrigerated', 'unrefrigerated', 'once', 'opened', 'open', 'after', 'first', 'days', 'hours', 'weeks', 'months', 'what', 'which', 'when', 'where', 'with', 'from', 'into', 'out', 'the', 'and', 'for', 'this', 'that', 'there', 'their', 'medicine', 'medication', 'drug', 'label', 'labels', 'store', 'stored', 'storage', 'stay', 'pen', 'pens', 'vial', 'vials', 'syringe', 'syringes', 'prefilled', 'autoinjector', 'injection', 'cartridge', 'safe', 'still', 'good', 'left', 'leave', 'warm', 'cold', 'frozen', 'freeze', 'use', 'used', 'using', 'take', 'taken', 'should', 'would', 'many', 'much', 'time', 'times', 'about', 'tell', 'please', 'patient', 'patients', 'faq', 'fda', 'dailymed', 'current']);
// A word that reads as a person, not a medicine, is never sent to DailyMed:
// "Maria asked how long her Ryzodeg pen lasts" sends "Ryzodeg" only (WIN-3, 2026-12-11).
const PERSON_NEXT = /^(?:asked|asks|said|says|told|tells|wants|wanted|wrote|writes|called|calls|needs|wonders|wondered|has|had|is|was|and|from)$/i;
// "Can Maria keep Aranesp out?": a word before a verb is a person when another word to look up follows the verb.
// ("How long does Aranesp keep?" still looks up Aranesp: nothing follows.)
const ACT_NEXT = /^(?:keep|keeps|kept|leave|leaves|left|store|stores|stored|use|uses|used|take|takes|took|inject|injects|give|gives|gave|get|gets|got|put|puts|bring|brings|carry|carries)$/i;
// "Can Mr Patel leave Aranesp out?": a word after a title is a person (review 24).
const TITLE = /^(?:mr|mrs|ms|miss|mx|dr|nurse|patient|caller)\.?$/i;
const FORM_NEXT = /^(?:pens?|vials?|syringes?|cartridges?|autoinjectors?|kwikpens?|flextouch|solostar|injections?|inhalers?|tablets?|bottles?|drops|cream|solution)$/i;
const OWNED = /^(?:my|her|his|their|your|our|a|an|the|of|about|for)$/i;
export function lookupWords(q) {
  const toks = [...String(q).matchAll(/[A-Za-z][A-Za-z'’]*/g)].map((m) => m[0]);
  const score = new Map();
  toks.forEach((t, i) => {
    const w = t.replace(/['’]s?$/, '');
    if (w.length < 4 || ASK_WORDS.has(w.toLowerCase())) return;
    const objectLater = ACT_NEXT.test(toks[i + 1] ?? '') && toks.slice(i + 2).some((x) => x.length >= 4 && !ASK_WORDS.has(x.toLowerCase()) && /^[A-Z]/.test(x));
    if (/['’]s?$/.test(t) || PERSON_NEXT.test(toks[i + 1] ?? '') || TITLE.test(toks[i - 1] ?? '') || objectLater) { score.set(w, -1); return; }
    if (score.get(w) === -1) return;
    const v = (FORM_NEXT.test(toks[i + 1] ?? '') ? 2 : 0) + (OWNED.test(toks[i - 1] ?? '') ? 1 : 0) + (/^[A-Z]/.test(w) ? 0.5 : 0);
    score.set(w, Math.max(score.get(w) ?? 0, v));
  });
  return [...score].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([w]) => w);
}
export async function findOnDailyMed(q, lookup) {
  const words = lookupWords(q);
  for (const w of words.slice(0, 2)) {
    let found;
    try { found = await lookup(w); } catch { return null; }
    const mine = (found ?? []).filter((d) => (String(d.title).match(/^[A-Za-z]+/)?.[0] ?? '').toLowerCase() === w.toLowerCase());
    if (!mine.length) continue;
    const what = (d) => String(d.title).replace(/\s*\[[^\]]*\]\s*$/, '').trim();
    const kinds = [...new Set(mine.map(what))];
    if (kinds.length > 1) return { choices: `"${w}" is not one of the products Perse holds, and DailyMed lists more than one product under that name: ${kinds.slice(0, 4).join('; ')}. Perse does not guess which one is meant: ask again with the form named, or a site administrator can add the right label in Apps → Perse.` };
    const best = mine.reduce((a, b) => (b.version > a.version ? b : a));
    const brand = String(best.title).match(/^[A-Za-z]+/)[0].toUpperCase();
    return { product: { setId: best.setId, name: brand }, note: `${brand} is not one of the products Perse holds, so Perse looked the name up on DailyMed and read this label: ${best.title} (set id ${best.setId}). Check that it is the product you mean.` };
  }
  return null;
}

// What was asked that the label never speaks of: then none of its numbers answers it
// ("How long can Epogen stay at room temperature?" is not its "21 days after initial
// entry", kept in the fridge; post-mortem, round 8, 2026-12-07).
function silentOn(q, label) {
  const s = silentAxes(detectCondition(q), label);
  const what = [s.use && 'this medicine once opened', s.temp && 'keeping it at room temperature'].filter(Boolean).join(' or ');
  if (s.use && !s.temp && label.singleUse) return `The label says: "${label.singleUse}" It gives no number of days once opened, and none of the sentences below is one:`;
  return what ? `The label's storage text says nothing about ${what}, so Perse gives no number for that and none of the sentences below answers it. Read the label, or ask a pharmacist:` : null;
}

// "Can Ozempic be kept in the freezer?": the label's own sentences about
// freezing. Before, the answer was "no line for exactly what was asked" over a
// label that says "Do not freeze OZEMPIC" (review 15).
const ASKS_FREEZE = /\bfreez\w*|\bfrozen?\b/i;
export function freezeLines(label) {
  const text = [...String(label?.nameText ?? '').split(/(?<=[.;•])\s+/), ...(label?.lines ?? []).map((l) => l.quote ?? '')];
  const said = [...new Set(text.map((x) => x.trim()).filter((x) => ASKS_FREEZE.test(x) && x.length <= 300))];
  const first = (x) => (/\b(?:do not|don['’]t|never|not be|avoid)\b[^.]*\b(?:freez|frozen)/i.test(x) ? 0 : 1);
  return said.sort((a, b) => first(a) - first(b)).slice(0, 2);
}

// "Can Emgality be put back in the refrigerator?": the label's own sentence about that. Before, the
// answer was "no line for exactly what was asked" over a label that says "do not place back in the
// refrigerator" (review 30).
const ASKS_RETURN = /\b(?:(?:go|goes|put|place[ds]?|placing|putting|pop|return(?:ed|ing)?|move[ds]?|stick)\b[^?.;]{0,40}?\b(?:back\s+)?(?:in|into|to|inside)|back\s+(?:in|into|to))\s+(?:the\s+|a\s+|my\s+|your\s+)?(?:refrigerat\w*|fridge)|\bre-?(?:refrigerat|chill|cool)\w*|\brefrigerated?\s+(?:it\s+)?again\b/i;
const SAYS_BACK = /\bback\b|\breturn|\bre-?(?:refrigerat|chill|cool)|\bagain\b/i;
const ASKS_TIME = /\bhow (?:long|many)\b|\b(?:days?|hours?|weeks?|months?)\b/i;

/**
 * @returns {Promise<string>} plain text an agent can repeat
 */
export async function answerStorage(question, { catalog, labels, lookup = null, at = new Date().toISOString() }) {
  const q = String(question ?? '').trim().slice(0, 1000);
  if (!q) return `Ask about one medicine, for example ${EXAMPLE}`;
  const seen = new Set();
  let products = findProducts(catalog, q).filter((p) => { const k = p.setId ?? `generic:${p.name}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const out = [];
  if (!products.length && lookup) {
    const found = await findOnDailyMed(q, lookup);
    if (found?.choices) return found.choices;
    if (found) { products = [found.product]; out.push(found.note); }
  }
  if (!products.length) return productHelp(q);
  for (const p of products.slice(0, MAX_PRODUCTS)) {
    if (!p.setId) {
      out.push(`"${p.name}" is the generic name on ${p.candidates?.length ?? 'several'} labels Perse holds (${(p.candidates ?? []).map((c) => c.name).join(', ')}), and their storage numbers can differ. Ask again with the brand name.`);
      continue;
    }
    let cur;
    try { cur = await labels.current(p.setId); } catch (e) {
      out.push(`${p.name}: the FDA label could not be read from DailyMed just now (${String(e.message).slice(0, 80)}). Try again in a few minutes; Perse does not answer storage questions from memory.`);
      continue;
    }
    const label = cur.label;
    const when = cur.publishedDate ?? label.effectiveDate;
    const head = `${p.name}, from the current FDA label on DailyMed (label version ${label.version}${when ? `, ${when}` : ''}${cur.stale ? `; DailyMed could not be read just now, so this is Perse's copy read on ${new Date(cur.stale.readAt).toISOString().slice(0, 10)}` : ''}):`;
    if (ASKS_FREEZE.test(q)) {
      const said = freezeLines(label);
      out.push(said.length ? `${head}\nThe label says: ${said.map((x) => `"${x}"`).join(' and ')}` : `${head}\nPerse found no sentence about freezing in the storage text it keeps of this label. Read the label's section 16 (How Supplied/Storage and Handling), or ask a pharmacist.`);
      continue;
    }
    const asksBack = ASKS_RETURN.test(q) && SAYS_BACK.test(q);
    let back = null;
    if (asksBack) {
      const said = returnLines(label);
      back = said.length ? `On going back in the refrigerator, the label says: ${said.map((x) => `"${x}"`).join(' and ')}` : 'On going back in the refrigerator, Perse found no sentence in the storage text it keeps of this label. Read the label\'s section 16 (How Supplied/Storage and Handling), or ask a pharmacist.';
      if (said.length && !ASKS_TIME.test(q)) { out.push(`${head}\n${back}`); continue; }
    }
    const about = asksBack ? q.replace(ASKS_RETURN, ' ') : q;
    const { lines, narrowed } = linesFor(about, label);
    const silent = silentOn(about, label);
    if (!lines.length) { out.push(`${head}\nThe label gives no storage line with a number of days that Perse can read. Read the label's section 16 (How Supplied/Storage and Handling).`); continue; }
    // Two sentences giving the same form, condition and days are one item that quotes both.
    const groups = new Map();
    for (const l of lines) {
      const form = [...new Set((l.forms ?? []).map(describeForm))].join(', ') || 'form not named in the sentence';
      const how = describeCondition(l.condition ?? {});
      const key = `${form}|${how}|${(l.values ?? []).join(',')}`;
      if (!groups.has(key)) groups.set(key, { form, how, values: l.values ?? [], quotes: [] });
      groups.get(key).quotes.push(l.quote);
    }
    const items = [];
    for (const g of [...groups.values()].slice(0, MAX_LINES)) {
      let says = '';
      if (g.values.length === 1 && !silent) {
        const r = { product: p.name, form: g.form === 'form not named in the sentence' ? '' : g.form, condition: g.how, days: g.values[0] };
        if (await rowMatchesLabel(r, p.setId, { catalog, labels, at })) says = `up to ${showDays(g.values[0])}. `;
      }
      items.push(`- ${g.form}, ${g.how === 'any condition' ? 'condition not named in the sentence' : g.how}: ${says}The label says: ${g.quotes.slice(0, 2).map((x) => `"${x}"`).join(' and ')}`);
    }
    if (groups.size > MAX_LINES) items.push(`- ${groups.size - MAX_LINES} more storage lines in the label.`);
    out.push([head, back, silent ?? (narrowed ? null : 'The label has no line for exactly what was asked, so these are all its storage lines for this product:'), ...items].filter(Boolean).join('\n'));
  }
  if (products.length > MAX_PRODUCTS) out.push(`Ask about the other ${products.length - MAX_PRODUCTS} medicines separately.`);
  out.push('These are the label\'s own words for the US label. A number is given only where Perse\'s check of that line agrees; otherwise read the quoted sentence. This is not medical advice.');
  return out.join('\n\n');
}
