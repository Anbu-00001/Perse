// Kept out of summary.js so the checker's fingerprint does not move with it.
/**
 * Whether the byline should ask again: no record yet, an older checker's record
 * being re-checked, or a number a person just changed whose re-check has not
 * replaced the record (first-use walk 2026-12-12: the card waited 8 s and more).
 */
export const shouldPoll = (data) => Boolean(data && !data.error && (!data.record || data.rechecking || (data.record.findings ?? []).some((f) => f.fixed)));
