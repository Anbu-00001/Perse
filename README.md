# Perse

Asked in Confluence on 2026-12-01 how long an Enbrel prefilled syringe keeps at room temperature, Rovo answered "up to 14 days". The FDA label has said 30 days since July 2022. Perse checks the medicine storage numbers in Confluence pages against the drug's FDA label, and dates every change from the label's own version history on DailyMed. For each number it says whether it is still right. For a wrong one it says which label version changed it and when, and whether the error throws good medicine away or puts patients at risk. Once a person confirms, it fixes the number on the page.

This repository is being built for Codegeist 2026.

## It has already found real ones

- **Apidra kept too warm.** A diabetes educator's public insulin storage chart let opened Apidra (insulin glulisine) vials and pens be kept at up to 86 °F. The label says 77 °F (25 °C). Its author, Beverly Thomassian, RN, CDCES, founder of Diabetes Ed Services, checked the label and wrote back: "You are absolutely correct. I will update the storage sheet" (2026-12-01, named with her permission; [results/publisher-confirmation-2026-12-01.md](results/publisher-confirmation-2026-12-01.md)).
- **Lantus or Toujeo: where a guess is dangerous.** Once opened, a Lantus pen keeps 28 days and a Toujeo pen 56, and both are insulin glargine. When a page names only the generic and the labels disagree, Perse sends the number to a person instead of picking a label (run live on 2026-12-01).
- **Medicine thrown away.** A health plan's public fridge chart, still online in November 2026, says Enbrel prefilled syringes keep 14 days at room temperature. The label has said 30 days since version 199 (July 2022). Each syringe thrown away between day 14 and day 30 costs about $2,081, what US pharmacies pay for it (NADAC, 2026-11-18).
- **A drug page two and a half years behind.** Mayo Clinic's adalimumab-ryvk (Simlandi) page, with drug information from Merative Micromedex and last updated Dec 1, 2026, says it keeps "up to 14 days" at room temperature. The Simlandi label said 14 days until version 9 and has said 30 days since version 10 (July 3, 2024), so medicine is thrown away 16 days early. Perse dated the change on its own; we then read both label versions on DailyMed by hand ([results/mayo-adalimumab-ryvk-2026-12-02.md](results/mayo-adalimumab-ryvk-2026-12-02.md)).
- **AI answers too.** Asked in Confluence on 2026-12-01, Rovo answered from memory that an Enbrel syringe keeps "up to 14 days under the US labeling". The Perse agent in Rovo (2026-11-29) and an outside agent calling Perse through the Atlassian MCP server (2026-12-01) both answer "out of date", with the label's version 198 and 199 sentences ([results/live-clicks-2026-12-01.md](results/live-clicks-2026-12-01.md); again on 2026-12-03 with the five-page sample and Rovo, [results/live-nonadmin-2026-12-03.md](results/live-nonadmin-2026-12-03.md)).

In all, 17 numbers in public US charts disagree with the current label. 13 were already wrong on the day they were written, and 4 became wrong when the label changed, so Perse checks a number both when a page is written and whenever its label changes. Of 7 charts downloaded again on 2026-11-26, 5 still print the wrong number. Their publishers were sent a note on 2026-11-27, and the list is sealed by hash until 2026-12-12 ([results/charts-sealed.md](results/charts-sealed.md)). Most of these errors are stricter than the label, so good medicine is thrown away; two are looser, which puts patients at risk.

## Who it is for

Teams that write medicine instructions in Confluence: for example, medical-information and patient-support teams at drug, device and health-software companies. Every storage number in their answers, guides and training comes from a drug label, and labels change without telling the page. We have not found a public source showing how many such teams keep storage numbers in Confluence; the examples above are public charts and drug pages, not Confluence pages.

## Try it in ten minutes

You need a Confluence Cloud site where you can install apps. Perse needs no settings or keys: it reads DailyMed, the US National Library of Medicine's public label site. Steps 2 to 6 have run on a live site with the development install, and steps 2 to 5 again as a user who is not a Confluence administrator ([results/live-run-2026-11-29.md](results/live-run-2026-11-29.md), [results/live-clicks-2026-12-01.md](results/live-clicks-2026-12-01.md)). The production version was installed on a second, fresh site from the install link on 2026-12-01, and steps 2 to 5 ran there again on 2026-12-03 with the five-page sample: 15 of 15 as below ([results/live-fresh-site-2026-12-03.md](results/live-fresh-site-2026-12-03.md)). On 2026-12-02 the one-page sample became the five-page sample in steps 2 and 3. Created from the button on the development site the same day, it scored 15 of 15 against its sealed answer key, all five pages checked within 11 seconds ([results/drill/D2.md](results/drill/D2.md)).

1. **Install** from the link on the submission page.
2. **Make the sample.** Open **Apps → Perse**. Under "Try it on a sample", pick a space and click **Create the sample**. It writes five short pages of the kinds a medical-information or patient-support team writes, for a made-up company: a standard response, a call guide, nurse training, an app's reminder spec and an excursion answer. Each says it is fictional and not medical advice; the medicines and their labels are real. [drill/acme-key.json](drill/acme-key.json) says what the label says about each of its 15 numbers, with the label sentence; its hash was committed before the sample existed.
3. **Read the verdicts.** Open a page and click **Perse** under its title. Against the saved label files Perse gives: Enbrel 14 days and Prolia 14 days out of date (the labels say 30); Humulin 70/30 KwikPen 31 days right for another form (the vial); Apidra up to 86°F too warm; "Lantus and Toujeo pens: 28 days" right for Lantus and wrong for Toujeo, so a person splits the line; the made-up "data on file" 30 days for Humira beyond the label, as the page says; six numbers right; and nothing for the call guide's enrolment, shipping and refill days. That is 15 of 15 against the key, against the saved files and live. The Enbrel finding quotes label version 198 (May 2022), the last that allowed 14 days, and version 199 (July 2022), which changed it to 30.
4. **Fix one.** Click **Use the label's 30 days**, then **Change it**. The page now says 30 days, and its history keeps the old version with a note naming the label version.
5. **See the whole site.** Back in **Apps → Perse**: every wrong number on the pages you can open. **Write the chart** writes a storage chart for up to six products from today's labels. **Make the audit page** writes a private audit of one space.
6. **Ask Rovo** (Rovo must be on for your site). Open the Perse agent in Rovo chat and ask "Which label version is 'Enbrel syringe, room temp, 14 days' from?", or "Make a storage chart for Enbrel, Lantus and Ozempic in this space" (Rovo asks you to confirm before it writes).
7. **Use it from an outside agent (optional).** A site or organisation admin turns on outside access: in Atlassian Administration, **Apps > Sites**, pick the site, **Connected apps**, **View app details** for Perse, then under **Tools** click **Enable tools**. Connect your agent to `https://mcp.atlassian.com/forge/c751eaef-f63f-4eb8-91d5-5c297643e384` and give it `skills/perse-label-check/SKILL.md`.

Screens from a run of these steps on 2026-12-03 (production install on a second site, and Rovo on the development site). The pages are the fictional sample.

| 3. The verdict | 3. Why | 4. The change |
|---|---|---|
| ![Perse panel on the Enbrel standard response: 14 days, label says 30 since version 199 (Jul 2022)](docs/img/verdicts.png) | ![Why: the page matched label version 198; version 199 changed it to 30 days](docs/img/why.png) | ![After "Use the label's 30 days": Perse asks before changing the page, then "Changed 14 days to 30 days"](docs/img/fix.png) |
| **4. The page history** | **3. A wrong number that risks the patient** | **5. The whole site** |
| ![Page history: the new version's note names FDA label version 219](docs/img/history.png) | ![App reminder spec: Humulin 70/30 KwikPen 31 days, the label says 10; 31 days is for the vial. Four rows right](docs/img/app-spec.png) | ![Overview: every number that doesn't match the label, with the version that changed it](docs/img/overview.png) |
| **6. Rovo: is this page right?** | **6. Rovo: what should I change?** | **6. Rovo: the plain question** |
| ![Rovo with the Perse agent: the 14 days is out of date; matched version 198, changed in 199](docs/img/rovo-check.png) | ![Rovo prepares the change and the steps to apply it; nothing changed](docs/img/rovo-fix.png) | ![Rovo answers "How long can an opened Lantus pen stay out of the fridge?" with the label line and version](docs/img/rovo-answer.png) |
| **A Jira Service Management knowledge-base article** | **The same article in the help center** | |
| ![A fictional patient-support article in the knowledge base of a JSM service project: both 14 days are Wrong: waste, changed in Simlandi label version 10 (Jul 2024)](docs/img/jsm-kb.png) | ![The article as customers read it; Perse shows only to the people who write it](docs/img/jsm-portal.png) | [How this was run](results/drill/F1b-jsm-kb.md) |

## What it does

- **Every page.** Each storage number with a named product shows one of four states, **Right**, **Wrong: waste**, **Wrong: patient risk** or **Needs Manual Verification**, with the label sentence it relies on.
- **When it went wrong.** For an out-of-date number: the last label version that agreed and the first that changed, with dates. From the page's own history: "right when written, wrong since the label changed" or "out of date the day it was written".
- **Fix it.** One wrong day count, changed as the person who clicked, after a confirm. If Perse cannot be sure which occurrence on the page it is, it refuses and says to change it by hand.
- **Watch the labels.** Every day Perse checks DailyMed for new label versions and re-checks only the pages that relied on an older one.
- **The past.** "Was this page right on 1 March 2024?" reads the page and each label as they stood then.
- **The site.** An overview of every wrong number, filtered to the pages the viewer can open. Site-wide controls are for Confluence administrators only.
- **Tell people.** One click comments for the page's watchers. An administrator can turn on a comment that mentions the page owner (off by default).
- **Write the chart and keep the audit.** A storage chart written from today's labels, each row checked before it is written; a private audit page listing every number, its label version and every change, with who and when.
- **Rovo and MCP.** A Rovo agent with five actions (answer a storage question from the label, check a sentence, check a page, prepare a page's fixes without changing anything, write a chart). The first four are exposed to outside agents through the Atlassian MCP server, with `skills/perse-label-check/SKILL.md`; the chart writer is not, so outside agents can read but not write. Details and live runs: [docs/MCP-and-Rovo.md](docs/MCP-and-Rovo.md).
- **Products.** 166 refrigerated injectables by brand and generic name: insulins, GLP-1s, biologics (arthritis, psoriasis, migraine, MS), growth and fertility hormones, and under-the-skin cancer medicines. An administrator can add another from DailyMed.

Each feature in full, with the live run or test behind it: [docs/DETAILS.md](docs/DETAILS.md).

## What it does not do

- US FDA labels only. Durations ("28 days", "two weeks") and room-temperature limits only, not doses or concentrations.
- Perse calls no outside service but DailyMed, and sends it only a label's id and version number (or, when an administrator adds a product, the name they typed). Page text is not sent outside Atlassian, unless an administrator turns on the MCP tools: then an outside agent a person connects receives Perse's findings, which quote the page, for pages that person can open.
- Label text comes from DailyMed (source: National Library of Medicine); the labels are submitted to the FDA by the companies that make the medicines. Perse quotes only the storage sentences it checks, with the label version they come from.
- DailyMed keeps only some old label versions. When the one needed is missing, Perse says so and does not guess.

## How well it works

Rows from public storage charts, each one product, form, condition and number. The "truth" for each row was made by a separate AI model that read only the label sentences. **No pharmacist has checked these rows yet**; a blind grade of 30 rows has been sent to three university drug information pharmacists.

| Set | Rows | Agrees "current" | Agrees "wrong" | Sent to manual check | False alarms | Wrongly "current" |
|---|---|---|---|---|---|---|
| Held-out, pre-registered run (10 public US charts, collected after the code was frozen) | 106 | 73 | 4 | 27 (25.5%) | 0 | 2 (1 an error in the truth, 1 a real miss; failed its bar) |
| Held-out, later run (post-hoc, after the temperature check was added) | 106 | 85 | 5 | 15 (14%) | 0 | 1 (an error in the truth) |
| Development set (charts used while building) | 311 | 251 | 15 | 44 (14%) | 1 (disputed: a European label's number) | 0 |

The pre-registered run failed its own bar. Its real miss was the Apidra chart above: Perse then checked only days, so the temperature check was added, and the chart's author has since confirmed the error. Every later run is reported as post-hoc.

## Checks

- `npm test`: 305 tests. Parser and label-history tests read 45 real FDA label files, including 15 probe lines from an outside review run end to end (`test/crowd-probes.test.js`); the Forge entry points run against fake Confluence, storage, queue and DailyMed.
- `npm run mutants`: breaks each of 366 rules in a copy of the code ("a vial's number is not a pen's") and confirms a test fails every time.
- `npm run open-tests`: each of the 38 FDA labels saved in the repo becomes a page and is checked against itself, so any "wrong" is a miss. 9 wrong of 595 numbers on 2026-12-03, all listed in [results/open-tests/T1.json](results/open-tests/T1.json). T2: 31 ordinary public wiki pages with numbers like "messages are kept for 7 days": nothing flagged on them; placed on a page titled for a medicine, 4 of 28 such sentences still flagged as Needs Manual Verification, none wrong ([results/open-tests/T2.json](results/open-tests/T2.json)). Live on a demo Confluence site: 18 ordinary IT, HR and legal pages, 0 flagged ([results/open-tests/F3c-live.md](results/open-tests/F3c-live.md)). T3: 14 drug makers' own public pages for health professionals against the live label: 2 wrong at first, both Perse's misreading of a correct sentence, now 0 wrong of 37 numbers ([results/open-tests/T3.json](results/open-tests/T3.json)).
- Self-checks over 681 real FDA labels: 2,748 label numbers, 12,850 shorthand rewrites ("28d", "4 wks") and 9,678 temperature rewrites, with the bugs they found (now fixed and tested).

Every table and script: [docs/DETAILS.md](docs/DETAILS.md#checks).

## How it is built

A Forge app for Confluence in Node.js 24 with UI Kit: a byline item, a global page, page-event and scheduled triggers, a queue, Forge storage, a Rovo agent and a `rovo:mcp` module.

- `src/resolver/`: reads a label (SPL XML) into storage lines, each with its number, forms, condition and exact quote, and decides which line a page's number is about.
- `src/page/`: finds the storage numbers on a page; `fix.js` changes one of them as a string edit that leaves all markup alone.
- `src/history/`, `src/app/labels.js`: the walk through label versions. It gallops back from today's label until a version agrees, then bisects, within 12 reads.
- `src/app/`: the page history, the daily watch, the overview, comments, chart, audit, sample page, Rovo actions and products. `handlers.js` takes Forge as an argument so the tests can use fakes; `src/index.js` only connects them.
