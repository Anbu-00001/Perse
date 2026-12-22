# The sceptical judge's questions

Written for: Codegeist judges. Hard questions, short answers, and a link to check each one.

> **In one line:** Rovo can answer if you ask. Perse tells you when you did not know to ask, and it spends no AI credits doing it.

## "It checks a number against a crude FDA table. So what?"

If that were all, you would be right to skip it. Comparing one number with one label is the easy part.

There is no table, though. Each label states its limits in its own sentences, and the number depends on the form (pen or vial), on whether it is opened, and on how warm it is. 31 days is right for one insulin's vial and a patient risk for its pen, which gets 10 ([how Perse shows that, on our sample page](docs/img/app-spec.png)).

And the comparison is where Perse starts. It then:

1. finds **which label version** changed the number, and when;
2. prepares **one change**, which a person confirms;
3. leaves **the reason in page history**;
4. **keeps watching**, and opens the page again when the label changes.

## "Rovo can already do that."

For one page, if you ask: yes. We tested it and we say so. With web results on, plain Rovo found all 7 wrong numbers on two real charts, the same 7 as Perse ([the run](results/arm-h-2026-12-11.md)).

**But who asks?** A page that went out of date looks exactly like it did when it was right. Nobody opens a chat to question it.

Writing is a different story. We asked for a patient FAQ on 24 medicines, twice each. Plain Rovo had no web results and could not open the labels:

| 48 answers | Right | Wrong | No number |
|---|---|---|---|
| Plain Rovo Chat | 31 | 3 | 14 |
| Rovo with the Perse agent | 46 | 0 | 2 |

One site, one day, one wording, scored by our own AI assistant ([every answer](results/arm-e-2026-12-10.md)). Perse is not a rival to Rovo. It is what Rovo asks.

## "So it runs every day like a cron job. Doesn't that burn tokens?"

It runs every day. It burns none. The check is ordinary code, not a language model.

| | Perse | Rovo asked to re-check every page, every day |
|---|---|---|
| **The daily check** | **0 AI credits** | One AI reply per page |
| **650 pages** | **0 credits** | **About 6,500 credits a day** (our estimate: 10 credits a reply, as Rovo's own debug view [showed](results/studio-reviewer-2026-12-11.md)) |
| **Pages read again** | Only those whose label has a new version: 5 of about 650 on Dec 15 ([the run](results/label-watch-live-2026-12-15.md)) | All of them |
| **Same page, same label** | The same answer every time | Can vary: asked twice about one medicine, it said "14 days" once and "confirm on label" once; the label says 63 ([the run](results/arm-e-2026-12-10.md)) |

Each day Perse asks DailyMed, the public label site, for the version lists of the labels your pages use. No new version, nothing to do. On Dec 15 that was 165 lists, and the whole run took under a minute.

What does cost something: Rovo credits when you ask the Perse agent (about 10 a reply), and Forge storage reads (3 KB to check a one-line page, [measured](results/live-doc-and-second-client-2026-12-22.md)). A very large site should keep an eye on the second.

## "When is anything ever finished?"

- **The answer:** seconds after you publish. It stands until the page is edited or that label changes.
- **The fix:** when a person confirms it. Perse never changes a number by itself.
- **The watch:** never, and that is the point. In 2026, up to December 10, the 180 labels Perse reads got 309 new versions. Four changed a storage number ([counts](results/label-churn-2026-12-12.md)). Finding those four by hand, or paying an AI to read everything again each day, is the waste.

## "There are Marketplace apps for stale pages."

The nearest one we found looks for pages that contradict each other ([its listing](https://marketplace.atlassian.com/apps/2836392116/wikifix-for-confluence?hosting=cloud&tab=overview), read 2026-12-20). When all six copies repeat the same wrong number, nothing contradicts. A "verified" tick stays green when the label changes. The right answer is outside the wiki, so Perse looks outside the wiki.

## "Is this a real problem, or one you made up?"

The numbers are real, on pages anyone could read:

- **17 wrong storage numbers** on public US charts, out of 417 rows, sealed by hash before we published them ([the list](results/charts-sealed.md)).
- **Four answers on Drugs.com** were rewritten the day after we wrote to the site. One had given insulin pens 31 days where the labels say 14 and 10. The site has not told us why ([before and after](results/question-pages-corrected-2026-12-21.md)).
- **A diabetes educator** corrected three rows of her public chart after our notes: "You are absolutely correct" ([her words](results/publisher-confirmation-2026-12-01.md), used with her permission).

What we have not shown: a company using Perse on its own pages. The Confluence runs are on our test sites, plus one other entrant's.

## "Did you stage the demo?"

Partly, and here is which part. The help desk is our test project, and we put the wrong article there. The 30 days in it is not invented: [a public drug page](https://www.rxlist.com/rystiggo-drug.htm) still said it on December 22, 2026, and [the FDA label](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3c0eb8c2-c042-4954-b451-3baa77f5e6d1) has said 20 since May 2025. Search both pages for "days in the original carton". It takes a minute and nothing to install.

## "How often is Perse itself wrong?"

On 40 pages it had never seen, written by another AI model, the first run gave ([all the counts](results/outside-pages-2026-12-21/README.md)):

- of 61 wrong statements: 37 called wrong, 14 sent to a person, 10 with no answer, **none called right**;
- of 85 right ones, or lines with no limit: 1 called wrong.

When it cannot tell, it says "Needs Manual Verification". It would rather hand you a question than a guess. An older set was harder: there it called 5 of 107 wrong statements right ([that run](results/outside-pages-2026-12-20/README.md)).

## "Why does it need Atlassian's MCP server?"

Because the cheapest wrong number is the one never written. We gave three AI models an old storage sheet and asked for a Confluence page:

| | Pages with the old, wrong number |
|---|---|
| Without Perse | **30 of 30** |
| With Perse's tools and a short skill file that says "ask first" | **0 of 28** |

Local runs with a stand-in for Confluence ([all of them](results/mcp-ask-first-2026-12-22/README.md)), and one pair on Atlassian's real server with the same result ([the pair](results/mcp-ask-first-live-2026-12-22.md)). The tools alone were not enough: without the skill file, Claude never asked.

## "What can it not do?"

English pages, US FDA labels, 180 medicines (an administrator can add more). Storage times and temperatures, not doses. It quotes the label; it does not give medical advice.

---

Convinced enough to try? [Five minutes, starting here](README.md#try-it-in-five-minutes).
