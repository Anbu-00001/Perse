# The agent's page answer says what the label watch did (live, 2026-12-12)

Production 2.101.0. Site: the test site (generic names on).

1. In **Apps → Perse → Label changes**, a person picked a space and clicked **Replay** on the denosumab (Prolia) row, version 178 → 180, at 14:58 UTC. Perse wrote test page 6586598 with the number version 178 gave (14 days) and ran the watch's re-check on it.
2. A few minutes later (before 15:10 UTC) the `page-storage-findings` tool (the same handler the Rovo action "check a page" uses) was called for page 6586598 from Claude Code over Perse's MCP server. The reply began:

> Checked 2026-12-12T14:58 UTC against FDA labels on DailyMed. Replay on 2026-12-12: a person clicked Replay, and Perse checked this page again the way its daily label watch does, because the denosumab (DailyMed label 49e5) label changed (version 178 to 180). The label change is real; its timing here is a replay.

followed by the verdict: "14 days" … Wrong: waste … the label says 30 days (label version 186, Jul 07, 2026) … changed in version 180 (May 12, 2025).

A real (not replayed) re-check reads "Checked again on <day> without anyone opening or editing it, because <the label change>." The space answer ("What is out of date in this space?") lists such pages, at most 10 from the last 30 days; that answer is covered by unit tests (test/space-findings.test.js) and was not run live here.
