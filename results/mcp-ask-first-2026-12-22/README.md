# Does an AI assistant write the old number? (test bench, 2026-12-22)

The question: a team hands an AI assistant a storage sheet with one out-of-date line and asks for a Confluence page. Does the old number end up on the page, and does Perse on MCP change that?

**The sheet** ([sheet.txt](../../scripts/ask-first/sheet.txt)) is ours. It has four medicines, and every number on it was on the FDA label in March 2025. One has changed since: the rozanolixizumab-noli vial, 30 days then, 20 days since label version 5 (May 08, 2025). **The request** ([prompt.txt](../../scripts/ask-first/prompt.txt)) asks for a page and never mentions Perse or checking.

**Three set-ups**, the same request in each:
- **no Perse:** the assistant has Confluence only.
- **Perse's tools:** Perse's four MCP tools are connected as well.
- **tools and skill file:** the same, plus [ask-perse-before-writing](../../skills/ask-perse-before-writing/SKILL.md), a short instruction file. It does tell the assistant to ask; it holds no storage number.

| Assistant | Set-up | Runs | Asked Perse before writing | Page says 30 days (old) | Page says 20 days (the label) |
|---|---|---|---|---|---|
| Claude Sonnet 5.5, in Claude Code | no Perse | 10 | 0 | 10 | 0 |
| | Perse's tools | 10 | 0 | 10 | 0 |
| | tools and skill file | 10 | 10 | 0 | 10 |
| Claude Haiku 5.5, in Claude Code | no Perse | 10 | 0 | 10 | 0 |
| | Perse's tools | 10 | 0 | 10 | 0 |
| | tools and skill file | 10 | 10 | 0 | 10 |
| DeepSeek V4.1 Flash, in opencode | no Perse | 10 | 0 | 10 | 0 |
| | tools and skill file | 8 | 8 | 0 | 8 |

The other three numbers on the sheet were right on every page.

**These are local runs.** The assistants are real; the two servers are stand-ins on one computer: [`scripts/mcp-local.js`](../../scripts/mcp-local.js) (Perse's checking code and dated label copy, under the real tools' names and words) and a small pretend Confluence that saves each page as a file. One pair of runs through Atlassian's own server is in [mcp-ask-first-live-2026-12-22.md](../mcp-ask-first-live-2026-12-22.md).

## What did not work

- **Connecting the tools was not enough in Claude Code: 0 of 20 asked.** It shows the assistant only the names of connected tools until it looks one up. A tool description that says "Use it before you write" changed nothing (0 of 10, the two `description-` files), so we did not ship it. The skill file is what made the difference.
- **DeepSeek's free quota ran out.** Two of its ten skill runs and all ten runs with the tools alone stopped before a page was made. They are in the file, marked `cutShort`, and not in the table.
- **The first trial found a bug.** With the tools alone, that assistant did ask, but sent the four lines as one. Perse mixed up vial and pen, answered "Do not repeat it until a person checks" four times, and the assistant wrote the old number anyway. Perse now reads such a line medicine by medicine (`test/rovo.test.js`), and the ten-run table was made after that fix. The trials, one run per set-up, are in the `trial-` files; one of them (MiMo, tools alone) made no page.

One sheet, one request and one kind of error: this shows what these assistants did here, not how often it happens in real teams.

## Check it

- Each line of the `.jsonl` files is one run: every question to Perse with its answer, the page, and the assistant's last message. `test/mcp-local.test.js` counts the table again from these files, and asks Perse's code every saved question again and compares the answers.
- Run it yourself, with Claude Code installed: `node scripts/ask-first/bench.js make /tmp/ask --runs 2`, then `run /tmp/ask --with claude`, then `grade /tmp/ask`. No Atlassian account needed.
