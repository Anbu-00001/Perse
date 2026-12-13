# Verify it

Each claim in the README, and where to check it without installing anything. Results files are written from live runs; texts in them are copied from the screen or the logs.

| Claim | Evidence |
|---|---|
| A public chart matched Prolia's label (14 days) in 2020 and has been wrong since the label changed to 30 days in May 2025 | [results/stale-age-2026-12-12.md](../results/stale-age-2026-12-12.md) |
| 17 wrong storage numbers in public US charts, listed and sealed before they were published | [results/charts-sealed.md](../results/charts-sealed.md), [results/sealed-2026-11-28/](../results/sealed-2026-11-28/) |
| A real pharmacy chart typed into Confluence: 20 right, 2 wrong, 3 sent to a person; the Toujeo change dated to label version 10 (2018); one cell changed after a confirm | [results/real-chart-live-2026-12-11.md](../results/real-chart-live-2026-12-11.md), [screen](img/real-chart-history.png) |
| In a pharmacy and HCP support project with its knowledge base linked, Rovo wrote an article from a resolved request (written by us, with an old number); Perse flagged its three numbers 6 seconds after publishing; after the fix the help-centre search finds the article saying 30 days | [results/jsm-pharmacy-kb-live-2026-12-12.md](../results/jsm-pharmacy-kb-live-2026-12-12.md) |
| Rovo wrote a JSM knowledge-base article from a resolved request (the request written by us, with an old number); Perse flagged it on publish; the help-centre article was fixed after a confirm | [results/jsm-rovo-article-live-2026-12-12.md](../results/jsm-rovo-article-live-2026-12-12.md) |
| A chart publisher confirmed an error Perse found | [results/publisher-confirmation-2026-12-01.md](../results/publisher-confirmation-2026-12-01.md) |
| In 2026, 4 label versions changed 5 storage numbers across the 180 labels Perse reads | [results/label-churn-2026-12-12.md](../results/label-churn-2026-12-12.md), `node scripts/label-churn.js 2026` |
| When a label changes, only the pages that relied on the older version are checked again, and the byline says why (shown as a labelled replay of a real change) | [results/replay-live-2026-12-12.md](../results/replay-live-2026-12-12.md), [list](img/replay-list.png), [byline](img/replay-popup.png) |
| An Automation rule hands Perse's comment to the Perse agent, which writes the fix into a Jira work item with no one asking | [results/automation-agent-step-2026-12-12.md](../results/automation-agent-step-2026-12-12.md), [results/jira-work-item-agent-2026-12-12.md](../results/jira-work-item-agent-2026-12-12.md) |
| The agent uses its `rovo:skill` | [results/rovo-skill-live-2026-12-12.md](../results/rovo-skill-live-2026-12-12.md) |
| An agent built in Rovo Studio uses Perse's tools before it writes a number | [results/studio-agent-2026-12-10.md](../results/studio-agent-2026-12-10.md) |
| After a fix, Perse answers its own comment | [results/fix-reply-live-2026-12-12.md](../results/fix-reply-live-2026-12-12.md) |
| The README steps work on the production install, as a user who is not an administrator, and on a second, fresh site; the MCP tools work from an outside agent | [results/live-production-2026-12-05.md](../results/live-production-2026-12-05.md), [results/live-nonadmin-2026-12-03.md](../results/live-nonadmin-2026-12-03.md), [results/live-fresh-site-2026-12-03.md](../results/live-fresh-site-2026-12-03.md) |
| A pre-registered held-out test of how people really write storage numbers; it missed its own bar and says so | [results/heldout-phrasing-2026-12-05.md](../results/heldout-phrasing-2026-12-05.md) |
| Page text cannot talk Perse into a verdict | `test/chart-audit-faults.test.js` (the planted-note test), [SECURITY.md](../SECURITY.md) |
| Every test passes, and every rule of the code is broken on purpose to check a test notices | `npm ci && npm test`; mutation results in [DETAILS.md](DETAILS.md#checks) |

## Where each step ran

**Where these steps were run.** On 2026-12-05 steps 2 to 6 ran on the production install, on a site with Rovo, as a user who is not a site administrator; step 7 needs a site administrator to turn the tools on, and ran with Claude Code as the outside agent ([results/live-production-2026-12-05.md](../results/live-production-2026-12-05.md)). Earlier, steps 2 to 6 ran on a live site with the development install, and steps 2 to 5 again as a user who is not a Confluence administrator ([results/live-run-2026-11-29.md](../results/live-run-2026-11-29.md), [results/live-clicks-2026-12-01.md](../results/live-clicks-2026-12-01.md)). The production version was installed on a second, fresh site from the install link on 2026-12-01, and steps 2 to 5 ran there again on 2026-12-03 with the five-page sample: 15 of 15 as below ([results/live-fresh-site-2026-12-03.md](../results/live-fresh-site-2026-12-03.md)). On 2026-12-02 the one-page sample became the five-page sample in steps 2 and 3. Created from the button on the development site the same day, it scored 15 of 15 against its sealed answer key, all five pages checked within 11 seconds ([results/drill/D2.md](../results/drill/D2.md)).

Screens from runs of these steps: the verdict and why on 2026-12-06, "is this page right?" and the custom Rovo Studio agent on 2026-12-10, the app spec and check any text on 2026-12-05 (production install, with Rovo); the whole site and the replay on 2026-12-12; the change, page history and the two other Rovo answers on 2026-12-03; the knowledge base and label changes retaken on 2026-12-06. Most pages are the fictional sample. The whole-site view also shows our test pages: the real pharmacy chart and other public charts typed into Confluence for testing, so its counts include every sample and test page on that site.

## Screens from those runs

| 3. The verdict | 3. Why | 4. The change |
|---|---|---|
| ![Perse panel on the Enbrel standard response: 14 days, label says 30 since version 199 (Jul 2022)](img/verdicts.png) | ![Why: the page matched label version 198; version 199 changed it to 30 days](img/why.png) | ![After "Use the label's 30 days": Perse asks before changing the page, then "Changed 14 days to 30 days"](img/fix.png) |
| **4. The page history** | **3. A wrong number that risks the patient** | **5. The whole site** |
| ![Page history: the new version's note names FDA label version 219](img/history.png) | ![App reminder spec: Humulin 70/30 KwikPen 31 days, the label says 10; 31 days is for the vial. Four rows right](img/app-spec.png) | ![Overview on 2026-12-12 (version 2.101.0), on the test site that holds every earlier test run, generic names on: the Next line, then every number that does not match the label, with the version that changed it and the day the page was written](img/overview.png) |
| **6. Rovo: is this page right?** | **6. Rovo: what should I change?** | **6. Rovo: the plain question** |
| ![Rovo's Perse agent answers "Is this page right?": "No, this page is Wrong: waste". The page says 14 days for Enbrel; the label says 30 days (version 219, and since version 199, Jul 2022)](img/rovo-check.png) | ![Rovo prepares the change and the steps to apply it; nothing changed](img/rovo-fix.png) | ![Rovo answers "How long can an opened Lantus pen stay out of the fridge?" with the label line and version](img/rovo-answer.png) |
| **Rovo writes a JSM knowledge-base article from a resolved request** | **Perse flags its out-of-date number on publish** | **The help-centre article after one confirm per number** |
| ![Rovo's preview of the article from request PHST-1: up to 14 days, three times](img/jsm2-rovo-draft.png) | ![The published article's Perse popup: three numbers, Wrong: waste, 14 days, the label says 30 days since version 180 (May 12, 2025)](img/jsm2-flagged.png) | ![Help-centre search for "Prolia room temperature" finds the article, now saying 30 days](img/jsm2-portal-search.png) [The run](../results/jsm-pharmacy-kb-live-2026-12-12.md) |
| **5. Label changes** | **5. Check any text** | **5. Fixed from the Label changes list** |
| ![Every storage number the labels changed, with the version and date, and the pages here that still give the old number](img/label-changes.png) | ![Check any text: "NovoLog vials can be used for 42 days after opening" is Wrong: patient risk; the label says 28 days](img/check-any-text.png) | ![Live on 2026-12-11: under the etanercept change from 14 to 30 days (label version 199), the button changed a test page's 14 days to 30 days and said the page history names the label version](img/label-changes-fix.png) |
| **5. Replay a real label change** | **5. The replayed page's byline** | |
| ![The Label changes tab after a replay: "Replay, 2026-12-12: the etanercept label, version 198 → 199. 1 page checked again", with the test page and its result, Perse: 1 doesn't match the label (1 waste)](img/replay-list.png) | ![The replay page's popup: "Replay on 2026-12-12: a person clicked Replay, and Perse checked this page again the way its daily label watch does, because the etanercept label changed (version 198 to 199)", then Wrong: waste, 14 days → the label says 30 days since version 199 (Jul 04, 2022)](img/replay-popup.png) | [The run](../results/replay-live-2026-12-12.md) |

| The Perse agent reviews the real chart | After one confirm, the fix and its history note |
|---|---|
| ![Rovo Chat with the Perse agent on a page holding a pharmacy's insulin chart: Toujeo 42 days is Wrong: waste, the label says 56 days since version 10 (2018); Novolin N vial 28 days is Wrong: waste, the label says 42](img/real-chart-agent.png) | ![Version history: Toujeo 42 days changed to 56, note "Perse: TOUJEO 42 days -> 56 days, per FDA label version 25 (Jun 12, 2025) on DailyMed"](img/real-chart-history.png) |

| The verdict on a page | The fix, after a confirm | The page history |
|---|---|---|
| ![Perse on a page: Enbrel 14 days is Wrong: waste; the label says 30 since version 199 (Jul 2022)](img/verdicts.png) | ![Use the label's 30 days, then Change it](img/fix.png) | ![The new page version's note names FDA label version 219](img/history.png) |
