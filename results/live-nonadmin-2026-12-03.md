# As a user who is not a Confluence administrator (2026-12-03, dev 5.54.0)

14:08-14:11 UTC, the development site, a second account invited as an ordinary Confluence user, driven through Claude in Chrome (the account menu was checked first).

- **Overview.** "Tell page owners" is greyed out with "Only a Confluence administrator can turn this on or off."; clicking it changed nothing. Products: "Only a Confluence administrator can add or remove products." No private audit page of the admin's is listed.
- **Sample, as this user.** "Created "Perse sample: Acme medical information (fictional) (2026-12-03 14:09)" and 5 pages under it."
- **Enbrel page.** "Wrong: waste. 14 days → the label says 30 days since version 199 (Jul 04, 2022)." "Use the label's 30 days" → "Change it" → "Changed "14 days" to 30 days on the page." Reloaded: the page says 30 days, byline "Perse: 1 current". Page history, version 2 by this user: "Perse: ENBREL 14 days → 30 days, per FDA label version 219 (Nov 25, 2026) on DailyMed".
- **App reminder spec.** Wrong: patient risk for Humulin 70/30 KwikPen 31 days (label 10; 31 days is for the vial); Lantus, BASAGLAR, Humalog and Ozempic right.
- **Nurse training.** The "Lantus and Toujeo pens: 28 days" card: Needs Manual Verification, "28 days is right for Lantus, wrong for TOUJEO: give each product on this line its own number.", product "Lantus, TOUJEO" (the 2026-12-03 fix). The overview's product cell for the same row was still empty; fixed the same evening (0957baa, dev 5.55.0).
- **Rovo, as this user**, after the fix, on the Enbrel page: "...they are still right. "30 days" for ENBREL: Right (matches the label)..." with the label sentence.
