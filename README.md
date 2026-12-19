# Perse

**Perse checks medicine storage times in Confluence and JSM against the FDA label, again when the label changes, and Rovo fixes wrong ones once you confirm.**

A patient's vial has been out of the fridge for 25 days. [A public drug page](https://www.rxlist.com/rystiggo-drug.htm) says it keeps for 30. The FDA label has said 20 since May 2025 ([label versions](results/sweep-2026-12-05.md)). In our JSM test project we answered a test request with that 30, and Rovo turned the reply into a help-centre article. **Perse flagged all six copies as a patient risk 8 seconds after publishing; one confirm in Rovo corrected all six** ([the run](results/jsm-vial-live-2026-12-15.md)).

![Three real screens: Rovo's article gives 30 days; Perse flags it as patient risk 8 seconds after publishing; after one confirm in Rovo the help centre says 20.](docs/img/jsm-vial-loop.png)

**A publisher has already corrected her chart.** Perse flagged four rows of a diabetes educator's public insulin chart against their FDA labels; seven days after our note on the last three, her new edition corrected those three ([before and after](results/educator-chart-corrected-2026-12-16.md)). At her request the chart is not linked.

**One loop:**

1. **A page is published, or the FDA label changes.** Perse watches both, with no list of approved values to keep.
2. **Perse reads each number** and the label sentence it should match, and finds the label version that changed it.
3. **The reader sees one of three answers** under the page title: Right, Wrong (waste or patient risk), or Needs Manual Verification, when a person must check. The line, the popup and Rovo may add a narrower word ([all nine](docs/DETAILS.md#what-it-does)).
4. **The Perse agent in Rovo prepares the fix.** You confirm on Rovo's card; only that number changes, saved as you, and page history names the label version.

**Built on Forge, with Rovo at the centre:** a Rovo agent with seven actions and a skill, page events, a daily label watch, an Automation rule an admin sets up once so the agent runs with no one asking, Jira's Agents panel, and four read-only tools on the **Atlassian MCP server** that give outside agents the same check.

**Someone outside our team has run it.** Sam (Modelpin for Jira), another Codegeist entrant, installed Perse on his own Confluence site, without Rovo. The sample took about 10 seconds; a minute later the call guide's 14 days was flagged with the label version that changed it ("which is what I'd want to see before changing a number"), and one confirm made it right. [His notes, and what we changed](results/outside-install-2026-12-19.md).

**Who it is for:** help-centre and patient-support teams at pharmacy, telehealth, device and health-app companies. Such questions already arrive in JSM: a national pharmacy services company takes requests from its employees and the pharmacies it supplies with medicines through a JSM portal ([its Atlassian partner's case study](https://blog.isostech.com/pharmacy-services-leader-partners-with-isos-technology-to-optimize-jira-software-and-implement-jira-service-management); that company does not use Perse).

**What it covers:** 180 US medicines, nearly all of them kept in the fridge, where a wrong number costs a dose or a patient's safety. It says so when a page names a medicine it does not hold.

**The customer's AI answer follows the page, right or wrong.** When we added a second article with the old 30 days, JSM's AI answer told our test chat "either 20 or 30 days". A minute after Perse's fix it said 20 ([run 8](results/jsm-vial-live-2026-12-15.md#run-8-perse-21180-does-the-customers-ai-answer-follow-the-page-and-perses-fix-request-phst-6-page-7176209)).

![JSM's AI answer in its test chat before Perse's fix: "either 20 or 30 days"; a minute after: 20 days.](docs/img/ai-answer-before-after.png)

Entered in Apps for Specialized Industries, Best Agents (Rovo) and Best app with Atlassian MCP.

## The problem: labels change, and copies do not

```mermaid
gantt
    title The vial, days at room temperature (real dates)
    dateFormat YYYY-MM-DD
    axisFormat %b %Y
    todayMarker off
    section FDA label
    30 days                               :done, l1, 2023-07-14, 2025-05-08
    20 days, since version 5              :active, l2, 2025-05-08, 2026-12-15
    section The public drug page
    30 days, updated a year after the change :crit, c1, 2026-05-12, 2026-12-15
    section Perse
    Perse would re-check here :milestone, m1, 2025-05-08, 0d
```

Nothing on a page shows that its number went out of date, or was copied wrong to begin with.

- **Right numbers go out of date.** 4 of the 180 labels Perse reads changed a storage number in 2026 ([counts](results/label-churn-2026-12-12.md)). When a change makes the time shorter, as for this vial, an old number puts patients at risk. Most make it longer (32 of the 34 in Perse's label copy; of the other 2, one was undone two months later), and then old numbers throw good medicine away.
- **Numbers are copied wrong.** Most numbers on public charts match the label (we checked 417 rows), but of 17 wrong ones, at least 10 were wrong the day the chart was written ([results](results/stale-age-2026-12-12.md)).

When a label changes, a team working from documents finds the answers that repeat it "by title or recollection", writes a vendor of medical-information software ([Docuvera](https://docuvera.com/?p=98318)). Nothing tells a writer to look again: an educator whose chart Perse flagged reads the label only "for the immediate information I am looking for" (Beverly Thomassian, by email, 2026-12-11, quoted with permission).

## Try it in five minutes

You need a Confluence Cloud site where you can install apps, with Rovo on (about 10 Rovo credits a reply in our runs). No settings, no keys.

1. **Install** with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=confluence) (a site admin installs it).
2. **Publish a page with this paragraph,** typed or pasted: "Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days. Discard the vial 30 days after it was taken out of the refrigerator." Seconds later, reload: the line under the title says two numbers don't match the label, both a patient risk.
3. **Click that line.** 30 days → the label says 20 days since version 5 (May 08, 2025). **Why** shows the label sentence before and after the change.
   ![Perse's popup on that page: 2 numbers don't match the label, both patient risk; 30 days, and the label says 20 days since version 5 (May 08, 2025).](docs/img/popup-two-places.png)
4. **Click "Ask the Perse agent in Rovo",** then send "Fix it." and "Apply it." Rovo's card names the page and the change; you confirm once, and both numbers change. The card says "FDA label version 11 (current; changed in version 5)" and quotes the page's sentence ([the run](results/card-live-2026-12-17.md)). Page history says "Perse: rozanolixizumab-noli 30 days -> 20 days, per FDA label version 11 (Oct 26, 2026) on DailyMed" ([the run](results/fix-both-ways-live-2026-12-16.md)). Without Rovo, **Use the label's 20 days** in the popup does the same.
   ![Rovo's confirm card, "Please review: Apply storage fix". Change: 30 days to 20 days in 2 places, according to FDA label version 11 (current; changed in version 5), quoting the page's sentence. Page: Rovo test 4: rozanolixizumab-noli vial.](docs/img/confirm-card.png)
5. **See a label change happen.** Apps → Perse → Label changes → **Replay** runs the daily watch on a real past change and flags a page again ([the run](results/replay-live-2026-12-12.md)). The list holds every storage number the FDA labels changed for the products Perse knows (34 changes in 24 products in the saved copy).

**Then try your own words,** or a whole space: Apps → Perse → pick a space → **Create the sample** writes six pages to check, one of them a real pharmacy's insulin chart typed as printed. **Ask Perse in Rovo: what is out of date here?** lists the space's wrong numbers, patient risk first, each with its page and label version.

More: [what each sample page shows](docs/MORE-WAYS.md#what-each-sample-page-shows) (15 of 15 numbers on the five made-up pages, against an answer key sealed before the sample existed), [from an agent outside Atlassian](docs/MORE-WAYS.md#from-an-agent-outside-atlassian-mcp), [from a Jira work item](docs/MORE-WAYS.md#from-a-jira-work-item), [on your whole site](docs/MORE-WAYS.md#on-your-whole-site).

## When a label changes

```mermaid
flowchart LR
    A["180 FDA labels<br/>Perse knows"] --> B["138 got 309<br/>new versions in 2026"]
    B --> C["4 changed a<br/>storage number"]
    C --> D["Only the pages that use<br/>a changed label are checked again"]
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

Label-alert services (for example LexisNexis Navigator) say that a label changed, not which of your pages repeat the old number. Perse reads DailyMed's new versions each day, compares them with the pages that use them, and re-checks only those. **It ran on real changes:** on Dec 14, 2026 DailyMed published new versions of five labels our test site uses; the next day's watch checked the five pages that use them again, out of about 650, with no one asking, and every number still matched or still waited for a person ([the run](results/label-watch-live-2026-12-15.md); [counts](results/label-churn-2026-12-12.md); [how it differs](docs/DETAILS.md#how-it-differs-from-label-tools-that-exist)).

## What it has found

- **A patient risk on a page updated in 2026:** [RxList's Rystiggo page](https://www.rxlist.com/rystiggo-drug.htm), the 30 days at the top of this README. Read again on 2026-12-15, it still said 30 ([archived copy](https://web.archive.org/web/20261215102601/https://www.rxlist.com/rystiggo-drug.htm); [results](results/sweep-2026-12-05.md)).
- **An educator corrected her chart** (top of this page). Of the first row Perse flagged, Apidra allowing 86 °F where the label says 77 °F, Beverly Thomassian of Diabetes Ed Services wrote: "You are absolutely correct. I will update the storage sheet" ([results](results/publisher-confirmation-2026-12-01.md), named with her permission). That row still sits under the 86 °F heading; we told her so.
- **Mayo Clinic's Simlandi page** said 14 days; the label has said 30 since July 2024. Mayo Clinic forwarded our report to Merative, which supplies the page's text and opened a case. The page still said 14 days on 2026-12-14 ([results](results/health-system-adalimumab-ryvk-2026-12-02.md), [re-check](results/recheck-2026-12-14.md)).
- **17 wrong numbers on public US charts,** sealed by hash before publication ([results](results/charts-sealed.md)). Most are stricter than the label, so good medicine is thrown away: an Enbrel syringe thrown away between day 14 and day 30 costs about $2,081 (NADAC, 2026-11-18). Two are looser, which puts patients at risk.
- **A real pharmacy chart, typed into Confluence as printed:** 20 right, 2 wrong, 3 sent to a person. A Toujeo pen's 42 days has been out of date since label version 10 (2018), which says 56 ([results](results/real-chart-live-2026-12-11.md)).

## Who gains what

| Who | Today | With Perse | Shown in |
|---|---|---|---|
| A help-centre agent answering pharmacists from a knowledge-base article | The article says what it said when written | Checked on publish and again when the label changes | [The JSM run](results/jsm-live-2026-12-15.md) |
| A content owner after a label update | Hunts for pages that repeat the old number | Only the pages behind that label are checked again | [Replay](results/replay-live-2026-12-12.md) |
| A reviewer who must show why a number changed | Asks who edited it and why | Page history and the audit page name the label version and who confirmed | [The fix](results/list-fix-live-2026-12-11.md) |
| A health-software team writing reminder specs | A pen's limit copied from the vial's row | "Wrong: patient risk: the pen's number is 10 days" | [The app spec](docs/img/app-spec.png) |

## Rovo and the Atlassian MCP server

- **The Perse agent** (`rovo:agent`, seven actions) answers a storage question from the label, checks a sentence, a page or a space, prepares fixes without changing anything, applies them after Rovo's confirm, and writes a chart. Its page answer says when the label watch last re-checked the page ([the run](results/agent-watch-line-live-2026-12-12.md)). Its review rules ship as a `rovo:skill` ([the run](results/rovo-skill-live-2026-12-12.md)).
- **With no one asking:** in an Automation flow, the agent checked a page after Perse's comment, prepared the fix and wrote it into a Jira work item 17 seconds later ([the run](results/automation-agent-step-2026-12-12.md)); in Jira, **Agents → Perse** checks the page a work item links to ([the run](results/jira-work-item-agent-2026-12-12.md)).
- **Any Rovo agent** can use four actions as tools in Rovo Studio ([the run](results/studio-reviewer-2026-12-11.md)); **outside agents** get the same four on the Atlassian MCP server (`rovo:mcp`), none of which changes a page, with an open [SKILL.md](skills/perse-label-check/SKILL.md) ([the run](results/live-production-2026-12-05.md)).

## What exists today, and what Perse adds

Atlassian's help names the most common reason AI answers go wrong, "the source information is incorrect" ([Atlassian](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-your-knowledge-base-to-improve-the-quality-of-ai-answers/)). The tools nearest to Perse ([Atlassian's in full](docs/DETAILS.md#atlassians-own-tools-in-full), [label tools](docs/DETAILS.md#how-it-differs-from-label-tools-that-exist)):

| What exists | What it does | What Perse adds |
|---|---|---|
| Content platforms drug makers buy, the nearest idea ([Docuvera](https://docuvera.com/?p=98318), read 2026-12-15) | "When a governed component is updated, the platform can flag dependent responses for review": answers have to be built from its own linked components | No links and nothing to rebuild: Perse reads the number out of an ordinary sentence in Confluence or JSM. It then dates the error: last right in label version 178, wrong since 180, and whether it was already wrong the day it was written |
| A Rovo agent in an automation rule ([Atlassian](https://support.atlassian.com/rovo/docs/agents-in-automations/)) | Reviews a page when it is published, or on a timer | A third trigger: a new FDA label version, which is when a right page becomes wrong |
| A list of approved values | Compares pages with values a team typed in and has to keep current | No list: the value comes from the FDA label, with the version and date that changed it |
| Verified pages | A person's tick that someone looked | The tick stays when the label changes; Perse says since which version the number is wrong |
| [ROVO-730](https://jira.atlassian.com/browse/ROVO-730), "Knowledge Source Freshness Monitoring for Rovo Agents" | A customer's request, "Gathering Interest" since April 2026 | Correctness for one kind of fact. The request's own words: "Freshness is not correctness." |

Asking Rovo works only when someone thinks to ask, and it can be out of date too: asked twice how long an Enbrel syringe keeps at room temperature, it said 14 days; the label has said 30 since July 2022 ([the run](results/live-clicks-2026-12-01.md), [details](docs/DETAILS.md#rovo-with-web-results-on-reviewing-the-same-charts)).

## Trust and limits

- **A person confirms every change,** saved as that person, so Confluence permissions and page history apply. Preparing a fix changes nothing, so a controlled page can go through your own approval first.
- **What leaves the site:** only calls to DailyMed, with label ids, version numbers and at most two words of a question; page text leaves Atlassian only if an administrator turns on the MCP tools, which Atlassian lists as not HIPAA-compliant ([Atlassian](https://support.atlassian.com/organization-administration/docs/use-rovo-for-hipaa-organizations/)), so HIPAA sites should use the Perse agent ([PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), [DECISIONS](docs/DECISIONS.md)).
- **Limits:** US FDA labels only, for 180 medicines (an administrator can add more from DailyMed). A number about any other medicine is not checked; the popup names that medicine. Perse reads how long a medicine keeps, how warm, whether it may be frozen, go back in the fridge, or be refrigerated or kept at room temperature once in use; not doses. A sentence about how long a medicine has already been out ("left out for 25 days") is not read as a limit; when its conclusion disagrees with the label, the sentence is called Wrong and a person rewrites it (no one-click fix). When DailyMed lacks an old label version, Perse says so and does not guess. Site views read at most 5,000 checked pages. The wrong numbers we found are on public web pages; the Confluence and JSM runs are on our test sites.

## How well it works

Unseen tests, written by another AI model from the labels and hashed before the run ([pages](results/outside-pages-2026-12-17/README.md), [sentences](results/outside-sentences-2026-12-17/README.md); no person has checked the expected answers):

| First run on | Wrong statements called wrong | Right ones called wrong | Of the wrong ones missed |
|---|---|---|---|
| 60 wiki pages, set 2 (FAQs, tables, call logs) | 79 of 108 | 2 of 73 | 12 sent to a person, 17 no answer |
| 60 wiki pages, set 1 | 62 of 101 | 1 of 68 | 16 to a person, 19 no answer, 4 called right |
| 120 single sentences | 38 of 53 | 2 of 67 | |

After fixing the causes: 91 of 108 on the set 2 pages, 53 of 53 on the sentences. Lines that set no limit (an old leaflet, time already out) flagged on the first run: 3 of 39 in set 2, 2 of 41 in set 1, plus 3 numbers in set 1 that the answer key did not list.

- `npm test`: 702 tests. Parser and label-history tests read 51 real FDA label files, and the Forge entry points run against fake Confluence, storage, queue and DailyMed.
- `npm run mutants`: breaks each of 1005 rules in a copy of the code ("a vial's number is not a pen's") and checks that a test fails each time. The last full run (641 rules then in the code, 2026-12-12) caught 638 of 641; two of the other 3 now have tests and are caught, and the third, on a message line no test reaches, is still listed as not caught ([DETAILS](docs/DETAILS.md#checks)).
- Open tests on real labels and ordinary wiki pages, and a pre-registered held-out run on public chart rows that failed its own bar (1 real miss), are in [DETAILS](docs/DETAILS.md#how-well-it-works-moved-from-the-readme-2026-12-13). No pharmacist has checked the chart rows yet; of the page owners we wrote to, one checked the label and agreed, and Mayo Clinic's supplier opened a case.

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

A Forge app for Confluence in Node.js 24 with UI Kit. `src/resolver/` reads a label (SPL XML) into storage lines with exact quotes; `src/page/` finds the numbers on a page, and `fix.js` changes one as a string edit that leaves markup alone; `src/app/labels.js` walks label versions (gallop back until one agrees, then bisect) and `src/history/` reads the result; `src/app/` holds the watch, overview, chart, audit, sample and Rovo actions.

Docs: [MORE WAYS](docs/MORE-WAYS.md) (MCP, Jira, the sample in full), [DETAILS](docs/DETAILS.md) (every feature), [EVIDENCE](docs/EVIDENCE.md) (every claim), [MCP and Rovo](docs/MCP-and-Rovo.md), [AUTOMATION](docs/AUTOMATION.md), [DECISIONS](docs/DECISIONS.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md).
