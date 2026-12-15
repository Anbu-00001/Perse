# The README's step 7, live: an outside agent checks a sentence with Perse (2026-12-15)

Production 2.110.0, the test site, where an administrator had turned the MCP tools on (first done for the 2026-12-05 run). The outside agent was Claude Code, connected to `https://mcp.atlassian.com/forge/c751eaef-f63f-4eb8-91d5-5c297643e384`. Times are UTC.

| UTC | Tool | Sent | Came back |
|---|---|---|---|
| ~06:36 | `answer-storage-question` | "How long can a Prolia prefilled syringe stay out of the fridge?" | "up to 30 days", from label version 186 (Jul 07, 2026), with the label's two sentences |
| ~06:39 | `check-storage-text` | "Check with Perse: a Prolia prefilled syringe can be kept at room temperature for up to 14 days." | See below |

The second answer, word for word:

> "14 days" for Prolia: Wrong: waste (out of date: an older label version gave it). Do not repeat it: the label says 30 days (label version 186, Jul 07, 2026). Out of date: the text matched label version 178 (Mar 18, 2024); the label changed to 30 days by version 180 (May 12, 2025). The text is stricter than the label (14 days vs 30 days): good medicine is thrown away. Last right in label version 178 (Mar 18, 2024); changed in version 180 (May 12, 2025). Version 178 said: "Once removed from the refrigerator, Prolia must not be exposed to temperatures above 25°C/77°F and must be used within 14 days." Version 180 changed it to: "Once removed from the refrigerator, Prolia must not be exposed to temperatures above 25°C (77°F) and must be used within 30 days." Label: "Once removed from the refrigerator, Prolia must not be exposed to temperatures above 25°C (77°F) and must be used within 30 days."

At 06:36 the site had "Show medicines by generic name" on, so the same check said "denosumab" where this one says "Prolia"; it was off at 06:39. The agent called the tools directly; whether another agent picks the tool by itself depends on that agent, which is what [SKILL.md](../skills/perse-label-check/SKILL.md) is for.

Not run today: the clicks that turn the tools on, which were already done on this site.
