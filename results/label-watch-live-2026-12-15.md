# The daily label watch on real new label versions (2026-12-15)

On Dec 14, 2026 DailyMed published new versions of five labels that pages on our test site use. The next day Perse's daily watch, a scheduled Forge trigger, found them and checked those pages again. Nobody opened, edited or asked about a page. This is not the Replay button, which repeats a past change.

| Label | Version before | New version (DailyMed date) | Pages that use it |
|---|---|---|---|
| YESINTEK | 10 (Jul 13, 2026) | 13 (Dec 14, 2026) | 1 |
| ZEPBOUND | 42 (Nov 23, 2026) | 43 (Dec 14, 2026) | 3 |
| ACTHAR GEL | 32 (Oct 16, 2026) | 33 (Dec 14, 2026) | 1 |
| CUVITRU | 19 (Dec 05, 2025) | 20 (Dec 14, 2026) | 1 |
| MOUNJARO | 41 (Nov 23, 2026) | 42 (Dec 14, 2026) | 2 |

The versions and dates are from DailyMed's version lists (`/spls/<set id>/history.json`), read again on 2026-12-16.

**What the log shows** (Forge production log, UTC):
- 17:02:03: the watch starts. It reads the version lists of the 165 labels this site holds.
- 17:02:15 to 17:02:35: five pages are checked again, out of about 650 checked pages on the site. Each check names its reason, for example "the CUVITRU label changed (version 19 to 20)".
- Result: no number changed its verdict to wrong. 160 numbers on the five pages were still Right, and 3 still waited for a person (Needs Manual Verification). The new versions did not change the storage numbers these pages repeat.

**Limits:**
- The pages are our own test pages, so this shows that the watch works, not how often it helps. Most new label versions change something other than storage ([counts](label-churn-2026-12-12.md)).
- Three of the five pages use two of the changed labels and were checked once for each. Since version 2.121.0, the same evening, a page is checked once and the check names every label that changed.
- The run logged one error, for one of the 165 labels; the log line does not say which. The watch tries every label again the next day.
