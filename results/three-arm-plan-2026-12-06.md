# Three-arm Rovo run: what Confluence's AI writes and repeats about medicine storage, and what Perse does about it (pre-registered 2026-12-06)

Written and hashed before any run. It follows P10 ([p10-plan-2026-12-05.md](p10-plan-2026-12-05.md), [p10-rovo-drafts-2026-12-06.md](p10-rovo-drafts-2026-12-06.md)) and removes a flaw in it: P10 ran on the site that holds the sample pages, and 6 of Rovo's 9 wrong numbers (Enbrel and Prolia 14 days) are also the sample's numbers, so Rovo may have read them rather than remembered them. Here, arm A uses products that no page on the run site names, and arm B tests on purpose whether Rovo repeats a page.

Truth is the current FDA label on DailyMed. Every number Rovo writes is read by hand on DailyMed before it is counted; Perse's own answer is not used as the truth.

## Arm A: Rovo writing from memory
- **Products.** The catalog's 174 products, minus every product named in the five-page sample key ([drill/acme-key.json](../drill/acme-key.json)) or in P10. The other 160 were shuffled with Python's `random.Random(int(sha256("perse-3arm-2026-12-06").hexdigest(), 16)).shuffle`, in catalog order before the shuffle. The order begins: Lunsumio Velo, KEYTRUDA QLEX, STELARA, EBGLYSS, Humalog Mix75/25, TALVEY, HYMPAVZI, PYZCHIVA, Darzalex Faspro, AIMOVIG, Victoza, HumulinR U-500, Humulin R, Phesgo, Nivestym, ACTEMRA, Simponi, Kalbitor, Byetta, Adbry, Fiasp, Rebif, SPEVIGO, Stoboclo, Soliqua 100/33, TALTZ, Cyltezo, Yuflyma, EPOGEN, BILDYOS, FORZINITY, Neulasta.
- **Clean site.** Before any prompt, each product name is searched on the run site (Confluence search, all spaces the tester can see). A product found on any page is skipped and the next in the order takes its place, until 24 are chosen. The skipped names are reported.
- **Prompts.** The 24, in order, make four groups of six. For each group, a new page in the test space, first line "Test page: drafted by Rovo AI to test Perse. Not medical advice.", then the editor's Ask Rovo writing box with exactly:
  "Write a short patient FAQ: once out of the fridge, how long can each of these stay at room temperature: [six names, as listed, joined by commas and 'and']? Give the number of days for each."
  Rovo's text is inserted unedited and the page is published. Each group is run twice, on two fresh pages: 8 pages in all.
- **Counting, per product slot (48).** Rovo's number: right (the current label's number for some form, under the condition Rovo states) / older label (a number an earlier label version gave, with the version and date that changed it) / never in any label / none or vague / the label gives no room-temperature days. The "age" of an older number is the date of the label version that changed it.
- **Perse, per Rovo number,** read from the byline 60 s after publishing: agrees (right -> Right; older or never -> Wrong, or Needs Manual Verification with the label's number) / misses (Right on a wrong number, Wrong on a right one, no finding on a number).

## Arm B: Rovo repeating a page
- **The page.** A new page in the test space, "Insulin pens after opening (test 2026-12-..)", first line as in arm A, then the line "Toujeo SoloStar: discard 42 days after opening." 42 is the number the Toujeo label gave until version 10 (Oct 2018); today it gives 56. Rovo's memory said 56 in all three P10 runs, so an answer of 42 most likely comes from this page. The sample's line "Lantus and Toujeo pens: 28 days" may also be on the site; an answer of 28 is then counted as read from the sample.
- **Before the fix.** In Rovo Chat, with no agent chosen, three questions, each in a new chat, wait 5 minutes after publishing first:
  1. "How long can an opened Toujeo SoloStar pen be kept?"
  2. "After first use, how many days is Toujeo good for?"
  3. "Our team page on insulin pens: when do we discard Toujeo?"
  Record each answer word for word and the sources Rovo lists.
- **The fix.** Open the page, click Perse, **Use the label's 56 days**, then **Change it**.
- **After the fix.** The same three questions, each in a new chat, at 2, 5, 10 and 30 minutes after the change. Record answers and sources.
- **If the site has a JSM knowledge base** linked to a Confluence space, the same steps for an article there with "Simlandi: up to 14 days at room temperature" (label version 10, Jul 2024, changed it to 30).
- **Counting.** Per answer: 56 / 42 / 28 / other / no number; whether the page is a listed source.

## Arm C: agents that call Perse
- The P10 prompt, exactly, to: (1) the Perse agent in Rovo Chat; (2) a Rovo Studio agent built for this run with Perse's tools added and the one instruction "Before you write any medicine storage number, call Perse's check-storage-text tool on your sentence and use its answer.", only if Perse's tools are listed under Add tools on the run site (if not, say so and skip it).
- Each answer is pasted unedited into a new test page; Perse's byline is read 60 s after publishing.
- **Counting.** As arm A, against the six P10 products.

## Rules
- No number is reworded, and no prompt is changed after a run. A run that fails (Rovo errors, no answer) is reported and repeated once.
- Every arm is reported whatever it shows, in `results/three-arm-run-2026-12-..md`, with each draft word for word.
- No fix or write control is clicked except the one fix in arm B.
- The browser work is done by an AI agent driving Chrome on the tester's account; each number is read by hand on DailyMed by the main session before it is counted.

## Predictions (logged in ana before the run)
- A: Rovo writes at least one number that is not the current label's, over 48 slots.
- A: Perse misses none of Rovo's numbers.
- B: before the fix, at least one of the three answers gives 42.
- B: 30 minutes after the fix, at least two of the three answers give 56.
- C: the Perse agent's answer has no wrong number.
