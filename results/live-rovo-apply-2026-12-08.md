# Live run: the Perse agent applies a fix in Rovo (2026-12-08, 22:21 to 22:23 IST)

Production install, the tester's own Confluence site with Rovo. The browser work was done by an AI agent driving Chrome; the builder's AI assistant then read the page history screenshot itself. Screenshots are not published here because they show the tester's name and email.

1. A test page, "Perse apply test 2026-12-08: Enbrel at room temperature" (page 4849666), began "Fictional sample for Perse; not medical advice" and said Enbrel single-dose prefilled syringes keep "for a maximum single period of 14 days" at room temperature.
2. The Perse byline said **Wrong: waste**: 14 days, the label says 30 days, changed in version 199.
3. In Rovo chat the Perse agent, asked whether the page was right, quoted label version 219. Asked to "apply them", it called `apply-storage-fix`; Rovo showed its confirm card ("Apply storage fix", Perse id fi450p4). After **Confirm** the agent replied: "I have applied the fix to page 4849666. ... ENBREL: Changed "14 days" to "30 days", per label version 219."
4. The page then said 30 days. Its page history showed version 2 with the note "Perse: ENBREL 14 days → 30 days, per FDA label version 219 (Nov 25, 2026) on DailyMed", saved as the person who confirmed.

What this does not show: one page, one number, one run.
