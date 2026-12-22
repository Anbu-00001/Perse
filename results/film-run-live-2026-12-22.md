# The film's run: publish, mark, one confirm, and the help desk's AI before and after (live, 2026-12-22)

Perse 2.132.0 in production, on our own test site. Screen recorded; the film uses these recordings with the waits cut. We wrote the article for the film. Its two 30s come from a public drug page that still said 30 days that afternoon. The current FDA label says 20 days, and has since version 5 (May 08, 2025). The person on the film clicked Publish and Confirm; a browser agent did the other clicks and the typing on our instructions.

1. **20:14 IST, publish.** "Rozanolixizumab-noli vial out of the fridge: how long is it good?", page 8585263. About 11 seconds after the click Confluence showed Perse's comment: "2 storage numbers on this page do not match th…"
2. **About 20:17, the test help desk's AI** (Jira Service Management, customer chat), asked "How long can a rozanolixizumab-noli vial stay at room temperature?": "up to **30 days**". It listed two articles as sources, and wrote about the other one: "This article mentions a 20-day limit in some sections, but the most recent updates in the primary storage guide specify 30 days." It had seen both numbers and took the newer page's.
3. **The popup on the page:** "2 numbers don't match the label (2 patient risk). 30 days → the label says 20 days since version 5 (May 08, 2025)."
4. **20:19, the fix.** One click on **Ask the Perse agent in Rovo to fix it**, nothing typed, then one click on **Confirm selected**. Both numbers now say 20, and the line under the title says "Perse: 2 right". Page history: "Perse: rozanolixizumab-noli 30 days → 20 days, per FDA label version 11 (Oct 26, 2026) on DailyMed".
5. **About 20:23, the same question again:** "up to **20 days**".

On a second test site the same evening, **Replay** on the label change of May 8, 2025 made a test page with the old 30 days, and Perse marked it: 1 patient risk, 30 days → 20 days. The label change is real; its timing there is a replay.

What was not neat: the open page kept showing 30 until it was reloaded, and Perse's fix is saved as two page versions, one for each number. This is one run. An AI's answer can differ from one time to the next: [on Dec 15](jsm-vial-live-2026-12-15.md) the same help desk said "either 20 or 30 days" before the fix.
