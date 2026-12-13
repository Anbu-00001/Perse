# JSM, second run: a pharmacy and HCP support project with its knowledge base linked (live, 2026-12-12)

Production 2.101.0, the test site, generic names on (so the popup says "denosumab (DailyMed label 49e5)" for Prolia). The request was written by us and is marked as a test; the number in it is the one an old storage sheet gives. Times are UTC. The first run, in an IT project whose knowledge base was not linked, is in [jsm-rovo-article-live-2026-12-12.md](jsm-rovo-article-live-2026-12-12.md).

## Setup
- Service project **Pharmacy and HCP support (test)**, key PHST (team-managed, "General service management" template).
- Its knowledge base (Settings, Knowledge base) linked to the Confluence space **Tally KB**.

## Steps
| UTC | Step |
|---|---|
| ~15:08:50 | Request **PHST-1**, "Ask a question", from the help centre: "We are a specialty pharmacy. A Prolia prefilled syringe was left out of the refrigerator. How long can it stay at room temperature before it must be thrown away? (Test request written by the Perse team.)" |
| ~15:09:35 | Public reply: "Per our storage sheet: a Prolia prefilled syringe can be kept at room temperature (up to 77°F) for up to 14 days. Do not put it back in the refrigerator." Resolved. |
| ~15:10-15:12 | Knowledge base, **Create article with Rovo**, from PHST-1 (2 Rovo messages). Rovo made a private preview; "Add to Confluence" put it in Tally KB as page 6586624, "How to handle a Prolia prefilled syringe left out of the refrigerator". The article gives 14 days three times (a solution step, its expected result, and the verification list). |
| 15:12:55-15:13:01 | Perse's log: "page event avi:confluence:created:page for 6586624" at 15:12:55.861, then "checked page 6586624 (page created): {\"stale\":3}" at 15:13:01.307, and a comment for the page owner (201). Six seconds, with no one opening the page. |
| ~15:15:10 | Perse popup: "Perse: 3 don't match the label (3 waste)". Each card: "Wrong: waste … 14 days → the label says 30 days since version 180 (May 12, 2025)." |
| ~15:15:40-15:16:23 | "Use the label's 30 days", then "Change it", on each card. The popup reads "Perse: 3 right". With "Tell page owners" on, each change also posted a "Fixed: …" reply on Perse's comment. |
| ~15:16:50 | After a reload, the byline reads "Perse: 3 right"; the page says 30 days in all three places. |
| ~15:17:15 | Help-centre search for "Prolia room temperature": the article is result 2 ("Confluence page in Tally KB"), its snippet "…it may remain at room temperature up to 77°F for up to 30 days". Result 1 is the first run's article, also fixed to 30. |

## Images
![Rovo's preview of the article from PHST-1: up to 14 days, three times](../docs/img/jsm2-rovo-draft.png)
![Perse on the published article: three numbers, Wrong: waste, 14 days, the label says 30 days since version 180 (May 12, 2025)](../docs/img/jsm2-flagged.png)
![Help-centre search for "Prolia room temperature" finds both Prolia articles, now saying 30 days](../docs/img/jsm2-portal-search.png)
![The article as customers read it after the fix: up to 30 days](../docs/img/jsm2-portal-fixed.png)

## What did not go as planned
- The byline under the title showed plain "Perse" until the popup was opened. Perse's log shows the byline's title request at 15:13:09 found the finished check ("byline-props page 6586624 record yes"), so the counts were there to show; why Confluence showed the plain title is not known. In the first run the counts showed about 30 seconds after publishing.
- Rovo's own tools only make a private preview; a person publishes it with "Add to Confluence". The space it offered was the linked one this time.
- Follow-up the same evening: the title function now runs from its own small module ([src/titles.js](../src/titles.js)), so it no longer loads the 3.5 MB label copy when it starts. On 2.102.0 the three pages from today's runs (6586624, 6455496, 6586598) showed their counts 10 seconds after loading, and again after a reload (15:25-15:27 UTC; Perse's log has a "byline-props … record yes" line for each load). That the slow start was the cause is likely, not proven: the plain title was seen once and has not been reproduced.
