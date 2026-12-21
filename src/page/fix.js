// Changing one wrong number on a page to the label's number, only when a
// person asks. The page body is edited as a string, so macros and markup are
// left exactly as they were; only the one occurrence of the number changes.
// When Perse cannot be sure which occurrence it is, it refuses.

import { pageSegments, findClaims } from './claims.js';
import { findingId } from '../app/ids.js';
import { replacement, BY_HAND } from './number.js';

// A number as the page may hold it: "14 days" is also "14&nbsp;days".
const spaced = (raw, gap) => new RegExp(String(raw).split(/\s+/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(gap), 'g');
const inText = (raw) => spaced(raw, '\\s+');
const inHtml = (raw) => spaced(raw, '(?:\\s|&nbsp;|&#160;|&#xa0;)+');
const count = (s, raw) => (raw ? [...String(s).matchAll(inText(raw))].length : 0);
function textNodes(node, out = []) {
  for (const c of Array.from(node.childNodes ?? [])) {
    if (c.nodeType === 3 || c.nodeType === 4) out.push(c);
    else if (c.nodeType === 1) textNodes(c, out);
  }
  return out;
}

const mergedCell = (node) => {
  for (let n = node; n; n = n.parentNode) if (/^t[dh]$/i.test(n.localName ?? n.nodeName ?? '')) return Number.parseInt(n.getAttribute('rowspan') ?? '1', 10) > 1;
  return false;
};

/** The claims on a page with the ids checkPage gives them (repeats numbered). */
function claimsWithIds(page, catalog) {
  const seen = new Map();
  return findClaims(page, catalog).map((c) => {
    const base = findingId(c);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { ...c, id: n > 1 ? `${base}-${n}` : base };
  });
}

/** Each finding id's place in page order. An id is built from the words before its number, so
 *  changing one number renames the next one within 48 characters; its place stays the same. */
export const placesOf = (page, catalog) => new Map(claimsWithIds(page, catalog).map((c, n) => [c.id, n]));

/** Where `raw` of the finding sits among all text on the page: its ordinal, or an error.
 *  `nth`, when given, is the finding's place in page order and is used instead of its id. */
export function placeFinding(page, catalog, id, nth = null) {
  const c = nth === null ? claimsWithIds(page, catalog).find((x) => x.id === id) : findClaims(page, catalog)[nth];
  if (!c) return { error: 'This number is no longer on the page. Open the page again.' };
  return { claim: c, ...placer(page)(c) };
}

/** A function that finds where a claim's number sits: { ordinal, total } or { error }. The page is read once. */
export function placer(page) {
  const segments = pageSegments(page.body);
  let all = null;
  return (c) => {
    const seg = segments[c.index];
    const nodes = seg?.nodes ?? [];
    if (!nodes.length) return { error: 'Perse cannot place this number safely. Change it by hand.' };
    const prefix = c.text.length - seg.text.length;
    const local = count(seg.text.slice(0, c.at - prefix), c.raw);
    const mine = nodes.flatMap((n) => textNodes(n));
    // The number must sit inside one piece of text, as many times as the
    // segment shows it; otherwise markup splits it and a string edit could miss.
    if (mine.reduce((a, t) => a + count(t.nodeValue, c.raw), 0) !== count(seg.text, c.raw)) {
      if (seg.kind === 'row' && /^\d+ [a-z]+$/i.test(c.raw) && !mine.map((t) => t.nodeValue).join('').replace(/\s+/g, ' ').includes(c.raw) && !mine.some((t) => count(t.nodeValue, c.raw))) return { error: 'The cell holds only the number; its unit is in the column heading. Change the cell by hand.' };
      return { error: 'Perse cannot place this number safely (it is split by formatting). Change it by hand.' };
    }
    all ??= textNodes(nodes[0].ownerDocument.documentElement);
    // The piece of text that holds it: a merged cell stands earlier on the page than the rest of its row.
    let inNode = local;
    const at = mine.find((t) => { const n = count(t.nodeValue, c.raw); if (inNode < n) return true; inNode -= n; return false; });
    if (!at) return { error: 'Perse cannot place this number safely. Change it by hand.' };
    if (mergedCell(at)) return { error: 'This number is in a merged cell that covers several rows, so changing it would change them all. Change it by hand.' };
    const before = all.slice(0, all.indexOf(at)).reduce((a, t) => a + count(t.nodeValue, c.raw), 0);
    return { ordinal: before + inNode, total: all.reduce((a, t) => a + count(t.nodeValue, c.raw), 0) };
  };
}

const A_DATE = String.raw`(?:(?:jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]*)\b`;
const WORKED_OUT = new RegExp(String.raw`\b${A_DATE}[^.]*\b(?:throw|discard|until|expires?|by)\b[^.]*\b${A_DATE}`, 'i');
/** Why the number cannot be changed to `days` on this page, or null: asked before the change is offered. */
export function cannotChange(place, c, days) {
  if (replacement(c.raw, days) === null) return BY_HAND(c.raw);
  // "14 days (2 weeks)": the bracketed repeat would keep the old number.
  const own = c.text.slice(c.at + c.raw.length);
  const again = /^\s*(?:\((?:[^)]*\b)?|=\s*|or\s+|,\s*(?:i\.?e\.?,?|that(?:['’]s| is))\s+)(?:\d+|an?|one|two|three|four|five|six|eight|ten|twelve)[\s-]*(?:days?|weeks?|fortnight|months?|hours?)\b[^)]{0,30}\)?/i.exec(own);
  // "2 weeks (21 days)": the time before the bracket would then disagree with it.
  const first = /(\b(?:\d+|an?|one|two|three|four|five|six|eight|ten|twelve)[\s-]*(?:days?|weeks?|months?|hours?)\s*(?:\(|=|\bor\b|,\s*(?=(?:i\.?e\.?|that)\b)))\s*(?:(?:that(?:['’]s| is)|i\.?e\.?,?|about|or|equals?)\s+)*(?:up to\s+)?$/i.exec(c.text.slice(0, c.at));
  if (first) return `The page gives a time twice here ("${c.text.slice(first.index, c.at + c.raw.length)}"). Change it by hand.`;
  if (again) return `The page gives a time twice here ("${c.raw}${again[0]}"). Change it by hand.`;
  // "... on June 1, throw it away on July 1": a date worked out from the old number.
  if (WORKED_OUT.test(c.text.slice(c.own ?? 0))) return 'The same paragraph works out a date from this time. Change both by hand.';
  return place(c).error ?? null;
}

/** Occurrences of `raw` outside tags in a storage string: [start, length]. */
function spans(html, raw) {
  return [...html.matchAll(inHtml(raw))]
    // Inside a tag: the last "<" before it is not closed yet.
    .filter((m) => html.lastIndexOf('<', m.index) <= html.lastIndexOf('>', m.index))
    .map((m) => [m.index, m[0].length]);
}
/** The same, as start offsets. */
export const textOccurrences = (html, raw) => spans(html, raw).map(([at]) => at);

/**
 * The page body with one finding's number changed to `days`.
 * @returns {{body:string, from:string, to:string} | {error:string}}
 */
export function fixedBody({ page, catalog, id, days, nth = null }) {
  if (!Number.isInteger(days) || days <= 0 || days > 999) return { error: 'The label gives no single number to use here.' };
  const place = placeFinding(page, catalog, id, nth);
  if (place.error) return place;
  const { claim, ordinal, total } = place;
  const to = replacement(claim.raw, days);
  if (to === null) return { error: BY_HAND(claim.raw) };
  if (claim.days === days) return { error: 'The page already says that.' };
  const at = spans(page.body, claim.raw);
  if (at.length !== total || ordinal >= at.length) return { error: 'Perse cannot place this number safely. Change it by hand.' };
  const [start, length] = at[ordinal];
  // "14&nbsp;days" keeps its non-breaking space: only the number changes (review 17).
  const nbsp = page.body.slice(start, start + length).match(/&nbsp;|&#160;|\u00a0/)?.[0];
  const body = page.body.slice(0, start) + (nbsp ? to.replace(/ /g, nbsp) : to) + page.body.slice(start + length);
  if (!onlyThisChanged({ page, body, claim, days, catalog })) return { error: 'Perse cannot place this number safely. Change it by hand.' };
  return { body, from: claim.raw, to, index: claim.index };
}

/** The last check before an edit is sent: the same claims, and only `claim`'s number differs, now `days`. */
export function onlyThisChanged({ page, body, claim, days, catalog }) {
  const after = findClaims({ title: page.title, body }, catalog);
  const before = findClaims(page, catalog);
  const diff = after.filter((x, i) => x.days !== before[i]?.days);
  return after.length === before.length && diff.length === 1 && diff[0].days === days && diff[0].index === claim.index;
}
