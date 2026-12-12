# Rovo writes a knowledge-base article from a resolved request; Perse catches its out-of-date number (live, 2026-12-12)

Test site with JSM, Confluence, Rovo and Perse (production 2.96.0, generic names on). Run by an AI browser assistant working for the builder, 09:57-10:06 UTC; texts copied from the screen. **The request and its reply were written by us, with an out-of-date number on purpose** (the reply repeats a storage sheet that still says 14 days). Everything after that ran as the products do: Rovo wrote the article, Perse checked it on publish, and a person confirmed the fix.

1. **The request.** A JSM request in an IT Support service project (no medical-information project exists on our test site), "Specialty pharmacy: Prolia prefilled syringe room-temperature limit". The agent's public reply: "Per our storage sheet, a Prolia prefilled syringe can be kept at room temperature (up to 77°F) for up to 14 days. Do not put it back in the refrigerator." Then resolved.
2. **Rovo writes the article.** Knowledge Base → **Create article with Rovo**, with the prompt "Use /manage-knowledge-base to write an article in this service space from the resolved request". Rovo's draft, not edited by us, says twice that the syringe can be kept "at room temperature (up to 77°F) for up to 14 days" (Solution Steps and Summary). Rovo cannot publish directly; **Preview → Add to Confluence** put it in a knowledge-base space (10:02:15 UTC).
3. **Perse checks it on publish.** About 30 seconds later the byline read "Perse: 2 don't match the label (2 waste)". The popup, for each of the two: "Wrong: waste, denosumab (label 49e5), 14 days → the label says 30 days since version 180 (May 12, 2025)."
4. **A person confirms.** "Use the label's 30 days", then "Change "14 days" to 30 days on this page, as you? The page history keeps the old version." → **Change it**, for each number. The popup then said "2 right." Page history, versions 2 and 3: "Perse: denosumab (label 49e5) 14 days -> 30 days, per FDA label version 186 (Jul 07, 2026) on DailyMed". Version 180 is the one that changed the number; 186 is the current label.
5. **What customers read.** The article in the help centre now says "up to 77°F … for up to 30 days" in both places.

**Limits of this run.**
- Rovo's "Add to Confluence" offered only a personal space and a knowledge-base space that is not linked to the IT Support project, so the help-centre search did not list the article; it opened by its direct link.
- The byline text still said "2 don't match" right after the second fix, while the popup said "2 right"; it was not reloaded.
- The run shows the path on our test site, not on a real team's knowledge base.

Screens: [Rovo's draft](../docs/img/jsm-rovo-draft.png), [Perse on the published article](../docs/img/jsm-rovo-flagged.png), [the help-centre article after the fix](../docs/img/jsm-rovo-portal.png).
