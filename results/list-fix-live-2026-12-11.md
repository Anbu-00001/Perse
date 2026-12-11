# Fixing a number from the Label changes list, live (2026-12-11)

Test page 6029334 on the test site, created 17:30 IST with one sentence: "Enbrel prefilled syringe: may be kept at room temperature up to 14 days." Perse checked it on publish: Wrong: waste, the label changed 14 to 30 days in version 199 (Jul 04, 2022).

A browser agent (an AI driving Chrome on the tester's own site) opened Apps → Perse → Label changes. In the etanercept row (14 → 30 days, version 199), the test page was listed with "Use the label's 30 days". One click showed "Change 14 days to 30 days" and "Cancel"; the second click answered "Changed 14 days to 30 days; the page history names the label version." No other page's button was touched.

The page now reads "up to 30 days". Page history, version 2: "Perse: etanercept 14 days → 30 days, per FDA label version 219 (Nov 25, 2026) on DailyMed". Version 199 is the version that changed the number; the note names the label in force when the fix was made (219). The note says "etanercept" because the site has "Show medicines by generic name" on.

Picture: [label-changes-fix.png](../docs/img/label-changes-fix.png) (cropped; no names in it).
