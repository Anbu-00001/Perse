# Perse

**Medicine storage numbers in Confluence and JSM knowledge-base pages, checked against the FDA label when written and whenever it changes.**

Atlassian's help names the most common reason AI answers go wrong: "the source information is incorrect". Its advice is to "set reminders to check your knowledge base for accuracy" ([Atlassian](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-your-knowledge-base-to-improve-the-quality-of-ai-answers/)). Perse is that check for numbers copied from FDA labels. Labels keep moving: in 2026, 138 of the 180 labels Perse reads got 309 new versions, and 4 of them changed a storage number ([results](results/label-churn-2026-12-12.md)). A pharmacy's insulin chart, online on 2026-12-11, gives a Toujeo pen 42 days at room temperature; its label changed that to 56 in version 10 (October 31, 2018).

On that chart, typed into Confluence as printed, Perse found 20 numbers right, 2 wrong and 3 for a person. It dated the Toujeo change; after one confirm it changed only that cell, and the page history names the label version ([results](results/real-chart-live-2026-12-11.md)). Perse gives no medical advice: a person confirms every change.

## Why Atlassian's own tools don't do this

Each line below was read on Atlassian's own pages on 2026-12-11.

| What Atlassian has | What it does | Why it misses an old number |
|---|---|---|
| A Rovo agent in an automation rule ([Atlassian](https://support.atlassian.com/rovo/docs/agents-in-automations/)) | Reviews a page when it is published, or on a timer ("every 2 days at 8am") | It runs when the page changes or the clock says so. Nothing tells it that an FDA label changed, which is when a right page becomes wrong |
| Rovo's ready-made agents ([Atlassian](https://support.atlassian.com/rovo/docs/atlassian-agents/)) | The nearest, Content Reviewer, helps "improve clarity, grammar, tone, and readability" | None checks a page against an outside source |
| Content manager ([Atlassian](https://support.atlassian.com/confluence-cloud/docs/manage-your-content-tree/)) | "Last active" shows pages nobody has viewed, updated or commented on | A chart people read every day is "active" and can still be wrong |
| Verified pages | A person's tick that someone looked | The tick stays when the label changes |
| [ROVO-730](https://jira.atlassian.com/browse/ROVO-730), "Knowledge Source Freshness Monitoring for Rovo Agents" | A customer's request, "Gathering Interest" since April 2026 | Not built, and about page age. Its own words: "Freshness is not correctness." |
| The Atlassian Marketplace, searched for "FDA", "DailyMed" and "medication" | Document control, validation and backup apps | No app reads an FDA label or the numbers on a page |

**What only Perse does.** It knows which FDA label each number on a page comes from. When DailyMed publishes a new version of that label, Perse re-checks only the pages that use it. It says which label version changed the number and when, offers a one-number fix that a person confirms, and writes the label version into the page history. In 2026 alone, 4 storage numbers changed in the 180 labels Perse reads ([results](results/label-churn-2026-12-12.md)). A page that copied one of them was right the day it was written, and nothing in Confluence would say when it stopped being right.

| The Perse agent reviews the real chart | After one confirm, the fix and its history note |
|---|---|
| ![Rovo Chat with the Perse agent on a page holding a pharmacy's insulin chart: Toujeo 42 days is Wrong: waste, the label says 56 days since version 10 (2018); Novolin N vial 28 days is Wrong: waste, the label says 42](docs/img/real-chart-agent.png) | ![Version history: Toujeo 42 days changed to 56, note "Perse: TOUJEO 42 days -> 56 days, per FDA label version 25 (Jun 12, 2025) on DailyMed"](docs/img/real-chart-history.png) |

| The verdict on a page | The fix, after a confirm | The page history |
|---|---|---|
| ![Perse on a page: Enbrel 14 days is Wrong: waste; the label says 30 since version 199 (Jul 2022)](docs/img/verdicts.png) | ![Use the label's 30 days, then Change it](docs/img/fix.png) | ![The new page version's note names FDA label version 219](docs/img/history.png) |

**Codegeist 2026 category:** Apps for Specialized Industries (healthcare). **Bonus prize entered:** Best Agents (Rovo): the Perse agent has seven actions, one of which applies a fix after the person confirms; four of them are also tools on the Atlassian MCP server and in Rovo Studio, where any custom agent can be given them.

**Any Rovo agent can check with Perse.** A custom agent built in Rovo Studio, given Perse's tools and told to review pages, checked the real chart with one call to Perse's Page storage findings (10 Rovo credits) and named the Novolin N error with its label version ([the run](results/studio-reviewer-2026-12-11.md)).

| A Rovo Studio agent's review: each right number with its label sentence and version | Its one tool call: Perse's Page storage findings |
|---|---|
| ![The end of the Studio agent's answer on the real chart: Apidra, Basaglar, Fiasp, Humalog and Humalog Mix numbers right, each quoting the FDA label sentence and version; "13 additional findings were not listed"](docs/img/studio-reviewer-answer.png) | ![Rovo's Debug response for the agent "Storage page reviewer (test)": one call to Page storage findings, 2.43 seconds, 10 estimated Rovo credits](docs/img/studio-reviewer-debug.png) |

Perse checks storage numbers at three moments, without anyone asking for the last two:

- **When someone asks.** In Rovo Chat the Perse agent, or any Rovo Studio agent given Perse's tools, reviews a page or a draft against the label (above).
- **When a page is published or edited.** Each number gets a state, **Right**, **Wrong: waste**, **Wrong: patient risk**, **Which one?**, **See the label** or **Needs Manual Verification**, with the label sentences and the label version that changed it. After a confirm, one click changes the number as that person, and the page history names the label version.
- **When the FDA label changes.** A daily watch reads new label versions and lists the pages here that still give the old number.

So Perse answers a question we found no other tool asking of someone else's text: how old is this page's medicine knowledge?

## Who it is for

1. **Patient-support and help-centre teams** at drug, device, telehealth and health-software companies that answer from Confluence or a JSM knowledge base. In JSM, Rovo turns resolved tickets into knowledge-base drafts saved to Confluence ([Atlassian](https://support.atlassian.com/jira-service-management-cloud/docs/manage-knowledge-bases-with-rovo/)). Atlassian offers Rovo and the AI in Confluence and JSM to HIPAA customers, but lists its MCP server as not HIPAA-compliant ([Atlassian](https://support.atlassian.com/organization-administration/docs/use-rovo-for-hipaa-organizations/)), so on such sites use the Perse agent inside Confluence or JSM, not the outside-agent tools.
2. **Health-software teams** whose specs set storage and throw-away reminders (the sample's app reminder spec).
3. **Medical-information teams.** The nearest tool, Veeva Falcon MLR, cross-checks claims against approved labels; its page says nothing about which label version changed a number or watching for new versions ([docs/DETAILS.md](docs/DETAILS.md#how-it-differs-from-label-tools-that-exist)).

The gap, plainly: no public source shows a real team's own pages with an out-of-date number. The nearest we have: a pharmacy's published insulin chart, typed into Confluence as printed and checked live: 20 of its 25 numbers right, Toujeo's 42 days out of date since October 2018, a Novolin N vial's 28 days where the label gives 42, and 3 sent to a person with the reason ([results](results/real-chart-live-2026-12-11.md)). The real errors below are on public web pages, and the Rovo tests ran on our test sites.

## Try it in ten minutes

Without Rovo, steps 2 to 5 work; step 6 needs Rovo on the site, and step 7 needs a site administrator.

You need a Confluence Cloud site where you can install apps. Perse needs no settings or keys: it reads DailyMed, the US National Library of Medicine's public label site. On 2026-12-05 steps 2 to 6 ran on the production install, on a site with Rovo, as a user who is not a site administrator; step 7 needs a site administrator to turn the tools on, and ran with Claude Code as the outside agent ([results/live-production-2026-12-05.md](results/live-production-2026-12-05.md)). Earlier, steps 2 to 6 ran on a live site with the development install, and steps 2 to 5 again as a user who is not a Confluence administrator ([results/live-run-2026-11-29.md](results/live-run-2026-11-29.md), [results/live-clicks-2026-12-01.md](results/live-clicks-2026-12-01.md)). The production version was installed on a second, fresh site from the install link on 2026-12-01, and steps 2 to 5 ran there again on 2026-12-03 with the five-page sample: 15 of 15 as below ([results/live-fresh-site-2026-12-03.md](results/live-fresh-site-2026-12-03.md)). On 2026-12-02 the one-page sample became the five-page sample in steps 2 and 3. Created from the button on the development site the same day, it scored 15 of 15 against its sealed answer key, all five pages checked within 11 seconds ([results/drill/D2.md](results/drill/D2.md)).

1. **Install** with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=confluence) (Confluence Cloud; a site admin installs it).
2. **Make the sample.** Open **Apps → Perse**. Under "Try it on a sample", pick a space and click **Create the sample**. It writes five short pages of the kinds a medical-information or patient-support team writes, for a made-up company: a standard response, a call guide, nurse training, an app's reminder spec and an excursion answer. Each says it is fictional and not medical advice; the medicines and their labels are real. [drill/acme-key.json](drill/acme-key.json) says what the label says about each of its 15 numbers, with the label sentence; its hash was committed before the sample existed. A sixth is not made up: the real pharmacy insulin chart above, typed as printed (20 right, Toujeo and Novolin N wrong, 3 to a person).
3. **Read the verdicts.** Open a page and click **Perse** under its title. If Rovo is on, the popup's **Ask the Perse agent in Rovo** asks the agent "is this page right?" (step 6). Against the saved label files Perse gives: Enbrel 14 days and Prolia 14 days out of date (the labels say 30); Humulin 70/30 KwikPen 31 days a patient risk (the pen's number is 10 days; 31 is the vial's); Apidra up to 86°F too warm; "Lantus and Toujeo pens: 28 days" right for Lantus and wrong for Toujeo, so a person splits the line; the made-up "data on file" 30 days for Humira beyond the label, as the page says; six numbers right; and nothing for the call guide's enrolment, shipping and refill days. That is 15 of 15 against the key, against the saved files and live. On Rovo's page: Enbrel and Prolia 14 days out of date, Rystiggo 8 days a patient risk (too few days, and up to 86°F where the label allows 77°F), and Xgeva 30, Toujeo 56 and Sublocade 84 days right: 6 of 6 against its key with Perse's dated copy of the labels; the whole-site screenshot shows the same page checked on a live site. The Enbrel finding quotes label version 198 (May 2022), the last that allowed 14 days, and version 199 (July 2022), which changed it to 30.
4. **Fix one.** Click **Use the label's 30 days**, then **Change it**. The page now says 30 days, and its history keeps the old version with a note naming the label version.
5. **See the whole site.** Back in **Apps → Perse**: every wrong number on the pages you can open, wrong ones first. The **Label changes** tab lists every storage number the FDA labels changed for the products Perse knows (33 changes in 24 products in the saved copy), with both label sentences and the pages here that still give the old number. Under **Tools**, **Check any text** checks a line you paste; four starter lines say what you should see.
6. **Ask Rovo** (Rovo must be on for your site). Click **Ask the Perse agent in Rovo** in the byline, or open the Perse agent in Rovo chat, and ask "Which label version is 'Enbrel syringe, room temp, 14 days' from?", "What is out of date in this space?", or "Make a storage chart for Enbrel, Lantus and Ozempic in this space" (Rovo asks you to confirm before it writes). To make an agent of your own ask Perse first: in Rovo Studio, open or create the agent, under **Tools** pick Perse's **Answer storage question**, and add to its instructions "Before you give any storage time or temperature, call the Perse tool Answer storage question and use only what it returns, with the label version it names."
7. **Use it from an outside agent (optional).** A site or organisation admin turns on outside access: in Atlassian Administration, **Apps > Sites**, pick the site, **Connected apps**, **View app details** for Perse, then under **Tools** click **Enable tools**. Connect your agent to `https://mcp.atlassian.com/forge/c751eaef-f63f-4eb8-91d5-5c297643e384` and give it `skills/perse-label-check/SKILL.md`.

Screens from runs of these steps: the verdict and why on 2026-12-06, "is this page right?" and the custom Rovo Studio agent on 2026-12-10, the app spec and check any text on 2026-12-05 (production install, with Rovo); the whole site on 2026-12-07; the change, page history and the two other Rovo answers on 2026-12-03; the knowledge base, label changes and Rovo's draft retaken on 2026-12-06. The pages are the fictional sample; the overview counts every sample made on that site.

| 3. The verdict | 3. Why | 4. The change |
|---|---|---|
| ![Perse panel on the Enbrel standard response: 14 days, label says 30 since version 199 (Jul 2022)](docs/img/verdicts.png) | ![Why: the page matched label version 198; version 199 changed it to 30 days](docs/img/why.png) | ![After "Use the label's 30 days": Perse asks before changing the page, then "Changed 14 days to 30 days"](docs/img/fix.png) |
| **4. The page history** | **3. A wrong number that risks the patient** | **5. The whole site** |
| ![Page history: the new version's note names FDA label version 219](docs/img/history.png) | ![App reminder spec: Humulin 70/30 KwikPen 31 days, the label says 10; 31 days is for the vial. Four rows right](docs/img/app-spec.png) | ![Overview: every number that doesn't match the label, with the version that changed it](docs/img/overview.png) |
| **6. Rovo: is this page right?** | **6. Rovo: what should I change?** | **6. Rovo: the plain question** |
| ![Rovo's Perse agent answers "Is this page right?": "No, this page is Wrong: waste". The page says 14 days for Enbrel; the label says 30 days (version 219, and since version 199, Jul 2022)](docs/img/rovo-check.png) | ![Rovo prepares the change and the steps to apply it; nothing changed](docs/img/rovo-fix.png) | ![Rovo answers "How long can an opened Lantus pen stay out of the fridge?" with the label line and version](docs/img/rovo-answer.png) |
| **A Jira Service Management knowledge-base article** | **The same article in the help center** | |
| ![A fictional patient-support article in the knowledge base of a JSM service project: both 14 days are Wrong: waste, changed in Simlandi label version 10 (Jul 2024)](docs/img/jsm-kb.png) | ![The article as customers read it; Perse shows only to the people who write it](docs/img/jsm-portal.png) | [How this was run](results/drill/F1b-jsm-kb.md) |
| **5. Label changes** | **5. Check any text** | |
| ![Every storage number the labels changed, with the version and date, and the pages here that still give the old number](docs/img/label-changes.png) | ![Check any text: "NovoLog vials can be used for 42 days after opening" is Wrong: patient risk; the label says 28 days](docs/img/check-any-text.png) | |

## It has already found real ones

- **Apidra kept too warm.** A diabetes educator's public insulin storage chart let opened Apidra (insulin glulisine) vials and pens be kept at up to 86 °F. The label says 77 °F (25 °C). Its author, Beverly Thomassian, RN, CDCES, founder of Diabetes Ed Services, checked the label and wrote back: "You are absolutely correct. I will update the storage sheet" (2026-12-01, named with her permission; [results/publisher-confirmation-2026-12-01.md](results/publisher-confirmation-2026-12-01.md)).
- **Lantus or Toujeo: where a guess is dangerous.** Once opened, a Lantus pen keeps 28 days and a Toujeo pen 56, and both are insulin glargine. When a page names only the generic and the labels disagree, Perse sends the number to a person instead of picking a label (run live on 2026-12-01).
- **Medicine thrown away.** A health plan's public fridge chart, still online in November 2026, says Enbrel prefilled syringes keep 14 days at room temperature. The label has said 30 days without a break since version 199 (July 2022). Each syringe thrown away between day 14 and day 30 costs about $2,081, what US pharmacies pay for it (NADAC, 2026-11-18).
- **A drug page two and a half years behind.** A large US health system's public adalimumab-ryvk (Simlandi) page, with drug information from a drug-information company and last updated Dec 1, 2026, says it keeps "up to 14 days" at room temperature. The Simlandi label said 14 days until version 9 and has said 30 days since version 10 (July 3, 2024), so medicine is thrown away 16 days early. Perse dated the change on its own; we then read both label versions on DailyMed by hand. We reported it; the health system passed it to the drug-information company, which opened a review on 2026-12-04 ([results/mayo-adalimumab-ryvk-2026-12-02.md](results/mayo-adalimumab-ryvk-2026-12-02.md)). A publisher is named only after it has had our note, as this one has; charts whose publishers have not answered stay sealed ([results/charts-sealed.md](results/charts-sealed.md)).
- **A patient risk on a page updated in 2026.** A consumer drug-database page last updated May 12, 2026 says Rystiggo (rozanolixizumab) vials keep "up to 30 days" at room temperature. The label cut that to 20 days in version 5 (May 8, 2025), so the page allows 10 days too many. It was found by a search planned and hashed before it ran, and Perse's MCP tool on the production install called the page's sentence "Wrong: patient risk", dated to version 5 ([results/sweep-2026-12-05.md](results/sweep-2026-12-05.md)).


In all, 17 numbers in public US charts disagree with the current label. 13 were already wrong on the day they were written, and 4 became wrong when the label changed, so Perse checks a number both when a page is written and whenever its label changes. Of 7 charts downloaded again on 2026-11-26, 5 still print the wrong number. Their publishers were sent a note on 2026-11-27, and the list is sealed by hash until 2026-12-12 ([results/charts-sealed.md](results/charts-sealed.md)). Most of these errors are stricter than the label, so good medicine is thrown away; two are looser, which puts patients at risk.

## What it does

- **Every page.** Each storage number with a named product shows one of six states, **Right**, **Wrong: waste**, **Wrong: patient risk**, **Which one?**, **See the label** or **Needs Manual Verification**, with the label sentence it relies on. Three more come only from the page or a person: **Beyond the label (stated)** when the page itself says it goes past the label, **Wrong** when a person checked a number and found it wrong, and **Not a drug number** when a person marks it so.
- **When it went wrong.** For an out-of-date number: the last label version that agreed and the first that changed, with dates. From the page's own history: "right when written, wrong since the label changed" or "out of date the day it was written".
- **Fix it.** One wrong day count, changed as the person who clicked, after a confirm. If Perse cannot be sure which occurrence on the page it is, it refuses and says to change it by hand.
- **Watch the labels.** Every day Perse checks DailyMed for new label versions and re-checks only the pages that relied on an older one. A page whose labels did not change says so, with the date of the last daily check ("Labels unchanged as of 2027-01-12"), so an old page check is not mistaken for a stopped watch. New versions are common: of the 180 labels Perse knows, 138 got a new version in 2026 (DailyMed publication dates, counted 2026-12-10).
- **The past.** "Was this page right on 1 March 2024?" reads the page and each label as they stood then.
- **The site.** An overview of every wrong number, filtered to the pages the viewer can open. Site-wide controls are for Confluence administrators only.
- **Tell people.** One click (under "More tools" in the byline) comments for the page's watchers. An administrator can turn on a comment that mentions the page owner (off by default).
- **Write the chart and keep the audit.** A storage chart written from today's labels, each row checked before it is written; a private audit page listing every number, its label version and every change, with who and when.
- **Rovo and MCP.** A Rovo agent with seven actions (answer a storage question from the label, check a sentence, check a page, list what is out of date in a whole space, prepare a page's fixes without changing anything, apply those fixes as you after Rovo asks you to confirm, write a chart). Four of them (all but the space list, the fix applier and the chart writer) are exposed to outside agents through the Atlassian MCP server, with `skills/perse-label-check/SKILL.md`; the applier and the chart writer are not, so outside agents can read but not write. Details and live runs: [docs/MCP-and-Rovo.md](docs/MCP-and-Rovo.md).
- **Products.** 180 medicines by brand and generic name, nearly all refrigerated injectables: insulins, GLP-1s, biologics (arthritis, psoriasis, migraine, MS), growth and fertility hormones, under-the-skin cancer medicines, the two tuberculin skin-test vials (Tubersol, Aplisol; opened vials are discarded after 30 days), and four inhalers whose labels set a limit after the foil pouch is opened (Advair Diskus, Breo Ellipta, Symbicort, Ventolin HFA). An administrator can add another from DailyMed.

Each feature in full, with the live run or test behind it: [docs/DETAILS.md](docs/DETAILS.md).

## What it does not do

- US FDA labels only. Durations ("28 days", "two weeks") and room-temperature limits only, not doses or concentrations.
- Perse calls no outside service but DailyMed, and sends it only a label's id and version number (or, when an administrator adds a product, the name they typed). Page text is not sent outside Atlassian, unless an administrator turns on the MCP tools: then an outside agent a person connects receives Perse's findings, which quote the page, for pages that person can open.
- Label text comes from DailyMed (source: National Library of Medicine); the labels are submitted to the FDA by the companies that make the medicines. Perse quotes only the storage sentences it checks, with the label version they come from.
- DailyMed keeps only some old label versions. When the one needed is missing, Perse says so and does not guess.
- The date beside a label version is the day DailyMed published that version, which can be months after the date in the label file. When a version is an older label published again (Enbrel version 198, May 2022, is dated April 2021), Perse says so and names the earlier version that already gave the new number.

## How well it works

Rows from public storage charts, each one product, form, condition and number. The "truth" for each row was made by a separate AI model that read only the label sentences. **No pharmacist has checked these rows yet**; a blind grade of 30 rows was sent to three university drug information pharmacists, and none has replied.

| Set | Rows | Agrees "right" | Agrees "wrong" | Sent to manual check | False alarms | Wrongly "right" |
|---|---|---|---|---|---|---|
| Held-out, pre-registered run (10 public US charts, collected after the code was frozen) | 106 | 73 | 4 | 27 (25.5%) | 0 | 2 (1 an error in the truth, 1 a real miss; failed its bar) |
| Held-out, later run (post-hoc, after the temperature check was added) | 106 | 85 | 5 | 15 (14%) | 0 | 1 (an error in the truth) |
| Development set (charts used while building) | 311 | 251 | 15 | 44 (14%) | 1 (disputed: a European label's number) | 0 |

The pre-registered run failed its own bar. Its real miss was the Apidra chart above: Perse then checked only days, so the temperature check was added, and the chart's author has since confirmed the error. Every later run is reported as post-hoc.

## Checks

- `npm test`: 543 tests. Parser and label-history tests read 50 real FDA label files, including 15 probe lines from an outside review run end to end (`test/real-label-probes.test.js`); the Forge entry points run against fake Confluence, storage, queue and DailyMed.
- `npm run mutants`: breaks each of 634 rules in a copy of the code ("a vial's number is not a pen's") and checks that a test fails each time. The last full run (GitHub Actions, 2026-12-11) ran all 587 rules then in the code: 583 were caught and 4 were not. Three of the 4 now have tests and are caught; the fourth changes a message line that no test, chart or held-out sentence reaches, so it stays listed as not caught (see DETAILS).
- `npm run open-tests`: each of the 42 FDA labels saved in the repo becomes a page and is checked against itself, so any "wrong" is a miss. 8 wrong of 641 numbers on 2026-12-06 (all one Pyzchiva sentence), all listed in [results/open-tests/T1.json](results/open-tests/T1.json). T2: 31 ordinary public wiki pages with numbers like "messages are kept for 7 days": nothing flagged on them; placed on a page titled for a medicine, 4 of 28 such sentences still flagged as Needs Manual Verification, none wrong ([results/open-tests/T2.json](results/open-tests/T2.json)). Live on a demo Confluence site: 18 ordinary IT, HR and legal pages, 0 flagged ([results/open-tests/F3c-live.md](results/open-tests/F3c-live.md)). T3: 14 drug makers' own public pages for health professionals against the live label: 2 wrong at first, both Perse's misreading of a correct sentence, now 0 wrong of 37 numbers ([results/open-tests/T3.json](results/open-tests/T3.json)).
- Self-checks over 681 real FDA labels: 2,748 label numbers, 12,850 shorthand rewrites ("28d", "4 wks") and 9,678 temperature rewrites, with the bugs they found (now fixed and tested).

Every table and script: [docs/DETAILS.md](docs/DETAILS.md#checks).

## How it is built

A Forge app for Confluence in Node.js 24 with UI Kit: a byline item, a global page, page-event and scheduled triggers, a queue, Forge storage, a Rovo agent and a `rovo:mcp` module.

- `src/resolver/`: reads a label (SPL XML) into storage lines, each with its number, forms, condition and exact quote, and decides which line a page's number is about.
- `src/page/`: finds the storage numbers on a page; `fix.js` changes one of them as a string edit that leaves all markup alone.
- `src/history/`, `src/app/labels.js`: the walk through label versions. It gallops back from today's label until a version agrees, then bisects, within 12 reads of older versions plus today's label.
- `src/app/`: the page history, the daily watch, the overview, comments, chart, audit, sample page, Rovo actions and products. `handlers.js` takes Forge as an argument so the tests can use fakes; `src/index.js` only connects them.
