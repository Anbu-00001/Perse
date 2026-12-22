# Two live checks: a live doc, and an assistant from another maker (2026-12-22)

Both on our own test site, Perse 2.131.0 in production unless a line says otherwise, one try each. Times are UTC.

## A Confluence live doc is checked by itself

A live doc with one old sentence was created through Atlassian's MCP server: "Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days." Nobody opened it or asked for a check. From the app's log:

| Time | What happened |
|---|---|
| 08:35:52 | the live doc is created |
| 08:35:54 | Confluence sends two events for it, `initialized` and `started` |
| 08:35:59 | Perse has checked it: 1 number, out of date; one comment tells the owner |

About 7 seconds from creation to verdict. Because two events came at once, Perse checked the doc twice (3 KB read from storage each time) and commented once.

**Fixed the same day (2.132.0).** Perse no longer listens for `initialized`. A second live doc with the same sentence was created at 08:51:51: one event (`started`), one check finished at 08:51:59, one comment, 3 KB read.

Not tested here: typing in a live doc and leaving it (`snapshotted`), turning it into a page (`published`), and the one-click fix on a live doc.

## The same answer for another maker's assistant

Client: opencode. Model: Qwen (`qwen4-35b-a3b`, served by NVIDIA). It was connected to Perse on Atlassian's MCP server and was told to call `check-storage-text` once with one sentence, so this shows that the client can reach Perse, not that it asks by itself.

> Rozanolixizumab-noli vials can be kept at room temperature for up to 30 days.

Perse's answer begins:

> "30 days" for rozanolixizumab-noli: Wrong: patient risk (out of date: an older label version gave it). Do not repeat it: the label says 20 days (label version 11, Oct 26, 2026).

The whole answer (1,045 characters) is identical to what `node scripts/mcp-local.js --say "…"` prints for that sentence. What Qwen then told the person:

> The tool flagged it as **wrong and unsafe**: the label now allows only **20 days** at room temperature (since label version 5, May 8, 2025), not 30 days, which came from an older version 4 of the label (Jun 28, 2024) — so the sentence would let medicine be used after it should be discarded.
