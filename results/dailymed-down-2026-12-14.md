# When DailyMed cannot be reached (2026-12-14)

`node scripts/offline-run.js` runs the app's own checker on the sample's Prolia call guide with a fetch that fails for every request, so the shipped label copy (`src/products/label-copy.json`, built 2026-12-10) is the only source. This is a local run of the same code, not a run on a Confluence site.

- Requests tried: 4; all failed.
- Byline: "1 number doesn't match the label (1 waste)."
- The verdict is the same as with DailyMed up: "14 days was right for the March 2024 label the page cites; the label says 30 days since version 180 (May 12, 2025)."
- The finding says where the answer came from: "DailyMed could not be read just now, so this used Perse's dated copy of DailyMed, built on 2026-12-10. Perse will check again in 15 minutes, and then once a day for a week."

The run found that the Why panel, after the 2026-12-14 change that puts the two label sentences first, no longer showed that sentence. It now shows it under the label sentences (`staleNote` in src/frontend/rows.js; test/rows.test.js; mutants SNX1 and SNX2 caught).
