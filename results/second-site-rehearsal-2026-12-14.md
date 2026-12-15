# The ten-minute path on a second site (2026-12-14)

A second Confluence Cloud site with Perse installed from the same app (the production build deployed earlier that day), driven in Chrome by an AI browser assistant working for the builder, with no Rovo messages. Times are UTC, read from the OS clock at each step.

| UTC | Step | What the screen said |
|---|---|---|
| 12:33:48 | Apps → Perse (about 6 s to load) | "Next: Open a page under Needs attention and click Perse under its title: it shows why the number is out of date and offers the label's number." |
| 12:34:38 | Tools → Try it on a sample → Create the sample (about 26 s) | "Created "Perse sample: Acme medical information (fictional)" and 6 pages under it. Start with Acme call guide CG-07 and click Perse under its title. …" |
| 12:35:14 | Open the call guide | The byline already showed "Perse: 1 doesn't match the label (1 waste)" on first load. |
| 12:35:38 | Click Perse | "14 days was right for the March 2024 label the page cites; the label says 30 days since version 180 (May 12, 2025)." Buttons: Use the label's 30 days, Why, More. |
| 12:35:52 | Use the label's 30 days → Change it | "Changed "14 days" to 30 days on the page. Perse is checking the page again; …" |
| 12:36:14 | Reload | "Perse: 1 right"; the page says "use within 30 days". |
| 12:36:32 | Page history | Version 2: "Perse: Prolia 14 days → 30 days, per FDA label version 186 (Jul 07, 2026) on DailyMed". |

From install page to fixed page with its history note: under 3 minutes, no step waited more than 30 seconds. Version 186 is today's label; version 180 is the one that changed the number.

What it led to: the Label changes tab now says when the daily watch last ran at the top, not under two other sections (test in test/rows.test.js, mutant WL1).
