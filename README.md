# Perse

**Prolia's FDA label went from 14 to 30 days out of the fridge in May 2025. Which of your Confluence and JSM pages still say 14?**

Perse is a Forge app that checks medicine storage numbers in Confluence and JSM knowledge-base pages against the FDA label on DailyMed: when a page is published, and again when DailyMed publishes a new label version. The **Perse agent in Rovo** (seven actions and a `rovo:skill`) fixes a page after Rovo's confirm, and prepares fixes in Automation with no one asking. Four of its tools serve outside agents through the **Atlassian MCP server**. Entered in Apps for Specialized Industries, Best Agents (Rovo) and Best app with Atlassian MCP.

If your company makes or supports medicines and runs Atlassian, as Roche (60,000 Jira and Confluence users, [Team '26 Europe](https://events.atlassian.com/teameurope/session/4405790/how-roche-pharmaceuticals-cracked-the-code-on-cloud-enterprise)) and Sanofi (10,000 Cloud Enterprise users, with Rovo, [Atlassian](https://www.atlassian.com/customers/sanofi)) do, a page that repeats a label number is right only until the label changes.

Real page owners have acted on what Perse found. The diabetes educator whose chart it flagged checked the label and wrote back "You are absolutely correct" ([results](results/publisher-confirmation-2026-12-01.md)). Mayo Clinic forwarded our report on its Simlandi page to Merative, which supplies the text and opened a case ([results](results/health-system-adalimumab-ryvk-2026-12-02.md)). Both are public US web pages, not Confluence pages.

![Animated tour: Perse flags the sample's Prolia "14 days", finds label version 180 changed it to 30, and a confirmed fix writes the history note.](docs/img/tour.gif)

<sub>Drawn from Perse's real output on the sample page ([video](docs/img/tour.mp4), [how it is made](scripts/regen-tour.sh)); real screenshots below.</sub>

## The problem: labels change, copied pages do not

```mermaid
gantt
    title Prolia, days at room temperature (real dates)
    dateFormat YYYY-MM-DD
    axisFormat %Y
    todayMarker off
    section FDA label
    14 days                              :done, l1, 2020-04-01, 2025-05-12
    30 days, since version 180           :active, l2, 2025-05-12, 2026-12-13
    section A health plan's chart
    14 days, right                       :done, c1, 2020-04-01, 2025-05-12
    14 days, out of date                 :crit, c2, 2025-05-12, 2026-12-13
    section Perse
    Perse would re-check here :milestone, m1, 2025-05-12, 0d
```

A health plan's chart, printed April 2020, still says 14 days ([results](results/stale-age-2026-12-12.md)). Most copies are wrong from the start: of 17 wrong numbers on public US charts, at least 10 were wrong the day the chart was written: 6 repeat a number the label had already changed, and 4 match no label version we read ([results](results/stale-age-2026-12-12.md); [sealed list](results/charts-sealed.md)). In our JSM test, Rovo turned a resolved request that repeated the 14 days into a help-centre article, and Perse flagged its three numbers 6 seconds after it was published ([the run](results/jsm-pharmacy-kb-live-2026-12-12.md)).

A diabetes educator whose chart Perse flagged, asked what tells her which charts need a fresh look when a label changes: "I only scan the package insert for the immediate information I am looking for" (Beverly Thomassian, by email, 2026-12-11, quoted with her permission).

## Try it in ten minutes

![The loop on the sample's Prolia call guide. 1: on publish, 14 days was right for the March 2024 label the page cites; the label says 30 days since version 180. 2: Rovo's confirm card (Apply storage fix, page id, Confirm selected); after the confirm, only "14 days" changed to "30 days", per label version 186. 3: the page history note names FDA label version 186. 4: a replay of the real label change (version 178 to 180) checks a page again](docs/img/loop.png)

You need a Confluence Cloud site where you can install apps; there are no settings or keys. If DailyMed publishes a newer label version after December 2026, Perse names that one instead of the versions below.

1. **Install** with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=confluence) (a site admin installs it).
2. **Apps → Perse → Create the sample.** Perse writes five pages for a made-up company (each says it is fictional and not medical advice; the medicines and labels are real) and a real pharmacy insulin chart typed as printed, checks them, and links the page to open first ([the run](results/sample-start-here-2026-12-12.md)).
3. **Click Perse under the page title** (panel 1). Each number is Right, Wrong (waste or patient risk) or Needs Manual Verification, with the label sentence and the version that changed it. Across the sample:

   | Number on a sample page | What the popup shows |
   |---|---|
   | Enbrel 14 days, Prolia 14 days | **Wrong: waste**: the labels say 30, with the version that changed it |
   | Humulin 70/30 KwikPen 31 days | **Wrong: patient risk**: the pen's number is 10 days; 31 is the vial's |
   | Apidra up to 86°F | **Wrong: patient risk**: warmer than the label allows |
   | "Lantus and Toujeo pens: 28 days" | **Which one?**: right for Lantus, wrong for Toujeo |
   | Humira 30 days from made-up "data on file" | **Beyond the label (stated)**, as the page says |
   | Six other numbers | **Right** |
   | Enrolment, shipping and refill days | Nothing: not storage numbers |

   That is 15 of 15 against an answer key whose hash was committed before the sample existed ([drill/acme-key.json](drill/acme-key.json)). **Why** shows the label versions read, the last that agreed and the first that changed:

   ![Why on the Prolia call guide: the reason first, then the page's own sentence, then the label's words at version 178 (Mar 18, 2024: 14 days, when the page was right) and version 180 (May 12, 2025: 30 days); label versions read v175 v178 green, v180 to v186 red](docs/img/cg07-why.png)
4. **Fix it.** Click **Ask the Perse agent in Rovo** and send "Fix it." then "Apply it.": Rovo shows its confirm card (panel 2; [the run](results/rovo-agent-fix-live-2026-12-14.md)). Or click **Use the label's 30 days** and confirm. Either way Perse checks the sentence again, changes only that number, and saves as you.
5. **Open the page history** (panel 3): "Perse: Prolia 14 days -> 30 days, per FDA label version 186 (Jul 07, 2026) on DailyMed".
6. **Apps → Perse → Label changes → Replay** (panel 4) runs the daily label watch on a real past change, marked as a replay ([the run](results/replay-live-2026-12-12.md)). **Label changes** lists every storage number the FDA labels changed for the products Perse knows (35 changes in 24 products in the saved copy), with both label sentences and the pages here that still give the old number; **Needs attention** lists every number to look at on the pages you can open.

On your own pages, an administrator clicks **Check every page** once; after that each page is checked on publish and when its label changes. More: [docs/DETAILS.md](docs/DETAILS.md) (chart writer, audit page, past-date check, owner comments) and [docs/MCP-and-Rovo.md](docs/MCP-and-Rovo.md#try-it-with-rovo-outside-agents-and-jira). A person confirms every change; Perse gives no medical advice. [Evidence for every claim](docs/EVIDENCE.md).

## When a label changes

```mermaid
flowchart LR
    A["180 FDA labels<br/>Perse knows"] --> B["138 got 309<br/>new versions in 2026"]
    B --> C["4 changed a<br/>storage number"]
    C --> D["Only the pages that repeat<br/>those numbers are checked again"]
    D --> E["A person confirms;<br/>page history names the version"]
    classDef many fill:#DEEBFF,stroke:#0052CC,color:#172B4D
    classDef few fill:#FFF0B3,stroke:#FF8B00,color:#172B4D
    classDef hit fill:#FFEBE6,stroke:#DE350B,color:#172B4D
    classDef ok fill:#E3FCEF,stroke:#00875A,color:#172B4D
    class A,B many
    class C few
    class D hit
    class E ok
```

Label-alert services (for example LexisNexis Navigator) say that a label changed, not which of your pages repeat the old number. Perse reads DailyMed's new versions each day, compares them with the pages that use them, and re-checks only those ([counts](results/label-churn-2026-12-12.md); [how it differs](docs/DETAILS.md#how-it-differs-from-label-tools-that-exist)).

## What it has found

- **In JSM, live:** Rovo turned our resolved request (Prolia, 14 days) into a how-to article that says 14 three times. Perse flagged all three 6 seconds after it was published; after one confirm each, the help-centre search finds the article saying 30 ([the run](results/jsm-pharmacy-kb-live-2026-12-12.md)).
- **A real pharmacy chart, typed into Confluence as printed:** 20 right, 2 wrong, 3 sent to a person. A Toujeo pen's 42 days has been out of date since label version 10 (2018), which says 56 ([results](results/real-chart-live-2026-12-11.md)).
- **17 wrong numbers on public US charts,** sealed by hash before publication ([results](results/charts-sealed.md)). Most are stricter than the label, so good medicine is thrown away: an Enbrel syringe thrown away between day 14 and day 30 costs about $2,081 (NADAC, 2026-11-18). Two are looser, which puts patients at risk. All 5 charts whose publishers we wrote to were unchanged on 2026-12-14, 17 days after our notes ([results](results/recheck-2026-12-14.md)).
- **A publisher confirmed one:** Beverly Thomassian of Diabetes Ed Services, on an Apidra chart that allowed 86 °F where the label says 77 °F: "You are absolutely correct. I will update the storage sheet" ([results](results/publisher-confirmation-2026-12-01.md), named with her permission).
- **Mayo Clinic's Simlandi page** said 14 days when read on 2026-12-02; the label has said 30 since July 2024. Mayo Clinic forwarded our report to Merative, which supplies the page's text, and Merative opened a case ("Simlandi Storage Duration (14 vs. 30 Days)"). The page still said 14 days on 2026-12-14 ([results](results/health-system-adalimumab-ryvk-2026-12-02.md), [re-check](results/recheck-2026-12-14.md)).
- **A patient risk on a page updated in 2026:** a consumer drug-database page gives Rystiggo vials 30 days; the label cut that to 20 in May 2025 ([results](results/sweep-2026-12-05.md)).

## Who gains what

| Who | Today | With Perse | Shown in |
|---|---|---|---|
| A help-centre agent answering pharmacists from a knowledge-base article | The article says what it said when written | Checked on publish and again when the label changes | [The JSM run](results/jsm-pharmacy-kb-live-2026-12-12.md) |
| A content owner after a label update | Hunts for pages that repeat the old number | Only the pages behind that label are checked again | [Replay](results/replay-live-2026-12-12.md) |
| A reviewer who must show why a number changed | Asks who edited it and why | Page history and the audit page name the label version and who confirmed | [The fix](results/list-fix-live-2026-12-11.md) |
| A health-software team writing reminder specs | A pen's limit copied from the vial's row | "Wrong: patient risk: the pen's number is 10 days" | [The app spec](docs/img/app-spec.png) |

## Rovo and the Atlassian MCP server

- **The Perse agent** (`rovo:agent`, seven actions) answers a storage question from the label, checks a sentence, a page or a space, prepares fixes without changing anything, applies them after Rovo's confirm, and writes a chart. Its page answer says when the label watch last re-checked the page ([the run](results/agent-watch-line-live-2026-12-12.md)). Its review rules ship as a `rovo:skill` ([the run](results/rovo-skill-live-2026-12-12.md)).
- **With no one asking:** in an Automation flow, the agent checked a page after Perse's comment, prepared the fix and wrote it into a Jira work item 17 seconds later ([the run](results/automation-agent-step-2026-12-12.md)); in Jira, **Agents → Perse** checks the page a work item links to ([the run](results/jira-work-item-agent-2026-12-12.md)).
- **Any Rovo agent** can use four actions as tools in Rovo Studio ([the run](results/studio-reviewer-2026-12-11.md)); **outside agents** get the same four on the Atlassian MCP server (`rovo:mcp`), none of which changes a page, with an open [SKILL.md](skills/perse-label-check/SKILL.md) ([the run](results/live-production-2026-12-05.md), step 7).

![Rovo Chat with the Perse agent on the real pharmacy chart: Toujeo 42 days is Wrong: waste, the label says 56 days since version 10 (2018)](docs/img/real-chart-agent.png)

## Why Atlassian's tools don't do this

Atlassian's help names the most common reason AI answers go wrong, "the source information is incorrect" ([Atlassian](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-your-knowledge-base-to-improve-the-quality-of-ai-answers/)). Read on 2026-12-11 ([all of them](docs/DETAILS.md#atlassians-own-tools-in-full)):

| What Atlassian has | What it does | What Perse adds |
|---|---|---|
| A Rovo agent in an automation rule ([Atlassian](https://support.atlassian.com/rovo/docs/agents-in-automations/)) | Reviews a page when it is published, or on a timer | A third trigger: a new FDA label version, which is when a right page becomes wrong |
| Verified pages | A person's tick that someone looked | The tick stays when the label changes; Perse says since which version the number is wrong |
| [ROVO-730](https://jira.atlassian.com/browse/ROVO-730), "Knowledge Source Freshness Monitoring for Rovo Agents" | A customer's request, "Gathering Interest" since April 2026 | Correctness for one kind of fact. The request's own words: "Freshness is not correctness." |

Asking Rovo works only when someone thinks to ask, and nobody asks about a page that looked right when it was written ([details](docs/DETAILS.md#rovo-with-web-results-on-reviewing-the-same-charts)).

## Trust and limits

- **A person confirms every change,** saved as that person, so Confluence permissions and page history apply. Preparing a fix changes nothing, so a controlled page can go through your own approval first.
- **What leaves the site:** only calls to DailyMed, with label ids, version numbers and at most two words of a question; page text leaves Atlassian only if an administrator turns on the MCP tools, which Atlassian lists as not HIPAA-compliant ([Atlassian](https://support.atlassian.com/organization-administration/docs/use-rovo-for-hipaa-organizations/)), so HIPAA sites should use the Perse agent ([PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), [DECISIONS](docs/DECISIONS.md)).
- **Limits:** US FDA labels only; durations and room-temperature limits, not doses. When DailyMed lacks an old label version, Perse says so and does not guess. Site views read at most 5,000 checked pages. No public source shows a real team's own pages: our examples are public web pages, and the Confluence and JSM runs are on our test sites.

## How well it works

- `npm test`: 588 tests. Parser and label-history tests read 51 real FDA label files, and the Forge entry points run against fake Confluence, storage, queue and DailyMed.
- `npm run mutants`: breaks each of 716 rules in a copy of the code ("a vial's number is not a pen's") and checks that a test fails each time ([DETAILS](docs/DETAILS.md#checks)).
- Open tests on real labels and ordinary wiki pages, and a pre-registered held-out run on public chart rows that failed its own bar (1 real miss), are in [DETAILS](docs/DETAILS.md#how-well-it-works-moved-from-the-readme-2026-12-13). No pharmacist has checked the chart rows yet.

## How it is built

```mermaid
flowchart LR
    P["Page published<br/>or edited"] --> K
    W["Daily label watch<br/>(scheduled trigger + queue)"] --> K
    R["Rovo agent, skill,<br/>Automation, Jira"] --> K
    M["Outside agents<br/>(rovo:mcp)"] --> K
    K["Checker: each number on the page<br/>vs the label's storage lines"] <--> D[("DailyMed<br/>label versions")]
    K --> V["Right / Wrong /<br/>Needs Manual Verification"]
    V --> F["A person confirms:<br/>one-number edit, saved as them"]
    classDef trig fill:#DEEBFF,stroke:#0052CC,color:#172B4D
    classDef core fill:#EAE6FF,stroke:#5243AA,color:#172B4D
    classDef ext fill:#F4F5F7,stroke:#505F79,color:#172B4D
    classDef ok fill:#E3FCEF,stroke:#00875A,color:#172B4D
    class P,W,R,M trig
    class K,V core
    class D ext
    class F ok
```

A Forge app for Confluence in Node.js 24 with UI Kit. `src/resolver/` reads a label (SPL XML) into storage lines with exact quotes; `src/page/` finds the numbers on a page, and `fix.js` changes one as a string edit that leaves markup alone; `src/history/` walks label versions (gallop back until one agrees, then bisect); `src/app/` holds the watch, overview, chart, audit, sample and Rovo actions.

Docs: [DETAILS](docs/DETAILS.md) (every feature), [EVIDENCE](docs/EVIDENCE.md) (every claim), [MCP and Rovo](docs/MCP-and-Rovo.md), [AUTOMATION](docs/AUTOMATION.md), [DECISIONS](docs/DECISIONS.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md).
