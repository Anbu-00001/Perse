# An outside install: Sam's run (2026-12-19)

Sam (Modelpin for Jira), another Codegeist 2026 entrant, offered a swap of install tests on the Atlassian Developer Community forum. He installed Perse on his own test site and sent these notes in a private message on 2026-12-19. He agreed to have them quoted here, credited to "Sam (Modelpin for Jira)". He is a fellow developer, not a pharmacy or patient-support team.

**Setup:** Confluence Cloud, site admin, Chrome on Windows, no Rovo. He started from Apps → Perse → **Create the sample**.

## What worked (his words)

- "Create the sample wrote the parent page and six pages in about 10 seconds, and the message said which page to open first."
- On Acme call guide CG-07, the byline read "Perse: 1 doesn't match the label (1 waste)" about a minute after the sample was made. "The card was clear: 14 days was right for the March 2024 label the page cites, and the label has said 30 days since version 180. Why put the page line next to both label lines, which is what I'd want to see before changing a number."
- "Use the label's 30 days" asked before changing the page; after **Change it**, the card moved to "1 right", with the change logged (Prolia 14 days → 30 days, label version 186, by him), in about a minute.
- The overview after the run: 7 pages, 37 numbers, 27 right, 5 don't match (2 patient risk, 3 waste), 3 need manual verification. "The '28 days is for another form' and 'right for Lantus, wrong for TOUJEO' lines were the most useful of all."
- Rough times: sample to first result about 1 minute; fix to the new result about 1 minute; the whole run about 10 minutes.

## Where he paused, and what we did

| His pause | What we did |
|---|---|
| The Perse page took about 18 s to show anything the first time, about 30 s the second | Changed on 2026-12-20, not yet timed on a live site: the page shows its name and what it is doing from the first moment, and reads its saved results side by side instead of one after another. The app's own start-up time stays. |
| Right after Create the sample, the Next box still said "Create the sample below" and the counts showed 0 pages | Fixed: the Next box now says the pages are being checked and which one to open, and the overview reads its counts once more a minute later (`nextStep` in `src/frontend/summary.js`). |
| The space picker's list is narrow, so names wrap | Not changed: we could not check a layout change by eye before the code freeze. |
| After the fix, the page still ends "Copied from the Prolia Prescribing Information, revised 03/2024" | Fixed: the fix and the Rovo agent now say the page cites a dated label and that this line is left for a person to update (`citedSaid`). |
| "1 beyond the label, as their pages say" was unclear | Reworded: "go beyond the label on purpose (the page itself says so)". |
| "Needs Manual Verification" is in title case | Kept: it is one of the fixed answer words, the same on every screen and in Rovo. He replied that the reason "makes sense". |

The fixes are in the code and tests; they reach his site with the next deploy.
