# The Perse agent inside an Automation flow, with no one asking, 2026-12-12

Test site, run by an AI browser assistant working for the builder; texts copied word for word from the page, the flow's audit log and the Jira work item. The builder connected Automation to Rovo and picked the agent; everything else below ran on its own.

## The flow
"Perse finding → label + work item" ([the first version](automation-bridge-2026-12-12.md)), now with a fourth step:
1. **Trigger:** Page commented.
2. **Condition:** `{{comment.body}}` contains `Posted by Perse`.
3. **Add label** `label-changed`.
4. **Use agent: Perse.** Instructions: "Perse just posted a comment on the Confluence page {{page.url}} (page id {{page.id}}). Use page-storage-findings on that page, then prepare-storage-fix for that page. Reply in plain text with each number that does not match the FDA label, the label version, and the prepared change. Do not apply anything." "Let this agent take actions" was left off; the agent ran with the builder's permissions ("Use Perse (User access)").
5. **Create work item in Jira**, description `{{page.url}} {{comment.body}}` plus a new line `Perse agent: {{agentResponse}}`.

## What happened
- About 09:14 IST a new page, "Automation agent test 2026-12-12" (page 6455300), was published with one line: "Test page I wrote. Enbrel prefilled syringes may be kept at room temperature for up to 14 days."
- Perse checked it and posted its comment: "1 storage number on this page does not match the current FDA label on DailyMed (checked because: page created). 14 days (etanercept): Wrong: waste (out of date: an older label version gave it); the label changed in version 199 (Jul 04, 2022): …".
- The flow ran at 09:14:11: status **Success**. Steps: condition passed on Perse's text; label added 09:14:12; **Use agent** 09:14:12, "Responded to instructions successfully."; work item created 09:14:29 (so the agent took about 17 seconds).
- The agent's debug view: it read its skill, then called **Page storage findings** (input `{"pageId": "6455300"}`, 2.70 s) and **Prepare storage fix** (same input, 2.86 s; output begins "Prepared from Perse's check of 2026-12-12T03:44 UTC. Nothing was changed.").
- Jira work item **MSD-25**, "Perse: Automation agent test 2026-12-12 has a number that does not match the FDA label". Its description ends with the agent's answer:

> Perse agent: On the Confluence page 6455300, Perse found one number that does not match the FDA label. Nothing has been changed yet.
> Current text: "14 days" for etanercept
> Verdict: "Wrong: waste" (The page is stricter than the label, meaning good medicine might be thrown away).
> Label Version: 219 (Nov 25, 2026)
> Label Sentence: "For convenience, storage of individual single-dose prefilled syringes, autoinjector, single-dose vials, or etanercept Mini cartridges at room temperature at 68°F to 77°F (20°C to 25°C) for a maximum single period of 30 days is permissible, with protection from light and sources of heat."
> Prepared Change: Change "14 days" to 30 days. (Perse id: fcbs5n9)
> To apply this fix, you can ask me to "apply the storage fix" for this page, and I will prompt you for confirmation before making the change. Alternatively, you can use the Perse byline on the Confluence page to apply the change manually.

Nothing on the page was changed. Version 219 is the current label; version 199 is the one that changed the number (Perse's comment).

## What it needs, and its limits
- A person must connect Atlassian Automation to Rovo once (the "Connect" button on the Use agent step). The step then runs as that person.
- The step's panel said "This agent doesn't have any tools yet" under Tools and connections, yet the agent called Perse's actions: those come with the Perse agent itself, not from that list.
- The audit log listed the agent step under "Non-billable automation steps"; the Rovo credits the agent used were not read in this run.
