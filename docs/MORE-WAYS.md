# More ways to use Perse

The [README](../README.md) has the five-minute tour. This page holds the rest of it.

## What each sample page shows

Each number gets one of three kinds of answer:

- **Right.**
- **Wrong: waste** (good medicine thrown away) or **Wrong: patient risk** (used after it should be thrown away, kept too warm, or frozen), with the label version that changed it.
- **A question for a person.** Perse says which one: **Which one?** (a name several products share), **See the label** (it quotes the label sentence that settles it) or **Needs Manual Verification** (it will not guess).

Two more are notes, not checks: **Beyond the label (stated)**, when the page names its own source, and a person's own marks, **Wrong** or **Not a drug number**.

| Number on a sample page | What the popup shows |
|---|---|
| Enbrel 14 days, Prolia 14 days (until you fix it) | **Wrong: waste**: the labels say 30, with the version that changed it |
| Humulin 70/30 KwikPen 31 days | **Wrong: patient risk**: the pen's number is 10 days; 31 is the vial's |
| Apidra up to 86°F | **Wrong: patient risk**: warmer than the label allows |
| "Lantus and Toujeo pens: 28 days" | **Needs Manual Verification**: right for Lantus, wrong for Toujeo; give each product its own number (a person marks it Checked: right or wrong) |
| Humira 30 days from made-up "data on file" | **Beyond the label (stated)**, as the page says |
| Six other numbers | **Right** |
| Enrolment, shipping and refill days | Nothing: not storage numbers |

That is 15 of 15 against an answer key whose hash was committed before the sample existed ([drill/acme-key.json](../drill/acme-key.json); graded live again on 2026-12-14: [results](../results/sample-grade-live-2026-12-14.md)). The first line of the popup says whether the page was wrong from the day it was written. If DailyMed publishes a newer label version after December 2026, Perse names that one instead of the versions here. Asked while sample pages are still being checked, the agent says how many and asks you to try again in a minute.

## From an agent outside Atlassian (MCP)

An admin turns it on once. In Atlassian Administration: **Apps → Sites**, your site, **Connected apps**, Perse, the **Details** tab, then at the bottom **Tools**, **Enable tools**. Do this, and try it, before you add Perse to Jira: when an app sits in both products, Atlassian's server can refuse its tools ([reported on the developer forum](https://community.developer.atlassian.com/t/103670)). Connect your agent to `https://mcp.atlassian.com/forge/c751eaef-f63f-4eb8-91d5-5c297643e384`, give it [SKILL.md](../skills/perse-label-check/SKILL.md), and send "Check with Perse: a Prolia prefilled syringe can be kept at room temperature for up to 14 days." Expect "Wrong: waste", "the label says 30 days (label version 186, Jul 07, 2026)" and "changed in version 180 (May 12, 2025)" ([the run](../results/mcp-check-live-2026-12-15.md)).

**No Atlassian site?** `node scripts/mcp-local.js --say "Check with Perse: a Prolia prefilled syringe can be kept at room temperature for up to 14 days."` runs the same checking code on your computer, with Perse's dated copy of the labels, and gives that live answer word for word (`test/mcp-local.test.js` checks it). Without `--say` it is an MCP server any client can start. It is for testing; the real tools are on Atlassian's MCP server.

## From a Jira work item

Install Perse in Jira on the same site with [this link](https://developer.atlassian.com/console/install/c751eaef-f63f-4eb8-91d5-5c297643e384?signature=AYABeB6wqBac7dS2P9ZTs5%2BxmPYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0GmfNXSaX5V5I14DpjEddQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2Bwu%2Bogvo3%2B4CY%2BVwIBEIA7owq5%2F4HsVynpZ%2B4GXP%2Fn%2BwViwvLo6RZW%2F14D99jDCEX3Cl2DyYLj4HqX1K%2Blzs5fQ9jnSpEEB42wG6UAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGwu4pmRzSd5QpjYb8kgZoPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkSSjeEO7VVpuE%2BEnAgEQgDvR8LwyepaguMc8E02tad4Gh7nEYyY0unqdVxLoH4yRPF2yNTC%2F%2BFL2Ap3ts43lFtXmOKRbLdNarpw1%2BwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAayVqWLmWPfnelrn3lXCDTIAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6sUWyya%2FIhXRl9JkCARCAO69Mt5q9MqLALmI3cd29SwjJYH0UNDz8XUrN55wpITmdbLoGVXTaJ%2BD1W6oWTPqGEONKOPYO2nzVx%2F6KAgAAAAAMAAAQAAAAAAAAAAAAAAAAADEkibPZ0jprGfVLQxStI0f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJxtMwB1EXznZh%2F60IJrdvQhik%2BSvVds5X8VQeQIEV8hKretOwpTER%2BH5or6ioQOJnbSbAtpDn%2Bs52uP5q3IuWCYvM%3D&product=jira), put a sample page's link in a work item's description, then open **Agents → Perse** on it. It checks the page and offers the fix; the first answer can take a minute ([the run](../results/jira-work-item-agent-2026-12-12.md)).

## On your whole site

An administrator clicks **Check every page** once; after that each page is checked on publish and when its label changes. **Needs attention** lists every number to look at on the pages you can open. A person confirms every change; Perse gives no medical advice.
