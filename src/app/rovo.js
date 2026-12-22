import { findDurations, showDays } from '../resolver/durations.js';
import { findProducts } from '../products/catalog.js';
import { RETRY_NOTE } from './retry.js';
// Rovo actions: answer in plain text an agent can quote. Each line names the
// number, the verdict, and the label sentence (with version) it rests on.

import { checkPage } from './check.js';
import { VERDICT } from '../history/timeline.js';
import { WORST_FIRST, stateWords, stateOf, productName, emptyNote, seenNote, hiddenNote } from '../frontend/summary.js';

// A too-warm number has the right days; its risk is heat, not time.
const WARM_EFFECT = 'The medicine may be kept warmer than the label allows.';
const EFFECT = { stricter_than_label: 'Good medicine is thrown away early.', looser_than_label: 'The medicine may be kept past its limit.' };
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export function describe(findings, { limit = 12, unread = [], hidden = null } = {}) {
  if (!findings.length) return unread.length || hiddenNote(hidden) ? emptyNote(unread, 'it', hidden) : 'No storage or handling numbers with a known product were found.';
  const seen = [seenNote(unread), hiddenNote(hidden)].filter(Boolean).join(' ');
  // The same number for the same product with the same verdict, said twice on
  // a page ("up to 10 days ... discard after 10 days"), is one finding to read.
  const groups = new Map();
  for (const f of findings) {
    const key = paragraph(f, 1);
    groups.set(key, [groups.get(key)?.[0] ?? f, (groups.get(key)?.[1] ?? 0) + 1]);
  }
  const unique = [...groups.values()];
  // When not all fit, the ones that can hurt a patient come first (review 26: 12 waste rows hid one).
  if (unique.length > limit) unique.sort(([a], [b]) => WORST_FIRST.indexOf(stateOf(a)) - WORST_FIRST.indexOf(stateOf(b)));
  const out = unique.slice(0, limit).map(([f, n]) => paragraph(f, n));
  if (unique.length > limit) {
    const risky = unique.slice(limit).filter(([f]) => stateOf(f) === 'risk').length;
    out.push(`${unique.length - limit} more not listed${risky ? `, ${risky} of them a patient risk` : ''}; the line under the page title opens the full list.`);
  }
  if (seen) out.push(seen);
  return out.join('\n\n');
}

const day = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' }) : null);

/**
 * What an agent may do with the number, said first: an agent about to repeat
 * a page's number needs a yes or no before the reasons (F3 research,
 * 2026-12-08: "Ship with confidence" applied to what agents repeat).
 */
export function relay(f) {
  const s = stateOf(f);
  const d = f.labelDate ?? day(f.label?.effectiveDate);
  const per = f.label?.version ? ` (label version ${f.label.version}${d ? `, ${d}` : ''})` : '';
  if (s === 'right') return `You may repeat it${per}.`;
  if (s === 'hand') return 'Do not repeat it until a person checks.';
  if (s === 'beyond' || s === 'dismissed') return null;
  if (f.verdict === 'warmer_than_label' || f.temperature) return `Do not repeat it: the label allows a lower room temperature${per}.`;
  if (Number.isInteger(f.labelDays)) return `Do not repeat it: the label says ${showDays(f.labelDays)}${per}.`;
  return `Do not repeat it${per}.`;
}

/** One finding as a paragraph; n > 1 says how often the page repeats it. */
function paragraph(f, n) {
  // A generic name on several labels: older versions may give the number, so
  // "no version gives it" would be untrue; say what was checked.
  // The state names every screen uses (Right, Wrong: waste, Needs Manual Verification ...), then why.
  const head = stateWords(f);
  const parts = [`"${f.raw}" for ${productName(f, 'an unidentified product')}${n > 1 ? ` (written ${n} times)` : ''}: ${head}.`];
  if (relay(f)) parts.push(relay(f));
  if (f.message) parts.push(f.message);
  if (f.code === 'TIME_PASSED' || f.code === 'TIME_LEFT') parts.push(`No fix is offered: ${f.fixBlocked}`);
  // The label message often states the effect already; say it once.
  const said = /thrown away|after it should be/.test(f.message ?? '');
  if (f.verdict === 'warmer_than_label' || f.temperature) parts.push(WARM_EFFECT);
  if (f.verdict !== 'warmer_than_label' && f.direction && EFFECT[f.direction] && !said) parts.push(EFFECT[f.direction]);
  if (f.since) parts.push(`Last right in label version ${f.since.lastRight.version} (${f.since.lastRight.date}); changed in version ${f.since.firstWrong.version} (${f.since.firstWrong.date}).`);
  // The two label sentences, word for word, so the agent can quote them instead of paraphrasing.
  if (f.since?.lastRight?.quote) parts.push(`Version ${f.since.lastRight.version} said: "${f.since.lastRight.quote}"`);
  if (f.since?.firstWrong?.quote) parts.push(`Version ${f.since.firstWrong.version} changed it to: "${f.since.firstWrong.quote}"`);
  if (f.since?.unreadAfter) parts.push(`${f.since.unreadAfter} later label versions were not read; it was wrong in every later version that was.`);
  else if (f.quotes?.[0]) parts.push(`Label: "${f.quotes[0]}"`);
  if (f.written?.message) parts.push(f.written.message);
  return parts.join(' ');
}

// A long draft is read in full up to here; anything past it is said, never dropped in silence (review 26).
export const TEXT_MAX = 20000;
// Assistants write in Markdown: "**30** days", "| Humira | 30 days |".
const plain = (l) => l.replace(/(\*\*|__|`)(?=\S)(.*?)(?<=\S)\1/g, '$2').replace(/^\s*#{1,6}\s+/, '').replace(/^\s*[*+-]\s+/, '');
const RULE_ROW = /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?::?-{2,}:?\s*)?$/;
function markdownBody(text) {
  const lines = text.split(/\n+/);
  const out = [];
  let rows = [];
  const flush = () => {
    if (rows.length) out.push(`<table><tbody>${rows.map(({ cells, head }) => `<tr>${cells.map((x) => (head ? `<th>${esc(plain(x))}</th>` : `<td>${esc(plain(x))}</td>`)).join('')}</tr>`).join('')}</tbody></table>`);
    rows = [];
  };
  for (const [i, l] of lines.entries()) {
    if (/^\s*\|.*\|\s*$/.test(l) || RULE_ROW.test(l) || RULE_ROW.test(lines[i + 1] ?? '') || (rows.length && l.includes('|'))) {
      if (!RULE_ROW.test(l)) rows.push({ cells: l.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim()), head: RULE_ROW.test(lines[i + 1] ?? '') });
      continue;
    }
    flush();
    const h = /^\s*#{1,6}\s+\S/.test(l);
    out.push(h ? `<h3>${esc(plain(l))}</h3>` : `<p>${esc(plain(l))}</p>`);
  }
  flush();
  return out.join('');
}

// A sheet sent as one line: "vial: 30 days ... 77°F. dulaglutide pen: 14 days ... 86°F" reads as one sentence
// (generic names start with a small letter) and the forms get mixed up. A medicine starts its own line after a
// full stop or a slash, or where it heads its entry ("dulaglutide pen:"), whatever joins the entries, but only
// when every such piece with a number says for itself how it is stored.
const HOW_STORED = /room[- ]temp|fridge|refrigerat|\d\s*°?\s*[FC]\b/i;
const HEADS_ENTRY = /^[^\d\n:;.,|]{2,60}:\s/;
function ownLines(text, catalog) {
  const at = findProducts(catalog, text).map((p) => p.start).sort((x, y) => x - y).filter((i) => {
    const line = text.slice(0, i).split('\n').at(-1);
    return !line.includes('|') && ((/[a-z]/.test(text[i]) && /\.\s+$|\s\/\s+$/.test(line)) || (HEADS_ENTRY.test(text.slice(i)) && findDurations(line).length > 0));
  });
  const pieces = [0, ...at].map((i, k, all) => text.slice(i, all[k + 1]).trimEnd());
  return pieces.every((x) => !findDurations(x).length || HOW_STORED.test(x)) ? pieces.join('\n') : text;
}

/** Check a sentence someone pasted (or an AI wrote). Nothing is stored. */
export async function checkText(text, { catalog, labels, now = Date.now }) {
  const whole = String(text ?? '').trim();
  const clean = whole.slice(0, TEXT_MAX);
  const cut = whole.length > TEXT_MAX ? `\n\nOnly the first ${TEXT_MAX.toLocaleString('en-US')} characters were read; send the rest as a second text.` : '';
  if (!clean) return 'Give me the sentence to check, with the product name and the number of days.';
  const m = new Map();
  const scratch = { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
  const rec = await checkPage({ pageId: 'rovo', title: '', body: markdownBody(ownLines(clean, catalog)) }, { catalog, labels, store: scratch, now });
  // Pasted text is not a page: say "the text" in the label messages.
  // Pasted text is never checked again, so it is not promised a retry.
  const asText = (msg) => (msg ? msg.replace(RETRY_NOTE, 'Ask again in a few minutes.').replace(/\b([Tt])he page\b/g, (_, t) => `${t}he text`) : msg);
  // Answer in the order the numbers were given, so an agent can match them up.
  const at = (f) => {
    const e = String(f.excerpt ?? '').replace(/^…|…$/g, '');
    const i = clean.indexOf(e.slice(0, 40));
    return i < 0 ? Infinity : i + Math.max(0, e.indexOf(f.raw));
  };
  // Two numbers with the same words ("Humira ... 14 days; Enbrel ... 14 days") tie: the medicine named first goes first (review 22).
  const named = (f) => { const w = String(f.product?.name ?? '').split(/\s+/)[0].toLowerCase(); const i = w ? clean.toLowerCase().indexOf(w) : -1; return i < 0 ? Infinity : i; };
  const inOrder = [...rec.findings].sort((x, y) => at(x) - at(y) || named(x) - named(y));
  // A number with no medicine Perse holds: say so, and point to the question
  // path, which looks a name up on DailyMed (free-play pass: "Aranesp can be
  // left out for 7 days" got only "no ... known product").
  const others = [...new Set(inOrder.map((f) => f.other))];
  if (!inOrder.length || (others.length && others.every(Boolean))) {
    const n = inOrder[0] ?? findDurations(clean)[0];
    // A medicine Perse holds, but a number that is not about storage
    // ("Enbrel refills ship within 14 days", review 11).
    const held = n && !others.length && findProducts(catalog, clean)[0];
    if (held) return `This text names ${held.text}, but "${n.raw}" is not a storage time Perse can check against its label, so nothing was checked.${cut}`;
    if (n) return `Perse found a storage number ("${n.raw}") but no medicine it holds in this text${others.length ? ` (it is about ${others.join(', ')})` : ''}, so nothing was checked. To check a medicine Perse does not hold, ask how long it keeps (for example "How long can it stay at room temperature?" with its name): Perse then looks the name up on DailyMed.${cut}`;
  }
  // An assistant that sent a settings file read "none found" as "nothing wrong".
  if (!inOrder.length && !rec.unread?.length) return `${describe([])} That is not an all-clear: send each number in a sentence with the medicine's name, its form and the unit, one medicine per line.${cut}`;
  return describe(inOrder.map((f) => ({ ...f, message: asText(f.message) })), { unread: rec.unread }) + cut;
}
