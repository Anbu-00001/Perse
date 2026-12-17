// Label version history: was a number on a page right in an older version of
// the label, and if so, when did it stop being right?
//
// DailyMed archives only some versions of a label, so a change can be dated
// only to the window between two versions we hold. The answer always says
// which two versions those are.

import { resolveClaim, STATUS } from '../resolver/resolve.js';
import { showDays } from '../resolver/durations.js';

export const VERDICT = {
  CURRENT: 'current',
  STALE: 'stale',
  NOT_IN_LABEL: 'not_in_label',
  RIGHT_FOR_ANOTHER_LINE: 'right_for_another_line',
  NEEDS_MANUAL: 'needs_manual_verification',
  // The days match, but the page allows a warmer room than the label ever does.
  WARMER_THAN_LABEL: 'warmer_than_label',
  // The page itself says the number is not from the label ("data on file",
  // "not in the Prescribing Information"): shown beside the label, never wrong.
  BEYOND_LABEL: 'beyond_label',
};

// The page allows longer than the label: medicine may be used after it should
// have been thrown away (patient risk). Shorter: good medicine is thrown away (waste).
export const DIRECTION = { LOOSER: 'looser_than_label', STRICTER: 'stricter_than_label' };

const at = (v) => ({ version: v.version, date: v.date });
// The label sentence a version gave for the page's form and condition:
// the matching line when it matched, the line it gave instead when not.
const quoteOf = (result) => {
  const f = result.forms?.find((x) => x.status === STATUS.CURRENT || x.status === STATUS.MISMATCH);
  return f?.lines?.[0]?.quote ?? null;
};
const withQuote = (v) => ({ ...at(v), quote: quoteOf(v.result) });

function directionOf(days, result) {
  const mismatch = result.forms?.find((f) => f.status === STATUS.MISMATCH && typeof f.value === 'number');
  if (!mismatch) return { direction: null, labelDays: null };
  // Several forms with different numbers: no one number to put in the page, and
  // too long for any of them is a risk.
  const values = new Set(result.forms.filter((f) => f.status === STATUS.MISMATCH && typeof f.value === 'number').map((f) => f.value));
  return {
    direction: [...values].some((v) => days > v) ? DIRECTION.LOOSER : DIRECTION.STRICTER,
    labelDays: values.size === 1 ? mismatch.value : null,
    ...(values.size > 1 ? { labelRange: [Math.min(...values), Math.max(...values)] } : {}),
  };
}

/**
 * The label versions read for an out-of-date number, oldest first, each marked
 * "right" (it gave the page's number), "changed" (from the change on) or
 * "before" (older, the number not given yet), for a one-line picture.
 */
export function versionStrip(trace) {
  const last = trace.since?.lastRight?.version;
  if (last == null || !trace.history) return null;
  return trace.history.map((h) => ({
    version: h.version,
    mark: h.status === STATUS.CURRENT ? 'right' : h.version > last ? 'changed' : 'before',
  }));
}

/**
 * @param {{text:string, days:number, at?:number}} claim
 * @param {{version:number, effectiveDate:string, publishedDate?:string, label:object}[]} versions  any order; the highest version is taken as current
 */
export function traceClaim(claim, versions) {
  if (!versions.length) throw new Error('no label versions');
  const runs = [...versions]
    .sort((a, b) => a.version - b.version)
    // Prefer the date DailyMed published the version (from its history list):
    // the label file's own effective date can be months earlier.
    .map((v) => ({ version: v.version, date: v.publishedDate ?? v.effectiveDate, eff: v.effectiveDate ?? v.label?.effectiveDate ?? null, result: resolveClaim(claim, v.label) }));
  const current = runs.at(-1);
  // Today's label gives no number of days anywhere in its storage lines.
  const noDaysToday = !(versions.reduce((a, b) => (b.version > a.version ? b : a)).label?.lines ?? []).some((l) => (l.values ?? []).length);
  const history = runs.map((r) => ({ version: r.version, date: r.date, status: r.result.status, code: r.result.code }));
  const held = `the ${runs.length} label version${runs.length > 1 ? 's' : ''} Perse read (${runs[0].date} to ${current.date})`;
  const base = { days: claim.days, current: current.result, history };

  if (current.result.status === STATUS.CURRENT) {
    return { ...base, verdict: VERDICT.CURRENT, message: current.result.message, direction: null };
  }

  // The newest version where the page's number was right, and the next version we hold after it.
  let last = -1;
  for (let i = runs.length - 2; i >= 0; i -= 1) {
    if (runs[i].result.status === STATUS.CURRENT) { last = i; break; }
  }

  // The page names something the label cannot settle today (no form named,
  // two forms with different limits ...) and it never matched before either:
  // a person has to look.
  const leafletSays = current.result.leaflet ? `The patient leaflet in the label says ${showDays(claim.days)} ("${current.result.leaflet}"). ` : '';
  const formGone = ['FORM_NOT_IN_LABEL', 'NO_LINE'].includes(current.result.code);
  if (current.result.status === STATUS.NEEDS_MANUAL && !(formGone && last >= 0)) {
    return { ...base, verdict: VERDICT.NEEDS_MANUAL, message: `${leafletSays}${current.result.message}`, direction: null };
  }

  const { direction, labelDays, labelRange } = directionOf(claim.days, current.result);
  if (labelRange) base.labelRange = labelRange;
  const versus = labelRange ? ` (${showDays(claim.days)}; the label gives ${showDays(labelRange[0])} to ${showDays(labelRange[1])}, depending on the form)` : labelDays == null ? '' : ` (${showDays(claim.days)} vs ${showDays(labelDays)})`;
  const effect = direction === DIRECTION.LOOSER
    ? ` The page allows longer than the label${versus}: medicine may be used after it should be thrown away.`
    : direction === DIRECTION.STRICTER
      ? ` The page is stricter than the label${versus}: good medicine is thrown away.`
      : '';

  if (last >= 0) {
    const was = runs[last], next = runs[last + 1];
    // Today's storage section gives no number for this form at all, so it says
    // neither right nor wrong: the form may be off the market, or only gone from
    // this section (Humulin R U-500 vial: 40 days, which the leaflet still says;
    // critical judge, round 8, 2026-12-08). A person looks, with the version named.
    // When today's label gives no number of days at all, the form is not the
    // question: the limit itself left the label (Ventolin HFA: "12 months after
    // removal from the foil pouch" until version 22, then only "discard when the
    // counter reads 000"; a pharmacy's 2023 list still had it, 2026-12-10).
    if (formGone && noDaysToday) {
      return { ...base, verdict: VERDICT.NEEDS_MANUAL, direction: null, message: `${leafletSays}The page matched label version ${was.version} (${was.date}). Since version ${next.version} (${next.date}) the label gives no number of days for keeping it, so this limit no longer comes from the label: read the label's current storage section.` };
    }
    if (formGone) {
      return { ...base, verdict: VERDICT.NEEDS_MANUAL, direction: null, message: `${leafletSays}The page matched label version ${was.version} (${was.date}). By version ${next.version} (${next.date}) the label's storage section no longer gives a number for this form, so read the rest of the label, or ask whether the form is still sold.` };
    }
    // The number the first changed version gave, which need not be today's
    // (Toujeo went 28 -> 42 -> 56 days): say both when they differ.
    const nextDays = directionOf(claim.days, next.result).labelDays;
    const what = labelDays == null
      ? `the label changed by version ${next.version} (${next.date})`
      : nextDays != null && nextDays !== labelDays
      ? `the label changed to ${showDays(nextDays)} by version ${next.version} (${next.date}) and gives ${showDays(labelDays)} today`
      : nextDays == null && labelDays != null
        ? `the label changed by version ${next.version} (${next.date}) and gives ${showDays(labelDays)} today`
        : `the label changed to ${showDays(labelDays)} by version ${next.version} (${next.date})`;
    // An older label published again (Enbrel 198, May 2022, dated April 2021,
    // came after 197 had already said 30 days): say so, or "since 199" reads
    // as the first change.
    const prev = last > 0 ? runs[last - 1] : null;
    const again = prev && was.eff && prev.eff && was.eff < prev.eff && prev.result.status !== STATUS.CURRENT ? prev : null;
    const againDays = again ? directionOf(claim.days, again.result).labelDays : null;
    const republished = again
      ? ` Version ${was.version} was an older label (dated ${was.eff}) published again; version ${again.version} (${again.date}) had already given ${againDays != null ? showDays(againDays) : 'a different number'}.`
      : '';
    return {
      ...base,
      verdict: VERDICT.STALE,
      since: {
        lastRight: withQuote(was),
        firstWrong: { ...withQuote(next), days: nextDays ?? null },
        ...(again ? { republished: { version: was.version, dated: was.eff, earlier: { version: again.version, date: again.date, days: againDays } } } : {}),
      },
      direction,
      labelDays,
      message: `Out of date: the page matched label version ${was.version} (${was.date}); ${what}.${republished}${effect}`,
    };
  }

  if (current.result.code === 'RIGHT_FOR_ANOTHER_LINE') {
    return {
      ...base,
      verdict: VERDICT.RIGHT_FOR_ANOTHER_LINE,
      direction,
      labelDays,
      otherLine: current.result.otherLine,
      message: `${current.result.message}${effect}`,
    };
  }

  return {
    ...base,
    verdict: VERDICT.NOT_IN_LABEL,
    direction,
    labelDays,
    message: `The page's ${showDays(claim.days)} is not in any of ${held}.${effect}`,
  };
}
