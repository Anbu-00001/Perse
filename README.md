# Perse

**Perse checks the medicine storage times in your Confluence pages and JSM help-centre articles against the FDA label. When one is wrong, you confirm and Rovo corrects it.**

A patient's vial has been out of the fridge for 25 days. [A public drug page](https://www.rxlist.com/rystiggo-drug.htm) updated in 2026 says it keeps for 30. The FDA label has said 20 since May 2025 ([label versions](results/sweep-2026-12-05.md)). We put that 30 into the help centre of our JSM test project: **Perse flagged all six copies as a patient risk 8 seconds after publishing, and one confirm in Rovo corrected all six** ([the run](results/jsm-vial-live-2026-12-15.md), where Rovo wrote the article from our answer to a test request).

![Three real screens: Rovo's article gives 30 days; Perse flags it as patient risk 8 seconds after publishing; after one confirm in Rovo the same step in the help centre says 20.](docs/img/jsm-vial-loop.png)

**One loop:**

1. **A page is published, or the FDA label changes.** Perse watches both.
2. **Perse reads each number** and the label sentence it should match, and finds the label version that changed it.
3. **The line under the page title gives the result:** right, wrong (waste or patient risk), or a person must check. If an administrator turns it on, Perse also comments on the page and mentions its owner.
4. **The Perse agent in Rovo prepares the fix.** You confirm on Rovo's card; only that number changes, saved as you, and page history names the label version.

**Who it is for:** teams that repeat the label's numbers: writers of medicine charts and drug answers, and help-centre and patient-support teams at pharmacy, telehealth, device and health-app companies. One wrong "days out of the fridge" throws away good medicine or puts a patient at risk.

**Built on Forge, with Rovo at the centre.** The Perse agent also answers questions, and one Automation rule lets it work with no one asking. Agents outside Atlassian get the same check through four read-only tools on the **Atlassian MCP server**. [Install it and see the loop in five minutes](#try-it-in-five-minutes): no settings, no keys.

**A publisher has corrected her chart because of it.** Perse flagged five rows of a diabetes educator's public insulin chart against their FDA labels. Seven days after our last note, her new edition had three of them right ([before and after](results/educator-chart-corrected-2026-12-16.md)); she agreed about the other two, and they are still to change. At her request the chart is not linked.

**It happens to the teams we build for.** A US public health plan's website still serves a list of refrigerated medicines from April 2020. Its numbers for Prolia and Xgeva, Enbrel and Sublocade were right that month: 14, 14 and 7 days. The FDA labels have since changed to 30 days, 30 days for most kinds, and 12 weeks. Nothing on the list shows it, and a patient who follows it throws good medicine away ([what Perse read, and what it got wrong](results/health-plan-list-2026-12-20.md)).

**How often it happens:** we checked 417 rows of public charts, and 17 rows in US charts were wrong ([how we counted](docs/DETAILS.md#how-well-it-works-moved-from-the-readme-2026-12-13); three more follow another country's label and are not counted). So were [4 of 32 storage pages](results/question-pages-2026-12-20.md) on one public question-and-answer site. In 2026, up to December 10, the 180 labels Perse reads got 309 new versions, and only four changed a storage number ([counts](results/label-churn-2026-12-12.md)). Perse checks again the pages behind every new version, so nobody has to find those four by hand.

**Someone outside our team has run it.** Sam (Modelpin for Jira), another Codegeist entrant, installed Perse on their own Confluence site. A minute after the sample was made, the call guide's 14 days was flagged, **Why** put the page's line next to both label lines ("which is what I'd want to see before changing a number"), and one confirm made it right ([Sam's notes, and what we changed](results/outside-install-2026-12-19.md)).

**What it covers:** 180 US medicines, nearly all of them kept in the fridge. It says so when a page names one it does not hold.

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
- **Where the wrong ones were.** On charts, drug pages, a health plan's list and [a patient organisation's travel page](results/health-plan-list-2026-12-20.md). On 17 consumer help pages from 13 companies we found none among the 65 statements Perse could settle; it called 2 wrong, and on reading neither was the page's fault ([survey](results/help-pages-2026-12-19.md)). A well-kept page is right until a label changes.

Nothing tells a writer to look again: an educator whose chart Perse flagged reads the label only "for the immediate information I am looking for" (Beverly Thomassian, by email, 2026-12-11, quoted with permission).

## Try it in five minutes

You need a Confluence Cloud site where you can install apps, with Rovo on (about 10 Rovo credits a reply in our runs). No settings, no keys.

1. **Install** with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=confluence) (a site admin installs it).
2. **Publish a page with this paragraph,** typed or pasted: "Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days. Discard the vial 30 days after it was taken out of the refrigerator." Seconds later, reload: the line under the title says two numbers don't match the label, both a patient risk.
3. **Click that line.** 30 days → the label says 20 days since version 5 (May 08, 2025). **Why** shows the label sentence before and after the change. Some answers add a narrower word; [the full list](docs/DETAILS.md#what-it-does) has all nine.
   ![Perse's popup on that page: 2 numbers don't match the label, both patient risk; 30 days, and the label says 20 days since version 5 (May 08, 2025).](docs/img/popup-two-places.png)
4. **Click "Ask the Perse agent in Rovo",** then send "Fix it." and "Apply it." Rovo's card names the page and the change; you confirm once, and both numbers change. The card says "FDA label version 11 (current; changed in version 5)" and quotes the page's sentence ([the run](results/card-live-2026-12-17.md)). Page history says "Perse: rozanolixizumab-noli 30 days -> 20 days, per FDA label version 11 (Oct 26, 2026) on DailyMed" ([the run](results/fix-both-ways-live-2026-12-16.md)). Without Rovo, **Use the label's 20 days** in the popup does the same.
   ![Rovo's confirm card, "Please review: Apply storage fix". Change: 30 days to 20 days in 2 places, according to FDA label version 11 (current; changed in version 5), quoting the page's sentence. Page: Rovo test 4: rozanolixizumab-noli vial.](docs/img/confirm-card.png)
5. **See a label change happen.** Apps → Perse → Label changes → **Replay** runs the daily watch on a real past change and flags a page again ([the run](results/replay-live-2026-12-12.md)). The list holds the storage numbers the FDA labels changed for the products Perse knows (34 changes in 24 products in the saved copy). Lines that give two numbers are left out.

**Then try your own words** in **Apps → Perse → Tools → Check any text,** or a whole space: on the same tab, pick a space and **Create the sample** writes six pages to check, one of them a real pharmacy's insulin chart typed as printed. **Ask Perse in Rovo: what is out of date here?** lists the space's wrong numbers, patient risk first, each with its page and label version.

More: [what each sample page shows](docs/MORE-WAYS.md#what-each-sample-page-shows) (15 of 15 numbers on the five made-up pages, against an answer key sealed before the sample existed), [from an agent outside Atlassian](docs/MORE-WAYS.md#from-an-agent-outside-atlassian-mcp), [from a Jira work item](docs/MORE-WAYS.md#from-a-jira-work-item), [on your whole site](docs/MORE-WAYS.md#on-your-whole-site).

## When a label changes

```mermaid
flowchart LR
    A["180 FDA labels<br/>Perse knows"] --> B["138 got 309<br/>new versions in 2026"]
    B --> C["Only the pages that use<br/>them are checked again"]
    C --> D["4 changed a storage number:<br/>those pages reopen"]
    D --> E["A person confirms;<br/>page history names the version"]
    classDef many fill:#DEEBFF,stroke:#0052CC,color:#172B4D
    classDef hit fill:#FFEBE6,stroke:#DE350B,color:#172B4D
    classDef ok fill:#E3FCEF,stroke:#00875A,color:#172B4D
    class A,B,C many
    class D hit
    class E ok
```

Label-alert services (for example LexisNexis Navigator) say that a label changed, not which of your pages repeat the old number. Perse reads DailyMed's new versions each day and re-checks only the pages that use them. **It ran on real changes:** on Dec 14, 2026 DailyMed published new versions of five labels our test site uses; the next day's watch checked the five pages that use them, out of about 650, with no one asking ([the run](results/label-watch-live-2026-12-15.md); [how it differs](docs/DETAILS.md#how-it-differs-from-label-tools-that-exist)).

## What it has found

- **A patient risk on a page updated in 2026:** [RxList's Rystiggo page](https://www.rxlist.com/rystiggo-drug.htm), the 30 days at the top of this README. Read again on 2026-12-15, it still said 30 ([archived copy](https://web.archive.org/web/20261215102601/https://www.rxlist.com/rystiggo-drug.htm); [results](results/sweep-2026-12-05.md)).
- **Question pages reviewed again and still wrong.** Drugs.com's answer to "How long can Enbrel be left unrefrigerated?" says 14 days. The label has said 30 for syringes and pens since July 2022, and the page was reviewed in May 2024 and May 2025 without the number changing. 4 of 32 such pages were wrong, read on 2026-12-20. Perse first called 11 lines wrong there that were not storage times; those are fixed ([all of it](results/question-pages-2026-12-20.md)).
- **An educator corrected three of five rows on her chart** (top of this page). Of the first row Perse flagged, Beverly Thomassian of Diabetes Ed Services wrote: "You are absolutely correct. I will update the storage sheet" ([results](results/publisher-confirmation-2026-12-01.md), named with her permission). That row still has the old temperature; we told her so.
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
- **With no one asking:** in an Automation flow, the agent checked a page after Perse's comment (off until an administrator turns on **Tell page owners**), prepared the fix and wrote it into a Jira work item 17 seconds later ([the run](results/automation-agent-step-2026-12-12.md)); in Jira, **Agents → Perse** checks the page a work item links to ([the run](results/jira-work-item-agent-2026-12-12.md)).
- **Any Rovo agent** can use four actions as tools in Rovo Studio ([the run](results/studio-reviewer-2026-12-11.md)); **outside agents** get the same four on the Atlassian MCP server (`rovo:mcp`), none of which changes a page, with an open [SKILL.md](skills/perse-label-check/SKILL.md) ([the run](results/live-production-2026-12-05.md)).

## What exists today, and what Perse adds

Atlassian's help names the most common reason AI answers go wrong, "the source information is incorrect" ([Atlassian](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-your-knowledge-base-to-improve-the-quality-of-ai-answers/)). The tools nearest to Perse ([Atlassian's in full](docs/DETAILS.md#atlassians-own-tools-in-full), [label tools](docs/DETAILS.md#how-it-differs-from-label-tools-that-exist)):

| What exists | What it does | What Perse adds |
|---|---|---|
| Content platforms drug makers buy, the nearest idea ([Docuvera](https://docuvera.com/?p=98318), read 2026-12-15) | "When a governed component is updated, the platform can flag dependent responses for review": answers must be built from its own linked components | Nothing to rebuild: Perse reads the number out of an ordinary sentence. It then dates the error (for Prolia's 14 days: last right in label version 178, wrong since 180) and says whether it was already wrong the day it was written |
| A Rovo agent in an automation rule ([Atlassian](https://support.atlassian.com/rovo/docs/agents-in-automations/)) | Reviews a page when it is published, or on a timer | A third trigger: a new FDA label version, which is when a right page becomes wrong |
| Page-audit apps on the Marketplace ([one listing](https://marketplace.atlassian.com/apps/2836392116/wikifix-for-confluence?hosting=cloud&tab=overview), read 2026-12-20) | Find "Pages that contradict each other"; a person approves each change. This listing also announces a check against your own source of truth, "coming soon" | When all six copies agree on the wrong number, nothing contradicts. Perse compares each with the FDA label, which is outside the wiki |
| Verified pages | A person's tick that someone looked | The tick stays when the label changes; Perse says since which version the number is wrong |

Asking Rovo works only when someone thinks to ask. Given the charts and web results, it found all 7 wrong numbers ([the run](results/arm-h-2026-12-11.md)). Asked twice without a chart how long an Enbrel syringe keeps at room temperature, it said 14 days; the label has said 30 since July 2022 ([the run](results/live-clicks-2026-12-01.md), [details](docs/DETAILS.md#rovo-with-web-results-on-reviewing-the-same-charts)).

## Trust and limits

- **A person confirms every change,** saved as that person, so Confluence permissions and page history apply. Preparing a fix changes nothing, so a controlled page can go through your own approval first.
- **What leaves the site:** only calls to DailyMed, with label ids, version numbers, at most two words of a question, and a product name an administrator types to add it; page text leaves Atlassian only if an administrator turns on the MCP tools, which Atlassian lists as not HIPAA-compliant ([Atlassian](https://support.atlassian.com/organization-administration/docs/use-rovo-for-hipaa-organizations/)), so a site under HIPAA should leave them off and ask its own compliance team about Perse's Rovo agent ([PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), [DECISIONS](docs/DECISIONS.md)).
- **Limits:** pages in English and US FDA labels only, for 180 medicines (an administrator can add more from DailyMed). Perse reads how long a medicine keeps, how warm, whether it may be frozen, go back in the fridge, or be refrigerated once in use; not doses. A number it finds but does not judge is named, so a person knows to read it ([what it names and why](docs/DETAILS.md#moved-from-the-readme-2026-12-20)). The wrong numbers we found are on public web pages; the Confluence and JSM runs are on our test sites.

## How well it works

Unseen tests, written by another AI model from the labels and hashed before the run ([pages](results/outside-pages-2026-12-17/README.md), [sentences](results/outside-sentences-2026-12-17/README.md); no person has checked the expected answers):

| First run on | Wrong statements called wrong | Right ones (or no limit) called wrong | Of the wrong ones missed |
|---|---|---|---|
| [60 wiki pages, set 3](results/outside-pages-2026-12-20/README.md) (2026-12-20, medicines drawn at random) | 48 of 107 | 1 of 86 | 33 sent to a person, 21 no answer, 5 called right |
| 60 wiki pages, set 2 (FAQs, tables, call logs) | 79 of 108 | 2 of 73 | 12 sent to a person, 17 no answer |
| 60 wiki pages, set 1 | 62 of 101 | 1 of 68 | 16 to a person, 19 no answer, 4 called right |
| 120 single sentences | 38 of 53 | 2 of 67 | |

Set 3 was the hardest: many of its lines are about infusion bags, pumps and mixed vials, where Perse asks a person. After fixing the causes: 59 of 107 on set 3, 91 of 108 on set 2, 53 of 53 on the sentences. Most right statements that still get no answer are rules such as "do not freeze"; Perse speaks up on those only when they disagree with the label ([the rest of the counts](docs/DETAILS.md#moved-from-the-readme-2026-12-20)).

- `npm test`: 840 tests. Parser and label-history tests read 51 real FDA label files, and the Forge entry points run against fake Confluence, storage, queue and DailyMed.
- `npm run mutants`: breaks each of 1370 rules in a copy of the code ("a vial's number is not a pen's") and checks that a test fails each time. The last full run (641 rules then in the code, 2026-12-12) caught 638 of 641; two of the other 3 now have tests and are caught, and the third, on a message line no test reaches, is still listed as not caught ([DETAILS](docs/DETAILS.md#checks)).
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
