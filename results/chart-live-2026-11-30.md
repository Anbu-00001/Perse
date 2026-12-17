# Chart writer against live DailyMed, 2026-11-30 (about 03:00 UTC)

Run: `node scripts/chart-live.mjs etanercept lantus toujeo ozempic humira prolia` (the same `writeChart` the app runs, with live DailyMed; nothing written to Confluence). The script was added to the repo on 2026-12-17; the run above used the same code from outside it.

Result: 16 rows written, 2 listed as "see the label", 0 labels failed, 11.3 s. Checking the whole written page again: 32 numbers current (the 16 rows and the 16 label sentences quoted in them), 2 to check by hand (the 2 "see the label" sentences).

| Product | Form | How it is kept | Up to | Label version |
|---|---|---|---|---|
| ENBREL | form not named in the label sentence | prepared or in a pump, in the refrigerator | 14 | 219 |
| ENBREL | single-dose prefilled syringe, SureClick, single-dose vial, cartridge | at room temperature | 30 | 219 |
| ENBREL | dose tray, multiple-dose vial | at room temperature | 14 | 219 |
| ENBREL | dose tray | at room temperature | 14 | 219 |
| ENBREL | vial | prepared or in a pump, in the refrigerator | 14 | 219 |
| Humira | form not named in the label sentence | at room temperature | 14 | 2154 |
| Lantus | multiple-dose vial | unopened, at room temperature | 28 | 36 |
| Lantus | multiple-dose vial | in use, refrigerated or at room temperature | 28 | 36 |
| Lantus | SoloStar | unopened, at room temperature | 28 | 36 |
| Lantus | SoloStar | in use, at room temperature | 28 | 36 |
| Ozempic | pen | in use, refrigerated or at room temperature | 56 | 20 |
| Ozempic | prefilled syringe | at room temperature | 28 | 20 |
| Ozempic | form not named in the label sentence | in use, in the refrigerator | 56 | 20 |
| Prolia | form not named in the label sentence | at room temperature | 30 | 186 |
| TOUJEO | SoloStar | in use, at room temperature | 56 | 25 |
| TOUJEO | Max SoloStar | in use, at room temperature | 56 | 25 |

Not written as numbers (see the label): Ozempic, any form, in use at room temperature, 56 days; Ozempic, any form, at room temperature, 28 days. Perse's own check of these two rows did not come out right, so they were not written as numbers.

Each written row carries the label's sentence, for example Ozempic prefilled syringe: "If needed, the syringe can be kept from 8°C to 30°C (46°F to 86°F) up to 28 days." (label version 20).
