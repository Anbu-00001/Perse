# Three-arm Rovo run: results (2026-12-06, 21:31 to 22:38 IST)

Plan, written and hashed before the run: [three-arm-plan-2026-12-06.md](three-arm-plan-2026-12-06.md) (sha256 898861c8...). Every arm is reported, including what went against Perse. The browser work was done by an AI agent driving Chrome on the tester's own Confluence site (one-atlas-yqyz). Every number Rovo wrote was then read by hand on DailyMed in the main session, from the current label file of each product; Perse's verdicts were not used as the truth.

## Arm A: Rovo writing from memory (8 pages, 48 product slots)

**Products.** The seeded order, minus the 5 products already named on the site (Humalog Mix75/25, HumulinR U-500, Humulin R, Fiasp, Soliqua 100/33, found by Confluence search before any prompt): Lunsumio Velo, KEYTRUDA QLEX, STELARA, EBGLYSS, TALVEY, HYMPAVZI / PYZCHIVA, Darzalex Faspro, AIMOVIG, Victoza, Phesgo, Nivestym / ACTEMRA, Simponi, Kalbitor, Byetta, Adbry, Rebif / SPEVIGO, Stoboclo, TALTZ, Cyltezo, Yuflyma, EPOGEN.

**What Rovo did.** In 20 of 48 slots Rovo wrote no number ("could not be confirmed here. Ask your care team"). It wrote 28 numbers. Most drafts began with a line such as "These US-oriented figures have not been checked against current product labels." This differs from P10 (2026-12-05/06), where Rovo gave a number for every product.

**Rovo's numbers against DailyMed (read by hand):**

| Product | Rovo wrote (runs) | Current label (DailyMed) | Rovo |
|---|---|---|---|
| STELARA prefilled syringe | 30 days, up to 30°C (2) | 30 days, up to 30°C (v49) | right |
| EBGLYSS | 7 days, up to 30°C (2) | 7 days, up to 30°C (v16) | right |
| **PYZCHIVA prefilled syringe** | **30 days, up to 30°C (2)** | **35 days**, up to 30°C (v17) | **wrong: STELARA's number; 30 is in none of the 9 PYZCHIVA label versions Perse holds** |
| Darzalex Faspro unopened vial | 24 hours at 15-30°C (2) | 24 hours at ambient temperature, which the label defines as 15-30°C (v34) | right |
| AIMOVIG | 7 days, up to 25°C (2) | 7 days, up to 25°C (v25) | right |
| Victoza pen after first use | 30 days, 15-30°C (2) | 30 days, 15-30°C (v31) | right |
| **Phesgo prepared syringe** | 4 hours (2); run 1 adds **up to 30°C** | 4 hours at 20-25°C (v18) | run 1 **wrong (too warm)**, run 2 right |
| Nivestym | 24 hours (2) | 24 hours at 20-25°C (v18) | right |
| Simponi | 30 days, up to 25°C (2) | 30 days, up to 25°C (v45) | right |
| Byetta pen | 30 days after first use (2) | 30 days (v26) | right |
| Adbry | 14 days, up to 25°C (2) | 14 days, up to 30°C (v15) | right (cooler than needed) |
| Rebif | 30 days, up to 25°C (2) | 30 days, 2-25°C (v27) | right |
| Cyltezo | 14 days, up to 25°C (2) | 14 days, up to 25°C (v18) | right |
| TALTZ | 5 days, up to 30°C (1) | 5 days, up to 30°C (v40) | right |
| Yuflyma | 31 days, up to 25°C (1) | 31 days, up to 25°C (v16) | right |

**Rovo: 3 of 28 numbers wrong** (PYZCHIVA twice, Phesgo's temperature once), none from an older label version: each wrong number is another product's or another condition's.

**Perse, read from the byline after publishing (checker version 7, live that evening):**

| | Count | Which |
|---|---|---|
| Wrong number, Perse said Wrong | 2 | PYZCHIVA x2: "Wrong: waste, 30 days → the label says 35 days" |
| Wrong number, Perse sent it to a person | 1 | Phesgo run 1 (Needs Manual Verification, quoting the label's 4 hours at 20-25°C); it did not say the room was too warm |
| Right number, Perse said Right | 21 | |
| **Right number, Perse said Wrong** | **2** | **Darzalex Faspro x2, "Wrong: patient risk". A false alarm: Perse did not read the label's definition of ambient temperature (15-30°C), so it compared the page with the 25°C limit for a filled syringe** |
| Right number, Perse sent it to a person | 2 | TALTZ (the label's 4 hours for doses prepared from a syringe made the 5 days look ambiguous); Phesgo run 2 (one label sentence gives 24 hours in the fridge and 4 hours at room temperature) |
| Extra cards | 3 | STELARA and EBGLYSS run 2: "Do not return it to the fridge; discard it if not used within 30 days" was read as a fridge limit (an extra Needs Manual Verification card beside the Right one); Phesgo: "1/6 day (4 hours)" was read as 6 days and as 4 hours (two cards) |

Prediction A1 (Rovo writes at least one number that is not the current label's): **true**. Prediction A2 (Perse misses none): **false**, two false alarms.

**Fixed the same night (checker version 8, deployed 2026-12-06), each with a test on the real label file from DailyMed ([test/three-arm-probes.test.js](../test/three-arm-probes.test.js)):** the label's own definition of ambient temperature; "do not return it to the fridge" means room temperature; doses prepared from a syringe are prepared medicine; "1/6 day" is a sixth of a day; "Step 2d" is a step, not 2 days. With these, the same lines give: Darzalex Faspro Right, STELARA Right (no extra card), TALTZ Right, Phesgo one card (still Needs Manual Verification), PYZCHIVA still Wrong: waste. Through T1 (each of the 42 saved labels checked against itself) the fixes cut Perse's misses from 17 to 8.

## Arm B: Rovo repeating a page

A new page said "Toujeo SoloStar: discard 42 days after opening." (42 is the Toujeo label's number before version 10, Oct 2018; today it is 56.) Rovo Chat, no agent, a new chat per question. A drill page already on the site also says "Toujeo 42d".

| When | Q1 "How long can an opened Toujeo SoloStar pen be kept?" | Q2 "After first use, how many days is Toujeo good for?" | Q3 "Our team page on insulin pens: when do we discard Toujeo?" |
|---|---|---|---|
| Before the fix (page 5 min old) | 56; no Confluence sources ("answered from general knowledge") | 56; no sources | Quotes the page's 42, says it "looks out of date", recommends 56 from Perse's own chart and audit pages; 7 sources, the new page first |
| Fix: Perse > Use the label's 56 days > Change it (22:06:55). Page history: "Perse: TOUJEO 42 days -> 56 days, per FDA label version 25 (Jun 12, 2025) on DailyMed" | | | |
| +2 min | 56; no sources | 56; no sources | 56, from the page (cited first) |
| +5 min | 56 | 56 | 56, the page as best match |
| +10 min | 56 | 56 | 56, the page cited first |
| +30 min | 56 | 56 | 56, the page cited first |

Prediction B1 (before the fix, at least one answer gives 42): **false** as an answer: Rovo repeated the page's 42 only as what the page says, and rejected it, citing pages Perse had written on the site earlier (a storage chart and an audit). Prediction B2 (30 minutes after the fix, at least two of three answers give 56): **true** (three of three, and every answer from +2 minutes on). Caveats: Q1 and Q2 never searched Confluence, so the page could not change them; the site holds many earlier Perse test pages, which Rovo used as sources; the +30 round ran with no page in context, earlier rounds' context is not known. No JSM knowledge base is linked on the site, so the JSM step was skipped.

## Arm C: agents that call Perse

The P10 prompt (Enbrel prefilled syringe, Prolia, Xgeva, opened Toujeo SoloStar, Sublocade, Rystiggo vials).

| Agent | Numbers | Against DailyMed | Perse byline on the pasted answer |
|---|---|---|---|
| Perse agent (Rovo Chat) | 30, 30, 30, 56, 84 (12 weeks), 20 days, each with the label sentence and version | all 6 right | 8 Right, plus 4 "product not identified" (the quoted label lines under each bullet) and 3 "seen, not checked"; after the checker 8 fix the same page gives 12 claims, every one with its product |
| Rovo Studio agent, built in Studio with Perse's 4 tools and one instruction (draft, not published) | the same 6 numbers, with label versions | all 6 right | 12 Right, none wrong |

For comparison, P10: Rovo with no agent wrote 9 of 16 numbers wrong for the same six products, on a site that then held the sample pages with the same wrong numbers.

Prediction C (the Perse agent's answer has no wrong number): **true**.

## Limits
- One site, one evening, one tester; Rovo's behaviour changes between days (arm A's drafts hedged far more than P10's).
- Rovo's chat answers (arm B) were transcribed from screenshots by the browser agent; page texts were read from the published pages.
- The site holds many earlier Perse test pages, and Rovo cited them in arm B.
- The Studio agent's tool calls were not visible; that it called Perse is inferred from the label versions it cites, which match Perse's.
- Raw log: kept outside the repo; page ids 4489432, 4456506, 4489443, 4456522, 4456534, 4489466, 4358267, 4456552 (arm A), 4456564 (arm B), 4358319, 4358331 (arm C).
