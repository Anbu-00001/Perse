# F3c: live check of ordinary pages on a Confluence site (2026-12-03)

**Question.** On a real site full of ordinary pages (IT runbooks, HR policies, legal checklists, marketing templates), does Perse stay quiet? Every finding on such a page is a false alarm.

**Site.** The development site is an Atlassian demo site: IT Operations, Human Resources, Legal, Marketing, Employee Onboarding, Mobile Development and company-news spaces, written by Atlassian's demo content, not by us.

**Pages.** Every page on the site that matches `days`, `weeks`, `temperature`, `refrigerator`, `fridge`, `hours`, `expire` or `retention` in Confluence search, except the pages we made for Perse's own tests: 18 pages. The list was saved and the prediction ("0 numbers flagged") logged before the run.

| Page id | Space | Title |
|---|---|---|
| 1048625 | IT Operations | RB - Billing Health Monitoring |
| 1048677 | IT Operations | Understanding Risk Assessment |
| 2097206 | Mobile Development | 90 Day Launch Plan |
| 2097167 | Mobile Development | Architecture Overview |
| 524383 | Human Resources | COVID 19 Update |
| 524398 | Human Resources | Stock Central |
| 524447 | Human Resources | Stock FAQs |
| 524336 | Human Resources | 10b5-1 Trading Plan Parameters |
| 524541 | Human Resources | Perks |
| 524461 | Human Resources | Employee Wellbeing |
| 1441921 | Marketing | Template - Weekly status report |
| 1441911 | Marketing | Premortem Analysis |
| 327703 | Employee Onboarding | Action items - draft |
| 327709 | Employee Onboarding | Project Charter - Employee Onboarding |
| 2228727 | G'day | Plant-Based Lunch Options Now Available |
| 2228661 | G'day | Q2 FY 24 State of Our Org |
| 1310725 | Legal | Release Readiness |
| 1310836 | Legal | Compliance Standards - TSD 101 |

**How.** Read through Perse's `page-storage-findings` MCP tool by Claude Code, as an outside agent, on development build 5.52.0.

**Result.**
- The pages' stored checks were from 2026-12-01, by the build before Perse learned to stay quiet on pages that are not about medicines. That build had flagged 11 numbers as Needs Manual Verification on 4 of the 18 pages: "1 hour", "2 hours", "1 week", "2 weeks", "3 weeks" (change lead times), "14 days" and a "15-day" (COVID 19 Update), "90 days" (onboarding charter).
- This showed a gap: after an update, a page kept the older build's verdicts until someone edited it. Fixed the same day: each stored check now records the checker version, and a check from an older one is shown with a note ("checked by an older version of Perse; it is being checked again now") and checked again once.
- The first read of each page said exactly that and queued the new check. Read again at 06:39 UTC: **0 numbers flagged on all 18 pages** (each: "No storage or handling numbers with a known product were found").
- The same rerun on the R9 live-check page gave the same verdicts as its check that morning, word for word.

Limit: 18 pages on one demo site. With T2 (31 public Apache wiki pages, 0 flagged), that is 49 ordinary pages with 0 flags.
