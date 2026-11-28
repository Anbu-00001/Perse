// DailyMed access. `fetchImpl` is injected so the same code runs in Forge
// (api.fetch) and in tests (a fake).
//
// - The current version of a label: /services/v2/spls/{setid}.xml
// - The version list: /services/v2/spls/{setid}/history.json. It lists only some
//   version numbers and can lag the current version.
// - An older version: getFile.cfm?type=zip&setid=&version=. DailyMed keeps only
//   some versions; a missing one is reported as null, never guessed.

import { unzipSync, strFromU8 } from 'fflate';

const BASE = 'https://dailymed.nlm.nih.gov/dailymed';
const MAX_ZIP_BYTES = 60_000_000;

// DailyMed now and then drops a connection or answers 5xx during a burst of
// requests (seen 2026-11-27; the same URL worked a second later), so each
// request is tried twice. `net.waitMs` is the pause between the two.
export const net = { waitMs: 1000, tries: 2 };
const pause = () => new Promise((r) => { setTimeout(r, net.waitMs); });

async function get(fetchImpl, url) {
  for (let i = 1; ; i += 1) {
    try {
      const res = await fetchImpl(url, { headers: { Accept: '*/*' } });
      if (res.status >= 500 && i < net.tries) { await pause(); continue; }
      return res;
    } catch (e) {
      if (i >= net.tries) throw e;
      await pause();
    }
  }
}

export async function currentLabelXml(fetchImpl, setId) {
  const res = await get(fetchImpl, `${BASE}/services/v2/spls/${encodeURIComponent(setId)}.xml`);
  if (!res.ok) throw new Error(`DailyMed returned ${res.status} for the current label of ${setId}`);
  const xml = await res.text();
  // A busy server can answer 200 with an error page: never store that as the label.
  if (!/<document[\s>]/.test(xml) || !xml.toLowerCase().includes(String(setId).toLowerCase())) {
    throw new Error(`DailyMed did not return the label document for ${setId}`);
  }
  return xml;
}

/** @returns {Promise<{version:number, publishedDate:string}[]>} newest first, as DailyMed lists them */
export async function versionHistory(fetchImpl, setId) {
  const out = [];
  for (let page = 1; page <= 20; page += 1) {
    const res = await get(fetchImpl, `${BASE}/services/v2/spls/${encodeURIComponent(setId)}/history.json?pagesize=100&page=${page}`);
    if (!res.ok) throw new Error(`DailyMed returned ${res.status} for the history of ${setId}`);
    const body = await res.json();
    // Shape: { data: { spl: {...}, history: [{ spl_version, published_date }] }, metadata: { total_pages } }
    for (const d of body.data?.history ?? []) out.push({ version: Number(d.spl_version), publishedDate: d.published_date });
    if (!body.metadata || Number(body.metadata.total_pages) <= page) break;
  }
  return out;
}

/** The label XML inside DailyMed's zip for one version, or null when that version is not archived. */
export async function archivedVersionXml(fetchImpl, setId, version) {
  const res = await get(fetchImpl, `${BASE}/getFile.cfm?type=zip&setid=${encodeURIComponent(setId)}&version=${Number(version)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`DailyMed returned ${res.status} for ${setId} version ${version}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_ZIP_BYTES) throw new Error('label zip too large');
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return null; // not a zip: DailyMed answers some missing versions with a page
  const files = unzipSync(bytes, { filter: (f) => /\.xml$/i.test(f.name) && !f.name.includes('/') });
  const [largest] = Object.entries(files).sort((a, b) => b[1].length - a[1].length);
  return largest ? strFromU8(largest[1]) : null;
}

/** Labels whose drug name matches, the most-revised first (usually the maker's own label, not a repackager's). */
export async function searchLabels(fetchImpl, name) {
  const res = await get(fetchImpl, `${BASE}/services/v2/spls.json?drug_name=${encodeURIComponent(name)}&pagesize=50`);
  if (!res.ok) throw new Error(`DailyMed search returned ${res.status}`);
  const j = await res.json();
  return (j.data ?? [])
    .map((d) => ({ setId: d.setid, title: d.title, version: Number(d.spl_version), published: d.published_date }))
    .sort((a, b) => b.version - a.version)
    .slice(0, 8);
}
