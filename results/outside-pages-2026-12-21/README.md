# Whole pages Perse had not seen, set 4 (2026-12-21)

After the fixes of December 20 and 21 we asked another AI model, with no access to this code, for 40 more wiki and help-centre pages. The rules were set 3's: it read only [its brief](brief.md) and [label sentences](labels.txt) for 30 medicines, drawn at random (seed 20261221) from the 147 whose labels give a room-temperature or in-use time. We committed the brief and the version to be tested (`c474cd0`) before the pages were written, and committed the pages before Perse read them: sha256 `e16afe7f34c2ebf522008c8d4dcb840344df821df08898502694f16fbe00ebe5`. (Those commits are in our working repository; GitHub gets them squashed.)

| | Called wrong | Sent to a person | No answer | Called right |
|---|---|---|---|---|
| 61 wrong statements, **first run** | **37** | 14 | 10 | 0 |
| the same, after fixes | 45 | 10 | 6 | 0 |
| 50 right statements, **first run** | **0** | 12 | 12 | 26 |
| 35 lines that set no limit, **first run** | **1** | 0 | 34 | 0 |

Set 3's first run was 48 of 107, on medicines drawn the same way. We had guessed at least 65% and at most two false alarms: it was 61%, and one.

The false alarm: "The old leaflet said syringes could be out for 3 days. Ignore it." was read as the page's own limit. Of the nine answers the key sends to a person, Perse called one wrong: a sentence after the number, in brackets, lent it the vial's form.

What it led to: a line of "out-of-fridge timers"; a list of "medicine: days" under a sentence that says what the days are; "if it has been out 72 hours it is still fine"; "if you haven't used it by then, put it back in the fridge"; and the two mistakes above. Not fixed: "red at 3 weeks" in a reminder spec, "Advair is the same 6 weeks", and most lines about diluted infusion bags, where Perse asks a person.

The numbers after fixes are not a fair test: the fixes were made with these pages in view. No person has checked the expected answers; they are the writing model's reading of the label.

Run it: `node scripts/outside-pages.mjs results/outside-pages-2026-12-21/set-4.jsonl` (no network). [First run](set-4-first-run.txt), [after the fixes](set-4-after.txt). `test/whole-pages.test.js` re-runs it and fails if a result changes.
