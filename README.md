# Perse

**Perse checks medicine storage times and temperatures in Confluence and JSM articles against the FDA label, on publish and whenever the label changes. It names the label version that made a number wrong, and its Rovo agent fixes it once you confirm.**

Say a patient's vial has been out of the fridge for 25 days. [A public drug page](https://www.rxlist.com/rystiggo-drug.htm) says it is still good, up to 30 days. The FDA label says to discard it after 20, and has since May 2025 ([label versions](results/sweep-2026-12-05.md)). In our JSM test project we answered a test request with the page's 30 days, and Rovo turned it into a help-centre article. **Perse flagged all six copies as a patient risk 8 seconds after publishing. One confirm in Rovo, and the Perse agent changed all six;** the help centre now says 20 ([the run](results/jsm-vial-live-2026-12-15.md); the same loop on a Prolia article: [run](results/jsm-live-2026-12-15.md)).

![Three real screens: Rovo's article gives 30 days; Perse flags it as patient risk 8 seconds after publishing; after one confirm in Rovo the help centre says 20.](docs/img/jsm-vial-loop.png)

**One loop, built on Forge:** a page is published, or DailyMed publishes a new label version (page events, a queue, a daily scheduled trigger) → Perse checks each number and names the label version that changed it → the **Perse agent in Rovo** (`rovo:agent`, seven actions, a `rovo:skill`) prepares the fix and applies it after Rovo's confirm card, saved as you, with the label version in page history. An **Automation** rule runs the agent with no one asking; four read-only tools on the **Atlassian MCP server** (`rovo:mcp`, an open [SKILL.md](skills/perse-label-check/SKILL.md)) give outside agents the same check. **There is no list of approved values to keep:** Perse reads the label itself, so it finds the page nobody edited when the label changed.

**Who it is for:** help-centre and patient-support teams at pharmacies, telehealth, device and health-app companies whose articles repeat label numbers. Drug makers' own pages were right in our test (0 of 37 numbers wrong); the copies were not.

**Atlassian's AI sees the conflict; Perse settles it.** When we added a second article with the old 30 days, JSM's AI answer told our test chat "either 20 or 30 days" and recommended "checking the specific prescribing information". A minute after Perse's fix it said 20 ([run 8](results/jsm-vial-live-2026-12-15.md#run-8-perse-21180-does-the-customers-ai-answer-follow-the-page-and-perses-fix-request-phst-6-page-7176209)).

![JSM's AI answer in its test chat before Perse's fix: "either 20 or 30 days"; a minute after: 20 days.](docs/img/ai-answer-before-after.png)

Entered in Apps for Specialized Industries, Best Agents (Rovo) and Best app with Atlassian MCP. Jira's **Agents** panel runs the same agent on a work item ([run](results/jira-work-item-agent-2026-12-12.md)).

![Animated tour: Perse flags the sample's Prolia "14 days", finds label version 180 changed it to 30, a confirm in Rovo fixes it, and a label change flags a page again.](docs/img/tour.gif)

<sub>The tour is drawn from Perse's real output on the sample page; Rovo's confirm card in it is a real screenshot ([video](docs/img/tour.mp4), [how it is made](scripts/regen-tour.sh)).</sub>

## The problem: numbers get copied wrong, and labels change

Two things go wrong, and nothing on the page shows either. **Numbers are copied wrong:** most chart numbers match the label (we checked 417 rows on public charts), but of 17 wrong numbers on public US charts, at least 10 were wrong the day the chart was written ([results](results/stale-age-2026-12-12.md); [sealed list](results/charts-sealed.md)), so Perse checks when a page is published. **Right numbers go out of date:** 4 of the 180 labels Perse reads changed a storage number in 2026 ([counts](results/label-churn-2026-12-12.md)), so it checks again when a label changes. Most changes make the time longer (32 of the 35 in Perse's label copy), so most old numbers throw good medicine away; the other 3 made it shorter, and an old number then puts patients at risk.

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

A health plan's chart, printed April 2020, still says 14 days ([results](results/stale-age-2026-12-12.md)). When a label changes, a team working from documents finds the answers that repeat it "by title or recollection", writes a vendor of medical-information software ([Docuvera](https://docuvera.com/?p=98318)). Nothing tells a writer to look again: an educator whose chart Perse flagged reads the label only "for the immediate information I am looking for" (Beverly Thomassian, by email, 2026-12-11, quoted with permission).

## Try it in ten minutes

![The loop on the sample's Prolia page: flagged on publish, confirmed in Rovo's card, history names label version 186, replay of version 178 to 180.](docs/img/loop.png)

**What you need:** a Confluence Cloud site where you can install apps. Steps 1 to 6 need no settings or keys; the Rovo chat in steps 3 and 5 needs Rovo on for the site and uses its Rovo credits (about 10 a reply in our runs). Step 7 needs an organisation or site admin, and step 8 a second install, in Jira. If DailyMed publishes a newer label version after December 2026, Perse names that one instead of the versions below.

**One minute, after installing:** paste "Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days. Discard the vial 30 days after it was taken out of the refrigerator." into any page and publish. Seconds later the line under the title says two numbers don't match the label, both a patient risk.

1. **Install** with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=confluence) (a site admin installs it).
2. **Apps → Perse → Try it on a sample: pick a space, then Create the sample.** (On a new site it is at the top of the page; once pages have been checked it moves under Tools.) Perse writes a parent page and six pages under it, five for a made-up company (each says it is fictional and not medical advice; the medicines and labels are real) and one real pharmacy's insulin chart typed as printed, and checks them.
3. **Click "Ask Perse in Rovo: what is out of date here?"**, the button that appears under the sample. Rovo opens with the question sent, and the Perse agent lists the wrong numbers in the space, worst first, each with its page and label version. Asked while sample pages are still being checked, the agent says how many and asks you to try again in a minute.
   ![The Perse agent in Rovo lists the space's wrong numbers, patient risk first. Our test space also held earlier test pages, so this list is longer than a fresh sample's.](docs/img/space-answer.png)
4. **Open the sample's "Acme call guide CG-07" and click Perse under its title** (panel 1): the same check, there on every page for every reader without asking. The first line says whether the page was wrong from the day it was written. Each number gets one of three kinds of answer: **Right**; **Wrong: waste** or **Wrong: patient risk**, with the label version that changed it; or a question for a person: **Which one?** (a name several products share), **See the label** (Perse quotes the label sentence that settles it) or **Needs Manual Verification**. Two are notes, not checks: **Beyond the label (stated)**, when the page names its own source, and a person's own marks, **Wrong** or **Not a drug number**. Across the sample:

   | Number on a sample page | What the popup shows |
   |---|---|
   | Enbrel 14 days, Prolia 14 days (until step 5 fixes it) | **Wrong: waste**: the labels say 30, with the version that changed it |
   | Humulin 70/30 KwikPen 31 days | **Wrong: patient risk**: the pen's number is 10 days; 31 is the vial's |
   | Apidra up to 86°F | **Wrong: patient risk**: warmer than the label allows |
   | "Lantus and Toujeo pens: 28 days" | **Needs Manual Verification**: right for Lantus, wrong for Toujeo; give each product its own number (a person marks it Checked: right or wrong) |
   | Humira 30 days from made-up "data on file" | **Beyond the label (stated)**, as the page says |
   | Six other numbers | **Right** |
   | Enrolment, shipping and refill days | Nothing: not storage numbers |

   That is 15 of 15 against an answer key whose hash was committed before the sample existed ([drill/acme-key.json](drill/acme-key.json); graded live again on 2026-12-14: [results](results/sample-grade-live-2026-12-14.md)). **Why** shows the label versions read, the last that agreed and the first that changed. On the Prolia page, before the fix:

   ![Why on the Prolia page: the page's sentence, the label at version 178 (14 days) and version 180 (30 days), versions read v175 to v186.](docs/img/cg07-why.png)
5. **Back in Rovo, send "Fix the Prolia call guide." and then "Apply it."** Rovo's confirm card (panel 2) comes first and names the page and the change ([the card today](results/fix-both-ways-live-2026-12-16.md)); after you confirm, Perse checks the sentence against the label again, changes only that number, and saves as you ([the run](results/rovo-first-live-2026-12-15.md)). The page history (panel 3) says "Perse: Prolia 14 days -> 30 days, per FDA label version 186 (Jul 07, 2026) on DailyMed". Version 186 is today's label; version 180 is the one that changed the number. Without Rovo, **Use the label's 30 days** in the popup does the same.
6. **Apps → Perse → Label changes → Replay** (panel 4) runs the daily label watch on a real past change, marked as a replay ([the run](results/replay-live-2026-12-12.md)). **Label changes** lists every storage number the FDA labels changed for the products Perse knows (35 changes in 24 products in the saved copy), with both label sentences and the pages here that still give the old number; **Needs attention** lists every number to look at on the pages you can open.
7. **From an agent outside Atlassian** (optional; an admin turns it on once). In Atlassian Administration: **Apps → Sites**, your site, **Connected apps**, **View app details** for Perse, **Tools**, **Enable tools**. Connect your agent to `https://mcp.atlassian.com/forge/c751eaef-f63f-4eb8-91d5-5c297643e384`, give it [SKILL.md](skills/perse-label-check/SKILL.md), and send "Check with Perse: a Prolia prefilled syringe can be kept at room temperature for up to 14 days." Expect "Wrong: waste", "the label says 30 days (label version 186, Jul 07, 2026)" and "changed in version 180 (May 12, 2025)" ([the run](results/mcp-check-live-2026-12-15.md)).
8. **From a Jira work item** (optional). Install Perse in Jira on the same site with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=jira), put a sample page's link in a work item's description, then open **Agents → Perse** on it. It checks the page and offers the fix; the first answer can take a minute ([the run](results/jira-work-item-agent-2026-12-12.md)).

On your own pages, an administrator clicks **Check every page** once; after that each page is checked on publish and when its label changes. A person confirms every change; Perse gives no medical advice.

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

- **A real pharmacy chart, typed into Confluence as printed:** 20 right, 2 wrong, 3 sent to a person. A Toujeo pen's 42 days has been out of date since label version 10 (2018), which says 56 ([results](results/real-chart-live-2026-12-11.md)).
- **17 wrong numbers on public US charts,** sealed by hash before publication ([results](results/charts-sealed.md)). Most are stricter than the label, so good medicine is thrown away: an Enbrel syringe thrown away between day 14 and day 30 costs about $2,081 (NADAC, 2026-11-18). Two are looser, which puts patients at risk. All 5 charts whose publishers we wrote to were unchanged on 2026-12-14, 17 days after our notes ([results](results/recheck-2026-12-14.md)).
- **A publisher confirmed one:** Beverly Thomassian of Diabetes Ed Services, on an Apidra chart that allowed 86 °F where the label says 77 °F: "You are absolutely correct. I will update the storage sheet" ([results](results/publisher-confirmation-2026-12-01.md), named with her permission).
- **And corrected her chart:** Perse then found three more rows in it that did not match their labels (two insulin vials allowed up to 86 °F where the labels say 77 °F, and one said 42 days where the label says 31). We told her on Dec 8, 2026. Her new edition, put online on Dec 15, corrects all three ([results](results/educator-chart-corrected-2026-12-16.md)).
- **Mayo Clinic's Simlandi page** said 14 days when read on 2026-12-02; the label has said 30 since July 2024. Mayo Clinic forwarded our report to Merative, which supplies the page's text, and Merative opened a case ("Simlandi Storage Duration (14 vs. 30 Days)"). The page still said 14 days on 2026-12-14 ([results](results/health-system-adalimumab-ryvk-2026-12-02.md), [re-check](results/recheck-2026-12-14.md)).
- **A patient risk on a page updated in 2026:** [RxList's Rystiggo page](https://www.rxlist.com/rystiggo-drug.htm) gives the vials 30 days at room temperature; the label cut that to 20 in May 2025 (version 5) and still says 20. Read again on 2026-12-15, the page still said 30 ([archived copy](https://web.archive.org/web/20261215102601/https://www.rxlist.com/rystiggo-drug.htm); [results](results/sweep-2026-12-05.md)).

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
- **Any Rovo agent** can use four actions as tools in Rovo Studio ([the run](results/studio-reviewer-2026-12-11.md)); **outside agents** get the same four on the Atlassian MCP server (`rovo:mcp`), none of which changes a page, with an open [SKILL.md](skills/perse-label-check/SKILL.md) ([the run](results/live-production-2026-12-05.md); step 7 above).

![Rovo Chat with the Perse agent on the pharmacy chart: Toujeo 42 days is Wrong: waste, the label says 56 days since version 10 (2018)](docs/img/real-chart-agent.png)

## What exists today, and what Perse adds

Atlassian's help names the most common reason AI answers go wrong, "the source information is incorrect" ([Atlassian](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-your-knowledge-base-to-improve-the-quality-of-ai-answers/)). The tools nearest to Perse ([Atlassian's in full](docs/DETAILS.md#atlassians-own-tools-in-full), [label tools](docs/DETAILS.md#how-it-differs-from-label-tools-that-exist)):

| What exists | What it does | What Perse adds |
|---|---|---|
| Content platforms drug makers buy, the nearest idea ([Docuvera](https://docuvera.com/?p=98318), read 2026-12-15) | "When a governed component is updated, the platform can flag dependent responses for review": answers have to be built from its own linked components | No links and nothing to rebuild: Perse reads the number out of an ordinary sentence in Confluence or JSM. It then dates the error: last right in label version 178, wrong since 180, and whether it was already wrong the day it was written |
| A Rovo agent in an automation rule ([Atlassian](https://support.atlassian.com/rovo/docs/agents-in-automations/)) | Reviews a page when it is published, or on a timer | A third trigger: a new FDA label version, which is when a right page becomes wrong |
| A list of approved values | Compares pages with values a team typed in and has to keep current | No list: the value comes from the FDA label, with the version and date that changed it |
| Verified pages | A person's tick that someone looked | The tick stays when the label changes; Perse says since which version the number is wrong |
| [ROVO-730](https://jira.atlassian.com/browse/ROVO-730), "Knowledge Source Freshness Monitoring for Rovo Agents" | A customer's request, "Gathering Interest" since April 2026 | Correctness for one kind of fact. The request's own words: "Freshness is not correctness." |

Asking Rovo works only when someone thinks to ask, and nobody asks about a page that looked right when it was written ([details](docs/DETAILS.md#rovo-with-web-results-on-reviewing-the-same-charts)).

## Trust and limits

- **A person confirms every change,** saved as that person, so Confluence permissions and page history apply. Preparing a fix changes nothing, so a controlled page can go through your own approval first.
- **What leaves the site:** only calls to DailyMed, with label ids, version numbers and at most two words of a question; page text leaves Atlassian only if an administrator turns on the MCP tools, which Atlassian lists as not HIPAA-compliant ([Atlassian](https://support.atlassian.com/organization-administration/docs/use-rovo-for-hipaa-organizations/)), so HIPAA sites should use the Perse agent ([PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), [DECISIONS](docs/DECISIONS.md)).
- **Limits:** US FDA labels only; durations and room-temperature limits, not doses. When DailyMed lacks an old label version, Perse says so and does not guess. Site views read at most 5,000 checked pages. No public source shows a real team's own pages: our examples are public web pages, and the Confluence and JSM runs are on our test sites.

## How well it works

- `npm test`: 634 tests. Parser and label-history tests read 51 real FDA label files, and the Forge entry points run against fake Confluence, storage, queue and DailyMed.
- `npm run mutants`: breaks each of 814 rules in a copy of the code ("a vial's number is not a pen's") and checks that a test fails each time. The last full run (641 rules then in the code, 2026-12-12) caught 638; one rule, on a message line no test reaches, is still listed as not caught ([DETAILS](docs/DETAILS.md#checks)).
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

Docs: [DETAILS](docs/DETAILS.md) (every feature), [EVIDENCE](docs/EVIDENCE.md) (every claim), [MCP and Rovo](docs/MCP-and-Rovo.md), [AUTOMATION](docs/AUTOMATION.md), [DECISIONS](docs/DECISIONS.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md).
