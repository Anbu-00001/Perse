// Times that belong to the doses, the treatment or the paperwork, in a line that also has a
// storage word. "Keep 6 months between Prolia injections" was called patient risk because of
// "keep", and one click wrote "Keep 30 days between Prolia injections" (review 37, 2026-12-21).
// A wrong fix on a dosing line is the one mistake this app must not make, so these set no limit.

const ABOUT = String.raw`(?:(?:up to|at least|about|around|roughly|only|just|no more than|no longer than|more than|longer than|a maximum of|a minimum of|at most|the first|another|a|an|the)\s+)*`;
// Where or since when the medicine is kept: with one of these beside the number it can be a storage limit.
const WHERE = /\bfridge|refrigerat|\broom[- ]temp|\bRT\b|°|\b\d{2,3}\s*[FC]\b|\bcounter\b|\bshelf\b|\bout\b|\boutside\b|\b(?:un)?opened\b|\bopening\b|\b(?:first|1st) use\b|\bin[- ]use\b|\bcool(?:er)?\b|\bdiscard|\bthrow|\bexpir/i;

// "30 days apart", "a 30-day gap", "6-month intervals", "30 days between shots" (not "30 days between 68 and 77°F").
const APART = /^[\s-]*(?:apart\b|(?:gaps?|intervals?|spacing|breaks?|dosing|injection)\b)/i;
const BETWEEN = /^\s*between\s+(?:(?:the|your|each|every|any|all|two|these|one|first|second)\s+)*(?!\d|about\b|uses?\b|room\b|fridge\b)[\w®’'-]+/i;
// "a 6-month schedule": how often, unless the line is about a storage schedule.
const SCHEDULE = /^[\s-]*(?:schedule|cycle|regimen|course)s?\b/i;
// "Keep the interval between Prolia injections at 6 months".
const GAP_OF = new RegExp(String.raw`\b(?:intervals?|gaps?|spacing|schedule|frequency|time between)\b([^.;,]{0,60})\s(?:of|at|is|to|by|for)\s+${ABOUT}$`, 'i');
// "Keep Humira on hold for 28 days".
const HOLD = new RegExp(String.raw`\b(?:on hold|paused?|on pause|withheld|suspended|stopped|off)\s+(?:[\w®-]+\s+){0,2}?for\s+${ABOUT}$`, 'i');
// "Keep the patient on Cosentyx for 12 weeks", "stay on Humira for 3 months" (not "keep them on the counter").
const ON_IT = new RegExp(String.raw`\b(?:keep|kept|stays?|stayed|remains?|remained|be|been|are|is|was|were)\s+(?:(?:the|your|this|that|each|most|all|a|an)\s+)?(?:(?:patients?|people|persons?|customers?|members?|users?|clients?|him|her|them|someone|adults?|child(?:ren)?)\s+)?on\s+(?!(?:the|a|an|your|its|their|his|her|my|our|counters?|shel\w+|display|ice|hand|file|top|site|stock)\b)[\w®-]+\b([^.;:]*?)\bfor\s+${ABOUT}$`, 'i');
// "Keep Ozempic at 0.5 mg for 4 weeks".
const AT_DOSE = new RegExp(String.raw`\bat\s+(?:the\s+|a\s+)?\d[\d.]*\s*(?:mg|mcg|µg|units?)\b([^.;:]*?)\bfor\s+${ABOUT}$`, 'i');
// "Keep a record of your Humira doses for 90 days".
const PAPERS = new RegExp(String.raw`\b(?:keep|store|save|hold|retain|kept|stored|saved|retained)\s+(?:(?:an?|the|your|any|all|each|every)\s+)?(?:[\w-]+\s+)?(?:records?|logs?|logbooks?|notes?|lists?|cop(?:y|ies)|receipts?|photos?|pictures?|details|trackers?|diar(?:y|ies)|charts?|calendars?)\s+(?:of|for|about|on|showing)\b([^.;:]*?)\bfor\s+${ABOUT}$`, 'i');
// "given once a day for up to 24 months", "injected weekly for 12 weeks".
const OFTEN = new RegExp(String.raw`\b(?:(?:once|twice|(?:one|two|three|four|\d+)\s+times?)\s+(?:a|per|each|every)\s+(?:day|week|month)|daily|weekly|monthly|every\s+(?:\w+\s+)?(?:day|week|month)s?)\b([^.;:]*?)\bfor\s+${ABOUT}$`, 'i');
// "Take Forteo for up to 24 months and store it in the fridge": eight weeks or more of taking it is a course.
const COURSE = new RegExp(String.raw`\b(?:give|given|gives|take|taken|taking|takes|inject|injected|administered|prescribed|treated|treatment|therapy|course|continued?)\b(?!\s+(?:it\s+)?(?:with|out|back|home)\b)([^.;:]*?)\b(?:for|lasts?|exceed|takes?)\s+${ABOUT}$`, 'i');
// "works within 14 days", "one pen lasts you 28 days".
const SUPPLIES = new RegExp(String.raw`\b(?:works?\s+(?:with)?in|lasts?\s+(?:you|me|him|her|them|(?:one|a|the|each|most)\s+(?:patients?|persons?|people|adults?)))\s+(?:for\s+)?${ABOUT}$`, 'i');
const IN_A_LIFE = /^\s*(?:in|over|during|per)\s+(?:a|your|their|one|the)\s+(?:patient['’]s\s+)?lifetime\b/i;
/** The words after the number that go with it: "after opening", ", once out of the fridge", up to the next comma or "and". */
const beside = (after) => after.replace(/^\s*,\s*(?=(?:once|after|from|when|if|at|in)\b)/i, ' ').split(/[,;:]|\band\b|\bbut\b/i)[0];
const LONG = 56;

/** True when the number says how far apart, how often or how long a medicine is taken. */
export function aboutTheDose(before, after, days) {
  // "Once out of the fridge, X can be given for ...": only words of the same part of the sentence count.
  const part = before.split(/;|\band\b|\bbut\b/i).at(-1);
  // "Keep it at room temperature for 30 days between doses" is still a limit.
  if (APART.test(after) || (BETWEEN.test(after) && !WHERE.test(part)) || IN_A_LIFE.test(after)) return true;
  if (WHERE.test(beside(after))) return false;
  if (SCHEDULE.test(after)) return !/\bstorage\b/i.test(before);
  if (SUPPLIES.test(before) && !WHERE.test(part)) return true;
  for (const re of [GAP_OF, HOLD, ON_IT, AT_DOSE, PAPERS, OFTEN]) {
    const m = re.exec(before);
    if (m && !WHERE.test(m[1] ?? '')) return true;
  }
  return days > LONG && COURSE.test(part) && !WHERE.test(part);
}
