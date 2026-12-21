# Whole pages Perse had not seen, set 3 (2026-12-20)

After the work of December 17 to 20 we asked another AI model, with no access to this code, for a third set of 60 wiki and help-centre pages. It read only [its brief](brief.md) and [label sentences](labels.txt) for 45 medicines, drawn at random (seed 20261220) from the 145 whose labels give a room-temperature or in-use time. We named the version to be tested (commit `fd626b0`) before the pages were written, and hashed the file before Perse read it: sha256 `cbc65730f0e214a1b6d175c6a7dc10f7321461d43b309e098d8dd71a12f65c01`.

| | Called wrong | Sent to a person | No answer | Called right |
|---|---|---|---|---|
| 107 wrong statements, **first run** | **48** | 33 | 21 | 5 |
| the same, after fixes | 59 | 34 | 12 | 2 |
| 86 right statements, **first run** | **1** | 17 | 10 | 58 |
| 51 lines that set no limit, **first run** | **2** | 2 | 47 | 0 |

**This is a worse first run than set 2's (79 of 108).** Two differences show in the pages: the medicines were drawn at random, so many lines are about infusion bags, pumps, vials after mixing and prepared syringes, where one label gives several numbers and Perse asks a person; and many errors sit in shorthand, table rows and follow-up sentences.

The right statement it called wrong: a capped Tecentriq Hybreza syringe's 8 hours was compared with the vial's 4. The two lines with no limit were an infusion time and a dose timed "36 hours before egg collection"; both are fixed, and the Tecentriq line now goes to a person.

What it led to: a table headed "room-temp limits" was not read as storage; "hard stop at day 14" and "counts down from 10 days" in timer specs; "say to bin it"; "pop it back in the fridge" after a sentence saying the pen is open; "7 days, same as Ajovy" on a Xolair card was checked as Ajovy's.

The numbers after fixes are not a fair test: the fixes were made with these pages in view. No person has checked the expected answers; they are the writing model's reading of the label, and 5 of the 15 it would send to a person Perse calls wrong.

Run it: `node scripts/outside-pages.mjs results/outside-pages-2026-12-20/set-3.jsonl` (no network). [First run](set-3-first-run.txt), [after the fixes](set-3-after.txt). `test/whole-pages.test.js` re-runs it and fails if a result changes.
