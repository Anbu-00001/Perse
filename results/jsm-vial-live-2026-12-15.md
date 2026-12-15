# JSM: a patient-risk number copied from a public drug page, flagged on publish and fixed by the Perse agent (live, 2026-12-15)

Production, the test site, generic names on. The request, its reply and the project are ours and marked as tests. The reply copies, word for word, what a public drug page says today: rozanolixizumab-noli vials "may be stored at room temperature up to 77°F (25°C) for a single period of up to 30 days". The FDA label cut that to 20 days in version 5 (May 08, 2025) and still says 20 ([the page and the label, re-read today](sweep-2026-12-05.md)). Most label changes make the time longer (32 of the 35 in Perse's label copy); this is one of the 3 that made it shorter, so the old number lets a vial be used after it should be thrown away. Times are UTC. Each run was driven in Chrome by an AI browser agent on Anbu's instructions.

## Run 5 (Perse 2.113.0): request PHST-3, page 6914162
| UTC | Step |
|---|---|
| ~08:53 | Help centre, Ask a question: "We are a specialty pharmacy. A rozanolixizumab-noli vial was left out of the refrigerator. How long can it stay at room temperature before it must be thrown away? (Test request written by the Perse team.)" |
| ~08:54 | Public reply with the public page's 30 days; resolved. |
| 08:54:41 → 08:56:02 | Ask Rovo on the request: "Create a knowledge base article from this request." One message; the draft gives 30 days. |
| 08:56:41 | **Add to Confluence** (Tally KB, the project's knowledge base). Page 6914162, "How to handle a rozanolixizumab-noli vial left out of the refrigerator". |
| 08:56:49 | Perse's check, from the page-created event, with no one opening the page: **6 don't match the label (6 patient risk)**. "All 6 out-of-date numbers were already wrong the day they were written: the label had changed before." Each card: "30 days → the label says 20 days since version 5 (May 08, 2025)." |
| ~08:57 | Help-centre search "rozanolixizumab left out": the article is result 1, giving 30 days. |
| ~08:58 → 09:00:11 | The popup's **Ask the Perse agent in Rovo**; then "Fix it." ("I have prepared the following 6 changes for the page. Nothing has been changed yet."), then "Apply it.": Rovo's card "Please review: Apply storage fix", **Confirm selected**. |
| 09:00:24 → 09:00:34 | Perse's log: five saves, about 2 s apart, each a page version whose note reads "Perse: rozanolixizumab-noli 30 days -> 20 days, per FDA label version 11 (Oct 26, 2026) on DailyMed". |
| ~09:02 | The help centre gives 20 days in five places. |

**What went wrong, and what changed the same day:** one confirm applied 5 of the 6 changes. The agent stopped at a fixed limit of 5 per turn and said "1 more change was not applied in this turn", so one "30-day discard date" was left. Perse 2.114.0 replaced the limit with a time budget (up to 12 changes while the turn has time; tests in `test/fix.test.js`). Perse's comment on the page also listed the six copies as six identical lines; each line now says where its number is, and the label sentence is quoted once.

## Run 6 (Perse 2.114.0): request PHST-4, page 6946898
The same request and reply. This time Rovo titled the article "How to determine room-temperature discard timing for a refrigerated vial in pharmacy handling" and named the medicine only in its first two paragraphs; every sentence with the number said "the vial". Perse checked it 9 s after publishing and found **7 numbers with no product named**: Needs Manual Verification, nothing flagged.

**Changed the same day (2.115.0):** a page that names exactly one medicine, before the number, is about that medicine (`test/page-medicine.test.js`, with this article as the fixture; a medicine named only after the number, two medicines, or a name several products share still go to a person). After the deploy Perse re-checked page 6946898 by itself (09:28:41): **7 patient risk**, each "Written 2026-12-15 (page version 1), after the label had already changed on 2025-05-08: it was out of date the day it was written."

## Not yet run
The whole loop on 2.115.0 in one take (a fresh request, flagged on publish, every copy fixed by one confirm). The browser connection dropped before run 7 could start.
