// Diagnosis from the page's own citation (blind judge round 1, P4). A page that
// cites "Enbrel [Prescribing Information] ... 2021" and says 14 days was right
// for the label it cites; the label changed after. Perse reads the versions in
// force during the cited period and says which of them gave the page's number.
import { resolveClaim, STATUS } from '../resolver/resolve.js';
import { showDays } from '../resolver/durations.js';

const daysOf = (claim, result) => {
  if (result.status === STATUS.CURRENT) return claim.days;
  const m = result.forms?.find((f) => f.status === STATUS.MISMATCH && typeof f.value === 'number');
  return m ? m.value : null;
};

/**
 * What the label the page cites said about the number, or null when the page
 * cites none for this product or Perse cannot see the whole cited period.
 * @returns {Promise<{said:string, raw:string, fits:'all'|'some'|'none', versions:{version:number, date:string, right:boolean, days:number|null}[]}|null>}
 */
export async function citedLabel(claim, setId, labels) {
  if (!claim.cited || !labels.inForce) return null;
  let got;
  try { got = await labels.inForce(setId, claim.cited.from, claim.cited.to); } catch { return null; }
  if (!got?.known || !got.versions.length) return null;
  const versions = got.versions.map((v) => {
    const r = resolveClaim(claim, v.label);
    return { version: v.version, date: v.date, right: r.status === STATUS.CURRENT, days: daysOf(claim, r) };
  });
  // A version the resolver could not settle (no line for this form) says nothing either way.
  if (versions.some((v) => !v.right && v.days == null)) return null;
  const fits = versions.every((v) => v.right) ? 'all' : versions.some((v) => v.right) ? 'some' : 'none';
  return { said: claim.cited.said, raw: claim.cited.raw, fits, versions };
}

const vlist = (vs) => (vs.length === 1 ? `version ${vs[0].version}` : `versions ${vs.map((v) => v.version).join(', ')}`);

/**
 * One sentence for the finding's message. `since` is the finding's own dating:
 * when a version after the cited period gave the page's number again (Enbrel
 * went 14 -> 30 in Dec 2021, back to 14 in May 2022, then 30), say so, or the
 * two sentences read as a contradiction.
 */
export function citedSentence(raw, cited, since = null) {
  if (!cited) return '';
  const vs = cited.versions;
  if (cited.fits === 'all') return `Right for the ${cited.said} label the page cites (${vlist(vs)}).`;
  if (cited.fits === 'none') {
    const gave = [...new Set(vs.map((v) => v.days))];
    return `The page cites the ${cited.said} label, but that label did not give ${raw} either (it gave ${gave.map(showDays).join(' or ')}).`;
  }
  // "The 2022 labels the page cites gave 14 days until version 199 (Jul 4, 2022), then 30 days."
  const runs = [];
  for (const v of vs) {
    if (runs.length && runs.at(-1).days === v.days) continue;
    runs.push(v);
  }
  const story = showDays(runs[0].days) + runs.slice(1).map((r) => ` until version ${r.version} (${r.date}), then ${showDays(r.days)}`).join('');
  const last = vs.at(-1);
  const back = !last.right && since?.lastRight && since.lastRight.version > last.version ? ` Version ${since.lastRight.version} (${since.lastRight.date}) went back to ${raw}.` : '';
  return `The ${cited.said} labels the page cites gave ${story}.${back}`;
}
