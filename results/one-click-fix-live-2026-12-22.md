# From the popup to a corrected page: one click, one confirm (live run, 2026-12-22)

Perse 2.130.0 in production, Confluence test site, one run. We wrote the page for the test: "Rovo test 5: rozanolixizumab-noli vial", with two 30-day limits. The current label says 20 days. A browser agent did the clicking on our instructions.

1. After publishing and one reload the popup said: 2 numbers don't match the label, both patient risk; 20 days since version 5 (May 08, 2025).
2. One click on **Ask the Perse agent in Rovo to fix it**. Rovo opened and the button sent the request itself. Nothing was typed.
3. The Perse agent prepared the fix and went straight to the confirm card. Its Change line, as shown:
   > Update the storage instructions for rozanolixizumab-noli from 30 days to 20 days in 2 places, according to FDA label version 11 (current; changed in version 5). This affects the text: "Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days. Discard the vial 30 days after..."
4. One click on **Confirm selected**. After a reload both numbers read 20 days and the line under the title said "Perse: 2 right". Page history, versions 2 and 3: "Perse: rozanolixizumab-noli 30 days -> 20 days, per FDA label version 11 (Oct 26, 2026) on DailyMed". Perse replied to its own comment: "Fixed".

On Dec 17 the same fix needed a second message, "Apply it." ([that run](card-live-2026-12-17.md)). The button now asks for the fix and the change together.

What was not neat: Rovo's closing reply listed the same change twice, once for each place, and said that nothing was changed "during the preparation phase". The open page showed the old numbers until it was reloaded.
