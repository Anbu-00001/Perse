# The Perse agent in Rovo fixes the sample's call guide, live (2026-12-14)

Production 2.106.0, the test site, generic names switched off for this run (brand names on screen) and back on afterwards. Page 6717465 is the sample's "Acme call guide CG-07" (Prolia 14 days, copied from the March 2024 label). Driven in Chrome; times are UTC.

| UTC | Step |
|---|---|
| ~11:43 | Tools → Try it on a sample created the six sample pages. |
| ~11:45 | Byline: "Perse: 1 doesn't match the label (1 waste)". **Why** listed, in order: the reason, the page's sentence, label version 178 (Mar 18, 2024, 14 days, "when the page was right"), label version 180 (May 12, 2025, 30 days, "changed"), the effect, the version strip, when the page was written ([docs/img/cg07-why.png](../docs/img/cg07-why.png)). |
| ~11:46 | **Ask the Perse agent in Rovo** sent its question. The agent: the page says 14 days, the current label (version 186) says 30, and version 180 changed it on May 12, 2025. |
| ~11:46 | "Fix it." The agent prepared the change (Perse id f1dhlhl8: "14 days" → 30 days, per label version 186) and said nothing had been changed yet. |
| 11:47 | "Apply it." Rovo showed its confirm card "Please review: Apply storage fix, Page id 6717465, Perse ids f1dhlhl8" ([docs/img/loop.png](../docs/img/loop.png), panel 2). After **Confirm selected**, Perse's log: `rovo apply-fix principal yes` 11:47:05, `fix on page 6717465: 200`. The agent replied: Changed: "14 days" → "30 days" for Prolia, per label version 186. |
| after reload | Byline "Perse: 1 right". The page says "use within 30 days". Page history version 2: "Perse: Prolia 14 days -> 30 days, per FDA label version 186 (Jul 07, 2026) on DailyMed". Perse also posted its owner comment ("Fixed: 14 days (Prolia) is now 30 days, per FDA label version 186 …"), because the tell-owners setting was on. |

Three Rovo messages in all. The sample is fictional; the label sentences, versions and dates are DailyMed's.
