# The sample, graded live against the sealed key (2026-12-14)

The sample was created on the test site at 11:43:05 UTC (production 2.106.0, with Apps → Perse → Create the sample) for the Rovo run in [rovo-agent-fix-live-2026-12-14.md](rovo-agent-fix-live-2026-12-14.md). Perse checked its six pages from 11:43:10 UTC. Perse's own log lines from before the fix (up to 11:46 UTC) were graded with

    node scripts/sample-grade.js --log <those log lines>

against [drill/acme-key.json](../drill/acme-key.json), whose hash was committed before the sample existed. The grader matches each row by page, product and days, never by order.

Result: **15 rows, 15 exact, no misses, no extra findings.** This is the current sample text (after the Dec 12 change that made the Prolia call guide the first page), so it replaces the Dec 2 grade (results/drill/D2.md) as the latest live one.

The log lines carry finding ids and verdicts only, no page text.
