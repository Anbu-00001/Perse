---
type: research
created: 2026-11-23
source: "S1 Sonnet chart retrace, 2026-11-25"
---
S1 report: 311 chart rows checked against FDA label history. Almost every chart matches the current US label. 33 rows do not (21 V2, 11 V4, 1 V3), and I found no US-sourced chart that allows longer storage than the label.

Labels: V = I read the file bytes myself. S = secondhand. I = my inference. The chart rows from Wisconsin, Vaya, the 2017 Pharmacist's Letter and Alberta are S, because I copied them from `evolve-fleet-2026-11-25/S2-wayback.md`. The other 8 charts and all label quotes are V.

**Files**, all under `/home/anbu/26_class/Perse/vault/Research/chart-retrace-2026-11-25/`:
- `rows.csv` has 311 rows. Columns are chart, product, form, condition, claim in days, verbatim quote, region, chart date and which source gave the date.
- `verdicts.csv` adds the verdict, the current label value, the label value at the chart date, the direction, the change window, and the verbatim label quotes with version and date for all 33 non-V1 rows.
- `scripts/` and `labels/` hold the code and downloaded labels. Rebuild with `build_rows.py`, then `verdicts.py`, then `recheck.py`.
- `labels/` has 172 new label XMLs for 38 products. That is about 20 over your cap of 150, because I added dates to pin down changes and a few extra products.

**Method:**
- Parsing: `-I` Python, refusal of any `<!ENTITY`, nothing downloaded was executed, `nice -n 19`.
- Mutation test: I changed the Humira truth value from 14 to 15 in a copy. Four rows flipped from V1 to V4 (D1, D2, D8, D13), so the classifier reacts to label data.

**Charts:** D1 hpsm (Feb 2015), D2 Alameda Pharmacist's Letter (Apr 2020), D4 Memorial Hermann (PDF dated 2018-07-23), D5 PharMerica (Apr 2023), D6 and D7 meded101 (Dec 2023, the only date is the URL path), D8 Cureus (2025-09-25), D10 PharMerica handout (Feb 2021). From S2: D11 Wisconsin (02/2017 and 06/2023), D12 Vaya (Oct 2024), D13 Pharmacist's Letter Sept 2017 (the IEHP copy), D14 Alberta (Canadian).

**Counts per verdict:**

| Verdict | Rows | Meaning |
|---|---|---|
| V1 | 278 | matches the current label line |
| V2 | 21 | matches only an older label version |
| V3 | 1 | matches a different line in the label |
| V4 | 11 | matches no label version |
| V5 | 0 | |

- **Direction of the 33 non-V1 rows:** 13 are SHORTER than the label (waste). 8 are forms that have since left the label. 5 are rows where direction does not apply (4 for a form that never existed, 1 for ambiguous chart text). 4 are LONGER-than-allowed, all non-US or SmPC-sourced.
- **Which charts agree with the label:** D7 (41/41), D6 (9/10), D14 (6/6) and D5 (58/60) agree almost entirely.
- **Which charts do not:** D11b, D13 and D2 have the highest share of non-V1 rows, mostly the 14-day Enbrel and Prolia figures.

**LONGER-than-allowed rows.** None comes from a US-labelled chart.
- **D8-221, Cureus Sept 2025, Neupogen vial, 7 days.**
  - Chart quote: "Filgrastim | Injection vial | Neupogen® | 2°C to 8°C | Up to 7 days | SmPC".
  - Label v116 (2013-01-17): "Any vial or prefilled syringe left at room temperature for greater than 24 hours should be discarded."
  - Label v167 (2026-11-13): "Discard any vial left at room temperature for greater than 24 hours."
  - No sampled version allows more than 24 hours, so V4. The chart's source column says SmPC, so this may be a non-US figure.
  - The chart is longer than the US label by 6 days.
- **D2-215, Pharmacist's Letter 2020, Neupogen, 14 days.** The chart says "(Canadian labeling)", so non-US and not an error.
- **D2-208 and D13-304, Enbrel, 60 days at 27°C.** Both say "Per Canadian labeling", so non-US and not an error.
- **Toujeo vial, 42 days (D11-266/267 and D11b-278/279, Wisconsin 2017 and 2023).** No Toujeo label version contains a vial; every version lists only SoloStar and Max SoloStar pens. This is a chart error about a form that never existed, not a longer-than-allowed number.

**V2 rows, with change dates.** All are SHORTER than the current label, except the first group.
- **Humulin R U-500 and Humalog Mix 50/50 vials (8 rows: D4-043/044/045/063/064/065, D5-151, D5-153).**
  - Chart values (U-500 vial 40 days, Mix 50/50 vial 28 days) were right while the vial was labelled.
  - The U-500 vial was last in v38 (2022-07-22) and is absent in v41 (2026-09-02).
  - The Mix 50/50 vial was last in v50 (2023-08-10) and is absent in v55 (2026-08-10).
  - Neither label's change date is pinned down more finely. Direction: form no longer labelled.
- **Enbrel single-dose syringe or SureClick, 14 days (D1-002, D2-207, D13-303).**
  - Label v198 (2022-05-06): "...at room temperature at 68°F to 77°F (20°C to 25°C) for a maximum single period of 14 days is permissible".
  - Label v199 (2022-07-04) and v218 (2026-05-20): the same sentence with 30 days.
  - It changed between 2022-05-06 and 2022-07-04. The multi-dose vial tray is still 14 days, so D1's vial row is V1.
  - All three charts (2015, 2020, 2017) were right when published.
  - S2 found D1 and D2 still live and unchanged, so they now understate by 16 days.
- **Prolia, 14 days (D2-209).**
  - Label v177 (2024-02-05): "...must be used within 14 days."
  - Label v180 (2025-05-12) and v186 (2026-07-07): "...must be used within 30 days."
  - Change window is 2024-02-05 to 2025-05-12 (v178 and v179 not sampled).
- **Xgeva, 14 days (D2-210).**
  - Label v172 (2024-03-21): "...within 14 days."
  - Label v174 (2025-05-15) and v177: "...within 30 days."
  - Change window is 2024-03-21 to 2025-05-15 (v173 not sampled).
- **Toujeo SoloStar, 28 or 42 days, 8 rows.**
  - Label history: v2 (2015-02-27) says 28 days ("must be discarded 28 days after being opened"). v7 (2015-10-22) says 42 days. v9 (2018-03-27) still says 42 days. v10 (2018-10-31) says 56 days ("Until expiration date 56 days"). v25 is the current label and also says 56.
  - The change to 56 falls between 2018-03-27 and 2018-10-31.
  - Chart date against label at that date:

| Row | Chart | Chart date | Label then | Chart value |
|---|---|---|---|---|
| D1-016 | hpsm | Feb 2015 | 28 | 28, correct then |
| D4-083/084 | Memorial Hermann | 2018-07-23 | 42 | 42, inside the change window, so unknown |
| D11b-280/281 | Wisconsin | 02/2017 | 42 | 28, wrong when published |
| D11-276/277 | Wisconsin | 06/2023 | 56 | 28, wrong when published |
| D12-282 | Vaya | Oct 2024 | 56 | 28, wrong when published |

  - Wisconsin 2017, Wisconsin 2023 and Vaya 2024 all state 28 days. That is a repeated error, not a stale copy of a once-correct chart. All of these are on the safe side (waste).

**V4 rows that are not LONGER.** D1 prints Humulin R vial, Humulin N vial and Humulin 70/30 vial at 28 days (D1-010, 012, 022). Every sampled label from 2013 or 2014 to now says 31 days, so these are SHORTER (waste) and wrong from the start. The earliest sampled versions (2006 and 2007) hold no day figure.

**V3 row.** D6-156 (Byetta, "unopened, 30 days"). The label's 30 days applies after first use ("Discard the pen 30 days after first use"). The chart layout is ambiguous, so I did not count it as a longer-than-allowed error.

**Could not check or caveats:**
- **Missing charts:** Wisconsin DHS (DNS fails), Vaya (HTTP 403), IEHP, ISBE and Alberta are unreachable from here. Their rows are S from S2. The `charts/` folders `pba`, `sf1`, `nyc`, `utol` and `mass` hold no usable chart text.
- **Cureus data:** I took Table 1 from Europe PMC (the PMC page returns a reCAPTCHA). Its source column says "SmPC", so D8 rows are flagged as possibly non-US. Nothing else there disagrees with the label.
- **D9 (NHS UK tool)** is not in the rows. It is a UK source.
- **Repackager label for Levemir.** DailyMed no longer holds Novo's own Levemir label. I used the A-S Medication repackager set (v1 2016-09 to v24 2024-10). Its storage text is in the patient information ("42 days"), and there is nothing for 2015. All 42-day Levemir rows are V1, but only with that caveat.
- **Xalatan.** DailyMed holds only 2024 Viatris versions, so the older Pfizer label is not held. The label_at_chart value is blank for D1, D2 and D10.
- **Humulin R vial, D4-039.** The 2018 label was silent on days when unopened; 31 days appears in the table from v27 (2019-12-03). The chart matches the current label, not the label of its day.
- **Products with no chart-date label held.** I did not download Copaxone, Rebif, NuvaRing, flu vaccines, Forteo, Saxenda, Bydureon or Remicade. D1, D2 and D6 rows for those are left out of `rows.csv`.
- **Pharmacist's Letter D3 (IEHP).** The live URL is unreachable; S2 found the archived copy is a Sept 2017 Pharmacist's Letter, not a 2019 chart.
- **Unrechecked rows.** My step 4 re-check covered only the 33 non-V1 rows. V1 verdicts rest on automated matching against hand-written label timelines.
- **Evidence nobody should overclaim.** No chart I could read prints a longer-than-allowed number for a US-labelled product. The one US-adjacent miss is the Neupogen 7 days, and its source column says SmPC.
## Addendum 2026-11-26 11:36 IST: SCHSA copy of chart D1 (no new rows)
- The Stanislaus County Health Services Agency PDF "STABILITY OF REFRIGERATED DRUGS", February 2015 (Wayback capture 2025-11-05, charts/manual-2026-11-26/schsa-wb/) is word-for-word identical to chart D1 (charts/hpsm/out.txt): 1,637 words each, 0 word differences (diff after whitespace normalisation).
- So its rows are already counted as D1 (29 rows, including Enbrel SureClick/syringe 14 days = V2 stale since 2022-07-04). Adding them again would double-count. Not added.
- New fact only: D1 was hosted by a second public health body, still online on 2025-11-05; the live URL returns 404 on 2026-11-26 (Anbu's browser). Removal date unknown.
