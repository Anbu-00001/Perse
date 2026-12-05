# Held-out phrasing test, 2026-12-05

**Why.** A reviewer asked whether Perse reads the way real people write storage numbers ("good for", "toss after", "once you start using", "after first puncture"), or only the phrasings it was built on.

**How.**
- A separate AI model (Claude Sonnet) wrote the set. It had no access to Perse's code or this repository and was told only the products and the kinds of writers to imitate.
- The set is 40 pairs: a line it believed matches the current US label, and a twin with a plausible wrong number. Six pairs are decoys that name a medicine and a number of days but are not about storage ("refills are mailed every 28 days").
- The file was hashed before Perse saw it: `lines-2026-12-05.jsonl`, SHA-256 `646cbbf79e8cd8e8e602f0d7598a5476dbd2043573e7fb1fb77ed1e7239a5b7b`.
- The two predictions were logged before the run: at least 85% of the 68 storage lines get a finding, and at most 2 of the 12 decoys do.
- Each line was then checked on its own, as a one-line page, against live DailyMed (2026-12-05). The raw output is in `perse-run-2026-12-05.json`.

**Results.**

| | Count |
|---|---|
| Storage lines with a finding | 66 of 68 (97%) |
| Decoys with a finding | 0 of 12 |
| Storage lines Perse did not check | 2: "NovoLog vial after first puncture: 28/30 days". Both were listed as "Seen, not checked", not passed over in silence. "Puncture" was then added to the storage words, with a test; the open tests T1 and T2 gave the same results after the change. |

**Where Perse and the set's writer disagreed (7 lines).** Perse was right each time, by the labels on DailyMed.
- The writer's "right" lines for Prolia, Xgeva, Enbrel syringes and Simlandi pens said 14 days. Perse called all four out of date. The labels changed to 30 days: Prolia in version 180 (May 2025), Xgeva in version 174 (May 2025), Enbrel in version 199 (July 2022) and Simlandi in version 10 (July 2024). The model that wrote the set made the same mistakes Perse exists to catch.
- The three "wrong" twins at 30 days for the same products are right by today's labels. Perse said so.

**Sent to a person (9 lines).** Each one names a real ambiguity or a gap in the label:
- "pen" for Mounjaro and Wegovy, where the label gives different numbers for different pens;
- "vial" for Zepbound (21 days for the single-dose vial, 30 for the multiple-dose vial);
- unopened Toujeo at room temperature, for which the current label's storage table gives no number.

**Limits.** One writer, one run, 80 lines. The writer's "right" or "wrong" labels are its beliefs, not the truth: that is why the disagreements were read against the labels. No pharmacist has checked this set.
