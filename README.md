# Perse

**Medicine storage numbers in Confluence and JSM knowledge-base pages, checked against the FDA label when written and whenever it changes.**

![A 31-second tour drawn from Perse's real output. 1: the sample's Prolia call guide says "use within 14 days"; Perse marks it Wrong: waste, the label says 30 days (version 186). 2: Perse read 7 label versions: version 178 (Mar 18, 2024) said 14 days, version 180 (May 12, 2025) changed it to 30. 3: a person confirms, only that number changes, and the page history reads "Perse: Prolia 14 days -> 30 days, per FDA label version 186 (Jul 07, 2026) on DailyMed".](docs/img/tour.gif)

<sub>The verdicts, numbers, label versions, dates and quotes in the animation are Perse's own output on the sample page, checked against DailyMed on 2026-12-13; the screens are drawn ([video](docs/img/tour.mp4), [how it is made](scripts/regen-tour.sh)). The screenshots further down are the app itself.</sub>

**For** patient-support, help-centre and product teams at drug, device and health-software companies whose Confluence or JSM pages repeat numbers from FDA labels ("Prolia: 14 days at room temperature"), and whose Rovo answers come from those pages. Roche runs Jira and Confluence for 60,000 users across "medical device development, digital medicine, and pharma R&D" ([Team '26 Europe](https://events.atlassian.com/teameurope/session/4405790/how-roche-pharmaceuticals-cracked-the-code-on-cloud-enterprise)); Sanofi has 10,000 users on Cloud Enterprise, with Rovo ([Atlassian](https://www.atlassian.com/customers/sanofi)).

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

The chart, printed April 2020, still says 14 days ([results](results/stale-age-2026-12-12.md)). Most copies are wrong from the start: of 17 wrong numbers on public US charts, at least 10 gave a number the label had already changed when the page was written ([results](results/charts-sealed.md)). In our JSM test, Rovo turned a resolved request that repeated the 14 days into a help-centre article, and Perse flagged its three numbers 6 seconds after it was published ([the run](results/jsm-pharmacy-kb-live-2026-12-12.md)).

## What you will see in five minutes

![The loop on the sample's Prolia call guide. 1: on publish, 14 days was right for the March 2024 label the page cites; the label says 30 days since version 180. 2: after a confirm, only that number changed and the popup says 1 right. 3: the page history note names FDA label version 186. 4: a replay of the real label change (version 178 to 180) checks a page again](docs/img/loop.png)

1. **Apps → Perse → Create the sample.** Perse writes six short pages and checks them; its message links the one to open first.
2. **Click Perse under the page title** (panel 1). Each number is Right, Wrong (waste or patient risk) or Needs Manual Verification, with the label sentence and the version that changed it.
3. **Click "Use the label's 30 days", then confirm** (panel 2). Perse checks the sentence again, changes only that number, and saves as you.
4. **Open the page history** (panel 3). The version note names the FDA label version and its date.
5. **Apps → Perse → Label changes → Replay** (panel 4) runs the daily label watch on a real past change, marked as a replay.
6. **Or ask the Perse agent in Rovo:** "Fix it." then "Apply it." Rovo shows its confirm card, and the same change and history note follow ([the run](results/rovo-agent-fix-live-2026-12-12.md)).

A person confirms every change; Perse gives no medical advice. [Evidence for every claim](docs/EVIDENCE.md).

## Try it

You need a Confluence Cloud site where you can install apps; there are no settings or keys. Perse reads DailyMed, the US National Library of Medicine's public label site, so if a newer label version appears after December 2026, Perse names that one instead.

1. **Install** with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=confluence) (a site admin installs it).
2. **Make the sample** in a space you can write to: five pages for a made-up company (each says it is fictional and not medical advice; the medicines and labels are real) and a real pharmacy insulin chart typed as printed ([the run](results/sample-start-here-2026-12-12.md)):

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

   ![Why on the Prolia call guide: right for the March 2024 label the page cites (versions 177, 178); changed to 30 days by version 180 (May 12, 2025); label versions read v175 v178 green, v180 to v186 red](docs/img/cg07-why.png)
3. **See the whole site.** **Apps → Perse** lists every number that needs attention on the pages you can open. **Label changes** lists every storage number the FDA labels changed for the products Perse knows (35 changes in 24 products in the saved copy), with both label sentences and the pages here that still give the old number ([the run](results/replay-live-2026-12-12.md)).

**On your own pages,** each page is checked when it is published or edited and again when its label changes; an administrator clicks **Check every page** once for older pages. The app also checks pasted text, answers "was this page right on a past date?", writes a storage chart and an audit page, and comments to page owners ([docs/DETAILS.md](docs/DETAILS.md); Rovo, outside agents and Jira: [docs/MCP-and-Rovo.md](docs/MCP-and-Rovo.md#try-it-with-rovo-outside-agents-and-jira)).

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
- **17 wrong numbers on public US charts,** sealed by hash before publication ([results](results/charts-sealed.md)). Most are stricter than the label, so good medicine is thrown away: an Enbrel syringe thrown away between day 14 and day 30 costs about $2,081 (NADAC, 2026-11-18). Two are looser, which puts patients at risk. All 5 charts whose publishers we wrote to were unchanged on 2026-12-11 ([results](results/stale-age-2026-12-12.md)).
- **A publisher confirmed one:** Beverly Thomassian of Diabetes Ed Services, on an Apidra chart that allowed 86 °F where the label says 77 °F: "You are absolutely correct. I will update the storage sheet" ([results](results/publisher-confirmation-2026-12-01.md), named with her permission).
- **A drug-information company opened a review** of a large US health system's Simlandi page (14 days; the label has said 30 since July 2024) after our report ([results](results/health-system-adalimumab-ryvk-2026-12-02.md)).
- **A patient risk on a page updated in 2026:** a consumer drug-database page gives Rystiggo vials 30 days; the label cut that to 20 in May 2025 ([results](results/sweep-2026-12-05.md)).

## Who gains what

| Who | Today | With Perse | Shown in |
|---|---|---|---|
| A patient-support agent answering from a knowledge-base article | The article says what it said when written | Checked on publish and again when the label changes | [The JSM run](results/jsm-pharmacy-kb-live-2026-12-12.md) |
| A content owner after a label update | Hunts for pages that repeat the old number | Only the pages behind that label are checked again | [Replay](results/replay-live-2026-12-12.md) |
| A reviewer who must show why a number changed | Asks who edited it and why | Page history and the audit page name the label version and who confirmed | [The fix](results/list-fix-live-2026-12-11.md) |
| A health-software team writing reminder specs | A pen's limit copied from the vial's row | "Wrong: patient risk: the pen's number is 10 days" | [The app spec](docs/img/app-spec.png) |

The chart author above, asked what tells her which charts need a fresh look when a label changes: "I only scan the package insert for the immediate information I am looking for" (by email, 2026-12-11, quoted with her permission).

## Why Atlassian's tools don't do this

Atlassian's help names the most common reason AI answers go wrong, "the source information is incorrect" ([Atlassian](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-your-knowledge-base-to-improve-the-quality-of-ai-answers/)). Read on 2026-12-11 ([all of them](docs/DETAILS.md#atlassians-own-tools-in-full)):

| What Atlassian has | What it does | What Perse adds |
|---|---|---|
| A Rovo agent in an automation rule ([Atlassian](https://support.atlassian.com/rovo/docs/agents-in-automations/)) | Reviews a page when it is published, or on a timer | A third trigger: a new FDA label version, which is when a right page becomes wrong |
| Verified pages | A person's tick that someone looked | The tick stays when the label changes; Perse says since which version the number is wrong |
| [ROVO-730](https://jira.atlassian.com/browse/ROVO-730), "Knowledge Source Freshness Monitoring for Rovo Agents" | A customer's request, "Gathering Interest" since April 2026 | Correctness for one kind of fact. The request's own words: "Freshness is not correctness." |

Asking Rovo works only when someone thinks to ask, and nobody asks about a page that looked right when it was written ([details](docs/DETAILS.md#rovo-with-web-results-on-reviewing-the-same-charts)).

## Rovo and the Atlassian MCP server

**Category:** Apps for Specialized Industries (healthcare). **Bonus prizes entered:** Best Agents (Rovo) and Best app with Atlassian MCP.

- **The Perse agent** (`rovo:agent`, seven actions) answers a storage question from the label, checks a sentence, a page or a space, prepares fixes without changing anything, applies them after Rovo's confirm, and writes a chart. Its page answer says when the label watch last re-checked the page ([the run](results/agent-watch-line-live-2026-12-12.md)). Its review rules ship as a `rovo:skill` ([the run](results/rovo-skill-live-2026-12-12.md)).
- **With no one asking:** in an Automation flow, the agent checked a page after Perse's comment, prepared the fix and wrote it into a Jira work item 17 seconds later ([the run](results/automation-agent-step-2026-12-12.md)); in Jira, **Agents → Perse** checks the page a work item links to ([the run](results/jira-work-item-agent-2026-12-12.md)).
- **Any Rovo agent** can use four actions as tools in Rovo Studio ([the run](results/studio-reviewer-2026-12-11.md)); **outside agents** get the same four on the Atlassian MCP server (`rovo:mcp`), none of which changes a page, with an open [SKILL.md](skills/perse-label-check/SKILL.md) ([the run](results/live-production-2026-12-05.md), step 7).

![Rovo Chat with the Perse agent on the real pharmacy chart: Toujeo 42 days is Wrong: waste, the label says 56 days since version 10 (2018)](docs/img/real-chart-agent.png)

## Trust and limits

- **A person confirms every change,** saved as that person, so Confluence permissions and page history apply. Preparing a fix changes nothing, so a controlled page can go through your own approval first. The history note reads like "Perse: etanercept 14 days → 30 days, per FDA label version 219 (Nov 25, 2026) on DailyMed".
- **What leaves the site:** Perse calls only DailyMed, with label ids and version numbers, a product name an administrator types, or at most two words of a question about a medicine it does not hold. Page text leaves Atlassian only if an administrator turns on the MCP tools. Atlassian lists its MCP server as not HIPAA-compliant ([Atlassian](https://support.atlassian.com/organization-administration/docs/use-rovo-for-hipaa-organizations/)), so HIPAA sites should use the Perse agent ([PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), [DECISIONS](docs/DECISIONS.md)).
- **Limits:** US FDA labels only; durations and room-temperature limits, not doses. When DailyMed lacks an old label version, Perse says so and does not guess. Site views read at most 5,000 checked pages. No public source shows a real team's own pages: our examples are public web pages, and the Confluence and JSM runs are on our test sites.

## How well it works

- `npm test`: 586 tests. Parser and label-history tests read 51 real FDA label files, and the Forge entry points run against fake Confluence, storage, queue and DailyMed.
- `npm run mutants`: breaks each of 713 rules in a copy of the code ("a vial's number is not a pen's") and checks that a test fails each time ([DETAILS](docs/DETAILS.md#checks)).
- **Open tests:** 43 FDA labels checked against themselves, 31 ordinary wiki pages and 18 live IT, HR and legal pages with numbers like "kept for 7 days" (0 flagged).
- **Public chart rows:** a pre-registered held-out run on 106 rows had 0 false alarms and 1 real miss, so it failed its own bar; later runs are post-hoc. The "truth" came from a separate AI model, and no pharmacist has checked it ([the table](docs/DETAILS.md#how-well-it-works-moved-from-the-readme-2026-12-13)).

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
