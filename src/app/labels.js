// Labels inside the app: the current version of each label, and older
// versions read only when a number on a page does not match today's label.
// Parsed labels are cached in storage; the raw XML never is.

import { RETRY_NOTE } from './retry.js';
import { parseSpl, formsFromSentence, isStorageQuote, unlendForms } from '../resolver/spl.js';
import { resolveClaim, pageConditionOf, STATUS } from '../resolver/resolve.js';
import { traceClaim, VERDICT, DIRECTION } from '../history/timeline.js';
import { checkTemperature } from '../resolver/temperature.js';
import { detectCondition, conditionFits } from '../resolver/conditions.js';
import { findForms, compatible } from '../resolver/forms.js';
import { sameDays, showDays } from '../resolver/durations.js';
import { readsOtherwise } from '../resolver/reading.js';
import { currentLabelXml, versionHistory, archivedVersionXml } from '../dailymed/client.js';
import { slim, copyLookup } from './labelcopy.js';

const DAY = 24 * 60 * 60 * 1000;
// Raised when the label parser reads more (2: the label's own definition of
// ambient temperature; 3: single use, the patient leaflet, "after initial entry"):
// a current label parsed by older code is read again.
export const LABEL_PARSE = 4;

/** What the overview and the daily watch need from a stored label. */
export const labelMeta = (rec) => ({ version: rec.label?.version ?? null, title: rec.label?.title ?? null, publishedDate: rec.publishedDate ?? null, checkedAt: rec.checkedAt ?? null });

/**
 * Every stored label as { setId, version, title, publishedDate, checkedAt },
 * from the small labelmeta: lines. Labels stored before those lines existed
 * are copied over once.
 */
export async function labelIndex(store, list) {
  if (!(await store.get('labelmeta-done'))) {
    for (const { key, value } of await list('label:')) await store.set(`labelmeta:${key.slice('label:'.length)}`, labelMeta(value));
    await store.set('labelmeta-done', { at: new Date().toISOString() });
  }
  return (await list('labelmeta:')).map(({ key, value }) => ({ setId: key.slice('labelmeta:'.length), ...value }));
}
// The most older versions read for one number. Galloping then bisecting
// needs about 2 x log2(listed) reads: 12 covers 45 listed versions.
export const MAX_VERSIONS_BACK = 12;
// A cited year can span several label versions; more than this and Perse says nothing about the citation.
export const MAX_IN_FORCE = 6;


// The page is about a strength, mix or form this label does not cover: its temperatures say nothing about it.
const OTHER_PRODUCT = new Set(['PRODUCT_VARIANT_NOT_IN_LABEL', 'FORM_NOT_IN_LABEL']);

/**
 * @param {{store: {get:Function, set:Function}, fetch: Function, now?: () => number, deadline?: number}} deps
 *   deadline: a time (ms) after which no more older versions are read, for
 *   callers that must answer within Forge's 25-second limit (a person waiting).
 */
/** The label line names one of these forms, or either side names none. */
const formFits = (forms, l) => !forms.length || !l.forms?.length || l.forms.some((a) => forms.some((b) => compatible(a, b)));
const SPECIAL_USE = new Set(['reconstituted', 'shipping']);

export function labelService({ store, fetch, now = () => Date.now(), copy = null, deadline = null }) {
  const memo = new Map(); // per invocation
  const fromCopy = copyLookup(copy);
  // A check reads several products at once: two asks for the same file while
  // the first is in flight share one fetch.
  const flying = new Map();
  const once = (key, fn) => {
    if (!flying.has(key)) flying.set(key, fn().finally(() => flying.delete(key)));
    return flying.get(key);
  };

  const history = (setId) => once(`hist:${setId}`, () => readHistory(setId));
  // Labels read before 2026-12-12 (stored, or in the dated copy) may still hold
  // a non-storage line (spl.js NOT_STORAGE): drop it wherever a label comes from.
  const kept = (rec) => {
    if (!rec?.label?.lines) return rec;
    const lines = rec.label.lines.filter((l) => isStorageQuote(l.quote));
    const label = formsFromSentence(unlendForms(lines.length === rec.label.lines.length ? rec.label : { ...rec.label, lines }));
    return label === rec.label ? rec : { ...rec, label };
  };
  const current = (setId, { refresh = false } = {}) => once(`label:${setId}:${refresh}`, () => readCurrent(setId, { refresh }).then(kept));
  const version = (setId, v, publishedDate) => once(`ver:${setId}:${v}`, async () => asToday(kept(await readVersion(setId, v, publishedDate)), (await current(setId).catch(() => null))?.label));

  // An older version was read by the reader of its day. Where it holds a sentence today's label still
  // holds, word for word, that sentence means what it means today: Perse said the Taltz label had
  // changed from 4 hours to 5 days between two versions with the same sentences (review 36).
  const words = (q) => String(q ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const key = (l) => `${words(l.quote)} = ${[...(l.values ?? [])].sort((a, b) => a - b).join()}`;
  function asToday(rec, today) {
    if (!rec?.label?.lines || !today?.lines) return rec;
    const by = new Map();
    for (const l of today.lines) by.set(key(l), by.has(key(l)) ? null : l); // twice with two meanings: neither
    let moved = false;
    const lines = rec.label.lines.map((l) => {
      const t = by.get(key(l));
      if (!t || rec.label.lines.filter((x) => key(x) === key(l)).length > 1) return l;
      moved = true;
      return { ...l, condition: t.condition, forms: t.forms, strengths: t.strengths ?? l.strengths };
    });
    return moved ? { ...rec, label: { ...rec.label, lines } } : rec;
  }


  async function readHistory(setId) {
    const key = `hist:${setId}`;
    if (memo.has(key)) return memo.get(key);
    let h = await store.get(key);
    if (!h || now() - h.checkedAt > DAY) {
      try {
        h = { checkedAt: now(), versions: await versionHistory(fetch, setId) };
        await store.set(key, h);
      } catch (e) {
        // DailyMed down: the list read earlier, else the dated copy's, still
        // dates the versions it names.
        if (!h) {
          const listed = fromCopy.history(setId);
          if (!listed.length) throw e;
          h = { checkedAt: 0, versions: listed, fromCopy: fromCopy.builtAt };
        }
      }
    }
    memo.set(key, h);
    return h;
  }

  /** The current label, refreshed at most daily (the watch refreshes it when DailyMed lists a newer version). */
  async function readCurrent(setId, { refresh = false } = {}) {
    const key = `label:${setId}`;
    if (!refresh && memo.has(key)) return memo.get(key);
    let rec = await store.get(key);
    if (refresh || !rec || now() - rec.checkedAt > DAY || rec.parse !== LABEL_PARSE) {
      let xml;
      try { xml = await currentLabelXml(fetch, setId); } catch (e) {
        // DailyMed down and Perse holds a copy: check against the copy and say
        // so. Never when the watch knows a newer version exists (refresh).
        if (refresh) throw e;
        if (rec) {
          rec = { ...rec, stale: { readAt: rec.checkedAt } };
        } else {
          const c = fromCopy.latest(setId);
          if (!c) throw e;
          const at = Date.parse(fromCopy.builtAt);
          rec = { checkedAt: at, publishedDate: c.publishedDate, label: c.label, stale: { readAt: at, fromCopy: true } };
        }
        memo.set(key, rec);
        return rec;
      }
      const label = slim(parseSpl(xml));
      const listed = (await history(setId)).versions.find((v) => v.version === label.version);
      rec = { checkedAt: now(), publishedDate: listed?.publishedDate ?? null, label, parse: LABEL_PARSE };
      await store.set(key, rec);
      // A small line per label for the overview and the daily watch, which
      // otherwise read every whole label (613 KB on the test site, 2026-12-12).
      await store.set(`labelmeta:${setId}`, labelMeta(rec));
      await store.set(`ver:${setId}:${label.version}`, { label, publishedDate: rec.publishedDate });
    }
    memo.set(key, rec);
    return rec;
  }

  /** One older version: parsed and cached, or {missing:true} when DailyMed does not keep it. */
  async function readVersion(setId, v, publishedDate) {
    const key = `ver:${setId}:${v}`;
    if (memo.has(key)) return memo.get(key);
    // DailyMed never changes an archived version: the dated copy's is the same
    // file, and it ships with the app, so reading it costs no storage read.
    const c = fromCopy.version(setId, v);
    if (c) {
      const rec = { version: v, label: c.label, publishedDate: publishedDate ?? c.publishedDate };
      memo.set(key, rec);
      return rec;
    }
    let rec = await store.get(key);
    if (!rec) {
      // A version that cannot be fetched (the client already tried twice) is
      // skipped for this check only and never stored, so the next check reads it.
      let xml;
      try { xml = await archivedVersionXml(fetch, setId, v); } catch (e) {
        rec = { missing: true, failed: String(e.message).slice(0, 80) };
        memo.set(key, rec);
        return rec;
      }
      rec = xml ? { version: v, label: slim(parseSpl(xml)), publishedDate } : { missing: true };
      await store.set(key, rec);
    }
    memo.set(key, rec);
    return rec;
  }

  /**
   * Verdict for one number, with history only when today's label disagrees.
   * Gallop back to a version that matches, then bisect: every version read
   * that matched is older than every version read that did not, so the last
   * match and the next version read form a true window.
   */
  async function verdict(claim, setId, opts = {}) {
    const cur = await current(setId);
    const out = givenUnclearly(await verdictOn(claim, setId, opts), claim, cur.label);
    if (!cur.stale) return out;
    const day = new Date(cur.stale.readAt).toISOString().slice(0, 10);
    const whose = cur.stale.fromCopy ? `Perse's dated copy of DailyMed, built on ${day}` : `Perse's copy of the label read on ${day}`;
    return { ...out, labelStale: cur.stale, message: `${out.message} DailyMed could not be read just now, so this used ${whose}. ${RETRY_NOTE}` };
  }

  /**
   * Which form the page means is not clear, or its number is wrong in a way that
   * names no side, but the page also allows a room warmer than any line of the
   * label does: that is a patient risk whichever form is meant ("Mounjaro pens
   * ... 21 days at up to 95°F" used to ask only "Which one?", review 25).
   */
  function warmer(t, claim, label, code) {
    if (OTHER_PRODUCT.has(code) || t.verdict === VERDICT.CURRENT) return t;
    const warm = checkTemperature(claim, label);
    if (!warm || warm.unread) return t;
    const says = `The page allows ${warm.allows}; the warmest the label allows anywhere is ${warm.label}: "${warm.quote}"`;
    if (t.verdict !== VERDICT.NEEDS_MANUAL) return { ...t, temperature: warm, message: `${t.message} ${says}` };
    return {
      ...t,
      verdict: VERDICT.WARMER_THAN_LABEL,
      direction: DIRECTION.LOOSER,
      temperature: warm,
      current: { ...t.current, code: 'TOO_WARM_FOR_ANY' },
      message: `${says} The number of days needs a look too: ${t.message}`,
    };
  }

  /**
   * "Administer within 8 hours after removal from the carton" was called waste and changed to
   * the carton's 7 days: the label's "Discard if not administered within 8 hours" had been read
   * as the mixed dose's only (Nucala, review 26). A line that gives the page's own number and does
   * not say which case it means is read by a person before a limit is made longer.
   */
  function givenUnclearly(t, claim, label) {
    if (t.direction !== DIRECTION.STRICTER || t.temperature) return t;
    // "Putting it back will not extend its life beyond those 28 days" (Wegovy): the label gives 28 days
    // for one pen and 56 for the other once used; with no pen named, 56 is not put in its place.
    const forms = findForms(claim.text ?? '');
    const other = t.verdict === VERDICT.RIGHT_FOR_ANOTHER_LINE && !forms.some((f) => f.device)
      && label.lines.find((l) => formFits(forms, l) && !SPECIAL_USE.has(l.condition?.use) && l.values.some((v) => sameDays(v, claim.days)));
    const theirs = other && label.lines.find((l) => l.values.some((v) => sameDays(v, t.labelDays)) && l.forms?.some((f) => f.device));
    if (theirs) return { ...t, verdict: VERDICT.NEEDS_MANUAL, direction: null, labelDays: null, since: null, current: { ...t.current, code: 'GIVEN_FOR_ANOTHER_KIND' }, message: `The label gives ${showDays(claim.days)} in "${other.quote}" and ${showDays(t.labelDays)} in "${theirs.quote}" The page does not say which one it means: name it, or check by hand.` };
    const line = label.lines.find((l) => l.condition?.use === 'reconstituted' && !detectCondition(l.quote).use && l.values.some((v) => sameDays(v, claim.days)));
    // "12 hours once it is out of the box": the label's 7 days are for the unopened carton.
    const boxed = /\b(?:out of|from|(?:after|of|once|on) opening|once you(?:'ve)? open(?:ed)?|opened) (?:the|its) (?:carton|box)\b/i.test(claim.text) && t.labelDays != null
      && label.lines.find((l) => /\bunopened (?:\w+ ){0,2}carton\b/i.test(l.quote) && l.values.some((v) => sameDays(v, t.labelDays)));
    if (!line && boxed) return { ...t, verdict: VERDICT.NEEDS_MANUAL, direction: null, labelDays: null, since: null, current: { ...t.current, code: 'CARTON_ONLY' }, message: `The label's ${showDays(t.labelDays)} are for the unopened carton, and the page speaks of the medicine out of it: "${boxed.quote}" Check this one by hand.` };
    if (!line) {
      const also = mayMean(claim, label, true);
      if (also) return { ...t, verdict: VERDICT.NEEDS_MANUAL, direction: null, labelDays: null, since: null, current: { ...t.current, code: 'GIVEN_FOR_ANOTHER_USE' }, message: `The label also gives ${showDays(claim.days)}, in "${also.quote}" If the page means that, it is right, so Perse does not call it wrong or offer a longer time. Say on the page which one it is.` };
      return t;
    }
    return { ...t, verdict: VERDICT.NEEDS_MANUAL, direction: null, labelDays: null, since: null, current: { ...t.current, code: 'GIVEN_FOR_A_CASE_NOT_NAMED' }, message: `The label gives ${showDays(claim.days)} in a line that does not say which case it means: "${line.quote}" Read it by hand; Perse does not call the number wrong or offer a longer one.` };
  }

  /** "In-use Basaglar pens: refrigerate, discard after 28 days": the 28 is the label's, the refrigerator is not (review 36). */
  function keptCold(claim, label) {
    const cond = pageConditionOf(claim.text ?? '', claim.at ?? 0);
    if (cond.use !== 'in_use' || cond.temp !== 'fridge') return null;
    const forms = findForms(claim.text ?? '');
    const mine = label.lines.filter((l) => l.condition?.use === 'in_use' && formFits(forms, l));
    return mine.some((l) => ['fridge', 'any'].includes(l.condition.temp)) ? null : mine.find((l) => /\bdo not refrigerate\b/i.test(l.quote))?.quote ?? null;
  }

  /**
   * A line of the label that gives the page's own number for a case the sentence does not rule out.
   * "Lyumjev IV infusion: 12 hours" was true, and Perse offered the vial's 28 days (review 36).
   */
  function mayMean(claim, label, prepared = false) {
    const forms = findForms(claim.text ?? '');
    const cond = pageConditionOf(claim.text ?? '', claim.at ?? 0);
    return label.lines.find((l) => {
      if (!l.values.some((v) => sameDays(v, claim.days)) || !formFits(forms, l)) return false;
      const c = l.condition ?? {};
      if (!SPECIAL_USE.has(c.use)) return !prepared && conditionFits(cond, c);
      // "Opened KwikPens and vials: 14 days" says which it means: the mixed dose's 14 days are not its limit.
      return cond.use !== 'unopened' && !(cond.use === 'in_use' && forms.length) && conditionFits({ ...cond, use: c.use }, c);
    });
  }

  async function verdictOn(claim, setId, { currentOnly = false } = {}) {
    const cur = await current(setId);
    const toVersion = (r) => ({ version: r.version ?? r.label.version, effectiveDate: r.label.effectiveDate, publishedDate: r.publishedDate ?? undefined, label: r.label });
    const today = resolveClaim(claim, cur.label);
    const formGone = ['FORM_NOT_IN_LABEL', 'NO_LINE'].includes(today.code);
    if (today.status === STATUS.CURRENT) {
      const t = traceClaim(claim, [toVersion(cur)]);
      const matched = (t.current?.forms ?? []).flatMap((f) => f.lines.map((l) => l.quote));
      const temperature = checkTemperature(claim, cur.label, matched);
      if (temperature?.unread) return { ...t, verdict: VERDICT.NEEDS_MANUAL, current: { ...t.current, code: 'TEMPERATURE_UNREAD' }, message: temperature.message, versionsRead: 1 };
      if (temperature) return { ...t, verdict: VERDICT.WARMER_THAN_LABEL, direction: DIRECTION.LOOSER, temperature, message: temperature.message, versionsRead: 1 };
      const chilled = keptCold(claim, cur.label);
      if (chilled) return { ...t, verdict: VERDICT.NEEDS_MANUAL, current: { ...t.current, code: 'CHILL' }, message: `The number matches the label, but the page keeps the opened medicine in the refrigerator, and the label says: "${chilled}" Read it by hand.`, versionsRead: 1 };
      const other = readsOtherwise(claim, matched);
      if (other) return { ...t, verdict: VERDICT.NEEDS_MANUAL, current: { ...t.current, code: 'READS_OTHERWISE' }, message: `The number matches the label, but the sentence says "${other}", and the label does not. Read it by hand before anyone relies on it.`, versionsRead: 1 };
      return { ...t, versionsRead: 1 };
    }
    // One of several products a generic name could mean: today's label is
    // enough to say right or wrong; dating the change is for a named product.
    if ((today.status === STATUS.NEEDS_MANUAL && !formGone) || currentOnly) {
      return warmer({ ...traceClaim(claim, [toVersion(cur)]), versionsRead: 1 }, claim, cur.label, today.code);
    }
    const held = [toVersion(cur)];
    const listed = (await history(setId)).versions.filter((v) => v.version < cur.label.version).sort((a, b) => a.version - b.version);
    let tries = 0;
    let failed = 0;
    let outOfTime = false;
    const tried = new Map(); // index -> true (matched) | false (did not) | null (not kept by DailyMed)
    const probe = async (i, extra = false) => {
      if (tried.has(i)) return tried.get(i);
      if (tries >= MAX_VERSIONS_BACK + (extra ? 1 : 0)) return undefined;
      if (deadline != null && now() > deadline) { outOfTime = true; return undefined; }
      tries += 1;
      const rec = await version(setId, listed[i].version, listed[i].publishedDate);
      let hit = null;
      if (rec.failed) failed += 1;
      if (!rec.missing) {
        held.push(toVersion(rec));
        hit = resolveClaim(claim, rec.label).status === STATUS.CURRENT;
      }
      tried.set(i, hit);
      return hit;
    };

    // Gallop back from today's label (1, 2, 4, 8 ... versions back) until a
    // version matches; a number can be right only in a middle stretch of
    // versions, so the oldest one is no anchor.
    let lo = -1;
    let hi = listed.length; // today's label, which does not match
    for (let step = 1, i = hi - 1; i >= 0;) {
      const hit = await probe(i);
      if (hit === undefined) break;
      if (hit === null) { i -= 1; continue; } // not kept: try the next older one
      if (hit) { lo = i; break; }
      hi = i;
      step *= 2;
      i = i > 0 ? Math.max(0, hi - step) : -1;
    }

    // Bisect between the match and the newer version that did not match.
    const narrow = async () => {
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        // nearest index to mid between lo and hi that DailyMed keeps
        let pick = -1;
        for (let d = 0; d < hi - lo && pick < 0; d += 1) {
          for (const j of [mid + d, mid - d]) {
            if (j > lo && j < hi && tried.get(j) !== null) { pick = j; break; }
          }
        }
        if (pick < 0) return;
        const hit = await probe(pick);
        if (hit === undefined) return;
        if (hit === null) continue;
        if (hit) lo = pick; else hi = pick;
      }
    };
    // A number can be right in two separate stretches, and the gallop may land
    // in the older one. Spend the reads left on the widest unread gap newer
    // than the change (newest first on ties); a match there moves the window.
    const newerGap = () => {
      const read = [...tried.keys()].filter((i) => i > lo).sort((a, b) => a - b);
      const edges = [...(lo < 0 ? [-1] : []), ...read, listed.length];
      let best = null;
      for (let k = 1; k < edges.length; k += 1) {
        const [a, b] = [edges[k - 1], edges[k]];
        const open = [];
        for (let j = a + 1; j < b; j += 1) if (!tried.has(j)) open.push(j);
        if (open.length && (!best || open.length >= best.open.length)) best = { open, b };
      }
      return best;
    };
    // No match found: the gallop's steps may have jumped over a short stretch
    // where the number was right, so the same reads go into the skipped gaps.
    if (lo >= 0) await narrow();
    for (let gap = newerGap(); gap && tries < MAX_VERSIONS_BACK; gap = newerGap()) {
      const j = gap.open[gap.open.length >> 1];
      const hit = await probe(j);
      if (hit === undefined) break;
      if (hit) {
        lo = j;
        hi = [...tried.entries()].filter(([i, h]) => i > j && h === false).map(([i]) => i).sort((a, b) => a - b)[0] ?? listed.length;
        await narrow();
      }
    }
    // An older label published again (Enbrel 198, dated April 2021, published
    // May 2022): read the version before it too, so the verdict can name the
    // one that had already given the new number (review 11: the walk
    // read 196, 198 and 199, so the note never appeared).
    if (lo > 0 && !tried.has(lo - 1)) {
      const eff = Date.parse(held.find((h) => h.version === listed[lo].version)?.effectiveDate ?? '');
      const before = Date.parse(listed[lo - 1].publishedDate ?? '');
      if (eff && before && eff < before) await probe(lo - 1, true); // one read past the cap
    }
    const missing = [...tried.values()].filter((x) => x === null).length;
    console.log(`history ${setId}: ${listed.length} older versions listed, ${tries} read, ${missing} not kept, held ${held.map((h) => h.version).join(',')}`);
    // Without a matching older version Perse cannot tell "out of date" from
    // "not in label", so a failed read must not become a verdict.
    if (failed && lo < 0 && !outOfTime) throw new Error(`${failed} older label version${failed > 1 ? 's' : ''} could not be read`);
    const out = { ...traceClaim(claim, held), versionsRead: held.length, versionsTried: tries + 1 };
    // Too few days and too warm a room: the days alone say waste, but the room
    // is a risk to the patient, and risk is what the reader must see first.
    if (out.verdict === VERDICT.NEEDS_MANUAL || out.direction == null) Object.assign(out, warmer(out, claim, cur.label, today.code));
    else if (out.direction === DIRECTION.STRICTER) {
      // The current label's line for this form comes first: Steqeyma's syringe
      // allows 77°F though its vial allows 86°F (CHALLENGE-10, 2026-12-11).
      const warm = checkTemperature(claim, cur.label, (out.current?.forms ?? []).flatMap((f) => f.lines.map((l) => l.quote)));
      if (warm && !warm.unread) {
        out.temperature = warm;
        out.message = `${out.message} The page also allows ${warm.allows}; ${warm.own ? 'the label line for this form allows up to' : 'the warmest the label allows is'} ${warm.label}: "${warm.quote}"`;
      }
    }
    if (outOfTime) {
      out.outOfTime = true;
      out.message = `${out.message} Perse stopped reading older label versions to answer in time; ask again and it reads further back.`;
    }
    if (failed) {
      out.versionsFailed = failed;
      out.message = `${out.message} ${failed} older label version${failed > 1 ? 's' : ''} could not be read just now, so the change may be dated more widely than it is. ${RETRY_NOTE}`;
    }
    // Versions after the change that were never read: "since" is the newest
    // change among the versions read, and this says how much was not looked at.
    if (out.since && lo >= 0) {
      let unread = 0;
      for (let j = lo + 1; j < listed.length; j += 1) if (!tried.has(j)) unread += 1;
      out.since = { ...out.since, unreadAfter: unread };
    }
    return out;
  }

  /**
   * The label in force on a date: the newest listed version published by then.
   * DailyMed's list skips some numbers, so the answer is exact only when the
   * next listed version is the very next number (or it is today's label).
   */
  async function asOf(setId, when) {
    const t = Date.parse(when);
    const cur = await current(setId);
    const curDate = cur.publishedDate ?? cur.label.effectiveDate ?? null;
    const dated = (await history(setId)).versions
      .map((v) => ({ ...v, t: Date.parse(v.publishedDate) }))
      .filter((v) => Number.isFinite(v.t) && v.version < cur.label.version)
      .sort((a, b) => a.version - b.version);
    if (curDate && Date.parse(curDate) <= t) return { version: cur.label.version, publishedDate: curDate, label: cur.label, exact: true };
    const before = dated.filter((v) => v.t <= t);
    if (!before.length) return { missing: 'DailyMed lists no version of this label from before that date.' };
    const v = before[before.length - 1];
    const nextNumber = dated.find((x) => x.version > v.version)?.version ?? cur.label.version;
    const rec = await version(setId, v.version, v.publishedDate);
    if (rec.missing) return { version: v.version, publishedDate: v.publishedDate, missing: `DailyMed does not keep version ${v.version}, the one in force then.` };
    return { version: v.version, publishedDate: v.publishedDate, label: rec.label, exact: nextNumber === v.version + 1 };
  }

  /**
   * The label versions in force at some time between two dates (a page's
   * cited "2021" or "July 2022"): the one in force when the period began and
   * every one published during it, at most MAX_IN_FORCE. `known` is false when
   * DailyMed lists no version from before the period, so the first stretch of
   * it is not covered.
   */
  async function inForce(setId, from, to) {
    const cur = await current(setId);
    const curDate = cur.publishedDate ?? cur.label.effectiveDate ?? null;
    const dated = (await history(setId)).versions
      .filter((v) => v.version < cur.label.version)
      .map((v) => ({ version: v.version, publishedDate: v.publishedDate, t: Date.parse(v.publishedDate) }))
      .concat([{ version: cur.label.version, publishedDate: curDate, t: Date.parse(curDate), label: cur.label }])
      .filter((v) => Number.isFinite(v.t))
      .sort((a, b) => a.version - b.version);
    const start = dated.filter((v) => v.t <= from).at(-1);
    const during = dated.filter((v) => v.t > from && v.t <= to);
    const wanted = [...(start ? [start] : []), ...during];
    if (!wanted.length || wanted.length > MAX_IN_FORCE) return { known: false, versions: [] };
    const versions = [];
    for (const v of wanted) {
      const rec = v.label ? { label: v.label } : await version(setId, v.version, v.publishedDate);
      versions.push({ version: v.version, date: v.publishedDate, ...(rec.missing ? { missing: true } : { label: rec.label }) });
    }
    return { known: Boolean(start) && versions.every((v) => !v.missing), versions };
  }

  /**
   * The line of today's label that gives the claim's own number for a case the sentence may
   * mean: its form, or no form named. A stricter number the label also gives is not waste.
   */
  async function alsoGives(claim, setId) {
    return mayMean(claim, (await current(setId)).label)?.quote ?? null;
  }

  return { current, history, version, verdict, asOf, inForce, alsoGives };
}
