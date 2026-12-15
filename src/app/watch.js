import { labelName } from './labelname.js';
// The daily label watch: for every label a page depends on, ask DailyMed for
// its newest listed version. When a label has a new version, re-check only
// the pages that use that label (the narrow reopen).

/**
 * @param {{store:object, labels:ReturnType<import('./labels.js').labelService>, listKeys:(prefix:string)=>Promise<{key:string,value:any}[]>, enqueue:(body:object)=>Promise<void>, fetchHistory:(setId:string)=>Promise<{version:number,publishedDate:string}[]>, now?:()=>number}} deps
 */
export async function runWatch({ store, labels, listKeys, enqueue, fetchHistory, retry = null, now = () => Date.now() }) {
  const labelsHeld = await listKeys('label:');
  const changed = [];
  const errors = [];
  // One page can use several labels that changed on the same day; check it once.
  const reopen = new Map();
  for (const { key, value } of labelsHeld) {
    const setId = key.slice('label:'.length);
    try {
      const listed = await fetchHistory(setId);
      const newest = listed.reduce((a, b) => (b.version > a.version ? b : a), { version: -1 });
      const heldVersion = value?.label?.version ?? -1;
      let label = value?.label;
      if (newest.version > heldVersion) {
        await store.set(`hist:${setId}`, { checkedAt: now(), versions: listed });
        label = (await labels.current(setId, { refresh: true })).label;
      }
      // Reopen every page checked against an older version than the newest,
      // whoever refreshed the stored label first.
      const behind = (await listKeys(`use:${setId}:`)).filter((u) => (u.value.labelVersion ?? -1) < label.version);
      for (const u of behind) {
        const why = `the ${labelName(label.title)} label changed (version ${u.value.labelVersion ?? '?'} to ${label.version})`;
        const id = String(u.value.pageId);
        reopen.set(id, { pageId: u.value.pageId, reasons: [...(reopen.get(id)?.reasons ?? []), why] });
      }
      if (behind.length || newest.version > heldVersion) {
        changed.push({ setId, title: labelName(label.title), from: Math.min(heldVersion, ...behind.map((u) => u.value.labelVersion ?? -1)), to: label.version, pages: behind.length, pageIds: behind.map((u) => String(u.value.pageId)) });
      }
    } catch (e) {
      errors.push({ setId, error: String(e.message).slice(0, 200) });
    }
  }
  for (const { pageId, reasons } of reopen.values()) await enqueue({ kind: 'check-page', pageId, reason: reasons.join('; ') });
  // Pages whose label could not be read at all hold no label to watch; try them again here.
  let retries = null;
  try { retries = retry ? await retry() : null; } catch (e) { errors.push({ setId: null, error: `retries: ${String(e.message).slice(0, 180)}` }); }
  const log = { at: new Date(now()).toISOString(), labelsChecked: labelsHeld.length, changed, errors, ...(retries ? { retries } : {}) };
  await store.set(`watch:${log.at.slice(0, 10)}`, log);
  await store.set('watch:last', log);
  // A run that acted is kept under its own time: a second run the same day
  // (Check labels for changes now) would otherwise overwrite the day's changes.
  if (changed.length) await store.set(`watchrun:${log.at}`, log);
  return log;
}
