# The 17 chart numbers, sealed

The README counts 17 wrong storage numbers in public US charts but does not name the charts yet. Each publisher was sent a note on 2026-11-27 and has time to correct its chart first.

The list (row, chart, product, the chart's words, and the reports that give each chart's address and the date it was seen) was sealed on 2026-11-28. Its SHA-256 is:

`2c5f923c5c06824e94f35e3b664e1ede0790e7acbd68fb735ce3a726df109ebf`

On 2026-12-12, after the charts are checked again on Dec 4 and Dec 11, the list is published here unchanged. Anyone can then check it against this hash. The same file will say which charts were corrected after the note.

## Published 2026-12-12

The list and the two reports are in [sealed-2026-11-28/](sealed-2026-11-28/), unchanged. Check: `sha256sum results/sealed-2026-11-28/*` gives `2c5f923c…9ebf` for the list, `f58c24fb…6322` for S1-REPORT.md and `2baac6eb…139a` for H1-REPORT.md as published that day (commit `e44d018`). On 2026-12-19 we took one link out of H1-REPORT.md at the chart author's request, and changed nothing else, so the file now gives `b5126c81…e5a7`. Which charts were corrected after the note, and how old each wrong number is: [stale-age-2026-12-12.md](stale-age-2026-12-12.md). None was corrected by 2026-12-11.
