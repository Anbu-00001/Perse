# One page, the same number twice: fixed from the popup and from Rovo (live, 2026-12-16)

Production 2.124.0 on our test site. Two new pages, each with this one paragraph:

> Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days. Discard the vial 30 days after it was taken out of the refrigerator.

A browser agent clicked and confirmed on our instructions. The FDA label (version 11, Oct 26, 2026) says 20 days; version 5 (May 08, 2025) changed it from 30.

**Why we ran it:** the night before, one Rovo confirm on the same paragraph changed only the first of the two numbers. Changing the first one altered the words Perse used to find the second. Perse now keeps each number's place through a run of changes, unless someone else edits the page in between (`test/fix-run.test.js`).

| | From the popup (page 7471106) | From Rovo (page 7438375) |
|---|---|---|
| What the person saw | One card, "2 places", "Use the label's 20 days in all 2", then "Change all" | A confirm card: "Change: 30 days -> 20 days in 2 places, per FDA label version 11", "Page: Rovo test: rozanolixizumab-noli vial" |
| Clicks on Perse or Rovo after reading | 2 | "Apply it.", then 1 confirm |
| Numbers changed | 2 of 2 | 2 of 2 |
| Page versions | 2, one per number | 2, one per number |
| Perse's check afterwards | both right | both right |
| Read from Forge storage by the page checks | 22 KB | 22 KB |

Both page versions from Rovo carry the note "Perse: rozanolixizumab-noli 30 days -> 20 days, per FDA label version 11 (Oct 26, 2026) on DailyMed".

The card as it looks since the next day's run, on another test page ([that run](card-live-2026-12-17.md)):

![Rovo's confirm card on Dec 17: Apply storage fix. Change: 30 days to 20 days in 2 places, according to FDA label version 11 (current; changed in version 5). Page: Rovo test 4: rozanolixizumab-noli vial.](../docs/img/confirm-card.png)

![Perse's popup: 2 numbers don't match the label. One card, rozanolixizumab-noli, 2 places, with the button Use the label's 20 days in all 2.](../docs/img/popup-two-places.png)

**What was still untidy:** Perse posted two identical "Fixed" replies under its own comment, one per number. The code now posts one, "in 2 places". That change is tested but has not been run live.
