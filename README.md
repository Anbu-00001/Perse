# Perse

**Perse checks the medicine storage times in your Confluence pages and JSM help-centre articles against the FDA label. When one is wrong, you confirm and Rovo corrects it.**

For teams that answer medicine questions from Confluence or Jira Service Management. Built on Forge, with a Rovo agent and four tools on the Atlassian MCP server. [Watch it in 2:37](https://youtu.be/moFaNiUfRrU), or [install it and see the loop in five minutes](#try-it-in-five-minutes). Sceptical? [Read this first](JUDGE.md).

Someone publishes a help article that says a Rystiggo vial keeps 30 days out of the fridge. **Eight seconds later Perse flags it as a patient risk: [the FDA label](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3c0eb8c2-c042-4954-b451-3baa77f5e6d1) has said 20 since May 2025. In Rovo chat, the Perse agent prepares the fix, and one confirm on its card corrects all six copies** ([the run](results/jsm-vial-live-2026-12-15.md): four Rovo messages, the article's draft included). In a later run, the help centre's virtual service agent, asked in a test chat, went from "either 20 or 30 days" to 20.

The 30 is real: [a public drug page](https://www.rxlist.com/rystiggo-drug.htm) updated in 2026 still gives it ([label versions](results/sweep-2026-12-05.md)). We put it into the help centre of our own JSM test project, where Rovo wrote the article from our answer to a test request.

![Three real screens: Rovo's article gives 30 days; Perse flags it as patient risk 8 seconds after publishing; after one confirm in Rovo the same step in the help centre says 20.](docs/img/jsm-vial-loop.png)

**Public pages have been corrected after it.** Four storage answers on Drugs.com were rewritten the day after we wrote to the site about them; one had given insulin pens 31 days where the labels say 14 and 10 ([before and after](results/question-pages-corrected-2026-12-21.md); the site has not told us why). A diabetes educator changed three rows of her public insulin chart after our notes. Another Codegeist entrant installed Perse on their own site and, without Rovo, corrected the sample page Perse makes there ([all three below](#what-it-has-found)).

**One loop:**

1. **A page is published, or the FDA label changes.** Perse watches both.
2. **Perse reads each number** and the label sentence it should match, and finds the label version that changed it.
3. **The line under the page title gives the result:** right, wrong (waste or patient risk), or "needs manual verification", which means a person must check. If an administrator turns it on, Perse also comments on the page and mentions its owner.
4. **The Perse agent in Rovo prepares the fix.** You confirm on Rovo's card; only that number changes, saved as you, and page history names the label version.

The agent also answers questions, and one Automation rule lets it work with no one asking. AI assistants outside Atlassian can ask Perse *before* they write a number, once an administrator turns those tools on: in our local test, all 30 pages written without Perse carried the old number, and all 28 written with its tools and skill file were right ([how](#rovo-and-the-atlassian-mcp-server)). Checking pages needs no keys and no settings.

**Who it helps, and how**

- **Help-centre and patient-support teams** read an article to a caller. With the vial's old 30 days, a patient may use medicine up to ten days past the label's limit. With an Enbrel syringe's old 14 days, the caller throws away on day 15 a syringe the label allows for 30: about $2,081 (NADAC price, 2026-11-18). Such teams use JSM: one pharmacy services company takes pharmacies' requests through a JSM portal ([Isos Technology](https://blog.isostech.com/pharmacy-services-leader-partners-with-isos-technology-to-optimize-jira-software-and-implement-jira-service-management)).
- **Health-software teams** copy the number into a spec, and then every user gets it. Medtronic's InPen app, for example, reminds patients to replace a cartridge after 28 days ([FAQ](https://www.minimed.com/en-us/support/product-support/inpen/faq)); the labels of the Humalog, NovoLog and Fiasp cartridges say 28 today. Such teams use Confluence: OpenLMIS, software for medicine supply, keeps its cold-chain rules in [a public one](https://openlmis.atlassian.net/wiki/spaces/OP/pages/112862028).
- **People who publish charts, medicine lists and drug answers.** This is where we found wrong numbers: 17 rows on US charts, out of 417 public rows we checked; [4 of 32 storage pages](results/question-pages-2026-12-20.md) on Drugs.com, before they were corrected (Perse called three wrong and sent one to a person); and [a telehealth company's article](results/telehealth-article-2026-12-21.md) of June 2026 that gives Ajovy 24 hours six times, where the label has said 7 days since October 2020.

None of the companies named here uses Perse ([what we looked for and did not find](docs/DETAILS.md#who-it-is-for)).

**How often it happens.** Most wrong numbers we found were wrong from the first day: at least 10 of the 17 chart rows ([how we counted](docs/DETAILS.md#how-well-it-works-moved-from-the-readme-2026-12-13)). Perse catches those seconds after publishing. On 17 help pages from 13 companies we found none ([survey](results/help-pages-2026-12-19.md)). A label changing under a right number is rarer: in 2026, up to December 10, the 180 labels Perse reads got 309 new versions, and four changed a storage number ([counts](results/label-churn-2026-12-12.md)). Nobody has to find those four by hand: Perse checks again the pages behind every new version.

**What it covers:** 180 US medicines, nearly all of them kept in the fridge. It says so when a page names one it does not hold.

Entered in Apps for Specialized Industries, and for the bonus prize Best app with Atlassian MCP.

## Try it in five minutes

You need a Confluence Cloud site where you can install apps. Rovo is optional: checking pages and the popup's one-click fix work without it. The Rovo steps (4 and on) need Rovo on (about 10 Rovo credits a reply in our runs).

1. **Install** with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=confluence) (a site admin installs it).
2. **Publish a page with this paragraph,** typed or pasted: "Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days. Discard the vial 30 days after it was taken out of the refrigerator." Seconds later, reload: the line under the title says two numbers don't match the label, both a patient risk.
3. **Click that line.** 30 days → the label says 20 days since version 5 (May 08, 2025). **Why** shows the label sentence before and after the change. Some answers add a narrower word; [the full list](docs/DETAILS.md#what-it-does) has all nine.
   ![Perse's popup on that page: 2 numbers don't match the label, both patient risk; 30 days, and the label says 20 days since version 5 (May 08, 2025).](docs/img/popup-two-places.png)
4. **Click "Ask the Perse agent in Rovo to fix it".** The button sends the request for you, and Rovo's card names the page and the change. You confirm once; reload, and both numbers say 20 ([the run](results/one-click-fix-live-2026-12-22.md)). If the agent answers without showing a card, reply "Apply it." The card says "FDA label version 11 (current; changed in version 5)" and quotes the page's sentence. Page history names the label version and its date ([the run](results/fix-both-ways-live-2026-12-16.md)). Without Rovo, **Use the label's 20 days** in the popup does the same.
   ![Rovo's confirm card, "Please review: Apply storage fix". Change: 30 days to 20 days in 2 places, according to FDA label version 11 (current; changed in version 5), quoting the page's sentence. Page: Rovo test 4: rozanolixizumab-noli vial.](docs/img/confirm-card.png)
5. **Have the owner told.** Apps → Perse → Settings → **Tell page owners.** From then on Perse comments on a page the moment it finds a wrong number and mentions the page's owner. It is off until an administrator turns it on. Pages written before the install are read when someone edits or opens them, or all at once with **Check every page.**
6. **See a label change happen.** Apps → Perse → Label changes → **Replay** runs the daily watch on a real past change and flags a page again ([the run](results/replay-live-2026-12-12.md)). The list holds the storage numbers the FDA labels changed for the products Perse knows (34 changes in 24 products in the saved copy). Lines that give two numbers are left out.

**Then try your own words** in **Apps → Perse → Tools → Check any text,** or a whole space: on the same tab, pick a space and **Create the sample** writes six pages to check, one of them a real pharmacy's insulin chart typed as printed. **Ask Perse in Rovo: what is out of date here?** lists the space's wrong numbers, patient risk first, each with its page and label version.

More: [what each sample page shows](docs/MORE-WAYS.md#what-each-sample-page-shows) (15 of 15 numbers on the five made-up pages, against an answer key sealed before the sample existed), [from an agent outside Atlassian](docs/MORE-WAYS.md#from-an-agent-outside-atlassian-mcp), [from a Jira work item](docs/MORE-WAYS.md#from-a-jira-work-item), [on your whole site](docs/MORE-WAYS.md#on-your-whole-site).

## The sceptic's questions

**"It checks a number against an FDA table. How is that better than Rovo?"** For one page, if you ask, Rovo can do it too: with web results on, it found all 7 wrong numbers in our test, the same 7 as Perse ([the run](results/arm-h-2026-12-11.md)). But a page that went out of date looks exactly like it did when it was right, so nobody asks. **Rovo can answer if you ask. Perse tells you when you did not know to ask.** (And there is no table: each label states its limits in its own sentences, by form, by opened or not, and by warmth.)

**"Then it runs every day. Doesn't that burn tokens?"** None. The daily check is ordinary code, not a language model:

| | Perse | Rovo asked to re-check every page, every day |
|---|---|---|
| **The daily check** | **0 AI credits** | One AI reply per page |
| **650 pages** | **0 credits** | **About 6,500 credits a day** (our estimate: 10 credits a reply, as Rovo's own debug view [showed](results/studio-reviewer-2026-12-11.md)) |
| **Pages read again** | Only those whose label has a new version: 5 of about 650 on Dec 15 ([the run](results/label-watch-live-2026-12-15.md)) | All of them |
| **Same page, same label** | The same answer every time | Can vary: asked twice about one medicine, it said "14 days" once and "confirm on label" once; the label says 63 ([the run](results/arm-e-2026-12-10.md)) |

**"When is it finished?"** The answer, seconds after you publish. The fix, when a person confirms it. The watch, never: in 2026 the 180 labels got 309 new versions up to December 10, and four changed a storage number. Someone has to notice those four.

Is the problem real, was the demo staged, how often is Perse wrong? [JUDGE.md](JUDGE.md) answers those too.

## When a label changes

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

Nothing on a page shows that its number went out of date. When a change makes the time shorter, as for this vial, the old number puts patients at risk. Most changes make it longer (32 of the 34 in Perse's label copy; of the other 2, one was undone two months later), and then the old number throws good medicine away.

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

Label-alert services (for example LexisNexis Navigator) say that a label changed, not which of your pages repeat the old number ([how Perse differs](docs/DETAILS.md#how-it-differs-from-label-tools-that-exist)). **The watch ran on real changes:** on Dec 14, 2026 DailyMed published new versions of five labels our test site uses; the next day Perse checked the five pages that use them, out of about 650, with no one asking ([the run](results/label-watch-live-2026-12-15.md)).

## What it has found

- **An educator corrected her chart.** Perse flagged five rows of the public insulin chart of Beverly Thomassian (Diabetes Ed Services) against their FDA labels. Of the first she wrote: "You are absolutely correct. I will update the storage sheet" ([results](results/publisher-confirmation-2026-12-01.md), named with her permission). Seven days after our last note, her new edition had three of the five right ([before and after](results/educator-chart-corrected-2026-12-16.md)). She agreed about the other two, which are still to change. At her request the chart is not linked.
- **Someone outside our team ran it.** Sam (Modelpin for Jira), another Codegeist entrant, installed Perse on their own Confluence site, which had no Rovo. A minute after the sample was made, the call guide's 14 days was flagged, **Why** put the page's line next to both label lines, and one confirm made it right ([Sam's notes, and what we changed](results/outside-install-2026-12-19.md)).
- **A list that was right when written.** A US public health plan's website still serves a list of refrigerated medicines that a clinical publisher wrote in April 2020. Its 14 days for Prolia, Xgeva and Enbrel and 7 days for Sublocade were right that month. The FDA labels now say 30 days (for Enbrel, 30 for most kinds) and 12 weeks. Nothing on the list shows it, and a patient who follows it throws good medicine away ([what Perse read, and what it got wrong](results/health-plan-list-2026-12-20.md)).
- **The customer's AI answer follows the page, right or wrong.** When we added a second article with the old 30 days, JSM's AI answer told our test chat "either 20 or 30 days". A minute after Perse's fix it said 20 ([run 8](results/jsm-vial-live-2026-12-15.md#run-8-perse-21180-does-the-customers-ai-answer-follow-the-page-and-perses-fix-request-phst-6-page-7176209)). Run again on camera on Dec 22, it said "up to 30 days", then "up to 20 days" ([the film's run](results/film-run-live-2026-12-22.md)).
  ![JSM's AI answer in its test chat before Perse's fix: "either 20 or 30 days"; a minute after: 20 days.](docs/img/ai-answer-before-after.png)
- **Reviewed twice and still wrong, until someone compared it with the label.** Drugs.com's answer to "How long can Enbrel be left unrefrigerated?" said 14 days. The label has said 30 for syringes and pens since July 2022, and the page was reviewed in May 2024 and May 2025 without the number changing. On 2026-12-21, the day after our note, it said 30 ([before and after](results/question-pages-corrected-2026-12-21.md); [all 32 pages, and what Perse got wrong there](results/question-pages-2026-12-20.md)).
- **17 wrong numbers on public US charts,** sealed by hash before publication ([results](results/charts-sealed.md)); two are from an older edition of the educator's chart and two from the health plan's list. Most are stricter than the label, so good medicine is thrown away. Two are looser, which puts patients at risk.

## Who gains what

| Who | Today | With Perse | Shown in |
|---|---|---|---|
| A help-centre agent answering pharmacists from a knowledge-base article | The article says what it said when written | Checked on publish and again when the label changes | [The JSM run](results/jsm-live-2026-12-15.md) |
| A content owner after a label update | Hunts for pages that repeat the old number | Only the pages behind that label are checked again | [Replay](results/replay-live-2026-12-12.md) |
| A reviewer who must show why a number changed | Asks who edited it and why | Page history and the audit page name the label version and who confirmed | [The fix](results/list-fix-live-2026-12-11.md) |
| A health-software team writing reminder specs | A pen's limit copied from the vial's row | "Wrong: patient risk: the pen's number is 10 days" | [The app spec](docs/img/app-spec.png) |

## Rovo and the Atlassian MCP server

- **An assistant that asks before it writes** (`rovo:mcp`). We gave three AI models a storage sheet with one old number and asked for a Confluence page, never mentioning Perse. Without Perse, 30 of 30 pages said 30 days. With Perse's tools and a short [skill file](skills/ask-perse-before-writing/SKILL.md) that says to ask first, all 28 completed runs asked, were told "Do not repeat it: the label says 20 days", and wrote 20. With the tools but no skill file, Claude never asked. Those were [local runs](results/mcp-ask-first-2026-12-22/README.md) with a stand-in for Confluence; [one pair ran on Atlassian's real server](results/mcp-ask-first-live-2026-12-22.md), where a second client, opencode with a Qwen model, [got the same check](results/live-doc-and-second-client-2026-12-22.md). Try the check without a site: `node scripts/mcp-local.js --say "Rystiggo vial: 30 days at room temperature"`.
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

- **The first run was not clean.** The eight-second run at the top was our third; the first two showed us bugs, which we fixed ([all runs](results/jsm-vial-live-2026-12-15.md)).
- **A person confirms every change,** saved as that person, so Confluence permissions and page history apply. In the runs linked here, an AI browser agent did the clicking on the builder's instructions. Preparing a fix changes nothing, so a controlled page can go through your own approval first.
- **What leaves the site:** only calls to DailyMed, with label ids, version numbers, at most two words of a question, and a product name an administrator types to add it; page text leaves Atlassian only if an administrator turns on the MCP tools, which Atlassian lists as not HIPAA-compliant ([Atlassian](https://support.atlassian.com/organization-administration/docs/use-rovo-for-hipaa-organizations/)), so a site under HIPAA should leave them off and ask its own compliance team about Perse's Rovo agent ([PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), [DECISIONS](docs/DECISIONS.md)).
- **Limits:** pages in English and US FDA labels only, for 180 medicines (an administrator can add more from DailyMed). Perse reads how long a medicine keeps, how warm, whether it may be frozen, go back in the fridge, or be refrigerated once in use; not doses. A number it finds but does not judge is named, so a person knows to read it ([what it names and why](docs/DETAILS.md#moved-from-the-readme-2026-12-20)). The wrong numbers we found are on public web pages; the Confluence and JSM runs are on our test sites.

## How well it works

Unseen tests, written by another AI model from the labels and hashed before the run ([pages](results/outside-pages-2026-12-17/README.md), [sentences](results/outside-sentences-2026-12-17/README.md); no person has checked the expected answers):

| First run on | Wrong statements called wrong | Right ones, or lines with no limit, called wrong | Of the wrong ones missed |
|---|---|---|---|
| [40 wiki pages, set 4](results/outside-pages-2026-12-21/README.md) (2026-12-21, medicines drawn at random) | 37 of 61 | 1 of 85 | 14 sent to a person, 10 no answer, none called right |
| [60 wiki pages, set 3](results/outside-pages-2026-12-20/README.md) (2026-12-20, medicines drawn at random) | 48 of 107 | 3 of 137 | 33 sent to a person, 21 no answer, 5 called right |
| 60 wiki pages, set 2 (FAQs, tables, call logs) | 79 of 108 | 5 of 112 | 12 sent to a person, 17 no answer |
| 60 wiki pages, set 1 | 62 of 101 | 3 of 109 | 16 to a person, 19 no answer, 4 called right |
| 120 single sentences | 38 of 53 | 2 of 67 | |

Set 3 was the hardest: many of its lines are about infusion bags, pumps and mixed vials, where Perse often asks a person. After fixing the causes: 45 of 61 on set 4, 59 of 107 on set 3, 90 of 108 on set 2, 53 of 53 on the sentences ([the rest of the counts](docs/DETAILS.md#moved-from-the-readme-2026-12-20)).

- `npm test`: 925 tests. Parser and label-history tests read 51 real FDA label files, and the Forge entry points run against fake Confluence, storage, queue and DailyMed.
- `npm run mutants`: breaks each of 1661 rules in a copy of the code ("a vial's number is not a pen's") and checks that a test fails each time. Each rule was run when it was added; [the last run of all rules at once was of 641, and missed three](docs/DETAILS.md#checks).
- No pharmacist has checked the chart rows yet; of the page owners we wrote to, one checked the label and agreed, and Mayo Clinic's supplier opened a case. More tests, one of which failed its own bar, are in [DETAILS](docs/DETAILS.md#how-well-it-works-moved-from-the-readme-2026-12-13).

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

Docs: [JUDGE](JUDGE.md) (the hard questions), [MORE WAYS](docs/MORE-WAYS.md) (MCP, Jira, the sample in full), [DETAILS](docs/DETAILS.md) (every feature), [EVIDENCE](docs/EVIDENCE.md) (every claim), [MCP and Rovo](docs/MCP-and-Rovo.md), [AUTOMATION](docs/AUTOMATION.md), [DECISIONS](docs/DECISIONS.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md).
