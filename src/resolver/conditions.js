// Which storage condition a piece of text talks about, on two axes:
//   use:  'unopened' | 'in_use' | 'any' (text says both) | 'reconstituted' (prepared or pump) | 'shipping' | null (does not say)
//   temp: 'rt' | 'fridge' | 'any' (text says both) | null (does not say)

// Prepared or pump use (reconstituted, diluted, infusion bags, pump reservoirs)
// has its own limits, kept apart from storage of the product as sold.
// An infusion's own limits ("stable ... for 24 hours in 0.9% sodium chloride or 5%
// dextrose infusion fluids"; "The same solution may be stored up to 12 hours") are
// not the pen's or vial's (sweep 2026-12-09: Fiasp, Lyumjev).
// A syringe filled from a vial ("After filling STARJEMZA into the syringe ... the
// filled syringe ... up to 4 hours") is a prepared dose, not a prefilled syringe.
const RECON = /reconstitut|\b(?:once|after|when)\s+(?:I|you|we|they)(?:['’]ve|\s+have)?\s+mix(?:ed)?\b|\bIV bags?\b|after (?:mixing|dilution)|\bdiluted\b|\bmixed\b|infusion bags?|infusion fluids?|the same solution|prepared with|\bdoses?\s+prepared\b|\bprepared\s+(?:from|doses?)\b|admixture|\bpump\b|reservoir|infusion set|\btubing\b|(?<!pre-)\bfilled\s+syringe|\bfilling\b.{0,40}\binto\s+(?:a|the)\s+syringe|\bdrawn\s+(?:up\s+)?into\s+(?:a|the)\s+syringe/i;
const UNOPENED = /not\s+in[- ]?use|\bunopened|\bun-opened|prior[- ](?:to )?(?:first |1st )?use|before (?:first |1st )?use|\bunused|not (?:yet )?opened|before opening|before (?:(?:you(?:['’]ve| have)?|it(?:['’]s| is| has been)|they(?:['’]re| are)|being) )?(?:first )?open(?:ed|ing)?\b(?: (?:it|them|the pen|the vial))?|\ba (?:brand[- ])?new (?:[\w®-]+ ){0,2}(?:pen|vial|cartridge)(?= (?:can|may|could|will|keeps?|lasts?|stays?)\b)|(?:have |has |are |is )?not (?:yet )?(?:been )?started|haven['’]t (?:yet )?(?:been )?started|before the cap\b|before (?:you )?(?:start|begin)(?:ning)? (?:to )?us(?:e|ing)\b|\bsealed/gi;
const IN_USE = /\bin[- ]?use\b|\bfirst (?:stick|poke)\b|\bopened\b|\bopen\b|after (?:the )?(?:first|1st|initial) (?:use|dose|injection|puncture|entry)|(?:after|once|since) (?:you |you have |you['’]ve )?start(?:ed)? (?:it|them|the pen|the vial|a pen|your pen)\b|(?:after|once) you start (?:a|an|the|your) (?:[\w®-]+ ){0,3}?(?:pen|vial|cartridge)\b|once (?:in use|punctured|opened)|(?:after|once|of|from) (?:you (?:have |['’]ve )?)?(?:given |had |taken )?(?:the|your|a) first (?:injection|dose|use)|(?:after|of|from|since|upon|on) opening|\bpunctured|(?:first|1st) use|\bstarted\b|\b(?:start|begin)(?:ning)? (?:to )?us(?:e|ing)\b/i;

// Phrases that mention the refrigerator but mean room temperature. "Use within 14 days even if it is
// put back in the refrigerator" is the limit for a pen that has been out.
const OUT_OF_FRIDGE = /\b(?:days?|hours?|weeks?|time|how long) out\b|\beven (?:if|when|after)\s+(?:[\w'’]+\s+){0,6}?(?:back|returned|return(?:\s+(?:it|them))?)\s+(?:in|into|to|inside)\s+(?:the\s+|your\s+|a\s+)?(?:refrigerat\w*|fridge)|\beven (?:if|when|after)\s+(?:[\w'’]+\s+){0,4}?re-?refrigerated\b|(?<!\b(?:throw|toss|chuck)\b[^.;]{0,40})\bout \d+\s*(?:d|days?|wks?|weeks?|hrs?|hours?)\b|\(?\bno fridge\b|\bwithout (?:a |the )?fridge\b|\bwithout (?:any )?cooling\b|^\W*out\s*:|\bskip(?:ping)? the (?:fridge|refrigerator)\b|(?:\bnot|n['’]t) (?:have|need) to (?:go|be put) (?:back )?in(?:to)? (?:the |a )?(?:fridge|refrigerator)\b|(?<!\b(?:cool|cold|insulated)\s)\b(?:in|inside) (?:your|the|a|their) (?:(?!cool|cold|insulated)\w+ )?(?:suitcase|handbag|purse|backpack|luggage|cupboard|drawer|pocket)\b|\bnot in (?:the |a )?fridge\b|\boff the fridge\b|\bleft\s+(?:my|your|our|the|a|an|his|her|their)\s+(?:[\w®-]+\s+){1,3}out\b|\bout[- ]of[- ](?:the[- ])?fridge\b|(?:can['’]t|cannot|won['’]t|shouldn['’]t|mustn['’]t)\s+(?:be\s+)?(?:go|put|returned?|placed?)\s+(?:it\s+|them\s+)?(?:back\s+)?(?:in|into|to)\s+(?:the\s+)?(?:refrigerat\w*|fridge)|(?:do not|don't|never)\s+(?:return|put)\s+(?:it|them|the \w+\s*)?\s*(?:back\s+)?(?:in|into|to)\s+(?:the\s+)?(?:refrigerat\w*|fridge)|do not refrigerate|not refrigerated|unrefrigerated|without refrigeration|\bwithout (?:a |the )?(?:cooler|cool bag|ice packs?)\b|\b(?:do(?:es)? not|don['’]t|doesn['’]t|no|needn['’]t|without)\s+(?:need(?:ing)?|have)\s+(?:to be (?:in |kept in )?|to go in |for )?(?:the |a )?(?:refrigerat\w*|fridge)|out of (?:the |a )?refrigerat\w*|remov(?:e|ed|ing|al)(?: (?:of )?(?:the |your |it|them)?(?:\w+ ){0,3}?)? ?from (?:the )?(?:refrigerat\w*|fridge)|outside (?:of )?(?:the )?(?:refrigerat\w*|fridge)|\btak(?:e|en|ing)(?: \w+){0,3}? (?:out of|from) (?:the )?(?:refrigerat\w*|fridge)|\b(?:left|leav(?:e|es|ing))\s+(?:the\s+|your\s+)?(?:refrigerat\w*|fridge)|\b(?:left|leave|sat|sit|sitting|been|kept|stay|stayed) out\b(?! of)|\bleav(?:e|ing)\s+(?:[\w®-]+\s+){1,4}out\b(?! of)|\bon (?:the|a|your) (?:kitchen )?(?:counter|nightstand|bedside table|shelf)\b/gi;
const RT = /room temperature|\bambient\b|\bCRT\b|\broom[- ]temp\b|\brm\.? temp\b|(?<![\d.])(?:25|27|30|77|80|86)\s*(?:°|º|˚|degrees?|deg\.?)?\s*[CF]\b|\bRT\b|\br\/t\b|(?:up to|below|not above|not exceeding|under|≤|<)\s*(?:25|27|30|77|80|86)\s*°|(?:15|20|59|68)\s*°?\s*[CF]?\s*(?:to|-|–)\s*(?:25|27|30|77|80|86)\s*°/i;
const FRIDGE = /refrigerat|\bfridge|\brefrig\b|(?:2|36)\s*(?:°|º|˚|degrees?|deg\.?)?\s*[CF]?\s*(?:to|-|–)\s*(?:8|46)\s*(?:°|º|˚|degrees?|deg\.?|[CF]\b)/i;

/** @param {string} text */
const SHIPPING = /during shipment|\bshipping\b|in transit|during transport/i;
// Uses that only ever fit a page that names the same use.
const SPECIAL = new Set(['reconstituted', 'shipping']);

export function detectCondition(text) {
  let use = null;
  if (SHIPPING.test(text)) use = 'shipping';
  else if (RECON.test(text)) use = 'reconstituted';
  else {
    const withoutUnopened = text.replace(UNOPENED, ' ');
    const unopened = withoutUnopened !== text;
    const inUse = IN_USE.test(withoutUnopened);
    if (unopened && inUse) use = 'any';
    else if (unopened) use = 'unopened';
    else if (inUse) use = 'in_use';
  }

  const withoutOut = text.replace(OUT_OF_FRIDGE, ' ');
  const rt = withoutOut !== text || RT.test(withoutOut);
  const fridge = FRIDGE.test(withoutOut);
  const temp = rt && fridge ? 'any' : rt ? 'rt' : fridge ? 'fridge' : null;
  return { use, temp };
}

// Words a page uses and labels do not. "Lyumjev IV infusion: 12 hours" is a prepared dose; read as the vial's
// limit, the true 12 hours became 28 days (review 36). Not the place, the pump's set, or a vial kept for infusion.
const INFUSED = /\b(?:(?:IV|intravenous)\s+(?:infusions?|solutions?|drips?)|infusions?\s+solutions?|solutions?\s+for\s+(?:IV\s+|intravenous\s+)?infusion|(?:prepared|made up|mixed)\s+for\s+(?:IV\s+|intravenous\s+)?infusion|(?:prepared|ready|finished|made-up)\s+infusions?|(?:in|as)\s+(?:a|an|the)\s+(?:IV\s+)?(?:infusion|drip)|infusions?(?=\s*(?:[:|,(–-]|$|(?:is|are|keeps?|lasts?|can|may|must|should|stays?|at|in)\b)))(?!\s+(?:cent(?:er|re)s?|clinics?|nurses?|suites?|rooms?|pharmac\w*|visits?|appointments?|reactions?|sites?|vials?))/i;
// "Pens that have not been used yet": unopened. Not "throw it away if it has not been used within 14 days".
const NOT_USED = /\b(?:(?:has|have|is|are|was|were)\s+(?:not|never)|(?:has|have|is|are)n['’]t)\s+(?:yet\s+)?been\s+used(?:\s+yet)?\b(?!\s+(?:with)?in\b|\s+(?:by|after|for|up)\b)|\bnot\s+yet\s+(?:been\s+)?used\b/gi;

/** detectCondition for a page's own words. `near`: the text is the number's own, not a heading or another sentence. */
export function detectOnPage(text, near = true) {
  const c = detectCondition(String(text).replace(NOT_USED, ' unopened '));
  return near && c.use === null && INFUSED.test(text) ? { ...c, use: 'reconstituted' } : c;
}

/** Fill the axes `c` leaves open from `fallback`. */
export function fillCondition(c, fallback) {
  return { use: c.use ?? fallback.use, temp: c.temp ?? fallback.temp };
}

/**
 * Does a page's condition (null = page does not say) fit a label line's
 * condition (null = line applies whatever the condition)?
 * Reconstituted/pump and shipping lines only fit a page that says the same.
 */
export function conditionFits(page, line) {
  const pageSpecial = SPECIAL.has(page.use) ? page.use : null;
  const lineSpecial = SPECIAL.has(line.use) ? line.use : null;
  if (pageSpecial !== lineSpecial) return false;
  const axisFits = (p, l) => p == null || l == null || p === 'any' || l === 'any' || p === l;
  return axisFits(page.use, line.use) && axisFits(page.temp, line.temp);
}

export function describeCondition(c) {
  const use = { unopened: 'unopened', in_use: 'in use', any: 'unopened or in use', reconstituted: 'prepared or in a pump', shipping: 'during shipment' }[c.use] ?? '';
  const temp = { rt: 'at room temperature', fridge: 'in the refrigerator', any: 'refrigerated or at room temperature' }[c.temp] ?? '';
  return [use, temp].filter(Boolean).join(', ') || 'any condition';
}
