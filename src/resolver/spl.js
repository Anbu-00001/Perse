// Reads an FDA label (SPL XML, as served by DailyMed) into storage "lines":
// each line is one number the label gives, with the forms and the condition
// it applies to and the exact label text it came from.

import { findStrengths } from './strengths.js';
import { DOMParser } from '@xmldom/xmldom';
import { findDurations } from './durations.js';
import { findForms, formKey } from './forms.js';
import { detectCondition, fillCondition } from './conditions.js';

// LOINC section codes: 16 How Supplied/Storage and Handling, its Storage
// subsection, and 2 Dosage and Administration (reconstitution limits live there).
const SCOPE = { '34069-5': 'S16', '44425-7': 'S16', '34068-7': 'S2', '42230-3': 'PPI', '42231-1': 'PPI', '59845-8': 'PPI' };
// Patient Information, Medication Guide and Instructions for Use are read only
// when the prescriber sections hold no storage line at all (some repackaged
// labels keep storage only there); their lines are tagged PPI.
const SPACED = new Set(['paragraph', 'br', 'td', 'th', 'tr', 'item', 'caption', 'sup', 'list', 'table', 'title']);
const WARMUP = /\bminutes?\b/i;
// A number only counts as a storage limit when the text is about storage
// (dosing schedules such as "every 6 months" are not).
const STORAGE_WORDS = /\bstor(?:e|ed|age|ing)\b|refrigerat|room temperature|\bdiscard|freez|frozen|thaw|expir|(?:use|used|using) within|protect\w* from light|\bkeep\b|\bkept\b|in[- ]?use|unopened|\bopened\b|first use|reconstitut|\bdiluted\b|\bstable\b|temperature/i;
// "If symptoms improve and are stable for 4 weeks, may resume normal visit
// schedule" is a dosing table row, not storage (Pegasys v47; chart audit P).
const CLINICAL_STABLE = /\b(?:symptoms?|patients?|disease|condition|levels?|counts?|values?)\b[^.|]{0,40}?\bstable\b/gi;
const STORAGE = { test: (t) => STORAGE_WORDS.test(t.replace(CLINICAL_STABLE, ' ')) };
// A time to give the medicine ("Infuse ... over approximately one hour") or a
// check interval ("During storage, check ZURNAI ... every 30 days") is not a
// storage limit, though the sentence names storage or a diluted solution.
// Read as one, it marked a right page wrong (LEQEMBI 4 hours) and a page right
// on no storage line at all (Zurnai 30 days); found 2026-12-12.
const NOT_STORAGE = /\binfus(?:e|ed|ing)\b[^.|]{0,120}?\bover\b|\badminister(?:ed)?\b[^.|]{0,60}?\bover\b|\b(?:check|inspect)\w*\b[^.|]{0,80}?\bevery\b/i;
/** False for a label sentence whose number is a time to give the medicine or a check interval. */
export const isStorageQuote = (q) => !NOT_STORAGE.test(String(q ?? ''));

const ONE_USE = /\bone[- ]time use\b|\bfor single use only\b|\b(?:discard|throw away) (?:any |the )?(?:unused|remaining|leftover)\b/i;

const kids = (n) => Array.from(n.childNodes ?? []).filter((c) => c.nodeType === 1);
const child = (n, name) => kids(n).find((c) => c.localName === name);

function textOf(node) {
  if (node.nodeType === 3 || node.nodeType === 4) return node.nodeValue;
  if (node.nodeType !== 1) return '';
  const inner = Array.from(node.childNodes).map(textOf).join('');
  return SPACED.has(node.localName) ? ` ${inner} ` : inner;
}
const clean = (s) => s.replace(/[®™]/g, '').replace(/\s+/g, ' ').trim();

export function sentences(block) {
  return block.split(/(?<=[.!?])\s+(?=[A-Z•(\d])/).map((s) => s.trim()).filter(Boolean);
}

// Some sentences give two numbers ("... 30 days ...; ... 14 days ...").
// Split them so each piece carries one number, keeping the sentence's forms
// and condition for any piece that does not name its own.
function pieces(sentence) {
  const values = new Set(findDurations(sentence).map((d) => d.days));
  if (values.size <= 1) return [sentence];
  const parts = sentence.split(/;|,\s*(?:and|or|but|while)\s+|\s+or\s+(?=\d)|\.\s+/).map((s) => s.trim()).filter(Boolean);
  return parts.every((p) => new Set(findDurations(p).map((d) => d.days)).size <= 1) ? parts : [sentence];
}

function tableGrid(table) {
  const rows = [];
  const pending = []; // rowspan carry-over: pending[col] = {text, left}
  const trs = [];
  const walk = (n) => {
    for (const c of kids(n)) {
      if (c.localName === 'tr') trs.push(c);
      else if (c.localName !== 'table') walk(c);
    }
  };
  walk(table);
  for (const tr of trs) {
    const row = [];
    let col = 0;
    const place = () => {
      while (pending[col] && pending[col].left > 0) {
        row[col] = pending[col].text;
        pending[col].left -= 1;
        col += 1;
      }
    };
    for (const cell of kids(tr).filter((c) => c.localName === 'td' || c.localName === 'th')) {
      place();
      const text = clean(textOf(cell));
      const span = Number(cell.getAttribute('colspan')) || 1;
      const down = Number(cell.getAttribute('rowspan')) || 1;
      for (let k = 0; k < span; k += 1) {
        row[col] = text;
        if (down > 1) pending[col] = { text, left: down - 1 };
        col += 1;
      }
    }
    place();
    rows.push(Array.from(row, (t) => t ?? ''));
  }
  return rows;
}

export function parseSpl(xml) {
  if (/<!ENTITY/i.test(xml)) throw new Error('label XML declares entities; refusing to parse');
  const doc = new DOMParser({ onError: () => {} }).parseFromString(xml, 'text/xml');
  const root = doc.documentElement;
  const first = (name) => root.getElementsByTagName(name)[0];
  const meta = {
    setId: first('setId')?.getAttribute('root') ?? null,
    version: Number(first('versionNumber')?.getAttribute('value')) || null,
    effectiveDate: (first('effectiveTime')?.getAttribute('value') ?? '').replace(/^(\d{4})(\d{2})(\d{2}).*/, '$1-$2-$3') || null,
    title: clean(textOf(first('title') ?? doc)).slice(0, 200),
  };

  const sentenceBlocks = []; // {section, text}
  const tables = []; // {section, grid}
  const visit = (node, section) => {
    for (const c of kids(node)) {
      const name = c.localName;
      if (name === 'section') {
        const code = child(c, 'code')?.getAttribute('code');
        visit(c, section ?? SCOPE[code] ?? null);
      } else if (!section) {
        visit(c, null);
      } else if (name === 'table') {
        tables.push({ section, grid: tableGrid(c) });
      } else if (name === 'paragraph' || (name === 'item' && !kids(c).some((k) => k.localName === 'paragraph' || k.localName === 'list'))) {
        sentenceBlocks.push({ section, text: clean(textOf(c)) });
      } else if (name !== 'title' && name !== 'code') {
        visit(c, section);
      }
    }
  };
  visit(root, null);

  const lines = [];
  const inventory = new Map();
  const addForms = (forms) => forms.forEach((f) => inventory.set(formKey(f), { kind: f.kind, dose: f.dose, device: f.device }));
  const addLine = (line) => lines.push({ id: `L${lines.length + 1}`, ...line });

  // `lead` is a heading paragraph ending in a colon ("HYRIMOZ ... Sensoready
  // Pen (40 mg/0.8 mL):") whose forms and strengths the lines under it inherit.
  const sentenceLines = (section, text, lead = null) => {
    // "Discard if not used within the 14-day period" names no temperature; it
    // refers back to the sentence before it that gave the same days.
    let before = null;
    for (const s of sentences(text)) {
      const sForms = findForms(s);
      addForms(sForms);
      if (WARMUP.test(s) && findDurations(s).length === 0) continue;
      const sCond = detectCondition(s);
      for (const p of pieces(s)) {
        const values = [...new Set(findDurations(p).map((d) => d.days))];
        if (values.length === 0 || !STORAGE.test(s) || !isStorageQuote(p)) continue;
        const pForms = findForms(p);
        const pStrengths = findStrengths(p);
        const sStrengths = findStrengths(s);
        let condition = fillCondition(detectCondition(p), sCond);
        if (!condition.temp && before?.condition.temp && values.every((v) => before.values.includes(v))) condition = { ...condition, temp: before.condition.temp };
        addLine({
          section,
          source: 'sentence',
          forms: (pForms.length ? pForms : sForms.length ? sForms : lead?.forms ?? []).map(({ kind, dose, device }) => ({ kind, dose, device })),
          strengths: pStrengths.length ? pStrengths : sStrengths.length ? sStrengths : lead?.strengths ?? [],
          formText: null,
          condition,
          values,
          quote: p,
        });
        before = lines[lines.length - 1];
      }
    }
  };

  const readTables = (list) => { for (const { section, grid } of list) {
    const header = [];
    let dataStarted = false;
    for (const row of grid) {
      const filled = row.filter(Boolean);
      const unique = [...new Set(filled)];
      if (unique.length <= 1) {
        // footnote or caption row spanning the table: read it as sentences
        if (unique[0]) sentenceLines(section, unique[0]);
        continue;
      }
      const rowForms = findForms(row[0]);
      const hasNumber = row.slice(1).some((c) => findDurations(c).length > 0);
      if (!dataStarted && rowForms.length === 0 && !hasNumber) {
        header.push(row);
        continue;
      }
      dataStarted = true;
      addForms(rowForms);
      for (let j = 1; j < row.length; j += 1) {
        const cell = row[j];
        if (j > 1 && cell === row[j - 1] && header.every((h) => h[j] === h[j - 1])) continue; // colspan copy
        if (findDurations(cell).length === 0) continue;
        const columnText = header.map((h) => h[j] ?? '').filter(Boolean).join(' ');
        if (!STORAGE.test(`${columnText} ${cell}`)) continue;
        const columnCond = detectCondition(columnText);
        // A cell may hold its number plus notes with numbers of their own
        // ("28 days. In a pump, change every 48 hours."): one line per piece.
        // Cell notes are often glued to the number ("28 daysThe in-use time ..."): add the missing space.
        const cellText = cell.replace(/(\d\s*(?:days?|weeks?|months?|hours?))(?=[A-Z][a-z])/g, '$1 ');
        for (const p of sentences(cellText).flatMap(pieces)) {
          const values = [...new Set(findDurations(p).map((d) => d.days))];
          if (values.length === 0) continue;
          const pForms = findForms(p);
          addLine({
            section,
            source: 'table',
            forms: (pForms.length ? pForms : rowForms).map(({ kind, dose, device }) => ({ kind, dose, device })),
            strengths: findStrengths(p).length ? findStrengths(p) : findStrengths(row[0]),
            formText: row[0],
            condition: fillCondition(detectCondition(p), columnCond),
            values,
            quote: [row[0], columnText, p].filter(Boolean).join(' | '),
          });
        }
      }
    }
  } };

  const prescriber = (b) => b.section !== 'PPI';
  // A lead-in holds until the next lead-in or the end of its section.
  const readBlocks = (blocks) => {
    let lead = null;
    let section;
    for (const b of blocks) {
      if (b.section !== section) { lead = null; section = b.section; }
      if (/:\s*$/.test(b.text) && findDurations(b.text).length === 0) {
        const forms = findForms(b.text), strengths = findStrengths(b.text);
        lead = forms.length || strengths.length ? { forms, strengths } : null;
      }
      sentenceLines(b.section, b.text, lead);
    }
  };
  readBlocks(sentenceBlocks.filter(prescriber));
  readTables(tables.filter(prescriber));
  if (lines.length === 0) {
    readBlocks(sentenceBlocks.filter((b) => !prescriber(b)));
    readTables(tables.filter((t) => !prescriber(t)));
  }

  // Text that names the product's mixes and strengths ("MIX75/25", "U-100"):
  // the full title plus the How Supplied section.
  const nameText = [clean(textOf(first('title') ?? doc)), ...sentenceBlocks.filter((b) => b.section === 'S16').map((b) => b.text), ...tables.filter((t) => t.section === 'S16').flatMap((t) => t.grid.map((r) => r[0]))].join(' ');
  // "equilibrate to ambient temperature [15°C to 30°C]": a label that defines
  // the word gives the limit for lines that only say "ambient temperature".
  const ambientText = sentenceBlocks.flatMap((b) => b.text.split(/(?<=[.;])\s+/)).find((s) => /ambient temperature\s*[[(]\s*\d/i.test(s));
  // "Each vial is for one-time use only." is the label's answer to "how long once opened?".
  const all = sentenceBlocks.flatMap((b) => sentences(b.text).map((text) => ({ section: b.section, text })));
  const singleUse = all.filter((s) => s.section !== 'PPI').find((s) => ONE_USE.test(s.text))?.text;
  // Storage sentences of the patient leaflet: never a verdict, but quoted when the
  // storage section has dropped a form the leaflet still lists (Humulin R U-500 vial).
  const leaflet = lines.some((l) => l.section !== 'PPI')
    ? all.filter((s) => s.section === 'PPI' && STORAGE.test(s.text) && findDurations(s.text).length)
      .map((s) => ({ quote: s.text.slice(0, 300), values: [...new Set(findDurations(s.text).map((d) => d.days))], kinds: [...new Set(findForms(s.text).map((f) => f.kind))] })).slice(0, 12)
    : [];
  return { ...meta, nameText, lines, inventory: [...inventory.values()], ...(ambientText ? { ambientText: ambientText.slice(0, 400) } : {}), ...(singleUse ? { singleUse: singleUse.slice(0, 300) } : {}), ...(leaflet.length ? { leaflet } : {}) };
}

// "KESIMPTA Prefilled Syringe: carton of one ... If necessary, KESIMPTA may be stored for up
// to 7 days at room temperature": the last lead-in of a list of packs held for the sentence
// after the list, so the pen looked as if the label gave it no number (Kesimpta, Plegridy,
// Rebif; blind judge 16). A sentence about the brand itself, where no line covers another
// form the label lists, is about every form.
const BRAND_STORED = /\b[A-Z]{4,}\b(?:\s+\w+)?\s+(?:may|can|should|must)\s+(?:\w+\s+)?be\s+(?:stored|kept)\b/;
/**
 * A storage table's row with no form of its own repeats a sentence beside it:
 * "Until expiration date | Room Temperature | 28 days" under Ozempic's syringe
 * table says what "the syringe can be kept ... up to 28 days" says. Read without
 * the form, it gave the pen the syringe's 28 days (own pages, 2026-12-17).
 */
export function formsFromSentence(label) {
  const said = label.lines.filter((l) => l.source === 'sentence');
  let changed = false;
  const lines = label.lines.map((l) => {
    // "Discard if not administered within 8 hours" beside "not used within 8 hours of reconstitution": the mixed dose's time (Nucala).
    if (!l.condition.use && !l.condition.temp && Math.max(...l.values) < 1 && label.lines.some((x) => x.condition.use === 'reconstituted' && x.values.join() === l.values.join())) { changed = true; return { ...l, condition: { ...l.condition, use: 'reconstituted' } }; }
    if (l.source !== 'table' || l.forms.length || !/expiration date/i.test(l.formText ?? '')) return l;
    const same = said.filter((x) => x.values.join() === l.values.join() && x.forms.length && (x.condition.temp === l.condition.temp || x.condition.temp === 'any') && (x.condition.use ?? null) === (l.condition.use ?? null));
    if (!same.length || new Set(same.flatMap((x) => x.forms.map((f) => f.kind))).size !== 1) return l;
    changed = true;
    return { ...l, forms: same[0].forms };
  });
  return changed ? { ...label, lines } : label;
}

export function unlendForms(label) {
  const lines = label?.lines ?? [];
  const plain = (l) => l.source === 'sentence' && l.forms.length > 0 && !findForms(l.quote).length && BRAND_STORED.test(l.quote);
  if (!lines.some(plain)) return label;
  const warm = lines.filter((l) => ['rt', 'any'].includes(l.condition?.temp) && !['reconstituted', 'shipping'].includes(l.condition?.use));
  const left = (label.inventory ?? []).some((f) => ['pen', 'syringe', 'vial', 'cartridge'].includes(f.kind) && !warm.some((l) => !l.forms.length || l.forms.some((g) => g.kind === f.kind)));
  return left ? { ...label, lines: lines.map((l) => (plain(l) ? { ...l, forms: [] } : l)) } : label;
}
