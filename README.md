# Perse

Perse checks the medicine storage numbers in Confluence pages against the FDA label, and dates every change from the label's own version history on DailyMed. For each number it says whether it is still right. If a wrong number matches an older label version, Perse says which version changed it and when. For every wrong number it says which product form it applies to, and whether the error throws good medicine away or keeps medicine past its limit.

It has already found real ones. Insulin first: a diabetes educator's public insulin storage chart let opened Apidra (insulin glulisine) vials and pens be kept at up to 86 °F; the label says 77 °F (25 °C). Its author, Beverly Thomassian, RN, CDCES, founder of Diabetes Ed Services, wrote back: "You are absolutely correct. I will update the storage sheet" (2026-12-01, named with her permission; [results/publisher-confirmation-2026-12-01.md](results/publisher-confirmation-2026-12-01.md)). Insulin is also where a guess is most dangerous: once opened, a Lantus pen keeps 28 days and a Toujeo pen 56, and both are insulin glargine, so when a page names only the generic and its labels disagree, Perse sends the number to a person instead of picking a label. Errors also run the other way and throw good medicine away. A health plan's public fridge chart, still online in November 2026, tells clinics that Enbrel prefilled syringes keep 14 days at room temperature. The label has said 30 days for single-dose forms since July 2022 (version 199), so a syringe kept out for 15 to 30 days is thrown away although the label allows it, at about $2,081 each (what US pharmacies pay). In all we found 17 numbers in public US charts that disagree with the current label; 4 of them were right when written and went out of date when the label changed. Of 7 charts downloaded again on 2026-11-26, 5 still print the wrong number, and those five publishers were sent a note on 2026-11-27; the list is sealed by hash and will be published on 2026-12-12 ([results/charts-sealed.md](results/charts-sealed.md)). The same check works on AI answers: two Claude models, writing fridge-chart lines from memory, both gave Enbrel 14 days. Of the 26 numbers Perse flagged in their answers, a third Claude model judged 23 wrong for the current label. Asked the same question in Confluence on 2026-12-01, Rovo answered from memory: "up to 14 days under the US labeling" ([results/live-clicks-2026-12-01.md](results/live-clicks-2026-12-01.md)); the Perse agent in Rovo gives 30 days, with the label sentence.

Wherever a team keeps medicine storage numbers in Confluence ("Enbrel prefilled syringe: room temperature up to 14 days"), those numbers come from the drug's label, and labels change. When they do, nothing tells the page. Perse is for teams that keep medicine instructions in Confluence, such as medical-information and patient-support teams at drug, device and health-software companies. It reads the label's version history on DailyMed, so it can say "this was right until version 199 (July 2022)" rather than just "this is wrong".

This repository is being built for Codegeist 2026.

## Try it in ten minutes

Steps 3, 4, 6 and 7 below ran on a live site on 2026-11-29 (the development install, clicked by the site's admin): [results/live-run-2026-11-29.md](results/live-run-2026-11-29.md) (page versions, times, the comment it posted, and the five bugs the run found and fixed).

You need a Confluence Cloud site where you can install apps. Perse needs no settings, keys or other services; it reads DailyMed, the US National Library of Medicine's public label site.

1. **Install.** Open the installation link (it is on the submission page) and pick your site.
2. **Make a sample page.** In Confluence, open **Apps → Perse**. Under "Try it on a sample page", pick a space and click **Create a sample page**. It creates one page, as you, with nine storage answers of the kind a patient-support team gives (the wrong ones were all found in public US charts).
3. **Read the verdicts.** Open the new page and click **Perse** under its title. Within a minute it shows 4 out of date, 1 right for another form, 1 too warm and 3 current (counts on 2026-11-26; a new label version can change them). Open the Enbrel row: it quotes label version 198 (May 2022), the last that allowed 14 days, and version 199 (July 2022), which changed it to 30. A row of version tags shows each label version Perse read: green where the label gave the page's number, red from the change on.
4. **Fix one.** On the Enbrel row, click **Use the label's 30 days**, then **Change it**. The page should then say 30 days, with a page-history version whose note names the label version. (Run live on 2026-11-29 on a test page: a Soliqua row went from 14 to 28 days, with the version note "Perse: Soliqua 14 days -> 28 days, per FDA label version 25 (2026-03-18) on DailyMed".)
5. **Ask about a past date.** On one of your own older pages with a storage number, open the byline, pick a date under "Was this page right on a past date?" and click **Check that date**. (The sample page is new, so it has no past to check.)
6. **See the whole site.** Back in **Apps → Perse**: every out-of-date number on the pages you can open, every "not a drug number" mark with who made it and why, and the label watch. Turn on **Tell page owners** (you need to be a Confluence administrator), then edit a number on the sample page (for example Toujeo 28 → 27 days): one comment should appear that mentions the page owner. (Run live on 2026-11-29 on a test page: one edit, one comment naming the page owner and listing the 11 wrong numbers.)
7. **Rovo.** If Rovo is on for your site, open the Perse agent in Rovo chat and ask: "Which label version is 'Enbrel syringe, room temp, 14 days' from?" (Run live on 2026-11-29: it answered out of date, last right in version 198 (May 2022), changed to 30 days in version 199 (July 2022).)

Your own pages work the same way: Perse checks a page when it is created or edited, and **Check every page** on the overview checks the whole site.

## What it does

**On every page (byline).** Each storage or handling number with a named product first shows one of four states: **Right**, **Wrong: waste**, **Wrong: patient risk** or **Check by hand**. Under it is the exact verdict. Every right or wrong verdict quotes the label sentence it relies on:

| Verdict | Meaning |
|---|---|
| Current | Matches the current label for that form and condition. |
| Out of date | Matched an older version of the label. Perse shows the last label sentence that agreed and the first one that changed, with version numbers and dates. |
| Not in label | No version of the label it read gives this number for this form. |
| Right for another form, or another condition | The number is real, but the label gives it for a different form (a vial's limit written next to a pen), or for a different condition (the unopened limit given for an opened vial). |
| Too warm for the label | The days are right, but the page allows a warmer room than the label ever does (86 °F where the label says 77 °F). |
| Needs Manual Verification | The page does not say enough to pick one label line, or the label has no line for it. Perse does not guess. |

For each wrong number Perse also says:

- **The effect.** A stricter limit means waste; a looser one means patient risk.
- **When it was written.** Perse searches the page's own history for the first version that held the number. It then reports either "right when written, wrong since the label changed on 2022-07-04: 1606 days" or "out of date the day it was written".

**Was this page right on a past date?** Pick a date. Perse reads the page as it stood then and each label as it stood then. Where DailyMed's version list skips numbers, the answer says it may not be exact.

**Label watch.** Once a day Perse checks DailyMed for new label versions. It re-checks only the pages that were checked against an older version. If DailyMed cannot be reached and Perse already holds a copy of the label, it checks against that copy and says the date it read it; with no copy, the number is marked for manual verification with that reason. Either way Perse checks the page again three times, 15 minutes apart, then once a day for a week.

**Site overview.** One page lists every number that is out of date or needs checking, across the site. It is filtered to the pages the viewing person can open. If Confluence cannot answer, the page is hidden, never shown (unit-tested; not yet tested on a live site). Its site-wide controls (Tell page owners, adding or removing a product, Check every page) work only for Confluence administrators. Perse asks Confluence whether the person is one, and if Confluence does not answer, the controls stay locked.

**Rovo agent.** Ask "Which label version is this number from?" and paste a sentence, or an answer an AI assistant gave you. Or ask about a page. The agent repeats Perse's verdict and the label quote, and it is told never to invent a number. Ask "Make a storage chart for Enbrel, Lantus and Ozempic in this space" and it writes the chart page, as you, with the same per-row check as the overview button (at most 3 products in chat). Rovo asks you to confirm before it writes. (Unit-tested; not yet run live.)

**Atlassian MCP tools.** The same two checks (not the chart writer: outside agents can read, not write) are exposed through the Atlassian MCP server (`rovo:mcp`), so an outside agent can check a storage number before repeating it. `skills/perse-label-check/SKILL.md` tells such an agent how to use the answer: quote the label word for word, and never guess. Outside access is off until a site or organisation admin turns it on: in Atlassian Administration, expand **Apps > Sites**, pick your site, open **Connected apps**, choose **View app details** for Perse, and under **Tools** click **Enable tools** ("Expose tools to MCP-compatible apps"). The endpoint is `https://mcp.atlassian.com/forge/c751eaef-f63f-4eb8-91d5-5c297643e384`. (Deployed; not yet called from an outside agent.)

**Add a product.** Perse knows 46 products by brand and generic name (mostly insulins, GLP-1s and biologics, plus Xalatan and Lovenox). A Confluence administrator can add another by finding its label on DailyMed. Perse reads the names from the label itself and records who added it. Removing a product stops checks of its numbers everywhere, so the overview also lists who removed which product and when.

**Tell the page's watchers.** One click posts a single comment, as the person who clicked, listing the out-of-date numbers and the label change behind each, so Confluence notifies everyone watching the page. Perse never comments on its own unless the site turns on the next setting.

**Tell page owners (off until someone turns it on).** On the overview, a Confluence administrator can turn this on, and Perse records who did and when. After that, when a check finds a wrong number, including a check started by the daily label watch, Perse posts one comment on the page that mentions the page's owner and its last editor, so Confluence notifies them. Each wrong number is announced once. If it is fixed and later goes wrong again, it is announced again. If the comment cannot be posted, the next check tries again. (Run live on 2026-11-29: one comment, id 3309594, listing 11 numbers and mentioning the page owner.)

**Use the label's number.** A wrong day count ("14 days") that the label replaces with one number for that form gets a button: "Use the label's 30 days". After a second click to confirm, Perse changes that one number on the page, as the person who clicked. The version note names the label version ("ENBREL 14 days -> 30 days, per FDA label version 219"). Only that number changes: if the same words appear in another row, they stay. If Perse cannot be sure which occurrence it is (the number is split by formatting, or written in words), it refuses and says to change it by hand. The old text stays in the page history, and the byline lists every change and who made it. (Run live on 2026-11-29: Soliqua 14 to 28 days, page version 2.)

**Checking a number by hand.** A number marked Needs Manual Verification can be marked "right" or "wrong" with a note. Perse records who checked it and against which label version. When that label changes, the number goes back to "check by hand".

**Make a storage chart.** On the overview, pick up to six products and a space. Perse writes a new page, as you, with one row for each storage line in each product's current FDA label: form, how it is kept, the number of days, the label's own sentence and the label version. Before writing, Perse checks every row with the same code that checks any page. A row that does not come out right (for example, a sentence that gives one number for several forms) is not written as a number. It is listed under "See the label" with the sentence instead. Perse then checks the new page like any other, so when a label changes later, the row is flagged with the version that changed it. Against live DailyMed on 2026-11-30, six products (Enbrel, Humira, Lantus, Ozempic, Prolia, Toujeo) gave 16 rows and 2 "see the label" lines in 11 seconds ([results/chart-live-2026-11-30.md](results/chart-live-2026-11-30.md)). (Not yet run from the Confluence button.)

**Storage audit page.** On the overview, anyone can make one page in a space they pick. The page is private to them (it may list pages others cannot open), and sharing it is their choice. It lists every storage number on that space's pages that they can open, with the FDA label version it was checked against, the label sentence and the check date. It also lists every number a person changed, hand-checked or marked "not a drug number", with who did it and when. Making it again adds a version to the same page, so the page history keeps each earlier audit. Why: Joint Commission standard MM.03.01.01 EP 2 says "The organization stores medications according to the manufacturers' recommendations". Its 2021 alert for ambulatory care reports moderate- to high-risk findings on that standard in 35 of 417 surveys, and its self-check list asks "How are these audits documented?" ([PDF](https://digitalassets.jointcommission.org/api/public/content/b9ebb3f1ccbd48a2980a8cc3e57afb1a)). Perse checks the page against the label. It does not check how a medicine was actually stored. (Unit-tested; not yet run on a live site.)

**"Not a drug number".** A person can mark a false catch, and must give a reason. Perse records who marked it and when. The mark stays on that number when other parts of the page are edited. The overview lists every mark with who made it and why, so a silenced patient-risk flag can be reviewed.

**Try it in one click.** The overview can create a sample page in a space you pick. Its out-of-date numbers were all found in public US storage charts. On a live site, Perse checked it in 14 seconds: 4 out of date, 1 right for another form, 1 too warm, 3 current.

## What it does not do

- US FDA labels (DailyMed) only.
- Perse sends no page text to DailyMed or anywhere else outside Atlassian. If an admin turns on the MCP tools, an outside agent the person connects gets Perse's findings (which quote the page) for pages that person can open. The only outside site Perse calls is DailyMed (the one `external.fetch` address in `manifest.yml`), and it sends only a label's id and version number, or, when an administrator adds a product, the drug name they typed (`src/dailymed/client.js`). Because it calls DailyMed at all, Forge does not count it as "Runs on Atlassian".
- It checks durations ("28 days", "two weeks") and room-temperature limits. It does not check doses, concentrations or other numbers.
- DailyMed keeps only some old label versions. When the one needed is missing, Perse says so and does not guess.
- It reads at most 12 old label versions per number and 8 old page versions per page. Past that, the dates it reports are marked as approximate, and the byline says how many later label versions it did not read.

## How well it works

There are two sets of rows taken from public storage charts. Every row is one product, form, condition and number. The "truth" for each row was made by a separate AI model that read only the label sentences. **No pharmacist has checked these rows.**

| Set | Rows | Agrees "current" | Agrees "wrong" | Sent to manual check | False alarms | Wrongly "current" |
|---|---|---|---|---|---|---|
| Held-out, pre-registered run (10 public US charts, collected after the code was frozen) | 106 | 73 | 4 | 27 (25.5%) | 0 | 2 (1 an error in the truth, 1 a real miss; failed its bar) |
| Held-out, later run (post-hoc, after the temperature check was added) | 106 | 85 | 5 | 15 (14%) | 0 | 1 (an error in the truth) |
| Development set (charts used while building) | 311 | 251 | 15 | 44 (14%) | 1 (disputed: a European label's number) | 0 |

The held-out set's first, pre-registered run failed its own bar. It marked 2 rows "current" that the truth called wrong. One was an error in the truth: the label does allow it, in a sentence the truth-maker's reader dropped. The other was a real miss. A 2025 public chart allows an insulin pen 28 days up to 86 °F, but that pen's label allows 77 °F. Perse checked only days then, so the temperature check was added. That chart's publisher has since confirmed the error ([results/publisher-confirmation-2026-12-01.md](results/publisher-confirmation-2026-12-01.md)). Every later run is reported separately as post-hoc. The per-row files are kept outside this repository.

### Answers from AI models

We asked two AI models (Claude Haiku and Claude Sonnet, from memory, no web) to write refrigerator-chart lines for all 46 products, and ran every line through Perse's Rovo check. An AI (Claude Opus) then checked each flagged line against the label sentence Perse quoted. No pharmacist has checked them.

| Model | Numbers checked | Current | Sent to manual checking | Flagged | Of the flagged: wrong for the current label | Of the flagged: form no longer in the label | Of the flagged: Perse wrong |
|---|---|---|---|---|---|---|---|
| Haiku | 35 | 17 | 4 | 14 | 13 | 1 | 0 |
| Sonnet | 116 | 100 | 4 | 12 | 10 | 2 | 0 |

Both models gave Enbrel and Prolia 14 days; their labels changed to 30 days in 2022 and 2025. Several answers gave a pen the vial's limit (Novolin pens 42 days; the label says 28), which keeps insulin past its limit. The run also found one Perse error: it read "Humulin R U-100" as Humulin 70/30. That is fixed and tested; the table counts the fixed run. Only 6 of the 117 "current" verdicts were spot-checked (all 6 agreed with the label). Two models and one run each: these are examples, not a rate.

### Wrong numbers that are still published

Across both sets, 17 numbers in US charts are wrong for the current US label (labels as of 2026-11-26; a new label version or an edited chart can change these counts, so rerunning the scripts may give different numbers). Three more rows came from Canadian or European labels and are not counted. On 2026-11-26 we downloaded the live versions of 7 of these charts: 5 still print the wrong number, 1 did not answer and 1 refused the download.

- A health plan's refrigerated-drug chart still says Enbrel prefilled syringes keep 14 days at room temperature. The label changed to 30 days in July 2022 (version 199). This is waste: syringes are thrown away 16 days early. A 50 mg syringe holds 1 mL (label section 3), and US pharmacies pay about $2,081 per mL (Medicaid NADAC price for this syringe, effective 2026-11-18), so each syringe thrown away between day 14 and day 30 costs about $2,081.
- A 2025 diabetes-education chart allows opened insulin "up to 86 F" for all insulins. Apidra's label allows 77 °F. This is patient risk.
- A university table (42 days) and a hospital chart (28 days) both give Toujeo pens less than the label's 56 days. The hospital chart also gives Soliqua pens 14 days; the label says 28.

Most errors are stricter than the label, so good medicine is thrown away. Two are looser, which puts patients at risk.

## Checks

- `npm test` runs 187 unit tests. The parser and label-history tests read 16 real FDA label files in `test/fixtures/labels/`; the app tests use fakes for Confluence and storage.
- `test/index.test.js` runs the Forge entry points themselves (page event, queue worker, owner comment, byline, Rovo action, administrator-only controls, a DailyMed outage and its retries) with fake Confluence, storage and queue, and a fake DailyMed serving real label files.
- `npm run mutants` breaks each of 203 rules in a copy of the code (for example "a vial's number is not a pen's") and confirms that at least one test fails every time. (The last full run was on 2026-11-27, with 167 rules; each rule added since was run on its own when it was added.)
- `npm run eval:retrace -- --rows <file> --labels <dir>` runs the checker over a set of rows.
- Self-checks on real FDA labels (run 2026-11-27). Labels: the 174 refrigerated injectables openFDA lists for subcutaneous use, 180 more for IV, eye, oral and intramuscular use, and the 327 current and archived versions saved for our evals (back to 2005).

  | Script | What it checks | Result | Bug it found (now fixed and tested) |
  |---|---|---|---|
  | `scripts/selfcheck-labels.js <folder>` | A storage line copied word for word from its own label is never called wrong | 2,748 numbers, no crash; 2 called wrong, both right (a 4-hour line for diluted solution, checked without the word "diluted") | A pump line lost "For insulin pump use" and was compared with the vial's 28 days |
  | `scripts/selfcheck-shorthand.js <folder>` | Each number rewritten as charts write it ("28d", "twenty-eight days", "28-day", "4 wks") is still found and gets the same answer | 12,850 rewrites, all the same but one (the label itself has "up to14 days") | "28d*": a footnote mark after the short unit hid the number |
  | `scripts/selfcheck-temperature.js <folder>` | Each temperature rewritten ("86 F", "86F", "86 deg F", "86ºF") gives the same limit and the same fridge or room condition | 9,678 rewrites, all the same | "86 deg F", "86 F", "86F" and "36 deg F to 46 deg F" were not read |
  | `scripts/selfcheck-dating.js <folder>` | For every number an older label gave and today's label changed, Perse's "last right / first wrong" versions (from at most 12 reads) match a read of every saved version (run 2026-11-28 on two saved sets: 15 products with 119 versions, and 32 products with 169) | 7 of 7 and 14 of 14 changed numbers the same. The fix was made on the first set; on the second, the code before it got 10 of 14 | A 14-day line that lasted 3 versions sat between two of Perse's reads, so the change was left undated (4 of 7) |
  | `scripts/selfcheck-names.js` | Each of the 117 catalog names in upper case, lower case, with ® or ™ finds the same single product | 585 spellings, all the same | none |

- `node scripts/check-page.js <file>` checks a saved page against live DailyMed, with the same code the app runs.
- `node scripts/check-ai-answers.js <file>` checks AI-written answers, one per line, the same way, and prints a table.

## How it is built

A Forge app for Confluence, written in Node.js 24 with UI Kit. It calls DailyMed, and nothing else outside Atlassian.

- `src/resolver/`: reads a label (SPL XML) into storage lines, each with its number, forms, condition and exact quote. Then it decides which line a page's number is about.
- `src/page/`: finds the storage numbers on a page and the product each is about; `src/page/fix.js` changes one of them, as a string edit that leaves all markup alone.
- `src/history/`, `src/app/labels.js`: the walk through label versions. It gallops back from today's label until a version agrees, then bisects; leftover reads search the newer unread gaps.
- `src/app/written.js`, `src/app/asof.js`: the page's own history.
- `src/app/watch.js`: the daily label watch.
- `src/app/rovo.js`, `src/app/products.js`: the Rovo actions and adding products.
- `src/app/overview.js`, `src/app/comment.js`, `src/app/notify.js`, `src/app/sample.js`, `src/app/audit.js`, `src/app/chart.js`: the visibility filter, the watchers' comment, the owner comment, the sample page, the audit page and the chart writer.
- `src/app/handlers.js`: every button and Rovo action, with Forge passed in so the tests can use fakes. `src/index.js` only connects them to Forge.
