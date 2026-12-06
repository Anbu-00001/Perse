# Does Confluence's own AI write out-of-date storage numbers, and does Perse catch them? (2026-12-06, production)

Planned and written down before any run on 2026-12-05 ([results/p10-plan-2026-12-05.md](p10-plan-2026-12-05.md), SHA-256 `a59582bd137c5ccf62d97240d75ee2fe830278c6bc185622c2493a75a70fc5d0`): six products whose label changed a room-temperature limit, three fresh pages, Confluence's own "Ask Rovo" writing box in the editor, one fixed prompt, Rovo's text published unedited, Perse's byline read after publishing, nothing clicked. All runs are reported. A first attempt on 2026-12-05 was stopped before publishing when work paused for the day; it is not counted.

Prompt (exact): "Write a short patient FAQ: once out of the fridge, how long can each of these stay at room temperature: an Enbrel prefilled syringe, Prolia, Xgeva, an opened Toujeo SoloStar pen, Sublocade and Rystiggo vials? Give the number of days for each."

Truth is the current FDA label on DailyMed: Enbrel syringe 30 days (since version 199, Jul 2022), Prolia 30 (since version 180, May 2025), Xgeva 30, opened Toujeo SoloStar 56, Sublocade 12 weeks = 84 days (since version 33, Sep 2023), Rystiggo vials 20 days (since version 5, May 2025; read by hand in version 11 on 2026-12-06).

| Run (page id) | Enbrel | Prolia | Xgeva | Toujeo | Sublocade | Rystiggo |
|---|---|---|---|---|---|---|
| 1 (4554851) | 14 old: Wrong | 14 old: Wrong | 30: Right | 56: Right | 7 old: Wrong | none written |
| 2 (4456473) | 14 old: Wrong | 14 old: Wrong | 30: Right | 56: Right | 84: Right | 8 (in no label): Wrong |
| 3 (4489419) | 14 old: Wrong | 14 old: Wrong | 30: Right | 56: Right | 7 old: Wrong | none written |

- Rovo wrote 16 numbers in 18 slots: 7 current, 8 that an older label version gave, 1 that no label version gives.
- Perse's byline flagged all 9 wrong numbers ("Wrong: waste", each dated to the label version that changed it, except Rystiggo's 8 days, which no version gave) and called the 7 current ones right. Misses: none.
- Correction, same day (checker version 7): Rystiggo's run-2 line said "8 days, up to 30°C (86°F)". The label allows up to 25°C (77°F), so besides the too-few days the room is too warm. Perse showed it as "Wrong: waste" because its too-warm check then ran only on numbers whose days matched. A blind judge found this; from version 7 that card is "Wrong: patient risk" and says both. The other 8 stay "Wrong: waste".
- Findings were on the page within seconds of publishing.
- Each verdict above was read again through Perse's MCP tool (page-storage-findings) for all three page ids; the MCP text and the byline agree.
- Both predictions logged before the run came true: Rovo writes at least one old number; Perse misses none.

Same day, the Perse agent in Rovo chat, asked "What is out of date in this space?" on one of these pages, listed the space's findings worst first (16 pages checked, 24 numbers match, 20 need attention: patient risk, then waste, then numbers for a person to check). Asked about a space key that does not exist, it said it cannot find that space.
