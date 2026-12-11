# Create the sample links the page to open first (live, 2026-12-12)

Production install, the test site (a One Atlassian demo site with Rovo), generic names on. Commit 19a1506, deployed 04:40 IST. Run by Claude through Claude in Chrome, about 04:44 IST (the popup's "Checked" time is 04:46:06).

Why: an outside review on 2026-12-12 found that the only link after **Create the sample** opened the parent page, which has no numbers of its own, so Perse there said no storage numbers were found.

What the overview said after one click (the link texts in brackets):

> Created “Perse sample: Acme medical information (fictional) (2026-12-11 23:15)” and 6 pages under it. Start with [Acme standard response SR-014: etanercept at room temperature] and click Perse under its title. [Open the parent page] Each page's byline shows its result within a few minutes.

(The full stop missing after "Open the parent page" was added in a0b8b40. "etanercept" is the generic-names setting at work; the page itself is titled with the brand. The time in the title is UTC.)

- The first link opened "Acme standard response SR-014: Enbrel at room temperature (2026-12-11 23:15)". About 2 minutes later its byline read "Perse: 1 doesn't match the label (1 waste)". The popup said: Wrong: waste, etanercept, "14 days → the label says 30 days since version 199 (Jul 04, 2022)."
- The parent page showed the "Start here:" line naming SR-014, and below it the list of its 6 pages (Confluence's Children Display macro, `ac:name="children"` in the page body). No error box.

Nothing was changed on any page.
