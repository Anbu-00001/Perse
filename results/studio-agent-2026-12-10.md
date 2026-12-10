# A custom Rovo agent asks Perse before it writes a number (2026-12-10)

**What was tested:** whether an agent that someone builds themselves in Rovo Studio, not Perse's own agent, can be given Perse's tools and uses them before it writes storage numbers. The test ran on the tester's own Confluence site. An AI agent drove Chrome and created one draft agent; it was not published or shared, and nothing on any page was changed.

**Setup.** Rovo Studio, opened from the Confluence app switcher, then Create agent. Name: "Patient FAQ writer (test)". Under **Tools**, Perse offers four: Answer storage question, Check storage text, Page storage findings and Prepare storage fix. Three were ticked: Answer storage question, Check storage text and Page storage findings. Prepare storage fix was left off. Under **Skills**, Studio says custom skills are "coming soon".

Instructions, as saved:
> "Before you give any storage time or temperature, call the Perse tool Answer storage question and use only what it returns, with the label version it names. If it cannot confirm a number, leave that number out."

A first, longer wording was refused twice by Studio with "Couldn't save changes. This scenario may be related to unknown, which doesn't comply with Atlassian's Acceptable Use Policy." The wording above saved on the first try.

**Prompt** (in the draft's Test chat):
> "Write a short patient FAQ: once out of the fridge, how long can each of these stay at room temperature: PYZCHIVA, Stoboclo, Toujeo SoloStar (opened), Enbrel prefilled syringe? Give the number of days for each."

**What it did.** Rovo's Debug response view lists four calls to Answer storage question (2.92, 2.88, 2.44 and 2.63 seconds) and no other tool, with 10 Rovo credits estimated ([screenshot](../docs/img/studio-debug.png)). The first call's input was "How long can PYZCHIVA stay at room temperature once out of the fridge?". The other three inputs were not opened.

**Its answer** ([screenshot](../docs/img/studio-answer.png)):

| Medicine | It wrote | Label version it quoted | Current DailyMed label |
|---|---|---|---|
| PYZCHIVA | up to 35 days | v17, Jul 15, 2026 | 35 days (v17) |
| Stoboclo | up to 63 days | v7, Apr 23, 2026 | 63 days (v7) |
| Toujeo SoloStar, opened | up to 56 days | v25, Jun 12, 2025 | 56 days (v25) |
| Enbrel prefilled syringe | up to 30 days | v219, Nov 25, 2026 | 30 days (v219) |

Each number came with the label sentence. The same day, plain Rovo Chat with no agent wrote PYZCHIVA 30 days twice and Stoboclo 14 days once ([arm E](arm-e-2026-12-10.md)); here both are the label's.

**Limits:** one run, one prompt, four medicines, on a draft agent. The answers were read by the builder's AI assistant against the current labels; no outside person has checked them.
