// Changing one wrong number on a page to the label's number, only when a
// person asks. The page body is edited as a string, so macros and markup are
// left exactly as they were; only the one occurrence of the number changes.
// When Perse cannot be sure which occurrence it is, it refuses.

import { pageSegments, findClaims } from './claims.js';
import { findingId } from '../app/ids.js';

// Only plain day counts are changed: "14 days", "14 day", "14-day".
const PLAIN_DAYS = /^(\d{1,3})(\s|-)?(days?)$/i;

const count = (s, raw) => (raw ? s.split(raw).length - 1 : 0);
function textNodes(node, out = []) {
  for (const c of Array.from(node.childNodes ?? [])) {
    if (c.nodeType === 3 || c.nodeType === 4) out.push(c);
    else if (c.nodeType === 1) textNodes(c, out);
  }
  return out;
}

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
  const seg = pageSegments(page.body)[c.index];
  const nodes = seg?.nodes ?? [];
  if (!nodes.length) return { error: 'Perse cannot place this number safely. Change it by hand.' };
  const prefix = c.text.length - seg.text.length;
  const local = count(seg.text.slice(0, c.at - prefix), c.raw);
  const mine = nodes.flatMap((n) => textNodes(n));
  // The number must sit inside one piece of text, as many times as the
  // segment shows it; otherwise markup splits it and a string edit could miss.
  if (mine.reduce((a, t) => a + count(t.nodeValue, c.raw), 0) !== count(seg.text, c.raw)) {
    return { error: 'Perse cannot place this number safely (it is split by formatting). Change it by hand.' };
  }
  const all = textNodes(nodes[0].ownerDocument.documentElement);
  const first = all.indexOf(mine[0]);
  const before = all.slice(0, first).reduce((a, t) => a + count(t.nodeValue, c.raw), 0);
  const total = all.reduce((a, t) => a + count(t.nodeValue, c.raw), 0);
  return { claim: c, ordinal: before + local, total };
}

/** Occurrences of `raw` outside tags in a storage string, as start offsets. */
export function textOccurrences(html, raw) {
  const out = [];
  let inTag = false;
  for (let i = 0; i < html.length; i += 1) {
    const ch = html[i];
    if (inTag) { if (ch === '>') inTag = false; continue; }
    if (ch === '<') { inTag = true; continue; }
    if (html.startsWith(raw, i)) { out.push(i); i += raw.length - 1; }
  }
  return out;
}

/**
 * The page body with one finding's number changed to `days`.
 * @returns {{body:string, from:string, to:string} | {error:string}}
 */
export function fixedBody({ page, catalog, id, days, nth = null }) {
  if (!Number.isInteger(days) || days <= 0 || days > 999) return { error: 'The label gives no single number to use here.' };
  const place = placeFinding(page, catalog, id, nth);
  if (place.error) return place;
  const { claim, ordinal, total } = place;
  const m = claim.raw.match(PLAIN_DAYS);
  if (!m) return { error: `Perse only changes plain day counts like "14 days"; change "${claim.raw}" by hand.` };
  if (Number(m[1]) === days) return { error: 'The page already says that.' };
  const at = textOccurrences(page.body, claim.raw);
  if (at.length !== total || ordinal >= at.length) return { error: 'Perse cannot place this number safely. Change it by hand.' };
  // "1 day" becomes "7 days" and "14 days" becomes "1 day" (blind judge round 11);
  // "14-day" stays as typed, since "a 30-day supply" is singular.
  const unit = m[2] === '-' ? m[3] : `${m[3].replace(/s$/i, '')}${days === 1 ? '' : (m[3] === m[3].toUpperCase() ? 'S' : 's')}`;
  const to = `${days}${m[2] ?? ''}${unit}`;
  const body = page.body.slice(0, at[ordinal]) + to + page.body.slice(at[ordinal] + claim.raw.length);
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
