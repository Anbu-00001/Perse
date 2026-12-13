# Perse

**Medicine storage numbers in Confluence and JSM knowledge-base pages, checked against the FDA label when written and whenever it changes.**

**Who it is for:** patient-support and medical-information teams at drug, device and health-software companies. Their Confluence and JSM knowledge-base pages repeat numbers from FDA labels ("Prolia: 14 days at room temperature"), and Rovo answers from those pages.

**The problem:** labels change, and copied pages do not. A chart on a health plan's website, dated April 2020, matched Prolia's label: 14 days. In May 2025 the label changed to 30 days, and the chart still says 14 ([results](results/stale-age-2026-12-12.md)). Most copies are wrong from the start: of 17 wrong numbers we found on public US charts, at least 10 gave a number the label had already changed when the page was written ([results](results/charts-sealed.md)). Old numbers reach Atlassian too: in our JSM test, Rovo turned a resolved request that repeated the 14 days into a help-centre article, and Perse flagged its three numbers 6 seconds after it was published ([the run](results/jsm-pharmacy-kb-live-2026-12-12.md); the request was ours).

**What you do in ten minutes** ([steps](#try-it-in-ten-minutes); [evidence for every claim](docs/EVIDENCE.md)):
1. **Apps → Perse → Create the sample.** Perse writes six short pages and checks them; its message links the one to open first.
2. **Click Perse under the page title.** Each number is Right, Wrong (waste or patient risk) or Needs Manual Verification, with the label sentence and the version that changed it.
3. **Click "Use the label's 30 days", then confirm.** Perse checks the sentence again, changes only that number, and saves as you.
4. **Open the page history.** The version note names the FDA label version and its date.
5. **Or let Rovo do it:** on another wrong page, **Ask the Perse agent in Rovo**, then "Fix it." and "Apply it.": Rovo shows its confirm card, and the same change and history note follow ([the run](results/rovo-agent-fix-live-2026-12-12.md)).

**When a label changes:** labels change often (in 2026, 138 of 180 labels Perse knows got 309 new versions, and 4 of those changed a storage number; the saved copy holds 35 storage changes in 24 products). Perse reads DailyMed's new label versions every day and re-checks only the pages behind them; the byline says why (**Label changes → Replay** shows it on a real past change, marked as a replay).

**Where Rovo comes in:** every Perse popup has **Ask the Perse agent in Rovo**. The agent (seven actions and a `rovo:skill`) checks the page, prepares the fix, and applies it after Rovo asks you to confirm. Optionally, an Automation rule hands Perse's comment to the agent, which writes the fix into a Jira work item with no one asking (17 seconds live; [setup](docs/AUTOMATION.md)). Outside agents get the same checks through four Atlassian MCP tools (`rovo:mcp`). A person confirms every change; Perse gives no medical advice.

## How it works

![The loop on the sample's Prolia call guide. 1: on publish, 14 days was right for the March 2024 label the page cites; the label says 30 days since version 180. 2: after a confirm, only that number changed. 3: the page history note names FDA label version 186. 4: a replay of the real label change (version 178 to 180) checks a page again. Taken with generic names on (Settings), so Prolia shows as denosumab (DailyMed label 49e5); a new install shows Prolia](docs/img/loop.png)

Real screens from the sample's first page, a call guide that copied Prolia's storage time from the March 2024 label: right then, out of date since version 180 (May 2025). Checked on publish, one number changed after a confirm, the label version in the page history, and the re-check when the label changes (shown as a replay of that real change, because DailyMed publishes on its own schedule; [the run](results/sample-prolia-live-2026-12-12.md)). These screens were taken with **Settings → Show medicines by generic name** on, so Prolia appears as "denosumab (DailyMed label 49e5)"; it is off on a new install.

## Try it in ten minutes

You need a Confluence Cloud site where you can install apps. Perse needs no settings or keys: it reads DailyMed, the US National Library of Medicine's public label site. If DailyMed has published a newer label version since December 2026, Perse names that version instead of the ones below.

1. **Install** with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=confluence) (a site admin installs it).
2. **Make the sample.** **Apps → Perse → Create the sample**, in a space you can write to. It writes six short pages: five of the kinds a patient-support or medical-information team writes, for a made-up company (each says it is fictional and not medical advice; the medicines and labels are real), and a real pharmacy insulin chart typed as printed. Its message links the page to open first ([the run](results/sample-start-here-2026-12-12.md)).
3. **Read the verdicts.** Open a page and click **Perse** under its title:

   | Number on a sample page | What the popup shows |
   |---|---|
   | Enbrel 14 days, Prolia 14 days | **Wrong: waste**: the labels say 30, with the version that changed it |
   | Humulin 70/30 KwikPen 31 days | **Wrong: patient risk**: the pen's number is 10 days; 31 is the vial's |
   | Apidra up to 86°F | **Wrong: patient risk**: warmer than the label allows |
   | "Lantus and Toujeo pens: 28 days" | **Which one?**: right for Lantus, wrong for Toujeo, so a person splits the line |
   | Humira 30 days from made-up "data on file" | **Beyond the label (stated)**, as the page says |
   | Six other numbers | **Right** |
   | Enrolment, shipping and refill days | Nothing: not storage numbers |

   **Why** shows the label versions read, the last one that agreed and the first that changed, each with its sentence:

   ![Why on the Prolia call guide: right for the March 2024 label the page cites (versions 177, 178); changed to 30 days by version 180 (May 12, 2025); label versions read v175 v178 green, v180 to v186 red](docs/img/cg07-why.png)

   That is 15 of 15 against an answer key whose hash was committed before the sample existed ([drill/acme-key.json](drill/acme-key.json)), against the saved label files and live. The real chart's result is in [What it has found](#what-it-has-found).
4. **Fix one.** **Use the label's 30 days → Change it.** The page now says 30 days (the line under the title updates when you reload). The page history keeps the old version, with a note naming the label version.
5. **See the whole site.** Back in **Apps → Perse**: every number that needs attention on the pages you can open. **Label changes** lists every storage number the FDA labels changed for the products Perse knows (35 changes in 24 products in the saved copy), with both label sentences and the pages here that still give the old number. Click **Replay** on a row to see the daily watch at work: Perse writes one test page with the older number and runs the watch's own re-check on it, marked as a replay ([the run](results/replay-live-2026-12-12.md)).

**On your own pages:** every page is checked when it is published or edited, and again when its label changes; to check the pages you already have, an administrator clicks **Check every page** once. **Tell page owners** makes Perse comment on a page with a wrong number, which an [Automation rule](docs/AUTOMATION.md) can hand to the agent.

**Also in the app:** check any pasted text; "was this page right on a past date?"; a storage chart written from today's labels; a private audit page of every number, its label version and every change; marking a number "not a drug number"; 180 medicines, and an administrator can add more from DailyMed. Each with its run or test: [docs/DETAILS.md](docs/DETAILS.md).

**Rovo, outside agents and Jira:** setup and starter questions in [docs/MCP-and-Rovo.md](docs/MCP-and-Rovo.md#try-it-with-rovo-outside-agents-and-jira).

## What it has found

- **In JSM, live.** In a test service project for pharmacy and HCP questions, with its knowledge base linked, we wrote a resolved request whose reply repeats an old storage sheet (Prolia, 14 days). Rovo turned it into a how-to article that gives 14 days three times. Perse checked it 6 seconds after it was published and flagged all three (the label says 30 since May 2025). After one confirm per number, the help-centre search for "Prolia room temperature" finds the article, and it says 30 ([the run](results/jsm-pharmacy-kb-live-2026-12-12.md); [the first run](results/jsm-rovo-article-live-2026-12-12.md)).
- **A real pharmacy chart, typed into Confluence as printed.** 20 numbers right, 2 wrong and 3 sent to a person (one a medicine Perse does not hold). A Toujeo pen's 42 days has been out of date since label version 10 (October 31, 2018), which says 56; after one confirm Perse changed only that cell ([results](results/real-chart-live-2026-12-11.md)).
- **17 wrong numbers on public US charts**, listed and sealed by hash before they were published ([results/charts-sealed.md](results/charts-sealed.md)). At least 10 were wrong the day they were written, which the check on publish catches; 4 went out of date when the label changed, 1.6 to 11 years ago, which the daily watch catches; the other 3 cannot be dated. Most are stricter than the label, so good medicine is thrown away: an Enbrel syringe thrown away between day 14 and day 30 costs about $2,081, what US pharmacies pay for it (NADAC, 2026-11-18). Two are looser, which puts patients at risk. We wrote to 5 of the 7 publishers; on 2026-12-11 all 5 charts were unchanged ([results](results/stale-age-2026-12-12.md)).
- **A publisher confirmed one.** A diabetes educator's chart let opened Apidra be kept at up to 86 °F; the label says 77 °F. Its author, Beverly Thomassian of Diabetes Ed Services, wrote back: "You are absolutely correct. I will update the storage sheet" ([results](results/publisher-confirmation-2026-12-01.md), named with her permission).
- **A drug-information company opened a review.** A large US health system's Simlandi page, last updated Dec 1, 2026, says "up to 14 days"; the label has said 30 since version 10 (July 2024). We reported it; the health system passed it to the drug-information company that supplies the text, which opened a review on 2026-12-04 ([results](results/health-system-adalimumab-ryvk-2026-12-02.md)).
- **A patient risk on a page updated in 2026.** A consumer drug-database page says Rystiggo vials keep "up to 30 days"; the label cut that to 20 in May 2025. Perse's MCP tool called it "Wrong: patient risk", dated to version 5 ([results](results/sweep-2026-12-05.md)).

## Who gains what

| Who | Today | With Perse | Shown in |
|---|---|---|---|
| A patient-support agent answering a fridge question from a knowledge-base article | The article says what it said when written | The number is checked on publish and again when the label changes | [The JSM run](results/jsm-pharmacy-kb-live-2026-12-12.md) |
| A medical-information content owner after a label update | Reads the new label, then hunts for pages that repeat the old number | Only the pages behind that label are checked again, with the version that changed | [Replay](results/replay-live-2026-12-12.md) |
| A reviewer who must show why a number changed | Asks who edited it and why | The page history and the audit page name the label version and who confirmed | [The fix](results/list-fix-live-2026-12-11.md) |
| A health-software team writing reminder specs | A pen's limit copied from the vial's row | "Wrong: patient risk: the pen's number is 10 days" | [The app spec](docs/img/app-spec.png) |

The chart author above, asked what tells her which charts need a fresh look when a label changes: "I only scan the package insert for the immediate information I am looking for" (by email, 2026-12-11, quoted with her permission). Teams like these already work in Atlassian Cloud: one drug maker's customer story reports 10,000 users on Cloud Enterprise, with Rovo ([Atlassian](https://www.atlassian.com/customers/sanofi)); we have not seen its pages.

## Why Atlassian's tools and label alerts don't do this

Atlassian's help names the most common reason AI answers go wrong: "the source information is incorrect", and advises "set reminders to check your knowledge base for accuracy" ([Atlassian](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-your-knowledge-base-to-improve-the-quality-of-ai-answers/)). Perse is that check for numbers copied from FDA labels. Read on Atlassian's pages on 2026-12-11:

| What Atlassian has | What it does | What Perse adds |
|---|---|---|
| A Rovo agent in an automation rule ([Atlassian](https://support.atlassian.com/rovo/docs/agents-in-automations/)) | Reviews a page when it is published, or on a timer | A third trigger: a new FDA label version, which is when a right page becomes wrong |
| Rovo's Content Reviewer ([Atlassian](https://support.atlassian.com/rovo/docs/atlassian-agents/)) | Helps "improve clarity, grammar, tone, and readability" | A check against an outside source: the label sentence and version behind each number |
| Verified pages | A person's tick that someone looked | The tick stays when the label changes; Perse says since which version the number is wrong |
| [ROVO-730](https://jira.atlassian.com/browse/ROVO-730), "Knowledge Source Freshness Monitoring for Rovo Agents" | A customer's request, "Gathering Interest" since April 2026 | Correctness for one kind of fact. The request's own words: "Freshness is not correctness." |
| The Marketplace, searched for "FDA", "DailyMed" and "medication" | Document control, validation and backup apps | No app found reads an FDA label or the numbers on a page |

**Label alerts are not enough.** Label-alert services (for example LexisNexis Navigator) tell you that a label changed. They do not know which of your pages repeat the old number. In 2026 DailyMed published 309 new versions of 138 of the 180 labels Perse reads, and 4 of them changed a storage number ([results](results/label-churn-2026-12-12.md)). Finding which of the 309 touch your pages means comparing each with the pages that use it; Perse does that, re-checks only those pages, and dates the change ([how it differs](docs/DETAILS.md#how-it-differs-from-label-tools-that-exist)).

**Why not just ask Rovo?** Nobody asks about a page that looked right when it was written, and nothing tells the page's owner that a label changed. Perse checks without being asked, on every publish and every label change, and records the fix with its source ([details](docs/DETAILS.md#rovo-with-web-results-on-reviewing-the-same-charts)).

## Rovo and the Atlassian MCP server

**Codegeist 2026 category:** Apps for Specialized Industries (healthcare). **Bonus prizes entered:** Best Agents (Rovo) and Best app with Atlassian MCP.

- **The Perse agent** (`rovo:agent`) has seven actions: answer a storage question from the label, check a sentence, check a page, list what is out of date in a space, prepare a page's fixes without changing anything, apply them after Rovo asks you to confirm, and write a chart. Its page answer also says when the daily label watch checked the page again ([the run](results/agent-watch-line-live-2026-12-12.md)). Its review rules ship as a `rovo:skill`; in Rovo's debug view the agent activates "perse-label-check" before it calls Perse ([the run](results/rovo-skill-live-2026-12-12.md)).
- **With no one asking:** in an Automation flow, the agent checked a page after Perse's comment, prepared the fix and wrote it into a Jira work item, 17 seconds after the comment ([the run](results/automation-agent-step-2026-12-12.md)). With Perse installed in Jira too, **Agents → Perse** on a work item checks the page it links to ([the run](results/jira-work-item-agent-2026-12-12.md)).
- **Any Rovo agent:** four actions are also tools in Rovo Studio. A custom agent given them reviewed the real chart with one call (10 Rovo credits) and named the Novolin N error with its label version ([the run](results/studio-reviewer-2026-12-11.md)).
- **Outside agents** (`rovo:mcp`): the same four tools on the Atlassian MCP server; none changes a page. The open [SKILL.md](skills/perse-label-check/SKILL.md) tells an agent when to call them. On the production install, Claude Code listed the four tools and checked a Prolia sentence ([the run](results/live-production-2026-12-05.md), step 7).

![Rovo Chat with the Perse agent on the real pharmacy chart: Toujeo 42 days is Wrong: waste, the label says 56 days since version 10 (2018)](docs/img/real-chart-agent.png)

## Trust and control

- **A person confirms every change,** and it is saved as that person, so Confluence's own permissions and page history apply. Perse refuses when it cannot place the number safely.
- **The page history says why:** "Perse: etanercept 14 days → 30 days, per FDA label version 219 (Nov 25, 2026) on DailyMed" ([the run](results/list-fix-live-2026-12-11.md)). The audit page lists every number in a space, its label version and every change, with who and when.
- **Beside document control:** preparing a fix changes nothing, so a controlled page can go through your own approval steps first.
- **HIPAA sites:** Atlassian offers Rovo to HIPAA customers but lists its MCP server as not HIPAA-compliant ([Atlassian](https://support.atlassian.com/organization-administration/docs/use-rovo-for-hipaa-organizations/)), so use the Perse agent inside Confluence or JSM there, not the outside-agent tools.
- [SECURITY.md](SECURITY.md): what Perse may do and who can do what. [docs/DECISIONS.md](docs/DECISIONS.md): the platform limits we hit and what we chose. [PRIVACY.md](PRIVACY.md).

## What it does not do

- US FDA labels only; a page written for another country's label may be flagged. Durations and room-temperature limits only, not doses.
- Perse calls no outside service but DailyMed, and sends it only label ids and version numbers, a product name an administrator types, or at most two words of a question about a medicine Perse does not hold ([PRIVACY.md](PRIVACY.md)). Page text leaves Atlassian only if an administrator turns on the MCP tools.
- DailyMed keeps only some old label versions, and its version list can lag; when a version is missing, Perse says so and does not guess.
- No public source shows a real team's own pages with an out-of-date number; our examples are public web pages, and the Confluence and JSM runs are on our test sites.
- The site views read at most 5,000 checked pages and say so when the list is cut. Each page's own byline is not limited.

## How well it works

Rows from public storage charts, each one product, form, condition and number. The "truth" for each row was made by a separate AI model that read only the label sentences. **No pharmacist has checked these rows yet**; a blind grade of 30 rows was sent to three university drug-information pharmacists, and none has replied.

| Set | Rows | Agrees "right" | Agrees "wrong" | Sent to manual check | False alarms | Wrongly "right" |
|---|---|---|---|---|---|---|
| Held-out, pre-registered run (10 public US charts, collected after the code was frozen) | 106 | 73 | 4 | 27 (25.5%) | 0 | 2 (1 an error in the truth, 1 a real miss; failed its bar) |
| Held-out, later run (post-hoc, after the temperature check was added) | 106 | 85 | 5 | 15 (14%) | 0 | 1 (an error in the truth) |
| Development set (charts used while building) | 311 | 251 | 15 | 44 (14%) | 1 (disputed: a European label's number) | 0 |

The pre-registered run failed its own bar. Its real miss was the Apidra chart above: Perse then checked only days, so the temperature check was added. Every later run is reported as post-hoc.

- `npm test`: 586 tests. Parser and label-history tests read 51 real FDA label files, including 15 probe lines from an outside review run end to end; the Forge entry points run against fake Confluence, storage, queue and DailyMed.
- `npm run mutants`: breaks each of 713 rules in a copy of the code ("a vial's number is not a pen's") and checks that a test fails each time; the results of every full run are in [DETAILS](docs/DETAILS.md#checks).
- Open tests: 43 FDA labels checked against themselves, 31 ordinary wiki pages and 18 live IT, HR and legal pages with numbers like "kept for 7 days" (0 flagged), and 14 drug makers' own pages ([DETAILS](docs/DETAILS.md#checks)).

## How it is built

A Forge app for Confluence in Node.js 24 with UI Kit: a byline item, a global page, page-event and scheduled triggers, a queue, Forge storage, a Rovo agent with a `rovo:skill`, and a `rovo:mcp` module.

- `src/resolver/`: reads a label (SPL XML) into storage lines, each with its number, forms, condition and exact quote.
- `src/page/`: finds the storage numbers on a page; `fix.js` changes one of them as a string edit that leaves all markup alone.
- `src/app/labels.js`, `src/history/`: the walk through label versions: it gallops back from today's label until a version agrees, then bisects.
- `src/app/`: the daily watch, overview, comments, chart, audit, sample, Rovo actions. `handlers.js` takes Forge as an argument so tests can use fakes.

Docs: [DETAILS](docs/DETAILS.md) (every feature), [EVIDENCE](docs/EVIDENCE.md) (every claim), [MCP and Rovo](docs/MCP-and-Rovo.md), [AUTOMATION](docs/AUTOMATION.md), [DECISIONS](docs/DECISIONS.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md).
