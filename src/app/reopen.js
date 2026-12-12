// A page reopened by the daily label watch says so: in its byline, and in a
// dated list on the Perse page. Without this the watch left almost no trace
// (post-mortem judge, 2026-12-12).

import { REPLAY, isReplay } from './replay.js';

const day = (iso) => String(iso ?? '').slice(0, 10);

/** True for the reason the label watch gives (watch.js). */
export const isLabelReason = (reason) => /label changed \(version /.test(String(reason ?? ''));

/** What to keep about a check the label watch caused, or null for any other check. */
export function reopenEntry(reason, record, result) {
  if (!isLabelReason(reason) || !record?.checkedAt) return null;
  return { at: record.checkedAt, reason: String(reason), result: String(result ?? '') };
}

/** The byline sentence, only while the stored record is the one that check made. */
export function reopenLine(entry, record) {
  if (!entry || !record?.checkedAt || entry.at !== record.checkedAt) return null;
  if (isReplay(entry.reason)) return `Replay on ${day(entry.at)}: a person clicked Replay, and Perse checked this page again the way its daily label watch does, because ${entry.reason.slice(REPLAY.length + 2)}. The label change is real; its timing here is a replay.`;
  return `Checked again on ${day(entry.at)} without anyone opening or editing it, because ${entry.reason}.`;
}

/**
 * The dated list of label changes the watch acted on, newest first, with the
 * pages it reopened that this person can open.
 * @param {Array<{key:string, value:any}>} logs  the stored watchrun:<time> runs (only runs that acted)
 * @param {Map<string, object>} pages  page records by page id
 * @param {Set<string>} canSee  page ids this person can open
 * @param {Map<string, object>} reopens  reopen entries by page id
 */
export function reopenHistory(logs, pages, canSee, reopens, limit = 30) {
  const out = [];
  const runs = logs.map((l) => l.value).filter((v) => v?.at && (v.changed ?? []).length).sort((a, b) => b.at.localeCompare(a.at));
  for (const run of runs) {
    for (const c of run.changed) {
      const ids = (c.pageIds ?? []).map(String);
      const shown = ids.filter((id) => canSee.has(id) && pages.has(id)).map((id) => {
        const r = reopens.get(id);
        const fromThis = r && r.at >= run.at && r.reason.endsWith(`to ${c.to})`);
        return { pageId: id, title: pages.get(id).title ?? null, result: fromThis ? r.result : null };
      });
      out.push({ day: day(run.at), title: c.title, from: c.from, to: c.to, pages: c.pages ?? ids.length, shown, hidden: ids.length - shown.length, ...(run.replay ? { replay: true } : {}) });
      if (out.length >= limit) return out;
    }
  }
  return out;
}
