// The daily label watch: for every label a page depends on, ask DailyMed for
// its newest listed version. When a label has a new version, re-check only
// the pages that use that label (the narrow reopen).

/**
 * @param {{store:object, labels:ReturnType<import('./labels.js').labelService>, listKeys:(prefix:string)=>Promise<{key:string,value:any}[]>, enqueue:(body:object)=>Promise<void>, fetchHistory:(setId:string)=>Promise<{version:number,publishedDate:string}[]>, now?:()=>number}} deps
 */
export async function runWatch({ store, labels, listKeys, enqueue, fetchHistory, now = () => Date.now() }) {
  const labelsHeld = await listKeys('label:');
  const changed = [];
  const errors = [];
  for (const { key, value } of labelsHeld) {
    const setId = key.slice('label:'.length);
    try {
      const listed = await fetchHistory(setId);
      const newest = listed.reduce((a, b) => (b.version > a.version ? b : a), { version: -1 });
      const heldVersion = value?.label?.version ?? -1;
      if (newest.version > heldVersion) {
        await store.set(`hist:${setId}`, { checkedAt: now(), versions: listed });
        const fresh = await labels.current(setId, { refresh: true });
        const pages = (await listKeys(`use:${setId}:`)).map((u) => u.value.pageId);
        for (const pageId of pages) await enqueue({ kind: 'check-page', pageId, reason: `label ${setId} v${heldVersion} -> v${fresh.label.version}` });
        changed.push({ setId, title: fresh.label.title?.slice(0, 80), from: heldVersion, to: fresh.label.version, pages: pages.length });
      }
    } catch (e) {
      errors.push({ setId, error: String(e.message).slice(0, 200) });
    }
  }
  const log = { at: new Date(now()).toISOString(), labelsChecked: labelsHeld.length, changed, errors };
  await store.set(`watch:${log.at.slice(0, 10)}`, log);
  await store.set('watch:last', log);
  return log;
}
