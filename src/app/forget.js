// A page that no longer exists (trashed, archived or deleted): drop what Perse
// stored about it, so the site views stop reading it. Forge bills storage
// reads by size, and the overview reads every stored page record. A page that
// comes back is checked again when it is next opened or edited.

const PER_PAGE = ['page', 'reopen', 'comment', 'progress', 'recheck'];

export async function forgetPage(pageId, store, record = undefined) {
  const id = String(pageId);
  const rec = record === undefined ? await store.get(`page:${id}`) : record;
  for (const setId of rec?.products ?? []) await store.delete(`use:${setId}:${id}`);
  for (const k of PER_PAGE) await store.delete(`${k}:${id}`);
  return { forgot: Boolean(rec), uses: rec?.products?.length ?? 0 };
}

// One request names at most this many pages.
export const PRUNE_MAX = 250;

/**
 * Of the stored pages the viewer cannot open, the ones that do not exist for
 * the app either are forgotten. `listCurrent(ids)` asks Confluence as the app
 * and returns the ids that are current pages. A failed or empty answer for
 * many pages forgets nothing: a wrong answer must not drop real pages.
 */
export async function pruneGone(records, canSee, { store, listCurrent, log = () => {} }) {
  const hidden = records.filter((p) => !canSee.has(String(p.pageId))).slice(0, PRUNE_MAX);
  if (!hidden.length) return 0;
  let alive;
  try { alive = new Set((await listCurrent(hidden.map((p) => String(p.pageId)))).map(String)); } catch (e) { log(`prune: ${String(e.message).slice(0, 80)}`); return 0; }
  if (!alive.size && hidden.length > 20) { log(`prune: no page of ${hidden.length} found; nothing forgotten`); return 0; }
  let n = 0;
  for (const p of hidden) if (!alive.has(String(p.pageId))) { await forgetPage(p.pageId, store, p); n += 1; }
  if (n) log(`prune: forgot ${n} pages that no longer exist`);
  return n;
}
