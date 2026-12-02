# Perse in detail

The [README](../README.md) is the short version. This page keeps the full description of each feature and every measurement, with the files behind them.

## What it does

**On every page (byline).** Each storage or handling number with a named product first shows one of four states: **Right**, **Wrong: waste**, **Wrong: patient risk** or **Needs Manual Verification**. Under it is the exact verdict. Every right or wrong verdict quotes the label sentence it relies on:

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
- **The label the page cites.** When the page cites a dated label for that product ("Enbrel [Prescribing Information] ... 2021", "Prescribing Information, revised 07/2022", "package insert (March 2023)"), and it is the page's only citation naming that product, Perse reads the label versions in force during that year or month. It then says "Right for the June 2022 label the page cites (version 198)", or "The July 2022 labels the page cites gave 14 days until version 199 (Jul 4, 2022), then 30 days", or that the cited label did not give the number either. When DailyMed lists no version from before the cited period, it says nothing. (Unit-tested against real Enbrel label versions; not yet run on a live site.)

**Was this page right on a past date?** Pick a date. Perse reads the page as it stood then and each label as it stood then. Where DailyMed's version list skips numbers, the answer says it may not be exact.

**Label watch.** Once a day Perse checks DailyMed for new label versions. It re-checks only the pages that were checked against an older version. If DailyMed cannot be reached and Perse already holds a copy of the label, it checks against that copy and says the date it read it; with no copy, the number is marked for manual verification with that reason. Either way Perse checks the page again three times, 15 minutes apart, then once a day for a week.

**Site overview.** One page lists every number that is out of date or needs checking, across the site. It is filtered to the pages the viewing person can open. If Confluence cannot answer, the page is hidden, never shown (unit-tested; not yet tested on a live site). Its site-wide controls (Tell page owners, adding or removing a product, Check every page) work only for Confluence administrators. Perse asks Confluence whether the person is one, and if Confluence does not answer, the controls stay locked. (Run live on 2026-12-01 as a user who is not an administrator: "Tell page owners" and the product controls were locked with "Only a Confluence administrator can …", and that user still made a sample page and fixed a number on it.)

**Rovo agent.** Ask "Which label version is this number from?" and paste a sentence, or an answer an AI assistant gave you. Or ask about a page. The agent repeats Perse's verdict and the label quote, and it is told never to invent a number. Ask "Make a storage chart for Enbrel, Lantus and Ozempic in this space" and it writes the chart page, as you, with the same per-row check as the overview button (at most 3 products in chat). Rovo asks you to confirm before it writes. (Run live on 2026-12-01: Rovo asked to confirm, then wrote a 12-row chart page and listed each row with its label version and quote; [results/live-clicks-2026-12-01.md](../results/live-clicks-2026-12-01.md).)

**Atlassian MCP tools.** The same two checks (not the chart writer: outside agents can read, not write) are exposed through the Atlassian MCP server (`rovo:mcp`), so an outside agent can check a storage number before repeating it. `skills/perse-label-check/SKILL.md` tells such an agent how to use the answer: quote the label word for word, and never guess. Outside access is off until a site or organisation admin turns it on: in Atlassian Administration, expand **Apps > Sites**, pick your site, open **Connected apps**, choose **View app details** for Perse, and under **Tools** click **Enable tools** ("Expose tools to MCP-compatible apps"). The endpoint is `https://mcp.atlassian.com/forge/c751eaef-f63f-4eb8-91d5-5c297643e384`. (Run on 2026-12-01 from Claude Code as the outside agent: it checked Rovo's "up to 14 days" Enbrel answer and got "out of date", with the version 198 and 199 sentences; [results/live-clicks-2026-12-01.md](../results/live-clicks-2026-12-01.md).)

**Add a product.** Perse knows 65 products by brand and generic name (mostly insulins, GLP-1s and biologics, plus Xalatan and Lovenox). A Confluence administrator can add another by finding its label on DailyMed. Perse reads the names from the label itself and records who added it. Removing a product stops checks of its numbers everywhere, so the overview also lists who removed which product and when.

**Tell the page's watchers.** One click posts a single comment, as the person who clicked, listing the out-of-date numbers and the label change behind each, so Confluence notifies everyone watching the page. Perse never comments on its own unless the site turns on the next setting.

**Tell page owners (off until someone turns it on).** On the overview, a Confluence administrator can turn this on, and Perse records who did and when. After that, when a check finds a wrong number, including a check started by the daily label watch, Perse posts one comment on the page that mentions the page's owner and its last editor, so Confluence notifies them. Each wrong number is announced once. If it is fixed and later goes wrong again, it is announced again. If the comment cannot be posted, the next check tries again. (Run live on 2026-11-29: one comment, id 3309594, listing 11 numbers and mentioning the page owner.)

**Use the label's number.** A wrong day count ("14 days") that the label replaces with one number for that form gets a button: "Use the label's 30 days". After a second click to confirm, Perse changes that one number on the page, as the person who clicked. The version note names the label version ("ENBREL 14 days -> 30 days, per FDA label version 219"). Only that number changes: if the same words appear in another row, they stay. If Perse cannot be sure which occurrence it is (the number is split by formatting, or written in words), it refuses and says to change it by hand. The old text stays in the page history, and the byline lists every change and who made it. (Run live on 2026-11-29: Soliqua 14 to 28 days, page version 2.)

**Checking a number by hand.** A number marked Needs Manual Verification can be marked "right" or "wrong" with a note. Perse records who checked it and against which label version. When that label changes, the number goes back to "check by hand".

**Make a storage chart.** On the overview, pick up to six products and a space. Perse writes a new page, as you, with one row for each storage line in each product's current FDA label: form, how it is kept, the number of days, the label's own sentence and the label version. Before writing, Perse checks every row with the same code that checks any page. A row that does not come out right (for example, a sentence that gives one number for several forms) is not written as a number. It is listed under "See the label" with the sentence instead. Perse then checks the new page like any other, so when a label changes later, the row is flagged with the version that changed it. Against live DailyMed on 2026-11-30, six products (Enbrel, Humira, Lantus, Ozempic, Prolia, Toujeo) gave 16 rows and 2 "see the label" lines in 11 seconds ([results/chart-live-2026-11-30.md](../results/chart-live-2026-11-30.md)). Run from the Confluence button on 2026-12-01: six products, 22 rows, 2 "see the label" lines ([results/live-clicks-2026-12-01.md](../results/live-clicks-2026-12-01.md)).

**Storage audit page.** On the overview, anyone can make one page in a space they pick. The page is private to them (it may list pages others cannot open), and sharing it is their choice. It lists every storage number on that space's pages that they can open, with the FDA label version it was checked against, the label sentence and the check date. It also lists every number a person changed, hand-checked or marked "not a drug number", with who did it and when. Making it again adds a version to the same page, so the page history keeps each earlier audit. Why: a team that answers storage questions can show which pages were checked, against which label version, and when. Perse checks the page against the label. It does not check how a medicine was actually stored. (Run live on 2026-12-01: the page was made private; the run found that a chart page's quoted label sentences were counted as extra numbers, which is fixed and tested; [results/live-clicks-2026-12-01.md](../results/live-clicks-2026-12-01.md).)

**"Not a drug number".** A person can mark a false catch, and must give a reason. Perse records who marked it and when. The mark stays on that number when other parts of the page are edited. The overview lists every mark with who made it and why, so a silenced patient-risk flag can be reviewed.

**A dated copy of DailyMed.** Perse ships the storage lines of every label version DailyMed lists for the 65 products it knows: 1,304 versions, read on 2026-12-02 (`src/products/label-copy.json`, 2.1 MB; its SHA-256 is in `label-copy.sha256`, and `node scripts/build-label-copy.js` rebuilds it). DailyMed never changes an archived version, so old versions come from the copy and the first check on a new site reads only each label's current version and version list live. The current label is always read live. When DailyMed cannot be reached and Perse has read nothing yet, the copy answers and the verdict says "this used Perse's dated copy of DailyMed, built on 2026-12-02". (Unit-tested; not yet run on a live site.)

**Try it in one click.** The overview can create a sample in a space you pick: five fictional medical-information and patient-support pages under one parent page, graded against a sealed answer key written from the labels ([drill/acme-key.json](../drill/acme-key.json); `node scripts/sample-grade.js --log <forge log>` grades a live run by row id). It scored 15 of 15 against saved label files and, on 2026-12-02, live on the development site ([results/drill/D2.md](../results/drill/D2.md)). (The earlier one-page sample, checked live in 14 seconds on 2026-11-29, gave 4 out of date, 1 right for another form, 1 too warm and 3 current.)

## What it does not do

- US FDA labels (DailyMed) only.
- Perse sends no page text to DailyMed or anywhere else outside Atlassian. If an admin turns on the MCP tools, an outside agent the person connects gets Perse's findings (which quote the page) for pages that person can open. The only outside site Perse calls is DailyMed (the one `external.fetch` address in `manifest.yml`), and it sends only a label's id and version number, or, when an administrator adds a product, the drug name they typed (`src/dailymed/client.js`). Because it calls DailyMed at all, Forge does not count it as "Runs on Atlassian".
- It checks durations ("28 days", "two weeks") and room-temperature limits. It does not check doses, concentrations or other numbers.
- DailyMed keeps only some old label versions. When the one needed is missing, Perse says so and does not guess.
- It reads at most 12 old label versions per number and 8 old page versions per page. Past that, the dates it reports are marked as approximate, and the byline says how many later label versions it did not read.

## Answers from AI models

We asked two AI models (Claude Haiku and Claude Sonnet, from memory, no web) to write refrigerator-chart lines for all 46 products, and ran every line through Perse's Rovo check. An AI (Claude Opus) then checked each flagged line against the label sentence Perse quoted. No pharmacist has checked them.

| Model | Numbers checked | Current | Sent to manual checking | Flagged | Of the flagged: wrong for the current label | Of the flagged: form no longer in the label | Of the flagged: Perse wrong |
|---|---|---|---|---|---|---|---|
| Haiku | 35 | 17 | 4 | 14 | 13 | 1 | 0 |
| Sonnet | 116 | 100 | 4 | 12 | 10 | 2 | 0 |

Both models gave Enbrel and Prolia 14 days; their labels changed to 30 days in 2022 and 2025. Several answers gave a pen the vial's limit (Novolin pens 42 days; the label says 28), which keeps insulin past its limit. The run also found one Perse error: it read "Humulin R U-100" as Humulin 70/30. That is fixed and tested; the table counts the fixed run. Only 6 of the 117 "current" verdicts were spot-checked (all 6 agreed with the label). Two models and one run each: these are examples, not a rate.

## Wrong numbers that are still published

Across both sets, 17 numbers in US charts are wrong for the current US label (labels as of 2026-11-26; a new label version or an edited chart can change these counts, so rerunning the scripts may give different numbers). Three more rows came from Canadian or European labels and are not counted. On 2026-11-26 we downloaded the live versions of 7 of these charts: 5 still print the wrong number, 1 did not answer and 1 refused the download.

- A health plan's refrigerated-drug chart still says Enbrel prefilled syringes keep 14 days at room temperature. The label changed to 30 days in July 2022 (version 199). This is waste: syringes are thrown away 16 days early. A 50 mg syringe holds 1 mL (label section 3), and US pharmacies pay about $2,081 per mL (Medicaid NADAC price for this syringe, effective 2026-11-18), so each syringe thrown away between day 14 and day 30 costs about $2,081.
- A 2025 diabetes-education chart allows opened insulin "up to 86 F" for all insulins. Apidra's label allows 77 °F. This is patient risk.
- A university table (42 days) and a hospital chart (28 days) both give Toujeo pens less than the label's 56 days. The hospital chart also gives Soliqua pens 14 days; the label says 28.

Most errors are stricter than the label, so good medicine is thrown away. Two are looser, which puts patients at risk.

## Checks

- `npm test` runs 294 unit tests. The parser and label-history tests read 44 real FDA label files in `test/fixtures/labels/` and `test/fixtures/labels-gz/`; the app tests use fakes for Confluence and storage.
- `test/index.test.js` runs the Forge entry points themselves (page event, queue worker, owner comment, byline, Rovo action, administrator-only controls, a DailyMed outage and its retries) with fake Confluence, storage and queue, and a fake DailyMed serving real label files.
- `npm run mutants` breaks each of 338 rules in a copy of the code (for example "a vial's number is not a pen's") and confirms that at least one test fails every time. (The last full run was on 2026-12-02, with 243 rules: two survivors and four rules whose text had gone stale were fixed and re-run; each rule added since was run on its own when it was added.)
- `npm run eval:retrace -- --rows <file> --labels <dir>` runs the checker over a set of rows.
- Self-checks on real FDA labels (run 2026-11-27). Labels: the 174 refrigerated injectables openFDA lists for subcutaneous use, 180 more for IV, eye, oral and intramuscular use, and the 327 current and archived versions saved for our evals (back to 2005).

  | Script | What it checks | Result | Bug it found (now fixed and tested) |
  |---|---|---|---|
  | `scripts/selfcheck-labels.js <folder>` | A storage line copied word for word from its own label is never called wrong | 2,748 numbers, no crash; 2 called wrong, both right (a 4-hour line for diluted solution, checked without the word "diluted") | A pump line lost "For insulin pump use" and was compared with the vial's 28 days |
  | `scripts/selfcheck-shorthand.js <folder>` | Each number rewritten as charts write it ("28d", "twenty-eight days", "28-day", "4 wks") is still found and gets the same answer | 12,850 rewrites, all the same but one (the label itself has "up to14 days") | "28d*": a footnote mark after the short unit hid the number |
  | `scripts/selfcheck-temperature.js <folder>` | Each temperature rewritten ("86 F", "86F", "86 deg F", "86ºF") gives the same limit and the same fridge or room condition | 9,678 rewrites, all the same | "86 deg F", "86 F", "86F" and "36 deg F to 46 deg F" were not read |
  | `scripts/selfcheck-dating.js <folder>` | For every number an older label gave and today's label changed, Perse's "last right / first wrong" versions (from at most 12 reads) match a read of every saved version (run 2026-11-28 on two saved sets: 15 products with 119 versions, and 32 products with 169) | 7 of 7 and 14 of 14 changed numbers the same. The fix was made on the first set; on the second, the code before it got 10 of 14 | A 14-day line that lasted 3 versions sat between two of Perse's reads, so the change was left undated (4 of 7) |
  | `scripts/selfcheck-names.js` | Each of the 117 catalog names in upper case, lower case, with ® or ™ finds the same single product | 585 spellings, all the same | none |

- `npm run open-tests` runs T1, a test anyone can rerun whose truth does not come from Perse: each of the 37 FDA labels saved in the repo becomes a page (headings, paragraphs, tables) and is checked against itself. A label agrees with itself, so every "wrong" is Perse's miss. On 2026-12-02: 562 numbers, 323 right, 230 Needs Manual Verification, **9 wrong** ([results/open-tests/T1.json](../results/open-tests/T1.json) lists them and the input hashes). Eight are one Pyzchiva sentence ("returned to the refrigerator ... during the 35-day period"), read as a refrigerator number; one is Enbrel's Medication Guide, laid out as a single table cell that names several forms. Before the fixes it prompted (trial and dosing times, "1 hour before you inject", step labels like "3d."), the same run gave 71 wrong of 1,056. The suite fails if a new miss appears.
- `node scripts/check-page.js <file>` checks a saved page against live DailyMed, with the same code the app runs.
- `node scripts/check-ai-answers.js <file>` checks AI-written answers, one per line, the same way, and prints a table.
