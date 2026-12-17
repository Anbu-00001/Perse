# Sentences Perse had not seen (2026-12-17)

Another AI model wrote these sentences from the label text only, with no access to this code: 150 in set 1, then 120 in set 2. Each has the answer it expects and why. Each file was hashed before Perse read it (sha256 `a37510773a…` and `a34b82aa5f…`). Set 2 was written after the causes found by set 1 were fixed, so its first run is the fair number.

| | Wrong statements called wrong, first run | Right or neutral statements called wrong, first run | Wrong statements called wrong, after fixes | Called wrong by mistake, after fixes |
|---|---|---|---|---|
| Set 1 (150) | 41 of 58 | 2 of 92 | 56 of 58 | 0 of 92 |
| Set 2 (120) | 38 of 53 | 2 of 67 | 50 of 53 | 0 of 67 |

The numbers after fixes are not a fair test: the fixes were made with these sentences in view. They show what was repaired. The ones still missed: two lines about an insulin pump's reservoir, and three that say a medicine in use *must* stay in the fridge where the label also allows room temperature. No person has checked the expected answers; they are the writing model's reading of the label.

What the two first runs led to: temperatures and freezing with no number of days, "opened 10 days ago, so 20 days remain", a conclusion in the next sentence ("was out for three weeks. Told her this is fine"), dosing intervals in words ("every six months"), and medicines in use put back in a fridge the label forbids.

Run it: `node scripts/outside.mjs results/outside-sentences-2026-12-17/set-2.jsonl` (no network). The first runs, as printed: [set 1](set-1-first-run.txt), [set 2](set-2-first-run.txt); the runs after the fixes: [set 1](set-1-after.txt), [set 2](set-2-after.txt).
