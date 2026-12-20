# Decisions

Platform limits we hit and what we chose. Dated; newest first.

| Date | What happened | Decision |
|---|---|---|
| 2026-12-15 | Listing every stored page record (for the overview and the Label changes tab) read about 850 KB on our busy test site, about 660 pages. | Each page record now has a slim copy with only what those lists show; lists read the slim copies (about 540 KB, measured in the Forge logs). A check still reads the full record of its own page (about 16-19 KB). |
| 2026-12-12 | Forge's storage reads are free up to 0.1 GB a month per app. One overview open on our busy test site read about 2.2 MB. | Overview reads a small label index instead of whole labels; the Label changes tab loads only when opened; old label versions come from the copy bundled in the app. Measured after: about 0.69 MB per overview open. |
| 2026-12-12 | Forgetting a page when it is trashed needs the trashed/deleted page events, which require a broader write scope. A scope change makes every site re-approve the app. | Kept the scopes. The overview instead drops stored records of pages that no longer exist when it sees them. |
| 2026-12-08 | Changes to the Rovo agent's instructions were often refused at deploy with no reason given; the same unchanged file also failed and then passed. | New guidance for the agent goes into the replies of Perse's actions, which deploy normally. |
| 2026-12-08 | Teamwork Graph was considered. | Not used: Perse's inputs are the page and the FDA label. |
| From the start | An AI model could check numbers, but its answers are hard to repeat and to audit. | Verdicts come from code: a label parser, a walk through label versions, and fixed state words. Rovo and the MCP tools relay those results; they do not make them. |
| From the start | Atlassian lists its MCP server as not HIPAA-compliant. | The README tells sites under HIPAA to leave the outside-agent tools off, and to ask their own compliance team about the Rovo agent. |
