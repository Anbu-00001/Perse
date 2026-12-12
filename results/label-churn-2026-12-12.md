# How often the labels Perse reads change (run 2026-12-11)

`node scripts/label-churn.js 2026` counts the label versions saved in
[src/products/label-copy.json](../src/products/label-copy.json) (180 labels, built 2026-12-10):

> 2026: 138 of 180 labels got 309 new versions; 4 changed a storage number (5 numbers)

Most new versions change something other than storage: safety sections, packaging, the
manufacturer's address. The four that changed a storage number, each read by hand in the
DailyMed label files for both versions:

| Label | Before | After |
|---|---|---|
| Osenvelt (denosumab-bmwo), version 6, Feb 2, 2026 | version 5 (Sep 2025): at room temperature, "used within 30 days" | "a single period of up to 63 days" |
| Steqeyma (ustekinumab-stba), version 12, Apr 14, 2026 | version 6 (Apr 22, 2025): vials and prefilled syringes at up to 86°F, "up to 15 days" | syringes at up to 77°F, "up to 31 days"; vials still 15 days (versions 7-11 were never published) |
| Keytruda Qlex, version 18, Aug 12, 2026 | version 17: in the refrigerator "up to 24 hours" | "up to 96 hours" |
| Selarsdi (ustekinumab-aekn), version 18, Nov 16, 2026 | version 16 (Jun 26, 2026): diluted infusion at room temperature "up to 4 hours"; infusion "completely administered within four hours of the dilution" | "up to 7 hours"; "completed within 8 hours after the dilution" (version 17 is not on DailyMed) |

A page that copied one of these numbers before the change was right when it was written and
is out of date now.

Steqeyma was found by a second reader (the round-10 challenge). Perse's page check already caught it; the Label changes list missed it because version 12 split one vial-and-syringe line into one line per form. Since 2026-12-11 the list compares such lines form by form (test/label-changes-split.test.js). Nobody edited it. That is the case the label watch exists for.

Across all US prescription labels, DailyMed lists 17,805 of 52,525 with a version published in
2026 (any change, not only storage;
[query](https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json?doctype=34391-3&published_date=2026-01-01&published_date_comparison=gte&pagesize=1), read 2026-12-11).


**Update 2026-12-12.** The second Selarsdi number was hidden until Perse stopped reading "Infuse ... over a period of at least one hour" as a storage limit: that line had given the same form and condition two different numbers, so the list left both out. Four label versions changed a storage number in 2026, as before; they changed five numbers.
