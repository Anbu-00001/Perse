# README steps 2 to 7 on the production install, with Rovo (2026-12-05)

Site: a Confluence site with Rovo on. The development install was removed and the production version installed from the CLI (2.7.0 at the start; 2.8.0, with the two fixes below, deployed during the run). Steps 2 to 6 were run in Chrome by a browser agent signed in as a user who is not a site administrator; every text below was read from the page. Step 7 was run by Claude Code as the outside agent.

**Step 2.** "Create the sample" in a space this user cannot write to said: "Confluence returned 404. You may not be able to add pages in that space." In the user's personal space:
> Created "Perse sample: Acme medical information (fictional) (2026-12-05 05:58)" and 5 pages under it.

**Step 3.** The 15 numbers, against the README:

| Page | Perse said | README |
|---|---|---|
| SR-014 Enbrel | Wrong: waste. "14 days → the label says 30 days since version 199 (Jul 04, 2022)"; the page was right until version 198 (May 06, 2022) | yes |
| Prolia call guide | Wrong: waste. "14 days → the label says 30 days since version 180 (May 12, 2025)". Nothing on the enrolment, shipping and refill days | yes |
| Nurse training | Wrong: patient risk: Apidra SoloStar 28 days, "the days match, but the page allows warmer than the label". Needs Manual Verification: "28 days is right for Lantus, wrong for TOUJEO: give each product on this line its own number". Right: Humalog vial 28 days (v87) | yes |
| App reminder spec | Wrong: patient risk: "31 days → the label says 10 days; 31 days is for another form" (Humulin 70/30 KwikPen). Right: Lantus 28 (v36), Basaglar 28 (v35), Humalog 28 (v87), Ozempic 56 (v20) | yes |
| SR-022 Humira | Beyond the label (stated): "30 days is beyond the label (it says 14 days), as the page itself says". Right: Humira 14 days (v2154) | yes |

Every byline popup showed the "Ask the Perse agent in Rovo" button.

**Step 4.** "Use the label's 30 days", then "Change it" ("Change "14 days" to 30 days on the page, as you? The page history keeps the old version."). The page now says "for a maximum single period of 30 days". Page history, version 2: "Perse: ENBREL 14 days → 30 days, per FDA label version 219 (Nov 25, 2026) on DailyMed".

**Step 5.** Overview after the fix: "6 pages, 12 numbers, 7 current, 3 don't match the label (2 patient risk, 1 waste); 1 beyond the label, as their pages say, 1 need manual verification, 0 checked by hand." Label changes tab: "Every storage number the labels changed (27)"; the only row with a page still giving the old number was Prolia (the call guide). Check any text, on 2.7.0: the Simlandi and Enbrel starters gave the verdicts printed beside them; the NovoLog and "backups" starters left the spinner running.

**Step 6.** "Ask the Perse agent in Rovo" on the Humira page sent "Is this page right? Check its storage numbers against the FDA label." and the agent answered for that page (label version 2154). Then asked "Which label version is 'Enbrel syringe, room temp, 14 days' from?":
> The storage instruction "Enbrel syringe, room temp, 14 days" is out of date. It was last correct in label version 198 (May 06, 2022). The label changed to 30 days starting with version 199 (Jul 04, 2022).

**Step 7.** A site administrator turned on the tools (Atlassian Administration, Connected apps, Perse, Enable tools); the MCP connection then listed the four tools. `check-storage-text` on "Prolia prefilled syringe: once out of the fridge, use within 14 days at room temperature." returned:
> "14 days" for Prolia: Wrong: waste (out of date: an older label version gave it). Out of date: the text matched label version 178 (Mar 18, 2024); the label changed to 30 days by version 180 (May 12, 2025).

with both label sentences quoted.

**Found and fixed during the run (2.8.0).**
- The NovoLog starter read 12 older label versions, about 75 seconds; Forge ends a call from the page at 25 seconds, the call failed and the spinner never ended. Calls a person waits on (Check any text, the agent's check and question) now stop reading older versions after 15 seconds and say "Perse stopped reading older label versions to answer in time; ask again and it reads further back." Every button that waits on Perse now ends its spinner when a call fails. Tests: `test/answer-in-time.test.js`.
- The sample's 404 message stayed on screen after the user picked another space; it now clears, and the button is off while the pages are written.
- The counters said "7 current" while the cards say "Right"; they now say "right" too.

Rechecked on 2.8.0: all four Check any text starters ended and gave the verdicts printed beside them; NovoLog 42 days, "Wrong: patient risk (not in the label for this form)", answered in about 6 to 10 seconds; the backups line, "No storage or handling numbers with a known product were found."
