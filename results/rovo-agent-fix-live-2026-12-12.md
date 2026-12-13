# The Perse agent in Rovo fixes a page, live (2026-12-12)

Production 2.104.0, the test site, generic names on. Page 6586598 is a Replay test page (Prolia's 14 days from label version 178). Times are UTC.

| UTC | Step |
|---|---|
| ~16:52 | Byline: "Perse: 1 doesn't match the label (1 waste)". In the Perse popup, **Ask the Perse agent in Rovo** opened the agent with its question ("Is this page right? …"), sent as is. Reply: no; the page says 14 days, the label says 30. Perse's log: `rovo page-findings` 16:52:06. |
| ~16:52:40 | Asked "Fix it." The agent prepared the change (Perse id f13pdhxt: 14 days → 30 days, label version 186) and said nothing had been changed yet. Log: `rovo prepare-fix` 16:52:42. |
| ~16:53:15 | Asked "Apply it." Rovo showed its confirm card for the Perse action "Apply storage fix"; the person confirmed. Log: `rovo apply-fix principal yes` 16:53:19 (Forge passed the confirming person's account id, so the fix record and audit page name who confirmed), then `fix on page 6586598: 200` 16:53:21. The agent replied that it had applied the fix. |
| after reload | Byline: "Perse: 1 right". The page says 30 days. Page history, version 2, by the person who confirmed: "Perse: denosumab (DailyMed label 49e5) 14 days -> 30 days, per FDA label version 186 (Jul 07, 2026) on DailyMed". |

Three Rovo messages in all. The agent ran after the `rovo:skill` was added (SKILL.md now says only the Perse agent in Rovo may apply a prepared fix, after Rovo's confirm).
