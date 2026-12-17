# JSM: a patient-risk number copied from a public drug page, flagged on publish and fixed by the Perse agent (live, 2026-12-15)

Production, the test site, generic names on. The request, its reply and the project are ours and marked as tests. The reply copies, word for word, what a public drug page says today: rozanolixizumab-noli vials "may be stored at room temperature up to 77°F (25°C) for a single period of up to 30 days". The FDA label cut that to 20 days in version 5 (May 08, 2025) and still says 20 ([the page and the label, re-read today](sweep-2026-12-05.md)). Most label changes make the time longer (32 of the 34 in Perse's label copy); this is one of the 2 that made it shorter (the other, Enbrel's version 198 in May 2022, went back to an older 14 days for some forms and was undone in version 199), so the old number lets a vial be used after it should be thrown away. Times are UTC. Each run was driven in Chrome by an AI browser agent on Anbu's instructions.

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

## Run 7 (Perse 2.117.0): request PHST-5, page 7143430, the whole loop in one take
The same request and reply, in a knowledge base that holds only this space (Pharmacy help centre (test), linked to the project that run; the older test space unlinked).
| UTC | Step |
|---|---|
| 16:04:57 | Help centre, Ask a question (the same words as run 5). Request PHST-5. |
| 16:05:42 | Public reply with the public page's 30 days; resolved. |
| 16:06:15 → ~16:07 | Ask Rovo on the request: "Create a knowledge base article from this request." One message; the draft, "How to handle a rozanolixizumab-noli vial left out of the refrigerator", gives 30 days six times. |
| **16:08:14** | **Add to Confluence.** Page 7143430. |
| **16:08:22** | Perse's check, from the page-created event, 8 s after the page was added (the page-created event reached Perse at 16:08:18; the check finished at 16:08:22.95): **6 numbers don't match the label (6 patient risk)**. Each card: "30 days → the label says 20 days since version 5 (May 08, 2025)" (two say "30-day"). Perse's comment on the page lists the six. |
| ~16:09 | Help-centre search "rozanolixizumab left out": the article is result 1, giving 30 days. |
| 16:10:38 → ~16:12:25 | The popup's **Ask the Perse agent in Rovo**; "Fix it." ("I have prepared the following 6 changes for the page. Nothing has been changed yet."); "Apply it."; Rovo's card "Please review: Apply storage fix", **Confirm selected**. The agent: 6 changes made, none left. |
| 16:12:40 | Perse re-checked the page: **6 right**. Page versions 2 to 7, one per change, each with a Perse note; the newest reads "Perse: rozanolixizumab-noli 30-day -> 20-day, per FDA label version 11 (Oct 26, 2026) on DailyMed". |
| 16:13:54 | The help-centre article gives 20 days in every place; no "30" is left. |

Rovo messages used: 4. The page text was read again afterwards through the Confluence API (version 7): six "20", no "30".

**What went wrong, and what changed the same day:** Perse's popup listed 4 of the 6 changes under "Numbers changed to the label's". Each change queues a re-check, and a re-check that read the page record before the next change wrote its older list back. The page history kept all six. Perse 2.118.0 has that re-check read the list of changes again just before writing (`test/fix-race.test.js`).

The help centre's search showed no AI answer in three asks (16:10, 16:14, 16:15); only the article, first.

## Run 8 (Perse 2.118.0): does the customer's AI answer follow the page, and Perse's fix? Request PHST-6, page 7176209
AI answers turned on for the JSM project's virtual service agent (Space settings > Channels & self service > Virtual service agent), answering from the linked knowledge base (Pharmacy help centre (test), which then held run 7's corrected article). The help-centre channel itself could not be turned on (an older help centre), so the answers below are from the virtual service agent's own test chat (a draft agent), asked the same question each time: "How long can a rozanolixizumab-noli vial stay at room temperature?"
| UTC | Step |
|---|---|
| 16:42:09 | Before: the AI answer says "a single period of up to 20 days" (from run 7's corrected article). |
| 16:43 → 16:46 | PHST-6 raised and answered with the public page's 30 days. Asked to make an article from it, Rovo declined: it said the answer disagreed with other knowledge and asked which limit to use. So we wrote the page ourselves, in the same space, with the reply's sentences (page 7176209). |
| 16:46:56 → about 16:47 | Perse's comment on the new page, from the page-created event: 2 storage numbers do not match the FDA label, both patient risk. |
| 16:49:16 | The AI answer now: "there is conflicting information ... One source states that vials may be stored at room temperature ... for a single period of up to 30 days", the other 20; it cited both pages. Further down, word for word: "The vial must be discarded after the specified period (either 20 or 30 days) has passed since its removal from the refrigerator. Because of the discrepancy in the documentation (30 days vs. 20 days), I recommend checking the specific prescribing information or the packaging for the vial you have to confirm the correct discard date." ([image](../docs/img/ai-answer-before-after.png)) |
| about 16:51:50 | The Perse agent, after one confirm: 2 changes, none left. Version note: "Perse: rozanolixizumab-noli 30 days -> 20 days, per FDA label version 11 (Oct 26, 2026) on DailyMed". |
| 16:53:00 | The AI answer: "a single period of up to 20 days", with no 30. |

Read again through the Confluence API afterwards: page 7176209 version 3 gives 20 days twice and no 30.

**What this shows, and what it does not:** one wrong page in the knowledge base made the service agent's AI answer give a customer two numbers, one of them 10 days past the label; a minute after Perse's fix it gave the label's number alone. It was a test chat, not a customer's help-centre visit, and the wrong page was written by us, not by Rovo. Jira's AI summary of PHST-6, before anyone replied, also said 30 days; it can read the earlier runs' pages, two of which still hold 30 (runs 5 and 6, left as they were for the record).

