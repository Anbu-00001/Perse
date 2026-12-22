// Product forms (vial, pen, prefilled syringe ...) named in a piece of text.
// A form is {kind, dose, device}. dose and device are null when the text does
// not say; a null attribute matches anything.

// Named devices come first so that "KwikPen prefilled pen" is one form, and so
// that "PenFill" is read as a cartridge, not a pen. A trailing footnote letter
// ("KwikPenb", "viala") is allowed because label tables glue them on.
const FN = '(?:[a-d](?![a-z]))?(?![a-z])';
const DEVICES = [
  [/max\s?solo\s?star/, 'pen', 'Max SoloStar'],
  [/solo\s?star/, 'pen', 'SoloStar'],
  [/junior\s?kwik\s?pen/, 'pen', 'Junior KwikPen'],
  [/tempo\s?pen/, 'pen', 'Tempo Pen'],
  [/kwik\s?pen/, 'pen', 'KwikPen'],
  [/flex\s?pen/, 'pen', 'FlexPen'],
  [/flex\s?touch/, 'pen', 'FlexTouch'],
  [/sure\s?click/, 'pen', 'SureClick'],
  [/sensoready(?:\s+pen)?/, 'pen', 'Sensoready Pen'],
  // Hadlima's label: "a single-dose, prefilled autoinjector (HADLIMA PushTouch)".
  [/push\s?touch/, 'pen', 'PushTouch'],
  [/pen\s?fill/, 'cartridge', 'PenFill'],
  [/pump\s?cart/, 'cartridge', 'PumpCart'],
  [/on-?pro(?:\s+kit)?/, 'onbody', 'Onpro'],
].map(([re, kind, device]) => [new RegExp(`\\b(?:${re.source})s?${FN}`, 'gi'), kind, device]);

// Insulin-style pens that always hold several doses: "single-dose pen" is not one
// of them (Mounjaro's single-dose pen 21 days vs KwikPen 30 days; review).
const MULTI_DOSE_DEVICES = new Set(['Max SoloStar', 'SoloStar', 'Junior KwikPen', 'Tempo Pen', 'KwikPen', 'FlexPen', 'FlexTouch']);

const GENERIC = [
  [/dose\s+trays?/, 'tray'],
  [/on-?body\s+injectors?|OBI/, 'onbody'],
  [/(?:pre-?filled\s+)?syringes?|PFS/, 'syringe'],
  [/auto[- ]?injectors?/, 'pen'],
  [/pen[- ]injectors?/, 'pen'],
  [/(?:pre-?filled\s+)?pens?/, 'pen'],
  [/vials?|MDVs?|SDVs?/, 'vial'], // charts write MDV / SDV for multiple- / single-dose vials
  [/cartridges?|(?<=\benbrel®?\s+)mini(?![^.;|]{0,30}cartridge)/, 'cartridge'], // "Enbrel Mini: 30 days"
  [/bottles?/, 'bottle'],
].map(([re, kind]) => [new RegExp(`\\b(?:${re.source})${FN}`, 'gi'), kind]);

const DOSE_SINGLE = /single[- ]?(?:dose|use)(?![- ]?patient)/i;
const DOSE_MULTI = /multi(?:ple)?[- ]?(?:dose|use)/i;
const NOT_A_PRODUCT_FORM = /\b(?:diluent|empty|sterile water|syringe for)\s*$/i;

/**
 * @param {string} text
 * @returns {{kind:string, dose:string|null, device:string|null, text:string, start:number, end:number}[]}
 */
export function findForms(text) {
  const hits = [];
  const taken = [];
  const free = (s, e) => !taken.some(([a, b]) => s < b && e > a);
  for (const [re, kind, device] of DEVICES) {
    for (const m of text.matchAll(re)) {
      const s = m.index, e = s + m[0].length;
      if (!free(s, e)) continue;
      taken.push([s, e]);
      hits.push({ kind, dose: MULTI_DOSE_DEVICES.has(device) ? 'multiple' : null, device, text: m[0], start: s, end: e });
    }
  }
  for (const [re, kind] of GENERIC) {
    for (const m of text.matchAll(re)) {
      const s = m.index, e = s + m[0].length;
      if (!free(s, e)) continue;
      taken.push([s, e]);
      const dose = /^MDVs?$/i.test(m[0]) ? 'multiple' : /^SDVs?$/i.test(m[0]) ? 'single' : null;
      hits.push({ kind, dose, device: null, text: m[0], start: s, end: e });
    }
  }
  hits.sort((a, b) => a.start - b.start);

  // Dose words ("single-dose", "multiple-dose") belong to the next form noun,
  // looking back only as far as the previous form.
  let prevEnd = 0;
  const kept = [];
  for (const h of hits) {
    const before = text.slice(Math.max(prevEnd, h.start - 40), h.start);
    prevEnd = h.end;
    if (NOT_A_PRODUCT_FORM.test(before)) continue; // "diluent syringe" is packaging, not a form
    if (DOSE_MULTI.test(before)) h.dose = 'multiple';
    else if (DOSE_SINGLE.test(before)) h.dose = 'single';
    else {
      // "vials (single-dose)"
      const behind = text.slice(h.end).match(/^\s*\(([^()]{0,30})\)/)?.[1] ?? '';
      if (DOSE_MULTI.test(behind)) h.dose = 'multiple';
      else if (DOSE_SINGLE.test(behind)) h.dose = 'single';
    }
    kept.push(h);
  }

  // "KwikPen prefilled pen": a plain noun next to a named device of the same
  // kind is the same form, so drop the plain one.
  return kept.filter(
    (h) => h.device || !kept.some((d) => d.device && d.kind === h.kind && (Math.abs(d.start - h.start) < 40 || saysAgain(text, d, h, kept))),
  );
}

// "Mounjaro KwikPen: throw the pen away 30 days after first use": "the pen" is the one just named,
// when the sentence names no other and does not set the two against each other (review 37).
export function saysAgain(text, d, h, all) {
  if (h.dose || h.start < d.end || h.start - d.end > 200 || !/\b(?:the|your|this|that)\s+$/i.test(text.slice(Math.max(0, h.start - 30), h.start))) return false;
  const between = text.slice(d.end, h.start);
  if (/\d|[.!?;|]\s|\b(?:unlike|but|while|whereas|not|instead|other|and|or|than)\b/i.test(between) || /\b(?:unlike|not|other than|except)\b[^.!?;|]*$/i.test(text.slice(Math.max(0, d.start - 200), d.start))) return false;
  return !all.some((o) => o !== d && o !== h && o.kind === h.kind && (o.device || o.dose));
}

export function compatible(a, b) {
  return (
    a.kind === b.kind &&
    (!a.dose || !b.dose || a.dose === b.dose) &&
    (!a.device || !b.device || a.device === b.device)
  );
}

export function describeForm(f) {
  if (f.device) return f.device;
  const dose = f.dose === 'single' ? 'single-dose ' : f.dose === 'multiple' ? 'multiple-dose ' : '';
  const noun = { tray: 'dose tray', syringe: 'prefilled syringe', onbody: 'on-body injector' }[f.kind] ?? f.kind;
  return dose + noun;
}

/** Same form for display purposes (used to de-duplicate lists). */
export function formKey(f) {
  return `${f.kind}|${f.dose ?? ''}|${f.device ?? ''}`;
}
