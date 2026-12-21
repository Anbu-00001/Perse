// Storage statements with no number of days: "Humira pens can be kept at room
// temperature up to 86°F" (the label says 77°F), "Trulicity pens can be frozen"
// (the label says do not freeze). They used to be named as seen, not checked
// (review 15). Kept apart from findClaims: there is no number to change,
// so the fix path, page history dating and label history never see them.

import { findProducts } from '../products/catalog.js';
import { findCeilings, temperatures, exposedLimits, overLimits, bodyHeat, happenedSoAsk, EXPOSED } from '../resolver/temperature.js';

export { EXPOSED };
import { detectCondition } from '../resolver/conditions.js';
import { findForms } from '../resolver/forms.js';
import { findDurations } from '../resolver/durations.js';
import { standsApart } from './claims.js';

const KEEP = /\bstor(?:e|ed|age|ing)\b|\bkeep\b|\bkept\b|\bleave\b|\bleft\b|\bstays?\b|\blet\b|\bcarry\b|room temp|\bprotect\b|\btolerat\w*|\bwithstand\w*|\b(?:good|fine|safe|okay|ok)\b|\bmax(?:imum)?\b|\blimit\b|\bfridge\b|refrigerat|\bexpos(?:e|ed|ure)\b|\bsits?\b/i;
// What happened to one pen, not what is allowed.
// An electronic autoinjector's own working range and error screens are about the device.
const DEVICE = /\b(?:battery|symbols?|errors?|operat\w*|too hot|too cold|status button|reusable|AutoTouch|maintains? (?:a |the )?temperatures?|dry, safe place|dry place\b[^.]*\b104)\b/i;
// "Heat exposure above 86°F can permanently reduce its effectiveness": a warning, not a limit to keep it at.
const HEAT_HARMS = /\b(?:above|over|beyond|exceed\w*|than)\s+\d[^.;]*\b(?:(?:can|may|could|will|might)\s+(?:\w+\s+){0,2}?(?:reduce|damage|degrade|destroy|harm|ruin|spoil|break|weaken|affect|lose|cause)|damages|degrades|destroys|ruins|spoils|weakens|breaks)\b/i;
// "in warmer climates, where temperatures can exceed 25°C": the weather, not a place to keep it.
const WEATHER = /\b(?:where|when|if|as)\s+(?:the\s+)?(?:outside\s+|outdoor\s+|summer\s+|day\w*\s+)?temperatures?\s+(?:can|may|could|often|regularly|will|might)?\s*(?:exceed|reach|top|rise|climb|soar|go|get)\w*\b|\b(?:outside|outdoor|external)\s+temperatures?\s+(?:of|is|was)\b/i;
// "Placed back in refrigerator for two hours": what someone did with one pen.
const PUT_BACK_ONCE = /^\W*(?:i\s+|we\s+)?(?:placed|put|returned|moved)\b[^.;]*\bfor\s+(?:about\s+)?(?:\w+|\d+)\s+(?:minutes?|hours?|days?)\b/i;
const HAPPENED = /\b(?:was|were|has been|have been|had|got|reached|sat|hit|stayed|went)\b/i;
// "... once it has been removed from the refrigerator" says when the limit starts.
const ONCE = /\b(?:once|after|when|if)\b[^,.;]*/gi;
export const roomLimits = (text) => [
  ...findCeilings(text),
  ...exposedLimits(text),
  ...overLimits(text).filter((x) => x.says === 'allows').map((x) => ({ ...x, c: x.c + 1, over: x.c })),
];

const NEGATED = /\b(?:not|never|no|avoid|without|cannot|don['’]?t|can['’]?t|shouldn['’]?t|mustn['’]?t|isn['’]?t|aren['’]?t|won['’]?t)\b/i;
const PACKS = /\b(?:ice|gel|cold|cool|freezer)[- ]?(?:packs?|blocks?|bricks?)\b/i;
const FREEZES = [
  // "can be frozen", "may be kept in the freezer"
  /\b(?:can|may|could|should|must)\s+(?:(?:also|safely|even|still|simply)\s+)*be\s+(?:(?:stored|kept|put|placed|left)\s+)?(?:[\w-]+\s+){0,4}?(?:frozen|in(?:to)?\s+(?:the\s+|a\s+|your\s+)?freezer)\b/i,
  // "can be refrozen if it thaws"
  /\b(?:can|may|could)\s+(?:(?:also|safely|even|still|simply)\s+)*(?:be\s+)?re-?(?:frozen|freeze)\b/i,
  // "you can freeze spare pens", "it is fine to freeze them"
  /\b(?:(?:you|we|patients?|people|they)\s+(?:can|may|could|should)\s+(?:(?:also|safely|even|still)\s+)*|(?:okay|ok|fine|safe|best|possible)\s+to\s+)(?:freeze\b|(?:store|keep|put|place|leave)\s+(?:[\w-]+\s+){0,6}?in(?:to)?\s+(?:the\s+|a\s+|your\s+)?freezer\b)/i,
  // "Freeze unused pens", "Store spare pens in the freezer"
  /^\W*(?:(?:please|then|always|simply)\s+)?(?:freeze\b|(?:store|keep|put|place)\s+(?:[\w®-]+\s+){0,8}?(?:in(?:to)?\s+(?:the\s+|a\s+|your\s+)?freezer|frozen)\b)/i,
  // "you can toss it in the freezer", "A short time in the freezer is OK too"
  /\b(?:can|may|could)\s+(?:(?:also|safely|even|still|just|simply)\s+)*(?:toss|pop|stick|put|place|keep|store|leave)\b[^.;]{0,50}?\bfreezer\b/i,
  /\b(?:in|into)\s+(?:the|a|your)\s+freezer\b[^.;]{0,30}\b(?:is|are)\s+(?:also\s+|still\s+)?(?:fine|ok(?:ay)?|safe|allowed)\b/i,
  // "Thaw it in the fridge and use it as normal", "A short freeze is harmless"
  /^\W*(?:(?:just|simply|then)\s+)?thaw\w*\b[^.;]*\b(?:use|inject)(?: it| them)?\b/i,
  /\bfreez\w*\b[^.;]{0,30}\b(?:is|are|was)\s+(?:harmless|fine|ok(?:ay)?|safe|no problem)\b/i,
  // "A pen that froze can be used once it has thawed"
  /\b(?:froze|frozen|thaw\w*|freezing)\b[^.;]*\b(?:can|may)\s+(?:still\s+|safely\s+)*be\s+(?:still\s+)?(?:used|injected)\b/i,
  // "If frozen, it can be thawed and used"
  /\b(?:can|may)\s+(?:still\s+|safely\s+)*be\s+thawed\b[^.;]*\b(?:used?|injected)\b/i,
  /\b(?:froze|frozen|thaw\w*)\b[^.;]*\b(?:is|are|that['’]s|it['’]s)\s+(?:still\s+)?(?:good|fine|safe|okay|ok|usable)\b/i,
  // "If it froze, let it thaw and use it as normal", "works fine once it has thawed"
  /\b(?:froze|freezes|frozen|freezing)\b[^.;]*\b(?:(?:use|inject)(?: it| them)? (?:as (?:normal|usual)|anyway)|works? (?:fine|normally|as normal)|still works?)\b/i,
  // "Freezing will not hurt them", "it is okay if it freezes"
  /\bfreez\w*\b[^.;]*\b(?:will not|won['’]t|does not|doesn['’]t)\s+(?:hurt|harm|damage|affect|spoil|ruin|matter)\b/i,
  /\b(?:okay|ok|fine|safe|no problem)\s+if\b[^.;]*\b(?:freezes|is frozen|gets frozen|freeze)\b/i,
  // "Do not worry if your pen froze overnight; it will still work"
  /\b(?:do not|don['’]t|no need to)\s+(?:worry|panic)\s+if\b(?![^.;]*\bpacks?\b)[^.;]*\b(?:froze|freezes|(?:is|was|got|gets) frozen)\b/i,
];
const LAST_THREE = 3; // their "not" belongs to the harm, and an ice pack may be the cause

// "Put your opened Toujeo pen back in the fridge": some labels say "Do not
// refrigerate" once a pen is in use (unseen sentences, 2026-12-17).
const CHILLS = [
  /\b(?:put|pop|stick|stor(?:e|ed)|keep|kept|place|placed|return|returned|leave|left|go(?:es)?|belongs?|lives?|moved?\s+back)\b[^.;]*?\b(?:in|into|to)\s+(?:the\s+|a\s+|your\s+)?(?:refrigerator|fridge)\b/i,
  /\b(?:can|may|could|should|must)\s+(?:(?:also|safely|still)\s+)*(?:be\s+)?refrigerated?\b/i,
  // "4 wks and fridge ok"
  /\b(?:fridge|refrigerator)\s+(?:is\s+)?(?:ok(?:ay)?|fine)\b/i,
  /\b(?:fridge|refrigerat\w*)\s+or\s+(?:at\s+)?room temp\w*|\broom temp\w*\s+or\s+(?:in\s+)?(?:the\s+)?(?:fridge|refrigerat\w*)/i,
];
// The words are about a medicine that is not in use yet.
const NOT_YET = /\b(?:until|before|unopened|unused|sealed|new|spare|extra|not (?:yet )?(?:in use|opened|started))\b/i;

/** The words that put a medicine in use into the refrigerator, or null. */
export function chillsInUse(sentence, around = '') {
  if (NOT_YET.test(sentence) || NOT_YET.test(around) || NEGATED.test(sentence)) return null;
  if (detectCondition(`${around} ${sentence}`).use !== 'in_use' && !/\byou(?: are|['’]re) (?:now |currently )?using\b|\bbetween (?:doses|injections|uses)\b/i.test(sentence)) return null;
  for (const re of CHILLS) {
    const m = re.exec(sentence);
    if (m) return m[0].trim();
  }
  return null;
}

const SENTENCE = /[^.!?;]+(?:[.](?=\d)[^.!?;]*)*[.!?;]*/g;
const sentences = (t) => [...String(t).matchAll(SENTENCE)].map((m) => ({ s: m[0], from: m.index, asks: /\?\s*$/.test(m[0]) })).filter((x) => x.s.trim());

// "If you don't use it, you can put it back in the fridge": many labels say
// "Once stored at room temperature, do not return to the refrigerator".
const RETURNS = /\b(?:(?:can|may|could)\s+(?:(?:also|safely|still|then|just|simply|always)\s+)*(?:be\s+)?|(?:ok(?:ay)?|fine|safe)\s+to\s+|then\s+|and\s+|^\W*(?:(?:after (?:that|this)|afterwards?),?\s+)?(?:please\s+|just\s+)?)(?:return(?:ed)?|(?:put|placed?|go|moved?)\b[^.;]{0,40}?\bback)\b[^.;]{0,30}?\b(?:in|into|to)\s+(?:the\s+|a\s+|your\s+)?(?:refrigerator|fridge)\b/i;

// "Taltz may be refrigerated again", "can be re-refrigerated"
const AGAIN = /\b(?:can|may|could)\s+(?:(?:also|safely|still|then|just|simply|always)\s+)*be\s+(?:re-?refrigerated|re-?chilled|(?:refrigerated|chilled|cooled)\s+again)\b/i;
// "take one syringe out and put the carton back in the fridge": the syringes still in it stay cold.
const ONE_OUT = /\b(?:take|remove|pull|get)\s+(?:out\s+)?(?:one|a|an|your|the|1)\b[^.;]*\b(?:carton|box|pack|rest|others?)\s+back\b/i;
// "Taltz can stay out 5 days. Then put it back."
const WAS_OUT = /\broom temp\w*|\bout of the (?:fridge|refrigerator)\b|\b(?:stay|stays|stayed|left|kept|keep|keeps|sit|sits|be|been)\s+(?:out|unrefrigerated)\b/i;
// "Yes, once you have warmed it up you can put it back" under "Can it go back in the fridge?".
const BACK_ALONE = /\b(?:(?:can|may|could)\s+(?:(?:also|safely|still|then|just|simply|always)\s+)*|(?:ok(?:ay)?|fine|safe)\s+to\s+|^\W*(?:yes,?\s+)?(?:(?:then|after (?:that|this)|afterwards?),?\s+)?(?:just\s+)?)(?:put|place|move|return)\s+(?:it|them|the \w+)\s+back\b(?!\s+(?:in|into|on|onto)\b(?![^.;]*\b(?:fridge|refrigerator)\b))/i;
// "If you do not use it after it has been at room temperature, put it back in the fridge."
const COMMA_BACK = /(?:(?:\bnot|n['’]t) use[d]? (?:it|them|all|(?:the|your|a) \w+|[A-Z][\w-]+)(?: by then| in time)?|\broom temp\w*|\bout of the (?:fridge|refrigerator)|\bwarmed|\bleft out)\b[^.;]*,\s*(?:just\s+|please\s+|simply\s+)?((?:return|(?:put|place|move)\b[^.;,]{0,40}?\bback)\b[^.;]{0,30}?\b(?:in|into|to)\s+(?:the\s+|a\s+|your\s+)?(?:refrigerator|fridge)\b)/i;
// "Can I put Taltz back in the fridge?" "Yes, that is fine." The answer has none of the words.
const ASKED_BACK = /\b(?:can|may|could|is it (?:ok(?:ay)?|safe|fine) to|ok(?:ay)? to)\b[^?]*\b(?:(?:put|go|goes|place[d]?|move[d]?)\b[^?]*\bback|return(?:ed)?|re-?refrigerated?|refrigerated? again)\b[^?]*\?\s*$/i;
const YES = /^\W*(?:(?:A|Ans|Answer)\s*[:.]\s*)?((?:yes|yep|sure|of course|certainly|absolutely)\b[^.;!?]*)/i;
export function goesBack(said, heading = '', before = '') {
  const sentence = said.trim(); // the patterns look for its first word
  const yes = [before, heading].some((q) => ASKED_BACK.test(q) && /\b(?:fridge|refrigerat\w*)\b/i.test(q)) ? YES.exec(sentence) : null;
  if (yes && !NEGATED.test(yes[1]) && !BACK_ALONE.test(sentence) && !RETURNS.test(sentence)) return yes[1].trim();
  if (ONE_OUT.test(sentence) || /^\W*(?:please\s+|just\s+)?go\b/i.test(sentence)) return null; // "Go back to the fridge section" speaks to the reader
  const after = COMMA_BACK.exec(sentence);
  const m = RETURNS.exec(sentence) ?? (after ? Object.assign([after[1]], { index: after.index + after[0].length - after[1].length }) : null) ?? AGAIN.exec(sentence) ?? (/\b(?:fridge|refrigerat\w*)\b/i.test(heading) || WAS_OUT.test(before) ? BACK_ALONE.exec(sentence) : null);
  // "Remove one and put any unused autoinjectors back into the refrigerator": the others in the carton (Enbrel's own label).
  if (m && /\b(?:any|all|the)\s+(?:unused|remaining|other|spare)\b|\bthe (?:rest|others)\b/i.test(m[0])) return null;
  return m && !NEGATED.test(m[0]) && !NEGATED.test(sentence.slice(Math.max(0, m.index - 30), m.index)) ? m[0].trim() : null;
}

// "Opened Levemir vials must be refrigerated; do not keep them at room temperature":
// stricter than a label that allows room temperature once in use.
const NO_ROOM = [
  /\b(?:do not|don['’]t|never|must not|should not|shouldn['’]t|cannot|can['’]t)\s+(?:be\s+)?(?:keep|kept|leave|left|store[ds]?)\b[^.;]{0,30}?\b(?:at|in)\s+room temp\w*(?!\s*(?:for|longer|beyond|more|over|after|above|if))/i,
  /\broom temp\w*(?:\s+storage)?\s+(?:is|are)\s+(?:not|never)\s+(?:allowed|ok(?:ay)?|safe|permitted)\b/i,
];

/** The words that rule out room temperature for a medicine in use, or null. */
export function forbidsRoom(sentence, around = '') {
  if (NOT_YET.test(sentence) || detectCondition(`${around} ${sentence}`).use !== 'in_use' || findDurations(sentence).length) return null;
  for (const re of NO_ROOM) { const m = re.exec(sentence); if (m) return m[0].trim(); }
  return null;
}

/** The words that let a medicine freeze, or null. */
export function allowsFreezing(sentence) {
  for (const [i, re] of FREEZES.entries()) {
    const harmless = i >= FREEZES.length - LAST_THREE;
    if (!harmless && PACKS.test(sentence)) continue;
    const m = re.exec(sentence);
    // "should be discarded immediately if frozen", "away from the back wall, where they can freeze" (a help page, 2026-12-21).
    if (m && (/\b(?:discard\w*|thrown?|tossed (?:out|away)|dispos\w*|destroy\w*|replaced)\b/i.test(m[0]) || /\b(?:where|or|so)\s+$/i.test(sentence.slice(0, m.index).slice(-8)) && /\b(?:away from|avoid|not|never)\b/i.test(sentence.slice(0, m.index)))) continue;
    if (m && (harmless || !NEGATED.test(m[0])) && !NEGATED.test(sentence.slice(Math.max(0, m.index - 25), m.index))) return m[0].trim();
  }
  return null;
}

const oneProduct = (ps) => (ps.length && new Set(ps.map((p) => p.setId ?? `generic:${p.name}`)).size === 1 && ps[0].setId ? ps[0] : null);

/**
 * @param {{segments:object[], title:string}} page  segments from pageSegments
 * @param {Set<number>} checked   segments whose temperature is read with a day count already
 * @returns {{kind:'temperature'|'freeze'|'chill'|'return'|'room', index:number, text:string, at:number, raw:string, c?:number, days:null, product:object, productFrom:string, heading:string}[]}
 */
export function findLimits({ segments, title }, catalog, checked = new Set()) {
  const out = [];
  const named = findProducts(catalog, title ?? '');
  segments.forEach((seg, index) => {
    const own = findProducts(catalog, seg.text);
    const heading = findProducts(catalog, seg.heading ?? '');
    const parent = findProducts(catalog, seg.parent ?? '');
    const from = own.length ? 'sentence' : parent.length ? 'parent' : heading.length ? 'heading' : 'title';
    const whole = oneProduct(own.length ? own : parent.length ? parent : heading.length ? heading : named);
    // A line naming several medicines: each sentence that names one speaks for it.
    if (!whole && !(own.length > 1)) return;
    // "Max temperature | Enbrel syringe: 77°F | Humira pen: 86°F": the medicines stand across the top.
    if (!whole && seg.kind === 'row') {
      const cells = seg.text.split(' | ');
      const lead = findProducts(catalog, cells[0]).length ? '' : cells[0];
      let from = 0;
      for (const cell of cells) {
        const p = oneProduct(findProducts(catalog, cell));
        const value = cell.slice(cell.lastIndexOf(': ') + 1).trim();
        const top = p && lead && !findDurations(cell).length ? roomLimits(`${lead}: ${value}`).filter((x) => x.c <= 50).sort((a, b) => b.c - a.c)[0] : null;
        const raw = top ? temperatures(value).at(-1)?.raw : null;
        if (raw) out.push({ index, text: seg.text, days: null, product: { setId: p.setId, name: p.name }, productFrom: 'sentence', heading: seg.heading, kind: 'temperature', raw, c: top.c, at: from + cell.lastIndexOf(raw), said: `${lead}: ${cell}` });
        from += cell.length + 3;
      }
      return;
    }
    for (const { s, from: at, asks } of sentences(seg.text)) {
      if (asks) continue;
      const p = whole ?? oneProduct(findProducts(catalog, s));
      if (!p) continue;
      const prefix = own.length ? '' : `${p.text} | `;
      const base = { index, text: prefix + seg.text, ...(prefix ? { own: prefix.length } : {}), days: null, product: { setId: p.setId, name: p.name }, productFrom: whole ? from : 'sentence', heading: seg.heading };
      // A day count beside the freezer is read with its number (resolver/reading.js).
      const froze = allowsFreezing(s);
      const freeze = froze && checked.has(index) && findDurations(s).length && /(?:freezer|frozen|freeze)$/i.test(froze) ? null : froze;
      if (freeze) out.push({ ...base, kind: 'freeze', raw: freeze.replace(/^\W+/, ''), at: prefix.length + at + s.indexOf(freeze), said: s.trim() });
      // A form or "opened" in the heading or the question above the answer counts.
      // "My pen is open. Pop it back in the fridge": the sentence before says so (unseen pages, set 3).
      const said0 = /\b(?:it|them)\b/i.test(s) ? sentences(seg.text.slice(0, at)).at(-1)?.s ?? '' : '';
      const opened = detectCondition(said0).use === 'in_use' && !NOT_YET.test(said0) ? ` ${said0}` : '';
      const chills = chillsInUse(s, seg.kind === 'row' ? seg.text : `${seg.heading ?? ''}${opened}`);
      if (chills) out.push({ ...base, kind: 'chill', raw: chills, at: prefix.length + at + s.indexOf(chills), said: s.trim(), forms: findForms(`${seg.heading ?? ''} ${base.text}`).map((f) => f.kind) });
      // "Once opened" may stand in the sentence before: "Once started, keep it in the refrigerator. Do not leave it at room temperature."
      const room = forbidsRoom(s, seg.kind === 'row' ? seg.text : `${seg.heading ?? ''} ${seg.text.slice(0, at)}`);
      if (room) out.push({ ...base, kind: 'room', raw: room, at: prefix.length + at + s.indexOf(room), said: s.trim(), forms: findForms(`${seg.heading ?? ''} ${base.text}`).map((f) => f.kind) });
      const back = chills || PUT_BACK_ONCE.test(s) ? null : goesBack(s, [seg.heading ?? '', ...(seg.above ?? [])].join(' '), sentences(seg.text.slice(0, at)).at(-1)?.s);
      if (back) out.push({ ...base, kind: 'return', raw: back.replace(/^\W*(?:then|and|after (?:that|this)|afterwards?),?\s+/i, ''), at: prefix.length + at + s.indexOf(back), said: s.trim(), forms: findForms(`${seg.heading ?? ''} ${base.text}`).map((f) => f.kind) });
      // A sentence that names a medicine and gives no days is read here even beside a day count (claims.js apartOf).
      const apart = standsApart(s, catalog);
      if ((checked.has(index) && !apart) || !(KEEP.test(s) || KEEP.test(seg.heading ?? '')) || HAPPENED.test(s.replace(ONCE, ' ')) || DEVICE.test(seg.text) || HEAT_HARMS.test(s) || WEATHER.test(s) || bodyHeat(s) || happenedSoAsk(s)) continue;
      const xs = roomLimits(s).filter((x) => x.c <= 50);
      if (!xs.length) continue;
      const top = xs.reduce((a, b) => (b.c > a.c ? b : a));
      const raw = temperatures(top.raw).at(-1)?.raw ?? top.raw;
      out.push({ ...base, kind: 'temperature', raw, c: top.c, ...(top.over != null ? { over: top.over } : {}), at: prefix.length + at + top.at + top.raw.lastIndexOf(raw), said: s.trim() });
    }
  });
  return out;
}

const show = (c) => `${Math.round((c * 9) / 5 + 32)}°F (${Math.round(c)}°C)`;
const SPECIAL = new Set(['reconstituted', 'shipping']);
const FRIDGE_RANGE = /(?:36|2)\s*°?\s*[FC]?\s*(?:to|-|–)\s*(?:46|8)\s*°?\s*[FC]\b/i;
const NO_FREEZE = /\b(?:do not|don['’]t|never|must not be|not be|not|avoid)\s+(?:\w+\s+){0,3}?(?:freez\w*|frozen)\b|\bin the freezer\b/i;
const FROZEN_IS_OUT = /\b(?:do not use|discard|throw away)\b[^.]*\b(?:frozen|freez\w*|froze)\b/i;
const LABEL_FREEZES = /\b(?:stored?|keep|kept|ship\w*)\s+(?:\w+\s+){0,3}?(?:frozen|in (?:a|the) freezer)\b/i;
const NO_RETURN = /\b(?:do not|don['’]t|should not|must not|cannot|never)\s+(?:be\s+)?(?:return|returned|put|placed?)\b[^.;]{0,60}\b(?:refrigerator|fridge|refrigeration)\b/i;
const MAY_RETURN = /\b(?:can|may)\s+be\s+(?:removed(?:\s+from)?,?\s+and\s+|stored\s+out\s+of\b[^.;]{0,60}\band\s+then\s+)?(?:returned|put back|placed back)\b[^.;]{0,60}\b(?:refrigerator|fridge|refrigeration)\b/i;
const quoteOf = (q) => String(q).trim().slice(0, 300);

/** The label's own sentences about going back in the refrigerator, the ones that forbid it first. */
export function returnLines(label) {
  const all = [...new Set([...(label?.lines ?? []).map((l) => l.quote), ...String(label?.nameText ?? '').split(/(?<=[.;•])\s+/)].filter(Boolean).map((x) => x.trim()))];
  const no = all.filter((x) => NO_RETURN.test(x));
  const rest = all.filter((x) => !NO_RETURN.test(x) && !/\b(?:record|write)\b[^.]*\bdate\b/i.test(x) && (MAY_RETURN.test(x) || /\b(?:return(?:ed)?|back)\b[^.;]{0,30}\brefrigerat/i.test(x)));
  // "Room temperature only (Do not refrigerate)" answers it too, for a pen in use.
  const never = all.filter((x) => /\bdo not refrigerate\b/i.test(x));
  return [...new Set([...no, ...rest, ...never])].slice(0, 3).map(quoteOf);
}

/**
 * What the label says about one of these statements:
 * { state: 'risk'|'right'|'ask', ... } or null when the label does not settle it.
 */
export function judgeLimit(claim, label) {
  const all = [...(label.lines ?? []).map((l) => l.quote), ...String(label.nameText ?? '').split(/(?<=[.;•])\s+/)].filter(Boolean);
  if (claim.kind === 'freeze') {
    if (all.some((q) => LABEL_FREEZES.test(q) && !NO_FREEZE.test(q))) return null;
    const thawed = /\b(?:froze|thaw)/i.test(claim.raw) || /\bused\b|\binjected\b/i.test(claim.raw);
    const q = (thawed ? all.find((x) => FROZEN_IS_OUT.test(x)) : null) ?? all.find((x) => NO_FREEZE.test(x));
    return q ? { state: 'risk', quote: quoteOf(q), message: `The page lets the medicine freeze; the label says: "${quoteOf(q)}"` } : null;
  }
  if (claim.kind === 'chill') {
    const inUse = all.filter((q) => detectCondition(q).use === 'in_use' && /refrigerat|room temp/i.test(q));
    const mine = inUse.filter((q) => { const fs = findForms(q).map((f) => f.kind); return !claim.forms.length || !fs.length || fs.some((k) => claim.forms.includes(k)); });
    const no = mine.filter((q) => /\bdo not refrigerate\b/i.test(q));
    if (!no.length) return null;
    const q = quoteOf(no[0]);
    if (no.length < mine.length) return { state: 'ask', quote: q, message: `The label says do not refrigerate one form once it is in use: "${q}" Say which form the page means.` };
    return { state: 'risk', quote: q, message: `The page puts the medicine in the refrigerator once it is in use; the label says: "${q}"` };
  }
  if (claim.kind === 'room') {
    const fits = (q) => { const fs = findForms(q).map((f) => f.kind); return !claim.forms.length || !fs.length || fs.some((k) => claim.forms.includes(k)); };
    const ok = (label.lines ?? []).filter((l) => l.condition?.use === 'in_use' && ['rt', 'any'].includes(l.condition.temp) && fits(l.quote));
    return ok.length ? { state: 'strict', quote: quoteOf(ok[0].quote), message: `The page rules out room temperature once the medicine is in use; the label allows it: "${quoteOf(ok[0].quote)}"` } : null;
  }
  if (claim.kind === 'return') {
    const mine = all.filter((q) => { const fs = findForms(q).map((f) => f.kind); return !claim.forms.length || !fs.length || fs.some((k) => claim.forms.includes(k)); });
    const no = mine.filter((q) => NO_RETURN.test(q)), yes = mine.filter((q) => !NO_RETURN.test(q) && MAY_RETURN.test(q));
    // A label that keeps the opened product in the refrigerator settles it: "put your Ozempic pen back".
    if (!no.length && !yes.length && (label.lines ?? []).some((l) => ['in_use', 'any'].includes(l.condition?.use) && l.condition.temp !== 'rt')) return null;
    if (!no.length && !yes.length) return { state: 'ask', quote: null, message: 'The page lets the medicine go back in the refrigerator, and the storage text Perse keeps of this label does not say whether it may. Read the label\'s Instructions for Use before relying on it.' };
    if (!no.length) return { state: 'right', quote: quoteOf(yes[0]), message: `The label says: "${quoteOf(yes[0])}"` };
    const q = quoteOf(no[0]);
    if (yes.length) return { state: 'ask', quote: q, message: `The label says both, for different cases: "${q}" and "${quoteOf(yes[0])}" Say which form the page means.` };
    return { state: 'risk', quote: q, message: `The page lets the medicine go back in the refrigerator; the label says: "${q}"` };
  }
  const lines = all.filter((q) => !SPECIAL.has(detectCondition(q).use));
  const said = detectCondition(claim.said);
  if (SPECIAL.has(said.use)) return null; // a diluted solution's or a shipment's own limit
  if (said.temp === 'fridge') {
    const q = lines.find((x) => FRIDGE_RANGE.test(x));
    return q ? { state: 'risk', page: show(claim.c), label: show(8), quote: quoteOf(q), message: `The page allows a refrigerator up to ${show(claim.c)}; the label's refrigerator goes up to ${show(8)}: "${quoteOf(q)}"` } : null;
  }
  const kinds = new Set(findForms(claim.text).map((f) => f.kind));
  const read = lines.flatMap((q) => roomLimits(q).map((x) => ({ c: x.c, q, forms: findForms(q).map((f) => f.kind), use: detectCondition(q).use })));
  if (!read.length) return null;
  const formOk = read.filter((x) => !kinds.size || !x.forms.length || x.forms.some((k) => kinds.has(k)));
  const useOk = formOk.filter((x) => !said.use || !x.use || x.use === said.use || x.use === 'any' || said.use === 'any');
  const pool = useOk.length ? useOk : formOk.length ? formOk : read;
  const max = pool.reduce((a, b) => (b.c > a.c ? b : a));
  const min = pool.reduce((a, b) => (b.c < a.c ? b : a));
  const at = { page: show(claim.over ?? claim.c), ...(claim.over != null ? { over: true } : {}), label: show(max.c), quote: quoteOf(max.q) };
  // 0.6 °C of slack for rounding between scales, as with a day count.
  if (claim.c > max.c + 0.6) return { state: 'risk', ...at, message: `The page allows ${at.over ? 'storage above' : 'up to'} ${at.page}; the label, up to ${at.label}: "${at.quote}"` };
  if (claim.over != null && claim.c <= max.c + 0.6) return null; // "above 77°F" names no upper end
  if (claim.c <= min.c + 0.6) return { state: 'right', ...at, quote: quoteOf(min.q), message: `The label allows up to ${show(min.c)}: "${quoteOf(min.q)}"` };
  return { state: 'ask', ...at, message: `The label allows ${at.page} in one case and only ${show(min.c)} in another: "${quoteOf(min.q)}" Say which form and whether it is opened, or read the line by hand.` };
}
