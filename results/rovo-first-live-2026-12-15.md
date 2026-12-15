# The README's step 3, live: the sample, asked and fixed in Rovo (2026-12-15)

Production 2.110.0, the test site, brand names on screen (generic names switched off for the run, back on afterwards). Driven in Chrome; times are UTC. The sample went into Tally KB, a test space that already held earlier samples and test pages, so the answer covers those too.

| UTC | Step |
|---|---|
| 06:39 | Tools → Try it on a sample → **Create the sample**: "Created "Perse sample: Acme medical information (fictional)" and 6 pages under it. Start with Acme call guide CG-07 …", and under it the button **Ask Perse in Rovo: what is out of date here?** |
| 06:40 | The button opened Rovo with the Perse agent and sent the question itself: "What is out of date in the Confluence space TK? Check its storage numbers against the FDA label." |
| 06:41 | The answer (about 40 s): 31 numbers right, 12 need attention, patient risk first, each with its page ([docs/img/space-answer.png](../docs/img/space-answer.png)). The Prolia line: "The 14 days cited was correct for the March 2024 label, but the label says 30 days since version 180 (May 12, 2025)." |
| 06:42 | "Fix the Prolia call guide." The agent found the new page without an id, prepared "14 days" → 30 days with the label sentence, and said "Nothing has been changed yet." |
| 06:42:30 | "Apply it." Rovo's card "Please review: Apply storage fix", then **Confirm selected**. The agent: "Prolia: "14 days" was changed to "30 days", per label version 186." |
| 06:43 | After a reload the byline reads "Perse: 1 right" and the page says 30 days. Page history version 2: "Perse: Prolia 14 days -> 30 days, per FDA label version 186 (Jul 07, 2026) on DailyMed". |

Three Rovo messages: the button's, "Fix the Prolia call guide." and "Apply it."

## Notes
- The agent rewords Perse's findings; the state words and label versions are Perse's.
- On a new site the space holds only the sample, so the counts will be smaller than here.
