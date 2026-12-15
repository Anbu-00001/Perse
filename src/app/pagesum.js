// Slim copies of the page records, for the views that read every page at once
// (overview, Label changes, space answers). Forge bills storage reads by size:
// on the test site the full list was about 800 KB a read (2026-12-15 mail: 75%
// of the month's free reads used). A page's own views still read its full record.

export const SUM = 'pagesum:';
// Set once every page record has its summary; not under SUM, so lists skip it.
export const SUM_READY = 'pagesum-ready';
// Summaries written at once while the first list fills them in.
const FILL_BATCH = 10;

/** The record without the label sentences, version strip, section heading and page-only parts. */
export function summaryOf(rec) {
  if (!rec || typeof rec !== 'object') return rec;
  const { unread, hidden, fixes, ...rest } = rec;
  return { ...rest, summary: true, findings: (rec.findings ?? []).map(slimFinding) };
}

// Where the stale-copy note starts in a message (rows.js staleNote).
const STALE_NOTE = 'DailyMed could not be read';
// Verdicts whose one-line headline does not use the message (summary.js headlineOf).
const NO_MESSAGE = new Set(['current', 'stale', 'beyond_label', 'right_for_another_line', 'right_for_another_condition', 'not_in_label', 'warmer_than_label', 'dismissed']);

function slimFinding(f) {
  const { quotes, strip, otherLine, heading, productFrom, labelDate, versionsRead, labelsUsed, named, statedBeyond, labelVerdict, ...g } = f;
  if (NO_MESSAGE.has(f.verdict)) {
    // The headline does not use it; the stale-copy note uses only its last part (rows.js staleNote).
    const i = String(f.message ?? '').indexOf(STALE_NOTE);
    if (f.labelStale && i >= 0) g.message = f.message.slice(i); else delete g.message;
  }
  if (f.label) g.label = { version: f.label.version };
  if (f.cited) g.cited = { said: f.cited.said, fits: f.cited.fits };
  if (f.since) {
    const { lastRight: r, firstWrong: w } = f.since;
    g.since = {
      lastRight: r ? { version: r.version, date: r.date } : r,
      firstWrong: w ? { version: w.version, date: w.date, days: w.days ?? null } : w,
      unreadAfter: f.since.unreadAfter,
    };
  }
  return g;
}

/**
 * A store whose `list('page:')` returns the summaries (keys still `page:<id>`).
 * Every page write or delete keeps the summary in step. The first list after
 * this was added reads the full records once and writes their summaries.
 * `base` has get, set, delete and list(prefix).
 */
export function withSummaries(base) {
  const id = (k) => String(k).slice('page:'.length);
  const isPage = (k) => String(k).startsWith('page:');
  return {
    ...base,
    async set(k, v) {
      await base.set(k, v);
      if (isPage(k)) await base.set(`${SUM}${id(k)}`, summaryOf(v));
    },
    async delete(k) {
      await base.delete(k);
      if (isPage(k)) await base.delete(`${SUM}${id(k)}`);
    },
    async list(prefix) {
      if (prefix !== 'page:') return base.list(prefix);
      if (await base.get(SUM_READY)) {
        const sums = await base.list(SUM);
        const out = sums.map((r) => ({ key: `page:${r.key.slice(SUM.length)}`, value: r.value }));
        if (sums.truncated) out.truncated = true;
        return out;
      }
      const full = await base.list('page:');
      for (let i = 0; i < full.length; i += FILL_BATCH) {
        await Promise.all(full.slice(i, i + FILL_BATCH).map((r) => base.set(`${SUM}${id(r.key)}`, summaryOf(r.value))));
      }
      await base.set(SUM_READY, { at: new Date().toISOString(), pages: full.length });
      return full;
    },
  };
}
