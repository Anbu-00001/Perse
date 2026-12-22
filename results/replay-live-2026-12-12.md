# Replay a real label change, live (2026-12-12)

Production version 2.89.0, test site with "Tell page owners" and generic names on. Run by a browser agent working for the builder, 10:39-10:43 IST; texts copied from the screen.

**Why it exists.** The daily label watch acts only when DailyMed publishes a new version of a label a page uses. On a fresh site that may not happen for days, so a new user cannot see the step that sets Perse apart. A replay takes one of the real changes in the Label changes list and runs the watch's own re-check on a test page. Everything that is a replay says so.

## What happened

1. **Label changes tab → Every storage number the labels changed.** A person picked a space and clicked **Replay** on the row "etanercept ... at room temperature, 14 days → 30 days, version 199 (Jul 04, 2022)". Message: "Created “Replay: the etanercept label change of Jul 04, 2022 (version 198 to 199), 2026-12-12 05:10”. Open it: its byline shows the re-check within a minute."
2. **The test page** says what it is in its first paragraph ("Replay test page, made by Perse ... The change is real; the page and its timing are a replay. Not medical advice.") and holds one row with the number label version 198 gave: "ENBREL | single-dose prefilled syringe, SureClick, single-dose vial, cartridge | at room temperature | 14 days".
3. **The re-check** (popup "Checked 12/12/2026, 10:40:40 AM"): byline "Perse: 1 doesn't match the label (1 waste)". In the popup:
   > Replay on 2026-12-12: a person clicked Replay, and Perse checked this page again the way its daily label watch does, because the etanercept label changed (version 198 to 199). The label change is real; its timing here is a replay.

   The card: "Wrong: waste ... 14 days → the label says 30 days since version 199 (Jul 04, 2022)."
4. **Perse's owner comment** on the page: "1 storage number on this page does not match the current FDA label on DailyMed (checked because: replay of a real label change: the etanercept label changed (version 198 to 199)). ..." The Automation rule added its label `label-changed` to the page.
5. **The Perse page**, Label changes tab, first section, changed from "None yet." to:
   > Replay, 2026-12-12: the etanercept label, version 198 → 199. 1 page checked again.

   with the page link and its result.

## Fixed after this run (2.90.0)

- The intro said "changed it to 30 days"; Perse read that as a number with no storage words ("Seen, not checked: etanercept and 30 days ..."). The intro now gives no number.
- The title's time is marked UTC.
- With generic names on, the title and intro use the generic name (the table row keeps the label's own name so it is read for the right label).

## How it works

`src/app/replay.js` and `replayChange` in `src/app/handlers.js`. Before writing the page, Perse checks that the row names that label's product and matched the older version; otherwise it refuses. It records the page as checked against the older version (`use:<label>:<page>`), keeps the run in the dated list marked `replay`, and queues the same `check-page` job the watch queues, with a reason that starts "replay of a real label change". Tests: `test/replay.test.js`; mutants RPL1-9.

## Retake on 2.92.0 (2026-12-12, 05:29 UTC)

A second replay of the same row made page 6455451. Its byline showed "Perse: 1 doesn't match the label (1 waste)" about 2 minutes after the click. The popup, top to bottom: the "Checked ... against the FDA labels on DailyMed" line; "Replay on 2026-12-12: a person clicked Replay, and Perse checked this page again the way its daily label watch does, because the etanercept label changed (version 198 to 199). The label change is real; its timing here is a replay."; and the card "Wrong: waste etanercept, 14 days → the label says 30 days since version 199 (Jul 04, 2022)". No "Seen, not checked" line appears. Screenshot: docs/img/replay-popup.png. The fix button was not clicked.
