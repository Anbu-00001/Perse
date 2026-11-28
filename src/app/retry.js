// When DailyMed cannot be read, the page is checked again: three times, 15
// minutes apart, then once a day by the label watch for a week. Without this a
// label that failed on its first read was never tried again, because the
// watch only revisits labels Perse already holds.

export const RETRY_DELAY_S = 900; // the most a Forge queue push can wait
export const QUICK_RETRIES = 3;
export const DAILY_FOR_MS = 7 * 24 * 3600 * 1000;
export const RETRY_NOTE = 'Perse will check again in 15 minutes, and then once a day for a week.';

// A label that could not be read, older versions that could not be read for its
// dating, or a check made against Perse's saved copy while DailyMed was down.
export const unreadable = (record) => (record?.findings ?? []).filter((f) => f.code === 'LABEL_UNAVAILABLE' || f.versionsFailed > 0 || f.labelStale);

/**
 * After a check: queue the next try, or clear the retry note once every label was read.
 * @returns {Promise<'quick'|'daily'|'cleared'|null>}
 */
export async function afterCheckRetry({ record, attempt = 0, store, enqueue, now = Date.now }) {
  const key = `retry:${record.pageId}`;
  const missing = unreadable(record);
  const held = await store.get(key);
  if (!missing.length) {
    if (held) { await store.delete(key); return 'cleared'; }
    return null;
  }
  await store.set(key, { pageId: record.pageId, since: held?.since ?? now(), tries: (held?.tries ?? 0) + 1, raws: missing.map((f) => f.raw).slice(0, 10) });
  if (attempt < QUICK_RETRIES) {
    await enqueue({ kind: 'check-page', pageId: record.pageId, reason: 'label could not be read', attempt: attempt + 1 }, { delayInSeconds: RETRY_DELAY_S });
    return 'quick';
  }
  return 'daily';
}

/** Called by the daily watch: re-check each page still waiting, for a week, then give up. */
export async function dailyRetries({ store, listKeys, enqueue, now = Date.now }) {
  const out = { queued: 0, gaveUp: [] };
  for (const { key, value } of await listKeys('retry:')) {
    if (now() - (value?.since ?? 0) > DAILY_FOR_MS) {
      await store.delete(key);
      out.gaveUp.push(value?.pageId ?? key.slice(6));
      continue;
    }
    await enqueue({ kind: 'check-page', pageId: value.pageId, reason: 'label could not be read (daily try)', attempt: QUICK_RETRIES });
    out.queued += 1;
  }
  return out;
}
