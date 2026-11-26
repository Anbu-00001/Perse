# Perse

Perse is being built to check the numbers in Confluence pages against the FDA label version they came from: which numbers are wrong, since when, for which product form, and whether the error wastes medicine or puts patients at risk.

This repository is being built for Codegeist 2026.

## What is here so far: the form resolver

One label sentence can cover several forms of a product, and different forms can have different limits. Enbrel's prefilled syringes may stay at room temperature for 30 days, while its multiple-dose vial (dose tray) is limited to 14. A page that says "Enbrel: 14 days at room temperature" is right for one form and wrong for the others.

`src/resolver/` reads a label (SPL XML from DailyMed) into storage lines: each number with the forms and the condition it applies to, and the exact label text it came from. It then decides which line a number on a page is about:

- **Current**: the page matches the label line for its form and condition.
- **Mismatch**: the label gives a different number. If the page's number belongs to another line (another form, for example), Perse quotes that line.
- **Needs Manual Verification**: the page does not say enough to pick one line (no form named, and the forms differ), names a form or strength the label does not list, or the label gives no number for it. Perse never guesses.

Every answer quotes the label text it relies on.

## Checks

- `npm test` runs the unit tests against real FDA labels in `test/fixtures/labels/`.
- `npm run mutants` breaks each safety rule in a copy of the code and confirms that a test fails every time.
- `npm run eval:retrace -- --rows <file> --labels <dir>` runs the resolver over a set of hand-checked rows. The rows themselves are kept outside this repository.
