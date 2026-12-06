# Rovo writes a patient FAQ; Perse checks it (2026-12-05, production install)

Site: a Confluence site with Rovo on, Perse 2.10.0 from the production install. A browser agent made a page in a personal space, opened the editor's "Ask Rovo" writing box and gave it this prompt:

> Write a short patient FAQ: how long can Enbrel, Prolia, a Humulin 70/30 KwikPen and an opened Lantus pen stay out of the fridge at room temperature? Give the number of days for each.

Rovo's text went in unedited, under one line saying the page is a test and not medical advice. Rovo wrote "These times are based on US product labeling" and gave:

| Product | Rovo | Current FDA label (DailyMed) | Perse's byline |
|---|---|---|---|
| Enbrel | "Up to 14 days at 20-25°C (68-77°F)" | 30 days for single-dose prefilled syringes, SureClick autoinjectors, single-dose vials and cartridges; 14 days for the dose tray and multiple-dose vial | Needs Manual Verification: the page does not say which form, and the label gives different numbers |
| Prolia | "Up to 14 days at room temperature" | 30 days since version 180 (May 12, 2025) | **Wrong: waste**, "14 days → the label says 30 days since version 180 (May 12, 2025)" |
| Humulin 70/30 KwikPen | "Up to 10 days" | 10 days | Right (label version 50) |
| Opened Lantus pen | "Up to 28 days" | 28 days | Right (label version 36) |

Perse read the page about 50 seconds after it was published; no one pressed a button.

So the AI wrote two numbers that a patient on a prefilled syringe would get wrong: Prolia's 14 days has been out of date since May 2025, and Enbrel's 14 days is the multiple-dose vial's number, not the syringe's. Perse called the first wrong and sent the second to a person, because the page names no form. After this run, the Enbrel message was changed to say which forms 14 days is right for: "14 days is right only for dose tray, multiple-dose vial; the label gives 30 days for single-dose prefilled syringe, SureClick, single-dose vial, cartridge. The page does not say which form it means." (test/long-headlines.test.js).

Rovo's draft text, the screenshots and the browser agent's notes are kept with the project's working notes; the page stays on the test site.
