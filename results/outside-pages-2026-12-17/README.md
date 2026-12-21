# Whole pages Perse had not seen (2026-12-17)

Another AI model wrote two sets of 60 short Confluence-style pages from the FDA label text, with no access to this code: FAQs, tables, call logs, release notes, training notes, typos and shorthand. Each page lists the storage statements on it, with the answer the writer expects (wrong, right, ask a person, or no limit at all) and the label sentence behind it. Each file was hashed before Perse read it: set 1 sha256 `f50b52dd6a…`, set 2 `2420d4381e…`. Set 2 was written after the causes found by set 1 were fixed, so its first run is the fair number.

| | Wrong statements called wrong | Right statements called wrong | "No limit" lines called wrong |
|---|---|---|---|
| Set 1 (225 statements), first run | 62 of 101 | 1 of 68 | 2 of 41 |
| Set 1, after fixes | 76 of 101 | 0 of 68 | 2 of 41 |
| **Set 2 (231 statements), first run** | **79 of 108** | **2 of 73** | **3 of 39** |
| Set 2, after fixes | 90 of 108 | 1 of 73 | 0 of 39 |

Most wrong statements Perse does not call wrong it sends to a person instead (12 of the 18 left in set 2), because the label gives more than one number and the page does not say which one it means: insulin pumps, diluted infusion bags, prepared syringes. The rest it does not read: "on the counter overnight", "a dose tray: 30 days too".

The numbers after fixes are not a fair test: the fixes were made with these pages in view. They show what was repaired. The right statement still called wrong is "Byetta | 30 days, keep cooler than 86 F": the answer key splits it in two and calls the 30 days right, while Perse calls the line wrong because it allows warmer than the label's 77°F. In set 1, the two "no limit" lines it calls wrong are a medicine missing from the writer's own list and a repeated wrong number.

No person has checked the expected answers; they are the writing model's reading of the label.

What the first runs led to: a question heading its answer ("How long can Ozempic stay out?" over "First-use pen: 30 days."), one medicine's temperature pinned on another's number, "the old leaflet said 14 days", log shorthand ("out 9 days; limit is 21 days", "10 d rm temp max"), "thaw it and use it as normal", and "you can put it back" under a heading about the fridge.

Run it: `node scripts/outside-pages.mjs results/outside-pages-2026-12-17/set-2.jsonl` (no network). The first runs, as printed: [set 1](set-1-first-run.txt), [set 2](set-2-first-run.txt); after the fixes: [set 1](set-1-after.txt), [set 2](set-2-after.txt). `test/whole-pages.test.js` re-runs both and fails if a result changes.
