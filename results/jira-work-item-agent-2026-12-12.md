# From a Confluence page to a Jira work item to the Perse agent, 2026-12-12

Test site, 00:16-00:43 IST, run by an AI browser assistant working for the builder; replies copied word for word.

1. **The page.** "Automation test page I wrote (label change 2)" (page 6324227), created in the Confluence editor with one line: "Test page I wrote. Enbrel prefilled syringes may be kept at room temperature for up to 14 days."
2. **Perse's comment.** Seconds later Perse posted its owner comment: "14 days (etanercept): Wrong: waste (out of date: an older label version gave it); the label changed in version 199 (Jul 04, 2022) …".
3. **The flow.** The no-code Automation flow ([automation-bridge-2026-12-12.md](automation-bridge-2026-12-12.md)), now with a "Create work item in Jira" step, ran at 00:16:52: status Success, 4 steps, 0.39 s. "Issues created successfully MSD-19": "Perse: Automation test page I wrote (label change 2) has a number that does not match the FDA label", with the page link and Perse's comment in the description.
4. **The agent on the work item.** On MSD-19, Agents → Perse. The first two tries (00:10 and 00:26) failed: "I wasn't able to generate a response", and in chat the page tool was "currently unavailable". Cause: Perse was installed in Confluence only, so Jira could not run its actions. After `forge install --product jira` on the site, the third try (00:42) answered in about 10 seconds:
   > I have checked the Confluence page linked in the Jira work item … "14 days" for ENBREL: Wrong: waste (out of date: an older label version gave it). Current Label (Version 219, Nov 25, 2026): The label says 30 days. … The page matched label version 198 (May 06, 2022), but the label changed to 30 days in version 199 (Jul 04, 2022). … Nothing has been changed on the page yet. If you would like me to correct this number to match the current FDA label, please let me know, and I will prepare the fix for your confirmation.

   Rovo's debug view: tool used "Page storage findings", input `{"pageId": "6324227"}`, 0.48 s; estimated Rovo credits 10.

## What this needs, and its limits
- Perse must be installed in Jira as well as Confluence on the site. Each installation keeps its own settings and its own stored checks: in Jira the "Show medicines by generic name" setting is off, which is why this reply says "ENBREL". The production logs (read 2026-12-12) show the Jira installation had no record of the page: the agent's calls queued checks there ("checked page 6324227 (asked in Rovo)", 19:12:26 UTC, three times) before the reply above. So the first ask in Jira about a page can answer "Perse has not checked this page yet ... ask again in a minute".
- The agent's instruction for work items ("find the Confluence page links in its summary and description, call page-storage-findings with each link") was added on 2026-12-12 (commit c81f65a).
- The custom Studio agent ("Storage page reviewer (test)") could not be picked on the work item: it is still a draft, and a work item's Assignee field does not take agents.
