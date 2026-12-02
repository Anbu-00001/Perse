// A page's own citation of a label, with its date (blind judge round 1, P4):
//   Enbrel (etanercept) [Prescribing Information]. Thousand Oaks, CA: Immunex Corporation; 2021.
//   Prolia Prescribing Information, revised 07/2022.
//   Humira package insert (March 2023).
// The period is the year, or the month when one is given. Perse uses it only
// to say whether the page was right for the label it cites.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const YEAR = '((?:19|20)\\d\\d)';
const MONTH = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';
const DOC = '(?:\\[\\s*(?:full )?(?:prescribing information|package insert|PI)\\s*\\]|(?:full )?prescribing information|package insert)';

const FORMS = [
  // "[Prescribing Information]. Thousand Oaks, CA: Immunex Corporation; 2021" (AMA style)
  new RegExp(`\\[\\s*(?:full )?(?:prescribing information|package insert|PI)\\s*\\][^\\[\\]]{0,120}?;\\s*(?:${MONTH}\\s+)?${YEAR}\\b`, 'i'),
  // "Prescribing Information, revised 07/2022" or "... Revised: July 2022"
  new RegExp(`${DOC}[^\\[\\]]{0,40}?\\brevised:?\\s*(?:(\\d{1,2})\\/${YEAR}|${MONTH}\\s+${YEAR}|${YEAR})`, 'i'),
  // "package insert (March 2023)", "Prescribing Information, 2021"
  new RegExp(`${DOC}\\s*[,(]\\s*(?:dated\\s+)?(?:${MONTH}\\s+)?${YEAR}\\)?`, 'i'),
];

const monthIndex = (m) => (m ? MONTHS.indexOf(m.slice(0, 3).toLowerCase()) : -1);

function period(year, month) {
  const y = Number(year);
  if (month >= 0 && month < 12) {
    return { from: Date.UTC(y, month, 1), to: Date.UTC(y, month + 1, 1) - 1, said: `${MONTH_NAMES[month]} ${y}` };
  }
  return { from: Date.UTC(y, 0, 1), to: Date.UTC(y + 1, 0, 1) - 1, said: String(y) };
}

/**
 * The first label citation in a piece of text, or null.
 * @returns {{raw:string, from:number, to:number, said:string}|null}
 */
export function findCitation(text) {
  const t = String(text ?? '');
  const [ama, revised, plain] = FORMS.map((re) => t.match(re));
  if (ama) return { raw: ama[0], ...period(ama[2], monthIndex(ama[1])) };
  if (revised) {
    const [, mm, y1, mon, y2, y3] = revised;
    const p = mm ? period(y1, Number(mm) - 1) : mon ? period(y2, monthIndex(mon)) : period(y3, -1);
    return { raw: revised[0], ...p };
  }
  if (plain) return { raw: plain[0], ...period(plain[2], monthIndex(plain[1])) };
  return null;
}
