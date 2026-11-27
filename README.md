# Perse

Perse checks the medicine storage numbers in Confluence pages against the FDA label. For each number it says whether it is still right. If it is not, Perse says which label version changed it and when, which product form it applies to, and whether the error throws good medicine away or keeps medicine past its limit.

Clinics and pharmacies keep fridge charts, handling guides and policies in Confluence: "Enbrel prefilled syringe: room temperature up to 14 days." Those numbers come from the drug's label, and labels change. When they do, nothing tells the page. Perse reads the label's version history on DailyMed, so it can say "this was right until version 199 (July 2022)" rather than just "this is wrong".

This repository is being built for Codegeist 2026.

## What it does

**On every page (byline).** Each storage or handling number with a named product gets one verdict, and every verdict quotes the label sentence it relies on:

| Verdict | Meaning |
|---|---|
| Current | Matches the current label for that form and condition. |
| Out of date | Matched an older version of the label. Perse shows the last label sentence that agreed and the first one that changed, with version numbers and dates. |
| Not in label | No version of the label it read gives this number for this form. |
| Right for another form | The number is real, but the label gives it for a different form (a vial's limit written next to a pen). |
| Too warm for the label | The days are right, but the page allows a warmer room than the label ever does (86 °F where the label says 77 °F). |
| Needs Manual Verification | The page does not say enough to pick one label line, or the label has no line for it. Perse does not guess. |

For each wrong number Perse also says:

- **The effect.** A stricter limit means waste; a looser one means patient risk.
- **When it was written.** Perse searches the page's own history for the first version that held the number. It then reports either "right when written, wrong since the label changed on 2022-07-04: 1606 days" or "out of date the day it was written".

**Was this page right on a past date?** Pick a date. Perse reads the page as it stood then and each label as it stood then. Where DailyMed's version list skips numbers, the answer says it may not be exact.

**Label watch.** Once a day Perse checks DailyMed for new label versions. It re-checks only the pages that were checked against an older version.

**Site overview.** One page lists every number that is out of date or needs checking, across the site. It is filtered to the pages the viewing person can open (checked in unit tests, not yet on a live site).

**Rovo agent.** Ask "Which label version is this number from?" and paste a sentence, or an answer an AI assistant gave you. Or ask about a page. The agent repeats Perse's verdict and the label quote, and it is told never to invent a number.

**Add a product.** Perse knows 46 products by brand and generic name (insulins, GLP-1s and biologics). Anyone who can open the overview can add another by finding its label on DailyMed. Perse reads the names from the label itself and records who added it.

**"Not a drug number".** A person can mark a false catch. Perse records who marked it and when. The mark stays on that number when other parts of the page are edited.

## What it does not do

- US FDA labels (DailyMed) only.
- It checks durations ("28 days", "two weeks") and room-temperature limits. It does not check doses, concentrations or other numbers.
- DailyMed keeps only some old label versions. When the one needed is missing, Perse says so and does not guess.
- It reads at most 12 old label versions per number and 8 old page versions per page. Past that, the dates it reports are marked as approximate, and the byline says how many later label versions it did not read.

## How well it works

There are two sets of rows taken from public storage charts. Every row is one product, form, condition and number. The "truth" for each row was made by a separate AI model that read only the label sentences. **No pharmacist has checked these rows.**

| Set | Rows | Agrees "current" | Agrees "wrong" | Sent to manual check | False alarms | Wrongly "current" |
|---|---|---|---|---|---|---|
| Held-out (10 public US charts, collected after the code was frozen) | 106 | 85 | 5 | 15 (14%) | 0 | 1 (an error in the truth) |
| Development set (charts used while building) | 311 | 251 | 15 | 44 (14%) | 1 (disputed: a European label's number) | 0 |

The held-out set's first, pre-registered run failed its own bar. It marked 2 rows "current" that the truth called wrong. One was an error in the truth: the label does allow it, in a sentence the truth-maker's reader dropped. The other was a real miss. A 2025 public chart allows an insulin pen 28 days up to 86 °F, but that pen's label allows 77 °F. Perse checked only days then, so the temperature check was added. Every later run is reported separately as post-hoc. The per-row files are kept outside this repository.

## Checks

- `npm test` runs 89 unit tests against real FDA label files in `test/fixtures/labels/`.
- `npm run mutants` breaks each of 80 rules in a copy of the code (for example "a vial's number is not a pen's") and confirms that at least one test fails every time.
- `npm run eval:retrace -- --rows <file> --labels <dir>` runs the checker over a set of rows.

## How it is built

A Forge app for Confluence, written in Node.js 24 with UI Kit. It calls DailyMed, and nothing else outside Atlassian.

- `src/resolver/`: reads a label (SPL XML) into storage lines, each with its number, forms, condition and exact quote. Then it decides which line a page's number is about.
- `src/history/`, `src/app/labels.js`: the walk through label versions. It gallops back from today's label until a version agrees, then bisects; leftover reads search the newer unread gaps.
- `src/app/written.js`, `src/app/asof.js`: the page's own history.
- `src/app/watch.js`: the daily label watch.
- `src/app/rovo.js`, `src/app/products.js`: the Rovo actions and adding products.
