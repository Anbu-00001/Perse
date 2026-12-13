# A real pharmacy chart, typed into Confluence as printed, checked live (2026-12-11)

**Source:** the insulin section of a public pharmacy sheet, "Stability of Refrigerated Diabetes Medications at ROOM TEMPERATURE" (a US pharmacy's public website, uploaded in August 2020 and still online on 2026-12-10; the publisher is not named here, as on the other public charts). 20 rows, 25 numbers, typed into a test page on our demo site word for word. Perse checked it in production (app with checker version 36) on 2026-12-10 18:47 UTC; the findings below are from Perse's MCP tool `page-storage-findings` on that page.

| Result | Numbers | Which |
|---|---|---|
| Right | 20 | Admelog, Apidra, Basaglar, Fiasp, Humalog, Humalog Mix 50/50 pen, Humalog Mix 75/25 (pen and vial), Humulin N (pen and vial), Humulin 70/30 (pen and vial), Lantus, Levemir, Novolin 70/30, Novolin R, NovoLog, NovoLog Mix 70/30 (pen and vial), Tresiba |
| Wrong: waste, out of date | 1 | Toujeo pen 42 days: matched label version 9 (Mar 2018); 56 days since version 10 (Oct 31, 2018) |
| Wrong: waste | 1 | Novolin N vial 28 days: the label gives 42 days for the vial (28 is its FlexPen's number) |
| To a person, with the reason | 3 | Humalog Mix 50/50 vial (its line left the label in version 55, Aug 2026); "Humulin R & U-500" (one number for two strengths); Ryzodeg 70/30 (a medicine Perse does not hold) |

Both wrong numbers would throw good insulin away: the label allows longer. The same Toujeo number appears on another public page ([the sweep](sweep-2026-12-05.md)).

Typing this chart in found two reading faults, fixed before the live run with tests: a generic deep inside the brand's bracket ("Humalog Mix 75/25 (insulin lispro protamine + insulin lispro)") was read as a second product, and "Ryzodeg 70/30 (insulin aspart + degludec)" was read as NovoLog.

Limits: one chart, typed by us onto our own test site; the publisher has not been asked about this edition. The numbers were read against the labels on DailyMed by Perse; the two wrong ones were also read by hand on the label text quoted in the findings.

## The Perse agent on the same page, then one fix (2026-12-11, about 01:30 IST)
In Rovo Chat with the Perse agent, on this page: "Is anything on this page out of date against the FDA label?" The agent named the same two wrong numbers (Toujeo 42 days, label 56 since version 10, Oct 2018; Novolin N vial 28 days, label 42) with the label sentences, and listed the three left to a person. Asked to prepare a fix for the Toujeo number, it said nothing had changed yet and showed the change; after one confirm on Perse's card it changed only that cell, 42 to 56 days. The page's new version note reads: "Perse: TOUJEO 42 days -> 56 days, per FDA label version 25 (Jun 12, 2025) on DailyMed". It also offered the Novolin N fix (28 to 42 days), which was not applied. Run by a browser agent driven by the builder's AI assistant; screenshots in docs/img/real-chart-agent.png and real-chart-history.png (names blurred).
