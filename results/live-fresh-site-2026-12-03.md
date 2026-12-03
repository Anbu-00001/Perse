# README steps 2-5 on the second site (2026-12-03)

Site: the second Confluence site, production install (2.3.0 at the start; 2.4.0 rolled out during the run, which is why the date box already reads "Pick a date"). Run in Chrome by a browser agent; every text below was read from the page. The site already held the 2026-12-01 sample, so the overview counts both.

**Step 2 (13:31 UTC).** "Create the sample" in a personal space:
> Created "Perse sample: Acme medical information (fictional) (2026-12-03 13:31)" and 5 pages under it. Open it Each page's byline shows its result within a few minutes.

Every byline had its result when first opened (checked 13:31:49 to 13:31:55 UTC).

**Step 3.** The 15 numbers, against the README's prediction:

| Page | Perse said | README |
|---|---|---|
| SR-014 Enbrel | Wrong: waste. 14 days, the label says 30 days since version 199 (Jul 04, 2022) | yes |
| Prolia call guide | Wrong: waste. 14 days, the label says 30 days since version 180 (May 12, 2025). Nothing on the enrolment, shipping and refill days | yes |
| Nurse training | Needs Manual Verification: "28 days is right for Lantus, wrong for TOUJEO: give each product on this line its own number". Wrong: patient risk: Apidra SoloStar 28 days, the page allows warmer than the label. Right: Humalog 28 days (v87) | yes |
| App reminder spec | Wrong: patient risk: Humulin 70/30 31 days, the label says 10; 31 days is for another form. Right: Lantus 28 (v36), BASAGLAR 28 (v35), Humalog 28 (v87), Ozempic 56 (v20) | yes |
| SR-022 Humira | Beyond the label (stated): 30 days, the label says 14, as the page itself says. Right: Humira 14 days (v2154) | yes |

Six right, as the README says. One display fault: the Lantus/Toujeo card said "product not identified" under its text. Fixed the same day (18aad68): the card names the products.

**Step 4.** "Use the label's 30 days" asked: "Change "14 days" to 30 days on the page, as you? The page history keeps the old version." After "Change it":
> Changed "14 days" to 30 days on the page. Perse is checking the page again; this card updates in a few seconds.
> 2026-12-03: ENBREL 14 days -> 30 days, label version 219, by (the user)

Reloaded: the page says 30 days; byline "Perse: 1 current". Page history, version 2 note: "Perse: ENBREL 14 days -> 30 days, per FDA label version 219 (Nov 25, 2026) on DailyMed".

**Step 5.** Overview: "7 pages 21 numbers 10 current 9 don't match the label (4 patient risk, 5 waste); 1 beyond the label, as their pages say 1 need manual verification 0 checked by hand" (both samples).
- Write the chart (Enbrel, Lantus, Ozempic): "Wrote "Medicine storage chart (Perse) 2026-12-03 13:37": 12 rows, 2 to read on the label." The two are Ozempic rows. One is the prefilled syringe's 28 days, which is right (Ozempic label v20 lists syringes), but Perse's check of its own row read the pen sentence, so it asks a person to read the label. Known limit.
- Make the audit page: "Wrote "Medicine storage audit (Perse) 2026-12-03": 26 numbers on 6 pages." It opened as a private page.

Step 6 needs Rovo, which this site does not have; it ran on the development site the same day ([drill/R9-rovo-live.md](drill/R9-rovo-live.md)).
