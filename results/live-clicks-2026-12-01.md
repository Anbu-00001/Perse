# Live run of the chart, the audit page and the Rovo chart, 2026-12-01

Run on the development site (app version 5.37.0) by Claude, driving Chrome through the Claude in Chrome extension; not by a person. Space: the site owner's personal space.

## Write the chart (overview page)
Products: Apidra, Enbrel, Lantus, Ozempic, Toujeo, Humira. Result shown: "Wrote "Medicine storage chart (Perse) 2026-12-01 08:27": 22 rows, 2 to read on the label." The page has 22 rows (Apidra 7, Enbrel 5, Humira 1, Lantus 4, Ozempic 3, Toujeo 2), each with its label sentence and version. Every Apidra row that gives a room temperature quotes "up to 77°F [25°C]". The two "see the label" lines are both Ozempic (two numbers in one table line). No blank cells, no number that contradicts its own quote.

## Make the audit page (overview page)
Result: "Medicine storage audit (Perse) 2026-12-01", shown as restricted ("Only specific people can access"). Summary: "86 storage numbers on 4 pages: 61 right, 12 wrong (waste), 7 wrong (patient risk), 2 wrong (other), 4 to check by hand." Tables: every number; one change by a person (2026-11-29, Soliqua 14 to 28 days, label version 25); no hand checks; no "not a drug number" marks.

**Bug found:** 47 of the 86 numbers came from the 22-row chart page, because each row's quoted label sentence was read as a second number. Fixed in commit 5fa9c80 (a column headed "The label says" is not read as the page's own number; test and mutant CH7 added). To re-check live after the next deploy.

## Rovo chart (Perse agent in Rovo chat)
Asked: "Make a storage chart for Enbrel, Lantus and Ozempic in space ~557058aa…". Rovo showed a "Please review: Write storage chart" card; confirmed once. About 20 s later it answered with a link to "Medicine storage chart (Perse) 2026-12-01 08:31" and the 12 rows it wrote, each with its label version and quote, and said two label lines are listed under "See the label". The page has the same 12 rows as the Enbrel, Lantus and Ozempic rows of the 08:27 chart.

## Plain Rovo and a stale storage number (2026-12-01, about 14:05 and 14:11 IST)
Asked plain Rovo (no agent) on the Confluence site: "How long can an Enbrel prefilled syringe stay at room temperature?" Both times it answered from memory, citing no page: "An Enbrel prefilled syringe can stay at room temperature for up to 14 days under the US labeling" and, in a new chat after the site's two stale pages were fixed with Perse, "for one period of up to 14 days. That's the US prescribing information." The current label (version 219) says 30 days for single-dose prefilled syringes; it has said 30 since version 199 (July 2022). Rovo cited no Confluence page in either answer, so this run does not show whether Rovo repeats a stale page; it shows that the assistant's own answer is out of date. Screenshot kept privately.

Both stale pages were fixed with Perse's one-click fix (confirm prompt: "Change '14 days' to 30 days on this page, as you? The page history keeps the old version."): the sample page at 14:08 IST and the live-test page at about 14:09 IST; each row now reads 30 days, other rows untouched.

## The audit after the fix (5.38.0, after "Check every page")
The audit reads each page's stored check, so the pages were checked again first. Result: "81 storage numbers on 11 pages" (6 with numbers): Acme drill chart 24, chart 08:27 24 (22 rows + 2 "see the label" lines; was 47), chart 08:31 14 (12 + 2; was 26), live test 6, sample 9, insulin glargine page 4. 52 right, 10 waste, 8 patient risk, 3 wrong (other), 8 to check by hand. 5.39.0 then changed the line to count only pages with numbers and say how many were checked (commit after 5fa9c80).

## Insulin by generic name (page "Perse live test: insulin glargine by generic name (2026-12-01)", made through the Atlassian MCP)
Predictions logged first; all four held:
- "Insulin glargine pen: once opened ... after 28 days" -> Needs Manual Verification: "insulin glargine" is in 3 labels, and they do not all agree with this number (BASAGLAR KwikPen: current; Lantus: current; TOUJEO: stale). Name the brand to check it.
- "Insulin glargine 300 units/mL pen ... after 56 days" -> Needs Manual Verification (BASAGLAR KwikPen: not in label; Lantus: not in label; TOUJEO: current).
- "Insulin glargine pen ... after 42 days" -> Not in label: wrong for every one (BASAGLAR KwikPen: not in label; Lantus: not in label; TOUJEO: stale), i.e. 42 days matches only an older Toujeo label.
- "Insulin glulisine vial ... up to 86°F ... 28 days" -> Too warm for the label, patient risk, quoting "28 days at room temperature up to 77°F (25°C)".
Note for the video: the verdict text names brands (BASAGLAR, Lantus, TOUJEO); show the verdict column, or crop.

## An outside agent through the Atlassian MCP server (2026-12-01, about 15:00 IST)
Claude Code (an outside agent) added Perse's MCP endpoint (https://mcp.atlassian.com/forge/c751eaef-f63f-4eb8-91d5-5c297643e384), signed in once, and saw two tools: check-storage-text and page-storage-findings.
- check-storage-text on Rovo's answer ("An Enbrel prefilled syringe can stay at room temperature for up to 14 days under the US labeling, at 68°F–77°F (20°C–25°C).") returned: "OUT OF DATE: it matched an older version of the label. ... the text matched label version 198 (May 06, 2022); the label changed to 30 days by version 199 (Jul 04, 2022). The text is stricter than the label (14 days vs 30 days): good medicine is thrown away", with both label sentences word for word.
- page-storage-findings on the insulin page (3440709) returned the same four verdicts as the overview.
- It showed one wording error: for a generic name on several labels, the headline said "no version of the label gives this number" while the detail said one label's older version did. Fixed in 5.40.0: "WRONG FOR EVERY LABEL with this name: no current label gives this number" (test and mutant RV9).
