// "Still current": a page is re-checked only when one of its labels gets a new
// version, so its own check date can be weeks old while the daily watch keeps
// confirming nothing changed. This says so, from the watch's last run.

const day = (iso) => String(iso).slice(0, 10);

/**
 * @param {{checkedAt?:string, findings?:Array<{labelsUsed?:Array<{setId:string, version:number}>}>}|null} record
 * @param {{at:string, changed?:Array<{setId:string}>, errors?:Array<{setId:string|null}>}|null} watch
 * @returns {{state:'current', at:string, versions:number[]}|{state:'unreached', at:string, count:number}|null}
 */
export function freshness(record, watch) {
  if (!record || !watch?.at || !record.checkedAt) return null;
  if (Date.parse(watch.at) <= Date.parse(record.checkedAt)) return null;
  const used = new Map();
  for (const f of record.findings ?? []) for (const u of f.labelsUsed ?? []) used.set(u.setId, u.version);
  if (!used.size) return null;
  // A changed label means the page is queued for a new check; that check speaks.
  if ((watch.changed ?? []).some((c) => used.has(c.setId))) return null;
  const failed = (watch.errors ?? []).filter((e) => e.setId && used.has(e.setId)).length;
  if (failed) return { state: 'unreached', at: watch.at, count: failed };
  return { state: 'current', at: watch.at, versions: [...new Set(used.values())] };
}

/** The byline sentence for a freshness result, or null. */
export function freshLine(fr) {
  if (!fr) return null;
  if (fr.state === 'unreached') {
    return `The daily label check on ${day(fr.at)} could not reach DailyMed for ${fr.count} of this page's labels. Nothing here was marked wrong because of that; the verdicts stand from the last check.`;
  }
  const one = fr.versions.length === 1 ? ` (still version ${fr.versions[0]})` : '';
  return `Labels unchanged as of ${day(fr.at)}: the daily check found no newer FDA label version${one}.`;
}
