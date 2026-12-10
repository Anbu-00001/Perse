# Perse in Rovo and through the Atlassian MCP server

The problem Perse works on also shows up in AI answers. Asked on 2026-12-01 how long an Enbrel prefilled syringe keeps at room temperature, plain Rovo answered from memory "up to 14 days under the US labeling". The FDA label has said 30 days without a break since version 199 (July 4, 2022). So Perse gives agents the same check it gives pages: the label's own sentence, with its version, and the version that changed it.

## The Rovo agent (`rovo:agent`)

One agent, "Perse", with seven actions:

| Action | What it does |
|---|---|
| `answer-storage-question` | Answers "how long does X keep / how should X be stored" from the current label on DailyMed, quoting the label's storage sentences word for word with the label version. It gives a number only where Perse's check of that label line agrees; otherwise it quotes the sentence and says to read it. |
| `check-storage-text` | Checks every storage number in a piece of text (a sentence, a draft answer, another assistant's reply) against the label and its past versions: right, which version it came from, and when it changed. |
| `page-storage-findings` | Lists what Perse found on a Confluence page and whether each number still matches. |
| `space-storage-findings` | "What is out of date in this space?": every number on the space's pages that the person can open and that does not match the label or needs a person, worst first (patient risk, then waste), each with its page and label version, from Perse's last check of each page. At most 20 lines; the rest are counted. Rovo only, not an MCP tool. |
| `prepare-storage-fix` | Asked to fix the numbers on a page, it prepares each change (the wrong number, the label's number, the label version and sentence) and changes nothing. It tells the person to apply each change in the Perse byline, or to ask the Perse agent in Rovo chat to apply them (`apply-storage-fix`); either way the changed sentence is checked against the label again and the page is saved as that person. Numbers the byline would not change are listed as "change it by hand", with the reason. |
| `apply-storage-fix` | Applies the changes `prepare-storage-fix` listed (all of them, or the ones the person picks by their Perse ids), after Rovo asks the person to confirm. Each change is checked against the label again first; the page is saved as that person, and the new page version's note names the label version. Rovo only, not an MCP tool. |
| `write-storage-chart` | Writes a new Confluence page with a storage chart for up to 3 products, each row checked against the label before it is written. Rovo asks the user to confirm first. |

Live runs:
- 2026-11-29: asked "Which label version is 'Enbrel syringe, room temp, 14 days' from?", the agent answered: out of date, last right in version 198 (May 6, 2022), changed to 30 days in version 199 (Jul 4, 2022), with both label sentences ([results/live-run-2026-11-29.md](../results/live-run-2026-11-29.md)).
- 2026-12-01: "Make a storage chart for Enbrel, Lantus and Ozempic". Rovo showed its confirm card, and about 20 s later linked the new page: 12 rows, each with its label version and quote ([results/live-clicks-2026-12-01.md](../results/live-clicks-2026-12-01.md)).
- 2026-12-08: on a test page saying an Enbrel syringe keeps 14 days at room temperature, the byline said Wrong: waste (the label has said 30 days since version 199). Asked to apply the fix, the agent showed Rovo's confirm card ("Apply storage fix", with the Perse id); after Confirm the page said 30 days, and its version 2 note read "Perse: ENBREL 14 days → 30 days, per FDA label version 219 (Nov 25, 2026) on DailyMed" ([results/live-rovo-apply-2026-12-08.md](../results/live-rovo-apply-2026-12-08.md)).

## Custom agents in Rovo Studio

Rovo Studio offers Perse's four MCP tools (answer storage question, check storage text, page storage findings, prepare storage fix) under **Tools** when someone builds their own agent; Studio's custom **Skills** are "coming soon". On 2026-12-10 a draft agent given three of them (not the fix tool) and the instruction to call Answer storage question before any storage number called it four times for a four-medicine FAQ and wrote each label's number with its version ([results/studio-agent-2026-12-10.md](../results/studio-agent-2026-12-10.md)). Studio refused one longer instruction text under its Acceptable Use Policy check; the shorter one in that file saved.

## Outside agents (`rovo:mcp`)

Four actions (all but the space list, the fix applier and the chart writer) are exposed through the Atlassian MCP server, so an agent outside Atlassian can check a number before repeating it. Outside agents can read, not write. [`skills/perse-label-check/SKILL.md`](../skills/perse-label-check/SKILL.md) is an open skill file that any agent can load: it tells the agent to call `answer-storage-question` instead of answering from memory, to call `check-storage-text` before repeating a number it already has, to quote the label word for word, and never to guess. How to turn the tools on is in the README (step 7).

Live runs, each by Claude Code as the outside agent:
- 2026-12-05, on the production install: a site administrator turned the tools on, and `check-storage-text` on a Prolia "14 days" line returned out of date: matched version 178, changed to 30 days by version 180 (May 12, 2025), with both label sentences ([results/live-production-2026-12-05.md](../results/live-production-2026-12-05.md)). The Perse agent in Rovo answered the Enbrel 14-day question on the same install.

Earlier, on the development site:
- 2026-12-01: `check-storage-text` on plain Rovo's own answer ("up to 14 days under the US labeling") returned out of date: matched version 198, changed to 30 days by version 199, with both label sentences ([results/live-clicks-2026-12-01.md](../results/live-clicks-2026-12-01.md)).
- 2026-12-02: the same check on a text citing the 2021 label said which 2021 versions gave 14 and 30 days, and that version 198 (May 6, 2022) "went back to 14 days".
- 2026-12-03: `page-storage-findings` read the 11 results of a live check page back, all 11 as committed before the page existed ([results/drill/R9.md](../results/drill/R9.md)). `answer-storage-question` asked "How long can an Enbrel prefilled syringe stay at room temperature?" answered "up to 30 days" from label version 219 (Nov 25, 2026), quoting the label's two sentences.
- 2026-12-03: `prepare-storage-fix` on the same page proposed one change, ENBREL "14 days" to 30 days per label version 219 (Nov 25, 2026), with the label sentence, and said nothing was changed; the page was still at version 1 afterwards. The stated beyond-label "7 days" and the right numbers were not proposed.
- 2026-12-03: a mixed text found a bug: with an earlier sentence naming Fiasp, the 56 days in "After first use (up to 56 days): Ozempic pen should be stored ..." went to Fiasp and was called patient risk. Fixed the same day (a product named in the number's own sentence wins) and checked again on the MCP tool: Ozempic, right.

## What an agent gets back

Every answer is in the words the app uses everywhere (Right, Wrong: waste, Wrong: patient risk, Which one?, See the label, Needs Manual Verification, Beyond the label (stated)), with the label sentence quoted and its version. When Perse cannot tell (a number that names no product, two products on one line, a form the label does not list), it says Needs Manual Verification instead of guessing.

## Limits

- Rovo must be on for the site; the MCP tools are off until a site or organisation admin turns them on.
- The agent and the tools read DailyMed (US labels only) and send it only a label's id and version number. Page text is not sent outside Atlassian, unless an administrator turns on the MCP tools: then an outside agent a person connects receives Perse's findings, which quote the page, for pages that person can open.
- The chart writer and the fix applier run only inside Rovo, after the person confirms. The applier changes only numbers that `prepare-storage-fix` listed, as that person, and only after checking each changed sentence against the label again. Outside agents cannot change pages.
